import {createSubmergedShore,tidalCoastOffset} from './shoreline.js';
import {pebblePalette,pebbleColorIndex,pebbleColor} from './coastal-palette.js';
import {applyDrawingGrain} from './drawing-grain.js';
import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {rand,shore,groundHeight} from './world-math.js';
import {FishBone,Ammonite,Belemnites,Crinoids,Starfish,FossilSharkTooth,BlackStone,Ichthyosaur,chooseTidalFossil,disposeTree,addMesh} from './fossils.js';
const $=id=>document.getElementById(id), clamp=THREE.MathUtils.clamp;
// 新版海湾空间更大、密度更低：12个初始标本，最多24个，最小间距约10米。
const CONFIG={initial:12,cap:24,tideSeconds:90,daySeconds:180,digSeconds:3.6};
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true});}catch(e){$('loading').textContent='WebGL unavailable. Enable hardware acceleration and reload.';throw e;}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;$('world').appendChild(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.3,1000);scene.background=new THREE.Color(0xc5c8c7);
const hemisphere=new THREE.HemisphereLight(0xe5e8f0,0x817d74,.9);scene.add(hemisphere);const sun=new THREE.DirectionalLight(0xffefd9,3.3);sun.position.set(-90,48,-12);sun.target.position.set(0,0,-42);scene.add(sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-100,right:100,top:100,bottom:-100,near:1,far:230});sun.shadow.normalBias=.10;sun.shadow.bias=-.0002;
// 海面顶点与波纹都使用累计 deltaTime；海湾外没有灰雾或屏幕暗角。
const waterUniforms={time:{value:0},level:{value:-.1},light:{value:1}};
const waterMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:waterUniforms,vertexShader:`uniform float time;uniform float level;varying vec3 wp;void main(){vec3 p=position;p.z+=.09*sin(p.x*.20+time*.9)+.045*sin(p.y*.34-time*1.2);vec4 w=modelMatrix*vec4(p,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:`uniform float time;uniform float light;uniform float level;varying vec3 wp;
void main(){
 float wave=sin(wp.x*.48+wp.z*.24+time*.7)+sin(wp.z*.7-time*.8)*.3;
 float glint=pow(max(0.,wave*.68),15.);
 float a=atan(-wp.z,wp.x),r=length(wp.xz);
 // 低潮按延伸后的浅滩坡面求岸线；高潮沿原沙滩坡度推进。
 float coastOffset=level>=.056?(level-.056)/.055:-1.-(-.18+sqrt(.18*.18+4.*.012*(.056-level)))/.024;
 float coastline=35.+1.7*sin(a*5.)+.8*sin(a*11.)+coastOffset;
 float coastDistance=max(0.,coastline-r);
 float deep=smoothstep(0.,10.,coastDistance);
 if(a<0.||a>3.14159||r>97.)deep=1.;
 vec3 c=mix(vec3(.39,.62,.59),vec3(.14,.29,.32),deep);
 c+=wave*.014+glint*.09;c*=.55+.45*light;
 // 只在很近的岸边透出底部；水深增加后迅速遮住地形边界。
 float opacity=mix(.32,1.,smoothstep(0.,8.,coastDistance));
 if(a<0.||a>3.14159||r>97.)opacity=1.;
 gl_FragColor=vec4(c,opacity);
}`});
const submergedShore=createSubmergedShore();applyDrawingGrain(submergedShore.material);scene.add(submergedShore);
const water=addMesh(scene,new THREE.PlaneGeometry(700,700,150,150),waterMaterial,0,-.1,-20);water.rotation.x=-Math.PI/2;
const texture=null; // 绘画色块在 Blender 顶点色中完成；覆盖层使用实体几何，不加载图片贴图。
const fill=new THREE.DirectionalLight(0xc3d4ec,.3);fill.position.set(70,35,0);scene.add(fill);
let paused=false,selected=null,dialogAction=null,ready=false;const keys=new Set();let target=new THREE.Vector3(-20,8,-53),azimuth=.22,elevation=Math.PI/4,distance=108;
function cameraUpdate(){camera.position.copy(target).add(new THREE.Vector3(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation)).multiplyScalar(distance));camera.lookAt(target);camera.updateProjectionMatrix();}
cameraUpdate();
function notify(message){$('notice').textContent=message;$('notice').classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('notice').classList.remove('show'),3000);}
export class Beach{
 constructor(){this.fossils=[];this.collection=[];this.elapsed=0;this.cycles=0;this.particles=[];this.ripples=[];this.model=null;this.tide=0;this.foam=[];this.buildFoam();this.addGravel();}
 async load(){const gltf=await new GLTFLoader().loadAsync('./assets/fossil-bay.glb');this.model=gltf.scene;this.model.updateMatrixWorld(true);this.model.traverse(o=>{if(o.isMesh){
 o.castShadow=true;o.receiveShadow=true;if(o.material.name.startsWith('Painted chalk')){o.material.map=null;o.material.bumpMap=null;o.material.color.set(0xffffff);o.material.vertexColors=!!o.geometry.attributes.color;o.material.roughness=1;applyDrawingGrain(o.material);o.material.needsUpdate=true;}}});scene.add(this.model);this.populate(CONFIG.initial,true);ready=true;$('loading').classList.add('done');}
 addGravel(){
  // 数千粒小砾石通过实例化渲染，米黄为主，少量灰色和土黄呼应崖壁的矿物色。
  const palette=pebblePalette,dummy=new THREE.Object3D(),buckets=palette.map(()=>[]);
  // 不规则随机散布：以面积均匀抽样为基础，叠加局部疏密、大小与方向变化。
  // 不使用同心圆或网格排列；大小采用混合分布，细砾石间夹有较大的石块。
  for(let i=0;i<28000;i++){
   const angle=rand(.008,Math.PI-.008),inner=shore(angle);
   const radius=Math.sqrt(rand(inner*inner,65*65));
   const x=radius*Math.cos(angle),z=-radius*Math.sin(angle);
   const quiet=Math.exp(-(((x+12)/17)**2)-((z+49)/10)**2);const density=.86-.59*quiet+.12*Math.sin(x*.22+z*.15)+.08*Math.cos(z*.51-x*.12);
   if(Math.random()>density)continue;
   const size=Math.random()<.15?rand(.27,.40):rand(.105,.245);
   buckets[pebbleColorIndex(x,z)].push({x,z,size});
  }
  buckets.forEach((items,k)=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;
   for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+.08*Math.sin(x*8+y*7+z*9);p.setXYZ(i,x*n,y*n,z*n);}g.computeVertexNormals();
   const inst=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:palette[k],roughness:.96}),items.length);
   items.forEach(({x,z,size},i)=>{dummy.position.set(x,groundHeight(x,z)+size*.27,z);dummy.scale.set(size*rand(1,1.3),size*rand(.55,.8),size);dummy.rotation.set(rand(-.3,.3),rand(0,6.28),rand(-.3,.3));dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);});inst.castShadow=true;inst.receiveShadow=true;scene.add(inst);
  });
  // 少量海带为弯曲的贴地带状网格，沿潮线分布，无风系统。
  const kelp=new THREE.MeshStandardMaterial({color:0x44463b,roughness:1,side:THREE.DoubleSide});for(let i=0;i<45;i++){const a=rand(.1,3),r=shore(a)+rand(0,4),x=r*Math.cos(a),z=-r*Math.sin(a),pts=[];for(let j=0;j<10;j++)pts.push(new THREE.Vector3(x+j*.1,groundHeight(x,z)+.04,z+Math.sin(j*.5)*.3));const c=new THREE.CatmullRomCurve3(pts);addMesh(scene,new THREE.TubeGeometry(c,10,.028,3,false),kelp);}
 }
 buildFoam(){for(let i=0;i<4;i++){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(600*3),3));const indices=[];for(let j=0;j<299;j++){const k=j*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}g.setIndex(indices);const m=new THREE.MeshBasicMaterial({color:0xf0f0e6,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide});const l=new THREE.Mesh(g,m);scene.add(l);this.foam.push(l);}}
 populate(n,initial=false){const classes=[FishBone,Ammonite,Crinoids,Belemnites,Starfish,FossilSharkTooth];for(let i=0;i<n&&this.fossils.length<CONFIG.cap;i++){const C=initial?(i<8?(i%2?FishBone:Ammonite):classes[i%classes.length]):chooseTidalFossil();const spawnRadius=C===Ichthyosaur?6.9:5.5;let p;for(let j=0;j<180;j++){const a=initial?(.11+((i+Math.random()*.5)/n)*.82)*Math.PI:rand(.12,Math.PI-.12),r=initial?rand(shore(a)+5,63):rand(shore(a)+4,63),x=r*Math.cos(a),z=-r*Math.sin(a),candidate=new THREE.Vector3(x,groundHeight(x,z)+.055,z);if(candidate.y>water.position.y+.3+(C===Ichthyosaur?spawnRadius*.055:0)&&this.fossils.every(f=>candidate.distanceTo(f.position)>f.radius+spawnRadius)){p=candidate;break;}}if(!p)continue;const f=new C(p);f.bury(texture);this.fossils.push(f);scene.add(f.group);}}
 remove(f){this.fossils=this.fossils.filter(a=>a!==f);this.collection=this.collection.filter(a=>a!==f);f.dispose();}
 splash(p){if(this.ripples.length>=20)return;const m=addMesh(scene,new THREE.RingGeometry(.4,.43,32),new THREE.MeshBasicMaterial({color:0xd9e6dc,transparent:true,opacity:.5,side:THREE.DoubleSide,depthWrite:false}),p.x,water.position.y+.03,p.z);m.rotation.x=-Math.PI/2;this.ripples.push({mesh:m,life:0});}
 dust(p){if(this.particles.length>=60)return;const m=addMesh(scene,new THREE.IcosahedronGeometry(rand(.065,.13),1),new THREE.MeshStandardMaterial({color:pebbleColor(p.x,p.z),roughness:1}),p.x+rand(-1,1),p.y+.3,p.z+rand(-1,1));this.particles.push({mesh:m,life:0,velocity:new THREE.Vector3(rand(-1,1),rand(.7,1.4),rand(-1,1)),floor:p.y});}
 update(dt){if(!ready)return;this.elapsed+=dt;const cycle=Math.floor(this.elapsed/CONFIG.tideSeconds);if(cycle>this.cycles){this.cycles=cycle;this.populate(3);notify('The tide has left new fossils.');}const phase=this.elapsed/CONFIG.tideSeconds*Math.PI*2;this.tide=(1-Math.cos(phase))/2;water.position.y=-.12+this.tide*1.08;waterUniforms.time.value=this.elapsed;waterUniforms.level.value=water.position.y;
 this.foam.forEach((l,i)=>{const pos=l.geometry.attributes.position;for(let j=0;j<300;j++){const a=j/299*Math.PI,r=shore(a)+tidalCoastOffset(water.position.y)-i*1.05+Math.sin(a*70-this.elapsed*1.5+i)*.15;const swash=.35*Math.sin(this.elapsed*1.35+i),width=.17+.12*Math.sin(a*115+this.elapsed*1.8);pos.setXYZ(j*2,(r+swash-width)*Math.cos(a),water.position.y+.12,-(r+swash-width)*Math.sin(a));pos.setXYZ(j*2+1,(r+swash+width)*Math.cos(a),water.position.y+.12,-(r+swash+width)*Math.sin(a));}pos.needsUpdate=true;l.material.opacity=(i? .24:.76)*(.7+.3*Math.sin(this.elapsed*1.5+i));});
 for(const f of [...this.fossils]){f.group.visible=f.collected||f.state==='excavating'||f.state==='complete'||water.position.y<f.position.y-.18;if(f.state==='excavating'&&Math.random()<dt*18)this.dust(f.position);if(water.position.y>f.position.y&&Math.random()<dt*.14)this.splash(f.position);if(f.update(dt)){if(f.isDecoy){if(selected===f)select(null);this.remove(f);notify('Just a dark stone.');}else{f.collected=true;f.group.removeFromParent();this.fossils=this.fossils.filter(a=>a!==f);this.collection.push(f);renderCollection();select(f);notify('Added to collection.');}}}for(const f of this.collection)f.age=Math.min(250,f.age+dt*.00001);
 for(let i=this.particles.length-1;i>=0;i--){const p=this.particles[i];p.life+=dt;p.velocity.y-=dt*3;p.mesh.position.addScaledVector(p.velocity,dt);if(p.life>1||p.mesh.position.y<p.floor){disposeTree(p.mesh);this.particles.splice(i,1);}}
 for(let i=this.ripples.length-1;i>=0;i--){const p=this.ripples[i];p.life+=dt;p.mesh.scale.setScalar(1+p.life*2);p.mesh.material.opacity=Math.max(0,.5-p.life*.25);if(p.life>2){disposeTree(p.mesh);this.ripples.splice(i,1);}}
 const day=(Math.cos(this.elapsed/CONFIG.daySeconds*Math.PI*2)+1)/2;hemisphere.intensity=.45+day*.55;sun.intensity=.6+day*2.7;waterUniforms.light.value=day;scene.background.setRGB(.43+day*.36,.45+day*.32,.48+day*.24);$('conditions').textContent=`${day>.6?'Day':day<.25?'Night':'Twilight'} · ${this.tide<.08?'Low tide':this.tide>.92?'High tide':Math.sin(phase)>0?'Rising tide':'Falling tide'}`;
 }
}
export class ShovelTool{constructor(){this.active=true;}toggle(){this.active=!this.active;$('shovel').classList.toggle('active',this.active);}dig(f){if(paused){notify('Resume to excavate.');return;}if(!f||f.collected||f.state!=='buried')return;f.state='excavating';select(f);notify('Excavating…');}}
const beach=new Beach(),shovel=new ShovelTool();beach.load().catch(e=>{console.error(e);$('loading').textContent='Could not load the bay. Start the local server and reload.';});
const previewRenderer=new THREE.WebGLRenderer({alpha:true,antialias:true});previewRenderer.setPixelRatio(Math.min(devicePixelRatio,1.5));previewRenderer.setSize(180,130);previewRenderer.outputColorSpace=THREE.SRGBColorSpace;const previewScene=new THREE.Scene(),previewCamera=new THREE.PerspectiveCamera(38,180/130,.1,50);previewCamera.position.set(0,8,6);previewCamera.lookAt(0,0,0);previewScene.add(new THREE.HemisphereLight(0xffffff,0x8f9b99,3));const pl=new THREE.DirectionalLight(0xffffff,3);pl.position.set(2,5,3);previewScene.add(pl);let previewModel=null;
function select(f){selected=f;$('inspector').hidden=!f;if(previewModel){previewScene.remove(previewModel);previewModel=null;}if(!f)return;
 // 未挖出的标本保留覆盖层预览，避免在查看面板时提前暴露完整轮廓。
 previewModel=(f.collected||f.state==='complete'?f.model:f.group).clone(true);previewModel.position.set(0,0,0);previewModel.rotation.y=.2;previewScene.add(previewModel);const viewDistance=f.species==='Ichthyosaur'?1.65:1;previewCamera.position.set(0,8*viewDistance,6*viewDistance);previewCamera.lookAt(0,0,0);$('preview').replaceChildren(previewRenderer.domElement);updateDetails();document.querySelectorAll('.card').forEach(c=>c.classList.toggle('selected',c.dataset.id===f.id));}
function updateDetails(){if(!selected)return;const f=selected;$('species').textContent=f.collected||f.state==='complete'?f.species:'Fossil';$('summary').textContent=`${f.age.toFixed(1)} Ma · ${f.collected?'Collected':f.state==='buried'?'Partly buried':f.state==='excavating'?'Excavating':'Uncovered'}`;$('progress').hidden=f.state!=='excavating';$('progress').value=f.progress;$('dig').hidden=f.collected||f.state!=='buried';$('parameters').innerHTML=`<div class="param"><span>ID</span><b>${f.id.slice(0,8)}</b></div><div class="param"><span>Position</span><b>${f.position.x.toFixed(1)}, ${f.position.z.toFixed(1)}</b></div>`+Object.entries(f.params).map(([k,v])=>`<div class="param"><span>${k.replace(/([A-Z])/g,' $1')}</span><b>${typeof v==='number'?v.toFixed(2):v}</b></div>`).join('');}
function renderCollection(){$('count').textContent=beach.collection.length;$('cards').replaceChildren();for(const f of beach.collection){const b=document.createElement('button');b.className='card';b.dataset.id=f.id;b.title='Click to inspect · Double-click to delete';b.innerHTML=`<b>${f.species}</b><small>${f.age.toFixed(1)} Ma</small>`;b.onclick=()=>select(f);b.ondblclick=()=>confirmAction('Delete this fossil from your collection?','Delete',()=>{if(selected===f)select(null);beach.remove(f);renderCollection();});$('cards').appendChild(b);}}
function confirmAction(text,label,action){$('dialog-text').textContent=text;$('confirm').textContent=label;dialogAction=action;$('dialog').showModal();}
$('confirm').onclick=()=>{dialogAction?.();dialogAction=null;$('dialog').close();};$('cancel').onclick=()=>$('dialog').close();$('shovel').onclick=()=>shovel.toggle();$('dig').onclick=()=>shovel.dig(selected);$('close-inspector').onclick=()=>select(null);$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'▷':'Ⅱ';$('pause').setAttribute('aria-label',paused?'Resume':'Pause');$('pause').title=paused?'Resume':'Pause';};$('home').onclick=()=>{target.set(-20,8,-53);azimuth=.22;elevation=Math.PI/4;distance=108;cameraUpdate();};$('clear').onclick=()=>confirmAction('Clear all fossils on the shore? Your collection will stay.','Clear',()=>{if(selected&&!selected.collected)select(null);for(const f of [...beach.fossils])beach.remove(f);});$('collection-toggle').onclick=()=>{const hidden=!$('cards').hidden;$('cards').hidden=hidden;$('fold').textContent=hidden?'+':'−';$('collection-toggle').setAttribute('aria-expanded',String(!hidden));};
const canvas=renderer.domElement,ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let down=null;
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;down={x:e.clientX,y:e.clientY,moved:0};canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(!down)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;down.moved+=Math.abs(dx)+Math.abs(dy);if(down.moved>4){azimuth-=dx*.004;elevation=clamp(elevation+dy*.003,.23,1.32);cameraUpdate();}down.x=e.clientX;down.y=e.clientY;});canvas.addEventListener('pointerup',e=>{if(!down)return;const clicked=down.moved<6;down=null;if(!clicked||!ready)return;const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects(beach.fossils.filter(f=>f.group.visible).map(f=>f.group),true);if(hits.length){const h=hits[0],f=beach.fossils.find(f=>f.id===h.object.userData.fossilId);if(!f)return;
 // 优先检测岩体遮挡；不能透过悬崖选中后面的化石。
 const occlusion=ray.intersectObject(beach.model,true)[0];if(occlusion&&occlusion.distance<h.distance-.05)return;select(f);if(shovel.active)shovel.dig(f);}else select(null);});canvas.addEventListener('pointercancel',()=>down=null);canvas.addEventListener('wheel',e=>{e.preventDefault();distance=clamp(distance*Math.exp(e.deltaY*.001),24,155);cameraUpdate();},{passive:false});addEventListener('keydown',e=>{if($('dialog').open)return;const k=e.key.toLowerCase();if(['w','a','s','d'].includes(k)){keys.add(k);e.preventDefault();}if(k==='e'&&!e.repeat)shovel.toggle();});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>{keys.clear();down=null;});
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();const w=$('preview').clientWidth||180,h=$('preview').clientHeight||130;previewRenderer.setSize(w,h);previewCamera.aspect=w/h;previewCamera.updateProjectionMatrix();});
let last=performance.now(),uiElapsed=0;
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.08,(now-last)/1000);last=now;if(!$('dialog').open){const speed=distance*.28*dt,forward=new THREE.Vector3(-Math.sin(azimuth),0,-Math.cos(azimuth)),right=new THREE.Vector3(Math.cos(azimuth),0,-Math.sin(azimuth));let moved=false;for(const [k,v,n]of[['w',forward,1],['s',forward,-1],['a',right,-1],['d',right,1]])if(keys.has(k)){target.addScaledVector(v,n*speed);moved=true;}target.x=clamp(target.x,-76,76);target.z=clamp(target.z,-80,15);if(moved)cameraUpdate();}const simDt=paused?0:dt;beach.update(simDt);uiElapsed+=dt;if(uiElapsed>.15){updateDetails();uiElapsed=0;}if(previewModel){previewModel.rotation.y+=simDt*.18;previewRenderer.render(previewScene,previewCamera);}renderer.render(scene,camera);}
requestAnimationFrame(frame);
// 专用于项目自身的验证页面；正常界面不展示开发文字。
window.fossilBeach={beach,shovel,select,camera,renderer,get ready(){return ready;},get selected(){return selected;},get paused(){return paused;},advance(seconds){for(let t=0;t<seconds;t+=.05)beach.update(Math.min(.05,seconds-t));}};
