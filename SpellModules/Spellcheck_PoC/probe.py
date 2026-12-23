#!/usr/bin/env python3
import json,pathlib,sys,importlib.util
from spellcheck import Spell
root=pathlib.Path(__file__).resolve().parent
res={'spellcheck':False,'spacing':False,'engine':None,'architecture':__import__('platform').machine()}
try:
 sp=Spell()
 try:
  assert sp.version()=='1.7.6'
  assert sp.accepted('학교','ko') and sp.accepted('school','en_US')
  assert not sp.accepted('scool','en_US')
  assert 'school' in sp.suggestions('scool','en_US')
  assert sp.check('🙂 scool')[0]['start_utf16']==3
  res.update(spellcheck=True,engine=sp.version())
 finally:sp.close()
except Exception as e:res['spell_error']=str(e)
try:
 sys.path.insert(0,str(root/'kiwi_runtime'))
 from kiwipiepy import __version__
 assert __version__=='0.26.0'
 assert importlib.util.find_spec('kiwipiepy_model') is not None
 res.update(spacing=True,spacing_engine='kiwi '+__version__)
except Exception as e:res['spacing_error']=str(e)
print(json.dumps(res,ensure_ascii=True))
if not res['spellcheck']:sys.exit(1)
