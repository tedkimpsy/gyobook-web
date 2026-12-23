#define wWinMain ProductMain
#include "main.cpp"
#undef wWinMain
#include <iostream>
using namespace TextbookBlocks::Counsel;
wstring utf(const string&s){int n=MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,s.data(),int(s.size()),nullptr,0);wstring r(n,0);if(n)MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,s.data(),int(s.size()),r.data(),n);return r;}
string unhex(string x){if(x.size()%2)throw invalid_argument("hex");string o;for(size_t i=0;i<x.size();i+=2){if(!isxdigit((unsigned char)x[i])||!isxdigit((unsigned char)x[i+1]))throw invalid_argument("hex");o+=char(stoi(x.substr(i,2),nullptr,16));}return o;}
bool patch(Spec&s,const wchar_t* path){ifstream f(filesystem::path(path),ios::binary);if(!f)return false;string line;
 while(getline(f,line)){if(!line.empty()&&line.back()=='\r')line.pop_back();if(line.empty())continue;istringstream ss(line);string op,key,val;
 if(!getline(ss,op,'\t')||!getline(ss,key,'\t'))return false;getline(ss,val);
 try {
 if(op.size()>4&&op.substr(op.size()-4)=="_hex"){op.resize(op.size()-4);if(op=="title"||op=="explanation")key=unhex(key);else val=unhex(val);}
 if(op=="title"){s.title=utf(key);continue;}
 if(op=="explanation"){s.explanation.t=utf(key);s.explanation.runs.clear();continue;}
 if(op=="count"){s.count=stoi(key);if(s.count<2||s.count>6)return false;continue;}
 if(op=="arrangement"){if(key!="rows"&&key!="shared")return false;s.arrangement=key=="rows"?Rows:Shared;continue;}
 if(op=="preset"){int n=stoi(key);if(n<0||n>=int(size(presets)))return false;preset(s,n);continue;}
 int i=stoi(key);if(i<0||i>=maxPeople)return false;auto&p=s.people[i];
 if(op=="art"){p.art=stoi(val);if(!artId(p.art))return false;}
 else if(op=="face"){p.face=stoi(val);if(p.face<0||p.face>2)return false;}
 else if(op=="role")p.role=utf(val);
 else if(op=="speech"||op=="thought"){auto&e=op=="speech"?p.words:p.thought;vector<E> before{e},after{e};after[0].t=Inline::canonical(utf(val));Inline::revalue(before,after);e=after[0];}
 else return false;
 }catch(...){return false;}
 }return true;
}
int wmain(int argc,wchar_t**argv){if(argc!=6)return 80;performanceTest=true;SetProcessDPIAware();if(!Art::ready())return 89;
 Spec s;double w=0,x=19,y=25;int group=1;
 if(wstring(argv[1])==L"new"){int p=_wtoi(argv[2]);if(p<0||p>=int(size(presets)))return 82;preset(s,p);w=_wtof(argv[3]);}
 else if(wstring(argv[1])==L"edit"){if(!readDoc(argv[2],doc))return 81;group=_wtoi(argv[3]);vector<E> items;for(auto&e:doc.v){if(e.group!=group||abs(e.blockKind)!=697)return 82;items.push_back(e);}if(!decode(items,s))return 82;w=0;x=items.front().a.x;y=items.front().a.y;for(auto&e:items)w=max(w,e.a.x+e.a.w-x);doc.v.clear();}
 else return 80;
 if(!patch(s,argv[4]))return 83;wstring why;auto rows=build(s,w,why);if(rows.empty()){wcerr<<why;return 84;}
 for(auto&e:rows){e.a.x+=x;e.a.y+=y;e.a.page=0;e.group=group;e.blockKind=-697;if(e.a.x+e.a.w>paperW(0)+.001||e.a.y+e.a.h>paperH(0)+.001)return 85;}
 doc.v=move(rows);if(!storeDoc(argv[5]))return 86;Doc again;if(!readDoc(argv[5],again))return 87;Spec check;if(!decode(again.v,check)||check.count!=s.count||check.title!=s.title)return 88;return 0;
}
