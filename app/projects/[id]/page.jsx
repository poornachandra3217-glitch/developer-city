import { notFound } from 'next/navigation';
import { readPublic } from '../../../lib/github';
import { Record } from '../../../components/PortfolioContent';
export const dynamic = 'force-dynamic';
export default async function ProjectPage({params}) {
  const {id} = await params;
  const project = (await readPublic()).projects.find(row=>row.id === id);
  if (!project) notFound();
  return <main className="narrow detail"><a className="btn" href="/#work">← Developer City</a><p className="eyebrow">Developer Garage</p><h1>{project.title}</h1>
    <Record row={project} category="detail" /></main>;
}
