import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { assetPath, categories, commitPattern, fields, idPattern, itemSchema, mediaCategories } from './model.js';
import { ApiError, pathFor, readCategory, saveCategory } from './github.js';

const command = z.strictObject({
  action:z.enum(['draft','publish','unpublish','delete','duplicate','restore']),
  sha:z.string().regex(commitPattern).nullable(),
  id:z.string().regex(idPattern).optional(),
  revision:z.string().regex(commitPattern).optional(),
  value:z.unknown().optional(),
});
const date = () => new Date().toISOString();
export async function applyCommand(category, repo, input) {
  if (!categories.includes(category) || category === 'media') throw new ApiError(404,'Unknown editable category.');
  const {action,id,sha,revision,value} = command.parse(input);
  const current = await readCategory(category,repo);
  if (current.sha !== sha) throw new ApiError(409,'This category changed in another session. Reload before retrying.');
  const records = current.records;
  const index = records.findIndex(item => item.id === id);
  const previous = records[index];
  let resultId = id;
  if (!previous && (id || !['publish','draft','restore'].includes(action))) throw new ApiError(404,'Record unavailable.');
  if (action === 'restore') {
    if (!revision || !(await repo.history(pathFor(category))).some(entry => entry.sha === revision)) throw new ApiError(400,'Select a revision from this category’s history.');
    const old = await readCategory(category,repo,revision);
    const assets = new Set(old.records.flatMap(record => [...(record.draft?.assets || []), ...(record.published?.assets || [])]));
    await validateAssets(repo,[...assets]);
    return {records:old.records,sha:await saveCategory(category,repo,old.records,sha,`Restore ${category} to ${revision.slice(0,8)}`)};
  }
  if (action === 'delete') records.splice(index,1);
  if (action === 'unpublish') records[index] = {...previous, draft:previous.draft || previous.published, published:null, updatedAt:date()};
  if (['publish','draft','duplicate'].includes(action)) {
    const copy = previous?.draft || previous?.published;
    const next = itemSchema(category).parse(action === 'duplicate' ? {...copy,title:(copy.title + ' (copy)').slice(0,300)} : value);
    await validateAssets(repo,next.assets);
    const timestamp = date();
    const record = {
      id:action === 'duplicate' ? randomUUID() : id || randomUUID(),
      createdAt:action === 'duplicate' ? timestamp : previous?.createdAt || timestamp,
      updatedAt:timestamp,
      draft:action === 'publish' ? null : next,
      published:action === 'publish' ? next : action === 'duplicate' ? null : previous?.published || null,
    };
    resultId = record.id;
    if (previous && action !== 'duplicate') records[index] = record;
    else records.push(record);
  }
  return {records,id:resultId,sha:await saveCategory(category,repo,records,sha,`${action} ${category}`)};
}
async function validateAssets(repo, paths) {
  if (!paths.length) return;
  const {records} = await readCategory('media',repo);
  const known = new Set(records.flatMap(record => record.draft?.assets || []));
  if (paths.some(path => !known.has(path))) throw new ApiError(400,'Attach files from the Media Library.');
}
export async function boundedBody(request,max) {
  const reader = request.body?.getReader();
  let total = 0;
  const chunks = [];
  if (!reader) return Buffer.alloc(0);
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) return Buffer.concat(chunks,total);
      total += value.byteLength;
      if (total > max) { await reader.cancel(); throw new ApiError(413,'Request exceeds the size limit.'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
}
export async function jsonBody(request, max = 64_000) {
  const bytes = await boundedBody(request,max);
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { throw new ApiError(400,'Invalid JSON request.'); }
}
export const isAsset = parts => parts.length === 2 && assetPath.test('media/' + parts.join('/'));
export const fileTypes = {webp:'image/webp',png:'image/png',jpg:'image/jpeg',pdf:'application/pdf'};
export function mediaResponse(bytes, path, download) {
  if (!bytes) throw new ApiError(404,'File unavailable.');
  const file = path.split('/').at(-1);
  return new Response(bytes,{headers:{
    'Content-Type':fileTypes[file.split('.').at(-1)],
    'Content-Disposition':`${download ? 'attachment' : 'inline'}; filename="${file}"`,
    'Content-Security-Policy':'sandbox; default-src \'none\'',
    'Cache-Control':'private, no-store',
    'Cross-Origin-Resource-Policy':'same-origin',
    'X-Content-Type-Options':'nosniff',
  }});
}
export async function uploadAsset(request, repo, folder) {
  if (!mediaCategories.includes(folder)) throw new ApiError(400,'Select a valid media folder.');
  const url = new URL(request.url);
  const title = z.string().trim().min(1).max(200).parse(url.searchParams.get('name'));
  const extension = title.toLowerCase().split('.').at(-1).replace(/^jpeg$/,'jpg');
  if (!Object.hasOwn(fileTypes,extension) || (folder === 'resume' && extension !== 'pdf') || (folder === 'profile' && extension === 'pdf')) {
    throw new ApiError(415,'Unsupported file type for this folder.');
  }
  const bytes = await boundedBody(request,3_500_000);
  try {
    if (extension === 'pdf') {
      if (bytes.subarray(0,5).toString() !== '%PDF-' || !bytes.subarray(-1024).includes('%%EOF')) throw new Error();
      const {PDFDocument} = await import('pdf-lib');
      const pdf = await PDFDocument.load(bytes,{updateMetadata:false,throwOnInvalidObject:true});
      if (!pdf.getPageCount()) throw new Error();
    } else {
      const sharp = (await import('sharp')).default;
      const image = sharp(bytes,{limitInputPixels:20_000_000,failOn:'warning'});
      const info = await image.metadata();
      if (info.format !== (extension === 'jpg' ? 'jpeg' : extension) || (info.pages || 1) > 1) throw new Error();
      await image.resize({width:1600,withoutEnlargement:true}).toBuffer();
    }
  } catch { throw new ApiError(415,'File content is invalid or does not match the extension.'); }
  const id = randomUUID();
  const path = `media/${folder}/${id}.${extension}`;
  const timestamp = date();
  const entry = {id,createdAt:timestamp,updatedAt:timestamp,draft:{title,assets:[path],order:0,featured:false},published:null};
  await repo.put(path,bytes,null,`Upload ${folder} asset`);
  for (let attempt = 0; attempt < 3; attempt++) {
    const library = await readCategory('media',repo);
    try {
      await saveCategory('media',repo,[...library.records,entry],library.sha,'Index media upload');
      return {path,title};
    } catch (error) { if (error.status !== 409 || attempt === 2) throw error; }
  }
}
export function apiFailure(error) {
  if (error instanceof ApiError) return Response.json({error:error.message},{status:error.status});
  if (error instanceof z.ZodError) return Response.json({error:error.issues.map(issue => [issue.path.join('.'),issue.message].filter(Boolean).join(' ')).join('. ')},{status:400});
  console.error('Portfolio request failed',error?.name);
  return Response.json({error:'The request could not be completed.'},{status:500});
}
