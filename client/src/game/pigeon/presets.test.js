import test from 'node:test';
import assert from 'node:assert/strict';
import {applyPreset} from './presets.js';
test('old game URLs adopt performance settings while retaining spawn',()=>{const q=new URLSearchParams('pigeon=1&near=600&tw=1&spawn=esb');assert.equal(applyPreset(q),'performance');assert.equal(q.get('near'),'300');assert.equal(q.get('tw'),'0');assert.equal(q.get('spawn'),'esb');});
test('detailed removes presence-based nodress flag',()=>{const q=new URLSearchParams('pigeon=1&pquality=detailed&nodress=1');applyPreset(q);assert(!q.has('nodress'));assert.equal(q.get('pshadows'),'1');});
test('non-game and benchmark legacy flags are untouched',()=>{for(const s of ['tier=low&near=600','pigeon=1&pquality=legacy&near=600']){const q=new URLSearchParams(s);assert.equal(applyPreset(q),null);assert.equal(q.toString(),s);}});
test('unknown and inherited preset names fall back to performance',()=>{for(const name of ['unknown','toString']){const q=new URLSearchParams('pigeon=1&pquality='+name);assert.equal(applyPreset(q),'performance');}});
