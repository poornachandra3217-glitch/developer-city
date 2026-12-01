import {readFileSync} from 'node:fs';
const stateFile=process.env.PORTFOLIO_TEST_GITHUB;
if(!stateFile || process.env.GITHUB_TOKEN!=='fixture-token')throw new Error('The GitHub test fixture is available only in an isolated test process.');
const underlyingFetch=globalThis.fetch;
globalThis.fetch=(resource, options)=>{
  const url=new URL(resource instanceof Request ? resource.url : resource);
  if(url.hostname==='api.github.com'){
    const base=readFileSync(stateFile,'utf8').trim();
    return underlyingFetch(base+url.pathname+url.search,options);
  }
  return underlyingFetch(resource,options);
};
