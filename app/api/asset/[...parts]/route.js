import { published } from '../../../../lib/model';
import { configured, provider, readCategory, ApiError } from '../../../../lib/github';
import { apiFailure, isAsset, mediaResponse } from '../../../../lib/actions';
export const dynamic = 'force-dynamic';
export async function GET(request,{params}) {
  try {
    const {parts} = await params;
    if (!configured() || !isAsset(parts)) throw new ApiError(404,'File unavailable.');
    const path = 'media/' + parts.join('/');
    const repo = provider();
    const category = parts[0] === 'certificates' ? 'certifications' : parts[0];
    const {records} = await readCategory(category,repo);
    if (!published(records).some(record=>record.assets.includes(path))) throw new ApiError(404,'File unavailable.');
    return mediaResponse(await repo.get(path,undefined,true),path,new URL(request.url).searchParams.has('download'));
  } catch (error) { return apiFailure(error); }
}
