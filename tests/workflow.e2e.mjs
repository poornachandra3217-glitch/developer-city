import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import sharp from 'sharp';
import {PDFDocument} from 'pdf-lib';
import {gitFixture} from './github-fixture.mjs';
import {hashPassword,issueSession,ttl} from '../lib/auth.js';
import {mediaUrl} from '../lib/model.js';

async function listen(server){
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return server.address().port;
}
async function freePort(){
  const server=createServer();
  const port=await listen(server);
  await new Promise(resolve=>server.close(resolve));
  return port;
}
async function doc(title){
  const output=await PDFDocument.create();
  output.setTitle(title);
  output.addPage();
  return output.save();
}

test('production HTTP workflow survives logout and an app restart', {timeout:65_000}, async t=>{
  const fixture=gitFixture();
  const git=createServer(async (req,res)=>{
    try{
      const parts=[];
      for await(const chunk of req) parts.push(chunk);
      const result=await fixture.fetcher('https://api.github.com'+req.url,{
        method:req.method,body:Buffer.concat(parts).toString(),headers:{Accept:req.headers.accept},
      });
      res.writeHead(result.status,Object.fromEntries(result.headers));
      res.end(Buffer.from(await result.arrayBuffer()));
    }catch(error){res.writeHead(500);res.end(error.message);}
  });
  const gitPort=await listen(git);
  const tmp=await mkdtemp(join(tmpdir(),'developer-city-test-'));
  const fixtureUrl=join(tmp,'api');
  await writeFile(fixtureUrl,'http://127.0.0.1:'+gitPort);
  const port=await freePort();
  const origin='http://127.0.0.1:'+port;
  const password='isolated test '+randomBytes(18).toString('hex');
  const loginEnv={ADMIN_EMAIL:'owner@example.invalid',ADMIN_PASSWORD_HASH:await hashPassword(password),SESSION_SECRET:randomBytes(48).toString('base64url')};
  const env={...process.env,...loginEnv,NODE_ENV:'production',PORTFOLIO_TEST_GITHUB:fixtureUrl,GITHUB_OWNER:'tester',GITHUB_CONTENT_REPO:'content-test',GITHUB_BRANCH:'main',GITHUB_TOKEN:'fixture-token',NEXT_PUBLIC_SITE_URL:origin};
  let server,logs='';
  async function stop(){
    if(!server || server.exitCode!==null || server.signalCode!==null)return;
    const exit=once(server,'exit');
    server.kill('SIGTERM');
    await exit;
  }
  t.after(async ()=>{
    await stop();
    git.closeAllConnections();
    git.close();
    await rm(tmp,{recursive:true,force:true});
  });
  async function start(){
    server=spawn(process.execPath,['--import','./tests/http-preload.mjs','node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{env});
    server.stdout.on('data',chunk=>{logs+=chunk;});
    server.stderr.on('data',chunk=>{logs+=chunk;});
    for(let tries=0;tries<75;tries++){
      try{if((await fetch(origin+'/admin/login')).ok)return;}catch{}
      await delay(120);
    }
    assert.fail('Server failed to start: '+logs);
  }
  let cookie='';
  async function call(path,{body,auth=true,csrf=origin,method,contentType='application/json'}={}){
    return fetch(origin+path,{method:method || (body===undefined?'GET':'POST'),redirect:'manual',headers:{
      ...(auth&&cookie&&{cookie}),...(body!==undefined&&{origin:csrf,'content-type':contentType}),
    },...(body!==undefined&&{body:contentType==='application/json'?JSON.stringify(body):body})});
  }
  const owner='/api/owner/';
  async function ok(path,options){
    const result=await call(path,options);
    assert.ok(result.ok,`${result.status} ${path} ${await result.clone().text()} ${logs}`);
    return result.json();
  }
  const upload=(folder,name,body)=>ok(owner+'upload/'+folder+'?name='+name,{body,contentType:'application/octet-stream'});
  const save=(scope,value,sha=null,id,action='publish')=>ok(owner+'content/'+scope,{body:{action,sha,...(id&&{id}),value}});
  await start();
  assert.equal((await call('/admin')).status,307);
  assert.equal((await call(owner+'content/projects',{body:{},auth:false})).status,401);
  assert.equal((await call(owner+'login',{body:{email:loginEnv.ADMIN_EMAIL,password},csrf:'https://other.invalid'})).status,403);
  const login=await call(owner+'login',{body:{email:loginEnv.ADMIN_EMAIL,password}});
  assert.equal(login.status,200);
  const header=login.headers.get('set-cookie');
  for(const attribute of ['__Host-portfolio=','HttpOnly','Secure','SameSite=strict','Max-Age=14400'])assert.ok(header.toLowerCase().includes(attribute.toLowerCase()));
  cookie=header.split(';')[0];
  assert.equal((await call('/admin')).status,200);
  const screenshot=await sharp({create:{width:8,height:8,channels:3,background:'#448888'}}).png().toBuffer();
  const projectAsset=await upload('projects','test.png',screenshot);
  const project={title:'Workflow integration project',assets:[projectAsset.path]};
  const draft=await save('projects',project,null,undefined,'draft');
  assert.equal((await call(mediaUrl(projectAsset.path),{auth:false})).status,404);
  const projectLive=await save('projects',project,draft.sha,draft.id);
  const publishedHtml=await (await call('/',{auth:false})).text();
  assert.match(publishedHtml,/Workflow integration project/);
  assert.equal((await call('/projects/'+projectLive.id,{auth:false})).status,200);
  assert.equal((await call(mediaUrl(projectAsset.path),{auth:false})).headers.get('content-type'),'image/png');
  const certificate=await upload('certificates','certificate.pdf',await doc('Certificate'));
  await save('certifications',{title:'Workflow certificate',assets:[certificate.path]});
  assert.equal((await call(mediaUrl(certificate.path),{auth:false})).headers.get('content-type'),'application/pdf');
  const original=await upload('resume','old.pdf',await doc('Before'));
  const resume=await save('resume',{title:'Résumé',assets:[original.path]});
  const replacement=await upload('resume','new.pdf',await doc('After'));
  await save('resume',{title:'Résumé',assets:[replacement.path]},resume.sha,resume.id);
  assert.equal((await call(mediaUrl(original.path),{auth:false})).status,404);
  assert.match((await call(mediaUrl(replacement.path)+'?download=1',{auth:false})).headers.get('content-disposition'),/^attachment/);
  const logout=await call(owner+'logout',{body:{}});
  assert.match(logout.headers.get('set-cookie'),/Max-Age=0/i);
  cookie='';
  assert.equal((await call(owner+'backup')).status,401);
  Object.assign(process.env,loginEnv);
  cookie='__Host-portfolio='+issueSession(Date.now()-(ttl+1)*1000);
  assert.equal((await call(owner+'content/projects',{body:{}})).status,401);
  await stop();
  await start();
  const restarted=await (await call('/',{auth:false})).text();
  assert.match(restarted,/Workflow integration project/);
  assert.match(restarted,/Workflow certificate/);
  assert.ok(restarted.includes(mediaUrl(replacement.path)));
});
