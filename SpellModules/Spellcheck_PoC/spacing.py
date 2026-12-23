#!/usr/bin/env python3
"""Optional offline Korean spacing suggestions. One-shot process; no automatic edits."""
import argparse,json,pathlib,re,sys,time
ROOT=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'kiwi_runtime'))
from spellcheck import utf16len
def spaces(s):
    # Gaps before each non-whitespace char and trailing gap; offsets in codepoints.
    matches=list(re.finditer(r'\S',s)); out=[]; prev=0
    for m in matches:
        out.append((prev,m.start(),s[prev:m.start()]));prev=m.end()
    out.append((prev,len(s),s[prev:]))
    return out
def spacing_candidates(text,terms=(),reset=True):
    from kiwipiepy import Kiwi,__version__
    t=time.perf_counter()
    k=Kiwi(num_workers=1)
    for term in terms:
        if not isinstance(term,str) or not term.strip() or len(term)>100:continue
        k.add_user_word(term,'NNG',10)
    k.space('준비한다.')
    load_ms=(time.perf_counter()-t)*1000
    t=time.perf_counter(); changes=[];skipped=[];offset=0
    for line in text.splitlines(keepends=True):
        original=line.rstrip('\r\n')
        if '\t' in original:
            skipped.append({'start_utf16':offset,'reason':'tab-separated data protected'})
        else:
            candidate=k.space(original,reset_whitespace=reset)
            if ''.join(original.split())!=''.join(candidate.split()):
                skipped.append({'start_utf16':offset,'reason':'nonspace change protected'})
            else:
                for old,new in zip(spaces(original),spaces(candidate)):
                    a,b,gap=old;rep=new[2]
                    if rep!=gap and all(c==' ' for c in gap+rep):
                        changes.append({'start_utf16':offset+utf16len(original[:a]),'end_utf16':offset+utf16len(original[:b]),'token':gap,'replacement':rep,'kind':'spacing_candidate'})
        offset+=utf16len(line)
    return {'engine':'kiwi '+__version__,'load_ms':round(load_ms,3),'elapsed_ms':round((time.perf_counter()-t)*1000,3),'findings':changes,'skipped':skipped}
def main():
    sys.stdin.reconfigure(encoding='utf-8');sys.stdout.reconfigure(encoding='utf-8')
    ap=argparse.ArgumentParser();ap.add_argument('--text');ap.add_argument('--term',action='append',default=[]);ap.add_argument('--preserve-existing',action='store_true');a=ap.parse_args()
    req={'text':a.text,'terms':a.term,'reset_whitespace':not a.preserve_existing} if a.text is not None else json.load(sys.stdin)
    if len(req.get('text',''))>100000:raise ValueError('text exceeds 100000 characters')
    if req.get('composing'): result={'skipped_composing':True,'findings':[]}
    else:result=spacing_candidates(req['text'],req.get('terms',[]),req.get('reset_whitespace',True))
    result['revision']=req.get('revision')
    print(json.dumps(result,ensure_ascii=False))
if __name__=='__main__':main()
