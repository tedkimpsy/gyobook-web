from pathlib import Path
p=Path(__file__).parent/'cover-native.cpp';s=p.read_text(encoding='utf-8-sig').replace('#undef wWinMain','#undef wWinMain\n#include <iostream>')
s=s.replace('if(argc==4&&wstring(argv[1])==L"--batch")','if(argc==4&&wstring(argv[1])==L"--preview"){Doc d;if(!readDoc(argv[2],d)||d.pages!=1)return 81;ExportPlan plan(d);if(!plan.valid||plan.overflow)return 82;wchar_t err[1024]{};return plan.emit(argv[3],true,err)?0:83;} if(argc==4&&wstring(argv[1])==L"--batch")')
p.write_text(s,encoding='utf-8')
