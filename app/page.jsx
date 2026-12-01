import { configured, readPublic } from '../lib/github';
import Portfolio from '../components/Portfolio';
export const dynamic = 'force-dynamic';
export default async function Home() {
  try { return <Portfolio data={await readPublic()} />; }
  catch(error) {
    console.error('Published portfolio load failed', error?.name);
    return <main className="narrow"><a href="/admin">Owner access ↗</a><h1>Developer City</h1><p>{configured() ? 'Published content is temporarily unavailable.' : 'Portfolio content could not be loaded.'}</p><a className="btn" href="/">Try again</a></main>;
  }
}
