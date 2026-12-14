import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildNycBuildings} from './nycBuildings.js';
import {stabilizeStreetLayers} from './surfaceLayers.js';
import {MeshWorld} from './MeshWorld.js';
test('edge flags survive batching: blind wall, storefront front and courtyard are distinct',()=>{
 const ring=[[0,0],[10,0],[10,10],[0,10]],record={id:'test',ring,holes:[[[3,3],[3,7],[7,7],[7,3]]],height:12,color:[160,140,120],style:0,floorH:3,winW:2,storeH:3,blind:1,frontIdx:1};
 const root=buildNycBuildings({buildings:[record]});let blind=0,front=0,court=0;
 root.traverse(o=>{const g=o.geometry;if(!g)return;const f=g.attributes.facadeFace,p=g.attributes.position;for(let i=0;i<f.count;i++){if(!f.getY(i))continue;if(p.getZ(i)===0&&f.getZ(i)===1)blind++;if(p.getX(i)===10&&f.getW(i)===1)front++;if(f.getY(i)===4){assert.equal(f.getZ(i),0);assert.equal(f.getW(i),0);court++;}assert(f.getX(i)>=-.001&&f.getX(i)<=f.getY(i)+.001);}});
 assert(blind>0&&front>0&&court>0);
});
test('street surface offset does not alter shared road geometry and collision follows display',()=>{
 const root=new THREE.Group(),g=new THREE.PlaneGeometry(10,10);g.rotateX(-Math.PI/2);const mat=new THREE.MeshBasicMaterial();const surface=new THREE.Mesh(g,mat),road=new THREE.Mesh(g,mat);surface.name='SurfaceArea';road.name='Road Main';root.add(surface,road);
 const stats=stabilizeStreetLayers(root);assert(stats.surfaceVertices>0);assert.equal(road.geometry.attributes.position.getY(0),g.attributes.position.getY(0));assert(Math.abs(surface.geometry.attributes.position.getY(0)+.025)<1e-6);
 const world=new MeshWorld(root,{minX:-5,maxX:5,minZ:-5,maxZ:5},{});assert.equal(world.support(0,0,3),0);world.dispose();
});
