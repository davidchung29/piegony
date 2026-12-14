// Export a bounded, reproducible slice of Valdrada's compiled NYC buildings.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {parseTile,buildingsOf,holesOf} from '../client/src/world/tiledata.js';
import {tileContentKey,entryApplies} from '../client/src/shared/overlay.js';
import {project} from '../client/src/shared/geo.js';
globalThis.location={search:'?m64=1'};
const {m64Apply}=await import('../client/src/world/massing64.js');
const root=new URL('../client/public/',import.meta.url),manifest=JSON.parse(await readFile(new URL('osm/manifest.json',root)));
const [minX,maxZ]=project(manifest.bbox[0],manifest.bbox[1]),[maxX,minZ]=project(manifest.bbox[2],manifest.bbox[3]);
const buildings=[],sources=[];let measured=0;
for(let tx=Math.floor(minX/512);tx<=Math.floor(maxX/512);tx++)for(let tz=Math.floor(minZ/512);tz<=Math.floor(maxZ/512);tz++){
 const key=`${tx}_${tz}`,path=`tiles/t_${key}.bin`;let buf;try{buf=await readFile(new URL(path,root));}catch(e){throw Error(`Required Valdrada tile missing: ${path}`,{cause:e});}
 const tile=parseTile(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)),ckey=tileContentKey(tile);let overlay=null;
 try{overlay=JSON.parse(await readFile(new URL(`data/m64/t_${key}.json`,root)));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(overlay&&!entryApplies(overlay,ckey,buf.length))throw Error(`Stale measured overlay ${key}`);
 if(overlay)measured+=m64Apply(key,tile,overlay,ckey,buf.length);
 sources.push({path,sha256:createHash('sha256').update(buf).digest('hex'),contentKey:ckey,measuredOverlay:!!overlay,overlaySha256:overlay?createHash('sha256').update(JSON.stringify(overlay)).digest('hex'):null});
 const [ox,oz]=tile.header.origin,holes=holesOf(tile),ring=(start,len)=>Array.from({length:len},(_,i)=>[+(tile.S.bldgXZ[(start+i)*2]+ox).toFixed(3),+(tile.S.bldgXZ[(start+i)*2+1]+oz).toFixed(3)]);
 for(const b of buildingsOf(tile)){
  const outline=ring(b.start,b.len);if(outline.length<3)continue;
  const xs=outline.map(p=>p[0]),zs=outline.map(p=>p[1]);if(Math.max(...xs)<minX||Math.min(...xs)>maxX||Math.max(...zs)<minZ||Math.min(...zs)>maxZ)continue;
  if(b.landmarkId===20)continue; // Preserve the existing ESB and its antenna perch.
  buildings.push({id:`${key}:${b.i}`,ring:outline,holes:(holes.get(b.i)||[]).map(h=>ring(h.start,h.len)),height:b.height,style:b.style,color:[b.r,b.g,b.b],floorH:b.floorH,winW:b.winW,storeH:b.storeH,flags:b.flags,blind:b.blind,frontIdx:b.frontIdx,floors:b.floors,measured:tile.m64?.has(b.i)||false});
 }
}
const result={version:1,source:'Valdrada compiled NYC tiles; M64 DoITT 2014 roof levels where compatible',bounds:{minX,maxX,minZ,maxZ},sources,measuredBuildingsInTiles:measured,buildings};
await writeFile(new URL('osm/valdrada-midtown.json',root),JSON.stringify(result));console.log(JSON.stringify({records:buildings.length,measuredRecords:buildings.filter(b=>b.measured).length,tiles:sources.length}));
