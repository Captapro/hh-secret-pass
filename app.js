import * as THREE from 'three';
import {QUESTIONS,blankDiscovery,restoreDiscovery,nextDiscovery,recordDiscovery,discoveryLabels} from './discovery.mjs?v=secret-pass-33';
import {CONFIG} from './config.mjs?v=secret-pass-33';
import {createPrizeStage,TIERS} from './prize-stage.mjs?v=secret-pass-33';
import { rarityOf, PRIZES, MAX_ATTEMPTS, initialState, restoreState, prizeFor, draw, accept, retry, previewPrizes } from './game.mjs';
import { Reflector } from './vendor/Reflector.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { EffectComposer } from './vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/addons/postprocessing/OutputPass.js';
const $=id=>document.getElementById(id), canvas=$('world');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const PROFILE_KEY='hh-secret-pass-discovery-v2';
function emptyProfile(){return blankDiscovery();}
let profile=emptyProfile();try{profile=restoreDiscovery(JSON.parse(localStorage.getItem(PROFILE_KEY)));}catch{}
function saveProfile(){try{if(profile.remember)localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));else localStorage.removeItem(PROFILE_KEY);}catch{}}
let preferenceMode='enter',pendingPreference=null,currentQuestion=null;
const ACTIVE_KEY='hh-pass-active-reservation';
let reservation=null,STORAGE_KEY='hh-pass-v2:none';
const keyFor=code=>`hh-pass-v2:${code}`;
function loadGame(){try{return restoreState(JSON.parse(localStorage.getItem(STORAGE_KEY)));}catch{return initialState();}}
let gameState=initialState();
function saveGame(next){gameState=next;try{localStorage.setItem(STORAGE_KEY,JSON.stringify(next));}catch{$('demo-status').textContent='Tu navegador no permite guardar el juego. No cierres esta página.';}}
function normalizeCode(v){return String(v||'').toUpperCase().replace(/\s+/g,'').slice(0,24);}
function codeFromUrl(){const q=new URLSearchParams(location.search);for(const k of CONFIG.reservationParams){if(q.has(k))return normalizeCode(q.get(k));}return '';}
function validUntil(){const k=STORAGE_KEY+':until';let t=Number(localStorage.getItem(k));if(!t){t=Date.now()+CONFIG.validityDays*864e5;try{localStorage.setItem(k,String(t));}catch{}}return new Date(t);}
const fmtDate=d=>d.toLocaleDateString('es-CL',{day:'numeric',month:'long',year:'numeric'});
async function claimPrize(){
 if(!CONFIG.claimUrl||gameState.status!=='accepted')return;const flag=STORAGE_KEY+':claimed';if(localStorage.getItem(flag))return;
 try{const r=await fetch(CONFIG.claimUrl,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({reservation,prize:gameState.prizeId,code:gameState.code,attempts:gameState.attempts,answers:profile.answers,validUntil:validUntil().toISOString()})});if(r.ok)localStorage.setItem(flag,'1');}catch{}
}
function updateAttempts(){const n=MAX_ATTEMPTS-gameState.attempts;$('attempt-counter').textContent=gameState.status==='accepted'?'✓ PREMIO ASEGURADO':`${n} ${n===1?'INTENTO':'INTENTOS'}`;}
function attemptHeading(){return `INTENTO ${Math.min(MAX_ATTEMPTS,gameState.attempts+1)} DE ${MAX_ATTEMPTS}`;}

let mobile=innerWidth<761, phase='loading',phaseTime=0,selected=-1,hovered=-1,holdStart=0,holdActive=false,audioOn=false,audioCtx,audioBus,reverbBus,noiseBuffer;
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}catch(error){$('loader').hidden=true;$('error').hidden=false;throw error;}
renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.6:1.8));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x070616);scene.fog=new THREE.FogExp2(0x070616,.032);
const camera=new THREE.PerspectiveCamera(39,innerWidth/innerHeight,.1,100);camera.position.set(7,4.4,12);
const pmrem=new THREE.PMREMGenerator(renderer);const env=pmrem.fromScene(new RoomEnvironment(),.035);scene.environment=env.texture;scene.environmentIntensity=.85;
const mats={
steel:new THREE.MeshStandardMaterial({color:0x3b3658,metalness:.95,roughness:.24}),
dark:new THREE.MeshStandardMaterial({color:0x100b26,metalness:.72,roughness:.3}),
black:new THREE.MeshStandardMaterial({color:0x080617,metalness:.35,roughness:.47}),
chrome:new THREE.MeshPhysicalMaterial({color:0xc0b9d9,metalness:1,roughness:.17,clearcoat:1,clearcoatRoughness:.12}),
gold:new THREE.MeshPhysicalMaterial({color:0x8d789f,metalness:1,roughness:.22,clearcoat:.7}),
light:new THREE.MeshBasicMaterial({color:0xf3555e}),
blue:new THREE.MeshBasicMaterial({color:0x8b52d9}),
white:new THREE.MeshBasicMaterial({color:0xcac2f9}),
wall:new THREE.MeshStandardMaterial({color:0x100a27,metalness:.3,roughness:.7})};
mats.light.color.multiplyScalar(2.8);mats.blue.color.multiplyScalar(2.8);mats.white.color.multiplyScalar(1.5);
function box(w,h,d,mat,x=0,y=0,z=0,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function cyl(r1,r2,h,mat,x=0,y=0,z=0,parent=scene,segments=64){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function torus(r,t,mat,x,y,z,parent=scene,arc=Math.PI*2){const m=new THREE.Mesh(new THREE.TorusGeometry(r,t,10,96,arc),mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
function disk(r,h,mat,x,y,z,parent=scene){const m=cyl(r,r,h,mat,x,y,z,parent);m.rotation.x=Math.PI/2;return m;}
function glow(color,size,opacity=1){const c=document.createElement('canvas');c.width=c.height=128;const cx=c.getContext('2d'),g=cx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,.8)');g.addColorStop(.12,'rgba(255,255,255,.3)');g.addColorStop(.45,'rgba(255,255,255,.045)');g.addColorStop(1,'rgba(255,255,255,0)');cx.fillStyle=g;cx.fillRect(0,0,128,128);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending}));s.scale.set(size,size,1);return s;}
function textPlane(text,width,color='#cfc5e6',height=.28){const c=document.createElement('canvas');c.width=1024;c.height=128;const ctx=c.getContext('2d');ctx.clearRect(0,0,1024,128);ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=text==='HH'?'80px Georgia':'36px monospace';ctx.fillText(text,512,64);const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false}));return mesh;}
const logoTexture=await new THREE.TextureLoader().loadAsync('./assets/hh-logo.png');logoTexture.colorSpace=THREE.SRGBColorSpace;
function logoPlane(width){return new THREE.Mesh(new THREE.PlaneGeometry(width,width/2),new THREE.MeshBasicMaterial({map:logoTexture,alphaMap:logoTexture,transparent:true,depthWrite:false,color:0xffffff}));}
// A private salon: lacquered midnight surfaces, velvet folds and subdued red light.
box(30,.4,42,mats.black,0,-.25,-2);box(30,15,.5,mats.wall,0,7.3,-13);box(.5,15,35,mats.wall,-10,7,-2);box(.5,15,35,mats.wall,10,7,-2);
const mirror=new Reflector(new THREE.PlaneGeometry(24,34),{clipBias:.003,textureWidth:mobile?384:768,textureHeight:mobile?384:768,color:0x080516});mirror.rotation.x=-Math.PI/2;mirror.position.set(0,-.025,-1);scene.add(mirror);
const shadow=new THREE.Mesh(new THREE.PlaneGeometry(24,34),new THREE.ShadowMaterial({opacity:.4}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-.018;shadow.receiveShadow=true;scene.add(shadow);
for(let i=-3;i<=3;i++)box(22,.004,.009,mats.dark,0,.001,i*4-2);
const velvet=new THREE.MeshPhysicalMaterial({color:0x190b36,roughness:.94,metalness:0,sheen:1,sheenRoughness:.65,sheenColor:new THREE.Color(0x713866),side:THREE.DoubleSide});
for(const side of [-1,1]){
 const geo=new THREE.PlaneGeometry(5.8,9,80,28),pos=geo.attributes.position;
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i);pos.setZ(i,Math.sin(x*6.5)*.22+Math.sin(x*3.25)*.08+(4.5-y)*.018*Math.cos(x*6.5));}geo.computeVertexNormals();
 const curtain=new THREE.Mesh(geo,velvet);curtain.position.set(side*6.3,4.5,-4.5);curtain.castShadow=true;curtain.receiveShadow=true;scene.add(curtain);
 box(.25,7,.22,mats.dark,side*3.3,3.5,-4.45);box(.025,6,.02,mats.light,side*3.12,3.4,-4.28);
 for(let j=0;j<3;j++){
  const z=-7+j*5;box(.24,6,.3,mats.dark,side*7.2,3,z);box(.035,3,.025,mats.blue,side*7.2-side*.14,3,z+.18);
  const shade=cyl(.24,.24,.65,mats.dark,side*5.2,2.8,z);const lamp=cyl(.17,.17,.53,mats.light,side*5.2,2.8,z+.03);
  const light=new THREE.PointLight(j%2?0x7942c3:0xc02a42,14,7,2);light.position.set(side*4.8,2.8,z+.3);scene.add(light);
  const halo=glow(j%2?0x7048ce:0xc62d54,3.5,.11);halo.position.copy(light.position);scene.add(halo);
 }
 box(.018,.01,18,mats.light,side*4.5,.015,-3);
}
const backFrame=new THREE.Group();backFrame.position.set(0,3.1,-4);scene.add(backFrame);
// Rounded, lacquered entrance with a quiet violet halo.
torus(2.56,.19,mats.black,0,0,.1,backFrame);torus(2.48,.07,mats.steel,0,0,.25,backFrame);torus(2.35,.018,mats.light,0,0,.4,backFrame);torus(2.76,.025,mats.blue,0,0,-.1,backFrame);
for(let i=0;i<3;i++){const arch=torus(2.95+i*.18,.02,mats.dark,0,0,-.2-i*.08,backFrame);}
// Inner world, visible only after opening.
const portalMat=new THREE.ShaderMaterial({uniforms:{time:{value:0},power:{value:0}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 vUv;uniform float time;uniform float power;void main(){vec2 p=vUv-.5;float r=length(p);float a=atan(p.y,p.x);float flow=sin(a*7.+r*28.-time*.8)*.5+.5;vec3 dark=vec3(.028,.008,.08);vec3 gold=vec3(.55,.12,.48);float core=exp(-r*5.);float rim=pow(max(0.,1.-abs(r-.4)*10.),4.);vec3 c=mix(dark,gold,(core*.8+rim*.4+flow*.12)*power);gl_FragColor=vec4(c,1.);}`});
const portal=new THREE.Mesh(new THREE.CircleGeometry(2.22,96),portalMat);portal.position.set(0,3.1,-4.25);scene.add(portal);
const portalGlow=glow(0x9b3bc3,9,0);portalGlow.position.set(0,3.1,-3.8);scene.add(portalGlow);
const innerLight=new THREE.PointLight(0x9943ba,0,16,2);innerLight.position.set(0,3,-2.9);scene.add(innerLight);
const hinge=new THREE.Group();hinge.position.set(-2.16,3.1,-3.55);scene.add(hinge);const door=new THREE.Group();door.position.x=2.16;hinge.add(door);
disk(2.16,.32,mats.dark,0,0,0,door);disk(2.02,.09,mats.steel,0,0,.21,door);disk(1.97,.06,mats.dark,0,0,.29,door);torus(1.87,.018,mats.gold,0,0,.34,door);
const doorVelvet=new THREE.MeshPhysicalMaterial({color:0x160d2a,roughness:.46,metalness:.32,clearcoat:.6,sheen:.7,sheenColor:new THREE.Color(0x603052)});disk(1.75,.045,doorVelvet,0,0,.33,door);
const mechanism=new THREE.Group();door.add(mechanism);
for(let i=0;i<3;i++){const arc=torus(1.62,.012,mats.steel,0,0,.37,mechanism,Math.PI*.45);arc.rotation.z=i*Math.PI*2/3;}
const hh=logoPlane(2.25);hh.position.set(0,.1,.41);door.add(hh);
box(.06,.14,.025,mats.black,0,-.69,.39,door);box(.015,.08,.01,mats.light,0,-.69,.41,door);
const bolts=[];for(let i=0;i<8;i++){const a=i*Math.PI/4;const holder=new THREE.Group();holder.rotation.z=-a;door.add(holder);const b=box(.08,.25,.1,mats.steel,0,2,.08,holder);bolts.push(b);}
// Three collectible keys with bevelled, physically shaded bodies.
function makeKey(index){const group=new THREE.Group(),body=new THREE.Group();group.add(body);const mat=[mats.chrome,mats.gold,mats.chrome][index];
const shape=new THREE.Shape();shape.moveTo(-.105,.13);shape.lineTo(.105,.13);shape.lineTo(.105,-.91);shape.lineTo(.34,-.91);shape.lineTo(.34,-1.05);shape.lineTo(.105,-1.05);shape.lineTo(.105,-1.22);shape.lineTo(.3,-1.22);shape.lineTo(.3,-1.36);shape.lineTo(.105,-1.36);shape.lineTo(.105,-1.56);shape.lineTo(-.105,-1.67);shape.closePath();
const blade=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.11,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.035,bevelThickness:.025,curveSegments:10}),mat);blade.position.z=-.055;body.add(blade);blade.castShadow=true;
const head=new THREE.Mesh(new THREE.TorusGeometry(.37,.082,20,80),mat);head.position.y=.47;head.rotation.z=0;head.scale.set(.88,1.12,1);head.castShadow=true;body.add(head);
const insetRing=new THREE.Mesh(new THREE.TorusGeometry(.37,.018,12,80),mats.dark);insetRing.position.set(0,.47,.095);insetRing.rotation.z=head.rotation.z;body.add(insetRing);
for(let j=0;j<6;j++){const a=j*Math.PI/3;const screw=new THREE.Mesh(new THREE.SphereGeometry(.018,8,6),mats.chrome);screw.position.set(Math.sin(a)*.37,.47+Math.cos(a)*.37,.118);body.add(screw);}
const collar=cyl(.155,.155,.13,mats.dark,0,.02,0,body,24);const collar2=cyl(.16,.16,.035,mat,0,-.04,0,body,24);
const rim=new THREE.Mesh(new THREE.TorusGeometry(.375,.005,12,80),mats.light);rim.position.set(0,.47,.101);rim.rotation.z=head.rotation.z;body.add(rim);
box(.13,.19,.14,mats.dark,0,.1,0,body);box(.07,.55,.025,mats.dark,0,-.34,.095,body);box(.025,.3,.012,index===1?mats.light:mats.blue,0,-.33,.112,body);
const core=new THREE.Mesh(new THREE.OctahedronGeometry(.16,0),index===1?mats.gold:new THREE.MeshPhysicalMaterial({color:index===0?0x7058bd:0x8a3f70,metalness:.65,roughness:.05,clearcoat:1}));core.position.set(0,.47,0);core.scale.set(.55,1.3,.55);body.add(core);
const mark=textPlane(['DESEO','MISTERIO','CONEXIÓN'][index],.25,'#313941',.05);mark.position.set(0,-.72,.096);body.add(mark);
const aura=glow(index===1?0xb75178:0x7148d0,2.7,.13);aura.position.y=-.25;group.add(aura);
group.userData={body,aura,index,baseY:2.3};scene.add(group);return group;}
const keys=[0,1,2].map(makeKey);const keyTargets=keys.map(()=>new THREE.Vector3());const keyRotations=keys.map(()=>new THREE.Euler());
const plinths=[];for(let i=0;i<3;i++){const g=new THREE.Group();g.position.set((i-1)*2.15,0,1.8);scene.add(g);cyl(.68,.78,.35,mats.dark,0,.15,0,g);cyl(.59,.68,.12,mats.steel,0,.39,0,g);const ring=torus(.57,.012,i===1?mats.light:mats.blue,0,.46,0,g);ring.rotation.x=-Math.PI/2;const label=textPlane(['DESEO','MISTERIO','CONEXIÓN'][i],.65,'#9ba6b7',.12);label.rotation.x=-Math.PI/2;label.position.set(0,.46,.18);g.add(label);plinths.push(g);}
// Category-specific rewards are revealed from a modeled gift case.
const prizeStage=createPrizeStage({THREE,logoTexture});const sculpture=prizeStage.group;const rewardScene=new THREE.Scene();rewardScene.background=new THREE.Color(0x0d0819);rewardScene.environment=env.texture;rewardScene.environmentIntensity=.6;rewardScene.add(sculpture);sculpture.visible=false;
const gemLight=new THREE.PointLight(0x9655c9,0,8);gemLight.position.set(-2,3,0);scene.add(gemLight);
// Lighting rig: cool architectural fill, warm key light, sharp rim and floor shadows.
scene.add(new THREE.HemisphereLight(0x64518c,0x080416,.3));
const mainLight=new THREE.SpotLight(0xd4c5ff,80,30,.6,.6,1.4);mainLight.position.set(2,8,7);mainLight.target.position.set(0,2,-1);mainLight.castShadow=true;mainLight.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);mainLight.shadow.bias=-.00015;mainLight.shadow.normalBias=.025;scene.add(mainLight,mainLight.target);
const rimLight=new THREE.SpotLight(0x6837d2,180,26,.65,.7,1.5);rimLight.position.set(-6,6,-1);rimLight.target.position.set(0,2,2);scene.add(rimLight,rimLight.target);
const frontLight=new THREE.DirectionalLight(0xb9a5e1,1.6);frontLight.position.set(-1,5,10);scene.add(frontLight);
const edgeLight=new THREE.PointLight(0xce2646,35,16);edgeLight.position.set(4,4,-3);scene.add(edgeLight);
// Low density dust has actual depth and is reflected with the architecture.
const dustCount=mobile?170:320,dustArray=new Float32Array(dustCount*3);for(let i=0;i<dustCount;i++){dustArray[i*3]=(Math.random()-.5)*18;dustArray[i*3+1]=Math.random()*8;dustArray[i*3+2]=(Math.random()-.5)*26;}
const dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute('position',new THREE.BufferAttribute(dustArray,3));const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xc9c4bb,size:.018,transparent:true,opacity:.38,depthWrite:false,sizeAttenuation:true}));scene.add(dust);
const composer=new EffectComposer(renderer);composer.renderTarget1.samples=mobile?2:4;composer.renderTarget2.samples=mobile?2:4;const scenePass=new RenderPass(scene,camera);composer.addPass(scenePass);
const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.3,.4,1.65);composer.addPass(bloom);composer.addPass(new OutputPass());
const sparkCount=200,sparkArray=new Float32Array(sparkCount*3),sparkVelocity=[];for(let i=0;i<sparkCount;i++){sparkArray[i*3]=0;sparkArray[i*3+1]=3.1;sparkArray[i*3+2]=-3;sparkVelocity.push(new THREE.Vector3((Math.random()-.5)*5,(Math.random()-.15)*4,Math.random()*5));}const sparkGeo=new THREE.BufferGeometry();sparkGeo.setAttribute('position',new THREE.BufferAttribute(sparkArray,3));const sparks=new THREE.Points(sparkGeo,new THREE.PointsMaterial({color:0xcf74ba,size:.035,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));scene.add(sparks);
const pointer=new THREE.Vector2(),ray=new THREE.Raycaster();let pointerDown=null;canvas.addEventListener('pointermove',e=>{pointer.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);if(phase==='selecting'||phase==='inspecting'){ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(keys,true)[0];let k=hit?.object;while(k&&!keys.includes(k))k=k.parent;hovered=k?keys.indexOf(k):-1;canvas.style.cursor=hovered>=0?'pointer':'default';}});canvas.addEventListener('pointerdown',e=>{pointerDown={x:e.clientX,y:e.clientY,time:performance.now()}});canvas.addEventListener('pointerup',e=>{if(!pointerDown||Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y)>15)return;if(phase!=='selecting'&&phase!=='inspecting')return;const p=new THREE.Vector2(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);ray.setFromCamera(p,camera);const hit=ray.intersectObjects(keys,true)[0];let k=hit?.object;while(k&&!keys.includes(k))k=k.parent;if(k)choose(keys.indexOf(k));});
const cameraTarget=new THREE.Vector3(),lookTarget=new THREE.Vector3(),currentLook=new THREE.Vector3(0,2,0);const clock=new THREE.Clock();let elapsed=0,lastTime=0;
function setPhase(next){phase=next;phaseTime=elapsed;document.body.dataset.phase=next;canvas.style.cursor='default';}
function setChapter(number,title,copy){$('chapter-number').textContent=number;$('chapter-title').innerHTML=title;$('chapter-copy').textContent=copy;}
function enter(){if(phase!=='intro'||gameState.status!=='ready'||gameState.attempts>=MAX_ATTEMPTS)return;$('intro').inert=true;setPhase('entering');$('scene-label').hidden=true;$('chapter').hidden=false;setChapter(attemptHeading(),'ELIGE TU LLAVE','Toca una llave para verla de cerca.');soundCue('enter');}
function choose(i){if((phase!=='selecting'&&phase!=='inspecting')||gameState.status!=='ready')return;selected=i;setPhase('inspecting');document.querySelectorAll('[data-choice]').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));$('confirm').disabled=false;$('confirm-label').textContent='ABRIR LA PUERTA';$('selection-hint').textContent=['Llave Deseo seleccionada','Llave Misterio seleccionada','Llave Conexión seleccionada'][i];$('hold-hint').hidden=false;setChapter(attemptHeading(),['DESEO','MISTERIO','CONEXIÓN'][i],'Mantén presionado el botón para abrir la puerta.');soundCue('select');if(navigator.vibrate)navigator.vibrate(15);}
function unlock(force=false){if(selected<0||phase!=='inspecting'||gameState.status!=='ready')return;if(!force&&!unlockAsked&&nextDiscovery(profile)){unlockAsked=true;holdActive=false;openPreferences('unlock');return;}const latest=loadGame();if(latest.status!=='ready'||latest.attempts!==gameState.attempts){gameState=latest;if(latest.status!=='ready')showResult();return;}saveGame(draw(gameState));updateAttempts();holdActive=false;holdStart=0;$('hold-progress').style.transform='scaleX(0)';$('selection').hidden=true;$('chapter').hidden=true;$('ceremony').hidden=false;document.body.classList.add('cinematic');setPhase('unlocking');$('nav-1').classList.remove('active');$('nav-2').classList.add('active');soundCue('enter');}
const confirm=$('confirm');confirm.addEventListener('pointerdown',e=>{if(selected<0||phase!=='inspecting')return;e.preventDefault();confirm.setPointerCapture(e.pointerId);holdActive=true;holdStart=elapsed;});function cancelHold(){holdActive=false;$('hold-progress').style.transform='scaleX(0)';}confirm.addEventListener('pointerup',cancelHold);confirm.addEventListener('pointercancel',cancelHold);confirm.addEventListener('lostpointercapture',cancelHold);confirm.addEventListener('click',e=>{if(e.detail===0)unlock()});confirm.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();unlock();}});
$('enter').onclick=()=>{if(nextDiscovery(profile))openPreferences('enter');else enter();};document.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>choose(Number(b.dataset.choice)));
function showResult(){
 const p=prizeFor(gameState);if(!p)return;
 setPhase('result');document.body.classList.remove('cinematic');$('intro').inert=true;$('scene-label').hidden=true;$('ceremony').hidden=true;$('chapter').hidden=true;$('selection').hidden=true;$('result').hidden=false;
 $('nav-1').classList.remove('active');$('nav-2').classList.remove('active');$('nav-3').classList.add('active');
 renderResult();$('result').focus({preventScroll:true});soundCue('reveal');
}
let lastWin=null;
function celebrate(r='common'){if(reduced)return;prizeStage.burst();const f=$('flash');f.style.opacity='.55';setTimeout(()=>f.style.opacity='0',180);setTimeout(()=>prizeStage.burst(),900);try{navigator.vibrate&&navigator.vibrate([60,40,120]);}catch{}soundCue('win',r);}
function drawBars(cv,code,color){const c=cv.getContext('2d');c.clearRect(0,0,cv.width,cv.height);c.fillStyle=color;let x=6,h=0;for(let i=0;x<cv.width-12&&i<400;i++){h=(h*31+code.charCodeAt(i%code.length)+i*7)>>>0;const w=2+(h%4)*2,gap=2+((h>>3)%3)*2;c.fillRect(x,0,w,cv.height);x+=w+gap;}}
function renderResult(){
 const p=prizeFor(gameState);if(!p)return;
 const accepted=gameState.status==='accepted',remaining=MAX_ATTEMPTS-gameState.attempts;
 $('result').dataset.outcome=p.noPrize?'continue':accepted?'accepted':'offered';prizeStage.setPrize(p,remaining);$('prize-banner').hidden=false;$('prize-banner-title').textContent=p.noPrize?'SIGUE JUGANDO':accepted?'¡LO GANASTE!':'¡GANASTE!';const tier=TIERS[p.noPrize?'common':rarityOf(p.id)];document.documentElement.style.setProperty('--tier',tier.css);$('prize-banner-kicker').textContent=p.noPrize?`INTENTO ${gameState.attempts} DE 3`:accepted?`✓ ${tier.label} · LISTO PARA CANJEAR`:`${tier.label} · INTENTO ${gameState.attempts} DE 3`;$('prize-banner-hint').textContent=p.noPrize?'':accepted?'Tu premio ya está asegurado':'Toca el premio · arrástralo para girarlo';prizeStage.setWon(accepted&&!p.noPrize);if(accepted&&!p.noPrize&&lastWin!==gameState.code){lastWin=gameState.code;celebrate(rarityOf(p.id));}
 $('result-attempt').textContent=accepted?'✓ PREMIO ASEGURADO':`INTENTO ${gameState.attempts} DE ${MAX_ATTEMPTS}`;
 $('reward-level').textContent=p.level;$('reward-title').textContent=p.title;$('reward-copy').textContent=p.copy;$('ticket-title').textContent=p.title;
 $('reward-code').hidden=!accepted;$('reward-code').querySelector('span').textContent='CÓDIGO · TOCA PARA COPIAR';$('code-value').textContent=gameState.code||'';$('ticket-code').textContent=gameState.code||'';
 $('voucher').hidden=Boolean(p.noPrize);$('claim-label').textContent=accepted?'CANJEAR MI PREMIO':'ME QUEDO CON ESTE';
 $('replay').hidden=accepted;$('replay').textContent=p.noPrize?'VOLVER A INTENTAR':'ARRIESGARME';
 const yearLeft=!gameState.history.includes('year');$('decision-note').classList.toggle('risk',!accepted&&!p.noPrize);$('decision-note')[accepted||p.noPrize?'textContent':'innerHTML']=accepted?`Tu pase queda ligado a tu reserva ${reservation}. Vigente hasta el ${fmtDate(validUntil())}.`:p.noPrize?`Te ${remaining===1?'queda 1 intento':'quedan '+remaining+' intentos'}. El tercero siempre tiene premio.`:(p.id==='year'?'<strong class="yr">Tienes UN AÑO DE HH.</strong> Si vuelves a jugar, <b class="lose">lo pierdes para siempre</b>.':`<strong>Es tuyo ahora.</strong> Si arriesgas, <b class="lose">lo pierdes para siempre</b>${yearLeft?'.<br>Podrías ganar <strong class="yr">UN AÑO DE HH</strong>… o algo menor':''}.`);
 $('ticket-copy').textContent=`Reserva ${reservation} · intento ${gameState.attempts} de ${MAX_ATTEMPTS}.`;
 if(accepted&&!p.noPrize){const r=CONFIG.redeem[p.id]||{when:'visit',hook:''};const extra=CONFIG.addonHooks[profile.answers.addon]||'';$('ticket-hook').textContent=`${r.when==='next'?'Se canjea en tu próxima reserva.':'Se canjea durante tu visita.'} ${r.hook}${extra?' '+extra:''}`;$('ticket-valid').textContent=fmtDate(validUntil());const tr=TIERS[rarityOf(p.id)];$('ticket-tier').textContent=tr.label;$('ticket').style.setProperty('--tier',tr.css);
  $('ticket-steps').replaceChildren(...(r.when==='next'?['Guarda este pase (haz una captura)','Reserva y muestra tu código','Úsalo y suma un extra']:['Guarda este pase (haz una captura)','Muéstralo en recepción','Disfruta tu regalo']).map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));drawBars($('ticket-bars'),gameState.code||'',tr.css);$('ticket-comeback').textContent=CONFIG.comeback;
  const msg=`Hola HH, quiero canjear mi premio «${p.title}». Reserva ${reservation}, código ${gameState.code}.`,a=$('ticket-redeem');
  if(CONFIG.whatsapp){a.href=`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;a.hidden=false;}else if(CONFIG.reserveUrl){const u=new URL(CONFIG.reserveUrl,location.href);u.searchParams.set('pase',gameState.code);u.searchParams.set('reserva',reservation);a.href=u.href;a.hidden=false;}else a.hidden=true;
  claimPrize();}
 updateAttempts();renderPreviews();$('after-profile').hidden=!accepted;$('after-profile').textContent=nextDiscovery(profile)?'Completar mi estilo HH · opcional':'Ver mi estilo HH';
}
// A review-only showroom never draws or accepts a reward, or changes saved attempts.
const galleryPrizes=['keychain','shirt','lanyard','cocktails','cocktail','drink','year','visit','discount30','discount20','discount10','time','sexshop'].map(id=>PRIZES.find(p=>p.id===id));
let galleryIndex=0;
function renderGallery(){const p=galleryPrizes[galleryIndex];prizeStage.setWon(false);prizeStage.setPrize(p,0);$('gallery-name').textContent=p.title;$('gallery-copy').textContent=p.copy;$('gallery-count').textContent=`${galleryIndex+1} / ${galleryPrizes.length}`;}
$('browse-prizes').onclick=()=>{galleryIndex=0;for(const id of ['intro','chapter','scene-label','result','prize-banner'])$(id).hidden=true;$('intro').inert=true;$('prize-gallery').hidden=false;setPhase('gallery');renderGallery();};
$('gallery-prev').onclick=()=>{galleryIndex=(galleryIndex-1+galleryPrizes.length)%galleryPrizes.length;renderGallery();};
$('gallery-next').onclick=()=>{galleryIndex=(galleryIndex+1)%galleryPrizes.length;renderGallery();};
$('gallery-close').onclick=()=>{$('prize-gallery').hidden=true;sculpture.visible=false;if(gameState.status!=='ready')showResult();else{$('intro').hidden=false;$('intro').inert=false;$('scene-label').hidden=false;setPhase('intro');}};
const shortPrizeNames={year:'Un año de HH',visit:'Una cita gratis',discount30:'30% próxima cita',discount20:'20% próxima cita',discount10:'10% próxima cita',time:'Tiempo extra',sexshop:'Regalo sexshop',shirt:'Polera HH',cocktails:'Dos cócteles',cocktail:'Un cóctel',drink:'Bebestible',lanyard:'Lanyard HH',keychain:'Llavero HH'};
function renderPreviews(){const options=previewPrizes(gameState);$('offer-teaser').hidden=options.length===0;$('tries-left').textContent=`${MAX_ATTEMPTS-gameState.attempts} ${(MAX_ATTEMPTS-gameState.attempts)===1?'intento':'intentos'}`;const list=$('preview-prizes');list.replaceChildren();for(const p of options){const item=document.createElement('li'),mark=document.createElement('span'),name=document.createElement('span');mark.className='prize-mark';mark.textContent=p.id==='year'?'2027':p.id.startsWith('discount')?p.id.replace('discount','')+'%':'HH';name.textContent=shortPrizeNames[p.id];item.append(mark,name);list.append(item);}}
const choiceSymbols={moon:'<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>',spark:'<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z"/>',bolt:'<path d="m14 2-9 12h7l-2 8 9-12h-7Z"/>',door:'<path d="M5 22V3h14v19M2 22h20M8 19V6l8-2v18M12 13h1"/>',water:'<path d="M3 16q3-4 6 0t6 0t6 0M3 21q3-4 6 0t6 0t6 0M8 2v7m4-5v7m4-9v7"/>',light:'<path d="M8 16c0-3-3-3-3-7a7 7 0 0 1 14 0c0 4-3 4-3 7M8 17h8m-7 4h6M12 2v2"/>',bed:'<path d="M3 20V9m18 11V9M3 16h18M5 9V5h14v4M3 9h18v7M7 9v3h4V9m2 0v3h4V9"/>',ticket:'<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4Z M9 6v12m4-9 4 6m-4 0 4-6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',gift:'<path d="M3 9h18v4H3Zm2 4v8h14v-8M12 9v12M12 9c-8 0-7-8-3-5Zm0 0c8 0 7-8 3-5Z"/>',phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',people:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.5 3-6 6-6s6 2.5 6 6M15 14c3 0 6 2 6 5"/>',pin:'<path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/>',home:'<path d="M3 11 12 3l9 8M5 10v11h14V10"/>',star:'<path d="m12 3 2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3 1.3-6.2L3 9.5l6.3-.7Z"/>',repeat:'<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',glass:'<path d="M5 3h14l-7 9Zm7 9v9M8 21h8"/>'};
let revealAsk=false,unlockAsked=false,revealCount=0;
function setCharge(n){const pct=Math.round(Math.min(1,n/QUESTIONS.length)*100);$('charge-fill').style.width=pct+'%';$('charge-pct').textContent=pct+'%';}
function openPreferences(mode){revealAsk=mode==='reveal';
 if(mode==='enter'&&gameState.status!=='ready'||mode==='result'&&gameState.status!=='accepted')return;
 preferenceMode=mode;pendingPreference=null;currentQuestion=nextDiscovery(profile);
 for(const id of ['intro','result','prize-banner','chapter','selection','scene-label','ceremony'])$(id).hidden=true;$('intro').inert=true;sculpture.visible=false;$('preferences').hidden=false;
 const summary=!currentQuestion;$('charge').hidden=summary;setCharge(profile.seen.length);
 $('preference-summary').hidden=!summary;$('preference-options').hidden=summary;$('remember-row').hidden=true;
 $('preference-kicker').textContent=summary?'TUS ELECCIONES':`${currentQuestion.kicker} · ${QUESTIONS.indexOf(currentQuestion)+1} DE ${QUESTIONS.length}`;
 $('preference-title').textContent=summary?'TU ESTILO HH':currentQuestion.title;
 $('preference-copy').textContent=summary?'Esto es lo que elegiste durante el juego.':mode==='reveal'?'Casi llegas. Responde y descubres tu premio.':mode==='unlock'?'Tu llave está lista. Una pregunta antes de abrir.':'Toca una opción para continuar.';
 $('preference-next').textContent=summary?'VOLVER A MI PREMIO':mode==='enter'?'SEGUIR JUGANDO':'GUARDAR MI ELECCIÓN';
 $('preference-skip').textContent=mode==='reveal'?'Omitir y ver mi premio':mode==='unlock'?'Omitir y abrir':'Omitir';$('preference-skip').hidden=summary;
 $('preference-next').disabled=!summary;$('preference-next').hidden=!summary;$('remember-preferences').checked=profile.remember;
 const container=$('preference-options');container.replaceChildren();
 if(summary){const list=$('preference-summary');list.replaceChildren();const labels=discoveryLabels(profile);for(const item of labels){const row=document.createElement('div'),key=document.createElement('span'),value=document.createElement('strong');key.textContent=item.question;value.textContent=item.label;row.append(key,value);list.append(row);}if(!labels.length)list.textContent='Elegiste jugar sin responder. Tu premio se mantiene.';}
 else for(const [value,label,detail,symbol] of currentQuestion.choices){const b=document.createElement('button');b.type='button';b.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">${choiceSymbols[symbol]}</svg><strong>${label}</strong><span>${detail}</span>`;b.setAttribute('aria-pressed','false');b.onclick=()=>{pendingPreference=value;setCharge(profile.seen.length+1);container.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));$('preference-next').disabled=false;setTimeout(()=>{if(pendingPreference===value&&!$('preferences').hidden)closePreferences();},260);};container.append(b);}
 setPhase('preferences');$('preference-title').setAttribute('tabindex','-1');$('preference-title').focus({preventScroll:true});
}
function closePreferences(skip=false){
 if(currentQuestion){if(!skip&&!pendingPreference)return;profile=recordDiscovery(profile,currentQuestion.id,skip?null:pendingPreference);profile.remember=$('remember-preferences').checked;saveProfile();}
 $('preferences').hidden=true;
 if(preferenceMode==='unlock'){cancelHold();setPhase('inspecting');unlock(true);return;}
 if(preferenceMode==='reveal'&&nextDiscovery(profile)&&revealCount<2){revealCount++;openPreferences('reveal');return;}
 if(preferenceMode==='reveal'){revealAsk=false;$('ceremony').hidden=false;$('ceremony-label').textContent='DESCUBRIENDO TU PREMIO';lastTime=0;setPhase('revealing');return;}
 if(preferenceMode==='enter'){$('intro').hidden=false;setPhase('intro');enter();}
 else if(currentQuestion&&nextDiscovery(profile))openPreferences('result');else showResult();
}
$('preference-next').onclick=()=>closePreferences();$('preference-skip').onclick=()=>closePreferences(true);$('after-profile').onclick=()=>openPreferences('result');
function resetScene(){unlockAsked=false;selected=-1;holdActive=false;hinge.rotation.y=0;mechanism.rotation.z=0;bolts.forEach(b=>b.position.y=2);portalMat.uniforms.power.value=0;portalGlow.material.opacity=0;innerLight.intensity=0;sculpture.visible=false;sparks.material.opacity=0;gemLight.intensity=0;$('result').hidden=true;$('prize-banner').hidden=true;$('selection').hidden=true;$('confirm').disabled=true;$('confirm-label').textContent='ELIGE TU LLAVE';$('hold-hint').hidden=true;$('selection-hint').textContent='Toca una llave para elegirla';document.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed','false'));$('nav-3').classList.remove('active');$('nav-2').classList.remove('active');$('nav-1').classList.add('active');$('chapter').hidden=false;setChapter(attemptHeading(),'ELIGE TU LLAVE','Toca una llave para verla de cerca.');setPhase('entering');}

function nextAttempt(){if(gameState.status!=='offered'||gameState.attempts>=MAX_ATTEMPTS)return;saveGame(retry(gameState));updateAttempts();resetScene();if(nextDiscovery(profile))openPreferences('enter');}
$('replay').onclick=()=>{
 if(phase!=='result'||gameState.status!=='offered')return;
 if(prizeFor(gameState).noPrize){nextAttempt();return;}
 const remaining=MAX_ATTEMPTS-gameState.attempts;
 const pz=prizeFor(gameState),finalNext=gameState.attempts+1===MAX_ATTEMPTS,yearLeft=!gameState.history.includes('year');$('retry-title').textContent=pz.id==='year'?'¿SOLTAR UN AÑO DE HH?':'¿ARRIESGAS TU PREMIO?';
 $('retry-copy').innerHTML=`Hoy tienes <b class="keep">«${pz.title}»</b>.<br>Si vuelves a jugar, <b class="lose">lo pierdes para siempre</b>.<br>${pz.id==='year'?'Nada de lo que venga lo supera.':yearLeft?'Podrías llevarte <b class="yr">UN AÑO DE HH</b>… o algo menor.':'Podrías ganar algo mejor… o algo menor.'}<br><small>${finalNext?'El último intento siempre trae premio.':'Este intento podría salir sin premio.'}</small>`;
 $('retry-dialog').showModal();soundCue('risk');
};
$('retry-no').onclick=()=>$('retry-dialog').close();
$('retry-yes').onclick=()=>{$('retry-dialog').close();nextAttempt();};
$('voucher').onclick=()=>{
 if(phase!=='result'||!prizeFor(gameState)||prizeFor(gameState).noPrize)return;
 if(gameState.status==='offered'){saveGame(accept(gameState));renderResult();soundCue('select');prizeStage.burst();return;}
 if(gameState.status==='accepted')$('ticket').showModal();
};
$('reward-code').onclick=async()=>{try{await navigator.clipboard.writeText(gameState.code||'');const l=$('reward-code').querySelector('span');l.textContent='¡COPIADO!';setTimeout(()=>l.textContent='CÓDIGO · TOCA PARA COPIAR',1600);}catch{}};
$('close-ticket').onclick=$('ticket-done').onclick=()=>$('ticket').close();
// Explicit testing control. This resets only this browser's non-redeemable demo.
function returnToStart(persist=true){
 try{localStorage.removeItem(STORAGE_KEY+':until');localStorage.removeItem(STORAGE_KEY+':claimed');}catch{}lastWin=null;prizeStage.setWon(false);
 $('prize-gallery').hidden=true;
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
 if(persist)saveGame(initialState());else gameState=initialState();
 resetScene();holdStart=0;lastTime=0;$('hold-progress').style.transform='scaleX(0)';
 document.body.classList.remove('cinematic');$('flash').style.opacity='0';
 $('chapter').hidden=true;$('ceremony').hidden=true;$('selection').hidden=true;$('result').hidden=true;
 $('preferences').hidden=true;$('intro').hidden=false;$('intro').inert=false;if(!profile.remember)profile=emptyProfile();$('after-profile').hidden=true;$('scene-label').hidden=false;$('enter').disabled=false;$('enter').textContent='COMENZAR';
 document.querySelector('.intro-meta span:last-child').textContent='Si eliges un premio, termina tu juego.';
 $('code-value').textContent='';$('ticket-code').textContent='';$('decision-note').textContent='';
 updateAttempts();setPhase('intro');$('enter').focus({preventScroll:true});
}
if(CONFIG.demo||new URLSearchParams(location.search).has('debug'))$('reset-demo').hidden=false;$('reset-demo').onclick=()=>returnToStart();
addEventListener('storage',event=>{if(!reservation||event.key!==STORAGE_KEY)return;const latest=loadGame();gameState=latest;$('preferences').hidden=true;updateAttempts();if(latest.status==='ready'&&latest.attempts===0){returnToStart(false);return;}if(latest.status!=='ready'){if($('retry-dialog').open)$('retry-dialog').close();showResult();}else if(phase==='result')resetScene();});
function initAudio(){
 if(audioCtx)return;
 audioCtx=new (window.AudioContext||window.webkitAudioContext)();
 audioBus=audioCtx.createGain();audioBus.gain.value=0;
 const limiter=audioCtx.createDynamicsCompressor();limiter.threshold.value=-20;limiter.knee.value=18;limiter.ratio.value=5;limiter.attack.value=.005;limiter.release.value=.18;audioBus.connect(limiter).connect(audioCtx.destination);
 const verb=audioCtx.createConvolver(),impulse=audioCtx.createBuffer(2,Math.floor(audioCtx.sampleRate*1.1),audioCtx.sampleRate);
 for(let ch=0;ch<2;ch++){const d=impulse.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3.5)*.35;}verb.buffer=impulse;reverbBus=audioCtx.createGain();reverbBus.gain.value=.14;verb.connect(reverbBus).connect(audioBus);
 audioBus.reverb=verb;noiseBuffer=audioCtx.createBuffer(1,audioCtx.sampleRate*2,audioCtx.sampleRate);const data=noiseBuffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
}
function texture({delay=0,duration=.15,frequency=1500,q=.8,volume=.12,pan=0,type='bandpass',endFrequency=frequency,bus=null}){
 if(!audioOn||!audioCtx)return;
 const at=audioCtx.currentTime+delay,source=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),gain=audioCtx.createGain(),stereo=audioCtx.createStereoPanner();source.buffer=noiseBuffer;
 filter.type=type;filter.frequency.setValueAtTime(frequency,at);filter.frequency.exponentialRampToValueAtTime(Math.max(30,endFrequency),at+duration);filter.Q.value=q;
 gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(volume,at+Math.min(.018,duration*.15));gain.gain.exponentialRampToValueAtTime(.0001,at+duration);stereo.pan.value=pan;
 source.connect(filter).connect(gain).connect(stereo);stereo.connect(bus||audioBus);stereo.connect(audioBus.reverb);source.start(at,Math.random()*.5,duration);source.stop(at+duration+.03);
}
function tone({freq=440,delay=0,dur=.4,type='sine',vol=.12,glideTo=null,pan=0,attack=.008,wet=true,bus=null}){
 if(!audioOn||!audioCtx)return;const at=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),g=audioCtx.createGain(),st=audioCtx.createStereoPanner();o.type=type;o.frequency.setValueAtTime(freq,at);if(glideTo)o.frequency.exponentialRampToValueAtTime(glideTo,at+dur);
 g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(vol,at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+dur);st.pan.value=pan;o.connect(g).connect(st);st.connect(bus||audioBus);if(wet)st.connect(audioBus.reverb);o.start(at);o.stop(at+dur+.05);}
let musicBus=null,musicTimer=null,musicNext=0,musicStep=0;
const BPM=84,BEAT=60/BPM,SIX=BEAT/4;
// Sultry minor lounge: Am9 - Fmaj7 - Dm9 - E7b9, slow groove, deep sub bass.
const PROG=[{root:55,keys:[220,261.63,329.63,392,493.88]},{root:43.65*2,keys:[174.61,220,261.63,329.63]},{root:73.42,keys:[146.83,174.61,220,261.63,329.63]},{root:82.41,keys:[164.81,207.65,246.94,293.66,349.23]}];
function kick(at,vol=.5,bus=null){tone({freq:150,glideTo:42,delay:at,dur:.3,vol,wet:false,bus});}
function snap(at,vol=.1,bus=null){texture({delay:at,duration:.08,frequency:2300,q:1.3,volume:vol,bus});tone({freq:200,glideTo:130,delay:at,dur:.06,vol:vol*.55,type:'triangle',wet:false,bus});}
function hat(at,vol=.035,bus=null){texture({delay:at,duration:.04,frequency:9500,q:.6,volume:vol,type:'highpass',bus});}
function sub(freq,at,dur,vol=.2,bus=null){tone({freq,delay:at,dur,vol,type:'sine',attack:.02,wet:false,bus});tone({freq:freq*2,delay:at,dur:dur*.6,vol:vol*.22,type:'triangle',wet:false,bus});}
function pad(freq,at,dur,vol=.045,bus=null,pan=0){tone({freq,delay:at,dur,vol,type:'sine',attack:.012,bus,pan});tone({freq:freq*2.004,delay:at,dur:dur*.55,vol:vol*.4,type:'sine',attack:.012,bus,pan});tone({freq:freq*.997,delay:at,dur,vol:vol*.5,type:'triangle',attack:.02,bus,pan});}
function musicTick(){if(!audioOn||!audioCtx)return;while(musicNext<audioCtx.currentTime+1.3){const at=Math.max(0,musicNext-audioCtx.currentTime),bar=Math.floor(musicStep/16)%4,s=musicStep%16,ch=PROG[bar],B=musicBus;
 if(s===0){ch.keys.forEach((f,i)=>pad(f,at,BEAT*3.6,.04,B,(i-2)*.18));sub(ch.root,at,BEAT*1.4,.22,B);}
 if(s===7)ch.keys.slice(1,4).forEach(f=>pad(f,at,BEAT*.6,.028,B,.2));
 if(s===6||s===10)sub(ch.root,at,BEAT*.55,.17,B);
 if(s===0||s===6||s===10)kick(at,s===0?.5:.38,B);
 if(s===4||s===12)snap(at,.11,B);
 if(s%2===0)hat(at+(s%4===2?SIX*.28:0),s%4===0?.035:.02,B);
 if((s===3||s===11||s===14)&&Math.random()<.75){const f=ch.keys[(Math.random()*ch.keys.length)|0]*2;pad(f,at,BEAT*1.2,.022,B,Math.random()*1.2-.6);}
 musicNext+=SIX;musicStep++;}}
function startMusic(){if(!musicBus){musicBus=audioCtx.createGain();musicBus.gain.value=.85;musicBus.connect(audioBus);}musicNext=audioCtx.currentTime+.15;musicStep=0;clearInterval(musicTimer);musicTimer=setInterval(musicTick,250);musicTick();}
function stopMusic(){clearInterval(musicTimer);musicTimer=null;}
function duck(sec=2.4,level=.25){if(!musicBus||!audioCtx)return;const t=audioCtx.currentTime;musicBus.gain.cancelScheduledValues(t);musicBus.gain.setTargetAtTime(level,t,.08);musicBus.gain.setTargetAtTime(.85,t+sec,.7);}
const bell=(freq,delay=0,vol=.1,pan=0,dur=1.1)=>{tone({freq,delay,dur,vol,pan});tone({freq:freq*2.76,delay,dur:dur*.5,vol:vol*.35,pan});tone({freq:freq*.5,delay,dur:dur*.8,vol:vol*.4,type:'triangle',pan});};
const thump=(delay=0,vol=.3)=>tone({freq:90,glideTo:38,delay,dur:.22,vol,type:'sine',wet:false});
function coins(at,n,start=1568,step=1.06,vol=.05){for(let i=0;i<n;i++){const f=start*Math.pow(step,i);tone({freq:f,delay:at+i*.055,dur:.16,type:'square',vol,wet:false});tone({freq:f*1.5,delay:at+i*.055,dur:.1,type:'sine',vol:vol*.6});}}
function pop(at){texture({delay:at,duration:.18,frequency:1400,endFrequency:380,q:.6,volume:.25});tone({freq:260,glideTo:70,delay:at,dur:.16,vol:.22,wet:false});texture({delay:at+.12,duration:1.1,frequency:7000,endFrequency:3500,q:.5,volume:.06,type:'highpass'});}
function clink(at,vol=.07){tone({freq:2637,delay:at,dur:.45,vol,type:'sine'});tone({freq:3951,delay:at+.004,dur:.3,vol:vol*.6,type:'sine'});tone({freq:5274,delay:at+.008,dur:.18,vol:vol*.3,type:'sine'});}
function soundCue(kind,arg){if(!audioOn)return;
 if(kind==='win'){duck(arg==='legendary'?5:3.4,.2);const L=arg==='legendary',E=arg==='epic';
  pop(0);sub(55,0,1.4,.34);kick(0,.6);
  [220,261.63,329.63,392,493.88].forEach((f,i)=>pad(f,.12,2.2,.07,null,(i-2)*.2));
  coins(.28,L?14:E?10:7,1568,L?1.05:1.07);clink(.2);clink(.34,.05);
  if(E||L){[440,523.25,659.25,783.99,987.77,1174.66].forEach((f,i)=>pad(f,.5+i*.08,1.6,.04,null,(i%2?1:-1)*.4));}
  if(L){kick(.5,.5);kick(.75,.5);sub(73.42,.7,1.2,.3);texture({duration:2,frequency:600,endFrequency:6000,q:.5,volume:.12});}
  return;}
 if(kind==='riser'){duck(6.2,.3);tone({freq:55,glideTo:220,dur:6.3,type:'sawtooth',vol:.05,attack:1.4});tone({freq:110,glideTo:440,dur:6.3,type:'triangle',vol:.07,attack:1.2});texture({duration:6.2,frequency:300,endFrequency:5200,q:.6,volume:.1});[0,.85,1.6,2.25,2.85,3.35,3.8,4.2,4.55,4.85,5.1,5.35,5.55].forEach((d,i)=>kick(d,.3+i*.02));return;}
 if(kind==='risk'){duck(2.4,.12);kick(0,.55);kick(.3,.5);tone({freq:233,glideTo:110,delay:.1,dur:1.1,type:'sawtooth',vol:.05});tone({freq:174,glideTo:82,delay:.3,dur:1.3,type:'sawtooth',vol:.05});texture({delay:.6,duration:.5,frequency:3500,endFrequency:300,q:.8,volume:.1});return;}
 if(kind==='select'){clink(0,.06);texture({duration:.05,frequency:4200,q:.7,volume:.05,type:'highpass'});}
 else if(kind==='turn'){texture({duration:.05,frequency:3800,q:1.5,volume:.16,type:'highpass'});texture({delay:.09,duration:.05,frequency:2400,q:1.5,volume:.14,type:'highpass'});for(let i=0;i<4;i++)texture({delay:.25+i*.11,duration:.05,frequency:3000+i*350,q:1.2,volume:.1,type:'highpass'});kick(.2,.45);sub(55,.5,.9,.3);}
 else if(kind==='open'){texture({duration:1.5,frequency:400,endFrequency:5200,q:.5,volume:.16});sub(41.2,0,1.6,.34);tone({freq:164.81,glideTo:329.63,dur:1.6,type:'triangle',vol:.06,attack:.7});}
 else if(kind==='reveal'){texture({duration:.9,frequency:5200,endFrequency:900,q:.4,volume:.1,pan:-.3});kick(0,.55);sub(55,0,1.2,.3);[329.63,493.88,659.25].forEach((f,i)=>pad(f,i*.05,1.4,.05,null,(i-1)*.3));clink(.15,.05);}
 else if(kind==='enter'){texture({duration:.6,frequency:900,endFrequency:4200,q:.5,volume:.09});kick(0,.3);}
}
let soundMuted=false,waking=false;
async function setSound(on){try{initAudio();await audioCtx.resume();
 if(on){try{const b=audioCtx.createBuffer(1,1,22050),src=audioCtx.createBufferSource();src.buffer=b;src.connect(audioCtx.destination);src.start(0);}catch{}if(audioCtx.state!=='running'){audioOn=false;return false;}}
 audioOn=on;audioBus.gain.setTargetAtTime(on?.75:0,audioCtx.currentTime,.05);$('sound').setAttribute('aria-pressed',on);$('sound-label').textContent=on?'SONIDO ON':'SONIDO OFF';$('sound').setAttribute('aria-label',on?'Desactivar sonido':'Activar sonido');if(on){startMusic();soundCue('select');}else stopMusic();return true;}catch{audioOn=false;$('sound-label').textContent='SONIDO OFF';$('sound').setAttribute('aria-pressed','false');return false;}}
$('sound').onclick=async()=>{const on=!audioOn;soundMuted=!on;await setSound(on);};
// Browsers only allow audio after a real tap: keep trying on every gesture until it is running (iPhone needs touchend/click).
const wake=async e=>{if(soundMuted||audioOn||waking||e.target.closest?.('#sound'))return;waking=true;try{await setSound(true);}finally{waking=false;}};
['pointerup','touchend','click','keydown'].forEach(ev=>addEventListener(ev,wake,true));
document.addEventListener('visibilitychange',()=>{if(!audioCtx)return;if(document.hidden)audioCtx.suspend();else if(audioOn)audioCtx.resume();});
const clamp=THREE.MathUtils.clamp,lerp=THREE.MathUtils.lerp,smooth=(a,b,t)=>{t=clamp((t-a)/(b-a),0,1);return t*t*(3-2*t);};
function setupTargets(t){for(let i=0;i<3;i++){const k=keys[i];keyTargets[i].set((i-1)*(mobile?1.2:2.15),2.5+Math.sin(t*.7+i*1.8)*.1,1.8);keyRotations[i].set(.06*Math.cos(t*.35+i),Math.sin(t*.28+i)*.28,Math.sin(t*.4+i)*.045);k.userData.aura.material.opacity=i===selected?.2:.07;k.visible=true;plinths[i].visible=true;plinths[i].position.x=(i-1)*(mobile?1.2:2.15);plinths[i].scale.setScalar(mobile?.72:1);}}
function animate(){requestAnimationFrame(animate);const rawDelta=clock.getDelta(),dt=Math.min(rawDelta,.05);elapsed+=Math.min(rawDelta,.25);const t=elapsed;const sceneSpeed=phase==='entering'?2.2:phase==='unlocking'?1.8:phase==='revealing'?2:1;const pt=(t-phaseTime)*sceneSpeed;setupTargets(t);cameraTarget.set(mobile?0:1.1,mobile?3.8:3.6,mobile?15.6:12.2);lookTarget.set(0,2.5,-.5);let follow=phase==='entering'?5:3.2;
if(phase==='intro'||phase==='loading'){
if(mobile){cameraTarget.set(3.8,4.2,11.6);lookTarget.set(.4,2.7,.2);keys[0].visible=keys[1].visible=false;keyTargets[2].set(.5,4.6,3.4);keys[2].scale.setScalar(1.02);keyRotations[2].set(.05,t*.2,-.33);}
else{cameraTarget.set(6.8,4.2,12);lookTarget.set(-1.3,2.65,0);keys[0].visible=keys[1].visible=false;keyTargets[2].set(2.3,3.5,3.5);keys[2].scale.setScalar(1.35);keyRotations[2].set(-.15,t*.17,-.45);}
plinths.forEach(p=>p.visible=false);
}else if(phase==='entering'){
keys.forEach(k=>k.scale.setScalar(mobile?.76:1));if(pt>3.2||reduced){setPhase('selecting');$('selection').hidden=false;}
}else if(phase==='selecting'){
keys.forEach(k=>k.scale.setScalar(mobile?.76:1));
}else if(phase==='inspecting'){
if(selected>=0){const k=keys[selected];keyTargets[selected].set((selected-1)*(mobile?.55:1.5),mobile?3.2:2.9,3.3);keyRotations[selected].set(Math.sin(t*.3)*.12,t*.25,Math.sin(t*.4)*.08);for(let i=0;i<3;i++){keys[i].scale.lerp(new THREE.Vector3(i===selected?(mobile?1:1.2):(mobile?.55:.72),i===selected?(mobile?1:1.2):(mobile?.55:.72),i===selected?(mobile?1:1.2):(mobile?.55:.72)),dt*5);if(i!==selected){keyTargets[i].z=.5;keyTargets[i].y=1.8;}}cameraTarget.x=(selected-1)*(mobile?.24:.38);lookTarget.set((selected-1)*.3,2.65,-.2);}
}else if(phase==='unlocking'){
const insert=smooth(0,3.1,pt);const from=new THREE.Vector3((selected-1)*(mobile?.55:1.5),mobile?3.2:2.9,3.3);keyTargets[selected].copy(from).lerp(new THREE.Vector3(0,2.9,-2.6),insert);keyRotations[selected].set(lerp(0,Math.PI/2,insert),0,lerp(0,-Math.PI/2,insert));keys[selected].scale.setScalar(lerp(1.2,.38,insert));keys.forEach((k,i)=>{if(i!==selected)k.visible=false;});
cameraTarget.set(lerp(.7,-.5,smooth(0,3,pt)),3.1,lerp(mobile?15.6:12.2,mobile?8.6:5.8,smooth(0,4,pt)));lookTarget.set(0,3.1,-3.5);follow=3.6;
const turn=smooth(3,5.2,pt);mechanism.rotation.z=turn*Math.PI*.4;bolts.forEach((b,i)=>b.position.y=2-smooth(3+i*.12,3.7+i*.12,pt)*.3);if(pt>3.2)keys[selected].visible=false;
const opening=smooth(5.4,9.1,pt);hinge.rotation.y=opening*-Math.PI*.64;portalMat.uniforms.power.value=smooth(4,8,pt);portalGlow.material.opacity=opening*.21;innerLight.intensity=opening*65;
$('ceremony-label').textContent=pt<3?'ABRIENDO LA CERRADURA':pt<5.4?'PREPARANDO TU CORTESÍA':'ABRIENDO LA PUERTA';$('ceremony-progress').style.width=`${Math.min(100,pt/10*100)}%`;$('ceremony-time').textContent=`${String(Math.floor(Math.min(100,pt/10*100))).padStart(2,'0')} / 100`;
if(pt>.1&&lastTime<=.1)soundCue('riser');if(pt>3.2&&lastTime<=3.2)soundCue('turn');if(pt>5.4&&lastTime<=5.4){soundCue('open');for(let i=0;i<sparkCount;i++){sparkArray[i*3]=0;sparkArray[i*3+1]=3.1;sparkArray[i*3+2]=-3;}}
if(pt>5.4){sparks.material.opacity=.9*(1-smooth(8,11,pt));const st=pt-5.4;for(let i=0;i<sparkCount;i++){sparkArray[i*3]=sparkVelocity[i].x*st*.5;sparkArray[i*3+1]=3.1+sparkVelocity[i].y*st*.4-st*st*.15;sparkArray[i*3+2]=-3+sparkVelocity[i].z*st*.5;}sparkGeo.attributes.position.needsUpdate=true;}
lastTime=pt;if(pt>10||(reduced&&pt>1)){lastTime=0;if(nextDiscovery(profile)){revealCount=1;openPreferences('reveal');}else{setPhase('revealing');$('ceremony-label').textContent='DESCUBRIENDO TU PREMIO';}}
}else if(phase==='revealing'){
keys.forEach(k=>k.visible=false);cameraTarget.set(0,3.1,lerp(mobile?8.6:5.8,-1.4,smooth(0,3.8,pt)));lookTarget.set(0,3.1,-5);follow=4.2;innerLight.intensity=65+pt*15;portalGlow.material.opacity=.21+pt*.025;
$('flash').style.opacity=String(smooth(2.2,3.7,pt)*.95);if(pt>3.8||(reduced&&pt>.3)){sculpture.visible=true;gemLight.intensity=45;camera.position.set(mobile?0:4,3.4,mobile?9.5:8);currentLook.set(mobile?0:-.3,2.7,-2);$('flash').style.opacity='0';showResult();}
}else if(phase==='preferences'&&revealAsk){
keys.forEach(k=>k.visible=false);plinths.forEach(p=>p.visible=false);hinge.rotation.y=-Math.PI*.64;portalGlow.material.opacity=.21;innerLight.intensity=70;portalMat.uniforms.power.value=1;cameraTarget.set(0,3.1,mobile?8.6:5.8);lookTarget.set(0,3.1,-3.5);follow=3.6;
}else if(phase==='result'||phase==='gallery'){
keys.forEach(k=>k.visible=false);plinths.forEach(p=>p.visible=false);hinge.rotation.y=-Math.PI*.64;portalGlow.material.opacity=.1;innerLight.intensity=14;sculpture.visible=true;gemLight.intensity=4;
if(mobile){sculpture.position.set(0,3.35,1.2);sculpture.scale.setScalar(.66);cameraTarget.set(.15,3.7,11);lookTarget.set(0,2.7,-1);}else{sculpture.position.set(-camera.aspect*1.5,2.3,1.2);sculpture.scale.setScalar(.92);cameraTarget.set(.15,3.7,11);lookTarget.set(0,2.7,-1);}
}
for(let i=0;i<3;i++){const k=keys[i];k.position.lerp(keyTargets[i],1-Math.exp(-dt*5));k.userData.body.rotation.x=THREE.MathUtils.damp(k.userData.body.rotation.x,keyRotations[i].x,5,dt);k.userData.body.rotation.y=THREE.MathUtils.damp(k.userData.body.rotation.y,keyRotations[i].y,5,dt);k.userData.body.rotation.z=THREE.MathUtils.damp(k.userData.body.rotation.z,keyRotations[i].z,5,dt);}
if(holdActive){const progress=clamp((t-holdStart)/1.35,0,1);$('hold-progress').style.transform=`scaleX(${progress})`;if(progress>=1)unlock();}
if(!mobile&&!reduced&&(phase==='intro'||phase==='selecting'||phase==='inspecting')){cameraTarget.x+=pointer.x*.2;cameraTarget.y+=pointer.y*.1;}
camera.position.lerp(cameraTarget,1-Math.exp(-dt*follow));currentLook.lerp(lookTarget,1-Math.exp(-dt*follow));camera.lookAt(currentLook);portalMat.uniforms.time.value=t;dust.rotation.y=t*.008;dust.position.y=Math.sin(t*.1)*.1;if(phase==='result'||phase==='gallery')prizeStage.update(t,phase==='gallery'||gameState.status==='accepted',reduced);
scenePass.scene=(phase==='result'||phase==='gallery')?rewardScene:scene;composer.render();
}
function resize(){mobile=innerWidth<761;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.6:1.8));renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);composer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.6:1.8));}
{let drag=null;canvas.addEventListener('pointerdown',e=>{if(phase!=='result'&&phase!=='gallery')return;drag={x:e.clientX,moved:0};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;drag.x=e.clientX;drag.moved+=Math.abs(dx);prizeStage.drag(dx);});
const endDrag=()=>{if(drag&&drag.moved<6&&!reduced){prizeStage.burst();soundCue('select');}drag=null;};canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',()=>{drag=null;});}
addEventListener('resize',resize);canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('error').hidden=false;});
setupTargets(0);keys.forEach((k,i)=>k.position.copy(keyTargets[i]));camera.position.set(mobile?3.8:6.8,4.2,mobile?11.6:12);currentLook.set(mobile?.4:-1.3,2.65,0);
animate();renderer.compile(scene,camera);
function startGame(){updateAttempts();if(gameState.status!=='ready')showResult();else{setPhase('intro');if(gameState.attempts>0){$('enter').textContent='CONTINUAR';document.querySelector('.intro-meta span:last-child').textContent=`Te ${MAX_ATTEMPTS-gameState.attempts===1?'queda 1 intento':'quedan '+(MAX_ATTEMPTS-gameState.attempts)+' intentos'}.`;}}$('enter').disabled=false;}
function openGate(message=''){for(const id of ['intro','result','prize-banner','chapter','selection','scene-label'])$(id).hidden=true;$('intro').inert=true;$('gate').hidden=false;setPhase('intro');const e=$('gate-error');e.hidden=!message;e.textContent=message;$('gate-code').focus({preventScroll:true});}
async function activate(code){
 if(!CONFIG.reservationPattern.test(code))return 'Revisa tu código: usa solo letras y números de tu confirmación.';
 STORAGE_KEY=keyFor(code);const local=loadGame();
 if(CONFIG.validateUrl){try{const r=await fetch(`${CONFIG.validateUrl}?code=${encodeURIComponent(code)}`);const d=await r.json();if(!d.valid)return 'No encontramos esa reserva. Revisa el código.';if(d.used&&local.status!=='accepted')return 'Esta reserva ya jugó su HH Secret Pass.';}catch{return 'No pudimos validar tu reserva. Inténtalo de nuevo.';}}
 reservation=code;gameState=local;try{localStorage.setItem(ACTIVE_KEY,code);}catch{}
 $('gate').hidden=true;$('intro').hidden=false;$('intro').inert=false;$('scene-label').hidden=false;startGame();return '';
}
$('gate-form').onsubmit=async e=>{e.preventDefault();const b=$('gate-submit');b.disabled=true;const err=await activate(normalizeCode($('gate-code').value));b.disabled=false;if(err){$('gate-error').hidden=false;$('gate-error').textContent=err;}};
(async()=>{let code=codeFromUrl();if(!code){try{code=localStorage.getItem(ACTIVE_KEY)||'';}catch{}}
 $('loader').classList.add('dismissed');$('quality').textContent='HH SECRET PASS';
 if(code){$('gate-code').value=code;const err=await activate(code);if(!err)return;openGate(err);}else openGate();})();

// iPhone Safari: the browser bar can't be removed by a page; offer the full-screen (home screen) mode once.
{const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)&&!window.MSStream,standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;let seen=false;try{seen=localStorage.getItem('hh-pass-install-seen')==='1';}catch{}
if(ios&&!standalone&&!seen){setTimeout(()=>{$('install-tip').hidden=false;},4500);$('install-close').onclick=()=>{$('install-tip').hidden=true;try{localStorage.setItem('hh-pass-install-seen','1');}catch{}};}}

// Share the public game link (never the guest's reservation code).
$('share-game').onclick=async()=>{const url=location.origin+location.pathname,data={title:'HH Secret Pass',text:'Juega HH Secret Pass y gana un premio en tu próxima visita.',url};
 try{if(navigator.share){await navigator.share(data);return;}}catch(e){if(e&&e.name==='AbortError')return;}
 try{await navigator.clipboard.writeText(url);const b=$('share-game'),old=b.textContent;b.textContent='¡Link copiado!';setTimeout(()=>b.textContent=old,1800);}catch{prompt('Copia este link:',url);}};
