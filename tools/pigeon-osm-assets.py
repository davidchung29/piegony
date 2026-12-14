"""Reproducible, bounded OSM2World import. Run from any working directory.
Downloads are cached; --refresh explicitly requests a new OSM snapshot.
"""
import argparse, hashlib, json, subprocess, urllib.request, zipfile
from pathlib import Path
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
ROOT=Path(__file__).resolve().parents[1]
CACHE=ROOT/'.cache/osm2world'; OUT=ROOT/'client/public/osm'
BBOX=(-73.992,40.744,-73.980,40.752)
URL='https://api.openstreetmap.org/api/0.6/map?bbox='+','.join(map(str,BBOX))
RELEASE='https://osm2world.org/download/files/0.4.0/OSM2World-0.4.0-bin.zip'
def fetch(url,path):
    req=urllib.request.Request(url,headers={'User-Agent':'Pigeony-Midtown-prototype/1.0'})
    with urllib.request.urlopen(req,timeout=120) as r: path.write_bytes(r.read())
def tags(e):return {t.get('k'):t.get('v') for t in e.findall('tag')}
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--refresh',action='store_true');args=parser.parse_args()
    CACHE.mkdir(parents=True,exist_ok=True);OUT.mkdir(parents=True,exist_ok=True)
    archive=CACHE/'release.zip';converter=CACHE/'converter'
    if not archive.exists():fetch(RELEASE,archive)
    if not (converter/'OSM2World.jar').exists():
        with zipfile.ZipFile(archive) as z:z.extractall(converter)
    raw=CACHE/'midtown.osm'
    if args.refresh or not raw.exists():fetch(URL,raw)
    source=ET.parse(raw).getroot()
    features=[]
    for node in source.findall('node'):
        t=tags(node);kind='tree' if t.get('natural')=='tree' else 'lamp' if t.get('highway')=='street_lamp' else None
        lat,lon=float(node.get('lat')),float(node.get('lon'))
        if kind and BBOX[1]<=lat<=BBOX[3] and BBOX[0]<=lon<=BBOX[2]:features.append({'id':node.get('id'),'kind':kind,'lat':lat,'lon':lon})
    (OUT/'street-details.json').write_text(json.dumps({'source':'midtown OSM snapshot','attribution':'© OpenStreetMap contributors','features':features},indent=2)+'\n')
    nodes={e.get('id'):e for e in source.findall('node')};ways={e.get('id'):e for e in source.findall('way')}
    # Keep street/building/landcover data, not transit route networks and furniture.
    wanted={'building','building:part','highway','landuse','leisure','natural','waterway'}
    selected={k for k,e in ways.items() if wanted.intersection(tags(e))}
    relations=[]
    for e in source.findall('relation'):
        t=tags(e);members=e.findall('member')
        if t.get('type') not in ('building','multipolygon'):continue
        if not (wanted.intersection(t) or t.get('type')=='building'):continue
        if not all(m.get('type')=='way' and m.get('ref') in ways for m in members):continue
        relations.append(e);selected.update(m.get('ref') for m in members)
    refs={n.get('ref') for k in selected for n in ways[k].findall('nd')}
    root=ET.Element('osm',version='0.6',generator='Pigeony OSM subset',copyright='OpenStreetMap contributors')
    root.append(source.find('bounds'))
    for e in [*(nodes[k] for k in sorted(refs)),*(ways[k] for k in sorted(selected)),*relations]:
        for k in ('user','uid','changeset','timestamp','visible','version'):e.attrib.pop(k,None)
        # Standalone node furniture isn't required in the first playable extract.
        if e.tag=='node':
            for t in list(e):e.remove(t)
        root.append(e)
    extracted=OUT/'midtown.osm';ET.ElementTree(root).write(extracted,encoding='utf-8',xml_declaration=True)
    config=CACHE/'pigeon.properties';config.write_text('lod = 2\nimplicitWindowImplementation = FLAT_TEXTURES\nexplicitWindowImplementation = FLAT_TEXTURES\n')
    result=subprocess.run(['java','-Xmx4G','-jar',str(converter/'OSM2World.jar'),'-i',str(extracted),'-o',str(OUT/'midtown.glb'),'--lod','2','--config',str(config)],check=True,cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
    diagnostics=[line for line in result.stdout.splitlines() if line.startswith(('ERROR','WARNING'))]
    (OUT/'import-report.json').write_text(json.dumps({'diagnostics':diagnostics,'note':'OSM2World skips malformed source geometry; these messages are retained for review.'},indent=2)+'\n')
    if not (OUT/'midtown.glb').exists():raise RuntimeError('Conversion did not produce a GLB')
    meta={'generator':'OSM2World 0.4.0','source':URL,'sourceLicense':'ODbL-1.0','attribution':'© OpenStreetMap contributors','bbox':BBOX,'origin':{'lon':(BBOX[0]+BBOX[2])/2,'lat':(BBOX[1]+BBOX[3])/2},'generatedAt':datetime.now(timezone.utc).isoformat(),'sourceSha256':hashlib.sha256(raw.read_bytes()).hexdigest(),'glbSha256':hashlib.sha256((OUT/'midtown.glb').read_bytes()).hexdigest(),'lod':2,'ways':len(selected),'relations':len(relations),'notes':'Finite Midtown prototype. Incomplete boundary relations and street furniture omitted. Flat generated terrain. OSM heights may be estimated by converter.'}
    (OUT/'manifest.json').write_text(json.dumps(meta,indent=2)+'\n')
    (OUT/'ATTRIBUTION.txt').write_text('Map data © OpenStreetMap contributors, ODbL 1.0.\nhttps://www.openstreetmap.org/copyright\nSource extract: midtown.osm (included).\nConverted using OSM2World 0.4.0, LGPL: https://osm2world.org/\nNo downloaded texture pack used.\n')
    print(json.dumps(meta))
if __name__=='__main__':main()
