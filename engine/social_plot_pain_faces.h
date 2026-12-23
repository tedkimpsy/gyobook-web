#pragma once
#include "social_plot_api.h"

namespace SocialPlot::PainFaces {
inline constexpr int scoreLevels[]{0,2,4,6,8,10};
inline constexpr int contour=0x25343b,detail=0x3b4d54,tint=0xf8eeea,softTint=0xf1dfd8,
 centerTint=0xfff9f4,iris=0x394751,eyeWhite=0xfffcfa,oral=0x443336,
 accent=0x0a6158,active=0xeaf5ef,plate=0xf7f5ef;
inline constexpr wchar_t originalNote[]=L"교육·보고서용 자체 도해 · 표준 검사 아님";

inline bool resultMode(const Spec& spec,bool& show,Issue& e) {
 const auto key=option(spec,L"faces_view",L"blank");
 if(key!=L"blank"&&key!=L"result")
  return fail(e,L"얼굴 척도 표시를 ‘빈 척도’ 또는 ‘선택 결과’로 고르세요.");
 show=key==L"result";return true;
}
struct Result {int score=-1;std::wstring label;};
inline std::wstring oneLine(std::wstring_view t){
 std::wstring out;bool gap=false;
 for(const auto ch:t){
  if(ch==L' '||ch==L'\r'||ch==L'\n'||ch==L'\t'||ch==L'\u3000'){gap=!out.empty();continue;}
  if(gap){out+=L' ';gap=false;}
  out+=ch;
 }
 return out;
}
inline bool read(const Spec& spec,Result& r,Issue& e) {
 bool used=false;
 for(size_t i=0;i<spec.rows.size();++i) {
  const auto& row=spec.rows[i];
  if(row.size()>2)return fail(e,L"측정 항목과 선택 점수 두 열을 사용하세요.",int(i),2);
  const auto title=oneLine(row.empty()?std::wstring_view{}:std::wstring_view(row[0]));
  const auto n=parseNumber(row.size()<2?std::wstring_view{}:std::wstring_view(row[1]));
  if(n.state==NumberState::Invalid||(n&&(n.value<0.||n.value>10.||std::fmod(n.value,2.)!=0.)))
   return fail(e,L"선택 점수는 0, 2, 4, 6, 8, 10 중 하나입니다. 선택하지 않았다면 비워 두세요.",int(i),1);
  if(title.empty()&&!n)continue;
  if(used)return fail(e,L"얼굴 도해 한 개에는 한 회의 선택 결과를 넣을 수 있어요. 다른 측정은 도해를 추가해 기록하세요.",int(i),n?1:0);
  used=true;r.label=title;
  if(n)r.score=int(n.value);
 }
 return true;
}
inline double labelEm(wchar_t c){
 if(c==L' ')return .34;
 if(c==L'.'||c==L','||c==L'i'||c==L'l')return .38;
 if(c==L'M'||c==L'W'||c==L'%')return .93;
 return uint32_t(c)<128u?.63:1.0;
}
inline size_t graphUnit(std::wstring_view raw,size_t i){
 // Keep surrogate pairs, common accent marks, variation selectors, and
 // ZWJ sequences together when clipping a label the author entered.
 do {
  if(raw[i]>=0xd800&&raw[i]<=0xdbff&&i+1<raw.size()&&raw[i+1]>=0xdc00&&raw[i+1]<=0xdfff)i+=2;
  else ++i;
  while(i<raw.size()&&((raw[i]>=0xfe00&&raw[i]<=0xfe0f)||(raw[i]>=0x300&&raw[i]<=0x36f)))++i;
  if(i>=raw.size()||raw[i]!=0x200d||i+1==raw.size())break;
  ++i;
 }while(i<raw.size());
 return i;
}
inline std::wstring labelFit(std::wstring_view raw,double room,double fs){
 const double available=room/(fs*25.4/72.)-.15;
 double full=0.;
 for(size_t i=0;i<raw.size();i=graphUnit(raw,i))full+=labelEm(raw[i]);
 if(full<=available)return std::wstring(raw);
 size_t end=0;double used=0.;
 for(size_t i=0;i<raw.size();) {
  used+=labelEm(raw[i]);if(used+1.03>available)break;
  i=graphUnit(raw,i);end=i;
 }
 while(end&&raw[end-1]==L' ')--end;
 return std::wstring(raw.substr(0,end))+L"…";
}
inline bool path(Scene& s,std::initializer_list<Step> raw,int fill,int edge,double stroke){
 return s.path(std::vector<Step>(raw),fill,edge,stroke);
}
inline bool round(Scene& s,Rect a,double r,int fill,int edge,double stroke){
 constexpr double q=.55228475;
 const double x=a.x,y=a.y,R=a.right(),B=a.bottom(),d=q*r;
 return path(s,{Step::move({x+r,y}),Step::line({R-r,y}),Step::cubic({R-r+d,y},{R,y+r-d},{R,y+r}),
  Step::line({R,B-r}),Step::cubic({R,B-r+d},{R-r+d,B},{R-r,B}),Step::line({x+r,B}),
  Step::cubic({x+r-d,B},{x,B-r+d},{x,B-r}),Step::line({x,y+r}),Step::cubic({x,y+r-d},{x+r-d,y},{x+r,y}),Step::close()},fill,edge,stroke);
}
struct Brush{
 Scene& s;double l,t,w;
 Pt operator()(double x,double y)const{return {l+w*x*.01,t+w*y*.01};}
 Step m(double x,double y)const{return Step::move((*this)(x,y));}
 Step c(double ax,double ay,double bx,double by,double x,double y)const{return Step::cubic((*this)(ax,ay),(*this)(bx,by),(*this)(x,y));}
 Step d(double x,double y)const{return Step::line((*this)(x,y));}
 Rect box(double x,double y,double a,double b)const{const auto z=(*this)(x,y);return {z.x,z.y,a*w*.01,b*w*.01};}
 void draw(std::initializer_list<Step> a,int fill,int edge,double weight)const{path(s,a,fill,edge,weight);}
 void cheek(double x,double y,double a,double b,int col)const{s.ellipse(box(x,y,a,b),col,-1,.45);}
};

inline void face(Scene& s,Rect tile,int expression) {
 const Brush f{s,tile.x,tile.y,tile.w};
 const auto C=Step::close();
 const double main=std::clamp(tile.w*.043,.66,.98);
 const double medium=std::clamp(tile.w*.034,.54,.80);
 const double fine=std::clamp(tile.w*.027,.44,.64);
 const double chin[]={85.5,85.5,86.,87.2,88.1,89.0};
 const double le=chin[expression],drop=le-85.5;
 // The original head, illumination and color are shared by all six poses.
 // Only a restrained jaw drop lengthens the two most tense silhouettes.
 f.draw({f.m(22.5,48.8),f.c(15.1,45.1,12.6,49.6,13.8,58.1),
  f.c(14.8,64.2,18.5,68.7,24.3,67.7)},softTint,detail,medium);
 f.draw({f.m(77.5,48.8),f.c(84.9,45.1,87.4,49.6,86.2,58.1),
  f.c(85.2,64.2,81.5,68.7,75.7,67.7)},softTint,detail,medium);
 f.draw({f.m(50,11.4),f.c(34.4,11.4,23.3,20.3,20.7,36.7),
  f.c(18.7,47.7,20.2,58.6,23.0,67.5+drop*.26),
  f.c(27.5,78.6+drop*.48,36.9,le-2.7,50.1,le),
  f.c(62.2,le-1.2,72.2,78.0+drop*.48,76.8,67.1+drop*.26),
  f.c(80.1,57.6,81.4,46.1,79.4,36.3),f.c(76.5,20.1,65.4,11.4,50,11.4),C},tint,contour,main);
 f.draw({f.m(23.9,42.4),f.c(25.9,25.1,35.8,18.1,49.1,18.5),
  f.c(62.8,18.5,72.5,27.8,76.2,42.0),
  f.c(66.7,32.5,59.8,29.6,49,29.7),f.c(39.4,29.9,30.7,32.9,23.9,42.4),C},centerTint,-1,.46);

 // Editorial pose cues, not observation-based scoring: lowered brows,
 // contracted eyelids, and wrinkles around the nose change independently.
 // Neutral first, then increasing tension; no smile, tear or mood glyph.
 constexpr double browOuter[]{34.6,34.6,34.1,34.9,35.5,36.2};
 constexpr double browInner[]{34.5,35.2,35.1,34.4,34.0,33.5};
 constexpr double browEnd[]{42.0,43.6,44.0,44.6,45.6,46.0};
 const auto brow=[&](double flip,double offset){
  const auto x=[&](double p){return 50.+flip*(p-50.);};
  const double a=browOuter[expression]+offset,b=browInner[expression]+offset;
  const double end=browEnd[expression];
  f.draw({f.m(x(27.5),a),f.c(x(31.9),a-(expression<2?3.45:1.65),
         x(end-5.2),b-3.9,x(end),b)},-1,contour,main*(expression>=3?1.13:1.0));
 };
 brow(1.,.16);brow(-1.,-.43);
 const auto eye=[&](double flip,double offset){
  auto x=[&](double a){return 50.+flip*(a-50.);};
  const double y=47.9+offset;
  if(expression<2){
   const double lift=expression?2.05:4.9,dropLid=expression?1.8:3.0;
   f.draw({f.m(x(27.8),y+.2),f.c(x(31.),y-lift,x(38.1),y-lift-.3,x(43.0),y+.25),
    f.c(x(38.55),y+dropLid,x(32.3),y+dropLid+.14,x(27.8),y+.2),C},eyeWhite,contour,medium);
   const double a=expression?3.65:4.05,h=expression?2.09:4.1;
   f.cheek(x(36.1)-a*.5,y-h*.56,a,h,iris);
  }else{
   constexpr double outside[]{0.,0.,-.17,-1.48,-2.11,-2.04};
   constexpr double apex[]{0.,0.,.85,1.85,2.31,3.32};
   constexpr double inside[]{0.,0.,.05,-.78,-1.72,-2.17};
   const double a=outside[expression],b=apex[expression],c=inside[expression];
   f.draw({f.m(x(27.65),y+a),f.c(x(31.8),y+a+.75,x(34.0),y+b,x(36.45),y+b),
    f.c(x(39.),y+b-.13,x(41.5),y+c+.87,x(43.5),y+c)},-1,contour,main*(expression>=3?1.17:1.00));
   if(expression>=2){
    const double q=expression==2?3.15:4.25;
    f.draw({f.m(x(29.1),y+q+1.5),f.c(x(33.8),y+q+.16,x(39.1),y+q+.15,x(42.2),y+q+1.1)},-1,detail,fine);
   }
  }
 };
 eye(1.,.08);eye(-1.,-.37);

 if(expression<3){
  f.draw({f.m(50.,47.8),f.c(49.9,51.8,47.3,54.0,47.8,56.8),
    f.c(48.6,58.2,52.4,58.5,54.5,56.25)},-1,detail,medium);
 }else{
  // Contract the nasal bridge before increasing the openness of the jaw.
  // Two concise crease strokes replace several thin forehead/cheek hairs.
  const double q=double(expression-3);
  f.draw({f.m(49.75,47.1-q*.68),f.c(49.8,51.1-q*.25,46.6,53.1-q*.75,47.0,55.9-q*.5),
    f.c(48.3,58.05-q*.17,52.51,58.3-q*.1,55.05,55.9-q*.61)},-1,detail,medium);
  const double tip=53.5-q*.65;
  f.draw({f.m(44.4-q*.42,tip+.34),f.c(43.65-q*.63,tip+1.45,43.75-q*.64,tip+2.3,44.25-q*.48,tip+3.55)},-1,detail,medium);
  if(expression>=4){
   f.draw({f.m(55.7+q*.25,tip+.14),f.c(56.8+q*.22,tip+1.14,56.65+q*.26,tip+2.6,56.17+q*.23,tip+3.55)},-1,detail,medium);
  }
 }

 switch(expression){
  case 0: // Relaxed closed lips, no smile.
   f.draw({f.m(38.9,65.7),f.c(44.6,66.10,55.1,66.09,61.1,65.58)},-1,oral,main);
   break;
  case 1: // Pressed lips under a visibly narrowed but still open eye.
   f.draw({f.m(37.4,67.3),f.c(42.6,65.5,46.7,64.45,50,64.87),
    f.c(54.9,65.97,58.6,64.99,62.65,67.22)},-1,oral,main);
   f.draw({f.m(44.3,69.8),f.c(47.55,70.56,51.51,70.84,55.7,69.8)},-1,detail,fine);
   break;
  case 2: // Closed, lifted upper lip; compressed dark sliver, not surprise.
   f.draw({f.m(37.2,68.1),f.c(41.1,64.42,47.7,62.8,51.0,63.9),
    f.c(54.15,64.7,60.6,64.38,62.65,67.89),
    f.c(58.5,66.76,53.2,67.08,49.8,66.35),
    f.c(44.8,66.34,40.4,67.1,37.2,68.1),C},oral,oral,medium);
   break;
  case 3: // Wide, tight teeth. The horizontal opening contrasts with 8 and 10.
   f.draw({f.m(35.4,67.2),f.c(38.8,62.8,45.6,61.7,50.0,62.2),
    f.c(56.1,62.1,62.2,63.8,64.7,67.5),
    f.c(60.9,71.0,56.1,71.56,50.0,71.14),f.c(43.35,71.54,38.8,70.3,35.4,67.2),C},eyeWhite,oral,main);
   f.draw({f.m(37.4,68.1),f.c(43.7,67.41,56.18,67.12,62.2,68.23)},-1,oral,fine);
   break;
  case 4: // Higher upper lip and a broad angular opening.
   f.draw({f.m(35.9,67.0),f.c(39.45,62.5,44.45,61.04,50.5,61.0),
    f.c(56.6,60.99,61.45,64.57,64.6,67.2),
    f.c(61.77,72.8,56.0,70.9,49.9,70.7),f.c(42.8,70.65,38.1,71.3,35.9,67.0),C},oral,oral,main);
   f.draw({f.m(38.4,66.55),f.c(43.1,63.04,47.2,62.9,50.5,62.9),
    f.c(55.6,62.96,59.25,64.76,61.55,66.68),
    f.c(56.92,67.88,43.2,67.97,38.4,66.55),C},eyeWhite,-1,.45);
   break;
  default: // Narrower vertical opening and visibly lowered chin.
   f.draw({f.m(42.1,65.17),f.c(44.25,61.25,47.7,59.45,50.9,59.8),
    f.c(54.75,60.16,58.1,62.2,59.37,66.69),
    f.c(62.1,71.7,59.47,72.10,54.8,72.15),
    f.c(50.5,71.28,44.2,72.15,41.65,72.1),
    f.c(39.65,73.96,40.13,68.29,42.1,65.17),C},oral,oral,main);
   f.draw({f.m(44.25,65.98),f.c(45.75,63.3,49.15,61.9,51.0,62.27),
    f.c(53.3,62.54,55.6,64.0,57.2,66.18),f.c(54.65,67.23,47.8,67.67,44.25,65.98),C},eyeWhite,-1,.44);
   break;
 }
}

inline bool build(const Spec& spec,Frame f,Scene& scene,Issue& issue){
 bool result=false;
 if(!resultMode(spec,result,issue))return false;
 Result row;
 if(result&&!read(spec,row,issue))return false;
 if(!std::isfinite(f.w)||!std::isfinite(f.h)||f.w<49.)
  return fail(issue,L"얼굴 여섯 개가 또렷하게 보이도록 차트 너비를 늘리세요.");
 const size_t cols=f.w<93.?3:6,rows=6/cols;
 const double margin=f.w<80.?2.4:3.5,usable=f.w-2.*margin,step=usable/double(cols);
 const bool narrowNote=f.w<59.;
 const double band=result?6.4:0.,footer=narrowNote?14.1:10.7,between=rows>1?2.5:0.;
 const double labelBand=5.35;
 const double room=(f.h-band-footer-between-2.)/double(rows)-labelBand;
 const double size=std::min({22.8,step-1.4,room});
 if(size<10.7)
  return fail(issue,L"얼굴과 숫자가 겹치지 않도록 높이를 늘리세요. 좁은 단에서는 얼굴이 두 줄로 놓입니다.");

 const double block=band+double(rows)*(size+labelBand)+between+footer;
 const double top=std::max(1.25,(f.h-block)*.5);
 const double font=f.w<64.?8.15:9.0;
 if(result){
  std::wstring score=row.score>=0?L"선택 "+std::to_wstring(row.score)+L"점":L"선택 기록 없음";
  const double field=f.w<65.?25.5:33.;
  if(!row.label.empty())scene.text({margin,top,usable-field-1.8,4.25},labelFit(row.label,usable-field-1.8,font),font,ink,0,true);
  if(row.score<0&&row.label.empty())scene.text({margin,top,usable,4.25},score,font,muted,1,true);
  else scene.text({f.w-margin-field,top,field,4.25},score,font,row.score>=0?accent:muted,2,row.score>=0);
 }
 for(size_t i=0;i<6;++i){
  const auto x=margin+double(i%cols)*step+(step-size)*.5;
  const auto y=top+band+double(i/cols)*(size+labelBand+between);
  const bool picked=scoreLevels[i]==row.score;
  if(picked)round(scene,{x-.55,y-.05,size+1.10,size+4.92},1.95,active,accent,.95);
  else scene.ellipse({x+size*.055,y+size*.038,size*.89,size*.89},plate,-1,.45);
  face(scene,{x,y,size,size},int(i));
  const auto sizePt=f.w<64.?8.7:10.;
  scene.text({x,y+size-.04,size,4.1},std::to_wstring(scoreLevels[i]),sizePt,picked?accent:ink,1,true);
 }
 const double legendY=top+band+double(rows)*(size+labelBand)+between+.42;
 const double half=usable*.5;
 const double endpoints=std::min(font,std::max(7.,(half-1.2)*72./(8.6*25.4)));
 scene.text({margin,legendY,half-.75,3.8},L"0  통증 없음",endpoints,ink);
 scene.text({margin+half+.75,legendY,half-.75,3.8},L"10  통증 매우 심함",endpoints,ink,2);
 if(narrowNote){
  scene.text({margin,legendY+4.9,usable,3.55},L"교육·보고서용 자체 도해",7.5,muted);
  scene.text({margin,legendY+8.6,usable,3.55},L"표준 검사 아님",7.5,muted);
 }else scene.text({margin,legendY+4.9,usable,3.6},originalNote,f.w<64.?7.5:8.0,muted);
 return !scene.overflow;
}
}
