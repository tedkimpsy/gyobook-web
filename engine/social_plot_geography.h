#pragma once
#include "social_plot_geo_geometry.h"
#include "social_plot_geo_examples.h"
#include <iterator>
namespace SocialPlot::Geography {
struct Data {vector<std::optional<double>> values;vector<vector<Pt>> events;bool actual=false;double dotValue=1.;};
inline bool readData(const Spec&s,const Map& m,Data& d,Issue& err){
 d.values.resize(m.regions.size());d.events.resize(m.regions.size());
 const bool point=s.kind==Kind::DotDensity;
 auto input=point?option(s,L"input",L"counts"):L"counts";
 if(input!=L"counts"&&input!=L"events")return fail(err,L"점의 자료 형식을 ‘지역 집계’ 또는 ‘개별 위치’로 선택하세요.");
 d.actual=input==L"events";
 if(point&&!d.actual){
  auto unit=parseNumber(option(s,L"dot_value",L"1"));
  if(!unit||unit.value<=0.)return fail(err,L"점 하나가 나타낼 수량을 양수로 입력하세요.");
  d.dotValue=unit.value;
 }
 std::set<size_t> used;
 for(size_t row=0;row<s.rows.size();++row){
  const auto& cols=s.rows[row];const size_t expected=d.actual?3:2;
  if(cols.size()!=expected)return fail(err,d.actual?L"지역 ID, 경도, 위도 열이 필요합니다.":L"지역 ID와 값 열이 필요합니다.",int(row),0);
  if(std::all_of(cols.begin(),cols.end(),[](const auto& x){return tidy(x).empty();}))continue;
  const auto key=tidy(cols[0]);auto i=m.ids.find(key);
  if(i==m.ids.end())return fail(err,L"GeoJSON과 일치하는 지역 ID가 없습니다: "+key,int(row),0);
  if(d.actual){
   const auto lon=parseNumber(cols[1]),lat=parseNumber(cols[2]);
   if(!lon||lon.value< -180.||lon.value>180.)return fail(err,L"경도를 −180~180도 범위로 입력하세요.",int(row),1);
   if(!lat||lat.value< -90.||lat.value>90.)return fail(err,L"위도를 −90~90도 범위로 입력하세요.",int(row),2);
   const auto p=m.projection({lon.value,lat.value});
   if(!inside(m.regions[i->second],p))return fail(err,L"이 좌표가 지정한 지역의 경계 안에 있지 않습니다. 경도·위도의 순서와 지역 ID를 확인하세요.",int(row),1);
   d.events[i->second].push_back(p);
  }else{
   if(!used.insert(i->second).second)return fail(err,L"같은 지역 ID의 값이 두 번 입력됐습니다: "+key,int(row),0);
   auto v=parseNumber(cols[1]);
   if(v.state==NumberState::Invalid)return fail(err,L"숫자 또는 빈칸을 입력하세요.",int(row),1);
   if(!v)continue;
   if(s.kind==Kind::Cartogram&&v.value<0.)return fail(err,L"면적을 정하는 값에는 음수를 넣을 수 없습니다.",int(row),1);
   if(point&&(v.value<0.||std::floor(v.value)!=v.value))return fail(err,L"지역별 발생 건수는 0 이상의 정수로 입력하세요.",int(row),1);
   d.values[i->second]=v.value;
  }
 }
 return true;
}
struct Fit{
 double scale=1.;
 Pt anchor{},origin{};
 Pt operator()(Pt v)const{return {origin.x+(v.x-anchor.x)*scale,origin.y-(v.y-anchor.y)*scale};}
};
inline Fit fit(const Box& b,const Rect& r){
 const auto z=std::min(r.w/b.width(),r.h/b.height());
 return {z,b.mid(),{r.x+r.w*.5,r.y+r.h*.5}};
}
inline Rect toRect(const Box& b){return {b.x0,b.y0,b.width(),b.height()};}
inline bool overlapsRect(Rect a,Rect b){
 return a.x<b.right()&&a.right()>b.x&&a.y<b.bottom()&&a.bottom()>b.y;
}
struct PaperRegion {vector<Poly> polys;Pt label{};Box bounds;};
inline bool paperShape(const Region& r,Fit f,double size,PaperRegion& out,bool& compact){
 out={};out.label=f(r.centroid);
 for(const auto& p:r.polys){
  Poly q;for(const auto& ring:p.rings){
   Ring transformed;transformed.reserve(ring.size());
   for(auto x:ring)transformed.push_back(f(add(r.centroid,mul(sub(x,r.centroid),size))));
   q.rings.push_back(std::move(transformed));
  }
  if(!vectorBudget(q.rings,compact))return false;
  q.bounds=boundsOf(q.rings[0]);out.bounds.combine(q.bounds);
  q.area=p.area*f.scale*f.scale*size*size;
  out.polys.push_back(std::move(q));
 }
 return true;
}
inline bool hasPoint(const PaperRegion& q,Pt p){return std::any_of(q.polys.begin(),q.polys.end(),[&](const auto& r){return inside(r,p,false);});}
inline Pt labelCenter(const PaperRegion& q){
 if(hasPoint(q,q.label))return q.label;
 if(q.polys.empty())return q.label;
 auto it=std::max_element(q.polys.begin(),q.polys.end(),[](auto& a,auto& b){return a.area<b.area;});
 const auto& p=*it;auto b=p.bounds;
 Pt best=b.mid();double score=1e30;
 for(int y=1;y<10;++y)for(int x=1;x<10;++x){
  Pt pick{b.x0+b.width()*x/10.,b.y0+b.height()*y/10.};
  if(inside(p,pick,false)&&distance2(pick,b.mid())<score){score=distance2(pick,b.mid());best=pick;}
 }
 return best;
}
inline bool painted(Scene& scene,const PaperRegion& region,int fill,int edge,double stroke=.52){
 for(const auto& p:region.polys)if(!scene.path(steps(p.rings),fill,edge,stroke))return false;
 return true;
}
inline bool hatch(Scene& o,const PaperRegion& s){
 for(const auto& p:s.polys){
  auto box=p.bounds;
  for(double k=box.x0+box.y0+.8;k<box.x1+box.y1;k+=2.5){
   vector<Pt> pts;
   for(const auto&r:p.rings)for(size_t j=0;j<r.size();++j){
    Pt a=r[j],b=r[(j+1)%r.size()];const double al=a.x+a.y,bl=b.x+b.y;
    if((al<=k&&k<bl)||(bl<=k&&k<al))pts.push_back(add(a,mul(sub(b,a),(k-al)/(bl-al))));
   }
   std::sort(pts.begin(),pts.end(),[](Pt a,Pt b){return a.x<b.x;});
   for(size_t j=1;j<pts.size();++j)if(distance2(pts[j-1],pts[j])>.06&&inside(p,mul(add(pts[j-1],pts[j]),.5),false))
    if(!o.line(pts[j-1],pts[j],0xbababd,.28))return false;
  }
 }
 return true;
}
inline int legendTone(int i,int n,Mode mode){
 constexpr int palette[]={0xe8f2ee,0xc5e0d7,0x9bc6b8,0x70a798,0x4a8878,0x2c6858,0x114c3e};
 constexpr int grayPalette[]={0xf4f4f4,0xd6d6d6,0xadadad,0x858585,0x5c5c5c,0x444444,0x292929};
 int index=n>1?(6*i+(n-1)/2)/(n-1):3;
 return mode==Mode::Mono?grayPalette[index]:palette[index];
}
inline int readableInk(int color){
 const auto lum=gray(color)&255;return lum<117?0xffffff:ink;
}
inline Box atScale(const Region& r,double scale){
 Box b;b.add(add(r.centroid,mul(sub({r.bounds.x0,r.bounds.y0},r.centroid),scale)));
 b.add(add(r.centroid,mul(sub({r.bounds.x1,r.bounds.y1},r.centroid),scale)));return b;
}
inline vector<double> cartogramScales(const Map& m,const Data& d){
 double sum=0.,base=0.;
 for(size_t i=0;i<m.regions.size();++i)if(d.values[i]&&*d.values[i]>0){base+=m.regions[i].area;sum+=*d.values[i];}
 vector<double> scales(m.regions.size(),0.);
 if(!(sum>0.&&base>0.))return scales;
 // Overall size is arbitrary, but relative silhouette area is exactly
 // value-proportional. One global shrink preserves this ratio and placement.
 for(size_t i=0;i<m.regions.size();++i)if(d.values[i]&&*d.values[i]>0.)scales[i]=std::sqrt(*d.values[i]*base/(sum*m.regions[i].area));
 const double pad=std::min(m.bounds.width(),m.bounds.height())*.006;
 auto clear=[&](double global){
  vector<Box> b;for(size_t i=0;i<scales.size();++i)b.push_back(atScale(m.regions[i],scales[i]*global));
  for(size_t i=0;i<scales.size();++i)if(scales[i]>0.)for(size_t j=0;j<i;++j)if(scales[j]>0.&&b[i].overlaps(b[j],-pad*.02))return false;
  return true;
 };
 double lo=0.,hi=1.;
 if(clear(hi))lo=hi;
 else for(int i=0;i<38;++i){const double a=(lo+hi)*.5;if(clear(a))lo=a;else hi=a;}
 // Leave white separation on shared borders; all factors change equally.
 for(auto& k:scales)k*=lo*.987;
 return scales;
}
// Dense maps with enclaves may scale all regions down to specks. Move only
// the foreground silhouettes, keeping the original boundaries and area ratios.
// A trial is accepted only if the displaced bounds are separated and the
// offsets stay local. Otherwise retain the centroid-locked layout.
inline Box offsetBox(Box b,Pt t){return {b.x0+t.x,b.y0+t.y,b.x1+t.x,b.y1+t.y};}
inline bool spreadCartogram(const Map&m,vector<double>& scales,vector<Pt>& offsets){
 const auto n=scales.size();if(n<3||n>40)return false;
 double fill=0.,total=0.;
 for(size_t i=0;i<n;++i)if(scales[i]>0.){total+=m.regions[i].area;fill+=m.regions[i].area*scales[i]*scales[i];}
 if(!(fill>0.)||fill>total*.065)return false;
 const double span=std::min(m.bounds.width(),m.bounds.height()),gap=span*.009;
 for(double target:{.24,.18,.13,.09,.065,.045,.03,.02,.01}){
  const double gain=std::sqrt(target*total/fill);if(gain<1.20)break;
  vector<Pt> moveBy(n);vector<Box> box;
  for(size_t i=0;i<n;++i)box.push_back(atScale(m.regions[i],scales[i]*gain));
  for(int pass=0;pass<64;++pass){
   bool moved=false;
   for(size_t i=0;i<n;++i)if(scales[i]>0.)for(size_t j=0;j<i;++j)if(scales[j]>0.){
    const auto a=offsetBox(box[i],moveBy[i]),b=offsetBox(box[j],moveBy[j]);
    if(!a.overlaps(b,gap))continue;
    double x=a.mid().x<b.mid().x?b.x0-a.x1-gap:a.x0<b.x1+gap?b.x1+gap-a.x0:0.;
    double y=a.mid().y<b.mid().y?b.y0-a.y1-gap:b.y1+gap-a.y0;
    Pt push=std::abs(x)<std::abs(y)?Pt{x*.52,0.}:Pt{0.,y*.52};
    moveBy[i]=add(moveBy[i],push);moveBy[j]=sub(moveBy[j],push);moved=true;
   }
   if(!moved)break;
  }
  bool good=true;
  for(size_t i=0;i<n;++i)if(scales[i]>0.){
   if(distance2(moveBy[i],Pt{})>span*span*.0144)good=false;
   for(size_t j=0;j<i;++j)if(scales[j]>0.&&offsetBox(box[i],moveBy[i]).overlaps(offsetBox(box[j],moveBy[j]),gap*.9))good=false;
  }
  if(good){offsets=std::move(moveBy);for(auto& scale:scales)scale*=gain;return true;}
 }
 return false;
}
inline uint64_t stableSeed(wstring_view text){
 uint64_t k=14695981039346656037ull;for(auto ch:text){
  auto u=uint32_t(ch);for(int i=0;i<4;++i){k^=(u>>(i*8))&255u;k*=1099511628211ull;}
 }
 return k?k:0x902bf1c8002ull;
}
struct Rng{
 uint64_t s;
 double next(){
  // SplitMix64; coordinates do not depend on table input order or palette.
  uint64_t z=(s+=0x9e3779b97f4a7c15ull);
  z=(z^(z>>30))*0xbf58476d1ce4e5b9ull;z=(z^(z>>27))*0x94d049bb133111ebull;
  return ((z^(z>>31))>>11)*(1./9007199254740992.);
 }
};
inline bool sample(const Region&r,size_t n,Fit fitTo,const PaperRegion& display,vector<Pt>&out){
 if(!n)return true;
 if(n>2200||r.polys.empty()||r.area<=0.)return false;
 Rng rng{stableSeed(r.id)};
 vector<double> cum;double sum=0.;
 for(const auto& p:r.polys){sum+=p.area;cum.push_back(sum);}
 const size_t end=out.size()+n;size_t tries=0;
 const size_t limit=std::min<size_t>(60000,3000+155*n);
 while(out.size()<end){
  bool accepted=false;
  auto k=std::min<size_t>(cum.size()-1,std::upper_bound(cum.begin(),cum.end(),rng.next()*sum)-cum.begin());
  const auto& p=r.polys[k];const auto q=p.bounds;
  // Sample this chosen island by rejection before choosing another, so that
  // acceptance rate does not bias irregular outlines against simple islands.
  // Keep the island selection and count. Within it prefer well-separated
  // synthetic points. Never move genuine user-supplied coordinates.
  Pt best{};double bestD=-1.;int valid=0;
  for(int loop=0;loop<900&&tries++<limit;++loop){
   Pt xy{q.x0+rng.next()*q.width(),q.y0+rng.next()*q.height()};
   if(!inside(p,xy,false))continue;
   const auto sheet=fitTo(xy);
   if(!hasPoint(display,sheet))continue;
   double spacing=1.55*1.55;
   for(const auto& prev:out)spacing=std::min(spacing,distance2(sheet,prev));
   if(spacing>bestD){bestD=spacing;best=sheet;}
   if(spacing>=1.55*1.55||++valid>=std::min<size_t>(24,6+2400/(n+1)))break;
  }
  if(bestD>=0.){out.push_back(best);accepted=true;}
  if(!accepted)return false;
 }
 return out.size()==end;
}
// The simulated dots retain the original island and its count. Only tighten
// crowded placements. Work in paper mm and check neighbours across borders.
inline bool placeSimulated(vector<Pt>& pts,vector<double>& radii,const vector<size_t>& owners,
 const Map& m,const vector<PaperRegion>& base,Fit fitTo,const vector<std::pair<Pt,Pt>>& leaders){
 const auto n=pts.size();radii.assign(n,.40);bool crowded=false;
 auto geo=[&](Pt x){return Pt{fitTo.anchor.x+(x.x-fitTo.origin.x)/fitTo.scale,fitTo.anchor.y-(x.y-fitTo.origin.y)/fitTo.scale};};
 vector<size_t> island(n);
 for(size_t j=0;j<n;++j){
  const auto k=owners[j];
  const auto& polys=base[k].polys;
  auto p=std::find_if(polys.begin(),polys.end(),[&](const Poly& body){return inside(body,pts[j],false);});
  island[j]=p==polys.end()?0:size_t(p-polys.begin());
 }
 vector<size_t> nearby;
 const int last=n>750?1:5;
 for(int pass=0;pass<=last;++pass)for(size_t u=0;u<n;++u){
  const size_t j=pass%2?n-1-u:u;
  const auto k=owners[j];const auto& paperPoly=base[k].polys[island[j]];
  const auto& source=m.regions[k].polys[island[j]];
  size_t vertices=0;for(auto& ring:source.rings)vertices+=ring.size();
  const Pt origin=pts[j];nearby.clear();
  for(size_t i=0;i<n;++i)if(i!=j&&distance2(pts[i],origin)<6.25)nearby.push_back(i);
  auto score=[&](Pt p){
   double q=.53*.53;
   for(auto i:nearby)q=std::min(q,.25*distance2(p,pts[i]));
   const bool close=pass<last&&q<.22*.22;
   for(const auto& ring:paperPoly.rings)for(size_t t=0;t<ring.size();++t)
    q=std::min(q,.89*near2(p,ring[t],ring[(t+1)%ring.size()]));
   for(auto& line:leaders)q=std::min(q,.72*near2(p,line.first,line.second));
   return close?q*.55:q;
  };
  Pt best=origin;double value=score(best);
  if(pass<last&&value<.525*.525&&vertices*n<180000){
   for(double step:{.08,.21,.4,.70,1.14}){
    for(int t=0;t<(n>750?4:12);++t){
     double angle=t*(n>750?pi/2.:pi/6.)+pass*(pi/12.);
     Pt test{origin.x+step*std::cos(angle),origin.y+step*std::sin(angle)};
     if(!inside(paperPoly,test,false)||!inside(source,geo(test),false))continue;
     auto trial=score(test);
     if(trial>value+1.e-8){best=test;value=trial;}
    }
    if(value>=.525*.525)break;
   }
   pts[j]=best;
  }
  if(pass==last){
   radii[j]=std::clamp(std::sqrt(value)-.101,.14,.40);
   for(auto i:nearby)if(distance2(pts[i],origin)<.37*.37)crowded=true;
  }
 }
 return crowded;
}
inline wstring compactName(wstring_view s,size_t chars=17){
 if(s.size()<=chars)return wstring(s);
 auto p=chars-1;
 if(sizeof(wchar_t)==2&&s[p]>=wchar_t(0xdc00)&&s[p]<=wchar_t(0xdfff))--p;
 return wstring(s.substr(0,p))+L"…";
}
// Plot-space measurement in millimetres. CJK and other full-width
// characters reserve a full em; metric padding protects against fallback.
inline double textSpace(wstring_view s,double pt){
 double em=0.;
 for(auto c:s){
  if(c==L' '||c==0xa0)em+=.32;
  else if(c>=0x2e80)em+=1.;
  else if(c==L'1'||c==L'.'||c==L','||c==L':')em+=.48;
  else em+=.64;
 }
 return em*pt*25.4/72.+1.2;
}
inline bool labelInside(const PaperRegion& p,Rect label){
 // A halo is intentional whitespace, not a drawn box. The complete
 // label may not straddle an inlet or entirely cover a small island hole.
 constexpr double halo=.55;
 const double x=label.x-halo,y=label.y-halo,X=label.right()+halo,Y=label.bottom()+halo;
 const Ring corners={{x,y},{X,y},{X,Y},{x,Y}};
 const Box labelBox=boundsOf(corners);
 for(const auto& poly:p.polys){
  if(!poly.bounds.contains(corners[0])||!poly.bounds.contains(corners[2])||
     !std::all_of(corners.begin(),corners.end(),[&](Pt q){return inside(poly,q,false);}))continue;
  bool crosses=false;
  for(size_t i=0;i<poly.rings.size()&&!crosses;++i){
   const auto& ring=poly.rings[i];
   if(!labelBox.overlaps(boundsOf(ring),.001)&&i>0)continue;
   crosses=edgesMeet(corners,ring);
   if(!crosses&&i>0)crosses=std::any_of(ring.begin(),ring.end(),[&](Pt q){return labelBox.contains(q);});
  }
  if(!crosses)return true;
 }
 return false;
}
inline void maybeLabel(Scene& o,vector<Rect>& taken,const Region& data,const PaperRegion& p,int textColor){
 if(p.polys.empty()||p.bounds.width()<9.||p.bounds.height()<6.8)return;
 const auto name=compactName(data.label,11);
 const auto preferred=labelCenter(p);
 const auto w=std::clamp(textSpace(name,7.45),8.6,30.);
 auto place=[&](Pt q)->std::optional<Rect>{
  auto r=Rect{q.x-w*.5,q.y-1.85,w,3.7};
  if(!labelInside(p,r))return {};
  auto air=Rect{r.x-.75,r.y-.55,r.w+1.5,r.h+1.1};
  if(std::any_of(taken.begin(),taken.end(),[&](const auto& earlier){return overlapsRect(air,earlier);}))return {};
  return r;
 };
 auto selected=place(preferred);double score=0.;
 if(!selected){
  score=1e30;
  const auto box=p.bounds;
  for(int y=1;y<14;++y)for(int x=1;x<14;++x){
   Pt q{box.x0+box.width()*x/14.,box.y0+box.height()*y/14.};const auto bias=distance2(q,preferred);
   if(bias>=score)continue;
   auto fits=place(q);if(fits){selected=fits;score=bias;}
  }
 }
 if(selected){taken.push_back(*selected);o.text(*selected,name,7.45,textColor,1,true);}
}
inline vector<wstring> mapFootnotes(const Spec& s,double width){
 const auto source=tidy(option(s,L"map_source")),date=tidy(option(s,L"map_date"));
 const bool year=date.size()==4&&date.find_first_not_of(L"0123456789")==wstring::npos;
 wstring full;
 if(!date.empty())full=year?L"행정구역 경계 "+date+L"년 기준":L"경계 기준 "+date;
 if(!source.empty()){
  const auto credit=L"지도 출처 "+source;
  // Give each field an intact line before splitting a multiword source name.
  const double size=width>=105.?8.25:7.;
  if(!full.empty()&&textSpace(full+L"  ·  "+credit,size)>width&&
     textSpace(full,size)<=width&&textSpace(credit,size)<=width)return {full,credit};
  if(!full.empty())full+=L"  ·  ";
  full+=credit;
 }
 vector<wstring> out;
 // Use the actual available footer width. Prefer the last word boundary;
 // long unspaced source strings can also wrap at URL separators or CJK cells.
 size_t offset=0;
 while(offset<full.size()){
  size_t tip=offset,soft=offset;
  for(size_t i=offset+1;i<=full.size();++i){
   if(i<full.size()&&full[i]>=wchar_t(0xdc00)&&full[i]<=wchar_t(0xdfff))continue;
   if(textSpace(wstring_view(full).substr(offset,i-offset),width>=105.?8.25:7.0)>width)break;
   tip=i;const auto ch=full[i-1];if(ch==L' '||ch==L'/'||ch==L'·'||ch==L'‐'||ch==L'–')soft=i;
  }
  if(tip==offset){out.push_back(full.substr(offset));break;}
  if(tip<full.size()&&soft>offset+(tip-offset)*.54)tip=soft;
  auto line=tidy(wstring_view(full).substr(offset,tip-offset));
  if(!line.empty())out.push_back(std::move(line));
  offset=tip;
  while(offset<full.size()&&full[offset]==L' ')++offset;
 }
 return out;
}
struct BundledMapPlan {
 Spec proposed;
 vector<wstring> unmatchedWithData;
 size_t retainedRows=0,emptyRegions=0;
 bool replacedBuiltInExample=false;
};
inline bool prepareBundledMap(const Spec& current,wstring json,wstring attribution,wstring boundaryDate,
                              BundledMapPlan& plan,Issue& issue){
 if(current.kind!=Kind::Choropleth&&current.kind!=Kind::Cartogram&&current.kind!=Kind::DotDensity)
  return fail(issue,L"지역 지도를 사용하는 차트에서 불러오세요.");
 if(attribution.size()>maxCellChars||boundaryDate.size()>maxCellChars)
  return fail(issue,L"지도 출처와 기준 날짜는 각각 128자 이내로 적어 주세요.");
 auto candidate=current;
 candidate.options[L"geojson"]=std::move(json);candidate.options[L"join"]=L"id";
 if(attribution.empty())candidate.options.erase(L"map_source");else candidate.options[L"map_source"]=std::move(attribution);
 if(boundaryDate.empty())candidate.options.erase(L"map_date");else candidate.options[L"map_date"]=std::move(boundaryDate);
 Map map;
 if(!readMap(candidate,map,issue))return false;
 const auto fictional=exampleGeo(current.kind);
 const bool fromExample=option(current,L"geojson")==fictionalGeoJson&&current.rows==fictional.rows;
 const bool events=current.kind==Kind::DotDensity&&option(current,L"input",L"counts")==L"events";
 BundledMapPlan next;next.replacedBuiltInExample=fromExample;
 candidate.rows.clear();
 std::map<wstring,vector<wstring>> values;
 std::set<wstring> omitted;
 for(size_t i=0;i<current.rows.size()&&!fromExample;++i){
  const auto& row=current.rows[i];
  if(row.empty())continue;
  const auto id=tidy(row[0]);
  const bool hasData=std::any_of(std::next(row.begin()),row.end(),[](const auto& c){return !tidy(c).empty();});
  const auto found=map.ids.find(id);
  if(found==map.ids.end()){
   if(hasData)omitted.insert(id.empty()?L"지역 ID가 비어 있는 행 "+std::to_wstring(i+1):id);
   continue;
  }
  if(events){
   if(!hasData)continue;
   if(row.size()!=3){omitted.insert(id);continue;}
   const auto x=parseNumber(row[1]),y=parseNumber(row[2]);
   if(!x||!y||x.value< -180.||x.value>180.||y.value< -90.||y.value>90.||
      !inside(map.regions[found->second],map.projection({x.value,y.value}))){omitted.insert(id+L" (위치)");continue;}
   candidate.rows.push_back({id,row[1],row[2]});++next.retainedRows;
  }else if(hasData){
   if(row.size()!=2||!values.emplace(id,row).second)
    return fail(issue,L"이 지도에서 유지할 값의 열이나 중복된 지역 ID를 확인하세요: "+id,int(i),0);
  }
 }
 if(events){
  // No invented event locations: keep the table ready for real input only.
  if(candidate.rows.empty())candidate.rows.push_back({L"",L"",L""});
 }else{
  for(const auto& region:map.regions){
   const auto old=values.find(region.id);
   if(old==values.end()){candidate.rows.push_back({region.id,L""});++next.emptyRegions;}
   else {candidate.rows.push_back({region.id,old->second[1]});++next.retainedRows;}
  }
 }
 next.unmatchedWithData.assign(omitted.begin(),omitted.end());
 next.proposed=std::move(candidate);plan=std::move(next);issue={};return true;
}
struct GeoSpacing {
 Rect board,view,rail;
 double note=0.;
 bool side=false,missingInline=false;
};
inline GeoSpacing geoSpacing(Frame f,const Box& geography,bool side,bool missing,bool compactNote,
                            Kind kind,int grades,double lo,double hi,bool actual,double dot,size_t sourceLines){
 GeoSpacing g;
 g.side=side;
 const bool choro=kind==Kind::Choropleth,cart=kind==Kind::Cartogram;
 const double stock=1.45,top=1.55;
 const double inset=std::clamp(f.w*.058,3.35,6.0);
 const double boardW=f.w-2.*stock;
 const double bottomRail=boardW-2.*inset;
 const double notes=(compactNote?8.8:4.45)+sourceLines*4.55;
 g.note=f.h-notes-1.1;
 double legendH=0.;
 if(!side){
  double wanted=0.;
  if(choro&&grades>0)wanted=textSpace(numeric(lo),7.45)+
       (grades>1?textSpace(numeric(hi),7.45):0.)+16.8+5.0;
  else if(cart)wanted=textSpace(L"변형 면적",7.35)+textSpace(L"원래 위치",7.35)+
        textSpace(L"값 없음",7.35)+3.*4.6+3.*2.4;
  else if(!choro&&!actual)wanted=textSpace(L"점 1개 ≈ "+numeric(dot)+L"건",8.05)+16.8+4.;
  g.missingInline=missing&&wanted>0.&&wanted<=bottomRail;
  if(choro)legendH=(grades>0?9.15:4.75)+(missing&&!g.missingInline?5.15:0.);
  else legendH=11.3+(missing&&!g.missingInline?4.8:0.);
 }
 const double belowMap=side?2.4:3.35+legendH+2.1;
 g.board={stock,top,boardW,g.note-top-belowMap};
 const double yp=std::clamp(g.board.h*.078,3.15,5.05);
 const double innerH=g.board.h-2.*yp;
 const double left=g.board.x+inset;
 if(side){
  const double railW=std::clamp(f.w*.236,33.,42.);
  const double separator=std::clamp(f.w*.048,5.4,7.1);
  const double open=bottomRail-railW-separator;
  const double shapeW=std::clamp(innerH*geography.width()/geography.height(),std::min(26.,open),open);
  // Balance the actual map+key cluster in the frame instead of allocating
  // an unfilled full-width strip between a tall silhouette and the key.
  const double x=left+(bottomRail-shapeW-separator-railW)*.5;
  g.view={x,g.board.y+yp,shapeW,innerH};
  g.rail={g.view.right()+separator,g.view.y,railW,innerH};
 }else{
  g.view={left,g.board.y+yp,bottomRail,innerH};
  g.rail={left,g.board.bottom()+3.35,bottomRail,legendH};
 }
 return g;
}
inline bool build(const Spec& s,Frame f,Scene& out,Issue& err){
 if(s.kind!=Kind::Choropleth&&s.kind!=Kind::Cartogram&&s.kind!=Kind::DotDensity)return fail(err,L"지도 차트 종류를 확인하세요.");
 if(!std::isfinite(f.w+f.h)||f.w<54.||f.h<58.)return fail(err,L"지도와 범례를 놓을 공간이 부족합니다. 블록의 너비나 높이를 늘려 주세요.");
 Map m;Data d;
 if(!readMap(s,m,err)||!readData(s,m,d,err))return false;
 const bool choro=s.kind==Kind::Choropleth,cart=s.kind==Kind::Cartogram,dots=s.kind==Kind::DotDensity;
 const bool wide=f.w>=115.&&f.h>=68.;
 if(cart&&option(s,L"method",L"noncontiguous")!=L"noncontiguous")return fail(err,L"이 지도에서는 비연속 면적 카토그램을 선택하세요.");
 Scene chart(s.mode);
 auto paintedBox=m.bounds;
 auto scale=cart?cartogramScales(m,d):vector<double>(m.regions.size(),1.);
 vector<Pt> offsets(scale.size());
 const bool spread=cart&&spreadCartogram(m,scale,offsets);
 if(cart)for(size_t i=0;i<scale.size();++i)if(scale[i]>0.)paintedBox.combine(offsetBox(atScale(m.regions[i],scale[i]),offsets[i]));
 const bool anyValues=std::any_of(d.values.begin(),d.values.end(),[](const auto& v){return bool(v);});
 const bool emptyCart=cart&&!anyValues;
 if(cart&&!emptyCart&&std::none_of(scale.begin(),scale.end(),[](double r){return r>1e-10;}))
  return fail(err,L"카토그램은 0보다 큰 지역값이 있어야 합니다. 중심이 정확히 같은 중첩 지역은 분리해 주세요.");
 double lo=1e30,hi=-1e30;
 for(const auto& v:d.values)if(v){lo=std::min(lo,*v);hi=std::max(hi,*v);}
 int grades=0;
 if(choro){
  auto cls=parseNumber(option(s,L"classes",L"5"));
  if(!cls||cls.value<3.||cls.value>7.||std::floor(cls.value)!=cls.value)return fail(err,L"단계구분도 구간 수는 3~7 사이 정수로 선택하세요.");
  if(lo<=hi)grades=hi>lo?int(cls.value):1;
 }
 const bool hasMissing=!d.actual&&std::any_of(d.values.begin(),d.values.end(),[](const auto& v){return !v;});
 bool maySimplify=false;
 for(const auto& region:m.regions)for(const auto& polygon:region.polys)
  maySimplify|=pathSize(polygon.rings)>maxPathSteps;
 const auto noteWidth=f.w-(wide?10.0:2.*(1.45+std::clamp(f.w*.058,3.35,6.0)));
 const auto footnotes=mapFootnotes(s,noteWidth);
 auto spacing=geoSpacing(f,paintedBox,wide,hasMissing,maySimplify,s.kind,grades,lo,hi,d.actual,d.dotValue,footnotes.size());
 const bool keyNames=wide&&f.w>=136.&&m.regions.size()>=2&&m.regions.size()<=18&&
   spacing.rail.h>51.&&std::all_of(m.regions.begin(),m.regions.end(),[](const Region&r){return r.label.size()<=4;});
 if(keyNames){
  spacing.rail.x=spacing.board.right()-spacing.rail.w-4.;
  const double room=spacing.rail.x-spacing.board.x-4.;
  spacing.view.w=std::min(spacing.view.w,room-33.);
  spacing.view.x=spacing.board.x+(room-spacing.view.w)*.5;
 }
 const auto board=spacing.board,view=spacing.view;
 if(view.w<21.||view.h<17.5)return fail(err,L"지도 너비 또는 높이를 조금 늘려 주세요.");
 const auto p=fit(paintedBox,view);
 const int outline=s.mode==Mode::Mono?0x757575:0x718985, missingFill=0xf2f3f4;
 chart.rect(board,0xfcfefd,0xe0e8e5,.38);
 vector<PaperRegion> base,design;bool simplified=false;
 for(size_t i=0;i<m.regions.size();++i){
  PaperRegion a;if(!paperShape(m.regions[i],p,1.,a,simplified))
   return fail(err,L"구멍과 경계를 보존하며 표시하기에는 좌표가 너무 많습니다. ‘"+m.regions[i].id+L"’ 지역을 간략화한 GeoJSON을 불러오세요.");
  base.push_back(std::move(a));
  if(cart){
   PaperRegion b;
   auto shifted=p;shifted.anchor=sub(p.anchor,offsets[i]);
   if(scale[i]>0.&&!paperShape(m.regions[i],shifted,scale[i],b,simplified))
    return fail(err,L"카토그램 벡터 경계가 너무 복잡합니다: "+m.regions[i].id);
   design.push_back(std::move(b));
  }
 }
 vector<Rect> taken;
 vector<int> regionInk(m.regions.size(),ink);
 for(size_t i=0;i<m.regions.size();++i){
  const auto& r=m.regions[i];
  if(choro){
   int tone=missingFill;
   if(d.values[i]&&grades){
    int k=grades==1?0:std::clamp(int(std::floor((*d.values[i]-lo)/(hi-lo)*grades)),0,grades-1);
    tone=legendTone(k,grades,s.mode);
   }
   if(!painted(chart,base[i],tone,outline,.58))return fail(err,L"지도에 표시할 경계가 너무 많습니다.");
   if(!d.values[i]&&!hatch(chart,base[i]))return fail(err,L"지도에 표시할 결측 표식이 너무 많습니다.");
   regionInk[i]=readableInk(tone);
  }else if(cart){
   if(!painted(chart,base[i],d.values[i]?0xfbfcfc:missingFill,0xc2cbca,.5))return fail(err,L"지도에 표시할 경계가 너무 많습니다.");
   if(!d.values[i]&&!hatch(chart,base[i]))return fail(err,L"지도에 표시할 결측 표식이 너무 많습니다.");
  }else{
   if(!painted(chart,base[i],!d.actual&&!d.values[i]?missingFill:0xeaf4ef,outline,.5))return fail(err,L"지도에 표시할 경계가 너무 많습니다.");
   if(!d.actual&&!d.values[i]&&!hatch(chart,base[i]))return fail(err,L"지도에 표시할 결측 표식이 너무 많습니다.");
  }
 }
 if(spread)for(size_t i=0;i<m.regions.size();++i)if(scale[i]>0.){
  const Pt origin=p(m.regions[i].centroid);
  if(distance2(origin,design[i].label)>2.25){
   chart.line(origin,design[i].label,0x647a77,.45);
   chart.ellipse({origin.x-.32,origin.y-.32,.64,.64},0x506965,-1);
  }
 }
 if(cart)for(size_t i=0;i<m.regions.size();++i)if(scale[i]>0.){
  constexpr int body=0x3e8b76;
  if(!painted(chart,design[i],body,s.mode==Mode::Mono?0x263831:0xffffff,s.mode==Mode::Mono?.57:.82))return fail(err,L"카토그램에 너무 많은 도형이 있습니다.");
  regionInk[i]=readableInk(body);
 }
 vector<std::pair<Pt,Pt>> leaders;
 // Labels are the last layer of the area plot, above every boundary.
 if((choro||cart)&&!keyNames){
  vector<size_t> order(m.regions.size());std::iota(order.begin(),order.end(),size_t(0));
  std::stable_sort(order.begin(),order.end(),[&](size_t a,size_t b){
   return m.regions[a].area*scale[a]*scale[a]>m.regions[b].area*scale[b]*scale[b];
  });
  for(auto i:order)if(choro||scale[i]>0.)
   maybeLabel(chart,taken,m.regions[i],choro?base[i]:design[i],regionInk[i]);
 }
 if(keyNames){
  // Labels stay outside small polygons. Assign each side in vertical order
  // with a bounded pitch to preserve every short name, including the islands.
  struct Key{Pt pt;size_t region;};vector<Key> keys;
  for(size_t i=0;i<m.regions.size();++i){
   const auto& region=cart&&scale[i]>0.?design[i]:base[i];
   keys.push_back({labelCenter(region),i});
  }
  std::stable_sort(keys.begin(),keys.end(),[](Key a,Key b){return a.pt.x<b.pt.x;});
  const int split=int(keys.size()+1)/2;
  for(bool right:{false,true}){
   int from=right?split:0,to=right?int(keys.size()):split;
   std::stable_sort(keys.begin()+from,keys.begin()+to,[](Key a,Key b){return a.pt.y<b.pt.y;});
   const double pitch=std::min(7.5,view.h/std::max(1,to-from));
   const double width=std::min(21.,(view.x-board.x)-2.2);
   const double x=right?spacing.rail.x-width-3.:board.x+1.2;
   const double end=right?x-1.:x+width+1.;
   vector<Pt> ports;
   // Balance the pitch both above and below tight clusters. A one-way
   // pass pushes every following name too far south at metropolitan hubs.
   double prev=view.y+2.15;
   for(int j=from;j<to;++j){
    const double y=std::clamp(keys[j].pt.y,prev,std::max(prev,view.bottom()-2.15-pitch*(to-1-j)));
    ports.push_back({end,y});prev=y+pitch;
   }
   double nextY=view.bottom()-2.15;
   for(int j=to-1;j>=from;--j){
    const double y=std::clamp(keys[j].pt.y,view.y+2.15+pitch*(j-from),
     std::max(nextY,view.y+2.15+pitch*(j-from)));
    ports[j-from].y=(ports[j-from].y+y)*.5;
    nextY=y-pitch;
   }
   // Exchanging the ends of two crossing segments strictly shortens
   // their total length. Keep the actual polygon anchor with its data.
   for(int pass=0;pass<36;++pass){
    bool changed=false;
    for(int a=from;a<to;++a)for(int b=a+1;b<to;++b){
     auto A=keys[a].pt,B=keys[b].pt,C=ports[a-from],D=ports[b-from];
     if(segmentCross(A,C,B,D)&&std::sqrt(distance2(A,C))+std::sqrt(distance2(B,D))>
        std::sqrt(distance2(A,D))+std::sqrt(distance2(B,C))+1e-7){
      std::swap(keys[a],keys[b]);changed=true;
     }
    }
    if(!changed)break;
   }
   // A line can graze a nearby marker without actually crossing its
   // leader. Nudge only a non-event label inside the same displayed polygon.
   if(!dots)for(int pass=0;pass<2;++pass)for(int a=from;a<to;++a){
    const auto port=ports[a-from],anchor=keys[a].pt;
    auto clearance=[&](Pt q){
     double gap=1.40*1.40;
     for(int b=from;b<to;++b)if(a!=b){
      const auto other=keys[b].pt,end2=ports[b-from];
      if(segmentCross(q,port,other,end2))return 0.;
      gap=std::min({gap,near2(q,other,end2),near2(other,q,port)});
     }
     return gap;
    };
    double best=clearance(anchor);if(best>=1.40*1.40)continue;
    const auto i=keys[a].region;
    const auto& land=cart&&scale[i]>0.?design[i]:base[i];
    const auto it=std::find_if(land.polys.begin(),land.polys.end(),
        [&](const Poly& p){return inside(p,anchor,false);});
    if(it==land.polys.end())continue;
    auto margin=[&](Pt q){
     double bound=.66*.66;
     for(auto& ring:it->rings)for(size_t j=0;j<ring.size();++j)
      bound=std::min(bound,near2(q,ring[j],ring[(j+1)%ring.size()]));
     return bound;
    };
    const double inset=margin(anchor);
    for(double step:{.15,.30,.55,.80,1.05,1.30}){
     for(int r=0;r<16;r++){
      const double t=pi*r/8.;
      const Pt q{anchor.x+step*std::cos(t),anchor.y+step*std::sin(t)};
      if(!inside(*it,q,false)||margin(q)<inset)continue;
      auto score=clearance(q);
      if(score>best+.0001){keys[a].pt=q;best=score;}
     }
     if(best>=1.40*1.40)break;
    }
   }
   for(int j=from;j<to;++j){
    const auto key=keys[j];auto i=key.region;
    const auto port=ports[j-from];
    if(dots&&!d.actual)leaders.push_back({key.pt,port});
    // Include a detached part in the same labelled fork on small-area
    // cartograms. Skip crowded maps, tiny parts and intersecting leaders.
    if(cart&&scale[i]>0.&&keys.size()<=8&&design[i].polys.size()==2){
     for(const auto& part:design[i].polys){
      Pt q=part.bounds.mid();
      if(inside(part,key.pt,false)||part.area<4.||!inside(part,q,false))continue;
      if((right?q.x<key.pt.x:q.x>key.pt.x)||std::abs(q.y-port.y)<3.)continue;
      bool clear=true;
      for(int k=from;k<to;++k)if(j!=k&&segmentCross(q,port,keys[k].pt,ports[k-from]))clear=false;
      if(!clear)continue;
      chart.line(q,port,paper,1.22);
      chart.line(q,port,0x486763,.55);
      chart.ellipse({q.x-.58,q.y-.58,1.16,1.16},0x193e39,paper,.47);
     }
    }
    chart.line(key.pt,port,paper,1.22);
    chart.line(key.pt,port,0x486763,.55);
    auto name=m.regions[i].label;
    auto val=d.actual?std::to_wstring(d.events[i].size()):d.values[i]?numeric(*d.values[i]):L"—";
    auto pair=name+L"  "+val;
    if(textSpace(pair,8.5)+.5<=width)name=pair;
    chart.text({x,port.y-2.1,width,4.2},name,8.5,ink,right?0:2,true);
   }
   if(!dots)for(int j=from;j<to;++j){
    auto q=keys[j].pt;
    chart.ellipse({q.x-.58,q.y-.58,1.16,1.16},0x193e39,paper,.47);
   }
  }
 }
 bool crowdedDots=false;
 size_t plotted=0;vector<size_t> countPer(m.regions.size(),0);
 if(dots){
  if(!d.actual){
   for(size_t i=0;i<m.regions.size();++i)if(d.values[i]){
    const double n=std::floor(*d.values[i]/d.dotValue+.5);
    if(!std::isfinite(n)||n>1800.||double(plotted)+n>1800.)
     return fail(err,L"점이 1,800개를 넘습니다. 점 하나가 나타내는 건수를 늘려 주세요.");
    plotted+=countPer[i]=size_t(n);
   }
  }
  vector<Pt> data;
  vector<size_t> owners;
  for(size_t i=0;i<m.regions.size();++i){
   if(d.actual){for(auto x:d.events[i])data.push_back(p(x));continue;}
   vector<Pt> region;
   if(!sample(m.regions[i],countPer[i],p,base[i],region))return fail(err,L"이 경계 안에 점을 충분히 배치하지 못했습니다: "+m.regions[i].id);
   data.insert(data.end(),region.begin(),region.end());
   owners.resize(data.size(),i);
  }
  vector<double> radii;
  if(!d.actual)crowdedDots=placeSimulated(data,radii,owners,m,base,p,leaders);
  plotted=data.size();
  for(size_t i=0;i<plotted;++i){
   const auto x=data[i];const double r=d.actual?.55:radii[i];
   if(!chart.ellipse({x.x-r,x.y-r,r*2.,r*2.},d.actual?0x174b42:0x28564f,-1))
    return fail(err,L"지도에 표시할 개별 점 또는 경계가 너무 많습니다.");
  }
 }
 const auto rail=spacing.rail;
 const auto bottom=spacing.note, footX=wide?board.x+4.7:rail.x;
 // In a narrow frame the compact key follows the map with a common
 // left/right inset and a clear baseline rather than hugging the border.
 if(!wide)chart.line({rail.x,rail.y-.9},{rail.right(),rail.y-.9},0xe3eae6,.32);
 auto line=[&](double yy,wstring text,int fg=ink,bool bold=false){chart.text({rail.x,rail.y+yy,rail.w,4.55},std::move(text),8.05,fg,0,bold);};
 auto swatch=[&](double x,double y,int fill,wstring name,double ww){
  chart.rect({x,y+.65,3.3,2.6},fill,outline,.37);chart.text({x+4.2,y,ww-4.2,4.1},std::move(name),7.35,ink);
 };
 auto missing=[&](double x,double y){
  if(hasMissing){
   swatch(x,y,missingFill,L"값 없음",wide?36.:16.8);
   chart.line({x+.15,y+2.7},{x+1.65,y+1.2},0xa2a4a5,.38);
   chart.line({x+1.5,y+3.05},{x+3.1,y+1.45},0xa2a4a5,.38);
  }
 };
 if(choro){
  if(wide)line(0.,L"지역별 값",ink,true);
  if(grades==0){
   line(wide?7.:0.,L"입력한 값 없음",muted);
   missing(rail.x,rail.y+(wide?13.:5.05));
  }else if(wide&&keyNames&&m.regions.size()>8){
   const double step=rail.w/grades;
   for(int j=0;j<grades;++j)chart.rect({rail.x+j*step,rail.y+5.9,step-.15,3.4},legendTone(j,grades,s.mode));
   chart.text({rail.x,rail.y+10.,rail.w*.5,4.},numeric(lo),7.5,ink);
   if(grades>1)chart.text({rail.x+rail.w*.5,rail.y+10.,rail.w*.5,4.},numeric(hi),7.5,ink,2);
   missing(rail.x,rail.y+14.6);
  }else if(wide){
   for(int j=0;j<grades;++j){
    const auto a=grades==1?lo:lo+(hi-lo)*j/grades,b=lo+(hi-lo)*(j+1)/grades;
    swatch(rail.x,rail.y+6.4+5.15*j,legendTone(j,grades,s.mode),grades==1?numeric(lo):numeric(a)+(j+1==grades?L" – ":L" – <")+numeric(b),rail.w);
   }
   missing(rail.x,rail.y+7.2+5.15*grades);
  }else{
   const double w=(rail.w-.6)/grades;
   for(int j=0;j<grades;++j)chart.rect({rail.x+j*w,rail.y+.6,w-.22,2.9},legendTone(j,grades,s.mode));
   const auto lower=rail.y+4.65;
   const auto low=numeric(lo),high=numeric(hi);
   const auto textW0=std::min(rail.w*.5,textSpace(low,7.45)),textW1=std::min(rail.w*.5,textSpace(high,7.45));
   chart.text({rail.x,lower,textW0,4.1},low,7.45,ink);
   if(grades>1)chart.text({rail.right()-textW1,lower,textW1,4.1},high,7.45,ink,2);
   const double spot=std::clamp(rail.x+(rail.w-16.8)*.5,rail.x+textW0+1.8,
                                std::max(rail.x+textW0+1.8,rail.right()-16.8-(grades>1?textW1:0.)-1.8));
   missing(spacing.missingInline?spot:rail.x,spacing.missingInline?lower:rail.y+9.55);
  }
  chart.text({footX,bottom,noteWidth,4.},wide?(grades>1?L"같은 폭으로 나눈 구간 · 램버트 등적 원통 도법":L"램버트 등적 원통 도법"):
    (grades>1?L"등간격 "+std::to_wstring(grades)+L"단계 · 등적 도법":L"등적 도법"),7.25,muted);
 }else if(cart){
  line(0.,emptyCart?L"지역 값 미입력":L"지역 면적 ∝ 값",ink,true);
  if(emptyCart){
   line(6.0,L"값을 넣으면 면적이 바뀝니다.",muted);
   if(wide)missing(rail.x,rail.y+12.25);
  }else if(wide){
   swatch(rail.x,rail.y+6.,0x3e8b76,L"면적을 바꾼 지역",rail.w);
   swatch(rail.x,rail.y+11.3,0xfbfcfc,L"원래 위치",rail.w);
   missing(rail.x,rail.y+16.5);
  }else{
   const double y=rail.y+6.05;
   const double col=spacing.missingInline?rail.w/3.:rail.w*.5;
   swatch(rail.x,y,0x3e8b76,L"변형 면적",col);
   swatch(rail.x+col,y,0xfbfcfc,L"원래 위치",col);
   missing(spacing.missingInline?rail.x+col*2.:rail.x,spacing.missingInline?y:rail.y+11.3);
  }
  chart.text({footX,bottom,noteWidth,4.},spread?(wide?L"비연속 카토그램 · 겹치는 지역을 옮겨 표시했습니다. 가는 선은 원래 중심과 연결됩니다.":L"겹침 조정 · 선은 원래 중심 표시"):
    wide?L"비연속 카토그램 · 지역 중심 고정, 경계 사이 거리와 크기 왜곡":L"비연속 카토그램 · 거리 왜곡",7.25,muted);
 }else{
  line(0.,d.actual?L"제공된 개별 위치":!anyValues?L"지역 건수 미입력":L"지역 합계에서 만든 모의 점",ink,true);
  auto unit=d.actual?L"점 1개 = 위치 자료 1건":L"점 1개 ≈ "+numeric(d.dotValue)+L"건";
  chart.text({rail.x,rail.y+6.0,spacing.missingInline?rail.w-18.8:rail.w,4.55},unit,8.05,muted);
  if(wide){
   if(d.actual||anyValues)line(11.4,L"표시한 점 "+std::to_wstring(plotted)+L"개",muted);
   if(!d.actual)missing(rail.x,rail.y+((d.actual||anyValues)?17.2:11.4));
  }
  else if(!d.actual)missing(spacing.missingInline?rail.right()-16.8:rail.x,rail.y+(spacing.missingInline?6.2:11.3));
  chart.text({footX,bottom,noteWidth,4.},d.actual?(wide?L"같은 위치의 점은 겹쳐 보일 수 있습니다. · 등적 도법":L"동일 좌표의 점은 겹칠 수 있음"):
   crowdedDots?(wide?L"모의 점이 밀집해 일부 겹칠 수 있습니다. ‘점 하나의 단위’를 늘려 보세요.":L"점 밀집 · 점 단위를 늘려 보세요."):
   (wide?L"지역별 반올림 후 영역 안에 배치 · 개별 사건 위치가 아님":L"지역별 반올림 · 사건 위치가 아님"),7.25,muted);
 }
 if(keyNames&&m.regions.size()>8){
  const double start=choro?(hasMissing?20.:15.):cart?(hasMissing?23.:18.):(hasMissing?23.:17.5);
  const int rows=int(m.regions.size()+1)/2;
  const double dy=std::min(5.6,(rail.h-start-5.)/rows);
  const double half=(rail.w-2.4)*.5;
  if(dy>=4.05){
   chart.line({rail.x,rail.y+start-.65},{rail.right(),rail.y+start-.65},0xc8d7d3,.45);
   chart.text({rail.x,rail.y+start,rail.w,4.3},d.actual?L"지역별 위치 자료 수":L"지역별 원자료",7.55,muted,0,true);
   chart.line({rail.x+rail.w*.5,rail.y+start+5.},{rail.x+rail.w*.5,rail.y+start+5.+rows*dy-.2},0xc8d7d3,.42);
   for(int j=0;j<int(m.regions.size());++j){
    const double y=rail.y+start+5.+(j%rows)*dy,x=rail.x+(j/rows)*(half+2.4);
    auto val=d.actual?std::to_wstring(d.events[j].size()):d.values[j]?numeric(*d.values[j]):L"—";
    const double tw=std::clamp(textSpace(val,8.1),6.,half-6.6);
    chart.text({x,y,half-tw,4.},compactName(m.regions[j].label,3),8.1,ink);
    chart.text({x+half-tw,y,tw,4.},val,8.1,ink,2,true);
   }
  }
 }else if(wide&&cart&&m.regions.size()>8&&!emptyCart&&hi>0.){
  vector<size_t> order;
  for(size_t i=0;i<m.regions.size();++i)if(d.values[i])order.push_back(i);
  std::stable_sort(order.begin(),order.end(),[&](size_t i,size_t j){return *d.values[i]>*d.values[j];});
  const double start=hasMissing?23.:18.,lineH=5.45;
  const int count=std::min(int(order.size()),int((rail.h-start-5.)/lineH));
  const int rows=(int(order.size())+1)/2;
  const double step=rows?std::min(lineH,(rail.h-start-5.)/rows):0.;
  const bool compact=rail.w>=37.&&step>=4.35&&count<int(order.size())&&
   std::all_of(order.begin(),order.end(),[&](size_t i){
    return m.regions[i].label.size()<=3&&textSpace(numeric(*d.values[i]),7.45)<=7.7;
   });
  if(compact){
   chart.text({rail.x,rail.y+start,rail.w,4.3},L"지역별 값",7.65,muted,0,true);
   const double half=(rail.w-2.4)*.5;
   chart.line({rail.x+rail.w*.5,rail.y+start+5.},{rail.x+rail.w*.5,rail.y+start+5.+rows*step-.35},0xc8d7d3,.42);
   for(int j=0;j<int(order.size());++j){
    const auto i=order[j];const double y=rail.y+start+5.+(j%rows)*step,x=rail.x+(j/rows)*(half+2.4);
    chart.text({x,y,half-8.,4.2},m.regions[i].label,7.45,ink);
    chart.text({x+half-8.,y,8.,4.2},numeric(*d.values[i]),7.45,ink,2,true);
   }
  }else if(count>=3){
   chart.text({rail.x,rail.y+start,rail.w,4.3},count<int(order.size())?L"상위 "+std::to_wstring(count)+L"개 지역":L"지역별 값",7.6,muted,0,true);
   for(int j=0;j<count;++j){
    auto i=order[j];const double y=rail.y+start+5.+j*lineH;
    chart.text({rail.x,y,12.,4.2},compactName(m.regions[i].label,4),7.45,ink);
    if(*d.values[i]>0.)chart.rect({rail.x+12.5,y+1.,(rail.w-23.)*(*d.values[i]/hi),1.65},0x3e8b76);
    chart.text({rail.right()-10.,y,10.,4.2},numeric(*d.values[i]),7.45,ink,2,true);
   }
  }
 }
 if(wide&&m.regions.size()<=8){
  const double start=choro?std::max(19.,8.5+grades*5.15+(hasMissing?5.1:0.)):cart?23.:24.,row=5.3;
  if(start+row*(m.regions.size()+1)<rail.h-.6){
   chart.line({rail.x,rail.y+start-1.4},{rail.right(),rail.y+start-1.4},0xd4dfda,.38);
   chart.text({rail.x,rail.y+start,23.,4.3},L"지역",7.6,muted,0,true);
   chart.text({rail.x+23.,rail.y+start,rail.w-23.,4.3},d.actual?L"위치 자료":L"원자료",7.6,muted,2,true);
   for(size_t i=0;i<m.regions.size();++i){
    const auto y=rail.y+start+(i+1)*row;
    chart.text({rail.x,y,23.,4.2},compactName(m.regions[i].label,10),7.55,ink);
    const auto val=d.actual?std::to_wstring(d.events[i].size()):d.values[i]?numeric(*d.values[i]):L"—";
    chart.text({rail.x+23.,y,rail.w-23.,4.2},val,7.55,ink,2,true);
   }
  }
 }
 if(simplified)chart.text({footX,bottom+4.55,noteWidth,4.},wide?L"표시 경계 일부 단순화 · 최대 0.12mm, 고리 면적 오차 0.75% 이내":
   L"표시 경계 일부 단순화 · 최대 0.12mm",7.0,muted);
 double metaY=bottom+(maySimplify?9.1:4.55);
 for(const auto& note:footnotes){
  chart.text({footX,metaY,noteWidth,4.},note,wide?8.25:7.0,ink);
  metaY+=4.55;
 }
 if(chart.overflow||out.items.size()+chart.items.size()>maxDraws)return fail(err,L"지도 요소가 너무 많습니다. 지역 또는 점의 수를 줄여 주세요.");
 if(out.mode!=s.mode)return fail(err,L"지도의 컬러·흑백 설정을 다시 선택하세요.");
 out.items.insert(out.items.end(),std::make_move_iterator(chart.items.begin()),std::make_move_iterator(chart.items.end()));return true;
}
} // SocialPlot::Geography
