import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {cookieName,validSession} from '../../lib/auth';
import {configured} from '../../lib/github';
import Admin from '../../components/Admin';
export const metadata={title:'Owner dashboard',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default async function AdminPage(){
  if (!validSession((await cookies()).get(cookieName())?.value)) redirect('/admin/login');
  return <Admin storage={configured()}/>;
}
