import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OsmEngine} from './OsmEngine.js';
import {stabilizeStreetLayers} from './surfaceLayers.js';
import {MeshWorld} from './MeshWorld.js';
import {batchScene} from './batchScene.js';
import {buildNycBuildings} from './nycBuildings.js';
import {streetDetails} from './streetDetails.js';
import {PigeonController} from '../pigeon/PigeonController.js';
import {project,M_PER_DEG_LON,M_PER_DEG_LAT} from '../../shared/geo.js';

const loading=document.getElementById('loading'),status=document.getElementById('status');
const standalone=import.meta.env.MODE==='midtown';
const legacy='./?pigeon=1&tier=low&spawn=esb&nosim=1&nopeds=1&lod16=0&life=0';
let engine,controller,world;
async function boot(){
  const started=performance.now();
  const response=await fetch('./osm/manifest.json');if(!response.ok)throw Error('OSM assets are missing. Run npm run assets:osm.');
  const manifest=await response.json();status.textContent='Loading the Midtown model…';
  engine=new OsmEngine(document.getElementById('app'));window.__ENGINE=engine;
  const asset=await new GLTFLoader().loadAsync('./osm/midtown.glb');const city=asset.scene;const surfaceLayers=stabilizeStreetLayers(city);
  // OSM2World uses local metric Mercator coordinates (glTF flips north to -Z).
  // Keep the existing pigeon HUD's NYC coordinate projection.
  const [ox,oz]=project(manifest.origin.lon,manifest.origin.lat),metres=111319.49079327358;
  city.position.set(ox,0,oz);city.scale.set(M_PER_DEG_LON/(metres*Math.cos(manifest.origin.lat*Math.PI/180)),1,M_PER_DEG_LAT/metres);
  const [minX,maxZ]=project(manifest.bbox[0],manifest.bbox[1]),[maxX,minZ]=project(manifest.bbox[2],manifest.bbox[3]);
  const bounds={minX:minX+8,maxX:maxX-8,minZ:minZ+8,maxZ:maxZ-8};
  city.updateMatrixWorld(true);
  let empire=null;city.traverse(o=>{if(o.userData.osmId==='w34633854')empire=o;});
  if(!empire)throw Error('Empire State Building is missing from the converted OSM scene.');
  empire.userData.nyc={style:4,color:[205,195,172],floorH:3.75,winW:1.8,storeH:5};
  let tip=null;const point=new THREE.Vector3();empire.traverse(o=>{if(!o.isMesh)return;const positions=o.geometry.attributes.position;for(let i=0;i<positions.count;i++){point.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld);if(!tip||point.y>tip.y)tip=point.clone();}});
  if(!tip||tip.y<250)throw Error('Empire State Building geometry is incomplete.');
  city.traverse(o=>{if(!o.isMesh)return;for(const mat of (Array.isArray(o.material)?o.material:[o.material])){mat.metalness=0;mat.roughness=.85;}});
  const nycResponse=await fetch('./osm/valdrada-midtown.json');if(!nycResponse.ok)throw Error('Valdrada Midtown data missing. Run npm run assets:nyc.');
  const nycData=await nycResponse.json();const remove=[];
  city.traverse(o=>{if(o.name.startsWith('Building')&&o!==empire&&!o.getObjectByProperty('uuid',empire.uuid)){let parent=o.parent,insideEmpire=false;while(parent){if(parent===empire)insideEmpire=true;parent=parent.parent;}if(!insideEmpire)remove.push(o);}});
  for(const o of remove)o.removeFromParent();
  const root=new THREE.Group();root.add(batchScene(city));const nyc=buildNycBuildings(nycData);root.add(nyc);
  // The converted antenna ends in a mathematical point. Add a visible small cap
  // so the starting perch has real surface area in both rendering and physics.
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.06,12),new THREE.MeshStandardMaterial({color:'#c6cdd1',roughness:.6}));
  cap.position.copy(tip).add(new THREE.Vector3(0,.03,0));root.add(cap);
  const spawn={x:tip.x,y:tip.y+.06,z:tip.z,yaw:0,landmark:'empireState'};
  // This finite visible base is also included in collision geometry.
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(maxX-minX,maxZ-minZ),new THREE.MeshStandardMaterial({color:'#858d80',roughness:1}));
  ground.receiveShadow=true;ground.rotation.x=-Math.PI/2;ground.position.set((minX+maxX)/2,-.05,(minZ+maxZ)/2);root.add(ground);engine.scene.add(root);
  status.textContent='Preparing collisions from the visible city…';await new Promise(r=>requestAnimationFrame(r));
  world=new MeshWorld(root,bounds,null);
  const detailResponse=await fetch('./osm/street-details.json');
  if(!detailResponse.ok)throw Error('Street detail data is missing. Rebuild the OSM assets.');
  const props=streetDetails((await detailResponse.json()).features,world);root.add(props);
  world.dispose();world=new MeshWorld(root,bounds,spawn);
  world.spawn=spawn;
  controller=new PigeonController({engine,world,capabilities:{daily:false}},spawn);controller.pitch=.5;
  controller.ui.querySelector('.pigeon-credit').removeAttribute('href');
  controller.ui.querySelector('.pigeon-credit').innerHTML='Valdrada · Campus toolkit · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>';
  controller.ui.querySelector('.pigeon-credit a').style.color='inherit';
  const note=document.createElement('p');note.style.cssText='font-size:12px;max-width:420px';
  if(standalone)note.textContent='Midtown Manhattan · approximately 1 km across';
  else note.innerHTML=`NYC detail prototype · approximately 1 km across.<br><a href="${legacy}" style="color:#d0c2ee">Full city & daily photo hunt ↗</a>`;controller.welcome.append(note);
  controller.ui.querySelector('.pigeon-brand small')?.replaceChildren(document.createTextNode('Midtown / OpenStreetMap'));
  const quality=controller.ui.querySelector('.pigeon-quality');quality.value=new URLSearchParams(location.search).get('pquality')||'balanced';
  const scales={performance:.7,balanced:.85,detailed:1};engine.setResolution(scales[quality.value]||.85);
  const badge=document.createElement('div');badge.style.cssText='position:fixed;left:24px;bottom:72px;color:#e8edf0;background:#18232dcc;padding:7px 10px;font:11px monospace;pointer-events:none;display:none';badge.textContent='Edge of the Midtown prototype · turn back toward the city';document.body.append(badge);
  engine.onFrame=dt=>{controller.update(dt);const p=controller.pos;badge.style.display=Math.min(p.x-bounds.minX,bounds.maxX-p.x,p.z-bounds.minZ,bounds.maxZ-p.z)<12?'block':'none';};
  engine.holdDraw=false;window.__OSM={surfaceLayers,manifest,world,root,bounds,spawn,triangles:world.triangles,streetProps:props.userData.placed,nyc:nyc.userData.stats,loadMs:performance.now()-started};engine.start();
  addEventListener('pagehide',()=>{controller.dispose();world.dispose();engine.dispose();},{once:true});
}
boot().catch(error=>{console.error(error);status.textContent=error.message;loading.style.display='grid';const link=document.createElement('a');link.href=standalone?'./':legacy;link.textContent=standalone?'Retry':'Open the full-city version';loading.append(link);});
