import * as THREE from 'three';
import {detailedMaterial,buildingSeed} from './detailMaterials.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const palette=[{from:[1,.787,.263],to:new THREE.Color('#c7bca9')},{from:[.604,0,0],to:new THREE.Color('#63717d')},{from:[0,1,0],to:new THREE.Color('#829e74')}];
// Merge the converter's thousands of object nodes by material for local rendering.
// Vertex positions are preserved exactly, and collisions use these same batches.
export function batchScene(source){
 source.updateMatrixWorld(true);const buckets=new Map(),out=new THREE.Group();
 source.traverse(o=>{if(!o.isMesh||!o.visible)return;
  const materials=Array.isArray(o.material)?o.material:[o.material];
  let owner=o;while(owner.parent&&!owner.name.startsWith('Building'))owner=owner.parent;
  const building=owner.name.startsWith('Building'),box=building?new THREE.Box3().setFromObject(owner):null,seed=buildingSeed(owner.userData.osmId||owner.name);
  const flat=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();flat.applyMatrix4(o.matrixWorld);
  const groups=Array.isArray(o.material)&&flat.groups.length?flat.groups:[{start:0,count:flat.attributes.position.count,materialIndex:0}];
  for(const group of groups){
   const material=materials[Array.isArray(o.material)?(group.materialIndex||0):0];if(!material)continue;
   const g=new THREE.BufferGeometry();
   for(const name of ['position','normal','color','facadeFace']){const a=flat.attributes[name];if(a)g.setAttribute(name,new THREE.BufferAttribute(a.array.slice(group.start*a.itemSize,(group.start+group.count)*a.itemSize),a.itemSize,a.normalized));}
   // Replace only the converter's three loud fallback colors with the game's palette.
   const colors=g.attributes.color;if(colors)for(let i=0;i<colors.count;i++){const p=palette.find(p=>Math.abs(colors.getX(i)-p.from[0])<.002&&Math.abs(colors.getY(i)-p.from[1])<.002&&Math.abs(colors.getZ(i)-p.from[2])<.002);if(p)colors.setXYZ(i,p.to.r,p.to.g,p.to.b);}
   if(!g.attributes.facadeFace)g.setAttribute('facadeFace',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*4),4));
   const nyc=owner.userData.nyc;const facade=new Float32Array(g.attributes.position.count*4),tint=new Float32Array(g.attributes.position.count*3);const color=new THREE.Color();if(nyc)color.setRGB(...nyc.color.map(v=>v/255),THREE.SRGBColorSpace);for(let i=0;i<g.attributes.position.count;i++){facade.set([nyc?.style??-1,nyc?.floorH||3.4,nyc?.winW||3.1,nyc?.storeH||0],i*4);tint.set([color.r,color.g,color.b],i*3);}g.setAttribute('nycFacade',new THREE.BufferAttribute(facade,4));g.setAttribute('nycTint',new THREE.BufferAttribute(tint,3));
   const detail=new Float32Array(g.attributes.position.count*4);for(let i=0;i<g.attributes.position.count;i++)detail.set([box?.min.y||0,box?.max.y||0,seed,building?1:0],i*4);g.setAttribute('buildingDetail',new THREE.BufferAttribute(detail,4));
   const key=material.uuid+Object.keys(g.attributes).join(',');let bucket=buckets.get(key);if(!bucket)buckets.set(key,bucket={material,geometries:[]});bucket.geometries.push(g);
  }flat.dispose();
 });
 for(const {material,geometries} of buckets.values()){const geometry=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,detailedMaterial(material));mesh.castShadow=true;mesh.receiveShadow=true;out.add(mesh);}
 source.traverse(o=>{if(o.isMesh)o.geometry.dispose();});return out;
}
