import * as THREE from 'three';
import {attachFacadeFaces} from './facadeFaces.js';
import {batchScene} from './batchScene.js';
// Valdrada supplies footprints, courtyard holes, measured levels and style records.
// Toolkit-style spatial batches keep materials shared and culling local.
export function buildNycBuildings(data){
 const cells=new Map(),material=new THREE.MeshStandardMaterial({color:'white',roughness:1});
 for(const b of data.buildings){
  if(!(b.height>0)||b.ring.length<3)continue;
  const shape=new THREE.Shape(b.ring.map(([x,z])=>new THREE.Vector2(x,-z)));
  shape.holes=(b.holes||[]).map(r=>new THREE.Path(r.map(([x,z])=>new THREE.Vector2(x,-z))));
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:b.height,bevelEnabled:false,steps:1,curveSegments:1});geometry.rotateX(-Math.PI/2);attachFacadeFaces(geometry,b);
  const mesh=new THREE.Mesh(geometry,material);mesh.name=`Building NYC ${b.id}`;mesh.userData.nyc=b;
  const x=b.ring.reduce((s,p)=>s+p[0],0)/b.ring.length,z=b.ring.reduce((s,p)=>s+p[1],0)/b.ring.length;
  const key=`${Math.floor(x/250)}:${Math.floor(z/250)}`;if(!cells.has(key))cells.set(key,new THREE.Group());cells.get(key).add(mesh);
 }
 const root=new THREE.Group();root.name='Valdrada Midtown';for(const cell of cells.values())root.add(batchScene(cell));
 root.userData.stats={records:data.buildings.length,measuredRecords:data.buildings.filter(b=>b.measured).length,chunks:cells.size};return root;
}
