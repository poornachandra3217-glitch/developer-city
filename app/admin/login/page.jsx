import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {cookieName,isConfigured,validSession} from '../../../lib/auth';
import Login from '../../../components/Login';
export const metadata={title:'Owner sign-in',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default async function LoginPage(){
  if(validSession((await cookies()).get(cookieName())?.value)) redirect('/admin');
  return <main className="login-page"><a className="brand" href="/"><span className="brand-icon">◈</span> Developer City</a><Login configured={isConfigured()}/></main>;
}
