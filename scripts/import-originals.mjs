import {readFile} from 'node:fs/promises';
import {provider,readCategory} from '../lib/github.js';
import {applyCommand,uploadAsset} from '../lib/actions.js';

const items = [
  ['certifications','n8n-workshop','Agentic AI and Workflow Automation with n8n','Workshop-Agentic AI and Workflow Automation using n8n.pdf'],
  ['certifications','power-bi-workshop','Data Visualization and Business Intelligence using Power BI','Workshop-Data Visualization and Business Intelligence using Power BI.pdf'],
  ['certifications','modern-web-development','Modern Web Development Workshop','WorkshopModern Web Development.pdf'],
  ['certifications','master-git','Master Git Today','unstop-git-certification.pdf'],
  ['achievements',null,'Viksit Bharat Young Leaders Dialogue (VBYLD) 2027','Viksit Bharat Young Leaders Dialogue (VBYLD) 2027_Certificate_POORNA CHANDRA MANUPATI.webp'],
  ['achievements',null,'Elite Quiz 5.0 — Certificate of Participation','unstop-elite_quiz_copy.pdf'],
  ['resume',null,'Poorna Chandra — Résumé','Poorna_Chandra_M_Resume_Updated.pdf'],
];
const repo=provider();
for(const [category,id,title,filename] of items){
  const current=await readCategory(category,repo);
  const existing=current.records.find(row=>row.id===id || (row.draft||row.published)?.title===title);
  if(existing?.draft?.assets.length || existing?.published?.assets.length){
    console.log('Kept existing attachment for '+title);
    continue;
  }
  const folder=category==='certifications'?'certificates':category;
  const library=await readCategory('media',repo);
  const old=library.records.flatMap(row=>row.draft?.title===filename?row.draft.assets:[]).find(path=>path.startsWith('media/'+folder+'/'));
  const url='https://example.invalid/?name='+encodeURIComponent(filename);
  const bytes=old?null:await readFile(new URL('../owner-originals/'+filename,import.meta.url));
  const asset=old || (await uploadAsset(new Request(url,{method:'POST',body:bytes}),repo,folder)).path;
  await applyCommand(category,repo,{action:'draft',sha:current.sha,id:existing?.id,value:{...(existing?.draft||existing?.published||{title,order:current.records.length}),assets:[asset]}});
  console.log('Prepared owner-only draft for '+title);
}
