#pragma once
#include "social_plot_api.h"
#include <numeric>
#include <iomanip>
#include <cwctype>

namespace SocialPlot::CompareTools {
inline constexpr double pi=3.14159265358979323846;
inline bool space(wchar_t c){return std::iswspace(c)||c==L'\u3000'||c==L'\u00a0';}
inline std::wstring trim(std::wstring_view x){
 while(!x.empty()&&space(x.front()))x.remove_prefix(1);
 while(!x.empty()&&space(x.back()))x.remove_suffix(1);
 return std::wstring(x);
}
inline std::wstring format(double x,int places=5){
 if(x==0.)return L"0";
 std::wostringstream s;s.imbue(std::locale::classic());s<<std::setprecision(places)<<std::defaultfloat<<x;
 auto out=s.str();
 if(!out.empty()&&out.front()==L'-')out.front()=L'\u2212';
 return out;
}
inline std::wstring percent(double v){return format(v,4)+L"%";}
inline std::wstring signedValue(double v){
 if(v==0.)return L"0";
 return (v>0.?L"+":L"")+format(v);
}
inline Pattern pattern(size_t i){return static_cast<Pattern>(i%4);}
inline double visualSpace(const Spec&s,double fallback){
 const auto n=parseNumber(option(s,L"spacing_mm"));
 return n?std::clamp(n.value,0.,8.):fallback;
}
inline std::wstring_view labelMode(const Spec&s){return option(s,L"labels",L"auto");}
inline std::wstring_view quantityMode(const Spec&s){return option(s,L"value_format",L"both");}
inline bool verticalMode(const Spec&s){return option(s,L"orientation",L"horizontal")==L"vertical";}
inline bool sample(const Spec&s,size_t r,size_t c,double& v,Issue& e,bool nonnegative=false){
 if(r>=s.rows.size()||c>=s.rows[r].size())return fail(e,L"숫자를 입력해 주세요.",int(r),int(c));
 auto n=parseNumber(s.rows[r][c]);
 if(n.state==NumberState::Missing)return fail(e,L"빈칸입니다. 0을 뜻한다면 숫자 0을 입력해 주세요.",int(r),int(c));
 if(!n)return fail(e,L"유한한 숫자를 입력해 주세요.",int(r),int(c));
 if(nonnegative&&n.value<0.)return fail(e,L"이 차트에는 0 이상의 값이 필요합니다.",int(r),int(c));
 v=n.value;return true;
}
inline bool titleCell(const Spec& s,size_t r,size_t c,std::wstring& text,Issue& e){
 if(r<s.rows.size()&&c<s.rows[r].size())text=trim(s.rows[r][c]);
 if(text.empty())return fail(e,L"이름을 입력해 주세요.",int(r),int(c));
 return true;
}
// Estimate only for reserving side rails. Native text is still emitted as text.
inline double glyphUnits(wchar_t c){
 if(space(c))return .29;
 if(c>0x2e7f)return 1.;
 if(c==L'I'||c==L'1'||c==L'i'||c==L'l'||c==L'.')return .34;
 if(c==L'M'||c==L'W')return .82;
 return .55;
}
inline double widthOf(std::wstring_view text,double size){
 double em=0.;for(auto c:text)em+=glyphUnits(c);return em*size*.3528;
}
inline std::vector<std::wstring> lines(std::wstring_view t,double width,double pt){
 std::vector<std::wstring> out;
 size_t pos=0;
 while(pos<t.size()){
  double used=0.;size_t next=pos,soft=pos;
  while(next<t.size()&&t[next]!=L'\n'){
   auto d=glyphUnits(t[next])*pt*.3528;
   if(used+d>width&&next>pos)break;
   used+=d;
   if(space(t[next]))soft=next;
   ++next;
  }
  if(next<t.size()&&t[next]!=L'\n'&&soft>pos)next=soft;
  if(next==pos)++next;
  auto row=trim(t.substr(pos,next-pos));if(!row.empty())out.push_back(std::move(row));
  pos=next;while(pos<t.size()&&space(t[pos]))++pos;
 }
 return out;
}
inline bool label(Scene& d,Rect box,std::wstring_view text,double pt=8.65,int color=ink,int align=0,bool bold=false){
 if(text.empty())return true;
 const double pitch=pt*.38+1.05;
 auto ls=lines(text,box.w-.4,pt);
 if(ls.empty())return true;
 if(double(ls.size())*pitch>box.h+.35)return false;
 double y=box.y+std::max(0.,(box.h-ls.size()*pitch)*.5);
 for(auto& l:ls){
  if(y+pitch>box.bottom()+.351)return false;
  d.text({box.x,y,box.w,pitch},std::move(l),pt,color,align,bold);
  y+=pitch;
 }
 return true;
}
inline bool labelFits(std::wstring_view text,double w,double h,double pt=8.65){
 return lines(text,w-.4,pt).size()*(pt*.38+1.05)<=h+.35;
}
inline std::wstring seriesName(const Spec&s,size_t i,const wchar_t* prefix=L"계열 "){
 const auto n=std::to_wstring(i+1);
 for(auto pre:{L"series",L"series.",L"series_"}){auto p=trim(option(s,pre+n));if(!p.empty())return p;}
 return prefix+n;
}
inline std::vector<std::wstring> names(const Spec&s,size_t n,const wchar_t* prefix=L"계열 "){
 std::vector<std::wstring> out;
 for(size_t j=0;j<n;j++)out.push_back(seriesName(s,j,prefix));
 return out;
}
inline double mixRatio(double value,double left,double right,double lo,double hi){
 return lo<hi?left+(value-lo)/(hi-lo)*(right-left):left;
}
struct Ticks {Range r;double step=1.;};
inline Ticks ticks(double lo,double hi,int target=4){
 if(lo==0.&&hi==0.)return {{0.,1.},.25};
 if(!(std::isfinite(lo)&&std::isfinite(hi)&&hi>lo)){
  auto r=expanded(lo,hi);lo=r.lo;hi=r.hi;
 }
 auto delta=(hi-lo)/target;
 auto p=std::pow(10.,std::floor(std::log10(delta)));
 const auto f=delta/p;auto st=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p;
 if(!(st>0.&&std::isfinite(st)))return {{lo,hi},(hi-lo)/4};
 double a=std::floor(lo/st+1e-10)*st,b=std::ceil(hi/st-1e-10)*st;
 if(!(a<b)){a=lo;b=hi;}
 return {{a,b},st};
}
// Keep the same numeric axis and rules. At tight widths elide only colliding
// tick *labels*, preferring endpoints and zero, not measured values.
inline void axisH(Scene& d,Ticks t,Rect p,double canvasW,bool pct=false){
 d.line({p.x,p.bottom()},{p.right(),p.bottom()},axis,.53);
 struct TickLabel{double position,from,w,value;std::wstring text;bool visible=false;};
 std::vector<TickLabel> labels;
 for(int i=0;i<14;i++){
  auto v=t.r.lo+i*t.step;if(v>t.r.hi+t.step*1e-5)break;
  if(std::abs(v)<t.step*1e-10)v=0.;
  const double x=t.r.at(v,p.x,p.right());
  auto cap=pct?percent(v):format(v);
  const double w=std::min(canvasW,std::clamp(widthOf(cap,7.85)+2.0,5.1,27.));
  labels.push_back({x,std::clamp(x-w*.5,0.,canvasW-w),w,v,std::move(cap)});
  d.line({x,p.y},{x,p.bottom()},v==0.?axis:rule,v==0.?.58:.36);
 }
 auto use=[&](TickLabel& label){
  if(label.visible)return;
  for(const auto& other:labels)if(other.visible&&label.from<other.from+other.w+1.1&&
      label.from+label.w+1.1>other.from)return;
  label.visible=true;
 };
 if(!labels.empty()){
  use(labels.front());use(labels.back());
  for(auto& z:labels)if(z.value==0.)use(z);
  for(auto& z:labels)use(z);
 }
 for(auto& z:labels)if(z.visible){
  d.line({z.position,p.bottom()},{z.position,p.bottom()+.85},axis,.42);
  d.text({z.from,p.bottom()+1.65,z.w,4.26},std::move(z.text),7.85,muted,1);
 }
}
inline void dot(Scene&d,Pt p,double size,int fill,int edge=-1,double stroke=.56){
 d.ellipse({p.x-size*.5,p.y-size*.5,size,size},fill,edge,stroke);
}
inline void mark(Scene&d,Pt p,double size,int i,int color,bool hollow=false){
 const double h=size*.5;auto fill=hollow?paper:color;
 if(i%4==0)dot(d,p,size,fill,color);
 else if(i%4==1)d.rect({p.x-h,p.y-h,size,size},fill,color,.54);
 else if(i%4==2)d.polygon({{p.x,p.y-h},{p.x+h,p.y},{p.x,p.y+h},{p.x-h,p.y}},fill,color,.58);
 else d.polygon({{p.x,p.y-h},{p.x+h,p.y+h},{p.x-h,p.y+h}},fill,color,.57);
}
enum class Key{Block,Marker,Pair};
inline double legend(const std::vector<std::wstring>& names,Rect top,Scene& d,Key key=Key::Block){
 if(names.empty())return 0.;
 constexpr double h=5.0,indent=6.3,gap=4.2;
 double x=top.x,y=top.y,nextY=0.;
 for(size_t i=0;i<names.size();i++){
  const auto c=d.tone(i);
  const double want=widthOf(names[i],8.3)+indent+gap+1.55;
  const double cell=std::min(want,top.w);
  if(x>top.x+.01&&x+cell>top.right()+.001){x=top.x;y=nextY;}
  const double labelW=std::max(6.,cell-indent-gap);
  const double lh=std::max(h,lines(names[i],labelW-.4,8.3).size()*(8.3*.38+1.05));
  if(key==Key::Pair)dot(d,{x+2.,y+lh*.5},i?2.25:2.85,i?c:paper,c,.78);
  else if(key==Key::Marker)mark(d,{x+2.,y+lh*.5},2.45,int(i),c,i%2==0);
  else d.rect({x,y+lh*.5-1.22,4.4,2.44},c,axis,.40,pattern(i));
  label(d,{x+indent,y,labelW,lh},names[i],8.3,ink);
  x+=cell;nextY=std::max(nextY,y+lh+1.20);
 }
 return nextY-top.y;
}
inline bool bulletLegend(Scene&d,Rect at,bool vertical){
 constexpr double pairW=30.;
 if(at.w<pairW||at.h<4.15)return false;
 const double cy=at.y+at.h*.5;
 if(vertical){
  d.rect({at.x+1.,cy-1.42,2.10,2.84},d.tone(0));
  d.line({at.x+13.4,cy},{at.x+17.00,cy},ink,1.10);
 }else{
  d.rect({at.x,cy-.84,4.35,1.68},d.tone(0));
  d.line({at.x+15.2,cy-1.67},{at.x+15.2,cy+1.67},ink,1.10);
 }
 label(d,{at.x+5.9,at.y,6.7,at.h},L"실제",8.25,muted);
 label(d,{at.x+18.5,at.y,10.4,at.h},L"목표",8.25,muted);
 return true;
}
inline Range boundsFor(const std::vector<std::vector<double>>& v,bool sums=false){
 double lo=0.,hi=0.;
 for(const auto& row:v){
  double a=0.,b=0.;
  for(double n:row){
   if(sums){if(n<0.)a+=n;else b+=n;}
   else{a=std::min(a,n);b=std::max(b,n);}
  }
  lo=std::min(a,lo);hi=std::max(b,hi);
 }
 return {lo,hi};
}
struct Table{
 std::vector<std::wstring> rowNames;
 std::vector<std::vector<double>> data;
 size_t cols=0;
};
inline bool readMatrix(const Spec&s,Table&t,Issue&e,size_t minCol,size_t maxCol,bool positive=false){
 if(s.rows.empty())return fail(e,L"차트를 그리려면 데이터 행을 한 줄 이상 입력해 주세요.");
 const auto count=s.rows[0].size();
 if(count<minCol+1||count>maxCol+1)
  return fail(e,L"항목 이름 다음에 "+std::to_wstring(minCol)+
    (minCol==maxCol?L"개 값을 입력해 주세요.":L"–"+std::to_wstring(maxCol)+L"개 값을 입력해 주세요."));
 t.cols=count-1;
 std::map<std::wstring,bool> seen;
 for(size_t r=0;r<s.rows.size();r++){
  if(s.rows[r].size()!=count)return fail(e,L"모든 행의 열 수가 같아야 합니다.",int(r));
  std::wstring cap;if(!titleCell(s,r,0,cap,e))return false;
  if(!seen.emplace(cap,true).second)return fail(e,L"같은 항목 이름이 두 번 입력되었습니다.",int(r),0);
  std::vector<double> row(t.cols);
  for(size_t j=0;j<t.cols;j++)if(!sample(s,r,j+1,row[j],e,positive))return false;
  t.rowNames.push_back(std::move(cap));t.data.push_back(std::move(row));
 }
 return true;
}
inline Pt polar(Pt p,double r,double a){return {p.x+r*std::cos(a),p.y+r*std::sin(a)};}
}
