#pragma once
#include "social_plot_catalog.h"

#if __has_include("social_plot_compare.h")
#include "social_plot_compare.h"
#define GYO_SOCIAL_COMPARE 1
#endif
#if __has_include("social_plot_trend.h")
#include "social_plot_trend.h"
#define GYO_SOCIAL_TREND 1
#endif
#if __has_include("social_plot_distribution.h")
#include "social_plot_distribution.h"
#define GYO_SOCIAL_DISTRIBUTION 1
#endif
#if __has_include("social_plot_relation.h")
#include "social_plot_relation.h"
#define GYO_SOCIAL_RELATION 1
#endif
#if __has_include("social_plot_composition.h")
#include "social_plot_composition.h"
#define GYO_SOCIAL_COMPOSITION 1
#endif
#if __has_include("social_plot_flow.h")
#include "social_plot_flow.h"
#define GYO_SOCIAL_FLOW 1
#endif
#if __has_include("social_plot_geography.h")
#include "social_plot_geography.h"
#define GYO_SOCIAL_GEO 1
#endif

#if __has_include("social_plot_nps.h")
#include "social_plot_nps.h"
#define GYO_SOCIAL_NPS 1
#endif
#if __has_include("social_plot_pain_vas.h")
#include "social_plot_pain_vas.h"
#define GYO_SOCIAL_PAIN_VAS 1
#endif

#if __has_include("social_plot_pain_faces.h")
#include "social_plot_pain_faces.h"
#define GYO_SOCIAL_PAIN_FACES 1
#endif
#if __has_include("social_plot_questionnaire.h")
#include "social_plot_questionnaire.h"
#define GYO_SOCIAL_QUESTIONNAIRE 1
#endif

#if __has_include("social_plot_treatment_tracking.h")
#include "social_plot_treatment_tracking.h"
#define GYO_SOCIAL_TRACKING 1
#endif

namespace SocialPlot {
inline bool isAvailable(Kind k){
 const int n=int(k);
 if(!known(k))return false;
 #ifdef GYO_SOCIAL_COMPARE
 if(n<=7)return true;
 #endif
 #ifdef GYO_SOCIAL_TREND
 if(n>=8&&n<=13)return true;
 #endif
 #ifdef GYO_SOCIAL_DISTRIBUTION
 if(n>=14&&n<=19)return true;
 #endif
 #ifdef GYO_SOCIAL_RELATION
 if(n>=20&&n<=23)return true;
 #endif
 #ifdef GYO_SOCIAL_COMPOSITION
 if(n>=24&&n<=28)return true;
 #endif
 #ifdef GYO_SOCIAL_FLOW
 if(n>=29&&n<=34)return true;
 #endif
 #ifdef GYO_SOCIAL_GEO
 if(n>=35&&n<=37)return true;
 #endif
 #ifdef GYO_SOCIAL_NPS
 if(k==Kind::Nps)return true;
 #endif
 #ifdef GYO_SOCIAL_PAIN_VAS
 if(k==Kind::PainVAS)return true;
 #endif
 #ifdef GYO_SOCIAL_PAIN_FACES
 if(k==Kind::PainFaces)return true;
 #endif
 #ifdef GYO_SOCIAL_QUESTIONNAIRE
 if(k==Kind::Questionnaire)return true;
 #endif
 #ifdef GYO_SOCIAL_TRACKING
 if(k==Kind::TreatmentTracking)return true;
 #endif
 return false;
}
inline bool family(const Spec&s,Frame f,Scene& scene,Issue& issue){
 const int n=int(s.kind);
 #ifdef GYO_SOCIAL_COMPARE
 if(n>=1&&n<=7)return Compare::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_TREND
 if(n>=8&&n<=13)return Trend::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_DISTRIBUTION
 if(n>=14&&n<=19)return Distribution::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_RELATION
 if(n>=20&&n<=23)return Relation::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_COMPOSITION
 if(n>=24&&n<=28)return Composition::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_FLOW
 if(n>=29&&n<=34)return NetworkFlow::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_GEO
 if(n>=35&&n<=37)return Geography::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_NPS
 if(s.kind==Kind::Nps)return Nps::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_PAIN_VAS
 if(s.kind==Kind::PainVAS)return PainVAS::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_PAIN_FACES
 if(s.kind==Kind::PainFaces)return PainFaces::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_QUESTIONNAIRE
 if(s.kind==Kind::Questionnaire)return Questionnaire::build(s,f,scene,issue);
 #endif
 #ifdef GYO_SOCIAL_TRACKING
 if(s.kind==Kind::TreatmentTracking)return TreatmentTracking::build(s,f,scene,issue);
 #endif
 return fail(issue,L"이 차트 종류는 실행 파일에 아직 포함되어 있지 않습니다.");
}
inline bool validatePicture(const Scene& s,Frame f,Issue& issue){
 if(s.items.empty())return fail(issue,L"표시할 수 있는 도표 요소가 없습니다.");
 if(s.overflow||s.items.size()>maxDraws)return fail(issue,L"이 데이터를 한 그래프에 표시하기에는 요소 수가 너무 많습니다.");
 constexpr double epsilon=.055;
 auto coord=[&](Pt p){return std::isfinite(p.x+p.y)&&p.x>=-epsilon&&p.y>=-epsilon&&p.x<=f.w+epsilon&&p.y<=f.h+epsilon;};
 auto box=[&](const Rect& r){return std::isfinite(r.w+r.h)&&r.w>=0.&&r.h>=0.&&coord({r.x,r.y})&&coord({r.right(),r.bottom()});};
 auto inkRange=[](int c){return c>=-1&&c<=0xffffff;};
 size_t points=0;
 for(const auto& d:s.items){
  if(!inkRange(d.fill)||!inkRange(d.edge)||!std::isfinite(d.stroke)||d.stroke<=0.||d.stroke>12.)
    return fail(issue,L"도표의 선 굵기 또는 색상 형식이 잘못되었습니다.");
  switch(d.shape){
  case Draw::Shape::Text:
   if(!box(d.bounds)||d.pt<4.||d.pt>78.||!std::isfinite(d.pt)||d.align<0||d.align>2||
      d.content.size()>maxCellChars*2||!safeControl(d.content,true))
    return fail(issue,L"도표의 글자가 인쇄 영역을 벗어났거나 형식이 잘못되었습니다.");
   break;
  case Draw::Shape::Line:
   if(!coord(d.p0)||!coord(d.p1))return fail(issue,L"도표의 선이 그리기 영역 밖에 있습니다.");
   break;
  case Draw::Shape::Rect:case Draw::Shape::Ellipse:
   if(!box(d.bounds))return fail(issue,L"도표의 도형이 그리기 영역 밖에 있습니다.");
   break;
  case Draw::Shape::Path:{
   if(d.nodes.empty()||d.nodes.size()>maxPathSteps||points+d.nodes.size()>42000)
    return fail(issue,L"도표 경로에 포함된 좌표가 너무 많습니다.");
   points+=d.nodes.size();
   bool open=false;
   for(const auto& p:d.nodes){
    if(p.kind==StepKind::Move){if(!coord(p.end))return fail(issue,L"도표 경로의 시작점을 확인하세요.");open=true;}
    else if(!open)return fail(issue,L"도표 경로의 시작점이나 닫힘 상태를 확인하세요.");
    else if(p.kind==StepKind::Close)open=false;
    else if(!coord(p.end)||p.kind==StepKind::Cubic&&(!coord(p.c1)||!coord(p.c2)))
     return fail(issue,L"도표의 곡선이 그리기 영역 밖에 있습니다.");
   }
   break;
  }
  }
 }
 return true;
}
inline void translateDraw(Draw& item,double dx,double dy){
 item.bounds.x+=dx;item.bounds.y+=dy;
 item.p0.x+=dx;item.p0.y+=dy;item.p1.x+=dx;item.p1.y+=dy;
 for(auto& p:item.nodes){
  p.end.x+=dx;p.end.y+=dy;
  if(p.kind==StepKind::Cubic){p.c1.x+=dx;p.c1.y+=dy;p.c2.x+=dx;p.c2.y+=dy;}
 }
}
// Keep the saved title verbatim. Lay out what is printed with a measured two-line
// allowance; when the data pane needs that height, use a readable single line.
inline double titleMm(std::wstring_view s,double pt){
 double u=0.;for(size_t i=0;i<s.size();i++){wchar_t c=s[i];
  if(c>=0xd800&&c<=0xdbff&&i+1<s.size()&&s[i+1]>=0xdc00&&s[i+1]<=0xdfff){u+=1.05;++i;continue;}
  if(c>=0x300&&c<=0x36f)continue;
  if(c==L' '||c==L'\t')u+=.34;
  else if(c>=0x2e80)u+=1.04;
  else if(c==L'W'||c==L'M'||c==L'@')u+=.92;
  else if(c==L'i'||c==L'l'||c==L'.'||c==L':'||c==L','||c==L'\''||c==L'!')u+=.34;
  else if(c>=L'A'&&c<=L'Z')u+=.73;
  else u+=.62;
 }
 return u*pt*25.4/72.;
}
inline std::wstring trimHeading(std::wstring_view s){
 std::wstring out; for(auto c:s){
  if(c==L'\r'||c==L'\n'||c==L'\t'||c==L' '){if(!out.empty()&&out.back()!=L' ')out.push_back(L' ');}
  else out.push_back(c);
 }
 if(!out.empty()&&out.back()==L' ')out.pop_back();return out;
}
inline bool titleSplitSafe(std::wstring_view v,size_t i){
 if(i==0||i>=v.size())return true;
 const auto c=v[i];return !(c>=0xdc00&&c<=0xdfff)&&!(c>=0x300&&c<=0x36f)&&c!=0x200d&&v[i-1]!=0x200d;
}
struct HeadingRun{std::vector<std::wstring> lines;double pt=10.5;double strip=0.;};
inline HeadingRun layoutHeading(std::wstring_view raw,double width,bool allowTwo){
 HeadingRun h;auto v=trimHeading(raw);if(v.empty())return h;
 const double avail=std::max(0.,width-1.0);h.strip=6.;
 if(titleMm(v,h.pt)<=avail){h.lines.push_back(v);return h;}
 if(allowTwo){
  // Prefer word boundaries, then split a very long unbroken expression at
  // a safe character boundary. Balance the two lines rather than orphaning one syllable.
  size_t best=0;double score=1e9;
  for(int pass=0;pass<2&&!best;pass++)for(double pt:{10.5,10.,9.5,9.,8.8}){
   if(best)break;
   h.pt=pt;
   for(size_t i=1;i<v.size();i++){
   if(!titleSplitSafe(v,i)||(pass==0&&v[i]!=L' '))continue;
   auto l=trimHeading(std::wstring_view(v).substr(0,i)),r=trimHeading(std::wstring_view(v).substr(i));
   const double a=titleMm(l,h.pt),b=titleMm(r,h.pt);
   if(l.empty()||r.empty()||a>avail||b>avail)continue;
   const double diff=std::abs(a-b)+(std::min(l.size(),r.size())<3?12.:0.);
   if(diff<score){best=i;score=diff;}
   }
  }
  if(best){h.lines={trimHeading(std::wstring_view(v).substr(0,best)),trimHeading(std::wstring_view(v).substr(best))};h.strip=10.75;return h;}
 }
 h.pt=std::max(8.6,std::min(10.5,10.5*avail/std::max(.1,titleMm(v,10.5))));
 if(titleMm(v,h.pt)>avail){
  size_t best=0,preferred=0;
  for(size_t i=1;i<=v.size();i++){
   if(!titleSplitSafe(v,i))continue;
   if(titleMm(std::wstring_view(v).substr(0,i),h.pt)+titleMm(L"…",h.pt)>avail)break;
   best=i;if(i<v.size()&&v[i]==L' ')preferred=i;
  }
  if(preferred&&preferred*3>=best*2)best=preferred;
  v=trimHeading(std::wstring_view(v).substr(0,best))+L"…";
 }
 h.lines.push_back(std::move(v));return h;
}
// Use the same heading geometry for measured height and final compilation.
struct ChartHeading {
 HeadingRun run;
 double x=0.,top=0.,step=4.75,lineHeight=4.65;
};
inline ChartHeading chartHeading(const Spec& s,double width,bool allowTwo){
 ChartHeading h;
 #ifdef GYO_SOCIAL_QUESTIONNAIRE
 if(s.kind==Kind::Questionnaire){
  Questionnaire::Intervals gap;Issue ignored;
  if(Questionnaire::readIntervals(s,gap,ignored)&&gap.enabled){
   h.x=Questionnaire::Detail::inset(width);h.top=1.;h.lineHeight=h.step=4.8;
   h.run=layoutHeading(s.title,width-2.*h.x,allowTwo);
   h.run.strip=h.top+h.step*h.run.lines.size()+(h.run.lines.empty()?0.:gap.head);
   if(h.run.lines.size()==1&&titleMm(h.run.lines.front(),10.7)<=width-2.*h.x-1.)h.run.pt=10.7;
   return h;
  }
 }
 #endif
 h.run=layoutHeading(s.title,width,allowTwo);return h;
}
inline bool compile(const Spec&s,Frame f,Scene& out,Issue& issue){
 if(!envelope(s,issue))return false;
 if(!std::isfinite(f.w+f.h)||f.w<33.||f.h<30.||f.w>297.001||f.h>297.001)
  return fail(issue,L"도표를 넣을 수 있도록 블록의 가로·세로 크기를 확인하세요.");
 const double pad=1.+mm(s,L"padding_mm",0.);
 auto headingBox=chartHeading(s,f.w-2.*pad,true);auto& title=headingBox.run;
 Frame content{f.w-2.*pad,f.h-title.strip-2.*pad};
 if(content.w<30.)return fail(issue,L"차트 내용이 들어가도록 크기를 늘리거나 안쪽 여백을 줄여 주세요.");
 Scene scene(s.mode);
 bool accepted=content.h>=25.&&family(s,content,scene,issue);
 if(!accepted&&title.lines.size()==2){
  headingBox=chartHeading(s,content.w,false);
  content.h=f.h-title.strip-2.*pad;scene=Scene(s.mode);issue={};
  accepted=content.h>=25.&&family(s,content,scene,issue);
 }
 if(!accepted){
  if(content.h<25.)return fail(issue,L"차트 내용이 들어가도록 크기를 늘리거나 안쪽 여백을 줄여 주세요.");
  return false;
 }
 const double factor=mm(s,L"stroke_scale",1.);
 for(auto& item:scene.items)if(item.shape!=Draw::Shape::Text)item.stroke=std::clamp(item.stroke*factor,.1,4.5);
 if(!validatePicture(scene,content,issue))return false;
 for(auto& item:scene.items)translateDraw(item,pad,pad+title.strip);
 // A missing score describes the entire chart. Align its status with the
 // heading where possible; on narrow frames keep the centered status line.
 if(s.kind==Kind::PainFaces&&title.lines.size()==1&&!scene.items.empty()){
  auto& status=scene.items.front();
  const double start=titleMm(title.lines.front(),title.pt)+5.;
  if(status.shape==Draw::Shape::Text&&status.align==1&&status.content==L"선택 기록 없음"&&
     start+titleMm(status.content,status.pt)+3.<content.w){
   status.bounds={pad+start,pad,content.w-start,4.65};status.align=0;
  }
 }
 for(size_t i=title.lines.size();i>0;i--){
  Draw heading{Draw::Shape::Text};
  heading.bounds={pad+headingBox.x,pad+headingBox.top+(i-1)*headingBox.step,content.w-2.*headingBox.x,headingBox.lineHeight};heading.content=title.lines[i-1];
  heading.pt=title.pt;heading.fill=scene.color(ink);heading.bold=true;
  if(s.kind==Kind::PainVAS)heading.align=1;
  scene.items.insert(scene.items.begin(),std::move(heading));
 }
 out=std::move(scene);issue={};return true;
}
}
