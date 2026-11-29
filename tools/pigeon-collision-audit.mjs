import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
const threeBuild=new URL('../client/node_modules/three/build/',import.meta.url);
const browser=await chromium.launch({headless:true,executablePath:process.env.PIGEON_BROWSER || undefined,args:['--use-angle=metal']});
try{
 const page=await browser.newPage({viewport:{width:1200,height:800}});page.setDefaultTimeout(240000);
 page.on('pageerror',e=>console.log('ERROR',e.message));
 await page.goto('http://127.0.0.1:5219/pigeon.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__PIGEON?.sceneReady);console.log('READY');
 console.log(JSON.stringify(await page.evaluate(()=>{
  const c=window.__PIGEON,world=c.world,base=c.spawn;
  return {base,boot:window.__BOOT};
 })));
 // Load Three only in this isolated test context for independent mesh raycasts.
 await page.route('**/__probe_three.js',route=>route.fulfill({path:fileURLToPath(new URL('three.module.js',threeBuild)),contentType:'text/javascript'}));
 await page.route('**/three.core.js',route=>route.fulfill({path:fileURLToPath(new URL('three.core.js',threeBuild)),contentType:'text/javascript'}));
 const audit=await page.evaluate(async()=>{
  const THREE=await import('/__probe_three.js'),c=window.__PIGEON,base=c.spawn;
  c.engine.scene.updateMatrixWorld(true);const ray=new THREE.Raycaster();const rows=[];
  for(let dx=-40;dx<=40;dx+=10)for(let dz=-40;dz<=40;dz+=10){
    const x=base.x+dx,z=base.z+dz;ray.set(new THREE.Vector3(x,500,z),new THREE.Vector3(0,-1,0));ray.far=600;
    const hits=ray.intersectObject(c.engine.scene,true).filter(h=>h.face&&h.object.visible&&h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.5);
    const hit=hits[0],support=c.world.support(x,z,500);
    if(hit&&support!==null&&support-hit.point.y>.5)rows.push({dx,dz,support,visibleY:hit.point.y,gap:support-hit.point.y,mesh:hit.object.name});
  }
  return {mismatches:rows};
 });console.log(JSON.stringify(audit));if(audit.mismatches.length)throw Error('Collision surfaces exceed visible roofs');
}finally{await browser.close();}
