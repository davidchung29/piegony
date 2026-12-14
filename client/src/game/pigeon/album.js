let database;
function db() {
  return database ??= new Promise((resolve,reject)=>{
    const request=indexedDB.open('pigeon-nyc-photos',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error);
  }).catch(error=>{database=null;throw error;});
}
async function operation(mode,run) {
  const database=await db();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('photos',mode), request=run(tx.objectStore('photos'));
    tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error || new Error('Photo storage cancelled'));
  });
}
export const savePhoto=photo=>operation('readwrite',store=>store.put(photo));
export const listPhotos=()=>operation('readonly',store=>store.getAll());
export const deletePhoto=id=>operation('readwrite',store=>store.delete(id));
export async function creditedPhoto(data,challenge) {
  const blob=await (await fetch(data)).blob(), bitmap=await createImageBitmap(blob);
  const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
  const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
  const size=Math.max(12,Math.round(canvas.width/110));ctx.font=`${size}px monospace`;
  const label=(challenge?`Pigeony ${challenge.practice?'practice':'daily'} · ${challenge.day} · ${(challenge.elapsed/1000).toFixed(1)}s · ${challenge.accepted===false?'Not accepted':'Correct'} · `:'')+(import.meta.env?.MODE==='midtown'||location.pathname.includes('pigeon-osm')?'OSM2World / Valdrada':'Valdrada')+' · © OpenStreetMap contributors';let w=ctx.measureText(label).width;if(w>canvas.width-24){ctx.font=`${size*(canvas.width-24)/w}px monospace`;w=ctx.measureText(label).width;}
  ctx.fillStyle='rgba(14,22,31,.7)';ctx.fillRect(canvas.width-w-24,canvas.height-size-18,w+24,size+18);
  ctx.fillStyle='#fff';ctx.fillText(label,canvas.width-w-12,canvas.height-10);
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG encoding failed')),'image/png'));
}
