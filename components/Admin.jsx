'use client';
import {useEffect,useState} from 'react';
import {categories,fields,itemSchema,mediaCategories,mediaCategory,mediaUrl} from '../lib/model';
import {Record} from './PortfolioContent';
import {districts} from './districts';
const labels={overview:'Overview',profile:'Edit Profile',projects:'Projects',certifications:'Certifications',skills:'Skills',education:'Education',experience:'Experience',achievements:'Achievements',resume:'Résumé',media:'Media Library','social-links':'Social Links','world-config':'3D Locations',settings:'World Settings',backup:'Content Backup',account:'Account Settings'};
const fieldLabels={title:'Title / name',subtitle:'Subtitle / issuer',description:'Description / biography',stack:'Technology stack',algorithms:'Algorithms',repo:'Repository URL',live:'Live project URL',link:'External URL',location:'Location',email:'Professional email',date:'Date or period',intro:'Intro text',accent:'Accent color',ambient:'Ambient sound control',lighting:'Default lighting',graphics:'Graphics quality',billboard:'Billboard text',hidden:'Hide in 3D world'};
const selects={ambient:['off','on'],lighting:['golden','night'],graphics:['standard','low']};
const blank=()=>({title:'',assets:[],featured:false,order:0});
async function api(endpoint,options){
  const response=await fetch('/api/owner/'+endpoint,{cache:'no-store',...options});
  if(response.status===401){window.location.replace('/admin/login');throw new Error('Owner session expired.');}
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error || 'The request could not be completed.');
  return result;
}
const post=(endpoint,body)=>api(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const format=date=>new Date(date).toLocaleString();

export default function Admin({storage}){
  const [section,setSection]=useState('overview');
  const [overview,setOverview]=useState(null);
  const [current,setCurrent]=useState(null);
  const [media,setMedia]=useState([]);
  const [form,setForm]=useState(blank);
  const [id,setId]=useState(null);
  const [status,setStatus]=useState(null);
  const [working,setWorking]=useState(false);
  const [preview,setPreview]=useState(false);
  const [history,setHistory]=useState([]);
  const [folder,setFolder]=useState('projects');
  const [version,setVersion]=useState('');
  const [reload,setReload]=useState(0);
  const active=categories.includes(section) && section!=='media';
  const folderFor=mediaCategory(section);
  const selectRecord=row=>{setId(row?.id || null);setForm(row?.draft || row?.published || blank());setPreview(false);setVersion('');};
  const navigate=next=>{setSection(next);setCurrent(null);setHistory([]);setStatus(null);setOverview(null);selectRecord(null);};
  useEffect(()=>{
    if(!storage)return;
    let alive=true;
    async function load(){
      try{
        if(section==='overview'){
          const summary=await api('overview');
          if(alive)setOverview(summary);
        }else if(section==='media'){
          const library=await api('content/media');
          if(alive)setMedia(library.records);
        }else if(active){
          const [data,library]=await Promise.all([api('content/'+section),folderFor?api('content/media'):Promise.resolve({records:[]})]);
          if(alive){setCurrent(data);setMedia(library.records);}
        }
      }catch(error){if(alive)setStatus({error:true,text:error.message});}
    }
    load();
    return()=>{alive=false;};
  },[section,storage,active,folderFor,reload]);
  async function run(fn){
    setStatus(null);setWorking(true);
    try{await fn();}
    catch(error){setStatus({error:true,text:error.message});}
    finally{setWorking(false);}
  }
  async function persist(action){
    if(!current)return;
    if(action==='delete' && !window.confirm('Delete this record from the current portfolio? Its Git history will remain.'))return;
    if(action==='restore' && !window.confirm('Restore all records in this category to the selected revision?'))return;
    const result=await post('content/'+section,{action,sha:current.sha,...(id&&action!=='restore'?{id}:{}),...(action==='restore'?{revision:version}:{}),...(['publish','draft'].includes(action)?{value:form}:{})});
    setCurrent(result);
    const selected=result.records.find(row=>row.id===result.id);
    selectRecord(selected);
    setStatus({text:{publish:'Published to the portfolio.',draft:'Draft saved to GitHub.',delete:'Record deleted.',unpublish:'Record unpublished.',duplicate:'Draft copy created.',restore:'Category restored.'}[action]});
    setHistory([]);
  }
  async function upload(file){
    if(!file)return;
    const target=folderFor || folder;
    const result=await api(`upload/${target}?name=${encodeURIComponent(file.name)}`,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file});
    if(active)setForm(value=>({...value,assets:section==='resume'?[result.path]:[...value.assets,result.path]}));
    setMedia((await api('content/media')).records);
    setStatus({text:'Original uploaded to the private repository.'});
  }
  const selected=current?.records.find(row=>row.id===id);
  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <a href="/" className="brand"><span className="brand-icon">◈</span> Developer City</a>
      <p className="eyebrow">Owner dashboard</p>
      <nav aria-label="Dashboard">
        {Object.entries(labels).map(([key,label])=><button key={key} disabled={working} aria-current={section===key?'page':undefined} onClick={()=>navigate(key)}>{label}<span aria-hidden>›</span></button>)}
      </nav>
      <button className="btn glass" disabled={working} onClick={()=>run(async()=>{await post('logout',{});window.location.replace('/admin/login');})}>Sign out ↗</button>
    </aside>
    <main className="admin-main">
      <header className="admin-heading"><div><p className="eyebrow">Developer Control Center</p><h1>{labels[section]}</h1></div><a className="btn glass" href="/" target="_blank" rel="noreferrer">View portfolio ↗</a></header>
      {!storage && <p className="notice" role="status">Connect the private GitHub content repository in your server environment to enable editing.</p>}
      {status && <p className={'notice'+(status.error?' error':'')} role={status.error?'alert':'status'}>{status.text}</p>}
      {section==='overview' && storage && (overview ? <div className="stats">{Object.entries(overview).filter(([key])=>!['settings','world-config'].includes(key)).map(([key,value])=><button key={key} onClick={()=>navigate(key)}><span>{labels[key]}</span><strong>{value.total}</strong><small>{value.published} published · {value.drafts} drafts</small></button>)}</div> : !status && <p role="status">Loading content counts…</p>)}
      {section==='account' && <div className="admin-panel"><h2>Owner credentials</h2><p>The session expires after four hours. Change the owner email or password hash and rotate the signing secret in your hosting environment to invalidate existing sessions.</p><button className="btn primary" disabled={working} onClick={()=>run(async()=>{await post('logout',{});window.location.replace('/admin/login');})}>Sign out</button></div>}
      {section==='backup' && storage && <div className="admin-panel"><h2>Content and versions</h2><p>Export the validated JSON records, including drafts and media references. To back up the original media files and all commit history, clone the private repository.</p><a className="btn primary" href="/api/owner/backup">Export JSON ↓</a><p>Open a content category and choose Version history to restore its records from an earlier commit.</p></div>}
      {section==='media' && storage && <div className="admin-panel"><h2>Original files</h2><label>Upload folder<select value={folder} onChange={e=>setFolder(e.target.value)}>{mediaCategories.map(item=><option key={item}>{item}</option>)}</select></label>
          <label>Choose an image or PDF<input disabled={working} type="file" accept=".pdf,.jpg,.jpeg,.webp,.png" onChange={e=>{const file=e.target.files?.[0];e.target.value='';run(()=>upload(file));}}/></label>
          <div className="admin-list">{media.map(row=><a className="btn glass" key={row.id} href={mediaUrl(row.draft.assets[0],true)} target="_blank" rel="noreferrer">{row.draft.title} ↗</a>)}</div>
        </div>}
      {active && storage && !current && !status && <p role="status">Loading records…</p>}
      {active && current && <div className="editor-layout">
        <section className="admin-panel records">
          <div className="editor-row"><h2>Records</h2><button className="btn glass" disabled={working} onClick={()=>selectRecord(null)}>+ New</button></div>
          <div className="admin-list">{[...current.records].sort((a,b)=>(a.draft||a.published).order-(b.draft||b.published).order).map(row=><button key={row.id} disabled={working} className={row.id===id?'selected':''} onClick={()=>selectRecord(row)}><strong>{(row.draft||row.published).title}</strong><small>{row.published?(row.draft?'Live · draft changes':'Published'):'Draft'}</small></button>)}</div>
          <button className="btn glass" disabled={working} onClick={()=>{selectRecord(null);setCurrent(null);setStatus(null);setReload(v=>v+1);}}>Reload records</button>
          <button className="btn glass" disabled={working} onClick={()=>run(async()=>{const list=await api('history/'+section);setHistory(list);if(!list.length)setStatus({text:'No commits for this category yet.'});})}>Version history</button>
          {!!history.length && <div className="version-picker"><label>Revision<select value={version} onChange={e=>setVersion(e.target.value)}><option value="">Select a commit</option>{history.map(commit=><option value={commit.sha} key={commit.sha}>{format(commit.date)} · {commit.message.split('\n')[0]}</option>)}</select></label><button className="btn glass" disabled={!version||working} onClick={()=>run(()=>persist('restore'))}>Restore revision</button></div>}
        </section>
        <section className="admin-panel">
          <div className="editor-row"><h2>{preview?'Preview':id?'Edit record':'New record'}</h2><button className="btn glass" onClick={()=>{if(preview){setPreview(false);return;}const result=itemSchema(section).safeParse(form);if(result.success){setStatus(null);setPreview(true);}else setStatus({error:true,text:result.error.issues[0].message});}}>{preview?'Back to form':'Preview ↗'}</button></div>
          {preview ? <Record row={form} category={section} owner/> : <form onSubmit={e=>{e.preventDefault();run(()=>persist('draft'));}}>
            {fields[section].map(field=>{
              const update=value=>{
                const next={...form,[field]:value};
                if (value==='' && field!=='title') delete next[field];
                setForm(next);
              };
              if(field==='hidden')return <label key={field} className="check"><input type="checkbox" checked={form.hidden||false} onChange={e=>update(e.target.checked)}/>{fieldLabels[field]}</label>;
              if(selects[field]||section==='world-config'&&field==='location')return <label key={field}>{fieldLabels[field]}<select value={form[field]||''} onChange={e=>update(e.target.value)}><option value="">Select</option>{(selects[field]||districts.map(place=>place.id)).map(option=><option key={option}>{option}</option>)}</select></label>;
              return <label key={field}>{fieldLabels[field]}{['description','algorithms'].includes(field)?<textarea value={form[field]||''} onChange={e=>update(e.target.value)} rows={4}/>:<input value={form[field]||''} required={field==='title'} type={field==='email'?'email':['repo','live','link'].includes(field)?'url':'text'} onChange={e=>update(e.target.value)}/>}</label>;
            })}
            <label>Display order<input type="number" min="0" max="9999" value={form.order} onChange={e=>setForm({...form,order:Number(e.target.value)})}/></label>
            {section==='projects' && <label className="check"><input type="checkbox" checked={form.featured} onChange={e=>setForm({...form,featured:e.target.checked})}/> Featured in the garage</label>}
            {folderFor && <div className="attachment-tools">
              <label>Attach from Media Library<select value="" onChange={e=>{const path=e.target.value;if(path)setForm({...form,assets:section==='resume'?[path]:[...form.assets,path]});}}><option value="">Choose an uploaded file</option>{media.flatMap(row=>row.draft?.assets.filter(path=>path.startsWith('media/'+folderFor+'/')&&!form.assets.includes(path)).map(path=><option key={path} value={path}>{row.draft.title}</option>)||[])}</select></label>
              <label>Upload and attach<input disabled={working||form.assets.length>=12} type="file" accept={section==='resume'?'.pdf':section==='profile'?'.webp,.png,.jpeg,.jpg':'.pdf,.webp,.png,.jpeg,.jpg'} onChange={e=>{const file=e.target.files?.[0];e.target.value='';run(()=>upload(file));}}/></label>
              {form.assets.map((path,index)=><div className="asset-row" key={path}><a href={mediaUrl(path,true)} target="_blank" rel="noreferrer">{media.find(row=>row.draft.assets.includes(path))?.draft.title || 'Attachment '+(index+1)} ↗</a>{index>0&&<button type="button" className="btn glass" onClick={()=>setForm({...form,assets:[path,...form.assets.filter(item=>item!==path)]})}>Move first</button>}<button type="button" className="btn glass" onClick={()=>setForm({...form,assets:form.assets.filter(item=>item!==path)})}>Detach</button></div>)}
            </div>}
            <button className="btn glass" disabled={working}>Save draft</button>
          </form>}
          <div className="editor-actions">
            <button className="btn primary" disabled={working} onClick={()=>run(()=>persist('publish'))}>Publish ↗</button>
            {selected?.published && <button className="btn glass" disabled={working} onClick={()=>run(()=>persist('unpublish'))}>Unpublish</button>}
            {id && <><button className="btn glass" disabled={working} onClick={()=>run(()=>persist('duplicate'))}>Duplicate saved record</button><button className="btn danger" disabled={working} onClick={()=>run(()=>persist('delete'))}>Delete</button></>}
          </div>
        </section>
      </div>}
    </main>
  </div>;
}
