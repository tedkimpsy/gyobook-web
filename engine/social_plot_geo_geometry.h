#pragma once
#include "social_plot_geo_json.h"
#include <tuple>
#include <numeric>
namespace SocialPlot::Geography {
constexpr double pi=3.1415926535897932384626433832795, rad=pi/180.;
constexpr size_t maxFeatures=128,maxCoordinatePairs=7000,maxRingVertices=3500;
inline Pt add(Pt a,Pt b){return {a.x+b.x,a.y+b.y};}
inline Pt sub(Pt a,Pt b){return {a.x-b.x,a.y-b.y};}
inline Pt mul(Pt a,double s){return {a.x*s,a.y*s};}
inline double cross(Pt a,Pt b){return a.x*b.y-a.y*b.x;}
inline double distance2(Pt a,Pt b){auto q=sub(a,b);return q.x*q.x+q.y*q.y;}
inline bool eq(Pt a,Pt b){return a.x==b.x&&a.y==b.y;}
struct Box {
 double x0=1e30,y0=1e30,x1=-1e30,y1=-1e30;
 void add(Pt p){x0=std::min(x0,p.x);y0=std::min(y0,p.y);x1=std::max(x1,p.x);y1=std::max(y1,p.y);}
 void combine(const Box& b){add({b.x0,b.y0});add({b.x1,b.y1});}
 double width()const{return x1-x0;}
 double height()const{return y1-y0;}
 double area()const{return std::max(0.,width())*std::max(0.,height());}
 Pt mid()const{return {(x0+x1)*.5,(y0+y1)*.5};}
 bool contains(Pt p,double pad=0.)const{
  return p.x>=x0-pad&&p.x<=x1+pad&&p.y>=y0-pad&&p.y<=y1+pad;
 }
 bool overlaps(const Box& b,double pad=0.)const{
  return x0<b.x1+pad&&x1+pad>b.x0&&y0<b.y1+pad&&y1+pad>b.y0;
 }
};
using Ring=vector<Pt>;
struct Poly {vector<Ring> rings;Box bounds;double area=0.;Pt centroid{};};
struct Region {wstring id,label;vector<Poly> polys;Box bounds;double area=0.;Pt centroid{};};
struct Projection {
 double cut=-180., lon0=0.,co=1.;
 double unwrap(double x)const{
  double q=std::fmod(x-cut,360.);if(q<0)q+=360.;return cut+q;
 }
 // Lambert cylindrical equal-area on a sphere; absolute ground km² are
 // deliberately never reported. Region weight uses the projected planar area.
 Pt operator()(Pt lonlat)const{return {(unwrap(lonlat.x)-lon0)*co,std::sin(lonlat.y*rad)/(rad*co)};}
};
struct Map {vector<Region> regions;map<wstring,size_t> ids;Box bounds;Projection projection;};
inline double area(const Ring& r){
 if(r.size()<3)return 0.;
 const auto origin=r.front();double sum=0.;
 for(size_t i=1;i+1<r.size();++i)sum+=cross(sub(r[i],origin),sub(r[i+1],origin));
 return sum*.5;
}
inline Box boundsOf(const Ring& r){Box box;for(auto p:r)box.add(p);return box;}
inline bool onSegment(Pt q,Pt a,Pt b){
 constexpr double eps=2.e-10;
 return std::abs(cross(sub(b,a),sub(q,a)))<=eps*std::max(1.e-5,std::sqrt(distance2(a,b)))&&
  q.x>=std::min(a.x,b.x)-eps&&q.x<=std::max(a.x,b.x)+eps&&
  q.y>=std::min(a.y,b.y)-eps&&q.y<=std::max(a.y,b.y)+eps;
}
inline bool segmentCross(Pt a,Pt b,Pt c,Pt d){
 if(std::max(a.x,b.x)<std::min(c.x,d.x)||std::max(c.x,d.x)<std::min(a.x,b.x)||
    std::max(a.y,b.y)<std::min(c.y,d.y)||std::max(c.y,d.y)<std::min(a.y,b.y))return false;
 const double l=cross(sub(b,a),sub(c,a)),r=cross(sub(b,a),sub(d,a)),
  t=cross(sub(d,c),sub(a,c)),z=cross(sub(d,c),sub(b,c));
 if((l>0)!=(r>0)&&(t>0)!=(z>0)&&l!=0&&r!=0&&t!=0&&z!=0)return true;
 return onSegment(c,a,b)||onSegment(d,a,b)||onSegment(a,c,d)||onSegment(b,c,d);
}
// Return +1 inside, 0 edge and -1 outside. Holes use the inverse fill.
inline int inRing(const Ring& r,Pt q){
 bool inside=false;
 for(size_t i=0,j=r.size()-1;i<r.size();j=i++){
  auto a=r[j],b=r[i];
  if(onSegment(q,a,b))return 0;
  if((a.y>q.y)!=(b.y>q.y)&&q.x<a.x+(q.y-a.y)*(b.x-a.x)/(b.y-a.y))inside=!inside;
 }
 return inside?1:-1;
}
inline bool inside(const Poly& p,Pt q,bool boundary=true){
 if(p.rings.empty()||!p.bounds.contains(q,2e-10))return false;
 auto shell=inRing(p.rings[0],q);
 if(shell<0||(!boundary&&shell==0))return false;
 for(size_t j=1;j<p.rings.size();++j){
  const int hole=inRing(p.rings[j],q);
  if(hole==1||(!boundary&&hole==0))return false;
 }
 return true;
}
inline bool inside(const Region& r,Pt q,bool boundary=true){
 return std::any_of(r.polys.begin(),r.polys.end(),[&](auto& p){return inside(p,q,boundary);});
}
inline bool simple(const Ring& r){
 const auto N=r.size();
 if(N<3||std::abs(area(r))<1e-13)return false;
 for(size_t i=0;i<N;++i){
  const auto a=r[i],b=r[(i+1)%N];
  if(eq(a,b))return false;
  // Adjacent edges may touch at the common endpoint, but not double back.
  auto back=r[(i+N-1)%N];
  if(onSegment(back,a,b)||onSegment(b,back,a))return false;
  for(size_t j=i+2;j<N;++j){
   if(i==0&&j==N-1)continue;
   if(segmentCross(a,b,r[j],r[(j+1)%N]))return false;
  }
 }
 return true;
}
inline bool edgesMeet(const Ring& a,const Ring& b){
 if(!boundsOf(a).overlaps(boundsOf(b),2e-10))return false;
 for(size_t i=0;i<a.size();++i)for(size_t j=0;j<b.size();++j)
  if(segmentCross(a[i],a[(i+1)%a.size()],b[j],b[(j+1)%b.size()]))return true;
 return false;
}
inline bool topology(const vector<Ring>& rings){
 if(rings.empty()||!simple(rings[0]))return false;
 for(size_t i=1;i<rings.size();++i){
  const auto& hole=rings[i];
  if(!simple(hole)||inRing(rings[0],hole.front())!=1||edgesMeet(rings[0],hole))return false;
  for(size_t j=1;j<i;++j)
   if(inRing(rings[j],hole.front())>=0||inRing(hole,rings[j].front())>=0||edgesMeet(hole,rings[j]))return false;
 }
 return true;
}
inline bool measures(Poly& poly){
 const auto origin=poly.rings.front().front();
 double doubleArea=0.;Pt sum{};poly.bounds=boundsOf(poly.rings.front());
 for(size_t j=0;j<poly.rings.size();++j){
  auto& r=poly.rings[j];
  if((area(r)>0)!=(j==0))std::reverse(r.begin(),r.end());
  for(size_t i=0;i<r.size();++i){
   Pt p=sub(r[i],origin),q=sub(r[(i+1)%r.size()],origin);
   double z=cross(p,q);doubleArea+=z;sum=add(sum,mul(add(p,q),z));
  }
 }
 if(doubleArea<=1e-13)return false;
 poly.area=doubleArea*.5;poly.centroid=add(origin,mul(sum,1./(3.*doubleArea)));
 return true;
}
inline bool projectionFor(const vector<Region>& raw,Projection& out){
 vector<double> longitude;double la=90.,lb=-90.;
 for(const auto& r:raw)for(const auto& p:r.polys)for(const auto& ring:p.rings)for(Pt v:ring){
  longitude.push_back(v.x<0.?v.x+360.:v.x);la=std::min(la,v.y);lb=std::max(lb,v.y);
 }
 if(longitude.empty())return false;
 std::sort(longitude.begin(),longitude.end());
 double gap=0.,cut=-180.;
 for(size_t i=0;i<longitude.size();++i){
  const double a=longitude[i],b=i+1<longitude.size()?longitude[i+1]:longitude.front()+360.;
  if(b-a>gap){gap=b-a;cut=std::fmod((a+b)*.5+180.,360.)-180.;}
 }
 out.cut=cut;double l=1e30,r=-1e30;
 for(auto x:longitude){double v=out.unwrap(x);l=std::min(l,v);r=std::max(r,v);}
 out.lon0=(l+r)*.5;out.co=std::cos(rad*std::clamp((la+lb)*.5,-60.,60.));
 return r>l&&lb>la;
}
inline bool pos(const Json::Value& j,Pt& out){
 using Json::Type;
 if(j.type!=Type::Ary||j.array.size()<2||j.array.size()>3||
    std::any_of(j.array.begin(),j.array.end(),[](auto& a){return a.type!=Type::Num;}))return false;
 out={j.array[0].number,j.array[1].number};
 return out.x>=-180.&&out.x<=180.&&out.y>=-90.&&out.y<=90.;
}
inline bool loadRing(const Json::Value& j,Ring& out,size_t& count){
 using Json::Type;
 if(j.type!=Type::Ary||j.array.size()<4||j.array.size()>maxRingVertices||j.array.size()+count>maxCoordinatePairs)return false;
 for(const auto& k:j.array){Pt p;if(!pos(k,p))return false;out.push_back(p);}
 if(!eq(out.front(),out.back()))return false;
 for(size_t i=1;i<out.size();++i)if(std::abs(out[i].x-out[i-1].x)>180.)return false;
 count+=out.size();out.pop_back();
 out.erase(std::unique(out.begin(),out.end(),eq),out.end());
 while(out.size()>1&&eq(out.front(),out.back()))out.pop_back();
 return out.size()>=3;
}
inline bool loadPolygon(const Json::Value& j,Poly& out,size_t& count){
 using Json::Type;
 if(j.type!=Type::Ary||j.array.empty()||j.array.size()>64)return false;
 for(const auto& k:j.array){Ring r;if(!loadRing(k,r,count))return false;out.rings.push_back(std::move(r));}
 return true;
}
inline bool geometry(const Json::Value& feature,Region& r,wstring_view join,size_t& count,Issue& err,int ordinal){
 using Json::Type;
 auto detail=[&](const wchar_t* s){return fail(err,L"GeoJSON의 "+std::to_wstring(ordinal+1)+L"번째 지역: "+s);};
 const auto type=feature.get(L"type"),props=feature.get(L"properties"),obj=feature.get(L"geometry");
 if(!type||!type->is(L"Feature")||!obj||obj->type!=Type::Obj)return detail(L"Feature의 geometry를 확인하세요.");
 const auto where=obj->get(L"type"),c=obj->get(L"coordinates");
 auto property=join;
 if(property.rfind(L"properties.",0)==0)property.remove_prefix(11);
 auto get=[&](wstring_view k){return props?props->get(k):nullptr;};
 if(!idValue(join==L"id"?feature.get(L"id"):get(property),r.id))return detail(L"연결에 쓰는 지역 ID가 없거나 유효하지 않습니다.");
 const auto n=get(L"name");r.label=n&&n->type==Type::Str?tidy(n->text):r.id;
 if(r.label.empty()||r.label.size()>maxCellChars||std::any_of(r.label.begin(),r.label.end(),[](wchar_t q){return q<32||q==127||q==0x2028||q==0x2029;}))r.label=r.id;
 if(!where||!c)return detail(L"Polygon 또는 MultiPolygon의 coordinates가 필요합니다.");
 auto append=[&](const Json::Value& v){Poly p;if(!loadPolygon(v,p,count))return false;r.polys.push_back(std::move(p));return true;};
 if(where->is(L"Polygon")){if(append(*c))return true;}
 else if(where->is(L"MultiPolygon")&&c->type==Type::Ary&&!c->array.empty()&&c->array.size()<=128){
  for(const auto& p:c->array)if(!append(p))return detail(L"경도·위도의 범위, 고리 끝점, 날짜변경선 분할 및 좌표 한도를 확인하세요.");
  return true;
 }
 return detail(L"Polygon/MultiPolygon과 닫힌 고리가 필요합니다. 날짜변경선을 가로지르는 고리는 먼저 잘라 주세요.");
}
inline bool readMap(const Spec& s,Map& out,Issue& err){
 using Json::Type;
 out={};Json::Value j;
 const auto source=option(s,L"geojson");
 if(source.empty())return fail(err,L"지역 경계 GeoJSON을 먼저 불러오세요.");
 if(!Json::read(source,j,err))return false;
 const auto* type=j.get(L"type");auto join=option(s,L"join",L"id");
 if(join.empty()||join.size()>maxCellChars||join==L"properties.")return fail(err,L"지역을 연결할 GeoJSON ID나 속성 이름을 지정하세요.");
 size_t count=0;
 auto one=[&](const Json::Value& f)->bool{
  Region region;
  if(!geometry(f,region,join,count,err,int(out.regions.size())))return false;
  if(!out.ids.emplace(region.id,out.regions.size()).second)return fail(err,L"GeoJSON에 같은 지역 ID가 두 번 있습니다: "+region.id);
  out.regions.push_back(std::move(region));return true;
 };
 if(type&&type->is(L"FeatureCollection")){
  auto data=j.get(L"features");
  if(!data||data->type!=Type::Ary||data->array.empty()||data->array.size()>maxFeatures)
   return fail(err,L"GeoJSON FeatureCollection에 지역 1–128개가 필요합니다.");
  for(const auto& f:data->array)if(!one(f))return false;
 }else if(type&&type->is(L"Feature")){if(!one(j))return false;}
 else return fail(err,L"지역 ID가 있는 GeoJSON FeatureCollection 또는 Feature를 선택하세요.");
 if(!projectionFor(out.regions,out.projection))return fail(err,L"지도에 가로와 세로 범위를 갖는 경계가 필요합니다.");
 for(auto& r:out.regions){
  for(auto& poly:r.polys){
   for(auto& ring:poly.rings){
    for(auto& p:ring)p=out.projection(p);
    const double longest=180.*out.projection.co+1e-6;
    for(size_t i=0;i<ring.size();++i)if(std::abs(ring[i].x-ring[(i+1)%ring.size()].x)>longest)
     return fail(err,L"지도 절단선을 넘는 고리가 있습니다. 이 지역 경계를 나누어 가져오세요: "+r.id);
   }
   if(!topology(poly.rings)||!measures(poly))return fail(err,L"지역 경계가 서로 교차하거나 구멍의 위치가 잘못됐습니다: "+r.id);
   r.bounds.combine(poly.bounds);r.area+=poly.area;r.centroid=add(r.centroid,mul(poly.centroid,poly.area));
  }
  r.centroid=mul(r.centroid,1./r.area);out.bounds.combine(r.bounds);
 }
 return true;
}
inline double near2(Pt p,Pt a,Pt b){
 auto w=sub(b,a),v=sub(p,a);double z=distance2(a,b);
 if(z<=1e-28)return distance2(p,a);
 return distance2(p,add(a,mul(w,std::clamp((w.x*v.x+w.y*v.y)/z,0.,1.))));
}
inline Ring simplify(const Ring& ring,double tolerance){
 if(ring.size()<=3)return ring;
 size_t opposite=1;
 for(size_t i=2;i<ring.size();++i)if(distance2(ring.front(),ring[i])>distance2(ring.front(),ring[opposite]))opposite=i;
 auto src=ring;src.push_back(ring.front());
 vector<bool> keep(src.size(),false);keep[0]=keep[opposite]=keep.back()=true;
 vector<std::pair<size_t,size_t>> splits={{0,opposite},{opposite,ring.size()}};
 while(!splits.empty()){
  auto [a,b]=splits.back();splits.pop_back();size_t at=b;double maxDist=tolerance*tolerance;
  for(size_t i=a+1;i<b;++i){double d=near2(src[i],src[a],src[b]);if(d>maxDist){at=i;maxDist=d;}}
  if(at<b){keep[at]=true;splits.push_back({a,at});splits.push_back({at,b});}
 }
 Ring out;
 for(size_t i=0;i<ring.size();++i)if(keep[i])out.push_back(src[i]);
 return out.size()>=3?out:ring;
}
inline size_t pathSize(const vector<Ring>& a){
 size_t n=0;for(const auto& ring:a)n+=ring.size()+1;return n;
}
inline bool vectorBudget(vector<Ring>& r,bool& simplified){
 if(pathSize(r)<=maxPathSteps)return true;
 const auto src=r;
 for(double tolerance:{.025,.04,.06,.085,.12}){
  vector<Ring> attempt;
  bool exact=true;
  for(const auto& ring:src){
   auto reduced=simplify(ring,tolerance);
   const double a=area(ring),b=area(reduced);
   if(reduced.size()<3||a*b<=0.||std::abs(a-b)>.0075*std::abs(a)){exact=false;break;}
   attempt.push_back(std::move(reduced));
  }
  if(exact&&pathSize(attempt)<=maxPathSteps&&topology(attempt)){r=std::move(attempt);simplified=true;return true;}
 }
 return false;
}
inline vector<Step> steps(const vector<Ring>& rings){
 vector<Step> v;v.reserve(pathSize(rings));
 for(const auto& ring:rings){
  v.push_back(Step::move(ring[0]));for(size_t i=1;i<ring.size();++i)v.push_back(Step::line(ring[i]));
  v.push_back(Step::close());
 }
 return v;
}
} // SocialPlot::Geography
