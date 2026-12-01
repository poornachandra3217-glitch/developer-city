'use client';
import { useEffect, useRef, useState } from 'react';
import { DistrictContent } from './PortfolioContent';

const allowed = new Set(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright']);
const start = {x:0,z:80,angle:0};
function playAmbient(audio,night) {
  if (!audio.current) {
    const ctx = new AudioContext();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    const tones=[55,82.41,110].map(frequency => {
      const osc=ctx.createOscillator();
      osc.frequency.value=frequency;
      osc.type='sine';
      osc.connect(gain);
      osc.start();
      return osc;
    });
    audio.current={ctx,gain,tones};
  }
  const {ctx,gain,tones}=audio.current;
  ctx.resume().catch(()=>{});
  tones[0].frequency.setTargetAtTime(night?49:55,ctx.currentTime,.4);
  gain.gain.setTargetAtTime(.035,ctx.currentTime,.3);
}
export default function City({data, locations, settings, mode, setMode, goRecruiter}) {
  const canvas=useRef(null);
  const surface=useRef(null);
  const marker=useRef(null);
  const keys=useRef(new Set());
  const audio=useRef(null);
  const state=useRef({...start,vehicle:false,night:settings.lighting==='night',play:false,walking:false,intro:0});
  const live=useRef({locations});
  live.current.locations=locations;
  const [ready,setReady]=useState(false);
  const [failed,setFailed]=useState(false);
  const [night,setNight]=useState(state.current.night);
  const [vehicle,setVehicle]=useState(false);
  const [sound,setSound]=useState(false);
  const [stop,setStop]=useState(null);
  const [near,setNear]=useState(null);
  const [milestone,setMilestone]=useState(0);
  const active=mode==='roam'||mode==='story';
  const mission=locations[milestone];
  const exhibits={garage:[...data.projects].sort((a,b)=>Number(b.featured)-Number(a.featured)),museum:[...data.certifications,...data.achievements]};
  useEffect(()=>{
    let mounted=true, world, handle, observer, visible=true, last=0, nearest;
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer=marker.current;
    const node=canvas.current;
    function reset() {keys.current.clear();}
    function key(event,down) {
      const value=event.key.toLowerCase();
      if (!allowed.has(value) || !state.current.play || !surface.current?.contains(document.activeElement)) return;
      if (['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)) return;
      event.preventDefault();
      if (down) keys.current.add(value); else keys.current.delete(value);
    }
    const down=event=>key(event,true);
    const up=event=>key(event,false);
    window.addEventListener('keydown',down);
    window.addEventListener('keyup',up);
    window.addEventListener('blur',reset);
    observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if (!visible) reset();});
    observer.observe(node);
    import('./city-scene').then(({createCity})=>{
      if (!mounted) return;
      try { world=createCity(node,locations,exhibits,settings); }
      catch { setFailed(true);return; }
      setReady(true);
      function tick(time) {
        handle=requestAnimationFrame(tick);
        const dt=Math.min(.045,(time-last)/1000||.016);
        last=time;
        if (!visible || document.hidden) return;
        const player=state.current;
        if (!player.play) player.intro=reduce?0:Math.min(7,player.intro+dt);
        const arrows=keys.current;
        const forward=Number(arrows.has('w')||arrows.has('arrowup'))-Number(arrows.has('s')||arrows.has('arrowdown'));
        const turn=Number(arrows.has('a')||arrows.has('arrowleft'))-Number(arrows.has('d')||arrows.has('arrowright'));
        player.walking=player.play && !!forward;
        if (player.play) {
          player.angle+=turn*dt*(player.vehicle?1.5:2.5);
          const speed=(player.vehicle?29:12)*dt*forward;
          const x=Math.max(-148,Math.min(148,player.x-Math.sin(player.angle)*speed));
          const z=Math.max(-166,Math.min(118,player.z-Math.cos(player.angle)*speed));
          if (!world.blocked(x,player.z)) player.x=x;
          if (!world.blocked(player.x,z)) player.z=z;
          const location=live.current.locations.find(p=>Math.hypot(p.x-player.x,p.z+14-player.z)<13);
          if (location?.id!==nearest) {nearest=location?.id;setNear(location || null);}
        }
        if (pointer) {
          pointer.style.left=((player.x+150)/3)+'%';
          pointer.style.top=((player.z+170)/2.9)+'%';
        }
        world.frame(dt,time,player);
      }
      handle=requestAnimationFrame(tick);
    }).catch(()=>{if(mounted)setFailed(true);});
    return ()=>{
      mounted=false;
      cancelAnimationFrame(handle);
      observer.disconnect();
      window.removeEventListener('keydown',down);
      window.removeEventListener('keyup',up);
      window.removeEventListener('blur',reset);
      world?.dispose();
    };
  },[data,locations,settings]);
  useEffect(()=>{
    state.current.play=active && !stop;
    keys.current.clear();
    if (active && !stop) canvas.current?.focus({preventScroll:true});
  },[active,stop]);
  useEffect(()=>{
    if (sound) playAmbient(audio,night);
    else if (audio.current) audio.current.gain.gain.setTargetAtTime(0,audio.current.ctx.currentTime,.15);
  },[sound,night]);
  useEffect(()=>()=>{audio.current?.ctx.close().catch(()=>{});},[]);
  const toggleNight=()=>{state.current.night=!night;setNight(!night);};
  const toggleVehicle=()=>{state.current.vehicle=!vehicle;setVehicle(!vehicle);};
  const open=place=>{
    Object.assign(state.current,{x:place.x,z:place.z+18,angle:0});
    if (marker.current) {
      marker.current.style.left=((place.x+150)/3)+'%';
      marker.current.style.top=((place.z+188)/2.9)+'%';
    }
    setStop(place);
    if(mode==='story' && place.id===mission?.id) setMilestone(i=>i+1);
  };
  return <div className={'city-root'+(night?' after-dark':'')} ref={surface}>
    <div ref={canvas} tabIndex={active?0:-1} aria-label="3D city viewport. Use WASD or arrow keys to move when focused." className="city-canvas"/>
    <div className={'cinema-shade'+(active?' roaming':'')}/>
    {!active && <div className="hero-copy">
      <div className="eyebrow hero-kicker"><span/> {data.profile[0]?.title || 'Portfolio'} <b> / </b> Interactive portfolio</div>
      <h1>{settings.title || 'Developer City'}<span>.</span></h1>
      <p className="hero-tagline">{settings.subtitle}</p><p className="hero-intro">{settings.intro}</p>
      <div className="hero-actions">
        <button className="btn primary" onClick={()=>setMode('story')} disabled={!failed && !ready}><span aria-hidden>▶</span> Start story</button>
        <button className="btn glass" onClick={()=>setMode('roam')} disabled={!failed && !ready}>Free roam <span aria-hidden>↗</span></button>
        <button className="btn text-btn" onClick={goRecruiter}>Recruiter view <span aria-hidden>↓</span></button>
      </div>
      {failed && <p className="muted" role="status">3D movement requires WebGL. The map and guided tour are available.</p>}
    </div>}
    {active && <div className="in-game"><p className="eyebrow">{mode==='story'?'Story mode':'Free roam'}</p><h2>{mode==='story'?(mission?.name || 'Tour complete'):'Explore the city'}</h2>
      <p>{mode==='story'?(mission?.description || 'Every location is open for free roam.'):'Choose a location on the map or take the streets.'}</p>
      {mission && mode==='story' && <button className="btn primary" onClick={()=>open(mission)}>Visit mission ↗</button>}
      {near && <button className="btn glass" onClick={()=>open(near)}>Enter {near.name} ↗</button>}
    </div>}
    <div className="city-toolbar">
      <button className="btn glass" onClick={toggleNight}>{night?'☾ Night':'☀ Golden hour'}</button>
      {settings.ambient==='on' && <button className="btn glass" aria-pressed={sound} onClick={()=>{if(!sound)playAmbient(audio,night);setSound(!sound);}}>{sound?'Mute':'Sound'}</button>}
      {active && <>{!failed && <button className="btn glass" aria-pressed={vehicle} onClick={toggleVehicle}>{vehicle?'Walk':'Drive'}</button>}<button className="btn glass" onClick={()=>{setMode('intro');setMilestone(0);Object.assign(state.current,{...start,intro:0});}}>Exit</button></>}
    </div>
    <div className="map-panel">
      <div className="map-title"><span>City map</span><span aria-hidden>↑ N</span></div>
      <div className="minimap">
        <div className="map-blocks" aria-hidden="true"/><span ref={marker} className="map-player" aria-hidden="true"/>
        {locations.map(place=><button key={place.id} title={place.name} aria-label={place.name} onClick={()=>{if(!active)setMode('roam');open(place);}} style={{left:((place.x+150)/3)+'%',top:((place.z+170)/2.9)+'%','--pin':place.tint}}>{place.icon}</button>)}
      </div>
    </div>
    {active && !failed && <div className="movement" aria-label="Movement controls">{[['w','↑','Forward'],['a','←','Turn left'],['s','↓','Reverse'],['d','→','Turn right']].map(([key,label,title])=>
      <button key={key} className="btn glass" title={title} aria-label={title} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);keys.current.add(key);}}
        onPointerUp={()=>keys.current.delete(key)} onLostPointerCapture={()=>keys.current.delete(key)} onKeyDown={e=>{if(e.key===' '||e.key==='Enter')keys.current.add(key);}} onKeyUp={()=>keys.current.delete(key)}>{label}</button>)}</div>}
    {stop && <Exhibit data={data} place={stop} close={()=>setStop(null)}/>}
  </div>;
}
function Exhibit({data,place,close}) {
  const dialog=useRef(null);
  useEffect(()=>{dialog.current?.showModal();},[]);
  return <dialog className="exhibit-dialog" ref={dialog} onCancel={event=>{event.preventDefault();close();}}>
    <div className="exhibit-head"><div><p className="eyebrow">City location</p><h2>{place.name}</h2><p className="muted">{place.description}</p></div><button autoFocus className="btn glass" onClick={close}>Close ×</button></div>
    <DistrictContent data={data} district={place.id}/>
  </dialog>;
}
