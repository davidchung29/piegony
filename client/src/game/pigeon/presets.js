// Must run before tiers.js and all modules that read their flags at import time.
export const PRESETS={
  balanced:{near:350,macro:6000,pr:.85,sm:1024,nodress:1,tw:0,hero:0,adaptive:1,pshadows:0,pminpx:2},
  performance:{near:300,macro:4000,pr:.7,sm:512,nodress:1,tw:0,hero:0,adaptive:1,pshadows:0,pminpx:3},
  detailed:{near:600,macro:13000,pr:1,sm:2048,nodress:0,tw:1,hero:1,adaptive:1,pshadows:1,pminpx:.5},
};
export function applyPreset(q){
 if(!q.has('pigeon')||q.get('pquality')==='legacy')return null;
 const requested=q.get('pquality'),name=Object.hasOwn(PRESETS,requested)?requested:'performance';
 q.set('pquality',name);
 for(const [key,value] of Object.entries(PRESETS[name])){
  if(key==='nodress'&&!value)q.delete(key);else q.set(key,String(value));
 }
 return name;
}
if(typeof location!=='undefined'){
 const q=new URLSearchParams(location.search);
 if(applyPreset(q))history.replaceState(history.state,'',`${location.pathname}?${q}${location.hash}`);
}
