#define wWinMain ProductMain
#include "main.cpp"
#undef wWinMain
#include <iostream>
wstring utf(const string&s){int n=MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,s.data(),int(s.size()),nullptr,0);wstring r(n,0);if(n)MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,s.data(),int(s.size()),r.data(),n);return r;}
string utf8(const wstring&s){int n=WideCharToMultiByte(CP_UTF8,0,s.data(),int(s.size()),nullptr,0,nullptr,nullptr);string r(n,0);if(n)WideCharToMultiByte(CP_UTF8,0,s.data(),int(s.size()),r.data(),n,nullptr,nullptr);return r;}
int wmain(int argc,wchar_t**argv){
 if(argc!=5)return 80;performanceTest=true;SetProcessDPIAware();
 if(!readDoc(argv[1],doc))return 81;int g=_wtoi(argv[2]),id=0;vector<int> peers;vector<E> rows;
 for(int i=0;i<int(doc.v.size());i++){auto&e=doc.v[i];if(e.group==g){if(peers.empty())id=abs(e.blockKind);if(abs(e.blockKind)!=id)return 82;peers.push_back(i);rows.push_back(e);}}
 if(rows.empty()||!(id==665||id==690))return 82;
 const E base=rows.front();const auto a=base.a;int n=id==665?Lessons::ContinuumStops::count(rows.size()):Lessons::CurvePoints::count(rows.size());
 if(n<2)return 82;
 const int stride=id==665?3:2,offset=id==665?44:5;
 ifstream f(filesystem::path(argv[3]),ios::binary);if(!f)return 83;
 vector<E> repl;for(int i=0;i<offset;++i)repl.push_back(rows[i]);string line;int last=-100000, count=0;
 while(getline(f,line)){
  if(!line.empty()&&line.back()=='\r')line.pop_back();if(line.empty())continue;
  istringstream ss(line);string sx,sy,si,lab;if(!getline(ss,sx,'\t')||!getline(ss,sy,'\t')||!getline(ss,si,'\t')||!getline(ss,lab))return 83;
  int x,y,i;try{x=stoi(sx);y=stoi(sy);i=stoi(si);}catch(...){return 83;}if(i<0||i>=n||++count>8)return 83;
  if(id==665?(x<0||x>10000||x-last<600):(!Lessons::CurvePoints::valid({x,y})||x-last<75))return 83;last=x;
  int p=offset+i*stride;auto marker=rows[p];marker.idx=id==665?181000+x:Lessons::CurvePoints::index({x,y});repl.push_back(marker);
  if(id==665)repl.push_back(rows[p+1]);auto label=rows[p+stride-1];vector<E> before{label},after{label};
  after[0].t=Inline::canonical(utf(lab));Inline::revalue(before,after);repl.push_back(after[0]);
 }
 if(count<2)return 83;
 for(int p=offset+n*stride;p<int(rows.size());++p)repl.push_back(rows[p]);
 if(!TextbookBlocks::fit(repl,id,a.w))return 84;
 for(auto&e:repl){e.a.x+=a.x;e.a.y+=a.y;e.a.page=a.page;e.group=g;e.blockKind=base.blockKind;e.fitWidth=base.fitWidth;e.gapAfter=base.gapAfter;e.continuation=base.continuation;e.userSized=base.userSized;
 if(e.a.x<-.001||e.a.y<-.001||e.a.x+e.a.w>paperW(a.page)+.001||e.a.y+e.a.h>paperH(a.page)+.001)return 85;}
 vector<E> out;for(int i=0;i<int(doc.v.size());++i){if(i==peers.front())for(auto&e:repl)out.push_back(e);if(!binary_search(peers.begin(),peers.end(),i))out.push_back(doc.v[i]);}doc.v=move(out);
 if(!storeDoc(argv[4]))return 86;Doc restored;if(!readDoc(argv[4],restored)||restored.v.size()!=doc.v.size())return 87;return 0;
}
