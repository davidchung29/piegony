export const ROUND_MS = 90_000;
export const CHALLENGES = [
  {key:'empireState',answer:'Empire State Building',center:[-1227.4,3846.8],offset:[150,0],hints:['Look for a tall tower with a long antenna.','Its name starts with Empire; look near Fifth Avenue and 34th Street.'],riddle:'An empire without a king,\na needle above the crowd.\nA giant ape once climbed my side—\nfind my crown among the clouds.'},
  {key:'chrysler',answer:'Chrysler Building',center:[-349.5,3498.1],offset:[-150,0],hints:['Look for a silver Art Deco crown with stacked arches.','It shares its name with Chrysler, the car maker.'],riddle:'A motor maker gave me a name,\nbut I never leave my street.\nSilver fans make up my crown;\nsteel eagles watch beneath.'},
  {key:'flatiron',answer:'Flatiron Building',center:[-1558.6,4671.4],offset:[-100,0],hints:['Look for a building shaped like a narrow triangle.','Its name combines flat and iron; it stands at Broadway and Fifth Avenue.'],riddle:'I share my name with a household tool,\nbut press no shirt or sheet.\nMy narrow prow divides the view\nwhere two great avenues meet.'},
];
export function dayKey(date=new Date()) {
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');
}
export function dailyDefinition(day=dayKey()) {
  const index=Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
  return {...CHALLENGES[((index%CHALLENGES.length)+CHALLENGES.length)%CHALLENGES.length],day,number:index-Math.floor(Date.parse('2026-11-28T00:00:00Z')/86400000)+1};
}
export class DailyRound {
  constructor(definition,now,practice=false){this.definition=definition;this.started=now;this.deadline=now+ROUND_MS;this.practice=practice;this.status='running';this.attempts=0;}
  remaining(now){return Math.max(0,this.deadline-now);}
  tick(now){if(this.status==='running'&&now>=this.deadline)this.status='lost';return this.status;}
  submit(accepted,now){if(this.status!=='running')return false;if(this.tick(now)!=='running')return false;this.attempts++;if(accepted){this.status='won';this.elapsed=now-this.started;}return accepted;}
  record(){const result={day:this.definition.day,target:this.definition.key,status:this.status,elapsed:this.elapsed??ROUND_MS,attempts:this.attempts};return {...result,score:scoreRound(result)};}
}
export function recoverRecord(record){return record?.status==='running'?{...record,status:'lost',elapsed:ROUND_MS,interrupted:true}:record;}

export function revealedHints(round,now){if(!round)return [];const count=Math.min(2,Math.floor(Math.max(0,now-round.started)/30000));return round.definition.hints.slice(0,count);}

export function scoreRound({status,elapsed,attempts}){if(status!=='won')return 0;return Math.max(0,Math.round(1000*Math.max(0,Math.min(1,1-elapsed/ROUND_MS)))-100*Math.max(0,attempts-1));}
