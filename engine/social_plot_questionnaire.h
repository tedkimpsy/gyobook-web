#pragma once
#include "social_plot_catalog.h"

namespace SocialPlot::Questionnaire {
inline constexpr double itemPt=10.1, anchorPt=8.0, numberPt=8.4;
inline constexpr double itemStep=4.75, anchorStep=4.0;
inline constexpr int accent=0x1d6154, deepInk=0x24352f, softInk=0x475d56, separator=0x93ada4;
inline constexpr size_t maxItems=24;

namespace Detail {
inline bool white(wchar_t c){return c==L' '||c==L'\t'||c==L'\u00a0'||c==L'\u3000'||c==L'\r'||c==L'\n';}
inline std::wstring trim(std::wstring_view text){
 while(!text.empty()&&white(text.front()))text.remove_prefix(1);
 while(!text.empty()&&white(text.back()))text.remove_suffix(1);
 return std::wstring(text);
}
inline bool smallGlyph(uint32_t c){return c==L'i'||c==L'l'||c==L'.'||c==L','||c==L':'||c==L'!'||c==L'\'';}
inline bool opening(uint32_t c){return c==L'('||c==L'['||c==L'{'||c==0x2018||c==0x201c||c==0x300c||c==0x300e;}
inline bool closing(uint32_t c){return c==L')'||c==L']'||c==L'}'||c==L'.'||c==L','||c==L'?'||c==L'!'
 ||c==0x2019||c==0x201d||c==0x300d||c==0x300f||c==0x3002||c==0xff0c;}
inline uint32_t code(std::wstring_view s,size_t& i){
 const uint32_t a=uint32_t(s[i++]);
 if(a>=0xd800&&a<=0xdbff&&i<s.size()){
  const uint32_t b=uint32_t(s[i]);
  if(b>=0xdc00&&b<=0xdfff){++i;return 0x10000+((a-0xd800)<<10)+b-0xdc00;}
 }
 return a;
}
inline bool extend(uint32_t c){return (c>=0x0300&&c<=0x036f)||(c>=0xfe00&&c<=0xfe0f)||(c>=0x1f3fb&&c<=0x1f3ff)
 ||(c>=0xe0100&&c<=0xe01ef)||(c>=0x1160&&c<=0x11ff);}
struct Unit {size_t a,b;uint32_t code;double em;};
inline Unit glyph(std::wstring_view s,size_t& i){
 const size_t a=i;const uint32_t x=code(s,i);
 double w=x<=0xffff&&white(wchar_t(x))?(x==0x3000?.95:.37):smallGlyph(x)?.43:x=='W'||x=='M'||x=='%'?.97:
           x<128?.67:x==0x00b7||x==0x2013?.65:1.02;
 while(i<s.size()){
  auto next=i;const auto right=code(s,next);
  if(extend(right)){i=next;continue;}
  if(right==0x200d&&next<s.size()){code(s,next);w=std::max(w,1.06);i=next;continue;}
  if(x>=0x1f1e6&&x<=0x1f1ff&&right>=0x1f1e6&&right<=0x1f1ff)i=next;
  break;
 }
 return {a,i,x,w};
}
inline bool isSpace(const Unit& u){return u.code<=0xffff&&white(wchar_t(u.code));}
inline std::vector<std::wstring> lines(std::wstring_view text,double width,double pt,bool preserveWords){
 std::vector<Unit> g;
 for(size_t i=0;i<text.size();)g.push_back(glyph(text,i));
 std::vector<std::wstring> out;
 const double budget=(width-.85)/(pt*25.4/72.);
 size_t start=0;
 while(start<g.size()){
  while(start<g.size()&&isSpace(g[start]))++start;
  if(start>=g.size())break;
  size_t last=start,safeSpace=start;double extent=0.;
  for(size_t at=start;at<g.size();++at){
   if(at>start&&extent+g[at].em>budget)break;
   if(isSpace(g[at])&&!opening(g[at-1].code)&&at+1<g.size()&&!closing(g[at+1].code)&&extent>budget*.51)safeSpace=at;
   extent+=g[at].em;last=at+1;
   if(extent>budget)break;
  }
  if(last<g.size()){
   if(preserveWords&&safeSpace>start+1)last=safeSpace;
   else if(last>start+2&&(closing(g[last].code)||opening(g[last-1].code)))--last;
  }
  if(last<=start)last=start+1;
  auto end=last;while(end>start&&isSpace(g[end-1]))--end;
  if(end>start)out.emplace_back(text.substr(g[start].a,g[end-1].b-g[start].a));
  start=last;
 }
 return out;
}
inline int points(std::wstring_view t){
 if(t==L"3")return 3;if(t==L"5"||t.empty())return 5;if(t==L"7")return 7;if(t==L"9")return 9;if(t==L"10")return 10;return 0;
}
struct Caption {
 std::vector<std::wstring> lines;
 double x=0.,w=0.;
 int align=0;
};
struct Item {
 std::vector<std::wstring> lines;
 double y=0.,pickY=0.,ruleY=0.;
 int ordinal=0;
};
inline double inset(double width){return width<77.?2.6:3.8;}
struct Page {
 Intervals gaps;
 double introY=1.,introStep=4.25,ruleMM=0.,captionStep=anchorStep;
 int n=0;
 double width=0.,height=0.,margin=0.,promptX=0.,scaleX=0.,pitch=0.,scaleW=0.,circle=0.,anchorHeight=0.,introBottom=0.;
 std::array<Caption,3> captions;
 std::vector<std::wstring> intro;
 std::vector<Item> items;
};
inline bool layout(const Spec&s,double w,Page& page,Issue& issue){
 if(!std::isfinite(w)||w>297.001)return fail(issue,L"설문 양식의 너비를 확인하세요.");
 const int n=points(option(s,L"survey_points",L"5"));
 if(!n)return fail(issue,L"응답 척도는 3·5·7·9·10점 중에서 선택해 주세요.");
 const double minWidth=std::max(43.,n*4.65+6.0);
 if(w<minWidth)return fail(issue,L"모든 선택지를 한 줄에 표시할 수 있도록 설문 양식을 넓혀 주세요.");
 if(s.rows.empty()||s.rows.size()>maxItems)return fail(issue,L"한 양식에 문항을 1개부터 24개까지 넣을 수 있어요.");
 Page p;
 if(!readIntervals(s,p.gaps,issue))return false;
 const auto& gap=p.gaps;
 p.n=n;p.width=w;p.margin=inset(w);p.promptX=p.margin+(w<77.?7.6:9.3);
 const double maxPitch=n==3?28.:n==5?21.5:18.5;
 p.pitch=std::min(maxPitch,(w-2.*p.margin)/n);
 p.scaleW=p.pitch*n;p.scaleX=(w-p.scaleW)*.5;p.circle=w<77.?3.10:3.45;
 const auto intro=L"문항마다 응답 하나에 표시해 주세요.";
 p.intro=lines(intro,w-2.*p.margin,8.65,true);
 if(gap.enabled){
  // The heading strip ends exactly at the start of the instruction box.
  p.introY=0.;p.introStep=4.1;p.captionStep=3.9;
  p.ruleMM=.55*mm(s,L"stroke_scale",1.)*25.4/72.;
  p.introBottom=double(p.intro.size())*p.introStep+gap.afterIntro+p.ruleMM*.5;
 }else p.introBottom=1.+double(p.intro.size())*4.25+1.4;
 for(size_t i=0;i<p.captions.size();++i){
  if(i==1&&n==10)continue; // retain a saved odd-scale caption while even scale is selected
  const auto id=i==0?L"survey_low":i==1?L"survey_mid":L"survey_high";
  const auto fallback=i==0?L"전혀 그렇지 않다":i==2?L"매우 그렇다":L"";
  const auto text=trim(option(s,id,fallback));if(text.empty())continue;
  if(text.size()>maxCellChars)return fail(issue,L"응답 기준은 128자 이내로 입력해 주세요.");
  const bool mid=n%2&& !trim(option(s,L"survey_mid")).empty();
  const double band=mid?(p.scaleW-1.8)/3.:(p.scaleW-1.8)*.5;
  const double x=i==0?p.scaleX:i==1?(w-band)*.5:p.scaleX+p.scaleW-band;
  auto chopped=lines(text,band,anchorPt,true);
  if(chopped.size()>3)return fail(issue,L"응답 기준이 길어요. 문구를 줄이거나 양식의 너비를 늘려 주세요.");
  p.anchorHeight=std::max(p.anchorHeight,double(chopped.size())*p.captionStep);
  p.captions[i]={std::move(chopped),x,band,int(i)};
 }
 // First preserve the line count of existing forms. Then reserve the
 // widest caption's half-width on both sides before centring the scale.
 const double legacyDiameter=p.circle;
 std::array<double,3> widths{};
 for(size_t i=0;i<3;++i)for(const auto& line:p.captions[i].lines){
  double em=0.;for(size_t j=0;j<line.size();)em+=glyph(line,j).em;
  widths[i]=std::max(widths[i],em*anchorPt*25.4/72.+1.12);
 }
 const double endWidth=std::max(widths[0],widths[2]);
 const double centred=gap.enabled
   ?std::min(maxPitch,(w-2.*p.margin-std::max(21.,endWidth))/(n-1))
   :std::min(p.pitch,(w-endWidth-1.4)/(n-1));
 const double need=widths[1]>0.?endWidth+widths[1]+2.:endWidth+1.;
 if(centred>=4.65&&centred*(n-1)>=need){
  p.pitch=centred;p.scaleW=p.pitch*n;p.scaleX=(w-p.scaleW)*.5;
  for(size_t i=0;i<3;i++){
   auto& cap=p.captions[i];if(cap.lines.empty())continue;
   cap.w=widths[i];cap.x=(w-cap.w)*.5+(double(i)-1.)*(n-1)*p.pitch*.5;cap.align=1;
  }
 }
 p.circle=std::min(4.5,std::max(legacyDiameter,p.pitch-1.35));
 double y=p.introBottom+(gap.enabled?gap.rows+p.ruleMM*.5:3.);
 for(size_t k=0;k<s.rows.size();++k){
  auto &r=s.rows[k];
  if(r.size()!=1||trim(r[0]).empty())return fail(issue,L"문항을 입력해 주세요.",int(k),0);
  if(r[0].size()>maxCellChars)return fail(issue,L"문항은 문항별로 128자 이내로 입력해 주세요.",int(k),0);
  Item item;item.ordinal=int(k+1);item.y=y;
  item.lines=lines(r[0],w-p.margin-p.promptX,itemPt,true);
  if(item.lines.empty()||item.lines.size()>12)return fail(issue,L"문항이 길어요. 양식 너비를 늘리거나 문항을 나누어 주세요.",int(k),0);
  if(gap.enabled){
   item.pickY=y+item.lines.size()*itemStep+gap.prompt;
   const double belowDigits=item.pickY+p.circle+gap.digit+3.65;
   const double end=belowDigits+(p.anchorHeight>0.?gap.ends+p.anchorHeight:0.);
   item.ruleY=end+gap.rows+p.ruleMM*.5;
   y=item.ruleY+p.ruleMM*.5+gap.rows;
  }else{
   item.pickY=y+item.lines.size()*itemStep+1.45;
   const double ratingBottom=item.pickY+legacyDiameter+5.0;
   item.pickY-=(p.circle-legacyDiameter)*.50;
   item.ruleY=ratingBottom+(p.anchorHeight>0.?p.anchorHeight+.9:0.)+2.25;
   y=item.ruleY+3.2;
  }
  p.items.push_back(std::move(item));
 }
 p.height=p.items.back().ruleY+(gap.enabled?1.-p.ruleMM*.5:1.15);
 page=std::move(p);issue={};return true;
}
}
inline double recommendedHeight(const Spec&s,double contentWidth){
 Detail::Page p;Issue ignored;
 return Detail::layout(s,contentWidth,p,ignored)?p.height:0.;
}
inline bool build(const Spec&s,Frame f,Scene& out,Issue& issue){
 Detail::Page p;if(!Detail::layout(s,f.w,p,issue))return false;
 if(!std::isfinite(f.h)||f.h+1e-5<p.height){
  const auto need=std::to_wstring(int(std::ceil(p.height)));
  return fail(issue,L"설문 내용에 "+need+L" mm가 필요해요. 양식의 높이를 늘리거나 문항을 여러 양식에 나눠 주세요.");
 }
 Scene scene(out.mode);
 const auto& gap=p.gaps;
 const auto promptW=p.width-p.margin-p.promptX;
 const double innerW=p.width-2.*p.margin;
 for(size_t i=0;i<p.intro.size();++i)
  scene.text({p.margin,p.introY+i*p.introStep,innerW,4.1},p.intro[i],8.65,softInk);
 scene.line({p.margin,p.introBottom},{p.width-p.margin,p.introBottom},separator,gap.enabled?.55:.75);
 for(auto& item:p.items){
  const auto n=(item.ordinal<10?L"0":L"")+std::to_wstring(item.ordinal);
  const double itemH=gap.enabled?itemStep:4.55;
  const double numberY=item.pickY+p.circle+(gap.enabled?gap.digit:.35);
  const double captionY=gap.enabled?numberY+3.65+gap.ends:item.pickY+p.circle+5.3;
  scene.text({p.margin,item.y,p.promptX-p.margin-1.6,itemH},n,9.15,accent,0,true);
  for(size_t i=0;i<item.lines.size();++i)
   scene.text({p.promptX,item.y+i*itemStep,promptW,itemH},item.lines[i],itemPt,deepInk,0,false);
  for(int i=0;i<p.n;++i){
   const double x=p.scaleX+(double(i)+.5)*p.pitch;
   // Transparent interior: no answer is preselected.
   scene.ellipse({x-p.circle*.5,item.pickY,p.circle,p.circle},-1,accent,.85);
   scene.text({x-p.pitch*.5+.16,numberY,p.pitch-.32,gap.enabled?3.65:3.95},std::to_wstring(i+1),numberPt,deepInk,1);
  }
  for(auto& cap:p.captions)
   for(size_t i=0;i<cap.lines.size();++i)
    scene.text({cap.x,captionY+i*p.captionStep,cap.w,gap.enabled?p.captionStep:3.88},cap.lines[i],anchorPt,softInk,cap.align);
  if(item.ordinal<int(p.items.size()))
   scene.line({p.margin,item.ruleY},{p.width-p.margin,item.ruleY},separator,gap.enabled?.55:.62);
 }
 if(scene.overflow)return fail(issue,L"이 설문 양식의 표시 요소가 너무 많습니다.");
 out=std::move(scene);issue={};return true;
}
}


