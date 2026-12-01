import { test } from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import {gitFixture} from './github-fixture.mjs';
import { authenticate,hashPassword,issueSession,validSession,sameOrigin,ttl } from '../lib/auth.js';
import { applyCommand,isAsset,uploadAsset } from '../lib/actions.js';
import { provider,readCategory,readPublic } from '../lib/github.js';
import { canDeliver, itemSchema } from '../lib/model.js';

test('owner password, signed expiry, credential rotation and origin validation',async t=>{
  const password='test-only '+randomBytes(18).toString('hex');
  t.mock.method(Date,'now',()=>1000);
  process.env.ADMIN_EMAIL='owner@example.invalid';
  process.env.ADMIN_PASSWORD_HASH=await hashPassword(password);
  process.env.SESSION_SECRET=randomBytes(48).toString('base64url');
  assert.equal(await authenticate('owner@example.invalid',password),true);
  assert.equal(await authenticate('owner@example.invalid','incorrect'),false);
  assert.equal(await authenticate('other@example.invalid',password),false);
  const cookie=issueSession();
  assert.ok(validSession(cookie));
  assert.equal(validSession(cookie,1000+ttl*1000),false);
  assert.equal(validSession('a'+cookie),false);
  process.env.SESSION_SECRET=randomBytes(48).toString('base64url');
  assert.equal(validSession(cookie),false);
  assert.equal(sameOrigin(new Request('https://example.invalid/api',{headers:{origin:'https://example.invalid'}})),true);
  assert.equal(sameOrigin(new Request('https://example.invalid/api',{headers:{origin:'https://other.invalid'}})),false);
  assert.equal(sameOrigin(new Request('https://example.invalid/api')),false);
});

function connect(){
  Object.assign(process.env,{GITHUB_OWNER:'tester',GITHUB_CONTENT_REPO:'content-test',GITHUB_BRANCH:'main',GITHUB_TOKEN:'fixture-token'});
  const fixture=gitFixture();
  return {repo:provider(fixture.fetcher),fixture};
}
const request=(filename,body)=>new Request('https://example.invalid/?name='+encodeURIComponent(filename),{method:'POST',body});

test('GitHub Contents contract: uploads, publishing, drafts, replacement, restoration and conflicts',async ()=>{
  const {repo,fixture}=connect();
  const image=await sharp({create:{width:16,height:16,channels:3,background:'orange'}}).png().toBuffer();
  const pdf=await PDFDocument.create();
  pdf.addPage();
  const pdfBytes=await pdf.save();
  const img=await uploadAsset(request('screenshot.png',image),repo,'projects');
  const certificate=await uploadAsset(request('certificate.pdf',pdfBytes),repo,'certificates');
  const resume=await uploadAsset(request('resume.pdf',pdfBytes),repo,'resume');
  assert.deepEqual(await repo.get(img.path,undefined,true),image);
  assert.equal(canDeliver(await readPublic(repo),img.path),false);
  const value={title:'New project',assets:[img.path]};
  const draft=await applyCommand('projects',repo,{action:'draft',value,sha:null});
  assert.equal((await readPublic(repo)).projects.length,0);
  const live=await applyCommand('projects',repo,{action:'publish',value,sha:draft.sha,id:draft.id});
  const publication=await readPublic(provider(fixture.fetcher));
  assert.equal(publication.projects[0].title,value.title);
  assert.equal(canDeliver(publication,img.path),true);
  const change=await applyCommand('projects',repo,{action:'draft',value:{...value,title:'Private revision'},sha:live.sha,id:live.id});
  assert.equal((await readPublic(repo)).projects[0].title,value.title);
  await assert.rejects(applyCommand('projects',repo,{action:'delete',sha:live.sha,id:live.id}),{status:409});
  fixture.conflict();
  await assert.rejects(applyCommand('projects',repo,{action:'delete',sha:change.sha,id:live.id}),{status:409});
  assert.equal((await readCategory('projects',repo)).sha,change.sha);
  const copy=await applyCommand('projects',repo,{action:'duplicate',sha:change.sha,id:live.id});
  assert.equal(copy.records.length,2);
  const unpublished=await applyCommand('projects',repo,{action:'unpublish',sha:copy.sha,id:live.id});
  assert.equal(canDeliver(await readPublic(repo),img.path),false);
  await applyCommand('projects',repo,{action:'restore',sha:unpublished.sha,revision:live.sha});
  assert.equal(canDeliver(await readPublic(repo),img.path),true);

  await applyCommand('certifications',repo,{action:'publish',sha:null,value:{title:'New certificate',assets:[certificate.path]}});
  const first=await applyCommand('resume',repo,{action:'publish',sha:null,value:{title:'Résumé',assets:[resume.path]}});
  const replacement=await uploadAsset(request('replacement.pdf',pdfBytes),repo,'resume');
  const second=await applyCommand('resume',repo,{action:'publish',sha:first.sha,id:first.id,value:{title:'New résumé',assets:[replacement.path]}});
  const after=await readPublic(provider(fixture.fetcher));
  assert.equal(canDeliver(after,certificate.path),true);
  assert.equal(canDeliver(after,resume.path),false);
  assert.equal(canDeliver(after,replacement.path),true);
  await applyCommand('resume',repo,{action:'restore',sha:second.sha,revision:first.sha});
  assert.equal(canDeliver(await readPublic(repo),resume.path),true);
  await assert.rejects(uploadAsset(request('wrong.png',pdfBytes),repo,'projects'),{status:415});
  await assert.rejects(uploadAsset(request('wrong.svg',image),repo,'projects'),{status:415});
  await assert.rejects(uploadAsset(request('huge.png',Buffer.alloc(3_500_001)),repo,'projects'),{status:413});
  fixture.makePublic();
  await assert.rejects(readPublic(provider(fixture.fetcher)),{status:503});
});

test('schema rejects unsafe links, external media paths and wrong asset categories',()=>{
  assert.equal(itemSchema('projects').safeParse({title:'x',repo:'javascript:alert(0)'}).success,false);
  assert.equal(itemSchema('projects').safeParse({title:'x',assets:['media/profile/12345678-1234-1234-1234-123456789abc.jpg']}).success,false);
  assert.equal(isAsset(['..','secret.json']),false);
  assert.equal(isAsset(['projects','../secret.json']),false);
});

test('initial public data excludes owner-only originals',async ()=>{
  const data=await readPublic(null);
  assert.ok(data.projects.some(record=>record.id==='foodflow-360'));
  assert.deepEqual(data.resume,[]);
  assert.equal(data.profile[0].email,undefined);
  assert.equal(Object.hasOwn(data,'media'),false);
});
