import * as THREE from './vendor/three.module.js';
import {shore} from './world-math.js';
// 延伸旧模型内岸的截面：从沙滩表面连续下沉至深水，封住退潮时可见的竖直切边。
export function createSubmergedShore(){
 const positions=[],indices=[],segments=440,rings=56;
 for(let j=0;j<=rings;j++)for(let i=0;i<=segments;i++){
  const a=-.035+(Math.PI+.11)*i/segments,offset=2-j/rings*26,r=shore(a)+offset;
  const depth=Math.max(0,-offset-1);
  // 旧岸线在 shore-1；新地表在此与旧岸顶面相接，海侧坡度逐渐增大。
  const y=.056+Math.max(0,offset)*.055-.18*depth-.012*depth*depth;
  positions.push(r*Math.cos(a),y,-r*Math.sin(a));
 }
 for(let j=0;j<rings;j++)for(let i=0;i<segments;i++){
  const k=j*(segments+1)+i;indices.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
 const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(g,m);mesh.name='Continuous submerged shore';mesh.receiveShadow=true;
 return mesh;
}
// 与海水及泡沫共用低潮岸线，避免泡沫停在旧模型的切口。
export function tidalCoastOffset(level){
 if(level>=.056)return (level-.056)/.055;
 const depth=(-.18+Math.sqrt(.18*.18+4*.012*(.056-level)))/(.024);
 return -1-depth;
}
