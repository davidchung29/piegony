import * as THREE from 'three';
import { COLLIDERS } from '../../city/colliders.js';
export function pigeonWorld(streamer) {
  return {
    perch(key) {
      for (const tile of streamer.tiles?.values() || []) {
        if (tile.state !== 'ready') continue;
        for (const group of tile.data.group.children) {
          const p = group.userData.pigeonPerch;
          if (group.userData.landmarkKey === key && p) {
            const v = group.localToWorld(new THREE.Vector3(p.x,p.y,p.z));
            return {x:v.x,y:v.y,z:v.z};
          }
        }
      }
      return null;
    },
    loaded(x,z) { return Number.isFinite(streamer.terrainAt(x,z)); },
    support(x,z,ceiling,maxDrop=Infinity) {
      const t=streamer.terrainAt(x,z), s=streamer.surfaceAt?.(x,z);
      let best=null;
      for (const h of [t,s]) if (Number.isFinite(h) && h<=ceiling && h>=ceiling-maxDrop && (best===null || h>best)) best=h;
      const roof=COLLIDERS.supportAt(x,z,ceiling,maxDrop);
      if(roof!==null&&(best===null||roof>best))best=roof;
      return best;
    },
    sweep(a,b) {
      const delta=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z), length=delta.length(); if(length<1e-8)return null;
      const direction=delta.divideScalar(length), origin=new THREE.Vector3(a.x,a.y+.28,a.z);
      const hit=COLLIDERS.raycast(origin,direction,length+.2,.001);
      // Downward roof contact is handled by the feet support probe.
      if(!hit || hit.normal.y>.5)return null;
      const travel=Math.max(0,hit.dist-.2);
      return {normal:hit.normal,position:{x:a.x+direction.x*travel,y:a.y+direction.y*travel,z:a.z+direction.z*travel}};
    },
    camera(target,desired) {
      const direction=desired.clone().sub(target), distance=direction.length();
      const hit=COLLIDERS.raycast(target,direction.normalize(),distance+.2);
      return hit ? target.clone().addScaledVector(direction,Math.max(.25,hit.dist-.2)) : desired;
    }
  };
}
