#pragma once
// Portable transliteration of R54.5 SocialPlotBlock::lower/expand and chart
// text y adjustment in ExportPlan. Coordinates are mm; pt units unchanged.
#include "social_plot_api.h"
#include <algorithm>
#include <cmath>
#include <stdexcept>
namespace GyobookExactChart {
using namespace SocialPlot;
struct Part {
 double x=0,y=0,w=0,h=0,pt=11.5,step=1.55,stroke=.55;
 int page=0,kind=0,bold=0,align=0,fg=0x161616,bg=-1,idx=0;
 std::wstring text;
};
inline Part line(Pt a,Pt b,int edge,double width,bool dashed=false){
 Part p;p.x=std::min(a.x,b.x);p.y=std::min(a.y,b.y);p.w=std::abs(b.x-a.x);p.h=std::abs(b.y-a.y);
 p.kind=3;p.align=(a.x>b.x?1:0)|(a.y>b.y?2:0)|(dashed?4:0);p.stroke=width;p.fg=edge;p.bg=-1;return p;
}
inline bool path(const Draw& d,Part& p){
 double l=1e9,t=1e9,r=-1e9,b=-1e9;auto watch=[&](Pt v){l=std::min(l,v.x);r=std::max(r,v.x);t=std::min(t,v.y);b=std::max(b,v.y);};
 bool live=false,drawn=false;
 for(auto v:d.nodes){if(v.kind==StepKind::Close){live=false;continue;}if(v.kind==StepKind::Move)live=true;else if(live)drawn=true;else return false;watch(v.end);if(v.kind==StepKind::Cubic){watch(v.c1);watch(v.c2);}}
 if(!drawn||!std::isfinite(l+t+r+b)||l>r||t>b)return false;
 p.x=l;p.y=t;p.w=std::max(.02,r-l);p.h=std::max(.02,b-t);p.kind=8;p.fg=d.edge;p.bg=d.fill;
 auto pos=[&](Pt v){return std::to_wstring(std::clamp(int(std::lround(1000.*(v.x-l)/p.w)),0,1000))+L" "+std::to_wstring(std::clamp(int(std::lround(1000.*(v.y-t)/p.h)),0,1000));};
 for(auto v:d.nodes){if(!p.text.empty())p.text+=L' ';switch(v.kind){case StepKind::Move:p.text+=L"M "+pos(v.end);break;case StepKind::Line:p.text+=L"L "+pos(v.end);break;case StepKind::Cubic:p.text+=L"C "+pos(v.c1)+L" "+pos(v.c2)+L" "+pos(v.end);break;case StepKind::Close:p.text+=L'Z';break;}}
 return true;
}
inline void append(std::vector<Part>&v,Part p){if(v.size()>=18000)throw std::runtime_error("native chart part limit");v.push_back(std::move(p));}
inline void pattern(const Draw& d,std::vector<Part>& v){
 if(d.pattern==Pattern::Solid||d.bounds.w<1.6||d.bounds.h<1.6)return;
 const double l=d.bounds.x+.3,t=d.bounds.y+.3,w=d.bounds.w-.6,h=d.bounds.h-.6;
 int mk=gray(d.fill)<0x777777?0xdcdcdc:0x8c8c8c;
 if(d.pattern==Pattern::Dots){double s=std::max(2.4,std::sqrt(w*h/160.));for(double y=s*.5;y<=h-.2;y+=s)for(double x=s*.5;x<=w-.2;x+=s){Part a;a.x=l+x-.13;a.y=t+y-.13;a.w=a.h=.25;a.kind=2;a.fg=-1;a.bg=mk;append(v,a);}}
 else {const double gap=std::max(2.2,(w+h)/95.);for(double s=gap*.5;s<w+h-.1;s+=gap){const auto x0=std::max(0.,s-h),x1=std::min(w,s),y0=std::max(0.,s-w),y1=std::min(h,s);if(x1-x0<.15||y1-y0<.15)continue;Pt a{l+x0,t+y1},b{l+x1,t+y0};if(d.pattern==Pattern::ReverseDiagonal)std::swap(a.y,b.y);append(v,line(a,b,mk,.30));}}
}
inline std::vector<Part> lower(const Scene& scene,double x=0,double y=0,int page=0){
 std::vector<Part> out;out.reserve(scene.items.size());
 for(const auto& d:scene.items){Part p;p.x=d.bounds.x;p.y=d.bounds.y;p.w=d.bounds.w;p.h=d.bounds.h;p.stroke=d.stroke;
 switch(d.shape){
 case Draw::Shape::Text:
 if(d.content.empty())continue;p.kind=0;p.fg=d.fill;p.bg=-1;p.pt=d.pt;p.step=1.20;p.align=d.align;p.bold=d.bold;
 if(p.h<=p.pt*.625||d.content.find_first_not_of(L"0123456789.,+-−% /:·()")==std::wstring::npos)p.idx=-1;p.text=d.content;break;
 case Draw::Shape::Line:if(d.edge<0||std::abs(d.p0.x-d.p1.x)+std::abs(d.p0.y-d.p1.y)<1e-7)continue;p=line(d.p0,d.p1,d.edge,d.stroke,d.dashed);break;
 case Draw::Shape::Rect:case Draw::Shape::Ellipse:if(p.w<=.0001||p.h<=.0001)continue;p.kind=d.shape==Draw::Shape::Rect?1:2;p.fg=d.edge;p.bg=d.fill;break;
 case Draw::Shape::Path:if(!path(d,p))throw std::runtime_error("native chart path invalid");break;
 }
 append(out,p);if(d.shape==Draw::Shape::Rect)pattern(d,out);
 }if(out.empty())throw std::runtime_error("empty chart scene");
 for(auto& p:out){p.x+=x;p.y+=y;p.page=page;}
 return out;
}
// Use actual native/portable measured wrap rows (single-line when idx=-1).
inline double printY(const Part& p,size_t lineCount,bool sparkCell=false){
 if(p.kind||sparkCell||!lineCount)return p.y;const auto em=p.pt*25.4/72.;
 return p.y+std::max(-.12,(p.h-(.99+(lineCount-1)*p.step)*em)*.5);
}
inline double typstLineTop(const Part& p,size_t i,size_t n,bool sparkCell=false){return printY(p,n,sparkCell)+(i*p.step*p.pt+.12*p.pt)*25.4/72.;}
}

