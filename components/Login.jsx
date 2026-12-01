'use client';
import {useState} from 'react';
export default function Login({configured}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(event){
    event.preventDefault();
    const data=Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);setError('');
    try{
      const result=await fetch('/api/owner/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      if(result.ok){window.location.replace('/admin');return;}
      const message=await result.json().catch(()=>({}));
      setError(message.error || (result.status===429?'Too many attempts. Try again later.':'Sign-in failed.'));
    }catch{setError('The connection failed. Try again.');}
    finally{setBusy(false);}
  }
  return <section className="login-card">
    <p className="eyebrow">Developer Control Center</p><h1>Owner access</h1>
    {!configured && <p role="status" className="notice">Owner login requires server configuration.</p>}
    <form onSubmit={submit}>
      <label>Email<input type="email" name="email" autoComplete="username" maxLength={254} required/></label>
      <label>Password<input type="password" name="password" autoComplete="current-password" maxLength={256} required/></label>
      {error && <p role="alert" className="notice error">{error}</p>}
      <button className="btn primary" disabled={!configured||busy}>{busy?'Signing in…':'Sign in ↗'}</button>
    </form>
    <a href="/">← Public portfolio</a>
  </section>;
}
