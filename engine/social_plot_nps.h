#pragma once
#include "social_plot_api.h"
#include <numeric>

namespace SocialPlot::Nps {
// Bain & Company's NPS scoring: exclude no valid scores from the denominator.
// Part names describe the response category, not a benchmark or prognosis.
// https://www.netpromotersystem.com/about/measuring-your-net-promoter-score
struct Result{
 std::array<int64_t,11> count{};
 std::array<int64_t,3> groups{};
 int64_t total=0;
 double score=0.0;
 double share(size_t i)const{return 100.0*double(groups.at(i))/double(total);}
};
inline bool evaluate(const Spec& s,Result& result,Issue& e){
 if(s.rows.size()!=11)
  return fail(e,L"추천 점수 0부터 10까지 11개 행을 넣어 주세요. 응답이 없었던 점수에는 0을 입력하세요.");
 Result draft;
 std::array<bool,11> found{};
 for(size_t k=0;k<s.rows.size();++k){
  const auto& row=s.rows[k];
  if(row.size()!=2)return fail(e,L"추천 점수와 응답 수를 각각 입력하세요.",int(k),0);
  const auto key=parseNumber(row[0]);
  if(!key||key.value<0.0||key.value>10.0||key.value!=std::trunc(key.value))
   return fail(e,L"추천 점수는 0부터 10 사이의 정수입니다.",int(k),0);
  const auto i=size_t(key.value);
  if(found[i])return fail(e,L"이미 입력한 추천 점수입니다. 점수 하나당 한 행만 사용하세요.",int(k),0);
  found[i]=true;
  const auto n=parseNumber(row[1]);
  if(!n||n.value<0.0||n.value!=std::trunc(n.value))
   return fail(e,L"응답 수에는 0 이상의 정수를 입력하세요. 응답이 없었다면 0을 넣으세요.",int(k),1);
  draft.count[i]=int64_t(n.value);
  draft.groups[i<=6?0:i<=8?1:2]+=draft.count[i];
  draft.total+=draft.count[i];
 }
 if(draft.total==0)return fail(e,L"응답 수의 합계가 0이어서 NPS를 계산할 수 없습니다.");
 draft.score=100.0*double(draft.groups[2]-draft.groups[0])/double(draft.total);
 result=draft;e={};return true;
}
inline std::wstring counts(int64_t a){
 auto s=std::to_wstring(a);
 for(size_t i=s.size();i>3;){i-=3;s.insert(i,1,L',');}
 return s;
}
inline std::wstring oneDecimal(double n,bool signedValue=false){
 const int64_t r=std::llround(std::abs(n)*10.0);
 if(!r)return L"0";
 auto s=std::to_wstring(r/10);
 if(r%10){s+=L'.';s+=wchar_t(L'0'+r%10);}
 if(n<0.0)s.insert(s.begin(),L'\u2212');
 else if(signedValue)s.insert(s.begin(),L'+');
 return s;
}
inline double measure(std::wstring_view s,double pt){
 double em=0.0;
 for(auto c:s){
  if(c==L' '||c==L'.'||c==L',')em+=.32;
  else if(c>=0x2e80)em+=1.035;
  else if(c==L'%'||c==L'M'||c==L'W')em+=.87;
  else em+=.65;
 }
 return pt*.3528*em;
}
inline double fitSize(std::wstring_view s,double w,double h,double pt,double minimum=7.4){
 if(s.empty())return pt;
 const double ink=measure(s,1.0);if(w<=.75||h<=1.||ink<=0.)return 0.;
 const double size=std::min({pt,(w-.75)/ink,(h-.25)/.407});
 return size>=minimum?size:0.0;
}
inline bool label(Scene&d,Rect q,std::wstring text,double size,int color,int align,bool bold=false,double minPt=7.35){
 if(text.empty())return true;
 auto pt=fitSize(text,q.w,q.h,size,minPt);
 if(pt<=0.0||q.w<=0.||q.h<=0.)return false;
 return d.text(q,std::move(text),pt,color,align,bold);
}
inline std::array<int,3> groupInk(Mode m){
 if(m==Mode::Mono)return {0x606060,0xc9c9c9,0x333333};
 return {0xb46d56,0xbfcbcc,0x2b796d};
}
inline constexpr Pattern texture[]{Pattern::ReverseDiagonal,Pattern::Dots,Pattern::Solid};
inline const wchar_t* const captions[]={L"비추천 0–6",L"중립 7–8",L"추천 9–10"};
inline std::wstring mixValue(const Result&r,size_t i){
 return counts(r.groups[i])+L"명 · "+oneDecimal(r.share(i))+L"%";
}
// Meter, composition strip and headings share one left and right edge.
// Preserve a fixed vertical rhythm: increasing the chart block height does not
// push the title away from the metric or the metric away from its own scale.
inline bool columnLegend(double width,const std::array<std::wstring,3>& shares){
 if(width<87.)return false;
 const double usable=width/3.-7.0;
 for(size_t i=0;i<3;i++)
  if(!fitSize(captions[i],usable,4.2,8.6,8.2)||!fitSize(shares[i],usable,4.15,8.35,8.15))
   return false;
 return true;
}
inline double bodyHeight(bool columns,bool axisCaption){
 return (columns?48.3:53.0)+(axisCaption?4.7:0.);
}
inline double preferredBodyHeight(const Spec& s,double width){
 std::array<std::wstring,3> shares{};Result r;Issue e;
 if(evaluate(s,r,e))for(size_t i=0;i<3;i++)shares[i]=mixValue(r,i);
 return bodyHeight(columnLegend(width,shares),!s.xLabel.empty())+1.25;
}
inline bool build(const Spec& s,Frame f,Scene& d,Issue& e){
 if(s.kind!=Kind::Nps)return fail(e,L"NPS 차트의 종류를 확인하세요.");
 Result r;if(!evaluate(s,r,e))return false;
 if(!std::isfinite(f.w+f.h)||f.w<51.)
  return fail(e,L"점수와 응답 구성을 표시하려면 차트 내부 너비가 51mm 이상이어야 합니다.");
 std::array<std::wstring,3> shares{};
 for(size_t i=0;i<3;i++)shares[i]=mixValue(r,i);
 const bool wide=columnLegend(f.w,shares);
 const bool axisCaption=!s.xLabel.empty();
 const double axisRow=axisCaption?4.7:0.;
 const double minH=bodyHeight(wide,axisCaption);
 if(f.h+.000001<minH)
  return fail(e,L"NPS 점수와 응답 구성을 함께 표시할 수 있도록 차트 높이를 늘려 주세요.");

 const double left=0.,right=f.w,zero=f.w*.5;
 const double half=zero-2.0,top=.55;
 // Keep both metrics in a common band directly above the scale.
 d.line({zero,top+1.0},{zero,top+13.5},0xa5bab9,.62);
 const double metric=top+3.82;
 const auto score=oneDecimal(r.score,true),valid=counts(r.total)+L"명";
 if(!label(d,{left,top,half,4.1},L"NPS",8.65,muted,1,true)||
    !label(d,{right-half,top,half,4.1},L"유효 응답",8.65,muted,1,true)||
    !label(d,{left,metric,half,10.4},score,24.5,ink,1,true,17.2)||
    !label(d,{right-half,metric,half,10.4},valid,20.2,ink,1,true,8.5))
  return fail(e,L"NPS 점수와 응답 수를 표시하도록 차트 너비를 늘려 주세요.");

 const double track=19.25,th=2.9;
 const int cool=d.mode==Mode::Mono?0xb4b4b4:0xc1ded6,
           warm=d.mode==Mode::Mono?0xdadada:0xecd0c4;
 // The two halves indicate the sign; neither is a performance band.
 d.rect({left,track,zero-left,th},warm);
 d.rect({zero,track,right-zero,th},cool);
 d.line({zero,track-.9},{zero,track+th+.9},axis,.58);
 const double mark=left+(r.score+100.)*.005*(right-left);
 d.line({mark,track-.11},{mark,track+th+.22},ink,.94);
 // At extremes translate the triangle base inside the frame, preserving the
 // apex (the exact score) rather than clipping or moving the actual pointer.
 const double tip=std::clamp(mark,left+1.64,right-1.64);
 d.polygon({{tip-1.64,track-2.68},{tip+1.64,track-2.68},{mark,track-.10}},ink);
 constexpr int ticks[5]={-100,-50,0,50,100};
 for(size_t i=0;i<5;i++){
  if(f.w<76.0&&i%2)continue;
  const double x=left+(ticks[i]+100.)*.005*(right-left);
  if(i!=2)d.line({x,track+th},{x,track+th+.66},axis,.46);
  const auto t=oneDecimal(ticks[i],true);
  const double tw=i==0||i==4?12.8:12.2;
  const double tx=i==0?left:i==4?right-tw:x-tw*.5;
  const int align=i==0?0:i==4?2:1;
  if(!label(d,{tx,track+th+1.2,tw,4.25},t,8.0,muted,align,i==2))
   return fail(e,L"NPS 눈금을 표시할 수 있도록 차트 너비를 늘려 주세요.");
 }
 if(axisCaption&&!label(d,{left,27.6,right-left,4.25},s.xLabel,8.1,muted,2))
  return fail(e,L"축 설명을 표시하도록 차트 너비를 늘려 주세요.");

 const double heading=29.7+axisRow;
 const auto group=groupInk(d.mode);
 if(!label(d,{left,heading,right-left,4.45},s.yLabel.empty()?L"응답 구성":s.yLabel,9.05,ink,0,true))
  return fail(e,L"응답 구성 제목을 표시하도록 차트 너비를 늘려 주세요.");
 const double strip=heading+4.92,sh=3.65;
 double x=left;int64_t prefix=0;
 std::array<double,3> centres{},widths{};
 bool aligned=wide;
 for(size_t i=0;i<3;i++){
  prefix+=r.groups[i];
  const double end=left+(right-left)*double(prefix)/double(r.total);
  if(end-x>.000001)d.rect({x,strip,end-x,sh},group[i],paper,.50,texture[i]);
  centres[i]=(x+end)*.5;
  widths[i]=std::max(measure(captions[i],8.6)+4.7,measure(shares[i],8.35))+1.8;
  if(widths[i]>end-x-2.)aligned=false;
  x=end;
 }
 const double ly=strip+sh+1.27;
 for(size_t i=0;i<3;i++){
  if(wide){
   // If one share is zero or too narrow, every group gets an equal
   // legend column. The strip itself always retains exact proportions.
   const double cell=(right-left)/3.;
   const double cx=aligned?centres[i]:left+(i+.5)*cell;
   const double tw=std::min(cell-5.2,measure(captions[i],8.6)+1.1);
   const double xx=cx-(tw+4.55)*.5;
   const double valueW=std::min(cell-1.,widths[i]);
   if(!aligned&&i)d.line({left+i*cell,ly+.55},{left+i*cell,ly+7.7},0xc3d1d0,.5);
   d.rect({xx,ly+.95,3.12,2.30},group[i],axis,.36,texture[i]);
   if(!label(d,{xx+4.55,ly,tw,4.2},captions[i],8.6,ink,1,true)||
      !label(d,{cx-valueW*.5,ly+3.98,valueW,4.15},shares[i],8.35,muted,1))
    return fail(e,L"응답 그룹과 값이 함께 보이도록 차트 너비를 늘려 주세요.");
  }else{
   // Compact widths use three rows, with labels and right-aligned values on
   // the same baseline. No label shrinks to make room for another.
   constexpr double key=4.68,space=1.7;
   const double y=ly+4.36*i;
   const double capW=measure(captions[i],8.35)+1.05;
   const double tail=left+key+capW+space;
   d.rect({left,y+.95,3.17,2.30},group[i],axis,.36,texture[i]);
   if(!label(d,{left+key,y,capW,4.22},captions[i],8.35,ink,0,true)||
      !label(d,{tail,y,right-tail,4.22},shares[i],8.25,muted,2))
    return fail(e,L"응답 그룹과 값이 함께 보이도록 차트 너비를 늘려 주세요.");
  }
 }
 return !d.overflow||fail(e,L"NPS 차트의 표시 요소가 너무 많습니다.");
}
}
