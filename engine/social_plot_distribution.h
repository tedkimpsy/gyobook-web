#pragma once
#include "social_plot_api.h"
#include "social_distribution_stats.h"
#include <iomanip>

namespace SocialPlot::Distribution {
using Num=SocialDistStats::Values;
namespace Stats=SocialDistStats;
struct Group{
 std::wstring name;
 Num data;
};
struct Bounds{
 double l,t,r,b;
 double w()const{return r-l;}double h()const{return b-t;}
};
inline std::wstring tidy(std::wstring_view s){
 while(!s.empty()&&(s.front()==L' '||s.front()==L'\u3000'||s.front()==L'\t'))s.remove_prefix(1);
 while(!s.empty()&&(s.back()==L' '||s.back()==L'\u3000'||s.back()==L'\t'))s.remove_suffix(1);
 return std::wstring(s);
}
inline bool autoOption(std::wstring_view s){return s.empty()||s==L"auto"||s==L"자동";}
inline bool grouped(const Spec& s,std::vector<Group>& out,int& missing,Issue& error,bool single=false){
 std::map<std::wstring,size_t> by;
 const size_t ncols=single?1:2;
 for(size_t i=0;i<s.rows.size();++i){
  const auto& row=s.rows[i];
  if(row.size()!=ncols)return fail(error,single?L"값 열 하나가 필요합니다.":L"집단과 값, 두 열이 필요합니다.",int(i),0);
  const auto number=parseNumber(row[ncols-1]);
  if(number.state==NumberState::Invalid)return fail(error,L"유한한 숫자를 입력하거나 결측으로 남겨 두세요.",int(i),int(ncols-1));
  auto name=single?std::wstring(L"전체"):tidy(row[0]);
  if(number.state==NumberState::Missing){
   if(!name.empty()&&!single||!tidy(row[ncols-1]).empty())++missing;
   continue;
  }
  if(name.empty())name=L"전체";
  auto [p,fresh]=by.emplace(name,out.size());
  if(fresh)out.push_back({name,{}});
  if(out.size()>8)return fail(error,L"한 차트에는 집단을 8개까지 넣을 수 있어요. 차트를 나누어 비교하세요.",int(i),0);
  out[p->second].data.push_back(number.value);
 }
 if(out.empty())return fail(error,L"그릴 수 있는 관측값이 없습니다.");
 for(auto& g:out)std::sort(g.data.begin(),g.data.end());
 return true;
}
inline std::wstring fmt(double x,int precision=4){
 if(x==0.)return L"0";
 std::wostringstream o;o.imbue(std::locale::classic());o<<std::setprecision(precision)<<x;
 auto s=o.str();if(!s.empty()&&s[0]==L'-')s[0]=L'−';
 return s;
}
inline uint32_t scalar(std::wstring_view s,size_t& i){
 uint32_t c=static_cast<uint32_t>(s[i++]);
 if(c>=0xd800&&c<=0xdbff&&i<s.size()){
  const auto d=static_cast<uint32_t>(s[i]);
  if(d>=0xdc00&&d<=0xdfff){++i;c=0x10000+((c-0xd800)<<10)+(d-0xdc00);}
 }
 return c;
}
inline bool extending(uint32_t c){
 return (c>=0x300&&c<=0x36f)||(c>=0xfe00&&c<=0xfe0f)||(c>=0x1f3fb&&c<=0x1f3ff)
      ||(c>=0xe0100&&c<=0xe01ef)||(c>=0x1160&&c<=0x11ff);
}
inline double scalarEm(uint32_t c){
 if(c==L' '||c==0xa0)return .34;
 if(c==L'.'||c==L','||c==L':'||c==L'i'||c==L'l'||c==L'!')return .36;
 if(c==L'%'||c==L'W'||c==L'M')return .94;
 if(c==L'-'||c==0x2212)return .66;
 if(c>=L'A'&&c<=L'Z')return .70;
 return c<128?.63:1.;
}
inline double glyphUnit(std::wstring_view s,size_t& i){
 const auto c0=scalar(s,i);double w=scalarEm(c0);
 while(i<s.size()){
  auto q=i;const auto c=scalar(s,q);
  if(extending(c)){i=q;continue;}
  if(c==0x200d&&q<s.size()){w=std::max(w,scalarEm(scalar(s,q)));i=q;continue;}
  if(c0>=0x1f1e6&&c0<=0x1f1ff&&c>=0x1f1e6&&c<=0x1f1ff){i=q;break;}
  break;
 }
 return w;
}
inline double emWidth(std::wstring_view s){
 double w=0.;for(size_t i=0;i<s.size();)w+=glyphUnit(s,i);
 return w;
}
inline double labelWidth(std::wstring_view s,double pt){return emWidth(s)*pt*25.4/72.;}
inline std::wstring abbreviated(std::wstring_view s,double width,double pt,size_t id=0){
 if(labelWidth(s,pt)+.3<=width)return std::wstring(s);
 const auto prefix=id?std::to_wstring(id)+L" ":std::wstring();
 const auto limit=width/(pt*25.4/72.);
 auto out=prefix;double used=emWidth(prefix);
 for(size_t i=0;i<s.size();){
  const size_t begin=i;const double u=glyphUnit(s,i);
  if(used+u+1.12>limit)break;
  used+=u;out.append(s.substr(begin,i-begin));
 }
 while(!out.empty()&&out.back()==L' ')out.pop_back();
 return out+L"…";
}
inline double axisPt(Frame f){return f.w<76.?7.25:9.;}
inline bool footer(Scene& sc,Frame f,std::wstring note){
 if(note.empty())return true;
 const double pt=f.w<80.?7.15:8.5;
 double room=f.w-2.;
 std::wstring line;double em=0.,limit=room/(pt*25.4/72.)*.98;
 int row=0;
 size_t i=0;
 while(i<note.size()){
  size_t j=note.find(L' ',i);if(j==std::wstring::npos)j=note.size();
  auto word=note.substr(i,j-i);
  double cost=0.;for(auto ch:word)cost+=ch>127?1.:.64;
  if(!line.empty()&&em+cost+.4>limit&&row==0){
   sc.text({1.,f.h-6.4,room,3.20},line,pt,muted);
   line.clear();em=0.;++row;
  }
  if(!line.empty()){line+=L" ";em+=.4;}
  line+=word;em+=cost;i=j+1;
 }
 return sc.text({1.,f.h-(row?3.2:4.3),room,3.20},abbreviated(line,room,pt),pt,muted);
}
inline std::wstring omission(int missing){
 return missing?L"  ·  결측 "+std::to_wstring(missing)+L" 제외":L"";
}
inline std::wstring sizeLabel(size_t n){return L"n="+std::to_wstring(n);}
inline std::wstring axisName(const std::wstring& custom,const wchar_t* fallback){
 auto r=tidy(custom);
 return r.empty()?std::wstring(fallback):r;
}
inline void axisCaption(Scene& s,std::wstring title,double x,double y,double width,double pt,int align=0){
 s.text({x,y,width,3.65},abbreviated(title,width,pt),pt,muted,align);
}
inline std::wstring measure(const Spec& spec){
 if(!tidy(spec.xLabel).empty())return tidy(spec.xLabel);
 // Use a unit supplied in parentheses in the title. Explicit axes win.
 auto pos=spec.title.rfind(L" (");
 if(pos!=std::wstring::npos&&pos>0){
  auto suffix=spec.title.substr(pos);
  for(auto unit:{L" (분)",L" (초)",L" (시간)",L" (점)",L" (명)",L" (회)",L" (일)",L" (%)",L" (원)",L" (kg)",L" (cm)"})
   if(suffix==unit)return spec.title;
 }
 return L"관측값";
}
inline std::wstring summary(const Group& g){
 return L"중앙값 "+fmt(Stats::quantile(g.data,.5),6)+L"  ·  "+sizeLabel(g.data.size());
}
inline Range normRange(double lo,double hi){
 const auto p=Stats::inflate(lo,hi);return {p.left,p.right};
}
inline Range rangeOf(const std::vector<Group>& g){
 double lo=Stats::largeUnit,hi=-Stats::largeUnit;
 for(const auto& one:g){lo=std::min(lo,one.data.front());hi=std::max(hi,one.data.back());}
 return normRange(lo,hi);
}
inline double topNice(double maxVal,bool integer){
 if(!std::isfinite(maxVal)||maxVal<=0.)return 1.;
 const double target=maxVal/4.;
 const double unit=std::pow(10.,std::floor(std::log10(target)));
 const double q=target/unit;
 double step=(q<=1.?1.:q<=2.?2.:q<=2.5?2.5:q<=5.?5.:10.)*unit;
 if(integer)step=std::max(1.,std::ceil(step-1e-9));
 return std::ceil(maxVal/step-1e-9)*step;
}
inline Num majorTicks(Range r,double width,bool percent=false){
 if(percent)return {0.,25.,50.,75.,100.};
 const double target=(r.hi-r.lo)/(width<80.?3.:7.);
 if(target<=0.||!std::isfinite(target))return {};
 const double unit=std::pow(10.,std::floor(std::log10(target)));
 const double q=target/unit;
 const double step=(q<=1.?1.:q<=2.?2.:q<=2.5?2.5:q<=5.?5.:10.)*unit;
 const double start=std::ceil(r.lo/step-1e-10)*step;
 Num ticks;
 for(int j=0;j<10;j++){
  const double x=start+j*step;
  if(x>r.hi+step*1e-10)break;
  if(x>=r.lo-step*1e-10)ticks.push_back(std::abs(x)<step*1e-10?0.:std::clamp(x,r.lo,r.hi));
 }
 if(ticks.size()<2)return {r.lo,r.hi};
 return ticks;
}
inline std::vector<std::wstring> tickWords(const Num& ticks,bool percent){
 std::vector<std::wstring> words;
 // Preserve distinct tick values on a highly concentrated but large offset.
 for(int precision=4;precision<=17;++precision){
  words.clear();for(auto v:ticks)words.push_back(fmt(v,precision)+(percent?L"%":L""));
  if(std::adjacent_find(words.begin(),words.end())==words.end())break;
 }
 return words;
}
inline void axisBottom(Scene& s,Frame f,const Bounds& b,Range xr,std::wstring label,bool pct=false,const Num* edges=nullptr){
 const auto pt=axisPt(f);
 const auto values=edges?*edges:majorTicks(xr,f.w,pct);
 const auto names=tickWords(values,pct);
 struct Label{double x,w,pt;bool put=false;};
 std::vector<Label> occupied;
 for(size_t j=0;j<names.size();++j){
  const double x=xr.at(values[j],b.l,b.r);
  double fs=pt,w=labelWidth(names[j],fs)+.55;
  if(w>b.w()*.59){fs=std::max(6.5,fs*b.w()*.59/w);w=labelWidth(names[j],fs)+.55;}
  occupied.push_back({std::clamp(x-w*.5,.25,std::max(.25,f.w-.25-w)),w,fs});
 }
 auto add=[&](size_t i){
  if(i>=occupied.size()||occupied[i].put)return;
  auto& a=occupied[i];
  for(const auto& e:occupied)if(e.put&&a.x<e.x+e.w+.85&&a.x+a.w+.85>e.x)return;
  a.put=true;
 };
 // When a narrow plot uses unusually long values (e.g. close to
 // 10^12), let its two edge labels use the page margins instead of
 // losing a range anchor. Ordinary labels retain centred placement.
 if(occupied.size()>1){
  auto& a=occupied.front();auto& b=occupied.back();
  const double collision=std::max(0.,a.x+a.w+.9-b.x);
  const double head=std::max(0.,a.x-.25),tail=std::max(0.,f.w-.25-b.x-b.w);
  const double back=std::min(head,collision*.5),forward=std::min(tail,collision-back);
  a.x-=back+std::min(head-back,collision-back-forward);b.x+=forward;
 }
 // Outer anchors and a zero label first. Omit crowded intermediates without
 // replacing a quantitative tick value with an ambiguous ellipsis.
 if(!occupied.empty()){add(0);add(occupied.size()-1);}
 for(size_t j=0;j<values.size();++j)if(values[j]==0.)add(j);
 for(size_t j=0;j<values.size();++j)add(j);
 s.line({b.l,b.b},{b.r,b.b},axis,.54);
 for(size_t j=0;j<values.size();++j){
  const double x=xr.at(values[j],b.l,b.r);
  const auto& a=occupied[j];
  s.line({x,b.b},{x,b.b+(a.put?.8:.47)},axis,a.put?.42:.35);
  if(a.put)s.text({a.x,b.b+1.2,a.w,3.75},names[j],a.pt,muted,1);
 }
 axisCaption(s,std::move(label),1.5,b.b+5.3,f.w-3.,pt,2);
}
inline Num yValues(Range yr,bool count){
 if(yr.lo==0.&&yr.hi>0.&&yr.hi!=100.){
  for(int n:{4,5,3,2}){
   double step=yr.hi/n;
   if(count&&step!=std::round(step))continue;
   double m=step/std::pow(10.,std::floor(std::log10(step)));
   if(std::abs(m-std::round(m))>1e-8)continue;
   Num a;for(int i=0;i<=n;++i)a.push_back(step*i);
   return a;
  }
 }
 Num values;
 const int ticks=count&&yr.hi<=4.?int(yr.hi)+1:5;
 for(int i=0;i<std::max(ticks,2);++i){
  const double val=yr.lo+(yr.hi-yr.lo)*i/double(std::max(ticks,2)-1);
  if(!count||std::abs(val-std::round(val))<=1e-7)values.push_back(val);
 }
 return values;
}
inline double yGutter(Frame f,double preferred,const Num& values,bool percent=false,double pt=0.){
 if(pt<=0.)pt=axisPt(f);
 double w=0.;for(const auto& text:tickWords(values,percent))w=std::max(w,labelWidth(text,pt));
 return std::max(preferred,std::min(f.w*.45,w+2.05));
}
inline double numericPt(std::wstring_view word,double w,double nom){
 return std::min(nom,std::max(6.,(w-.25)*72./(std::max(1.,emWidth(word))*25.4)));
}
inline void yGrid(Scene& s,Frame f,const Bounds& p,Range yr,bool count=false,bool percent=false){
 const auto pt=axisPt(f);
 const auto ticks=yValues(yr,count);
 const auto words=tickWords(ticks,percent);
 for(size_t i=0;i<ticks.size();++i){
  const double y=p.b-p.h()*yr.norm(ticks[i]);
  s.line({p.l,y},{p.r,y},i?rule:axis,i?.35:.55);
  s.text({0.,y-1.30,p.l-1.7,3.2},words[i],numericPt(words[i],p.l-1.7,pt),muted,2);
 }
 s.line({p.l,p.t},{p.l,p.b},axis,.42);
}
inline double categoryGutter(Frame f,const std::vector<Group>& groups,double numeric=0.){
 const auto pt=axisPt(f);double text=0.;
 for(const auto& g:groups)text=std::max(text,labelWidth(g.name,pt));
 return std::max(numeric,std::clamp(text+3.05,10.5,std::min(33.,f.w*.29)));
}
inline void category(Scene& s,Frame f,const Group& g,size_t id,double left,double cy){
 const double pt=axisPt(f),w=left-2.3;
 s.text({.45,cy-1.6,w,3.5},abbreviated(g.name,w,pt,id),pt,ink,2,true);
}
inline void groupDetails(Scene& s,Frame f,const Group& g,size_t id,double left,double cy,double lane){
 const auto info=summary(g);
 if(lane<10.||labelWidth(info,8.)>left-2.7){category(s,f,g,id,left,cy);return;}
 category(s,f,g,id,left,cy-2.35);
 s.text({.45,cy+.5,left-2.3,3.7},info,8.,muted,2);
}
inline double detailMargin(Frame f,const std::vector<Group>& groups){
 double w=categoryGutter(f,groups);
 if(f.w>=114.)for(auto& g:groups)w=std::max(w,std::min(43.,labelWidth(summary(g),8.)+3.4));
 return w;
}
inline void xGrid(Scene& s,Frame f,const Bounds& p,Range xr){
 s.line({p.l,p.t},{p.l,p.b},axis,.45);
 for(double a:majorTicks(xr,f.w)){
  double x=xr.at(a,p.l,p.r);
  if(x>p.l+.01)s.line({x,p.t},{x,p.b},rule,.33);
 }
}
inline int lineInk(const Scene& p,size_t id){
 // Avoid light-on-white gray paths; distinguish series with stroke patterns
 // also, rather than relying on close gray tones.
 return p.mode==Mode::Mono?int(0x232323+0x151515*(id%4)):p.tone(id);
}
inline int pastel(int c,double q=.18){
 const auto channel=[&](int s){return int(255.+((c>>s&255)-255.)*q+.5);};
 return (channel(16)<<16)|(channel(8)<<8)|channel(0);
}
inline Pattern hatch(size_t j){
 constexpr Pattern marks[]={Pattern::Solid,Pattern::Diagonal,Pattern::ReverseDiagonal,Pattern::Dots};
 return marks[j%4];
}
inline double dist(Pt a,Pt b){return std::hypot(b.x-a.x,b.y-a.y);}
inline double perpendicular(Pt t,Pt a,Pt b){
 const double dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
 if(len<1e-16)return dist(t,a);
 const double v=std::clamp(((t.x-a.x)*dx+(t.y-a.y)*dy)/len,0.,1.);
 return dist(t,{a.x+v*dx,a.y+v*dy});
}
// Deterministic drawing compression only. The original observations and
// Gini statistic are never simplified. Keep higher-curvature peaks first.
inline std::vector<Pt> compact(const std::vector<Pt>& p,size_t cap=109,double tolerance=.033){
 if(p.size()<=2)return p;
 std::vector<size_t> selected{0,p.size()-1};
 while(selected.size()<cap){
  double best=tolerance;size_t pos=0,insert=0;
  for(size_t j=1;j<selected.size();++j)
   for(size_t k=selected[j-1]+1;k<selected[j];++k){
    const double e=perpendicular(p[k],p[selected[j-1]],p[selected[j]]);
    if(e>best){best=e;pos=k;insert=j;}
   }
  if(!insert)break;
  selected.insert(selected.begin()+insert,pos);
 }
 std::vector<Pt> result;result.reserve(selected.size());
 for(auto i:selected)result.push_back(p[i]);
 return result;
}
inline void curve(Scene& s,const std::vector<Pt>& raw,size_t id,double stroke=1.28){
 const auto p=compact(raw);
 if(p.size()<2)return;
 if(id%4==0){s.polyline(p,lineInk(s,id),stroke);return;}
 constexpr double lengths[][2]={{6.,0.},{2.35,1.30},{.70,.83},{4.10,1.15}};
 const auto& dash=lengths[id%4];
 size_t phase=0;double remain=dash[0];
 for(size_t j=1;j<p.size();++j){
  const auto a=p[j-1],b=p[j];const auto len=dist(a,b);
  if(len<.00001)continue;
  double start=0.;
  while(start<len-.000001){
   const double next=std::min(len,start+remain);
   if(!phase&&next-start>.008){
    auto at=[&](double x){return Pt{a.x+(b.x-a.x)*x/len,a.y+(b.y-a.y)*x/len};};
    s.line(at(start),at(next),lineInk(s,id),stroke);
   }
   remain-=next-start;start=next;
   if(remain<=.000001){phase=1-phase;remain=dash[phase];}
  }
 }
}
inline double legendSpace(Frame f,size_t n){const size_t per=f.w<97.?3:4;return 4.4*double((n+per-1)/per);}
inline void legend(Scene& s,Frame f,const std::vector<Group>& v,double y){
 const auto pt=axisPt(f);
 const size_t ncol=std::min(v.size(),size_t(f.w<97.?3:4));
 const double cap=(f.w-2.)/ncol;
 double x=1.;
 for(size_t j=0;j<v.size();++j){
  if(j%ncol==0)x=1.;
  const double yy=y+double(j/ncol)*4.4;
  const double w=std::min(cap,std::max(14.,labelWidth(v[j].name,pt)+8.8));
  if(j%4==0)s.line({x,yy+2.},{x+4.6,yy+2.},lineInk(s,j),1.24);
  else curve(s,{{x,yy+2.},{x+4.8,yy+2.}},j);
  s.text({x+5.7,yy,w-7.0,3.8},abbreviated(v[j].name,w-7.0,pt,j+1),pt,ink);
  x+=w;
 }
}
inline Num partCounts(const Stats::Histogram& h,const Num& sorted,bool density){
 Stats::Histogram group=h;std::fill(group.count.begin(),group.count.end(),0.);
 for(auto point:sorted){
  const auto k=std::clamp(std::upper_bound(group.edges.begin(),group.edges.end(),point)-group.edges.begin()-1,
     std::ptrdiff_t(0),std::ptrdiff_t(group.count.size()-1));
  ++group.count[size_t(k)];
 }
 return Stats::histogramHeights(group,density);
}
inline bool histogram(const Spec& spec,Frame f,Scene& s,Issue& error){
 Stats::Histogram h;std::vector<Group> groups;std::vector<Num> bins;int missing=0;
 const auto input=option(spec,L"input",L"raw"),quantity=option(spec,L"scale",L"count");
 if(quantity!=L"count"&&quantity!=L"density")return fail(error,L"세로축은 빈도 또는 확률밀도로 표시할 수 있어요.");
 bool density=quantity==L"density";
 std::wstring hint;
 if(input==L"bins"){
  std::vector<std::array<double,3>> rows;bool uneven=false;
  for(size_t r=0;r<spec.rows.size();++r){
   const auto& row=spec.rows[r];if(row.size()!=3)return fail(error,L"구간 하한, 상한, 빈도 세 열이 필요합니다.",int(r),0);
   if(std::all_of(row.begin(),row.end(),[](const auto& v){return tidy(v).empty();}))continue;
   std::array<double,3> v{};
   for(size_t c=0;c<3;++c){const auto a=parseNumber(row[c]);if(!a)return fail(error,L"구간과 빈도를 숫자로 채워 주세요.",int(r),int(c));v[c]=a.value;}
   if(v[1]<=v[0])return fail(error,L"구간 상한은 하한보다 커야 합니다.",int(r),1);
   if(v[2]<0.||v[2]!=std::round(v[2])||v[2]>1e9)return fail(error,L"빈도는 0~10억의 정수입니다.",int(r),2);
   if(!rows.empty()){
    if(std::abs(v[0]-rows.back()[1])>Stats::nearestUnit(v[0]))
     return fail(error,L"윗줄 상한과 다음 줄 하한이 일치하도록 구간을 입력하세요.",int(r),0);
    const double a=v[1]-v[0],b=rows.front()[1]-rows.front()[0];
    uneven|=std::abs(a-b)>std::max(a,b)*1e-8;
   }
   rows.push_back(v);
  }
  if(!Stats::countedHistogram(rows,h))return fail(error,L"연속 구간 1~80개와 양수인 빈도 합계가 필요합니다.");
  density|=uneven;
  groups.push_back({L"사전 집계",{}});
  bins.push_back(Stats::histogramHeights(h,density));
  hint=L"사전 집계  ·  총 "+fmt(std::accumulate(h.count.begin(),h.count.end(),0.),10)+L"건";
  if(uneven)hint+=L"  ·  막대 면적과 빈도가 비례";
 }else if(input==L"raw"){
  if(!grouped(spec,groups,missing,error))return false;
  Num pooled;for(const auto& g:groups)pooled.insert(pooled.end(),g.data.begin(),g.data.end());
  std::sort(pooled.begin(),pooled.end());
  int count=0;
  auto wanted=option(spec,L"bins",L"auto");
  if(!autoOption(wanted)){
   const auto n=parseNumber(wanted);
   if(!n||n.value<2.||n.value>80.||n.value!=std::round(n.value))
    return fail(error,L"구간 수는 자동 또는 2~80 사이의 정수입니다.");
   count=int(n.value);
  }
  if(!Stats::makeHistogram(pooled,count,h))return fail(error,L"입력값을 서로 다른 구간 경계로 나눌 수 없어요. 구간 수를 줄여 주세요.");
  // Round automatic widths for integer observations only. Keep the pooled
  // lower bound, cover the maximum and retain the inclusive final edge.
  if(!count&&!h.constant&&std::all_of(pooled.begin(),pooled.end(),[](double x){return x==std::floor(x);})){
   const double width=std::ceil((pooled.back()-pooled.front())/h.count.size());
   size_t m=size_t(std::ceil((pooled.back()-pooled.front())/width));
   h.edges.resize(m+1);for(size_t i=0;i<=m;i++)h.edges[i]=pooled.front()+i*width;
   h.count.resize(m);h.count=partCounts(h,pooled,false);
  }
  for(const auto& g:groups)bins.push_back(partCounts(h,g.data,density));
  hint=L"원관측값  ·  "+sizeLabel(pooled.size())+L"  ·  "+std::to_wstring(h.count.size())+L"구간  ·  폭 "+fmt((h.edges.back()-h.edges.front())/h.count.size())+omission(missing);
  if(!h.constant&&f.w>=115.)hint+=L"  ·  하한 포함, 상한 제외(마지막 상한 포함)";
  if(h.constant)hint=L"원관측값  ·  "+sizeLabel(pooled.size())+L"  ·  관측값 모두 동일"+omission(missing);
 }else return fail(error,L"원관측값과 사전 집계 구간 중 하나를 선택하세요.");
 double high=0.;for(const auto& b:bins)high=std::max(high,*std::max_element(b.begin(),b.end()));
 const double maxY=topNice(high,!density);
 const auto vertical=groups.size()==1?yValues({0.,maxY},!density):Num{0.,maxY};
 const double axisLeft=yGutter(f,f.w<85.?12.:16.,vertical,false,groups.size()>1?7.:0.);
 const double groupCount=double(groups.size());
 const double minPane=groups.size()>1?10.:19.;
 const double floorGap=groups.size()>1?2.:0.;
 // Keep a true facet boundary in print and in the small wizard preview.
 // At the old minimum, keep the left-side labels without shrinking panes
 // or duplicating the bottom scale text at each boundary.
 const double spare=f.h-22.5-groupCount*minPane-(groupCount-1.)*floorGap;
 const bool above=groups.size()>1&&spare+1e-8>=3.8+3.*(groupCount-1.);
 const double left=groups.size()==1||above?axisLeft:categoryGutter(f,groups,axisLeft),right=f.w-3.;
 const Bounds total{left,above?9.8:6.,right,f.h-16.5};
 const double gap=groups.size()>1?std::clamp((total.h()-groupCount*minPane)/(groupCount-1.),floorGap,10.2):0.;
 const double lane=(total.h()-(groupCount-1.)*gap)/groupCount;
 if(lane+1e-8<minPane) return fail(error,L"히스토그램을 읽을 수 있도록 높이를 늘리거나 비교 집단 수를 줄여 주세요.");
 const Range xr{h.edges.front(),h.edges.back()};
 std::wstring yName=density?L"확률밀도":axisName(spec.yLabel,L"빈도");
 axisCaption(s,std::move(yName),.5,0.,f.w-1.,axisPt(f));
 for(size_t k=0;k<groups.size();++k){
  const double yt=total.t+k*(lane+gap);
  Bounds p{left,yt,right,yt+lane};
  if(groups.size()==1)yGrid(s,f,p,{0.,maxY},!density);
  else{
   for(int j=0;j<3;++j)s.line({p.l,p.b-p.h()*j/2.},{p.r,p.b-p.h()*j/2.},j?rule:axis,j?.35:.48);
   s.line({p.l,p.t},{p.l,p.b},axis,.42);
   const auto ceiling=fmt(maxY);
   s.text({0.,p.t-1.32,p.l-1.7,3.5},ceiling,numericPt(ceiling,p.l-1.7,8.),muted,2);
   if(above&&lane>15.&& (density||maxY==2.*std::floor(maxY/2.))){
    const auto mid=fmt(maxY*.5);
    s.text({0.,p.t+lane*.5-1.32,p.l-1.7,3.5},mid,numericPt(mid,p.l-1.7,8.),muted,2);
   }
   if(above)s.text({p.l+.12,p.t-4.6,p.w()-.24,3.55},abbreviated(groups[k].name+L"    "+sizeLabel(groups[k].data.size()),p.w()-.24,axisPt(f),k+1),axisPt(f),ink,0,true);
   else category(s,f,groups[k],k+1,p.l,p.t+p.h()*.5);
   // Same count scale in every panel, but only the final panel owns the
   // shared x axis. Repeating a zero next to the next maximum adds no scale.
   if(k+1==groups.size())s.text({0.,p.b-1.25,p.l-1.7,3.3},L"0",7.,muted,2);
  }
  for(size_t j=0;j<h.count.size();++j){
   const double x=xr.at(h.edges[j],left,right),w=xr.at(h.edges[j+1],left,right)-x;
   const double height=p.h()*bins[k][j]/maxY;
   // Strong print-safe bin boundaries, without altering interval edges or heights.
   if(height>0.)s.rect({x,p.b-height,w,height},s.tone(k),paper,w>=2.0?.85:.5,hatch(k));
   auto value=fmt(bins[k][j],density?4:12);
   const double fs=axisPt(f)+.5;
   if(w>labelWidth(value,fs)+2.&&h.count.size()<=30){
    const double tw=labelWidth(value,fs)+1.6;
    if(height>=5.4)s.onFill({x+(w-tw)*.5,p.b-height*.5-2.2,tw,4.4},value,fs,s.tone(k));
    else if(p.h()-height>5.)s.text({x,p.b-height-4.9,w,4.4},value,fs,ink,1,true);
   }
  }
 }
 axisBottom(s,f,total,xr,measure(spec),false,&h.edges);
 return footer(s,f,std::move(hint));
}
inline bool kernelBuild(const Spec& spec,Frame f,Scene& s,Issue& error){
 std::vector<Group> groups;int missing=0;
 if(!grouped(spec,groups,missing,error))return false;
 std::vector<Num> x;size_t n=0;for(const auto& g:groups){x.push_back(g.data);n+=g.data.size();}
 double requested=0.;
 auto opt=option(spec,L"bandwidth",L"auto");
 if(!autoOption(opt)){
  auto a=parseNumber(opt);if(!a||a.value<=0.)return fail(error,L"대역폭은 자동 또는 0보다 큰 숫자입니다.");
  requested=a.value;
 }
 Stats::Kernel k;
 if(!Stats::kde(x,requested,k))return fail(error,L"값의 범위에 비해 대역폭이 너무 작습니다. 대역폭을 늘려 주세요.");
 // Keep the existing estimate and bandwidth. Clip only the display of an
 // explicitly nonnegative KDE; negative entered data always stays visible.
 const bool clipAtZero=spec.kind==Kind::KDE&&option(spec,L"nonnegative_axis")==L"1"&&k.x.front()<0.&&
  std::all_of(groups.begin(),groups.end(),[](const auto& g){return g.data.front()>=0.;});
 const Range xr{clipAtZero?0.:k.x.front(),k.x.back()};
 const auto count=std::count(k.degenerate.begin(),k.degenerate.end(),true);
 auto hint=L"가우시안 KDE  ·  공통 대역폭 "+fmt(k.bandwidth)+L"  ·  "+sizeLabel(n)+omission(missing);
 if(f.w>=135.){
  auto lo=groups.front().data.front(),hi=groups.front().data.back();
  for(const auto& g:groups){lo=std::min(lo,g.data.front());hi=std::max(hi,g.data.back());}
  hint+=L"  ·  관측 범위 "+fmt(lo,6)+L"~"+fmt(hi,6);
 }
 if(spec.kind==Kind::KDE){
  const double lg=groups.size()>1?legendSpace(f,groups.size()):0.;
  const double maxY=topNice(k.peak,false);
  const double top=6.+lg,bottom=f.h-16.6;
  const auto separation=lg>0.?std::clamp(bottom-top-16.,0.,1.65):0.;
  const Bounds p{yGutter(f,f.w<78.?14.:18.,yValues({0.,maxY},false)),top+separation,f.w-3.5,bottom};
  if(p.h()+1e-8<16.)return fail(error,L"밀도 플롯의 높이를 늘려 주세요.");
  axisCaption(s,axisName(spec.yLabel,L"확률밀도"),.5,0.,f.w-1.,axisPt(f));
  if(lg>0.){
   auto labels=groups;
   if(f.w>=132.&&groups.size()<=2)for(auto& g:labels)g.name+=L"   "+summary(g);
   else for(auto& g:labels)g.name+=L"  "+sizeLabel(g.data.size());
   legend(s,f,labels,4.25);
  }else if(f.w>=110.)hint+=L"  ·  중앙값 "+fmt(Stats::quantile(groups[0].data,.5),6);
  yGrid(s,f,p,{0.,maxY});
  const size_t first=clipAtZero?size_t(std::lower_bound(k.x.begin(),k.x.end(),0.)-k.x.begin()):0;
  for(size_t i=0;i<groups.size();++i){
   std::vector<Pt> pts;pts.reserve(k.x.size());
   if(first&&first<k.x.size()&&k.x[first]>0.){
    const double weight=-k.x[first-1]/(k.x[first]-k.x[first-1]);
    const double density=k.y[i][first-1]*(1.-weight)+k.y[i][first]*weight;
    pts.push_back({p.l,p.b-p.h()*density/maxY});
   }
   for(size_t j=first;j<k.x.size();++j)pts.push_back({xr.at(k.x[j],p.l,p.r),p.b-p.h()*k.y[i][j]/maxY});
   if(groups.size()==1){
    auto path=compact(pts);
    path.push_back({p.r,p.b});path.push_back({p.l,p.b});
    s.polygon(path,pastel(s.tone(i),.16));
   }
   curve(s,pts,i);
  }
  axisBottom(s,f,p,xr,measure(spec));
  if(count)hint+=L"  ·  동일값 집단도 설정 대역폭으로 표시";
  return footer(s,f,std::move(hint));
 }
 const double left=detailMargin(f,groups);
 const Bounds p{left,spec.yLabel.empty()?4.8:6.6,f.w-3.,f.h-16.3};
 const bool violin=spec.kind==Kind::Violin;
 const double overlap=.32,laneCount=groups.size()+(violin?0.:overlap);
 // A dedicated gap keeps the last ridge from becoming a second x-axis.
 const double separation=violin?0.:std::clamp(p.h()-6.4*laneCount,0.,2.9);
 const double lane=(p.h()-separation)/laneCount;
 if(lane+1e-8<6.4)return fail(error,L"집단 이름과 분포가 겹치지 않도록 높이를 늘리거나 집단을 나누어 주세요.");
 xGrid(s,f,p,xr);
 if(!spec.yLabel.empty())axisCaption(s,spec.yLabel,.5,0.,f.w-1.,axisPt(f));
 for(size_t i=0;i<groups.size();++i){
  const double center=violin?p.t+(i+.52)*lane:p.t+(i+1.+overlap)*lane;
  const int edge=lineInk(s,i);
  const int fill=pastel(s.tone(i),s.mode==Mode::Color?.24:.30);
  groupDetails(s,f,groups[i],i+1,left,violin?center:center-lane*.43,lane);
  Stats::Box b;if(!Stats::box(groups[i].data,b))return fail(error,L"집단의 분포를 계산할 수 없습니다.");
  if(!violin&&(i+1<groups.size()||separation>.22))s.line({p.l,center},{p.r,center},axis,.44);
  if(k.degenerate[i]){
   const auto x0=xr.at(b.median,p.l,p.r);
   s.ellipse({x0-.75,center-.75,1.5,1.5},edge,paper,.43);
   continue;
  }
  const double height=lane*(violin?.355:1.+overlap);
  std::vector<Pt> high;
  for(size_t j=0;j<k.x.size();++j)high.push_back({xr.at(k.x[j],p.l,p.r),center-height*k.y[i][j]/k.peak});
  auto path=compact(high);
  if(violin){auto lower=path;
   for(auto a=lower.rbegin();a!=lower.rend();++a)path.push_back({a->x,center*2.-a->y});
  }else{path.push_back({p.r,center});path.push_back({p.l,center});}
  if(violin)s.polygon(path,fill,edge,.65);
  else{
   s.polygon(path,fill);
   s.polyline(compact(high),edge,.74);
  }
  if(!violin){
   const double xm=xr.at(b.median,p.l,p.r);
   s.ellipse({xm-.78,center-.78,1.56,1.56},edge,paper,.65);
  }
  if(violin){
   const double x3=xr.at(b.q3,p.l,p.r),x1=xr.at(b.q1,p.l,p.r),xm=xr.at(b.median,p.l,p.r);
   s.line({x1,center},{x3,center},edge,2.05);
   s.ellipse({xm-.63,center-.63,1.26,1.26},paper,edge,.72);
  }
 }
 axisBottom(s,f,p,xr,measure(spec));
 if(f.w>=110.)hint+=violin?L"  ·  굵은 선은 Q1~Q3, 원은 중앙값":L"  ·  점은 중앙값";
 if(count)hint+=L"  ·  동일값 집단은 점";
 return footer(s,f,std::move(hint));
}
inline bool boxplot(const Spec& spec,Frame f,Scene& s,Issue& error){
 if(option(spec,L"boxrule",L"tukey")!=L"tukey")
  return fail(error,L"수염은 사분위 범위 1.5배 이내의 실제 관측값으로 표시합니다.");
 std::vector<Group> groups;int missing=0;
 if(!grouped(spec,groups,missing,error))return false;
 auto xr=rangeOf(groups);const double dx=(xr.hi-xr.lo)*.025;xr.lo-=dx;xr.hi+=dx;
 const double left=detailMargin(f,groups);
 Bounds p{left,spec.yLabel.empty()?3.7:5.3,f.w-4.,f.h-16.4};
 const double lane=p.h()/groups.size();
 if(lane<5.4)return fail(error,L"상자그림의 높이를 늘리거나 비교 집단을 나누어 주세요.");
 if(!spec.yLabel.empty())axisCaption(s,spec.yLabel,1.,0.,f.w-2.,axisPt(f));
 xGrid(s,f,p,xr);size_t n=0,outs=0,hidden=0;
 for(size_t i=0;i<groups.size();++i){
  const auto& g=groups[i];n+=g.data.size();
  Stats::Box b;if(!Stats::box(g.data,b))return fail(error,L"사분위수를 계산할 수 없습니다.");
  outs+=b.outliers.size();
  const auto x=[&](double z){return xr.at(z,p.l,p.r);};
  const double cy=p.t+(i+.5)*lane,half=std::min(3.3,lane*.25);
  const auto tone=lineInk(s,i);const auto soft=pastel(s.tone(i),.24);
  groupDetails(s,f,g,i+1,left,cy,lane);
  s.line({x(b.low),cy},{x(b.q1),cy},tone,.63);
  s.line({x(b.q3),cy},{x(b.high),cy},tone,.63);
  for(double v:{b.low,b.high})s.line({x(v),cy-half*.56},{x(v),cy+half*.56},tone,.67);
  if(b.q3>b.q1)s.rect({x(b.q1),cy-half,x(b.q3)-x(b.q1),2.*half},soft,tone,.63,hatch(i));
  double xm=x(b.median);s.line({xm,cy-half},{xm,cy+half},tone,1.56);
  // Identical extreme observations can share x, but their multiplicity is
  // retained in the summary. Stack where room is available; no value jitter.
  std::vector<double> slots;
  const int levels=std::max(1,int(std::floor((lane-.8)/1.23)));
  for(double v:b.outliers){
   const double xx=x(v);size_t row=0;
   while(row<slots.size()&&xx-slots[row]<1.32)++row;
   if(row>=size_t(levels)){++hidden;continue;}
   if(row==slots.size())slots.push_back(xx);else slots[row]=xx;
   int level=row==0?0: int((row+1)/2)*(row%2?1:-1);
   const double y=cy+double(level)*1.16;
   s.ellipse({xx-.50,y-.50,1.,1.},paper,tone,.67);
  }
 }
 axisBottom(s,f,p,xr,measure(spec));
 return footer(s,f,L"상자: Q1~Q3  ·  수염: 1.5×IQR 이내  ·  바깥 관측값 "+std::to_wstring(outs)+L"개  ·  "+sizeLabel(n)+omission(missing)+(hidden?L"  ·  가까운 점 일부 겹침":L""));
}
inline bool lorenz(const Spec& spec,Frame f,Scene& s,Issue& error){
 std::vector<Group> v;int missing=0;
 for(size_t i=0;i<spec.rows.size();++i)if(spec.rows[i].size()==1){
  auto number=parseNumber(spec.rows[i][0]);if(number&&number.value<0.)return fail(error,L"로렌츠 곡선에는 0 이상의 값만 넣을 수 있어요.",int(i),0);
 }
 if(!grouped(spec,v,missing,error,true))return false;
 Stats::Lorenz score;
 if(!Stats::lorenz(v[0].data,score))return fail(error,L"모든 값이 0이면 로렌츠 곡선과 지니계수를 계산할 수 없어요.");
 const auto left=yGutter(f,f.w<81.?14.:17.,{0.,25.,50.,75.,100.},true);
 Bounds p{left,6.6,f.w-3.4,f.h-16.2};
 yGrid(s,f,p,{0.,100.},false,true);
 axisCaption(s,axisName(spec.yLabel,L"관측값의 누적 비율"),1.,0.,f.w-2.,axisPt(f));
 std::vector<Pt> line;line.reserve(score.people.size());
 for(size_t i=0;i<score.people.size();++i)line.push_back({p.l+p.w()*score.people[i],p.b-p.h()*score.income[i]});
 auto poly=compact(line);
 if(score.gini>.00000001)s.polygon(poly,pastel(s.tone(0),.20));
 s.line({p.l,p.b},{p.r,p.t},muted,.76,true);
 curve(s,line,0,1.45);
 if(line.size()<=25)for(size_t i=1;i+1<line.size();++i){
  auto a=line[i];
  s.ellipse({a.x-.82,a.y-.82,1.64,1.64},lineInk(s,0),paper,.5);
  auto label=fmt(score.income[i]*100.,3)+L"%";
  double w=p.w()/(line.size()-1);
  if(w>=labelWidth(label,axisPt(f))+2.8&&p.b-a.y>=6.)
   s.text({a.x+1.2,a.y+1.3,w-1.6,4.},label,axisPt(f),ink,0,true);
 }
 axisBottom(s,f,p,{0.,100.},axisName(spec.xLabel,L"누적 관측 비율"),true);
 // Keep "n" with its weight qualifier instead of stranding it on a second row.
 if(f.w<100.)return footer(s,f,L"지니계수 "+fmt(score.gini)+L" · 점선: 완전평등 · 무가중\u00a0"+sizeLabel(v[0].data.size())+omission(missing));
 return footer(s,f,L"지니계수 "+fmt(score.gini)+L"  ·  점선: 완전평등  ·  무가중 "+sizeLabel(v[0].data.size())+omission(missing));
}
inline bool build(const Spec& spec,Frame f,Scene& out,Issue& error){
 if(!std::isfinite(f.w)||!std::isfinite(f.h)||f.w<52.||f.h<43.)
  return fail(error,L"분포 그림을 넣으려면 가로 52mm, 세로 43mm 이상 필요합니다.");
 switch(spec.kind){
 case Kind::Histogram:return histogram(spec,f,out,error);
 case Kind::KDE:case Kind::Violin:case Kind::Ridgeline:return kernelBuild(spec,f,out,error);
 case Kind::BoxPlot:return boxplot(spec,f,out,error);
 case Kind::Lorenz:return lorenz(spec,f,out,error);
 default:return fail(error,L"지원하는 분포 차트를 선택하세요.");
 }
}
}
