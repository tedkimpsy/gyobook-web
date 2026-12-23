#!/usr/bin/env python3
"""Private local-only Hunspell adapter, JSON-lines over stdin/stdout; UTF-16 offsets."""
import argparse, ctypes as C, functools, json, os, pathlib, re, sys, time, unicodedata
ROOT=pathlib.Path(__file__).resolve().parent
HANGUL=r'\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3\ua960-\ua97f\ud7b0-\ud7ff'
TOKEN=re.compile(rf'[{HANGUL}A-Za-z0-9]+(?:[-’\'][{HANGUL}A-Za-z0-9]+)*')
def nfc(s): return unicodedata.normalize('NFC',s)
def utf16len(s): return len(s.encode('utf-16-le'))//2
class Spell:
    def __init__(self, path=None):
        if path is None:
            path=ROOT/'bin'/('hunspell.dll' if sys.platform=='win32' else 'libhunspell.1.7.6.dylib' if sys.platform=='darwin' else 'libhunspell.so')
        self.lib=C.CDLL(str(pathlib.Path(path).resolve()))
        lib=self.lib
        lib.Hunspell_create.argtypes=[C.c_char_p,C.c_char_p];lib.Hunspell_create.restype=C.c_void_p
        lib.Hunspell_destroy.argtypes=[C.c_void_p];lib.Hunspell_destroy.restype=None
        lib.Hunspell_spell.argtypes=[C.c_void_p,C.c_char_p];lib.Hunspell_spell.restype=C.c_int
        lib.Hunspell_get_dic_encoding.argtypes=[C.c_void_p];lib.Hunspell_get_dic_encoding.restype=C.c_char_p
        lib.Hunspell_get_library_version.restype=C.c_char_p
        lib.Hunspell_suggest.argtypes=[C.c_void_p,C.POINTER(C.POINTER(C.c_char_p)),C.c_char_p];lib.Hunspell_suggest.restype=C.c_int
        lib.Hunspell_free_list.argtypes=[C.c_void_p,C.POINTER(C.POINTER(C.c_char_p)),C.c_int];lib.Hunspell_free_list.restype=None
        self.handles={}; self.encodings={}
        os.chdir(ROOT) # isolated worker; Windows Hunspell narrow fopen cannot open UTF-8 paths
        for lang,path in [('ko',pathlib.Path('dictionaries/ko/ko')),('en_US',pathlib.Path('dictionaries/en_US/en_US'))]:
            if not pathlib.Path(str(path)+'.aff').is_file() or not pathlib.Path(str(path)+'.dic').is_file():raise RuntimeError(f'{lang} dictionary missing')
            h=lib.Hunspell_create(os.fsencode(str(path)+'.aff'),os.fsencode(str(path)+'.dic'))
            if not h: raise RuntimeError(f'{lang} dictionary missing')
            self.handles[lang]=h
            enc=lib.Hunspell_get_dic_encoding(h).decode('ascii')
            if enc.upper().replace('-','')!='UTF8':raise RuntimeError(f'{lang} dictionary encoding unexpected: {enc}')
            self.encodings[lang]=enc
    def version(self): return self.lib.Hunspell_get_library_version().decode()
    @functools.lru_cache(maxsize=4096)
    def accepted(self,word,lang):
        h=self.handles[lang];return bool(self.lib.Hunspell_spell(h,word.encode(self.encodings[lang])))
    @functools.lru_cache(maxsize=256)
    def suggestions(self,word,lang):
        h=self.handles[lang];p=C.POINTER(C.c_char_p)()
        n=self.lib.Hunspell_suggest(h,C.byref(p),word.encode(self.encodings[lang]))
        try:return tuple(p[i].decode(self.encodings[lang],errors='replace') for i in range(min(n,10)))
        finally:
            if n>0:self.lib.Hunspell_free_list(h,C.byref(p),n)
    def check(self,text,allow=(),suggest=False,ignore=(),language='auto'):
        # Keep immutable offsets over caller's text; NFC applies to lookup only.
        allowed={nfc(x) for x in allow}|{nfc(x) for x in ignore}
        positions=[0]
        for ch in text: positions.append(positions[-1]+(2 if ord(ch)>0xffff else 1))
        findings=[]
        for m in TOKEN.finditer(text):
            token=m.group();word=nfc(token)
            ko=bool(re.search(f'[{HANGUL}]',word));latin=bool(re.search('[A-Za-z]',word))
            has_digit=bool(re.search('[0-9]',word))
            # Numerals, mixed clinical scale IDs, and mixed-script tokens require
            # semantic tokenization; do not report unreliable dictionary errors.
            if has_digit or (ko and latin) or not (ko or latin) or word in allowed:continue
            lang='ko' if ko else 'en_US'
            if language not in ('auto',lang):continue
            if self.accepted(word,lang):continue
            item={'start_utf16':positions[m.start()],'end_utf16':positions[m.end()],
                  'token':token,'language':lang,'kind':'dictionary_candidate'}
            if suggest:item['suggestions']=list(self.suggestions(word,lang))
            findings.append(item)
        return findings
    def close(self):
        for h in self.handles.values():self.lib.Hunspell_destroy(h)
        self.handles.clear()
def main():
    sys.stdin.reconfigure(encoding='utf-8');sys.stdout.reconfigure(encoding='utf-8')
    ap=argparse.ArgumentParser();ap.add_argument('--lib');ap.add_argument('--text');ap.add_argument('--suggest',action='store_true')
    a=ap.parse_args()
    start=time.perf_counter();sp=Spell(a.lib)
    try:
        if a.text is not None:
            print(json.dumps({'engine':sp.version(),'startup_ms':round((time.perf_counter()-start)*1000,2),
                  'findings':sp.check(a.text,suggest=a.suggest)},ensure_ascii=False));return
        # Persistent worker: no TCP, web requests or logging. One response per line.
        for line in sys.stdin:
            req={}
            try:
                req=json.loads(line)
                if not isinstance(req.get('text'),str) or len(req['text'])>100000:raise ValueError('text must be string <= 100000 codepoints')
                for key in ('allow','ignore'):
                    if not isinstance(req.get(key,[]),list) or any(not isinstance(w,str) for w in req.get(key,[])):raise ValueError(f'invalid {key}')
                # Input composition guard: don't annotate provisional IME text.
                composing=bool(req.get('composing'))
                t=time.perf_counter()
                items=[] if composing else sp.check(req['text'],req.get('allow',[]),bool(req.get('suggest')),req.get('ignore',[]),req.get('language','auto'))
                result={'revision':req.get('revision'),'engine':sp.version(),'skipped_composing':composing,'elapsed_ms':round((time.perf_counter()-t)*1000,3),'findings':items}
            except Exception as exc:result={'revision':req.get('revision'),'error':str(exc)}
            print(json.dumps(result,ensure_ascii=False),flush=True)
    finally:sp.close()
if __name__=='__main__':main()
