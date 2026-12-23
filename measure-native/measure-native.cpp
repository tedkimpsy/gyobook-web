#define wWinMain ProductMain
#include "main.cpp"
#undef wWinMain
int wmain(int argc,wchar_t**argv){
 if(argc!=9)return 80;performanceTest=true;SetProcessDPIAware();
 if(!readDoc(argv[1],doc)||doc.pages!=1||doc.v.size()<2)return 81;
 int group=_wtoi(argv[3]);auto base=doc.v.front();int kind=abs(base.blockKind);if(group<=0||base.group!=group||(kind!=652&&kind!=657))return 82;
 if(any_of(doc.v.begin(),doc.v.end(),[&](const E&e){return e.group!=group||e.a.page!=0||abs(e.blockKind)!=kind;}))return 83;
 vector<E> pair=doc.v;pair[0].t=argv[4];pair[1].data=argv[5];pair[1].t=argv[6];
 vector<E> old,fresh;double width=base.a.w,newWidth=wcstod(argv[8],nullptr);if(!isfinite(newWidth)||newWidth<38||newWidth>297.001)return 90;
 if(kind==652){Lessons::Scale17::Spec a,b;if(!a.decode(doc.v)||!b.decode(pair))return 84;old=Lessons::Scale17::make(a,width);fresh=Lessons::Scale17::make(b,newWidth);}
 else{Lessons::Countdown22::Spec a,b;if(!a.decode(doc.v)||!b.decode(pair))return 84;old=Lessons::Countdown22::make(a,width);fresh=Lessons::Countdown22::make(b,newWidth);}
 if(old.size()!=doc.v.size()||fresh.empty()||fresh.size()>1000)return 85;
 // Source-native builder, with an origin correction for the V17 title's nonzero offset.
 double ox=base.a.x-old[0].a.x,oy=base.a.y-old[0].a.y;
 map<int,set<int>> observed;map<int,int> palette;
 for(size_t i=0;i<old.size();i++){auto&a=old[i].a,&b=doc.v[i].a;if(a.fg>=0&&b.fg>=0)observed[a.fg].insert(b.fg);if(a.bg>=0&&b.bg>=0)observed[a.bg].insert(b.bg);}
 for(auto& [k,v]:observed)if(v.size()==1)palette[k]=*v.begin();
 wistream* dummy=nullptr;wistringstream input(argv[7]);int a,b;while(input>>a>>b){if(a<0||a>0xffffff||b<0||b>0xffffff)return 86;palette[a]=b;}if(!input.eof())return 86;
 auto ink=[&](int c){return palette.count(c)?palette[c]:c;};
 for(auto&e:fresh){e.a.x+=ox;e.a.y+=oy;e.a.page=0;e.group=base.group;e.blockKind=base.blockKind;e.fitWidth=base.fitWidth;e.gapAfter=base.gapAfter;e.continuation=base.continuation;e.userSized=base.userSized;e.a.fg=ink(e.a.fg);e.a.bg=ink(e.a.bg);if(e.a.x<-.001||e.a.y<-.001||e.a.x+e.a.w>paperW(0)+.001||e.a.y+e.a.h>paperH(0)+.001)return 87;}
 doc.v=move(fresh);if(!storeDoc(argv[2]))return 88;Doc check;if(!readDoc(argv[2],check)||check.v.size()!=doc.v.size())return 89;return 0;
}

