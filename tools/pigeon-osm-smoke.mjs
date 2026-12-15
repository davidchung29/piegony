import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const base=process.env.PIGEON_URL||'http://127.0.0.1:5219';
await mkdir('.cache/pigeon-osm',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PIGEON_BROWSER||undefined,args:['--use-angle=metal']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(90000);const errors=[],failed=[],remote=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|shader|WebGL/i.test(m.text()))errors.push(m.text());});page.on('requestfailed',r=>failed.push(r.url()));page.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))remote.push(r.url());});
 const standalone=process.env.MIDTOWN_ONLY==='1';
 const begin=Date.now();await page.goto(base+(standalone?'/':'/pigeon.html'));await page.waitForFunction(()=>window.__OSM&&window.__PIGEON?.sceneReady);const readyMs=Date.now()-begin;
 if(standalone){assert.equal(new URL(page.url()).pathname,'/');assert.equal(await page.locator('.pigeon-welcome a[href]').evaluateAll(links=>links.filter(a=>new URL(a.href).searchParams.get('pigeon')==='1').length),0);}else assert(page.url().includes('pigeon-osm.html'));assert.equal(await page.locator('.pigeon-daily-start').count(),0);
 const threeBuild=new URL('../client/node_modules/three/build/',import.meta.url);
 await page.route('**/__probe_three.js',route=>route.fulfill({path:fileURLToPath(new URL('three.module.js',threeBuild)),contentType:'text/javascript'}));
 await page.route('**/three.core.js',route=>route.fulfill({path:fileURLToPath(new URL('three.core.js',threeBuild)),contentType:'text/javascript'}));
 const audit=await page.evaluate(async()=>{
  const THREE=await import('/__probe_three.js'),{world,root,bounds,spawn}=window.__OSM;root.updateMatrixWorld(true);const ray=new THREE.Raycaster();const mismatches=[];let street=null,samples=0;
  for(let x=bounds.minX+15;x<bounds.maxX;x+=65)for(let z=bounds.minZ+15;z<bounds.maxZ;z+=65){
   ray.set(new THREE.Vector3(x,600,z),new THREE.Vector3(0,-1,0));ray.far=700;
   const visible=ray.intersectObject(root,true).find(h=>h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.5)?.point.y??null,physical=world.support(x,z,600);samples++;
   if((visible===null)!==(physical===null)||(visible!==null&&Math.abs(visible-physical)>.002))mismatches.push({x,z,visible,physical});
   if(physical!==null&&physical<1&&!street)street={x,z,y:physical};
  }
  if(!street)throw Error('No street found');const c=window.__PIGEON,p=c.physics;Object.assign(p.pos,{...street,y:spawn.y});Object.assign(p.vel,{x:0,y:0,z:0});p.grounded=false;
  for(let i=0;i<120*30;i++)p.step(1/120,{},world);
  const landed={y:p.pos.y,grounded:p.grounded};c.reset();return {samples,mismatches,spawn,street,landed,triangles:world.triangles};
 });
 assert.equal(audit.mismatches.length,0);assert(audit.spawn.y>440);assert(audit.landed.grounded);assert(Math.abs(audit.landed.y-audit.street.y)<.01);console.log('COLLISION AUDIT',JSON.stringify(audit));
 await page.waitForFunction(()=>window.__PIGEON.ready);await page.locator('.pigeon-start').click();await page.waitForFunction(()=>!window.__PIGEON.paused);
 await page.keyboard.down('Space');await page.keyboard.down('w');await page.waitForFunction(y=>window.__PIGEON.pos.y>y+2,audit.spawn.y);await page.keyboard.up('Space');
 await page.waitForFunction(()=>window.__PIGEON.physics.vel.y< -2);await page.keyboard.up('w');
 const frameTime=await page.evaluate(async()=>{const e=window.__ENGINE,prior=e.onPresented,samples=[];return await new Promise(resolve=>{e.onPresented=()=>{prior?.();samples.push(e.rawDt*1000);if(samples.length>=120){e.onPresented=prior;const sorted=samples.slice(5).sort((a,b)=>a-b);resolve({median:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)]});}};});});
 await page.screenshot({path:'.cache/pigeon-osm/flight.png'});
 await page.keyboard.press('p');await page.waitForFunction(()=>window.__PIGEON.photo);const frozen=await page.evaluate(()=>({...window.__PIGEON.physics.pos}));await page.waitForTimeout(300);assert.deepEqual(await page.evaluate(()=>({...window.__PIGEON.physics.pos})),frozen);
 await page.keyboard.press('Enter');await page.waitForFunction(()=>!window.__PIGEON.photo&&!window.__PIGEON.busy);await page.keyboard.press('Escape');await page.locator('.pigeon-album-button').click();await page.waitForSelector('.pigeon-photos article img');assert.equal(await page.locator('.pigeon-photos article').count(),1);
 await page.reload();await page.waitForFunction(()=>window.__PIGEON?.sceneReady);await page.locator('.pigeon-album-button').click();await page.waitForSelector('.pigeon-photos article img');assert.equal(await page.locator('.pigeon-photos article').count(),1);
 const perf=await page.evaluate(()=>({loadMs:window.__OSM.loadMs,surfaceLayers:window.__OSM.surfaceLayers,logDepth:window.__ENGINE.renderer.capabilities.logarithmicDepthBuffer,streetProps:window.__OSM.streetProps,nyc:window.__OSM.nyc,drawCalls:window.__ENGINE.renderer.info.render.calls,triangles:window.__ENGINE.renderer.info.render.triangles}));
 const result={readyMs,audit,perf,frameTime,errors,failed,remote};console.log(JSON.stringify(result));await writeFile('.cache/pigeon-osm/results.json',JSON.stringify(result,null,2));assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);assert.deepEqual(remote,[]);
}finally{await browser.close();}
