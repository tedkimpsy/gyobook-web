#define wWinMain ProductMain
#include "main.cpp"
#undef wWinMain
#include <iostream>
int produce(const filesystem::path& path,int id,int palette,bool wide,const Covers::Copy& t){
 doc=Doc{};doc.pages=1;doc.pg=0;doc.layout.landscape=wide;doc.autoNumber=true;int issue=-1;
 auto v=Covers::makeAt(id,t,issue,palette,wide);
 if(issue>=0)return 100+issue;if(v.empty())return 90;
 for(int k=0;k<Covers::Count;k++)if(count_if(v.begin(),v.end(),[&](const E&e){return !e.a.kind&&e.data==Covers::keys[k]&&e.t==t[k];})!=1)return 91;
 for(auto&e:v){e.a.page=0;if(e.a.x<-.01||e.a.y<-.01||e.a.x+e.a.w>(wide?297:210)+.01||e.a.y+e.a.h>(wide?210:297)+.01)return 92;}
 doc.v=move(v);if(!storeDoc(path.wstring()))return 93;
 Doc d;if(!readDoc(path.wstring(),d)||d.v.size()!=doc.v.size()||d.pages!=1)return 94;return 0;
}
int wmain(int argc,wchar_t**argv){performanceTest=true;SetProcessDPIAware();
 if(argc==4&&wstring(argv[1])==L"--preview"){Doc d;if(!readDoc(argv[2],d)||d.pages!=1)return 81;ExportPlan plan(d);if(!plan.valid||plan.overflow)return 82;wchar_t err[1024]{};return plan.emit(argv[3],true,err)?0:83;} if(argc==4&&wstring(argv[1])==L"--batch"){filesystem::path root(argv[2]);bool wide=_wtoi(argv[3])==1;for(int id=81;id<=91;id++)for(int c=0;c<5;c++){auto two=[](int i){return wstring(i<10?L"0":L"")+to_wstring(i);};int r=produce(root/(L"C"+two(id-80)+L"-"+two(c+1)+L".gyo"),id,c,wide,Covers::example(id));if(r){wcout<<id<<L" "<<c<<L" "<<r<<endl;return r;}}return 0;}
 if(argc!=5&&argc!=12)return 80;int id=_wtoi(argv[2]),p=_wtoi(argv[3]),w=_wtoi(argv[4]);if(id<81||id>91||p<0||p>4||(w!=0&&w!=1))return 81;Covers::Copy text=Covers::example(id);if(argc==12)for(int i=0;i<7;i++){text[i]=argv[5+i];if(text[i].size()>500)return 82;}return produce(argv[1],id,p,w!=0,text);
}
