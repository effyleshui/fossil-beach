import {pebbleColor} from './coastal-palette.js';
import * as THREE from './vendor/three.module.js';
import {rand} from './world-math.js';
export const boneMaterial=new THREE.MeshStandardMaterial({color:0x9b6033,roughness:.86,metalness:.04});
const chalk=new THREE.MeshStandardMaterial({color:0xc7a57b,roughness:1});
const shared=new Set([boneMaterial,chalk]);
export function addMesh(parent,g,m,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;}
function link(parent,a,b,r=.1,material=boneMaterial){const v=new THREE.Vector3(...a),w=new THREE.Vector3(...b),d=w.clone().sub(v);const o=addMesh(parent,new THREE.CylinderGeometry(r*.8,r,d.length(),8),material);o.position.copy(v.add(w).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o;}
export function disposeTree(root){const gs=new Set(),ms=new Set();root.traverse(o=>{if(o.geometry)gs.add(o.geometry);for(const m of(o.material?Array.isArray(o.material)?o.material:[o.material]:[]))if(!shared.has(m))ms.add(m);});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());root.removeFromParent();}
// 一个化石实例包含真实三维骨骼及独立沉积层。挖掘只移除沉积物，不把骨骼向上漂移。
export class Fossil {
 constructor(species,position,params={}){this.id=crypto.randomUUID();this.species=species;this.age=rand(35,250);this.state='buried';this.position=position.clone();this.params={scale:rand(1.35,1.8),rotation:rand(0,Math.PI*2),fragmentation:rand(.02,.18),...params};this.digSeconds=3.6;this.progress=0;this.hold=0;this.collected=false;this.isDecoy=false;this.group=new THREE.Group();this.group.position.copy(position);this.model=new THREE.Group();this.model.scale.setScalar(this.params.scale);this.model.rotation.y=this.params.rotation;this.group.add(this.model);this.radius=3.5;this.cover=null;}
 finish(){this.group.traverse(o=>{if(o.isMesh){
 const g=o.geometry,a=g?.attributes.position,n=g?.attributes.normal;
 if(a&&n&&!g.attributes.color){for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);const e=.007*Math.sin(x*61+y*79+z*37)*Math.sin(x*17-y*43+z*83);a.setXYZ(i,x+n.getX(i)*e,y+n.getY(i)*e,z+n.getZ(i)*e);}a.needsUpdate=true;g.computeVertexNormals();}
 o.userData.fossilId=this.id;o.castShadow=true;o.receiveShadow=true;}});}
 weather(){const parts=[];this.model.traverse(o=>{if(o.isMesh)parts.push(o);});for(const o of parts){if(Math.random()<.25){const m=addMesh(this.model,new THREE.SphereGeometry(.045,6,4),chalk);m.position.copy(o.position);m.position.y+=.08;m.scale.set(1.8,.35,.8);}}}
 bury(texture){
  // 真实小石子堆代替光滑土包。每颗独立随机大小、方向和移开顺序。
  // 根据化石半径按面积确定数量；两层错落覆盖，保留少量可辨认的骨骼端部。
  const R=this.radius*.85,count=Math.min(1200,Math.ceil(R*R*85));
  this.cover=new THREE.Group();this.cover.userData.fossilId=this.id;this.group.add(this.cover);
  const geometry=new THREE.IcosahedronGeometry(1,1),p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),rough=1+.08*Math.sin(x*9+y*5+z*11);p.setXYZ(i,x*rough,y*rough,z*rough);}geometry.computeVertexNormals();
  this.debris=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.97}),count);
  this.debris.userData.fossilId=this.id;this.debris.castShadow=true;this.debris.receiveShadow=true;this.debris.frustumCulled=false;this.group.add(this.debris);
  this.debrisData=[];
  for(let i=0;i<count;i++){
   const angle=rand(0,Math.PI*2),r=Math.sqrt(Math.random())*R*(1+.08*Math.sin(angle*3)),size=rand(.12,.26);
   const mound=.57*Math.pow(Math.max(0,1-r/R),.62);
   this.debrisData.push({a:angle,r,y:.06+mound+rand(-.08,.10),size,stretch:rand(.9,1.35),tilt:rand(-.55,.55),delay:rand(0,.48),out:rand(.55,1.25)*R});
   this.debris.setColorAt(i,new THREE.Color(pebbleColor(this.position.x+Math.cos(angle)*r,this.position.z+Math.sin(angle)*r)));
  }
  this.debris.instanceColor.needsUpdate=true;this.updateCover();
 }
 updateCover(){
  if(!this.cover||!this.debris)return;
  this.cover.scale.y=Math.max(.005,1-this.progress);
  const d=new THREE.Object3D();
  this.debrisData.forEach((p,i)=>{
   // 分批拨动，沿径向向外滚落；末段缩入地表，完整化石不会被残屑遮住。
   const t=THREE.MathUtils.clamp((this.progress-p.delay)/(1-p.delay),0,1),ease=t*t*(3-2*t),r=p.r+ease*p.out;
   const scale=p.size*(1-THREE.MathUtils.smoothstep(t,.65,1));
   d.position.set(Math.cos(p.a)*r,p.y*(1-ease)+p.size*.35*ease+Math.sin(t*Math.PI)*.16,Math.sin(p.a)*r);
   d.scale.set(scale*p.stretch,scale*.66,scale);d.rotation.set(p.tilt+t*1.5,p.a+t,p.tilt-t);d.updateMatrix();this.debris.setMatrixAt(i,d.matrix);
  });this.debris.instanceMatrix.needsUpdate=true;
 }
 update(dt){this.age=Math.min(250,this.age+dt*.00001);if(this.state==='excavating'){this.progress=Math.min(1,this.progress+dt/this.digSeconds);this.updateCover();if(this.progress===1){this.state='complete';this.hold=1.8;if(this.cover){disposeTree(this.cover);this.cover=null;}if(this.debris){disposeTree(this.debris);this.debris=null;}}}else if(this.state==='complete'&&!this.collected){this.hold-=dt;return this.hold<=0;}return false;}
 dispose(){disposeTree(this.group);}
}
export class FishBone extends Fossil {
 constructor(p){super('Fish bone',p,{bodyLength:rand(3.2,4.1),ribCount:Math.floor(rand(9,14)),skullSize:rand(.38,.58),curvature:rand(-.25,.3),fragmentation:rand(.02,.7)});const q=this.params,L=q.bodyLength;this.radius=(L*.65+.3)*q.scale;const mode=q.fragmentation>.58?(Math.random()<.5?'Skull':'Spine'):'Skeleton';q.preservation=mode;
 // 肋骨为拱起的立体弧线，脊椎有独立椎体，尾鳍与头骨具有实际厚度。
 if(mode!=='Skull')for(let i=0;i<q.ribCount;i++){const t=i/(q.ribCount-1),x=(t-.5)*L,z=Math.sin(t*Math.PI)*q.curvature,y=.17+Math.sin(t*Math.PI)*.08;const v=addMesh(this.model,new THREE.CylinderGeometry(.14,.17,.15,8),boneMaterial,x,y,z);v.rotation.z=Math.PI/2;if(i<q.ribCount-1)link(this.model,[x,y,z],[x+L/q.ribCount,y,z],.075);if(mode==='Skeleton'&&Math.random()>q.fragmentation*.35)for(const side of[-1,1]){const w=Math.sin(t*Math.PI)*.75+.08;const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x,y,z),new THREE.Vector3(x-.1,.33,z+side*w*.55),new THREE.Vector3(x-.23,.10,z+side*w)]);addMesh(this.model,new THREE.TubeGeometry(curve,8,.052,5,false),boneMaterial);}}
 if(mode!=='Spine'){const skull=addMesh(this.model,new THREE.IcosahedronGeometry(q.skullSize,1),boneMaterial,L/2+.3,.27,0);skull.scale.set(1.35,.62,1);const eye=addMesh(this.model,new THREE.TorusGeometry(q.skullSize*.32,.048,6,14),boneMaterial,L/2+.38,.54,.12);eye.rotation.x=-Math.PI/2;link(this.model,[L/2,.06,-.31],[L/2+.9,.08,0],.10);link(this.model,[L/2+.9,.08,0],[L/2,.06,.31],.10);}
 if(mode!=='Spine'){
 // 上下颌分开成型；短齿与颊骨支撑提供真实骨骼层次。
 for(let i=0;i<11;i++){const t=i/10,x=L/2+.05+t*.69;for(const side of[-1,1]){const z=side*(.27*(1-t));link(this.model,[x,.09,z],[x+.025,.16+Math.sin(t*3)*.035,z*.92],.015);}}
 for(const side of[-1,1]){link(this.model,[L/2-.08,.1,side*.22],[L/2+.24,.37,side*.35],.04);link(this.model,[L/2+.24,.37,side*.35],[L/2+.64,.13,side*.13],.035);}
 }
 if(mode==='Skeleton')for(const s of[-1,1]){link(this.model,[-L/2,.13,0],[-L/2-.65,.17,s*.52],.07);link(this.model,[-L/2-.65,.17,s*.52],[-L/2-.51,.13,0],.06);}this.weather();this.finish();}
}
export class Ammonite extends Fossil {
 constructor(p){super('Ammonite',p,{shellRadius:rand(1.5,1.9),spiralTurns:rand(2.25,2.65),spiralGrowth:rand(.19,.22),shellThickness:rand(.29,.35),ribCount:Math.floor(rand(29,36)),fragmentation:rand(.02,.14)});const q=this.params;this.radius=(q.shellRadius+.25)*q.scale;
 // 壳体不是等粗管线：螺旋腔室宽度与局部半径成比例增长，相邻圈彼此贴合。
 // 横截面是扁椭圆，顶部带真实隆起的壳肋，外圈末端保留破损壳口。
 const N=540,M=28,end=q.spiralTurns*Math.PI*2,wRatio=.58;
 const pos=[],normals=[],colors=[],indices=[];
 for(let i=0;i<=N;i++){
  const t=i/N*end,r=q.shellRadius/(1+wRatio)*Math.exp(q.spiralGrowth*(t-end));
  const ridge=Math.pow(Math.max(0,Math.cos(t*q.ribCount)),7);
  const w=r*wRatio*(1+ridge*.15),h=r*q.shellThickness*(1+ridge*.22);
  for(let j=0;j<=M;j++){
   const phi=j/M*Math.PI*2,erode=1+q.fragmentation*.14*Math.sin(t*19+phi*11);
   const radial=r+Math.cos(phi)*w*erode;
   const y=.08+h*.86+Math.sin(phi)*h*erode;
   const grit=.006*Math.sin(t*137+phi*19)*Math.sin(t*53-phi*37);
   pos.push(Math.cos(t)*(radial+grit),y+grit,Math.sin(t)*(radial+grit));
   // 风化集中在肋纹隆起和破碎边缘，颜色为深炭黑与灰白，不用白色装饰圈。
   const chip=Math.pow(Math.max(0,Math.sin(t*53+phi*29)*Math.cos(t*17-phi*7)),16);
   const c=.18+ridge*.14+chip*.16;
   colors.push(c,c*.43,c*.16);
  }
 }
 for(let i=0;i<N;i++)for(let j=0;j<M;j++){const k=i*(M+1)+j;indices.push(k,k+1,k+M+1,k+1,k+M+2,k+M+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
 const shellMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:0,side:THREE.DoubleSide});
 addMesh(this.model,g,shellMaterial);
 // 壳口的断面是一圈有厚度的矿化边缘，内部暗腔提供清晰体积。
 const r=q.shellRadius/(1+wRatio),c=new THREE.Vector3(Math.cos(end)*r,.08+r*q.shellThickness*.86,Math.sin(end)*r);
 const mouth=new THREE.Shape();mouth.absellipse(0,0,r*wRatio,r*q.shellThickness,0,Math.PI*2,false,0);
 const inner=new THREE.Path();inner.absellipse(0,0,r*wRatio*.82,r*q.shellThickness*.76,0,Math.PI*2,true,0);mouth.holes.push(inner);
 const lip=addMesh(this.model,new THREE.ShapeGeometry(mouth,32),boneMaterial);lip.position.copy(c);lip.rotation.y=-end;lip.rotation.x=0;
 const cavity=addMesh(this.model,new THREE.CircleGeometry(1,40),new THREE.MeshStandardMaterial({color:0x332217,roughness:1,side:THREE.DoubleSide}));cavity.position.copy(c);cavity.scale.set(r*wRatio*.82,r*q.shellThickness*.76,1);cavity.rotation.y=-end;
 this.finish();
 }
}
export class Belemnites extends Fossil{constructor(p){super('Belemnite',p,{length:rand(2.4,3.3),taper:rand(.22,.34)});const m=addMesh(this.model,new THREE.ConeGeometry(this.params.taper,this.params.length,12),boneMaterial,0,.28,0);m.rotation.z=Math.PI/2;link(this.model,[-1,.33,0],[1,.33,0],.025,chalk);this.finish();}}
export class Crinoids extends Fossil{constructor(p){super('Crinoid',p,{stemLength:rand(2,3),branches:5});for(let i=0;i<16;i++){const m=addMesh(this.model,new THREE.TorusGeometry(.15,.065,6,10),boneMaterial,-1.3+i*.15,.2,0);m.rotation.y=Math.PI/2;}for(let i=0;i<5;i++){link(this.model,[1,.2,0],[1.65,.34,(i-2)*.33],.09);link(this.model,[1.65,.34,(i-2)*.33],[2.1,.16,(i-2)*.5],.04);}this.weather();this.finish();}}
export class Starfish extends Fossil{constructor(p){super('Starfish',p,{armLength:rand(1,1.5),armCount:5});addMesh(this.model,new THREE.SphereGeometry(.32,10,6),boneMaterial,0,.2,0);for(let i=0;i<5;i++)for(let j=0;j<8;j++){const a=i*Math.PI*2/5,r=j/8*this.params.armLength;addMesh(this.model,new THREE.IcosahedronGeometry(.22*(1-j/10),1),boneMaterial,Math.cos(a)*r,.18+Math.sin(j)*.05,Math.sin(a)*r);}this.weather();this.finish();}}
export class FossilSharkTooth extends Fossil{
 constructor(p){super('Shark tooth',p,{crownHeight:rand(1.3,1.8),rootWidth:rand(1,1.4),serrationCount:16});const q=this.params,s=new THREE.Shape();
 // 鲨鱼齿具有双根、锯齿切缘、厚实牙冠；每颗高度和根宽随机。
 s.moveTo(-q.rootWidth/2,0);
 for(let i=1;i<=q.serrationCount;i++){const t=i/q.serrationCount;s.lineTo(-q.rootWidth/2*(1-t)+(i%2?.027:0),t*q.crownHeight);}
 for(let i=q.serrationCount-1;i>=0;i--){const t=i/q.serrationCount;s.lineTo(q.rootWidth/2*(1-t)-(i%2?.027:0),t*q.crownHeight);}s.closePath();
 const m=addMesh(this.model,new THREE.ExtrudeGeometry(s,{depth:.2,bevelEnabled:true,bevelThickness:.09,bevelSize:.025,bevelSegments:2,steps:1}),boneMaterial,0,.25,0);m.rotation.x=-Math.PI/2;
 for(const side of[-1,1]){const root=addMesh(this.model,new THREE.IcosahedronGeometry(.3,1),boneMaterial,side*q.rootWidth*.34,.2,.12);root.scale.set(1.3,.55,.8);}
 for(let i=-2;i<=2;i++)link(this.model,[i*.08,.34,.03],[i*.023,.34,-q.crownHeight*.8],.012);
 this.weather();this.finish();
 }
}
export class BlackStone extends Fossil{constructor(p){super('Dark stone',p,{roundness:rand(.5,.9)});this.isDecoy=true;const m=addMesh(this.model,new THREE.DodecahedronGeometry(.85,1),new THREE.MeshStandardMaterial({color:0x282a29,roughness:1}),0,.25,0);m.scale.set(1,.45,.7);this.finish();}}

// 鱼龙：参考压印骨架的长吻、弯曲躯干、桨状鳍肢和卷曲尾部，使用实体骨片简化表现。
export class Ichthyosaur extends Fossil {
 constructor(p){
  super('Ichthyosaur',p,{scale:rand(1.30,1.48),vertebraCount:Math.floor(rand(60,69)),ribPairs:Math.floor(rand(16,20)),snoutLength:rand(1.35,1.65),tailCurl:rand(.85,1.12),flipperLength:rand(1.35,1.65),fragmentation:rand(.03,.12),excavationSeconds:9});
  this.age=rand(100,230);this.digSeconds=9;this.radius=6.9;
  const q=this.params,curve=new THREE.CatmullRomCurve3([
   new THREE.Vector3(-1.75,.26,0),new THREE.Vector3(-.85,.32,-.26),new THREE.Vector3(.25,.29,-.05),new THREE.Vector3(1.05,.24,.58),new THREE.Vector3(1.5,.19,1.35*q.tailCurl),new THREE.Vector3(2.25,.16,1.7*q.tailCurl),new THREE.Vector3(3.05,.13,1.25*q.tailCurl),new THREE.Vector3(3.4,.11,.35),new THREE.Vector3(3.3,.09,-1.15)]);
  for(let i=0;i<q.vertebraCount;i++){
   const t=i/(q.vertebraCount-1),c=curve.getPoint(t),tangent=curve.getTangent(t),size=.135*(1-.78*t);
   const v=addMesh(this.model,new THREE.CylinderGeometry(size,size*.91,.12,8),boneMaterial);v.position.copy(c);v.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),tangent);
   // 棘突沿脊柱排列，尾部逐渐缩短，维持从躯干到尾尖的连续节律。
   if(i<q.vertebraCount-1)link(this.model,[c.x,c.y,c.z],[c.x,c.y+.12*(1-t),c.z-.10*(1-t)],size*.32);
  }
  for(let i=0;i<q.ribPairs;i++){
   const t=.035+i/(q.ribPairs-1)*.33,c=curve.getPoint(t),v=curve.getTangent(t),side=new THREE.Vector3(-v.z,0,v.x).normalize(),width=.22+.72*Math.sin((i+1)/(q.ribPairs+1)*Math.PI);
   for(const sign of [-1,1]){
    if(Math.random()<q.fragmentation*.22)continue;
    const rib=new THREE.CatmullRomCurve3([c,c.clone().addScaledVector(side,sign*width*.5).add(new THREE.Vector3(.04,.10,0)),c.clone().addScaledVector(side,sign*width).addScaledVector(v,-.27).setY(.13)]);
    addMesh(this.model,new THREE.TubeGeometry(rib,9,.043,5,false),boneMaterial);
   }
  }
  // 头骨采用开放式颌骨与颞弓，而非实心锥体；眼眶保留可见空洞。
  const skull=[[-1.78,.22,-.12],[-2.12,.25,-.40],[-2.55,.20,-.24],[-2.65-q.snoutLength,.14,0],[-2.55,.18,.24],[-2.12,.24,.40],[-1.78,.22,.12]];
  for(let i=0;i<skull.length-1;i++)link(this.model,skull[i],skull[i+1],i===2||i===3?.045:.075);
  link(this.model,[-2.55,.19,-.24],[-2.55,.19,.24],.052);
  link(this.model,[-1.78,.22,0],[-2.52,.20,0],.075);
  for(const side of [-1,1]){
   const eye=addMesh(this.model,new THREE.TorusGeometry(.19,.045,6,18),boneMaterial,-2.19,.30,side*.20);eye.rotation.x=-Math.PI/2;
   link(this.model,[-2.6-q.snoutLength,.10,.025*side],[-2.0,.10,.31*side],.035);
   for(let j=0;j<14;j++){const t=j/14,x=-2.63-q.snoutLength*t,z=side*.15*(1-t);link(this.model,[x,.15,z],[x+.018,.215,z*.90],.012);}
  }
  // 前鳍大、后鳍小：每片鳍由5列离散趾骨组成，向末端渐细。
  const paddle=(x,z,sign,length)=>{
   link(this.model,[x,.20,z],[x+.10,.15,z+sign*.32],.105);
   for(let digit=0;digit<5;digit++)for(let j=0;j<8;j++){
    const t=j/7,spread=(digit-2)*(.105-.045*t),px=x+spread-.27*t,pz=z+sign*(.28+t*length*(1-.08*Math.abs(digit-2))),size=.095*(1-.56*t);
    const bone=addMesh(this.model,new THREE.IcosahedronGeometry(size,1),boneMaterial,px,.13,pz);bone.scale.set(.88,.60,1.1);
   }
  };
  for(const side of [-1,1]){paddle(-1.35,side*.22,side,q.flipperLength);paddle(1.18,.70+side*.14,side,q.flipperLength*.50);}
  this.weather();this.finish();
 }
}
// 每个退潮新生成名额独立抽取，0.5%；总量已满时不生成，也不会额外赠送稀有标本。
export const ICHTHYOSAUR_CHANCE=.005;
export function chooseTidalFossil(random=Math.random){
 const roll=random();if(roll<ICHTHYOSAUR_CHANCE)return Ichthyosaur;
 if(roll<ICHTHYOSAUR_CHANCE+.07)return BlackStone;
 return random()<.5?FishBone:Ammonite;
}
