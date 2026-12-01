import * as T from 'three';
const box = new T.BoxGeometry(1,1,1);
const cylinder = new T.CylinderGeometry(1,1,1,8);
const colors = ['#745776','#3f5268','#514d65','#334450','#64596a','#727888','#2f4250'];
const hash = n => {
  const x = Math.sin(n*127.1 + 31.77)*43758.5453;
  return x - Math.floor(x);
};
function mesh(parent,geometry,color,x,y,z,sx,sy,sz) {
  const object = new T.Mesh(geometry,new T.MeshLambertMaterial({color}));
  object.position.set(x,y,z);
  object.scale.set(sx,sy,sz);
  parent.add(object);
  return object;
}
function batch(scene, geometry, placements, basic = false) {
  if (!placements.length) return;
  const Mat = basic ? T.MeshBasicMaterial : T.MeshLambertMaterial;
  const instance = new T.InstancedMesh(geometry,new Mat({color:0xffffff}),placements.length);
  const transform = new T.Object3D();
  placements.forEach(([x,y,z,w,h,d,color,angle = 0],i) => {
    transform.position.set(x,y,z);
    transform.scale.set(w,h,d);
    transform.rotation.set(0,angle,0);
    transform.updateMatrix();
    instance.setMatrixAt(i,transform.matrix);
    instance.setColorAt(i,new T.Color(color));
  });
  scene.add(instance);
  return instance;
}
function sign(scene,title,tint,x,y,z,width,height) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#101b25';
  ctx.fillRect(0,0,768,160);
  ctx.fillStyle = tint;
  ctx.fillRect(12,18,9,124);
  ctx.font = 'bold 60px system-ui';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(),42,80,692);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const object = new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
  object.position.set(x,y,z);
  scene.add(object);
}
export function createCity(element, locations, exhibits, settings) {
  const renderer = new T.WebGLRenderer({antialias:settings.graphics !== 'low',powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,settings.graphics === 'low' ? 1 : 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden','true');
  element.prepend(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(47,1,.35,760);
  const hemi = new T.HemisphereLight('#ffd2a7','#395779',2.2);
  const sun = new T.DirectionalLight('#ffb289',2.0);
  sun.position.set(-170,48,-210);
  scene.add(hemi,sun);
  const sky = new T.Mesh(new T.SphereGeometry(640,36,20),new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, fog:false,
    uniforms:{night:{value:0}},
    vertexShader:`varying vec3 skyDir; void main(){skyDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 skyDir; uniform float night;
    void main(){
      vec3 d=normalize(skyDir);
      float h=max(d.y,0.);
      vec3 base=mix(vec3(.99,.51,.34),vec3(.13,.23,.46),smoothstep(0.,.63,h));
      base=mix(base,vec3(.025,.07,.16)+vec3(.07,.11,.17)*(1.-smoothstep(0.,.6,h)),night);
      float s=max(dot(d, normalize(vec3(-.38,.14,-.91))),0.);
      base+=vec3(.9,.55,.21)*(pow(s,26.)*.42+smoothstep(.9971,.9985,s)*(1.-night));
      float cloud=sin(d.x*31.+d.y*3.)*.6+sin(d.x*63.+d.z*19.)*.22;
      float band=smoothstep(.86,1.,sin(h*37.+d.x*2.2+h*cloud));
      base=mix(base,vec3(.78,.42,.5),band*.20*(1.-night)*(1.-smoothstep(.15,.66,h)));
      gl_FragColor=vec4(base,1.);
    }`,
  }));
  scene.add(sky);
  const façades = [], roofs = [], windows = [], solids = [], lights = [], trees = [], barriers = [];
  const ground = mesh(scene,box,'#343948',0,-.6,0,700,1,720);
  ground.material.fog = true;

  const roads = [-52,0,52];
  for (const x of roads) {
    solids.push([x,.03,-50,16,.15,360,'#232d3b'],[x-8,.08,-50,.22,.06,360,'#aa8b78'],[x+8,.08,-50,.22,.06,360,'#aa8b78']);
    for (let z=-218;z<125;z+=7) solids.push([x,.13,z,.13,.03,2.9,'#d8ad71']);
  }
  for (const z of [-133,-60,10,80]) {
    solids.push([0,.06,z,320,.16,15,'#273140']);
    for (let x=-151;x<154;x+=7) solids.push([x,.15,z,3,.03,.13,'#d5b292']);
  }
  function tower(x,z,w,h,d,tint,index) {
    façades.push([x,h/2,z,w,h,d,tint]);
    roofs.push([x,h+.35,z,w+1,.7,d+1,'#332e46'],[x,h+1.7,z,w*.38,2.6,d*.4,'#62566a']);
    if (Math.abs(x)<136 && z>-190) barriers.push({x,z,w:w/2+1,d:d/2+1});
    const columns = Math.floor(w / 3.7);
    for (let y=4;y<h-1;y+=3.8) {
      for (let i=0;i<columns;i++) {
        const px=x-w/2+2+i*(w-4)/Math.max(1,columns-1);
        const warm = hash(index*131 + i*17 + y*7);
        if (warm>.35) windows.push([px,y,z+d/2+.04,1.2,1.35,.1,warm>.78?'#ffd49c':'#878ba9']);
      }
      for (let i=0;i<Math.floor(d/4);i++) {
        const pz=z-d/2+2+i*4;
        const n=hash(y*9+i+index);
        if (n>.38) windows.push([x+(x>0?-1:1)*(w/2+.04),y,pz,.1,1.35,1.15,n>.81?'#aee5e4':'#717a9a']);
      }
    }
  }
  for (let i=0;i<110;i++) {
    const side = i%2 === 0 ? -1 : 1;
    const row = Math.floor(i/12);
    const col = (Math.floor(i/2)%6);
    const x = side*(22+col*26 +hash(i)*5);
    const z = -18-row*23 + hash(i+540)*8;
    if (roads.some(road=>Math.abs(road-x)<15) || [-133,-60,10,80].some(road=>Math.abs(road-z)<17)) continue;
    if (locations.some(place=>Math.abs(place.x-x)<27 && Math.abs(place.z-z)<25)) continue;
    const height = 12+hash(i+13)*57+Math.max(0,3-row)*2;
    tower(x,z,11+hash(i+42)*8,height,12+hash(i+200)*7,colors[i%colors.length],i);
    if (i%8===0) lights.push([x,height+5,z,.42,.8,.42,'#ff616c']);
  }
  for (let i=0;i<36;i++) {
    const x=-350+i*20;
    const h=16+hash(i+2000)*95;
    mesh(scene,new T.ConeGeometry(1,1,4),i%2?'#52435e':'#624a65',x,h*.32,-276-hash(i)*52,36,h,36);
  }
  for (const place of locations) {
    const {x,z,tint,name,id}=place;
    solids.push([x,.04,z,37,.2,30,'#4d474e'],[x,3.8,z-4,28,7.5,15,'#222e3a'],[x,8.1,z-4,31,1,16,'#3a4855']);
    façades.push([x-12,4,z+5,1.3,8,1.3,tint],[x+12,4,z+5,1.3,8,1.3,tint]);
    barriers.push({x,z:z-4,w:15,d:8});
    lights.push([x,.21,z+10,12,.12,.12,tint],[x-6,.22,z+13,.12,.12,6,tint],[x+6,.22,z+13,.12,.12,6,tint]);
    sign(scene,name,tint,x,7.5,z+5.25,26,4);
    const rows = exhibits[id] || [];
    rows.slice(0,6).forEach((item,i) => {
      const boardX=x+(i%3-1)*11;
      const boardZ=z+13+Math.floor(i/3)*7;
      solids.push([boardX,1.2,boardZ,8,2.4,.5,'#18222d']);
      sign(scene,item.title,tint,boardX,1.65,boardZ+.3,8,1.65);
    });
  }
  if (settings.billboard) {
    mesh(scene,box,'#3f414c',13,7,-45,1,14,1);
    sign(scene,settings.billboard,settings.accent || '#f8ab6a',13,14,-44,23,4.8);
  }
  for (let i=0;i<54;i++) {
    const x=(i%2?1:-1)*(10+Math.floor(i/18)*41);
    const z=111-(i%18)*14;
    const h=4+hash(i+81)*3;
    solids.push([x,h/2,z,.33,h,.33,'#4c4148']);
    for (let j=0;j<5;j++) {
      const angle=j*Math.PI*2/5+hash(i);
      trees.push([x+Math.cos(angle)*.93,h,z+Math.sin(angle)*.93,1.8,.3,.47,'#263e44',-angle]);
    }
  }
  for (let z=-190;z<121;z+=17) {
    for (const x of [-9,9,-61,61]) {
      solids.push([x,2.7,z,.14,5.4,.14,'#484a57'],[x,5.28,z,.85,.13,.25,'#454454']);
      lights.push([x,5.16,z,.63,.1,.26,'#ffe0a4']);
    }
  }
  batch(scene,box,solids);
  batch(scene,box,façades);
  batch(scene,box,roofs);
  const litWindows = batch(scene,box,windows,true);
  batch(scene,box,lights,true);
  batch(scene,box,trees);
  const person=new T.Group();
  scene.add(person);
  mesh(person,box,'#f7ac7b',0,1.57,0,.75,.95,.47);
  mesh(person,new T.SphereGeometry(.31,12,8),'#e9b2a8',0,2.31,0,1,1,1);
  mesh(person,box,'#303a54',0,1.57,.31,.52,.64,.24);
  const legs=[mesh(person,box,'#192136',-.21,.62,0,.3,1.08,.36),mesh(person,box,'#192136',.21,.62,0,.3,1.08,.36)];
  const car=new T.Group();
  scene.add(car);
  mesh(car,box,'#b35852',0,.85,0,2.4,.72,4.7);
  mesh(car,box,'#527487',0,1.4,.25,2,.6,2.6);
  for (const x of [-1.13,1.13]) for (const z of [-1.4,1.4]) {
    const wheel=mesh(car,cylinder,'#111926',x,.42,z,.5,.35,.5);
    wheel.rotation.z=Math.PI/2;
  }
  for (const x of [-.74,.74]) mesh(car,box,'#fff1ba',x,.88,-2.36,.5,.18,.1);

  const resize = new ResizeObserver(() => {
    const {clientWidth:w,clientHeight:h}=element;
    if (!w || !h) return;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
  });
  resize.observe(element);
  const cameraTarget = new T.Vector3();
  const cameraPosition = new T.Vector3();
  const look = new T.Vector3();
  let nightState;
  function frame(dt,time,state) {
    const {x,z,angle,vehicle,night,play,walking,intro} = state;
    if (nightState !== night) {
      nightState=night;
      scene.fog=new T.FogExp2(night?'#233047':'#a57889',night?.0031:.0035);
      sky.material.uniforms.night.value=night?1:0;
      hemi.intensity=night?1.05:2.05;
      sun.intensity=night?.12:1.75;
      if (litWindows) litWindows.material.color.set(night?'#ffe4c4':'#9c8fa9');
    }
    person.visible=play && !vehicle;
    car.visible=play && vehicle;
    const actor=vehicle?car:person;
    actor.position.set(x,0,z);
    actor.rotation.y=angle;
    legs.forEach((leg,i)=>leg.rotation.x=walking?Math.sin(time*.012+i*Math.PI)*.5:0);
    if (play) {
      cameraPosition.set(x+Math.sin(angle)*13,vehicle?7:6,z+Math.cos(angle)*13);
      look.set(x-Math.sin(angle)*7,2.4,z-Math.cos(angle)*7);
    } else {
      const portrait=camera.aspect<1;
      cameraPosition.set(35+Math.sin(intro*.17)*21-intro*2.1,portrait?24:31-intro*.5,portrait?112:130-intro*2.9);
      look.set(portrait?7:19,14,-94);
    }
    const smoothing=1-Math.exp(-dt*(play?8:3));
    camera.position.lerp(cameraPosition,smoothing);
    cameraTarget.lerp(look,smoothing);
    camera.lookAt(cameraTarget);
    sky.position.copy(camera.position);
    renderer.render(scene,camera);
  }
  camera.position.set(38,31,130);
  cameraTarget.set(12,14,-94);
  return {
    frame, blocked(x,z) { return barriers.some(b => Math.abs(b.x-x)<b.w && Math.abs(b.z-z)<b.d); },
    dispose() {
      resize.disconnect();
      const geometries=new Set();
      const materials=new Set();
      scene.traverse(node=>{ if(node.geometry && ![box,cylinder].includes(node.geometry)) geometries.add(node.geometry); if(node.material) materials.add(node.material); });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) { material.map?.dispose(); material.dispose(); }
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
