from pathlib import Path
import os,json,subprocess,xml.etree.ElementTree as ET
r=Path(__file__).parent
old=os.environ['GYO_OLD_GENOGRAM'];new=os.environ['GYO_NEW_GENOGRAM']
def inspect(exe,p):return json.loads(subprocess.check_output([exe,'inspect','-'],input=p.read_bytes()))
files=list((r/'non-twins').rglob('*.ggram'))
assert len(files)==81
for p in files:assert inspect(old,p)==inspect(new,p),p
print('non-twin exact',len(files))
for p in sorted((r/'twins').glob('*.ggram')):
 a,b=inspect(old,p),inspect(new,p);sa,sb=a.pop('svg'),b.pop('svg')
 aa,bb=a['scene'].pop('marks'),b['scene'].pop('marks');assert a==b,p
 changes=[(x,y)for x,y in zip(aa,bb)if x!=y];assert len(aa)==len(bb) and len(changes)==1
 x,y=changes[0]
 assert x['points'][0]['y']==x['points'][1]['y']==y['points'][0]['y']==y['points'][1]['y']
 assert y['box']['w']<x['box']['w'] and abs(x['box']['w']-y['box']['w']-73)<1e-6
 assert sum(x!=y for x,y in zip([ET.tostring(z)for z in ET.fromstring(sa).iter()if len(z)==0],[ET.tostring(z)for z in ET.fromstring(sb).iter()if len(z)==0]))==1
 print(p.name,'only rail changed',x['box'],y['box'])
for p in sorted((r/'twins-only').glob('*.ggram')):
 a,b=inspect(old,p),inspect(new,p);a.pop('svg');b.pop('svg');aa,bb=a['scene'].pop('marks'),b['scene'].pop('marks');assert a==b,p
 assert len(aa)==len(bb)+1 and any(aa[:i]+aa[i+1:]==bb and aa[i]['box']['h']==0 and aa[i]['box']['w']>0 for i in range(len(aa))),p
 print(p.name,'one unnecessary rail removed')
