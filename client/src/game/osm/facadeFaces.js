import * as THREE from 'three';
// Each wall triangle receives its own footprint edge coordinates and record flags.
// This anchors whole window bays to wall corners and preserves mapped blind walls.
export function attachFacadeFaces(geometry,record){
 const p=geometry.attributes.position,n=geometry.attributes.normal,a=new Float32Array(p.count*4);
 const edges=[];for(const [ri,ring] of [record.ring,...(record.holes||[])].entries())for(let i=0;i<ring.length;i++){
  const [x,z]=ring[i],[bx,bz]=ring[(i+1)%ring.length],length=Math.hypot(bx-x,bz-z);if(length<.001)continue;
  edges.push({x,z,dx:(bx-x)/length,dz:(bz-z)/length,length,blind:ri===0&&i<32?((record.blind>>>i)&1):0,front:ri===0&&(record.frontIdx===i)?1:0});
 }
 for(let i=0;i<p.count;i+=3){if(Math.abs(n.getY(i))>.5)continue;
  const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
  let edge,best=Infinity;for(const e of edges){const u=Math.max(0,Math.min(e.length,(x-e.x)*e.dx+(z-e.z)*e.dz)),distance=Math.hypot(x-e.x-u*e.dx,z-e.z-u*e.dz);if(distance<best){best=distance;edge=e;}}
  if(!edge)continue;for(let j=i;j<i+3;j++)a.set([(p.getX(j)-edge.x)*edge.dx+(p.getZ(j)-edge.z)*edge.dz,edge.length,edge.blind,edge.front],j*4);
 }
 geometry.setAttribute('facadeFace',new THREE.BufferAttribute(a,4));return geometry;
}
