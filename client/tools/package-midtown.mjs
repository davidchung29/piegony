import {copyFile, mkdir, writeFile} from 'node:fs/promises';

const out = new URL('../dist-midtown/', import.meta.url);
await copyFile(new URL('pigeon-osm.html', out), new URL('index.html', out));
await mkdir(new URL('osm/', out), {recursive:true});
for (const file of ['ATTRIBUTION.txt','manifest.json','midtown.glb','midtown.osm','street-details.json','valdrada-midtown.json']) {
  await copyFile(new URL('../public/osm/'+file, import.meta.url),new URL('osm/'+file,out));
}
await copyFile(new URL('../src/game/osm/toolkit/LICENSE',import.meta.url),new URL('campus-toolkit-license.txt',out));
await copyFile(new URL('../../LICENSE',import.meta.url),new URL('LICENSE.txt',out));
await writeFile(new URL('_redirects',out),'/pigeon / 301\n');
await writeFile(new URL('_headers',out),'/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n');
