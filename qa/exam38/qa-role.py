from pathlib import Path
import urllib.request, urllib.error, hashlib, json, sys, pymupdf
url=sys.argv[1].rstrip('/')
base=Path(__file__).parent
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
cases=sorted(base.glob('Q*-edited.gyo'))+[base/'mixed-two-final.gyo']
assert len(cases)==17
allres=[]
for f in cases:
    codes=['Q41','Q43','Q131'] if f.name.startswith('mixed') else [f.stem.split('-')[0]]
    raw=f.read_bytes();prior=None
    for tag,edition in [('student','student'),('teacher','teacher'),('key','key'),('student-repeat','student')]:
        req=urllib.request.Request(url+'/api/exam-pdf?edition='+edition+'&wrap=keep',data=raw,method='POST')
        pdf=urllib.request.urlopen(req,timeout=180).read()
        (out/(f.stem+'-'+tag+'.pdf')).write_bytes(pdf)
        d=pymupdf.open(stream=pdf,filetype='pdf');txt=''.join(''.join(x.get_text().split()) for x in d)
        markers={c:('SECRET-'+c in txt,'WHY-'+c in txt) for c in codes}
        assert all(v==((False,False) if edition=='student' else (True,True)) for v in markers.values()),(f.name,tag,markers)
        pixels=[]
        for i,pg in enumerate(d):
            im=pg.get_pixmap(dpi=300,alpha=False);pixels.append(hashlib.sha256(im.samples).hexdigest())
        if tag=='student':prior=pixels
        if tag=='student-repeat':assert prior==pixels,(f.name,tag)
        allres.append(dict(case=f.name,edition=tag,pages=len(d),markers=markers,pixelRepeat=tag=='student-repeat'))
        print(f.name,tag,len(d),flush=True)
    (out/'summary.json').write_text(json.dumps(allres,indent=2),encoding='utf8')
    assert f.read_bytes()==raw
assert len(allres)==68 and sum(x['pages'] for x in allres)==85
print('PASS',len(allres),85)
