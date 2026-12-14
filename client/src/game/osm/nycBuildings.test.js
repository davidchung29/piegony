import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildNycBuildings} from './nycBuildings.js';
import {MeshWorld} from './MeshWorld.js';
const ring=[[-10,-10],[10,-10],[10,10],[-10,10]];
const record={id:'courtyard',ring,holes:[[[-3,-3],[-3,3],[3,3],[3,-3]]],height:20,style:4,color:[180,160,140],floorH:3.8,winW:2.2,storeH:4,flags:0,measured:true};
test('Valdrada courtyard stays open while measured roof and style survive batching',()=>{
 const root=buildNycBuildings({buildings:[record]});const ground=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.MeshBasicMaterial());ground.rotation.x=-Math.PI/2;root.add(ground);
 const world=new MeshWorld(root,{minX:-30,maxX:30,minZ:-30,maxZ:30},{});
 assert(Math.abs(world.support(0,0,50))<1e-6);assert(Math.abs(world.support(7,0,50)-20)<1e-6);
 let facade;root.traverse(o=>{if(o.geometry?.attributes.nycFacade)facade=o.geometry.attributes.nycFacade;});assert.equal(facade.getX(0),4);assert(Math.abs(facade.getY(0)-3.8)<1e-5);world.dispose();
});
test('separate measured levels preserve both lower and upper roof surfaces',()=>{
 const root=buildNycBuildings({buildings:[{...record,holes:[],height:10},{...record,id:'tower',ring:[[-2,-2],[2,-2],[2,2],[-2,2]],holes:[],height:30}]});
 const world=new MeshWorld(root,{minX:-30,maxX:30,minZ:-30,maxZ:30},{});assert(Math.abs(world.support(0,0,50)-30)<1e-6);assert(Math.abs(world.support(7,0,50)-10)<1e-6);world.dispose();
});
