import { mediaUrl } from '../lib/model';

export function Assets({assets = [],title,owner = false,cover = true}) {
  return <>{assets.map((path,index) => {
    const url = mediaUrl(path,owner);
    const pdf = path.endsWith('.pdf');
    return <div className="asset" key={path}>
      {!pdf && cover && index === 0 && <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={title} loading="lazy" /></a>}
      <a href={url} target="_blank" rel="noreferrer">{pdf ? 'Open PDF ↗' : `View image ${index+1} ↗`}</a>
      <a href={url+'?download=1'}> Download ↓</a>
    </div>;
  })}</>;
}
export function Record({row, category, owner = false}) {
  return <article className="record">
    {row.subtitle && <p className="eyebrow">{row.subtitle}</p>}
    <h3>{category === 'projects' && !owner ? <a href={'/projects/'+row.id}>{row.title} <small>↗</small></a> : row.title}</h3>
    {row.date && <p className="muted">{row.date}</p>}
    {row.description && <p>{row.description}</p>}
    {row.stack && <p className="tech">{row.stack}</p>}
    {row.algorithms && <p className="muted">{row.algorithms}</p>}
    <Assets assets={row.assets} title={row.title} owner={owner} />
    <div className="link-row">{[[row.repo,'Repository'],[row.live,'Live project'],[row.link,category === 'certifications' ? 'Credential' : category === 'social-links' ? row.title : 'Documentation']].filter(([link])=>link).map(([link,label])=>
      <a key={label} href={link} target="_blank" rel="noreferrer">{label} ↗</a>)}</div>
  </article>;
}
export const sections = {
  garage:['projects'], lab:['skills'], museum:['certifications','achievements'],
  campus:['education'], office:['profile','experience','resume'], contact:['social-links'],
};
const labels = {projects:'Selected projects',skills:'Technical skills',certifications:'Certifications and workshops',achievements:'Achievements',education:'Education',profile:'About me',experience:'Experience',resume:'Résumé','social-links':'Find me online'};
export function DistrictContent({data, district}) {
  const categories = sections[district] || [];
  const contact = district === 'contact' && data.profile[0]?.email;
  return <>{contact && <p><a className="btn" href={'mailto:'+contact}>Email Poorna ↗</a></p>}{categories.filter(category=>data[category]?.length).map(category =>
    <section className="content-section" key={category}>
      <h2>{labels[category]}</h2>
      <div className="record-grid">{data[category].map(row => <Record key={row.id} row={row} category={category} />)}</div>
    </section>
  )}{!contact && !categories.some(category => data[category]?.length) && <p className="muted">No published entries for this location.</p>}</>;
}
