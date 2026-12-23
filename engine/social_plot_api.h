#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <initializer_list>
#include <limits>
#include <locale>
#include <map>
#include <optional>
#include <sstream>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

namespace SocialPlot {
inline constexpr int nativeKind=10, flowId=931;
// UI commands are routed before the existing >=1000 plate dispatch.
inline constexpr int galleryCommand=969, editCommand=968, variantCommandBase=1600;
enum class Kind:int {
 Bar=1,GroupedBar,StackedBar,Lollipop,Dumbbell,Bullet,Radar,
 Line,Area,StackedArea,Slope,Sparkline,Stream,
 Histogram,KDE,BoxPlot,Violin,Ridgeline,Lorenz,
 Scatter,Bubble,Heatmap,PairPlot,
 Pie,Donut,Treemap,Waffle,Likert,
 Sankey,Network,Chord,WordCloud,DecisionTree,PathDiagram,
 Choropleth,Cartogram,DotDensity,Nps,PainVAS,PainFaces,Questionnaire,TreatmentTracking
};
inline constexpr int kindCount=int(Kind::TreatmentTracking);
constexpr bool known(Kind k){return int(k)>=1&&int(k)<=kindCount;}
enum class Mode:int {Color=1,Mono=2};
constexpr bool known(Mode m){return m==Mode::Color||m==Mode::Mono;}
struct Pt{double x=0.,y=0.;};
struct Rect{
 double x=0.,y=0.,w=0.,h=0.;
 double right()const{return x+w;}double bottom()const{return y+h;}
};
struct Frame{double w=0.,h=0.;};
struct Issue{int row=-1,col=-1;std::wstring message;};
struct Spec{
 Kind kind=Kind::Bar;Mode mode=Mode::Color;
 std::wstring title,xLabel,yLabel;
 std::vector<std::vector<std::wstring>> rows;
 std::map<std::wstring,std::wstring> options;
};
inline std::wstring_view option(const Spec& s,std::wstring_view name,std::wstring_view fallback={}){
 auto p=s.options.find(std::wstring(name));return p==s.options.end()?fallback:std::wstring_view(p->second);
}
inline bool fail(Issue& e,std::wstring message,int row=-1,int col=-1){e={row,col,std::move(message)};return false;}
inline constexpr size_t maxRows=1024,maxColumns=8,maxCellChars=128,maxTitleChars=96,maxDraws=4096,maxPathSteps=240;
inline constexpr size_t maxGeoChars=400000;
enum class NumberState {Missing,Valid,Invalid};
struct Number{NumberState state=NumberState::Missing;double value=0.; explicit operator bool()const{return state==NumberState::Valid;}};
inline Number parseNumber(std::wstring_view s){
 auto space=[](wchar_t c){return c==L' '||c==L'\u3000'||c==L'\t'||c==L'\u00a0';};
 while(!s.empty()&&space(s.front()))s.remove_prefix(1);
 while(!s.empty()&&space(s.back()))s.remove_suffix(1);
 if(s.empty()||s==L"—"||s==L"NA")return {};
 if(s.size()>42)return {NumberState::Invalid,0.};
 std::wstring t(s);
 for(auto& c:t){
  if(c==0x2212||c==0xff0d)c=L'-';
  else if(c==0xff0b)c=L'+';
  else if(c==0xff0e)c=L'.';
  else if(c>=0xff10&&c<=0xff19)c=c-0xff10+L'0';
 }
 std::wistringstream stream(t);stream.imbue(std::locale::classic());stream>>std::noskipws;
 double v=0.;if(!(stream>>v)||stream.peek()!=std::char_traits<wchar_t>::eof()||!std::isfinite(v)||std::abs(v)>1.e12)return {NumberState::Invalid,0.};
 return {NumberState::Valid,v==0.?0.:v};
}
struct Range {
 double lo=0.,hi=1.;
 bool valid()const{return std::isfinite(lo)&&std::isfinite(hi)&&lo<hi;}
 double norm(double x)const{return valid()?(x-lo)/(hi-lo):.5;}
 double at(double x,double left,double right)const{return left+norm(x)*(right-left);}
};
inline Range expanded(double lo,double hi,bool includeZero=false){
 if(includeZero){lo=std::min(0.,lo);hi=std::max(0.,hi);}
 if(!(std::isfinite(lo)&&std::isfinite(hi)&&hi>=lo))return {};
 if(hi==lo){const auto margin=std::max(1.,std::abs(lo)*.06);lo-=margin;hi+=margin;}
 return {lo,hi};
}
inline constexpr int paper=0xffffff,ink=0x1b2630,muted=0x53606d,rule=0xd8dee5,axis=0x5a6673;
inline constexpr int palette[]={0x237c78,0x315a96,0xae5134,0x82508b,0x74743a,0x326b85,0x994960,0x455063};
inline constexpr int printPalette[]={0x333333,0x665f5a,0x858585,0xaaaaaa,0xc4c4c4,0xe1e1e1,0x575757,0x969696};
inline int gray(int c){
 if(c<0)return c;const int v=(30*((c>>16)&255)+59*((c>>8)&255)+11*(c&255)+50)/100;
 return v*0x010101;
}
inline int series(size_t i,Mode mode=Mode::Color){return mode==Mode::Mono?gray(printPalette[i%8]):palette[i%8];}
enum class Pattern:int {Solid=0,Diagonal,ReverseDiagonal,Dots};
enum class StepKind:uint8_t {Move,Line,Cubic,Close};
struct Step{
 StepKind kind;Pt end{},c1{},c2{};
 static Step move(Pt end){return {StepKind::Move,end};}
 static Step line(Pt end){return {StepKind::Line,end};}
 static Step cubic(Pt c1,Pt c2,Pt end){return {StepKind::Cubic,end,c1,c2};}
 static Step close(){return {StepKind::Close};}
};
struct Draw{
 enum class Shape:uint8_t {Text,Line,Rect,Ellipse,Path};
 Shape shape;Rect bounds{};
 Pt p0{},p1{};
 std::vector<Step> nodes;
 std::wstring content;
 double pt=9.,stroke=.55;
 int fill=-1,edge=-1,align=0;
 bool bold=false,dashed=false;
 Pattern pattern=Pattern::Solid;
};
struct Scene{
 Mode mode=Mode::Color;
 std::vector<Draw> items;
 bool overflow=false;
 explicit Scene(Mode value=Mode::Color):mode(value){}
 int tone(size_t i)const{return series(i,mode);}
 int color(int c)const{return mode==Mode::Mono?gray(c):c;}
 bool append(Draw d){
  if(items.size()>=maxDraws){overflow=true;return false;}
  d.fill=color(d.fill);d.edge=color(d.edge);
  if(mode==Mode::Color)d.pattern=Pattern::Solid;
  items.push_back(std::move(d));return true;
 }
 // All coordinates are physical millimeters; typographic sizes/strokes are points.
 bool text(Rect r,std::wstring s,double pt=9.,int c=ink,int align=0,bool bold=false){
  Draw d{Draw::Shape::Text};d.bounds=r;d.content=std::move(s);d.pt=pt;
  d.fill=c;d.align=align;d.bold=bold;return append(std::move(d));
 }
 // Choose the higher-contrast ink using relative luminance. In print mode
 // interrupt the hatch under the glyphs with the segment's own fill.
 void onFill(Rect box,std::wstring textValue,double size,int bg,int align=1){
  auto linear=[](int c){double x=(c&255)/255.;return x<=.04045?x/12.92:std::pow((x+.055)/1.055,2.4);};
  double luminance=.2126*linear(bg>>16)+.7152*linear(bg>>8)+.0722*linear(bg);
  if(mode==Mode::Mono)rect(box,bg);
  text(box,std::move(textValue),size,luminance<=.1833?paper:0x000000,align,true);
 }
 bool line(Pt a,Pt b,int edge=axis,double stroke=.55,bool dashed=false){
  Draw d{Draw::Shape::Line};d.p0=a;d.p1=b;d.edge=edge;d.stroke=stroke;d.dashed=dashed;return append(std::move(d));
 }
 bool rect(Rect r,int fill,int edge=-1,double stroke=.55,Pattern pattern=Pattern::Solid){
  Draw d{Draw::Shape::Rect};d.bounds=r;d.fill=fill;d.edge=edge;d.stroke=stroke;d.pattern=pattern;return append(std::move(d));
 }
 bool ellipse(Rect r,int fill,int edge=-1,double stroke=.55){
  Draw d{Draw::Shape::Ellipse};d.bounds=r;d.fill=fill;d.edge=edge;d.stroke=stroke;return append(std::move(d));
 }
 bool path(std::vector<Step> steps,int fill=-1,int edge=axis,double stroke=.55){
  if(steps.empty()||steps.size()>maxPathSteps){overflow=true;return false;}
  Draw d{Draw::Shape::Path};d.nodes=std::move(steps);d.fill=fill;d.edge=edge;d.stroke=stroke;return append(std::move(d));
 }
 // Radian angles clockwise in the frame's screen coordinate system. Ring
 // sectors run the inner boundary in reverse, preserving native nonzero fill.
 bool wedge(Pt center,double inner,double outer,double start,double sweep,int fill,int edge=-1,double stroke=.55){
  constexpr double tau=6.2831853071795864769;
  if(!std::isfinite(center.x+center.y+inner+outer+start+sweep)||inner<0.||outer<=inner||std::abs(sweep)>.000001+tau)return false;
  if(std::abs(sweep)<1.e-9)return true;
  auto point=[&](double radius,double theta){return Pt{center.x+radius*std::cos(theta),center.y+radius*std::sin(theta)};};
  std::vector<Step> v;
  auto arc=[&](double radius,double a,double delta){
   int n=std::max(1,int(std::ceil(std::abs(delta)/(tau*.25))));
   const double step=delta/n;
   for(int i=0;i<n;++i){
    const double k=4./3.*std::tan(step*.25)*radius,b=a+step;
    auto s=point(radius,a),t=point(radius,b);
    Pt c1{s.x-k*std::sin(a),s.y+k*std::cos(a)};
    Pt c2{t.x+k*std::sin(b),t.y-k*std::cos(b)};
    v.push_back(Step::cubic(c1,c2,t));a=b;
   }
  };
  v.push_back(Step::move(point(outer,start)));arc(outer,start,sweep);
  if(inner>0.){
   v.push_back(Step::line(point(inner,start+sweep)));arc(inner,start+sweep,-sweep);
  }else v.push_back(Step::line(center));
  v.push_back(Step::close());return path(std::move(v),fill,edge,stroke);
 }
 bool polyline(const std::vector<Pt>& p,int edge=axis,double stroke=.55){
  if(p.size()<2)return true;
  std::vector<Step> a;a.reserve(p.size());a.push_back(Step::move(p[0]));
  for(size_t i=1;i<p.size();i++)a.push_back(Step::line(p[i]));
  return path(std::move(a),-1,edge,stroke);
 }
 bool polygon(const std::vector<Pt>& p,int fill,int edge=-1,double stroke=.55){
  if(p.size()<3)return true;
  std::vector<Step> a;a.reserve(p.size()+1);a.push_back(Step::move(p[0]));
  for(size_t i=1;i<p.size();i++)a.push_back(Step::line(p[i]));
  a.push_back(Step::close());return path(std::move(a),fill,edge,stroke);
 }
};
struct Column{std::wstring title;bool numeric;bool required;};
enum class OptionType{Choice,Number,Text,LocalGeoJson};
struct OptionField{const wchar_t* key;const wchar_t* label;OptionType type;std::vector<std::pair<std::wstring,std::wstring>> choices;};
std::vector<OptionField> editableOptions(Kind);
std::vector<Column> columns(Kind,const std::map<std::wstring,std::wstring>&);
std::wstring_view name(Kind);
Spec example(Kind);
bool compile(const Spec&,Frame,Scene&,Issue&);
bool encode(const Spec&,std::wstring&,Issue&);
bool decode(std::wstring_view,Spec&,Issue&);
namespace Compare{bool build(const Spec&,Frame,Scene&,Issue&);}
namespace Trend{bool build(const Spec&,Frame,Scene&,Issue&);bool sparklineCell(const Spec&,size_t series,Frame,Scene&,Issue&);}
namespace Distribution{bool build(const Spec&,Frame,Scene&,Issue&);}
namespace Relation{bool build(const Spec&,Frame,Scene&,Issue&);}
namespace Composition{bool build(const Spec&,Frame,Scene&,Issue&);}
namespace NetworkFlow{bool build(const Spec&,Frame,Scene&,Issue&);}
namespace Geography{bool build(const Spec&,Frame,Scene&,Issue&);}
} // namespace SocialPlot
