#pragma once
#include "social_plot_api.h"

// Original treatment follow-up worksheet, not a diagnostic classifier.
// Total scores only. PHQ-9: Kroenke et al. (2001), doi:10.1046/j.1525-1497.2001.016009606.x
// GAD-7: Spitzer et al. (2006), doi:10.1001/archinte.166.10.1092
namespace SocialPlot::TreatmentTracking {
inline constexpr size_t capacity=12;
inline constexpr int maxScore[2]={27,21};
inline constexpr double minWidth=130.,minHeight=161.;
inline constexpr double notePt=8.9;
inline constexpr int petrol=0x126a67,indigo=0x394f95,secondary=0x4d6070;
inline constexpr int hair=0xd6e0e4,headBg=0xecf2f4,headerText=0x28404f;
struct Visit{
 int day=0,source=0;
 std::wstring date;
 std::optional<int> score[2];
 std::vector<std::wstring> note;
};
inline std::wstring clean(std::wstring_view x){
 const auto a=x.find_first_not_of(L" \t\u3000\u00a0");
 if(a==std::wstring_view::npos)return {};
 return std::wstring(x.substr(a,x.find_last_not_of(L" \t\u3000\u00a0")-a+1));
}
inline bool isoDay(std::wstring_view raw,int& day){
 if(raw.size()!=10||raw[4]!=L'-'||raw[7]!=L'-')return false;
 for(size_t i=0;i<raw.size();++i)if(i!=4&&i!=7&&(raw[i]<L'0'||raw[i]>L'9'))return false;
 auto digits=[&](size_t i,int n){int total=0;while(n--)total=10*total+(raw[i++]-L'0');return total;};
 const int y=digits(0,4),m=digits(5,2),d=digits(8,2);
 if(y<1||m<1||m>12||d<1)return false;
 const bool leap=y%4==0&&(y%100!=0||y%400==0);
 constexpr int days[]={31,28,31,30,31,30,31,31,30,31,30,31};
 if(d>days[m-1]+int(m==2&&leap))return false;
 const int n=y-1;
 day=n*365+n/4-n/100+n/400+d;
 for(int u=1;u<m;++u)day+=days[u-1]+int(u==2&&leap);
 return true;
}
inline bool scoreOf(std::wstring x,int top,std::optional<int>& out){
 out.reset();
 if(x.empty()||x==L"—"||x==L"NA")return true;
 int n=0;
 for(auto c:x){
  if(c>=0xff10&&c<=0xff19)c=wchar_t(c-0xff10+L'0');
  if(c<L'0'||c>L'9')return false;
  n=n*10+int(c-L'0');if(n>top)return false;
 }
 out=n;return true;
}
inline bool parse(const Spec& spec,std::vector<Visit>& entries,Issue& issue){
 std::vector<Visit> v;
 for(size_t r=0;r<spec.rows.size();r++){
  const auto& line=spec.rows[r];
  if(line.size()!=4)return fail(issue,L"측정일·PHQ-9·GAD-7·메모 네 열이 필요합니다.",int(r),-1);
  Visit row;row.source=int(r);row.date=clean(line[0]);
  const auto memo=clean(line[3]);
  for(int i=0;i<2;++i){
   if(!scoreOf(clean(line[i+1]),maxScore[i],row.score[i]))
    return fail(issue,i==0?L"PHQ-9 총점은 0~27 사이의 정수입니다. 미기록은 비워 두세요.":L"GAD-7 총점은 0~21 사이의 정수입니다. 미기록은 비워 두세요.",int(r),i+1);
  }
  if(row.date.empty()&&!row.score[0]&&!row.score[1]&&memo.empty())continue;
  if(!isoDay(row.date,row.day))
   return fail(issue,L"측정일을 연도-월-일 순서로 입력하세요. 예: 2026-03-07",int(r),0);
  if(v.size()>=capacity)return fail(issue,L"한 쪽에 날짜를 12개까지 넣을 수 있어요. 다음 쪽에서 이어서 기록하세요.",int(r),0);
  for(const auto& old:v)if(old.day==row.day)
   return fail(issue,L"같은 날짜의 기록은 "+std::to_wstring(old.source+1)+L"행에 합쳐 주세요.",int(r),0);
  if(!memo.empty())row.note.push_back(memo);
  v.push_back(std::move(row));
 }
 std::sort(v.begin(),v.end(),[](const Visit&a,const Visit&b){return a.day<b.day;});
 entries=std::move(v);issue={};return true;
}
// Keep Hangul words together; do not cut a surrogate pair or combining sequence.
inline bool cont(wchar_t x){
 return (x>=0xdc00&&x<=0xdfff)||(x>=0x300&&x<=0x36f)||(x>=0xfe00&&x<=0xfe0f)
      || (x>=0x1160&&x<=0x11ff)||x==0x200d;
}
inline double advance(wchar_t c){
 if(c==L' '||c==L'\u00a0')return .36;
 if((c>=0x300&&c<=0x36f)||(c>=0xfe00&&c<=0xfe0f)||c==0x200d)return 0.;
 if(c<128){
  if(c==L'W'||c==L'M'||c==L'@'||c==L'%')return 1.05;
  return .78;
 }
 return 1.07;
}
inline std::vector<std::wstring> split(std::wstring line,double available){
 std::vector<std::wstring> out;
 const double limit=(available-.65)*72./(25.4*notePt);
 while(!line.empty()){
  size_t cut=0,space=0;double used=0;
  for(size_t j=0;j<line.size();){
   size_t k=j+1;
   while(k<line.size()&&(cont(line[k])||line[k-1]==0x200d))++k;
   double step=0.;
   for(size_t t=j;t<k;t++)if(!(line[t]>=0xdc00&&line[t]<=0xdfff))step+=advance(line[t]);
   if(used+step>limit)break;
   used+=step;cut=k;
   if(line[j]==L' '||line[j]==L'\u3000'||line[j]==L'\u00a0')space=k;
   j=k;
  }
  if(cut==0)return {};
  if(cut<line.size()&&space>0&&space*3>=cut)cut=space;
  out.push_back(clean(std::wstring_view(line).substr(0,cut)));
  line=clean(std::wstring_view(line).substr(cut));
 }
 return out;
}
inline std::wstring dateText(const std::wstring& code,bool displayYear){
 auto s=displayYear?code:code.substr(5);std::replace(s.begin(),s.end(),L'-',L'.');return s;
}
inline std::wstring changeText(int delta){
 if(delta==0)return L"0점";
 return std::wstring(delta<0?L"−":L"+")+std::to_wstring(std::abs(delta))+L"점";
}
struct Track{
 int count=0,first=-1,last=-1;
};
inline Track track(const std::vector<Visit>& dates,int k){
 Track t;
 for(int i=0;i<int(dates.size());++i)if(dates[i].score[k]){
   if(t.first<0)t.first=i;t.last=i;++t.count;
 }
 return t;
}
inline void marker(Scene& scene,Pt p,int k,double rad,int color){
 const auto r=Rect{p.x-rad,p.y-rad,rad*2,rad*2};
 if(k==0)scene.ellipse(r,color,paper,.60);
 else scene.rect(r,paper,color,1.15);
}
inline void chart(Scene& scene,const std::vector<Visit>& v,int k,double top,double height,double w,int blankRows){
 const int color=scene.mode==Mode::Mono?(k==0?0x1b1b1b:0x484848):(k==0?petrol:indigo);
 const auto t=track(v,k);
 const bool years=!v.empty()&&v.front().date.substr(0,4)!=v.back().date.substr(0,4);
 const double x0=10.,x1=w-10.,span=x1-x0;
 const double y0=top+10.25,y1=top+height-9.0,dy=y1-y0;
 marker(scene,{2.,top+3.1},k,1.45,color);
 scene.text({6.,top+.45,37.,5.3},k?L"GAD-7   불안 증상":L"PHQ-9   우울 증상",10.75,color,0,true);
 if(t.last>=0){
  const auto& last=v[size_t(t.last)];const auto value=*last.score[k];
  const auto valueText=std::to_wstring(value)+L"점";
  std::wstring desc=L"최근 "+dateText(last.date,true);
  if(t.count>1)desc+=L"    첫 기록 대비 "+changeText(value-*v[size_t(t.first)].score[k]);
  scene.text({44.,top+.85,w-60.,4.65},desc,8.45,secondary,2);
  scene.text({w-15.,top+.05,14.7,5.9},valueText,12.9,color,2,true);
 }else if(!v.empty())
  scene.text({44.,top+.8,w-44.,4.6},L"기록된 점수 없음",8.7,secondary,2);
 const auto x=[&](int i){return v.size()<=1?x0+.5*span:x0+span*double(v[size_t(i)].day-v.front().day)/double(v.back().day-v.front().day);};
 const auto y=[&](int score){return y1-dy*score/maxScore[k];};
 for(int i=0;i<=3;i++){
  const int tick=i*maxScore[k]/3;double at=y(tick);
  scene.text({0.,at-1.95,x0-3.,3.9},std::to_wstring(tick),8.1,secondary,2);
  scene.line({x0,at},{x1,at},i?hair:0x9aaab4,i?.44:.70);
 }
 if(v.empty()){
  // The recording table may have fewer than 12 rows on a short sheet.
  for(int i=0;i<blankRows;i++){
   const auto xpos=x0+span*i/(blankRows-1);
   scene.line({xpos,y0},{xpos,y1},hair,.35);
   scene.text({xpos-4.,y1+2.2,8.,4.},std::to_wstring(i+1),8.1,secondary,1);
  }
  scene.text({0.,y1+2.2,5.8,4.},L"회차",7.6,secondary,0);
  return;
 }
 // Calendar time is shared by the two panels, rather than equally spaced visits.
 const double labelW=years?20.:11.8;
 double prev=-100.;
 for(int i=0;i<int(v.size());++i){
  const auto at=x(i);
  if(i>0&&i+1<int(v.size())&&(at-prev<labelW+1.||x1-at<labelW+1.))continue;
  scene.text({at-labelW*.5,y1+2.2,labelW,4.},dateText(v[size_t(i)].date,years),8.1,secondary,1);
  prev=at;
 }
 for(int i=0;i<int(v.size());++i){
  if(v[size_t(i)].score[k]){
   if(i&&v[size_t(i-1)].score[k])
    scene.line({x(i-1),y(*v[size_t(i-1)].score[k])},{x(i),y(*v[size_t(i)].score[k])},color,1.38);
  }else {
   const double at=x(i);
   for(double q=y0+.3;q+1.4<=y1;q+=2.9)scene.line({at,q},{at,q+1.4},0x98a5ae,.55);
  }
 }
 std::vector<Rect> labels;
 // Only number sparse observations. Evaluate each candidate against the
 // actual calendar positions, missing visits, segments, axes and prior labels.
 auto freeSpace=[&](Rect b){
  if(b.x<x0-1.8||b.right()>w-.2||b.y<y0-.25||b.bottom()>y1+.25)return false;
  for(auto prior:labels)if(b.x<prior.right()+1.&&b.right()>prior.x-1.&&b.y<prior.bottom()+.7&&b.bottom()>prior.y-.7)return false;
  for(int tick=0;tick<=3;++tick){
   double grid=y(tick*maxScore[k]/3);
   if(grid>b.y+.1&&grid<b.bottom()-.1)return false;
  }
  for(int j=0;j<int(v.size());++j){
   const auto value=v[size_t(j)].score[k];
   if(!value){if(x(j)>b.x-.6&&x(j)<b.right()+.6)return false;continue;}
   if(std::abs(x(j)-b.x-b.w*.5)<b.w*.5+1.65&&std::abs(y(*value)-b.y-b.h*.5)<b.h*.5+1.65)return false;
   if(!j||!v[size_t(j-1)].score[k])continue;
   const double l=x(j-1),r=x(j),a=std::max(l,b.x-.6),z=std::min(r,b.right()+.6);
   if(a>z||l>=r)continue;
   const double yLeft=y(*v[size_t(j-1)].score[k]),slope=(y(*value)-yLeft)/(r-l);
   const double ya=yLeft+(a-l)*slope,yz=yLeft+(z-l)*slope;
   if(std::max(ya,yz)>=b.y-.52&&std::min(ya,yz)<=b.bottom()+.52)return false;
  }
  return true;
 };
 for(int i=0;i<int(v.size());++i)if(v[size_t(i)].score[k]){
  const auto score=*v[size_t(i)].score[k];
  const Pt p{x(i),y(score)};
  const double available=std::min(i?x(i)-x(i-1):span,i+1<int(v.size())?x(i+1)-x(i):span);
  marker(scene,p,k,std::clamp(available*.36,.64,1.20),color);
  if(t.count>6||available<9.)continue;
  const double width=score<10?3.9:5.7;
  const double cx=std::max(x0-1.8+width*.5,p.x);
  auto annotate=[&](double ax,double ay){
   Rect b{ax-width*.5,ay-1.9,width,3.8};
   if(!freeSpace(b))return false;
   scene.text(b,std::to_wstring(score),8.75,color,1,true);
   labels.push_back(b);return true;
  };
  bool placed=false;
  for(double offset:{-4.25,-4.95,-5.65,4.25,4.95,5.65,-6.45,6.45})
   if(annotate(cx,p.y+offset)){placed=true;break;}
  if(!placed){
   const double side=width*.5+2.15;
   if(!annotate(p.x+side,p.y)&&!annotate(p.x-side,p.y))
    for(double offset:{-7.25,7.25,-7.95,7.95})if(annotate(cx,p.y+offset))break;
  }
 }
}
inline bool build(const Spec& spec,Frame f,Scene& scene,Issue& issue){
 if(!std::isfinite(f.w+f.h)||f.w<minWidth||f.h<minHeight)
  return fail(issue,L"치료 경과는 세로 한 쪽에 배치하세요. 본문 폭 130 mm, 높이 161 mm 이상이 필요합니다.");
 std::vector<Visit> visits;
 if(!parse(spec,visits,issue))return false;
 const double w=f.w,h=f.h;
 const double xDate=10.,xPhq=40.,xGad=60.,xMemo=80.,avail=w-xMemo-4.5;
 size_t extraRows=0;
 for(auto& v:visits)if(!v.note.empty()){
  auto lines=split(v.note[0],avail);
  if(lines.empty())return fail(issue,L"메모에 너무 긴 글자 조합이 있습니다. 메모를 짧게 나눠 주세요.",v.source,3);
  extraRows+=lines.size()-1;v.note=std::move(lines);
 }
 constexpr double extra=4.05,minRow=6.65,header=8.35;
 const double edgeY=1.4,panelTop=13.,plotGap=4.,gridTitle=8.95;
 const double reserve=panelTop+plotGap+gridTitle+header+.85;
 const int n=int(visits.size());
 int rows=12;
 while(rows>std::max(n,6)&&h-reserve-double(rows)*minRow-extra*extraRows<74.)--rows;
 const double room=h-reserve-extra*extraRows;
 if(room-rows*minRow<74.)
  return fail(issue,L"기록표에 넣을 메모가 길어요. 높이를 늘리거나 다음 쪽에 나누어 기록하세요.");
 const double rowStep=std::clamp((room-90.)/rows,minRow,8.65);
 const double plotH=(room-rows*rowStep)*.50;
 const double tableTop=panelTop+plotH*2.+plotGap;
 const double gridY=tableTop+gridTitle;
 const auto phq=track(visits,0),gad=track(visits,1);
 scene.line({0.,edgeY},{w,edgeY},headerText,.85);
 if(!visits.empty()){
  auto dates=dateText(visits.front().date,true);
  if(visits.size()>1)dates+=L"   ~   "+dateText(visits.back().date,true);
  scene.text({0.,4.3,w*.54,4.8},dates,9.45,headerText,0,true);
  const auto cnt=L"PHQ-9  "+std::to_wstring(phq.count)+L"회     GAD-7  "+std::to_wstring(gad.count)+L"회";
  scene.text({w*.55,4.35,w*.45,4.8},cnt,9.,secondary,2);
 }else{
  scene.text({0.,4.2,18.,4.8},L"기록 기간",9.,secondary);
  scene.line({18.,8.2},{45.,8.2},axis,.5);
  scene.text({46.,4.4,6.,4.5},L"~",9.,secondary,1);
  scene.line({53.,8.2},{80.,8.2},axis,.5);
  scene.text({83.,4.2,w-83.,4.8},L"측정일과 총점 기록용",8.75,secondary,2);
 }
 chart(scene,visits,0,panelTop,plotH,w,rows);
 chart(scene,visits,1,panelTop+plotH+plotGap,plotH,w,rows);
 scene.text({0.,tableTop+.45,34.,5.6},L"측정 기록",10.55,headerText,0,true);
 if(!visits.empty()&&(phq.count<n||gad.count<n)){
  scene.text({34.5,tableTop+1.,w-34.5,4.65},L"세로 점선과 ‘—’는 점수 기록이 없는 날입니다.",8.3,secondary,2);
 }
 scene.rect({0.,gridY,w,header},headBg);
 scene.line({0.,gridY},{w,gridY},headerText,.75);
 const auto cell=[&](double x1,double x2,double cy,const std::wstring& label,int color,bool heavy,double pt){
  scene.text({x1+.35,cy-2.15,x2-x1-.70,4.3},label,pt,color,1,heavy);
 };
 double cy=gridY+header*.5;
 cell(0.,xDate,cy,L"회차",headerText,true,8.4);
 cell(xDate,xPhq,cy,L"측정일",headerText,true,8.9);
 cell(xPhq,xGad,cy,L"PHQ-9",petrol,true,8.8);
 cell(xGad,xMemo,cy,L"GAD-7",indigo,true,8.8);
 scene.text({xMemo+2.,cy-2.15,avail,4.3},L"메모",8.85,headerText,0,true);
 double rowY=gridY+header;
 for(int i=0;i<rows;++i){
  const Visit* v=i<n?&visits[size_t(i)]:nullptr;
  const auto noteLines=v?int(v->note.size()):0;
  const auto rowH=rowStep+std::max(noteLines-1,0)*extra;
  cy=rowY+rowH*.5;
  cell(0.,xDate,cy,std::to_wstring(i+1),secondary,false,8.35);
  if(v){
   cell(xDate,xPhq,cy,dateText(v->date,true),ink,false,8.9);
   for(int k=0;k<2;++k){
    const auto value=v->score[k];
    cell(k?xGad:xPhq,k?xMemo:xGad,cy,value?std::to_wstring(*value):L"—",value?(k?indigo:petrol):secondary,bool(value),9.15);
   }
   for(int j=0;j<noteLines;++j)
    scene.text({xMemo+2.,cy+(j-.5*(noteLines-1))*extra-2.,avail,4.},v->note[size_t(j)],notePt,ink);
  }
  rowY+=rowH;
  scene.line({0.,rowY},{w,rowY},i+1==rows?headerText:hair,i+1==rows?.75:.5);
 }
 for(double x:{xDate,xPhq,xGad,xMemo})scene.line({x,gridY+header},{x,rowY},hair,.4);
 return !scene.overflow||fail(issue,L"한 쪽에 표시할 기록이 너무 많습니다.");
}
}
