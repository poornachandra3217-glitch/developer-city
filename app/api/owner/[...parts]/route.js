import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { authenticate, cookieName, cookieOptions, isConfigured, issueSession, sameOrigin, ttl, validSession } from '../../../../lib/auth';
import { categories } from '../../../../lib/model';
import { ApiError, configured, pathFor, provider, readCategory } from '../../../../lib/github';
import { apiFailure, applyCommand, isAsset, jsonBody, mediaResponse, uploadAsset } from '../../../../lib/actions';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const api = (data,status = 200) => NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const verify = request => {
  if (!validSession(request.cookies.get(cookieName())?.value)) throw new ApiError(401,'Owner session required.');
};

export async function GET(request, {params}) {
  try {
    verify(request);
    const {parts} = await params;
    const [endpoint,category] = parts;
    if (endpoint === 'status' && parts.length === 1) return api({storage:configured()});
    const repo = provider();
    if (endpoint === 'asset' && isAsset(parts.slice(1))) {
      const path = 'media/' + parts.slice(1).join('/');
      return mediaResponse(await repo.get(path,undefined,true),path,new URL(request.url).searchParams.has('download'));
    }
    if (endpoint === 'overview' && parts.length === 1) {
      const counts = await Promise.all(categories.map(async key => {
        const {records} = await readCategory(key,repo);
        return [key,{total:records.length,published:records.filter(row=>row.published).length,drafts:key==='media'?0:records.filter(row=>row.draft).length}];
      }));
      return api(Object.fromEntries(counts));
    }
    if (endpoint === 'backup' && parts.length === 1) {
      const data = Object.fromEntries(await Promise.all(categories.map(async key => [key,(await readCategory(key,repo)).records])));
      return NextResponse.json({exportedAt:new Date().toISOString(),data},{headers:{'Cache-Control':'private, no-store','Content-Disposition':'attachment; filename="portfolio-backup.json"'}});
    }
    if (parts.length === 2 && categories.includes(category)) {
      if (endpoint === 'content') return api(await readCategory(category,repo));
      if (endpoint === 'history') return api(await repo.history(pathFor(category)));
    }
    throw new ApiError(404,'Unknown endpoint.');
  } catch (error) { return apiFailure(error); }
}
export async function POST(request, {params}) {
  try {
    if (!sameOrigin(request)) throw new ApiError(403,'Request origin rejected.');
    const {parts} = await params;
    const [endpoint,category] = parts;
    if (endpoint === 'login' && parts.length === 1) {
      if (!isConfigured()) throw new ApiError(503,'Owner credentials are not configured.');
      const {email,password} = await jsonBody(request,2048) || {};
      if (!await authenticate(email,password)) throw new ApiError(401,'Invalid email or password.');
      const result = api({ok:true});
      result.cookies.set(cookieName(),issueSession(),{...cookieOptions(),maxAge:ttl});
      return result;
    }
    verify(request);
    if (endpoint === 'logout' && parts.length === 1) {
      const result = api({ok:true});
      result.cookies.set(cookieName(),'',{...cookieOptions(),maxAge:0});
      return result;
    }
    if (parts.length === 2) {
      const repo = provider();
      if (endpoint === 'content') {
        const input = await jsonBody(request);
        const result = await applyCommand(category,repo,input);
        if (['publish','unpublish','delete','restore'].includes(input.action)) revalidateTag('portfolio-public',{expire:0});
        return api(result);
      }
      if (endpoint === 'upload') return api(await uploadAsset(request,repo,category),201);
    }
    throw new ApiError(404,'Unknown endpoint.');
  } catch (error) { return apiFailure(error); }
}
