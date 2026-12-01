'use client';
import { useMemo, useState } from 'react';
import City from './City';
import { districts } from './districts';
import { DistrictContent, Record } from './PortfolioContent';

const empty = {};
export default function Portfolio({data}) {
  const [mode,setMode]=useState('intro');
  const [tab,setTab]=useState('garage');
  const settings=data.settings[0] || empty;
  const profile=data.profile[0] || {};
  const locations=useMemo(()=>districts.flatMap(place=>{
    const record=data['world-config'].find(entry=>entry.location===place.id || entry.id===place.id);
    return record?.hidden?[]:[{...place,name:record?.title || place.name,description:record?.description}];
  }),[data]);
  const recruiter=()=>{
    setMode('recruiter');
    document.getElementById('work')?.scrollIntoView();
  };
  const resume=data.resume[0]?.assets[0];
  return <div className="portfolio" style={{'--accent':settings.accent || '#f8ab6a'}}>
    <header className="site-header">
      <a href="/" className="brand"><span className="brand-icon" aria-hidden>◈</span><span>{settings.title || 'Developer City'}</span></a>
      <nav aria-label="Portfolio"><a href="#city">Explore city</a><a href="#work" onClick={()=>setMode('recruiter')}>Portfolio</a><a href="#contact" onClick={()=>setMode('recruiter')}>Contact</a></nav>
      <a className="btn glass owner-link" href="/admin">Owner access ↗</a>
    </header>
    <main>
      <section className="city-hero" id="city" aria-label="Interactive city">
        <City data={data} locations={locations} settings={settings} mode={mode} setMode={setMode} goRecruiter={recruiter}/>
      </section>
      <section className="district-strip" aria-label="Portfolio locations">
        {locations.map(place=><a key={place.id} style={{'--pin':place.tint}} href="#work" onClick={()=>{setTab(place.id);setMode('recruiter');}}><span>{place.icon}</span>{place.name}<small>↗</small></a>)}
      </section>
      <section id="work" className="recruiter">
        <header className="section-heading"><div><p className="eyebrow">Recruiter view</p><h2>{profile.title || 'Portfolio'}</h2><p className="muted">{profile.subtitle} {profile.location && <span>· {profile.location}</span>}</p></div>
          {resume && <a className="btn primary" href={'/api/asset/'+resume.split('/').slice(1).join('/')+'?download=1'}>Download résumé ↓</a>}</header>
        {profile.description && <p className="profile-intro">{profile.description}</p>}
        <nav className="section-tabs" aria-label="Recruiter sections">{districts.map(place=><button key={place.id} className={tab===place.id?'selected':''} aria-pressed={tab===place.id} onClick={()=>setTab(place.id)}>{locations.find(x=>x.id===place.id)?.name || place.name}</button>)}</nav>
        <DistrictContent data={data} district={tab}/>
        {data.projects.some(p=>p.featured) && tab!=='garage' && <section className="content-section"><h2>Featured projects</h2><div className="record-grid">{data.projects.filter(p=>p.featured).map(row=><Record key={row.id} row={row} category="projects"/>)}</div></section>}
      </section>
      <footer id="contact" className="site-footer"><div><strong>{profile.title}</strong><p className="muted">{profile.subtitle}</p></div>
        <div className="link-row">{profile.email && <a href={'mailto:'+profile.email}>Email ↗</a>}{data['social-links'].map(item=><a href={item.link} key={item.id} rel="noreferrer" target="_blank">{item.title} ↗</a>)}</div>
      </footer>
    </main>
  </div>;
}
