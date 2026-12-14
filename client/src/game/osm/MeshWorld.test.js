import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MeshWorld} from './MeshWorld.js';
import {batchScene} from './batchScene.js';
import {PigeonPhysics,STEP} from '../pigeon/physics.js';
function fixture(){const root=new THREE.Group();for(const [w,h,d,x,y,z] of [[100,.2,100,0,-.1,0],[12,10,8,0,5,0],[4,15,4,0,17.5,0]]){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial());m.position.set(x,y,z);if(h>1)m.rotation.y=.3;root.add(m);}return root;}
const bounds={minX:-48,maxX:48,minZ:-48,maxZ:48};
test('OSM triangle world agrees with independent visible mesh rays across setbacks',()=>{
 const root=fixture(),world=new MeshWorld(root,bounds,{x:0,y:25,z:0});const ray=new THREE.Raycaster();
 for(let x=-12;x<=12;x+=2)for(let z=-12;z<=12;z+=2){ray.set(new THREE.Vector3(x,40,z),new THREE.Vector3(0,-1,0));const expected=ray.intersectObject(root,true)[0]?.point.y;assert(Math.abs(world.support(x,z,40)-expected)<1e-5);}
 assert.equal(world.support(0,0,20,.4),null);assert(Math.abs(world.support(0,0,25.12,.4)-25)<1e-5);world.dispose();
});
test('bird falls past empty setback space to the visible ground',()=>{
 const world=new MeshWorld(fixture(),bounds,{x:0,y:25,z:0}),p=new PigeonPhysics({x:15,y:60,z:0});
 for(let i=0;i<120*6;i++)p.step(STEP,{},world);assert(Math.abs(p.pos.y)<1e-5);assert(p.grounded);assert(!world.loaded(50,0));world.dispose();
});
test('static batching preserves triangle collision heights',()=>{const root=fixture(),a=new MeshWorld(root,bounds,{}),b=new MeshWorld(batchScene(root),bounds,{});for(let x=-10;x<=10;x++)assert.equal(a.support(x,0,50),b.support(x,0,50));a.dispose();b.dispose();});
