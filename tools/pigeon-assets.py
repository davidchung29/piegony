import concurrent.futures,json,pathlib,time,urllib.request
base=pathlib.Path(__file__).resolve().parents[1]/'client/public'
with urllib.request.urlopen('https://huggingface.co/api/datasets/mehmetkeremturkcan/valdrada/revision/v0.7.1') as response:
 files=[item['rfilename'] for item in json.load(response)['siblings'] if item['rfilename'].startswith(('Content/tiles/','Content/models/','Content/textures/'))]
def get(f):
 p=base/f.removeprefix('Content/');p.parent.mkdir(parents=True,exist_ok=True)
 if p.exists() and p.stat().st_size:return
 for attempt in range(5):
  try:
   with urllib.request.urlopen('https://huggingface.co/datasets/mehmetkeremturkcan/valdrada/resolve/v0.7.1/'+f,timeout=90) as r,open(str(p)+'.part','wb') as out:
    while chunk:=r.read(1024*1024):out.write(chunk)
   pathlib.Path(str(p)+'.part').replace(p);return
  except Exception:
   if attempt==4:raise
   time.sleep(2**attempt)
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
 for i,result in enumerate(pool.map(get,files)):
  if i%200==0: print(f'{i}/{len(files)} files',flush=True)
print('City assets installed.',flush=True)
