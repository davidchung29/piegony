import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh';

// One static triangle set, copied directly from the displayed scene. No boxes,
// guessed building heights or second source of roof geometry.
export class MeshWorld {
  constructor(root,bounds,spawn){
    this.bounds=bounds;this.spawn=spawn;const pieces=[];root.updateMatrixWorld(true);
    root.traverse(o=>{
      if(!o.isMesh||!o.visible)return;
      const g=new THREE.BufferGeometry();g.setAttribute('position',o.geometry.attributes.position.clone());
      if(o.geometry.index)g.setIndex(o.geometry.index.clone());
      g.applyMatrix4(o.matrixWorld);const flat=g.index?g.toNonIndexed():g;if(flat!==g)g.dispose();pieces.push(flat);
    });
    if(!pieces.length)throw Error('The city contains no collision geometry.');
    const geometry=mergeGeometries(pieces);pieces.forEach(g=>g.dispose());
    geometry.boundsTree=new MeshBVH(geometry,{maxLeafSize:12});
    this.collider=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    this.collider.raycast=acceleratedRaycast;this.ray=new THREE.Raycaster();this.ray.firstHitOnly=false;
    this.triangles=geometry.attributes.position.count/3;
  }
  loaded(x,z){const b=this.bounds;return x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ;}
  perch(){return {...this.spawn};}
  intersections(origin,direction,distance){this.ray.set(origin,direction);this.ray.near=.00001;this.ray.far=distance;return this.ray.intersectObject(this.collider);}
  support(x,z,ceiling,maxDrop=Infinity){
    const hits=this.intersections(new THREE.Vector3(x,ceiling,z),new THREE.Vector3(0,-1,0),Math.min(maxDrop,ceiling+100));
    const hit=hits.find(h=>h.face.normal.y>.5);return hit?hit.point.y:null;
  }
  sweep(a,b){
    const delta=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z),length=delta.length();if(length<1e-8)return null;
    const direction=delta.divideScalar(length),origin=new THREE.Vector3(a.x,a.y+.28,a.z);
    const hit=this.intersections(origin,direction,length+.18).find(h=>h.face.normal.y<=.5&&h.face.normal.dot(direction)<-1e-6);
    if(!hit)return null;const travel=Math.max(0,hit.distance-.18);
    return {normal:hit.face.normal,position:{x:a.x+direction.x*travel,y:a.y+direction.y*travel,z:a.z+direction.z*travel}};
  }
  camera(target,desired){
    const dir=desired.clone().sub(target),distance=dir.length();if(distance<1e-6)return desired;
    const hit=this.intersections(target,dir.divideScalar(distance),distance+.15)[0];
    return hit?target.clone().addScaledVector(dir,Math.max(.25,hit.distance-.15)):desired;
  }
  dispose(){this.collider.geometry.dispose();this.collider.material.dispose();}
}
