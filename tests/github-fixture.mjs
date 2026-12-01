import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export function gitFixture(){
  const contents=new Map();
  const commits=new Map();
  let privacy=true;
  let rejectWrite=false;
  const old=new Map();
  const fetcher=async (url,options)=>{
    const target=new URL(url);
    assert.equal(target.origin,'https://api.github.com');
    const path=decodeURIComponent(target.pathname.split('/').slice(5).join('/'));
    if(target.pathname.split('/').length===4)return Response.json({private:privacy});
    if(target.pathname.endsWith('/commits'))return Response.json(commits.get(target.searchParams.get('path'))||[]);
    assert.match(path,/^(content|media)\//);
    if(options.method==='PUT'){
      const body=JSON.parse(options.body);
      if(rejectWrite||contents.get(path)?.sha!==body.sha){rejectWrite=false;return new Response(null,{status:409});}
      const sha=createHash('sha1').update(body.content).digest('hex');
      const value={type:'file',encoding:'base64',content:body.content,sha};
      contents.set(path,value);
      old.set(sha,value);
      const list=commits.get(path)||[];
      commits.set(path,[{sha,commit:{author:{date:new Date().toISOString()},message:body.message}},...list]);
      return Response.json({content:{sha}});
    }
    const ref=target.searchParams.get('ref');
    const value=ref==='main'?contents.get(path):old.get(ref);
    if(!value)return new Response(null,{status:404});
    if(options.headers.Accept.includes('raw'))return new Response(Buffer.from(value.content,'base64'));
    return Response.json(value);
  };
  return {fetcher,makePublic:()=>{privacy=false;},conflict:()=>{rejectWrite=true;}};
}
