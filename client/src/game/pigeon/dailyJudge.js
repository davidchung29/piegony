import * as THREE from 'three';
function visible(object,camera){for(let p=object;p;p=p.parent)if(!p.visible)return false;return object.layers.test(camera.layers);}
export function findLandmark(streamer,key){
  for(const rec of streamer.tiles.values())if(rec.state==='ready')for(const child of rec.data.group.children)if(child.userData.landmarkKey===key)return child;
  return null;
}
export function judgePhoto(camera,scene,target){
  if(!target)return {accepted:false,message:'The subject is still loading. Try again.'};
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(target),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  if(box.isEmpty())return {accepted:false,message:'The subject is still loading. Try again.'};
  const ray=new THREE.Raycaster(),points=[];
  for(const y of [.3,.55,.8])for(const x of [-.2,0,.2])points.push(new THREE.Vector3(center.x+size.x*x,box.min.y+size.y*y,center.z));
  const projected=points.map(p=>p.clone().project(camera));
  const inFrame=p=>p.z>-1&&p.z<1&&Math.abs(p.x)<.95&&Math.abs(p.y)<.95;
  const framed=projected.filter(inFrame);
  if(framed.length<2)return {accepted:false,message:'No matching subject is clearly framed. Try another view.'};
  const height=Math.max(...projected.map(p=>p.y))-Math.min(...projected.map(p=>p.y));
  if(height<.2)return {accepted:false,message:'The subject is too small. Move closer.'};
  let seen=0;
  for(let i=0;i<points.length;i++){
    if(!inFrame(projected[i]))continue;
    ray.set(camera.position,points[i].clone().sub(camera.position).normalize());ray.far=camera.position.distanceTo(points[i])+Math.max(size.x,size.z);
    const hit=ray.intersectObject(scene,true).find(h=>h.object.isMesh&&visible(h.object,camera)&&!(h.object.material?.transparent&&h.object.material.opacity<.3));
    if(hit){let p=hit.object;while(p&&p!==target)p=p.parent;if(p===target)seen++;}
    if(seen>=2)return {accepted:true,message:'Found it!'};
  }
  return {accepted:false,message:'No clear view of the subject. Move around the obstruction.'};
}
