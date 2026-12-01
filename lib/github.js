import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { categories, recordsSchema, commitPattern, published } from './model.js';

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const configured = () => ['GITHUB_TOKEN','GITHUB_OWNER','GITHUB_CONTENT_REPO','GITHUB_BRANCH'].every(key => process.env[key]);
export function provider(fetcher = globalThis.fetch, publicCache = false) {
  const {GITHUB_TOKEN, GITHUB_OWNER, GITHUB_CONTENT_REPO, GITHUB_BRANCH} = process.env;
  if (!configured()) throw new ApiError(503,'Connect a private GitHub content repository first.');
  const root = `https://api.github.com/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_CONTENT_REPO)}`;
  let repositoryCheck;
  async function request(endpoint, options = {}) {
    const {raw, body, ...rest} = options;
    const response = await fetcher(root + endpoint, {
      ...rest, ...(publicCache ? {next:{revalidate:30,tags:['portfolio-public']}} : {cache:'no-store',signal:AbortSignal.timeout(16000)}), redirect:'error',
      headers:{Authorization:`Bearer ${GITHUB_TOKEN}`, Accept:raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'X-GitHub-Api-Version':'2022-11-28', ...(body && {'Content-Type':'application/json'})},
      ...(body && {body:JSON.stringify(body)}),
    });
    if (response.status === 404) return null;
    if (response.status === 409 || response.status === 422) throw new ApiError(409,'GitHub rejected the update. Reload the category before retrying.');
    if (!response.ok) throw new ApiError(502,'GitHub could not complete the request. Check repository access and limits.');
    return raw ? Buffer.from(await response.arrayBuffer()) : response.json();
  }
  const endpoint = path => '/contents/' + path.split('/').map(encodeURIComponent).join('/');
  async function ensurePrivate() {
    repositoryCheck ??= request('').then(repo => {
      if (!repo?.private) throw new ApiError(503,'Configure a private GitHub content repository.');
    });
    return repositoryCheck;
  }
  return {
    async get(path, ref = GITHUB_BRANCH, raw = false) {
      await ensurePrivate();
      return request(`${endpoint(path)}?ref=${encodeURIComponent(ref)}`,{raw});
    },
    async put(path, bytes, sha, message) {
      await ensurePrivate();
      const result = await request(endpoint(path),{method:'PUT', body:{
        message, branch:GITHUB_BRANCH, content:Buffer.from(bytes).toString('base64'), ...(sha && {sha}),
      }});
      if (!result?.content?.sha) throw new ApiError(502,'GitHub did not confirm the write.');
      return result.content.sha;
    },
    async history(path) {
      await ensurePrivate();
      return (await request(`/commits?path=${encodeURIComponent(path)}&sha=${encodeURIComponent(GITHUB_BRANCH)}&per_page=20`) || [])
        .filter(entry => commitPattern.test(entry.sha))
        .map(entry => ({sha:entry.sha,date:entry.commit.author.date,message:entry.commit.message}));
    },
  };
}
export const pathFor = category => `content/${category}.json`;
export async function readCategory(category, repo, ref) {
  if (!categories.includes(category)) throw new ApiError(404,'Unknown category.');
  if (!repo) {
    const bytes = await readFile(join(process.cwd(),'seed','content',category+'.json'),'utf8');
    return {records:recordsSchema(category).parse(JSON.parse(bytes)),sha:null};
  }
  const file = await repo.get(pathFor(category), ref);
  if (!file) return {records:[],sha:null};
  if (file.type !== 'file' || file.encoding !== 'base64') throw new ApiError(502,'Unexpected GitHub file format.');
  return {records:recordsSchema(category).parse(JSON.parse(Buffer.from(file.content,'base64').toString('utf8'))),sha:file.sha};
}
export async function readPublic(repo = configured() ? provider(globalThis.fetch,true) : null) {
  const entries = await Promise.all(categories.filter(key => key !== 'media').map(async key => [key,published((await readCategory(key,repo)).records)]));
  return Object.fromEntries(entries);
}
export async function saveCategory(category, repo, records, sha, message) {
  const bytes = JSON.stringify(recordsSchema(category).parse(records),null,2) + '\n';
  if (Buffer.byteLength(bytes) > 700_000) throw new ApiError(413,'This category exceeds the content size limit.');
  return repo.put(pathFor(category), bytes, sha, message);
}
