#include "chart_lower_portable.hpp"
#include <fstream>
#include <iostream>
#include <iomanip>
#include <codecvt>
#include <locale>
#include <sstream>
#include <cwctype>
#include <string>
#include "social_plot_compile.h"
using namespace SocialPlot;
std::string utf8(const std::wstring& s){
 #if WCHAR_MAX <= 0xffff
 std::wstring_convert<std::codecvt_utf8_utf16<wchar_t>> c;
 #else
 std::wstring_convert<std::codecvt_utf8<wchar_t>> c;
 #endif
 return c.to_bytes(s);
}
std::wstring wide(const std::string& s){
 #if WCHAR_MAX <= 0xffff
 std::wstring_convert<std::codecvt_utf8_utf16<wchar_t>> c;
 #else
 std::wstring_convert<std::codecvt_utf8<wchar_t>> c;
 #endif
 return c.from_bytes(s);
}
std::string json(std::string s){
 std::ostringstream o;o<<'"';
 for(unsigned char c:s){switch(c){case '"':o<<"\\\"";break;case '\\':o<<"\\\\";break;case '\n':o<<"\\n";break;case '\r':o<<"\\r";break;case '\t':o<<"\\t";break;default:if(c<32)o<<"\\u00"<<std::hex<<std::setw(2)<<std::setfill('0')<<int(c)<<std::dec;else o<<c;}}
 o<<'"';return o.str();
}
std::string xml(std::string s){std::string r;for(char c:s){switch(c){case '&':r+="&amp;";break;case '<':r+="&lt;";break;case '>':r+="&gt;";break;case '"':r+="&quot;";break;default:r+=c;}}return r;}
std::string hex(int c){if(c<0)return "none";std::ostringstream o;o<<'#'<<std::hex<<std::setfill('0')<<std::setw(6)<<c;return o.str();}
std::string err(const Issue& issue){return utf8(issue.message);}
std::string diagnostic(const Issue& issue){return "{\"message\":"+json(err(issue))+",\"row\":"+std::to_string(issue.row)+",\"col\":"+std::to_string(issue.col)+"}";}
std::string describe(const Spec& spec){
 std::ostringstream o;o<<"{\"kind\":"<<int(spec.kind)<<",\"name\":"<<json(utf8(std::wstring(name(spec.kind))))<<",\"columns\":[";
 bool first=true;for(const auto& c:columns(spec.kind,spec.options)){if(!first)o<<',';first=false;o<<"{\"name\":"<<json(utf8(c.title))<<",\"numeric\":"<<(c.numeric?"true":"false")<<",\"required\":"<<(c.required?"true":"false")<<'}';}
 o<<"],\"options\":[";first=true;
 for(const auto& a:editableOptions(spec.kind)){if(a.type==OptionType::LocalGeoJson)continue;if(!first)o<<',';first=false;
 o<<"{\"key\":"<<json(utf8(a.key))<<",\"label\":"<<json(utf8(a.label))<<",\"type\":"<<int(a.type)<<",\"choices\":[";bool flag=true;for(auto& c:a.choices){if(!flag)o<<',';flag=false;o<<"["<<json(utf8(c.first))<<","<<json(utf8(c.second))<<"]";}o<<"]}";}
 o<<"]}";return o.str();
}
std::string nativePrimitives(const Scene& scene){
 auto parts=GyobookExactChart::lower(scene); std::ostringstream o;o.imbue(std::locale::classic());o<<std::setprecision(17)<<'[';bool first=true;
 for(auto& p:parts){if(!first)o<<',';first=false;
 o<<"{\"kind\":"<<p.kind<<",\"x\":"<<p.x<<",\"y\":"<<p.y<<",\"w\":"<<p.w<<",\"h\":"<<p.h<<",\"pt\":"<<p.pt<<",\"step\":"<<p.step<<",\"stroke\":"<<p.stroke<<",\"bold\":"<<p.bold<<",\"align\":"<<p.align<<",\"fg\":"<<p.fg<<",\"bg\":"<<p.bg<<",\"idx\":"<<p.idx<<",\"text\":"<<json(utf8(p.text))<<'}';}
 o<<']';return o.str();
}
std::string svg(const Scene& s, double w,double h){
 std::ostringstream o;o.imbue(std::locale::classic());o<<std::setprecision(10);
 o<<"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\""<<w<<"mm\" height=\""<<h<<"mm\" viewBox=\"0 0 "<<w<<' '<<h<<"\">";
 o<<"<defs><pattern id=\"diag\" width=\"2\" height=\"2\" patternUnits=\"userSpaceOnUse\"><path d=\"M-1 1L1 -1 M0 2L2 0 M1 3L3 1\" stroke=\"#777\" stroke-width=\".18\"/></pattern><pattern id=\"rev\" width=\"2\" height=\"2\" patternUnits=\"userSpaceOnUse\"><path d=\"M-1 1L1 3 M0 0L2 2 M1 -1L3 1\" stroke=\"#777\" stroke-width=\".18\"/></pattern><pattern id=\"dots\" width=\"1.8\" height=\"1.8\" patternUnits=\"userSpaceOnUse\"><circle cx=\".9\" cy=\".9\" r=\".18\" fill=\"#777\"/></pattern></defs>";
 for(auto& d:s.items){
  double sw=d.stroke*25.4/72.;
  auto color=" fill=\""+hex(d.fill)+"\" stroke=\""+hex(d.edge)+"\" stroke-width=\""+std::to_string(sw)+"\" stroke-linejoin=\"round\" stroke-linecap=\"round\""+(d.dashed?" stroke-dasharray=\"1.5 .8\"":"");
  const auto& r=d.bounds;
  if(d.shape==Draw::Shape::Text){
    auto text=d.content;std::vector<std::wstring> lines;std::wstring row;std::wistringstream in(text);while(std::getline(in,row))lines.push_back(row);if(lines.empty())continue;
    double mm=d.pt*25.4/72., x=d.align==1?r.x+r.w/2:d.align==2?r.x+r.w:r.x;
    double center=r.y+r.h/2;const char* anchor=d.align==1?"middle":d.align==2?"end":"start";
    for(size_t i=0;i<lines.size();++i){
     double y=center+(double(i)-(lines.size()-1)/2.)*mm*1.15+mm*.30;
     o<<"<text x=\""<<x<<"\" y=\""<<y<<"\" text-anchor=\""<<anchor<<"\" font-family=\"Pretendard, Pretendard Variable, Noto Sans CJK KR, sans-serif\" font-size=\""<<mm<<"\" font-weight=\""<<(d.bold?700:400)<<"\" fill=\""<<hex(d.fill)<<"\">"<<xml(utf8(lines[i]))<<"</text>";
    }
  }else if(d.shape==Draw::Shape::Line){o<<"<line x1=\""<<d.p0.x<<"\" y1=\""<<d.p0.y<<"\" x2=\""<<d.p1.x<<"\" y2=\""<<d.p1.y<<'"'<<color<<"/>";}
  else if(d.shape==Draw::Shape::Rect){
   o<<"<rect x=\""<<r.x<<"\" y=\""<<r.y<<"\" width=\""<<r.w<<"\" height=\""<<r.h<<'"'<<color<<"/>";
   if(d.pattern!=Pattern::Solid)o<<"<rect x=\""<<r.x<<"\" y=\""<<r.y<<"\" width=\""<<r.w<<"\" height=\""<<r.h<<"\" fill=\"url(#"<<(d.pattern==Pattern::Diagonal?"diag":d.pattern==Pattern::ReverseDiagonal?"rev":"dots")<<")\"/>";
  }else if(d.shape==Draw::Shape::Ellipse){o<<"<ellipse cx=\""<<r.x+r.w/2<<"\" cy=\""<<r.y+r.h/2<<"\" rx=\""<<r.w/2<<"\" ry=\""<<r.h/2<<'"'<<color<<"/>";}
  else{
   o<<"<path d=\"";
   for(auto& n:d.nodes){if(n.kind==StepKind::Close)o<<"Z ";else if(n.kind==StepKind::Move)o<<"M "<<n.end.x<<' '<<n.end.y<<' ';else if(n.kind==StepKind::Line)o<<"L "<<n.end.x<<' '<<n.end.y<<' ';else o<<"C "<<n.c1.x<<' '<<n.c1.y<<' '<<n.c2.x<<' '<<n.c2.y<<' '<<n.end.x<<' '<<n.end.y<<' ';}
   o<<'"'<<color<<"/>";
  }
 }
 o<<"</svg>";return o.str();
}
bool compactKind(Kind k){return k==Kind::DecisionTree||k==Kind::PathDiagram||k==Kind::PainVAS||k==Kind::PainFaces;}
struct BoxY{double lo=1e9,hi=-1e9;void put(double y){lo=std::min(lo,y);hi=std::max(hi,y);}};
BoxY boundsY(const Draw& d){BoxY y;auto p=[&](Pt t){y.put(t.y);};if(d.shape==Draw::Shape::Line){p(d.p0);p(d.p1);}else if(d.shape==Draw::Shape::Path){for(auto& n:d.nodes){if(n.kind!=StepKind::Close)p(n.end);if(n.kind==StepKind::Cubic){p(n.c1);p(n.c2);}}}else{y.put(d.bounds.y);y.put(d.bounds.bottom());}return y;}
struct CompactMetric{double topGap=0,bottomGap=0;int textCount=0;};
CompactMetric measureCompact(const Spec&s,const Scene& v,Frame f){CompactMetric m;double pad=1.+mm(s,L"padding_mm",0.);auto heading=chartHeading(s,f.w-2.*pad,true);size_t hn=heading.run.lines.size();double miny=1e9,maxy=-1e9;for(size_t i=0;i<v.items.size();++i){const auto& d=v.items[i];if(d.shape==Draw::Shape::Text)++m.textCount;if(i<hn)continue;auto y=boundsY(d);miny=std::min(miny,y.lo);maxy=std::max(maxy,y.hi);}if(miny<=maxy){m.topGap=std::max(0.,miny-pad-heading.run.strip);m.bottomGap=std::max(0.,f.h-pad-maxy);}return m;}
bool sameCompact(const Scene&a,const Scene&b,Kind k){
 using S=Draw::Shape;std::vector<const Draw*> at,bt,ar,br;for(auto&d:a.items){if(d.shape==S::Text)at.push_back(&d);if(d.shape==S::Rect||d.shape==S::Ellipse)ar.push_back(&d);}for(auto&d:b.items){if(d.shape==S::Text)bt.push_back(&d);if(d.shape==S::Rect||d.shape==S::Ellipse)br.push_back(&d);}if(at.size()!=bt.size())return false;
 auto order=[](auto a,auto b){return std::tie(a->content,a->bold,a->align,a->pt)<std::tie(b->content,b->bold,b->align,b->pt);};std::sort(at.begin(),at.end(),order);std::sort(bt.begin(),bt.end(),order);
 for(size_t i=0;i<at.size();++i)if(at[i]->content!=bt[i]->content||at[i]->bold!=bt[i]->bold||bt[i]->pt+.06<at[i]->pt)return false;
 if(ar.size()!=br.size())return false;for(size_t i=0;i<ar.size();i++)if(ar[i]->shape!=br[i]->shape||br[i]->bounds.w+.2<ar[i]->bounds.w*.98||br[i]->bounds.h+.2<ar[i]->bounds.h*.98)return false;
 if(k==Kind::PainVAS){auto ruler=[](const Scene&s){double d=0;for(auto&x:s.items)if(x.shape==Draw::Shape::Line&&std::abs(x.p0.y-x.p1.y)<.001)d=std::max(d,std::abs(x.p0.x-x.p1.x));return d;};if(std::abs(ruler(a)-ruler(b))>.001)return false;}
 return true;
}
std::string compact(const Spec& spec,double w,double h,Issue& issue){Frame base{w,h};Scene orig;if(!compile(spec,base,orig,issue))return {};if(!compactKind(spec.kind))return "{}";auto metric=measureCompact(spec,orig,base),best=metric;double bestH=h;
 for(double yy=30.;yy<h-.99;yy+=1.){Scene cand;Issue err;if(!compile(spec,{w,yy},cand,err)||!sameCompact(orig,cand,spec.kind))continue;auto m=measureCompact(spec,cand,{w,yy});if(m.topGap>metric.topGap+.2)continue;if(m.topGap+1.0<metric.topGap||yy<=h*.8){bestH=yy;best=m;break;}}
 std::ostringstream out;out.imbue(std::locale::classic());out<<"{\"width\":"<<w<<",\"height\":"<<bestH<<",\"originalHeight\":"<<h<<",\"topGapBefore\":"<<metric.topGap<<",\"topGapAfter\":"<<best.topGap<<",\"bottomGapBefore\":"<<metric.bottomGap<<",\"bottomGapAfter\":"<<best.bottomGap<<",\"textCount\":"<<best.textCount<<"}";return out.str();}
int main(int argc,char** argv){
 try{
  std::ios::sync_with_stdio(false);
  if(argc==2&&std::string(argv[1])=="catalog"){
   std::cout<<'[';for(int i=1;i<=kindCount;i++){if(i>1)std::cout<<',';Spec s=example(Kind(i));Issue issue;std::wstring data;encode(s,data,issue);std::string info=describe(s);info.pop_back();std::cout<<info<<",\"sample\":"<<json(utf8(data))<<'}';}std::cout<<']';return 0;
  }
  if(argc<2){std::cerr<<"usage: catalog | describe < stdin | render W H < stdin";return 2;}
  std::string input((std::istreambuf_iterator<char>(std::cin)),{});
  Spec spec;Issue issue;
  bool diagnosticMode=argc==4&&std::string(argv[1])=="render-diagnostic";if(!decode(wide(input),spec,issue)){std::cerr<<(diagnosticMode?diagnostic(issue):err(issue));return 3;}
  if(std::string(argv[1])=="describe"){std::cout<<describe(spec);return 0;}
  if(argc==4&&std::string(argv[1])=="compact"){
   auto result=compact(spec,std::stod(argv[2]),std::stod(argv[3]),issue);if(result.empty()){std::cerr<<err(issue);return 4;}std::cout<<result;return 0;
  }
  if(argc==3&&std::string(argv[1])=="korea-map"){
   std::ifstream f(argv[2],std::ios::binary);if(!f){std::cerr<<"Korea boundary asset missing";return 4;}std::string data((std::istreambuf_iterator<char>(f)),{});Geography::BundledMapPlan p;
   if(!Geography::prepareBundledMap(spec,wide(data),L"geoBoundaries / Natural Earth (Public Domain)",L"2021",p,issue)){std::cerr<<err(issue);return 4;}
   std::wstring encoded;if(!encode(p.proposed,encoded,issue)){std::cerr<<err(issue);return 4;}
   std::cout<<"{\"text\":"<<json(utf8(encoded))<<",\"retained\":"<<p.retainedRows<<",\"empty\":"<<p.emptyRegions<<",\"replacedExample\":"<<(p.replacedBuiltInExample?"true":"false")<<",\"unmatched\":[";bool first=true;for(auto& id:p.unmatchedWithData){if(!first)std::cout<<',';first=false;std::cout<<json(utf8(id));}std::cout<<"]}";return 0;
  }
 if(argc==4&&std::string(argv[1])=="native-primitives"){
 Frame f{std::stod(argv[2]),std::stod(argv[3])};Scene s;if(!compile(spec,f,s,issue)){std::cerr<<err(issue);return 4;}std::cout<<nativePrimitives(s);return 0;
 }
 if(argc==4&&(std::string(argv[1])=="render"||diagnosticMode)){
   Frame f{std::stod(argv[2]),std::stod(argv[3])};Scene s;
   if(!compile(spec,f,s,issue)){std::cerr<<(diagnosticMode?diagnostic(issue):err(issue));return 4;}
   std::cout<<svg(s,f.w,f.h);return 0;
  }
  return 5;
 }catch(const std::exception& e){std::cerr<<e.what();return 6;}
}
