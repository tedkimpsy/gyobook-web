#pragma once
#include "social_plot_api.h"
#include <iomanip>
#include <numeric>
namespace SocialPlot::Encoding {
inline std::wstring trim(std::wstring_view s){
 auto space=[](wchar_t c){return c==L' '||c==L'\t'||c==L'\n'||c==L'\r'||c==0xa0||c==0x3000;};
 while(!s.empty()&&space(s.front()))s.remove_prefix(1);
 while(!s.empty()&&space(s.back()))s.remove_suffix(1);
 return std::wstring(s);
}
inline std::wstring_view cell(const std::vector<std::wstring>& r,size_t i){return i<r.size()?std::wstring_view(r[i]):std::wstring_view{};}
inline int find(const std::vector<std::wstring>& v,const std::wstring& key){
 auto it=std::find(v.begin(),v.end(),key);return it==v.end()?-1:int(it-v.begin());
}
inline int add(std::vector<std::wstring>&v,const std::wstring& s){int i=find(v,s);if(i>=0)return i;v.push_back(s);return int(v.size())-1;}
inline std::wstring val(double d){
 if(std::abs(d)<1.e-12)d=0.;
 std::wostringstream o;o.imbue(std::locale::classic());o<<std::setprecision(6)<<d;return o.str();
}
inline double approx(std::wstring_view text,double font){
 double width=0.;
 for(wchar_t c:text)width+=font*.35278*(c>=0x2e80?1.0:c==L' '?.36:.62);
 return width;
}
inline std::wstring compact(double value,int digits=6){
 if(value==0.)return L"0";
 std::wostringstream o;o.imbue(std::locale::classic());o<<std::setprecision(digits)<<value;
 auto result=o.str();
 const auto e=result.find(L'e');
 if(e!=std::wstring::npos){
  auto i=e+1;
  if(result[i]==L'+')result.erase(i,1);
  if(result[i]==L'-')++i;
  while(i+1<result.size()&&result[i]==L'0')result.erase(i,1);
 }
 return result;
}
inline std::wstring numberLabel(double value,double width,double font){
 // Preserve magnitude. Do not cut digits off or add ellipsis to a numeric axis.
 for(int sig=6;sig>=2;--sig){
  auto raw=compact(value,sig);
  if(approx(raw,font)<=width-.25)return raw;
 }
 return L"";
}
inline std::wstring clip(std::wstring_view text,double width,double font){
 double total=0.;size_t i=0;
 for(;i<text.size();++i){wchar_t c=text[i];double ch=font*.35278*(c>=0x2e80?1.0:c==L' '? .36:.62);
  if(total+ch>width-.6)break;total+=ch;
 }
 if(i==text.size())return std::wstring(text);
 if(i==0)return L"…";
 if(i>1)--i;
 // Preserve Unicode surrogate pairs in labels and don't place the final
 // ellipsis inside a partially copied supplementary character.
 if(i<text.size()&&i>0&&text[i]>=0xdc00&&text[i]<=0xdfff)--i;
 return std::wstring(text.substr(0,i))+L"…";
}
inline bool note(Scene& scene,Frame f,double y,std::wstring_view message,double font=7.6,int color=muted){
 return scene.text({0.,y,f.w,3.9},clip(message,f.w,font),font,color);
}
inline int mix(int a,int b,double t){
 t=std::clamp(t,0.,1.);int out=0;
 for(int s:{16,8,0})out|=int(std::lround((1.-t)*((a>>s)&255)+t*((b>>s)&255)))<<s;
 return out;
}
inline double xpos(Rect r,Range scale,double v){return scale.at(v,r.x,r.right());}
inline double ypos(Rect r,Range scale,double v){return scale.at(v,r.bottom(),r.y);}
inline bool frame(Frame f,double w,double h,Issue& e){
 return (std::isfinite(f.w)&&std::isfinite(f.h)&&f.w>=w&&f.h>=h)||
 fail(e,L"축과 값을 읽을 수 있도록 차트 영역을 넓혀 주세요.");
}
inline std::vector<double> ticks(Range range,int preferred){
 if(!range.valid())return {};
 const double span=range.hi-range.lo;
 preferred=std::clamp(preferred,2,6);
 const double rough=span/preferred;
 if(rough<1e-280||rough>1e280)return {range.lo,range.hi};
 const double unit=std::pow(10.,std::floor(std::log10(rough)));
 const double d=rough/unit;
 const double step=(d<=1.?1.:d<=2.?2.:d<=2.5?2.5:d<=5.?5.:10.)*unit;
 std::vector<double> out;
 const double begin=std::ceil(range.lo/step-1e-8);
 for(int i=0;i<9;++i){
  double v=(begin+i)*step;
  if(v>range.hi+span*1e-8)break;
  if(v>=range.lo-span*1e-8)out.push_back(std::clamp(v,range.lo,range.hi));
 }
 if(out.size()<2){out.clear();out.push_back(range.lo);out.push_back(range.hi);}
 return out;
}
inline double yRail(Range range,Frame f,int divisions=4){
 double widest=0.;
 for(double v:ticks(range,divisions))widest=std::max(widest,approx(compact(v),7.65));
 return std::clamp(widest+2.65,9.2,std::min(25.,f.w*.37));
}
inline void axisY(Scene& s,Rect p,Range range,std::wstring_view units,int divisions=4,bool lowerAtTop=false,const std::vector<double>& explicitTicks={}){
 if(!units.empty())s.text({0.,p.y-6.5,p.w+p.x,4.15},clip(units,p.w+p.x,8.1),8.1,ink,0,true);
 divisions=std::min(divisions,std::max(2,int(p.h/6.25)));
 const auto places=explicitTicks.empty()?ticks(range,divisions):explicitTicks;
 std::wstring prior;
 for(double v:places){
  const double y=lowerAtTop?range.at(v,p.y,p.bottom()):ypos(p,range,v);
  const bool zero=range.lo<0.&&range.hi>0.&&std::abs(v)<(range.hi-range.lo)*1.e-8;
  if(p.bottom()-y>.12)s.line({p.x,y},{p.right(),y},zero?axis:rule,zero?.60:.39,zero);
  auto t=numberLabel(v,p.x-1.7,7.65);
  if(!t.empty()&&t!=prior){s.text({0.,y-1.9,p.x-1.7,3.8},t,7.65,muted,2);prior=std::move(t);}
 }
 s.line({p.x,p.bottom()},{p.right(),p.bottom()},axis,.57);
 s.line({p.x,p.y},{p.x,p.bottom()},axis,.47);
}
inline void axisY(Scene& s,Rect p,Range range,std::wstring_view units,int divisions,const std::vector<double>& explicitTicks){
 axisY(s,p,range,units,divisions,false,explicitTicks);
}
inline void axisX(Scene& s,Rect p,Range range,std::wstring_view units,int divisions=4){
 divisions=std::clamp(std::min(divisions,int(p.w/11.5)),2,5);
 const auto places=ticks(range,divisions);
 double edge=-1e6;
 std::wstring prior;
 for(double v:places){
  const double xx=xpos(p,range,v);
  const double w=std::max(7.4,std::min(20.,p.w/divisions));
  const double x=std::clamp(xx-w*.5,0.,p.right()+4.0-w);
  if(x<edge+.36)continue;
  auto t=numberLabel(v,w,7.65);
  if(t.empty()||t==prior)continue;
  s.line({xx,p.bottom()},{xx,p.bottom()+1.0},axis,.45);
  s.text({x,p.bottom()+2.16,w,3.72},t,7.65,muted,1);
  edge=x+w;prior=std::move(t);
 }
 if(!units.empty())s.text({p.x,p.bottom()+6.2,p.w,4.0},clip(units,p.w,8.1),8.1,ink,2,true);
}
inline void timeTicks(Scene& s,Rect p,const std::vector<std::wstring>& labels,const std::vector<double>& coords,std::wstring_view units){
 const size_t n=coords.size();if(!n)return;
 const size_t count=std::min(n,size_t(std::max(2.,std::floor(p.w/11.5)+1.)));
 struct Tick{size_t i;double x,w;std::wstring s;};
 auto build=[&](size_t i,double slot){
  const double maxRight=p.right()+3.5;
  const double w=std::clamp(approx(labels[i],7.5)+1.,4.0,std::max(4.,slot));
  const double start=std::clamp(coords[i]-w*.5,0.,maxRight-w);
  return Tick{i,start,w,clip(labels[i],w,7.5)};
 };
 const double slot=std::min(23.,p.w/std::max<size_t>(1,count-1));
 std::vector<Tick> ticks;
 ticks.push_back(build(0,slot));
 if(n>1){
  auto tail=build(n-1,slot);
  if(tail.x>=ticks.front().x+ticks.front().w+.75){
   for(size_t k=1;k+1<count;++k){
    size_t i=size_t(std::lround(double(k)*(n-1)/(count-1)));
    auto candidate=build(i,slot);
    if(i>ticks.back().i&&candidate.x>=ticks.back().x+ticks.back().w+.75&&candidate.x+candidate.w+.75<=tail.x)
     ticks.push_back(std::move(candidate));
   }
   ticks.push_back(std::move(tail));
  }else if(!labels.empty()&&coords.back()-coords.front()>.32*p.w){
   // Exceptional close footprints: shorten both via fixed adjacent slots.
   ticks.clear();ticks.push_back(build(0,p.w*.34));tail=build(n-1,p.w*.34);
   if(tail.x>=ticks.front().x+ticks.front().w+.4)ticks.push_back(std::move(tail));
  }
 }
 for(auto& q:ticks){
  const double xx=coords[q.i];
  s.line({xx,p.bottom()},{xx,p.bottom()+.9},axis,.45);
  s.text({q.x,p.bottom()+2.16,q.w,3.72},q.s,7.5,muted,1);
 }
 if(!units.empty())s.text({p.x,p.bottom()+6.2,p.w,4.0},clip(units,p.w,8.1),8.1,ink,2,true);
}
inline void point(Scene& s,Pt c,double d,int color,size_t form=0,bool plain=false){
 int stroke=plain?color:paper;
 if(form%4==0)s.ellipse({c.x-d*.5,c.y-d*.5,d,d},color,stroke,.35);
 else if(form%4==1)s.rect({c.x-d*.42,c.y-d*.42,d*.84,d*.84},color,stroke,.35);
 else if(form%4==2)s.polygon({{c.x,c.y-d*.61},{c.x+d*.61,c.y},{c.x,c.y+d*.61},{c.x-d*.61,c.y}},color,stroke,.35);
 else s.polygon({{c.x,c.y-d*.57},{c.x+d*.55,c.y+d*.45},{c.x-d*.55,c.y+d*.45}},color,stroke,.35);
}
inline int legendColumns(Frame f){return f.w>=115.?4:f.w>=78.?3:2;}
inline double rings(Frame f,size_t entries){return entries?std::ceil(double(entries)/legendColumns(f))*4.8:0.;}
inline void legend(Scene& s,Frame f,double y,const std::vector<std::wstring>& tags,bool points=false,bool swatches=false,bool trace=false){
 const int k=legendColumns(f);const double w=f.w/k;
 for(size_t i=0;i<tags.size();++i){
  const double a=(i%k)*w,b=y+(i/k)*4.8;const auto color=s.tone(i);
  if(trace||(!points&&!swatches))s.line({a+.35,b+1.9},{a+4.95,b+1.9},color,1.0,s.mode==Mode::Mono&&i%2);
  if(points)point(s,{a+(trace?2.65:2.1),b+1.9},2.,color,i);
  else if(swatches)s.rect({a+.45,b+.95,4.1,1.8},color,color,.48);
  s.text({a+6.2,b,w-6.7,3.8},clip(tags[i],w-6.7,7.65),7.65,ink);
 }
}
}


