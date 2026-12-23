"""Synthetic chart data diagnostic parity; no network or user data."""
from pathlib import Path
import json, subprocess, sys, hashlib
root=Path(__file__).resolve().parents[1]
exe=root/'bin'/('chart_cli.exe' if sys.platform=='win32' else 'chart_cli')
catalog=json.loads(subprocess.check_output([str(exe),'catalog'],encoding='utf8'))
assert len(catalog)==42
for row in catalog:
 data=row['sample'].encode('utf8')
 before=subprocess.run([str(exe),'render','172','130'],input=data,capture_output=True)
 after=subprocess.run([str(exe),'render-diagnostic','172','130'],input=data,capture_output=True)
 assert before.returncode==after.returncode,(row['kind'],after.stderr)
 if before.returncode==0:assert before.stdout==after.stdout,row['kind']
 print(row['kind'],before.returncode,hashlib.sha256(after.stdout).hexdigest())
print('42 chart catalog diagnostic comparisons completed')
