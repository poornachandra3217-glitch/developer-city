import * as T from 'three';
const box = new T.BoxGeometry(1,1,1);
const cylinder = new T.CylinderGeometry(1,1,1,18);
const palmLeaf = new T.Shape();
palmLeaf.moveTo(0,0);
palmLeaf.quadraticCurveTo(.47,.31,1.25,-.03);
palmLeaf.quadraticCurveTo(.48,.05,0,0);
const leaf = new T.ShapeGeometry(palmLeaf).rotateX(-Math.PI/3);
const roundedShape = new T.Shape();
roundedShape.moveTo(-.48,-.37);
roundedShape.lineTo(.48,-.37);
roundedShape.lineTo(.48,.37);
roundedShape.lineTo(-.48,.37);
roundedShape.closePath();
const bodywork = new T.ExtrudeGeometry(roundedShape,{depth:.66,bevelEnabled:true,bevelSize:.1,bevelThickness:.11,bevelSegments:3,steps:1}).rotateX(Math.PI/2).translate(0,.33,0);
bodywork.computeVertexNormals();
const shared = new Set([box,cylinder,leaf,bodywork]);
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
function batch(scene, geometry, placements, basic = false, material = null) {
  if (!placements.length) return;
  const Mat = basic ? T.MeshBasicMaterial : T.MeshLambertMaterial;
  const instance = new T.InstancedMesh(geometry,material || new Mat({color:0xffffff}),placements.length);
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
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.domElement.setAttribute('aria-hidden','true');
  element.prepend(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(42,1,.35,760);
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
      vec3 horizon=mix(vec3(.80,.25,.18),vec3(.99,.59,.30),smoothstep(-.58,.4,d.x));
      vec3 base=mix(horizon,vec3(.075,.094,.23),smoothstep(-.018,.54,h));
      base=mix(base,vec3(.016,.033,.09)+vec3(.07,.11,.20)*(1.-smoothstep(0.,.6,h)),night);
      float sunDot=max(dot(d,normalize(vec3(.30,.085,-.95))),0.);
      base+=vec3(1.,.67,.32)*(pow(sunDot,16.)*.30+pow(sunDot,130.)*.29+smoothstep(.9989,.99915,sunDot)*.85)*(1.-night);
      float q=sin(d.x*23.+h*15.)*.7 + sin(d.x*58.+d.z*21.)*.25;
      float cloud=smoothstep(.42,.94,sin(h*45.+d.x*4.+q));
      float cloudMask=cloud*(1.-smoothstep(.14,.48,h))*smoothstep(.025,.095,h);
      base=mix(base,vec3(.23,.13,.26),cloudMask*.58*(1.-night));
      base+=vec3(.26,.11,.095)*smoothstep(.64,.99,cloud)*cloudMask*.65*(1.-night);
      vec2 stars=floor(d.xy*720.);
      float twinkle=step(.9976,fract(sin(dot(stars,vec2(127.1,311.7)))*43758.5453));
      base+=vec3(.34,.42,.62)*twinkle*smoothstep(.075,.31,h)*night;
      gl_FragColor=vec4(base,1.);
    }`,
  }));
  scene.add(sky);
  const façades = [], roofs = [], windows = [], solids = [], lights = [], trees = [], barriers = [], reflectedLight = [];
  const ground = mesh(scene,box,'#343948',0,-.6,0,700,1,720);
  ground.material.fog = true;

  const roads = [-52,0,52];
  const crossStreets = [-133,-60,10,80];
  const crosswalks = [-133,-60,10,80];
  for (const x of roads) for (const z of crosswalks) {
    for (let i=0;i<9;i++) solids.push([x-6.1+i*1.52,.17,z+7.7,.67,.025,2.7,'#aaa2a1']);
    reflectedLight.push([x,.205,z,14,18,1,'#b4a1ff']);
  }
  for (const x of roads) {
    solids.push([x,.03,-50,16,.15,360,'#232d3b'],[x-8,.08,-50,.22,.06,360,'#aa8b78'],[x+8,.08,-50,.22,.06,360,'#aa8b78']);
    for (let z=-218;z<125;z+=7) {
      if (crossStreets.some(cross=>Math.abs(z-cross)<9)) continue;
      solids.push([x-.18,.13,z,.1,.03,2.9,'#d8ad71'],[x+.18,.13,z,.1,.03,2.9,'#d8ad71']);
      if (hash(z+x)>.54) solids.push([x+3,.113,z,4.6,.015,3.6,'#303948']);
    }
    solids.push([x-9.4,.085,-50,1.6,.25,360,'#4e4651'],[x+9.4,.085,-50,1.6,.25,360,'#4e4651']);
  }
  for (const z of [-133,-60,10,80]) {
    solids.push([0,.06,z,320,.16,15,'#273140']);
    for (let x=-151;x<154;x+=7) solids.push([x,.15,z,3,.03,.13,'#d5b292']);
  }
  function tower(x,z,w,h,d,tint,index) {
    façades.push([x,h/2,z,w,h,d,tint]);
    roofs.push([x,h+.35,z,w+1,.7,d+1,'#332e46'],[x,h+1.7,z,w*.38,2.6,d*.4,'#62566a']);
    if (Math.abs(x)<136 && z>-190) barriers.push({x,z,w:w/2+1,d:d/2+1});
    if (index%3===0) {
      roofs.push([x,h+3.5,z,w*.42,6,d*.44,'#4a3c56'],[x,h+7,z,w*.26,1.2,d*.25,'#5c4a66']);
      if (index%6===0) {
        roofs.push([x,h+10,z,.17,7,.17,'#4f475d']);
        lights.push([x,h+13.5,z,.35,.55,.35,'#ff536d']);
      }
    }
    for(let i=1;i<5;i++) {
      const px=x-w/2+w*i/5;
      roofs.push([px,h*.51,z+d/2+.08,.18,h*.95,.35,'#5f5a76']);
    }
    for(let floor=3.25;floor<h-1;floor+=3.8) roofs.push([x,floor,z+d/2+.15,w,.2,.45,'#504862']);
    if (index%4===0) lights.push([x,h+.82,z+d/2+.5,w*.88,.13,.16,'#ffad85']);
    const columns = Math.floor(w / 3.7);
    for (let y=4;y<h-1;y+=3.8) {
      for (let i=0;i<columns;i++) {
        const px=x-w/2+2+i*(w-4)/Math.max(1,columns-1);
        const warm = hash(index*131 + i*17 + y*7);
        windows.push([px,y,z+d/2+.055,1.63,1.52,.13,warm>.79?'#ffce92':warm>.44?'#6c83ac':'#27304c']);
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
  // A stepped downtown silhouette sits beyond the playable street grid.
  for (let i=0;i<12;i++) {
    const x=39+i*15+(hash(i+90)-.5)*9;
    const z=-225-hash(i+54)*42;
    const height=29+hash(i+70)*65+(i===4?35:0);
    tower(x,z,12+hash(i+3)*9,height,16,colors[i%colors.length],i+120);
  }
  for (const [i,x,z,w,h,d] of [
    [141,22,44,15,18,21],[142,32,94,16,14,17],[143,-24,50,15,15,22],
    [144,26,-29,18,38,21],[145,-27,-29,17,29,20],[146,36,-98,15,38,20],
    [147,-34,93,16,17,20],[148,87,96,18,19,21],
  ]) tower(x,z,w,h,d,colors[i%colors.length],i);
  for (let i=0;i<36;i++) {
    const x=-350+i*20;
    const h=16+hash(i+2000)*95;
    mesh(scene,new T.ConeGeometry(1,1,4),i%2?'#52435e':'#624a65',x,h*.32,-276-hash(i)*52,36,h,36);
  }
  for (const place of locations) {
    const {x,z,tint,name,id}=place;
    solids.push([x,.04,z,37,.2,30,'#4d474e'],[x,3.8,z-4,28,7.5,15,'#222e3a'],[x,8.1,z-4,31,1,16,'#3a4855']);
    for (let j=0;j<7;j++) {
      const px=x-12+j*4;
      roofs.push([px,3.5,z+3.6,.28,6.7,.4,'#627180']);
      if(j!==3) windows.push([px+1,3.5,z+3.7,2.3,4,.16,j%2?tint:'#34445e']);
    }
    reflectedLight.push([x,.24,z+9,16,14,1,tint]);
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
    solids.push([x,h/2,z,.25,h,.25,'#42343e']);
    for(let j=0;j<8;j++) {
      const angle=j*Math.PI/4+hash(i);
      const size=2.1+hash(i*11+j)*1.4;
      trees.push([x,h-.13+(j%3)*.13,z,size,size,size,j%2?'#283a43':'#3f4c46',angle]);
    }
  }
  for (let z=-190;z<121;z+=17) {
    for (const x of [-9,9,-61,61]) {
      solids.push([x,2.7,z,.14,5.4,.14,'#484a57'],[x,5.28,z,.85,.13,.25,'#454454']);
      lights.push([x,5.16,z,.63,.1,.26,'#ffe0a4']);
      reflectedLight.push([x+(x>0?-3:3),.21,z,7,10.5,1,'#ffbb92']);
    }
  }
  batch(scene,box,solids);
  batch(scene,box,façades);
  batch(scene,box,roofs);
  const litWindows = batch(scene,box,windows,true);
  batch(scene,box,lights,true);
  batch(scene,leaf,trees,false,new T.MeshLambertMaterial({side:T.DoubleSide,color:0xffffff}));
  const glowCanvas=document.createElement('canvas');
  glowCanvas.width=glowCanvas.height=64;
  const glowContext=glowCanvas.getContext('2d');
  const gradient=glowContext.createRadialGradient(32,32,1,32,32,31);
  gradient.addColorStop(0,'rgba(255,255,255,.85)');
  gradient.addColorStop(.35,'rgba(255,255,255,.37)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  glowContext.fillStyle=gradient;
  glowContext.fillRect(0,0,64,64);
  const glowTexture=new T.CanvasTexture(glowCanvas);
  const glowMaterial=new T.MeshBasicMaterial({map:glowTexture,transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const reflections=batch(scene,new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    reflectedLight.map(([x,y,z,w,length,,tint])=>[x,y,z,w,1,length,tint]),true,glowMaterial);
  reflections.renderOrder=2;
  const person=new T.Group();
  scene.add(person);
  const capsule=new T.CapsuleGeometry(.31,.4,5,10);
  mesh(person,capsule,'#c67d64',0,1.56,0,1.08,1,.76);
  for(const x of [-.42,.42]) mesh(person,capsule,'#b37565',x,1.52,0,.42,.8,.48);
  mesh(person,new T.SphereGeometry(.31,12,8),'#e9b2a8',0,2.31,0,1,1,1);
  mesh(person,box,'#303a54',0,1.57,.31,.52,.64,.24);
  const legs=[mesh(person,box,'#192136',-.21,.62,0,.3,1.08,.36),mesh(person,box,'#192136',.21,.62,0,.3,1.08,.36)];
  const car=new T.Group();
  scene.add(car);
  const paint=mesh(car,bodywork,'#b35852',0,.84,0,2.07,.78,5.25);
  paint.material.dispose();
  paint.material=new T.MeshPhysicalMaterial({color:'#9e2e38',metalness:.51,roughness:.31,clearcoat:.7,clearcoatRoughness:.22});
  mesh(car,bodywork,'#334b64',0,1.36,.19,1.64,.67,3.16);
  mesh(car,box,'#232c39',0,1.57,.27,1.51,.12,1.36);
  mesh(car,box,'#876975',0,.65,2.51,2,.14,.19);
  for (const x of [-1.13,1.13]) for (const z of [-1.4,1.4]) {
    const wheel=mesh(car,cylinder,'#111926',x,.42,z,.5,.35,.5);
    wheel.rotation.z=Math.PI/2;
    const rim=mesh(car,cylinder,'#9a9dac',x+Math.sign(x)*.18,.42,z,.23,.08,.23);
    rim.rotation.z=Math.PI/2;
  }
  for (const x of [-.74,.74]) {
    const head=mesh(car,box,'#ffe3b7',x,.88,-2.46,.53,.16,.14);
    head.material.emissive.set('#ffa872');
    head.material.emissiveIntensity=.45;
    const tail=mesh(car,box,'#ff6856',x,.87,2.47,.56,.15,.11);
    tail.material.emissive.set('#ff2f39');
  }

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
      scene.fog=new T.FogExp2(night?'#28314d':'#a3666e',night?.0035:.0037);
      sky.material.uniforms.night.value=night?1:0;
      hemi.color.set(night?'#698fce':'#fac0a9');
      hemi.intensity=night?.72:1.65;
      sun.intensity=night?.14:2.6;
      glowMaterial.opacity=night?.53:.23;
      renderer.toneMappingExposure=night?1.17:1.26;
      if (litWindows) litWindows.material.color.set(night?'#ffe4c4':'#9c8fa9');
    }
    person.visible=play && !vehicle;
    car.visible=play && vehicle;
    const actor=vehicle?car:person;
    actor.position.set(x,0,z);
    actor.rotation.y=angle;
    legs.forEach((leg,i)=>leg.rotation.x=walking?Math.sin(time*.012+i*Math.PI)*.5:0);
    if (play) {
      const offset=vehicle?0:2.7;
      const distance=vehicle?10.2:7.7;
      cameraPosition.set(x+Math.sin(angle)*distance+Math.cos(angle)*offset,vehicle?4.3:3.9,z+Math.cos(angle)*distance-Math.sin(angle)*offset);
      look.set(x-Math.sin(angle)*12,vehicle?1.75:2.3,z-Math.cos(angle)*12);
    } else {
      const portrait=camera.aspect<1;
      const progress=T.MathUtils.smoothstep(intro,0,7);
      cameraPosition.set(8-progress*13, (portrait?17:23)-progress*10,127-progress*32);
      look.set(portrait?39:60,15+progress*8,-154);
    }
    const smoothing=1-Math.exp(-dt*(play?8:3));
    camera.position.lerp(cameraPosition,smoothing);
    cameraTarget.lerp(look,smoothing);
    camera.lookAt(cameraTarget);
    sky.position.copy(camera.position);
    renderer.render(scene,camera);
  }
  camera.position.set(8,23,127);
  cameraTarget.set(60,15,-154);
  return {
    frame, blocked(x,z) { return barriers.some(b => Math.abs(b.x-x)<b.w && Math.abs(b.z-z)<b.d); },
    dispose() {
      resize.disconnect();
      const geometries=new Set();
      const materials=new Set();
      scene.traverse(node=>{ if(node.geometry && !shared.has(node.geometry)) geometries.add(node.geometry); if(node.material) materials.add(node.material); });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) { material.map?.dispose(); material.dispose(); }
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
