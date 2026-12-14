import {prototypes} from './toolkit/treePrototypes.js';
import * as THREE from 'three';
import {project} from '../../shared/geo.js';
import {batchScene} from './batchScene.js';
import {buildingSeed} from './detailMaterials.js';
// Original low-poly props, placed only at mapped OSM tree/street-lamp points.
// Both the rendered props and their triangles join the final collision world.
export function streetDetails(features,world){
 const group=new THREE.Group();let placed=0;const tree=prototypes()[0],treeMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
 const trunk=new THREE.MeshStandardMaterial({color:'#6f5541'}),leaves=[new THREE.MeshStandardMaterial({color:'#637e4e'}),new THREE.MeshStandardMaterial({color:'#7f925b'})],metal=new THREE.MeshStandardMaterial({color:'#4d5559'}),lamp=new THREE.MeshStandardMaterial({color:'#e5d7b7'});
 for(const f of features){const [x,z]=project(f.lon,f.lat);if(!world.loaded(x,z))continue;const y=world.support(x,z,600);if(y===null||y>3)continue;
  const seed=buildingSeed(f.id),height=5.8+seed*2.4;
  const add=(geometry,material,px,py,pz,sx=1,sy=1,sz=1)=>{const m=new THREE.Mesh(geometry,material);m.position.set(px,py,pz);m.scale.set(sx,sy,sz);group.add(m);};
  if(f.kind==='tree'){
   const scale=height/6.6;add(tree.clone(),treeMaterial,x,y,z,scale,scale,scale);
  }else{
   add(new THREE.CylinderGeometry(.07,.1,6.5,7),metal,x,y+3.25,z);
   add(new THREE.BoxGeometry(1.25,.1,.12),metal,x+.55,y+6.45,z);
   add(new THREE.BoxGeometry(.7,.17,.3),lamp,x+1.05,y+6.35,z);
  }placed++;
 }
 tree.dispose();const batched=batchScene(group);batched.userData.placed=placed;return batched;
}
