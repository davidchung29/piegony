import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildRoofSurface} from '../../city/roofSurface.js';
import {CityColliders} from '../../city/colliders.js';
import {PigeonPhysics,STEP} from './physics.js';
test('oversized landmark box cannot hold a bird above the visible setback',()=>{
 const group=new THREE.Group();group.position.set(100,3,200);group.rotation.y=.4;
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(4,10,4));mesh.position.y=5;group.add(mesh);
 const roofSurface=buildRoofSurface(group),colliders=new CityColliders();
 colliders.addBox('landmark',{x:100,y:30,z:200,hw:15,hh:30,hd:15,rotY:0,roofSurface});
 assert.equal(colliders.supportAt(100,200,100),13);
 assert.equal(colliders.supportAt(110,200,100),null);
 const p=new PigeonPhysics({x:110,y:80,z:200});
 const world={loaded:()=>true,support:(x,z,ceil,drop)=>colliders.supportAt(x,z,ceil,drop)??(ceil>=0&&ceil-drop<=0?0:null)};
 for(let i=0;i<120*8;i++)p.step(STEP,{},world);
 assert.equal(p.pos.y,0);assert(p.grounded);
 mesh.geometry.dispose();mesh.material.dispose();
});
test('visible roof index obeys probe depth and finds lower roofs beneath overhangs',()=>{
 const g=new THREE.Group();for(const y of [5,20]){const m=new THREE.Mesh(new THREE.BoxGeometry(4,1,4));m.position.y=y-.5;g.add(m);}
 const surface=buildRoofSurface(g);
 assert.equal(surface.heightAt(0,0,30),20);
 assert.equal(surface.heightAt(0,0,10),5);
 assert.equal(surface.heightAt(0,0,10,.4),null);
 assert.equal(surface.heightAt(0,0,5.12,.4),5);
});
