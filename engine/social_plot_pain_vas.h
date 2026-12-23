#pragma once
#include "social_plot_api.h"
#include <charconv>
#include <cstdint>

namespace SocialPlot::PainVAS {
inline constexpr double physicalSpan = 100.0;
inline constexpr double physicalMinContent = 104.0;
inline constexpr double visualMinContent = 50.0;
inline constexpr size_t maxRecords = 12;
inline constexpr int numberInk = 0x194f4a; // nonsemantic mark accent, not a severity encoding
inline constexpr wchar_t leftAnchor[] = L"통증 없음";
inline constexpr wchar_t rightAnchor[] = L"상상할 수 있는 가장 심한 통증";

struct Record {
 std::wstring label;
 Number measured;
};

inline bool readLayout(const Spec& spec,bool& results,bool& visual,Issue& issue) {
 const auto view=option(spec,L"vas_view",L"blank");
 const auto size=option(spec,L"vas_size",L"physical");
 if(view!=L"blank"&&view!=L"results")
  return fail(issue,L"통증 VAS 표시를 ‘빈 척도’ 또는 ‘측정 결과’로 선택하세요.");
 if(size!=L"physical"&&size!=L"visual")
  return fail(issue,L"통증 VAS 선을 ‘실제 100 mm’ 또는 ‘보고서 표시용’으로 선택하세요.");
 results=view==L"results";
 // Blank forms are always physical. The report-only preference can be kept
 // in the GYO while editing both views, but can never scale the blank ruler.
 visual=results&&size==L"visual";
 return true;
}

inline std::wstring labelOf(std::wstring_view raw){
 std::wstring t;bool space=false;
 for(auto ch:raw){
  if(ch==L' '||ch==L'\t'||ch==L'\r'||ch==L'\n'||ch==L'\u3000'||ch==L'\u00a0'){space=!t.empty();continue;}
  if(space){t+=L' ';space=false;}
  t+=ch;
 }
 return t;
}

inline uint32_t readChar(std::wstring_view s,size_t& i){
 const auto a=uint32_t(s[i++]);
 if(a>=0xd800&&a<=0xdbff&&i<s.size()){
  const auto b=uint32_t(s[i]);
  if(b>=0xdc00&&b<=0xdfff){++i;return 0x10000+((a-0xd800)<<10)+(b-0xdc00);}
 }
 return a;
}
inline bool extension(uint32_t c){
 return (c>=0x300&&c<=0x36f)||(c>=0xfe00&&c<=0xfe0f)||(c>=0x1f3fb&&c<=0x1f3ff)
      ||(c>=0xe0100&&c<=0xe01ef)||(c>=0x1160&&c<=0x11ff);
}
inline double emOf(uint32_t c){
 if(c==L' ')return .35;
 if(c==L'.'||c==L','||c==L'i'||c==L'l'||c==L'!')return .37;
 if(c==L'M'||c==L'W'||c==L'%')return .95;
 return c<128?.65:1.02;
}
inline double glyph(std::wstring_view s,size_t& i){
 const auto a=readChar(s,i);double w=emOf(a);
 while(i<s.size()){
  auto j=i;const auto n=readChar(s,j);
  if(extension(n)){i=j;continue;}
  if(n==0x200d&&j<s.size()){w=std::max(w,emOf(readChar(s,j)));i=j;continue;}
  if(a>=0x1f1e6&&a<=0x1f1ff&&n>=0x1f1e6&&n<=0x1f1ff)i=j;
  break;
 }
 return w;
}
inline double measure(std::wstring_view s,double pt){
 double w=0.;for(size_t i=0;i<s.size();)w+=glyph(s,i);
 return w*pt*25.4/72.;
}
inline std::wstring fitLabel(std::wstring_view raw,double width,double pt){
 if(measure(raw,pt)+.45<=width)return std::wstring(raw);
 size_t cut=0;double used=0.,limit=(width-.4)*72./(pt*25.4)-1.05;
 for(size_t i=0;i<raw.size();){
  used+=glyph(raw,i);
  if(used>limit)break;
  cut=i;
 }
 while(cut&&raw[cut-1]==L' ')--cut;
 auto s=std::wstring(raw.substr(0,cut));s+=L"…";return s;
}
inline std::wstring valueLabel(double n){
 char buffer[64];
 const auto converted=std::to_chars(buffer,buffer+sizeof(buffer),n);
 std::wstring out;
 if(converted.ec==std::errc())for(auto p=buffer;p!=converted.ptr;++p)
  out+=(*p=='-'?L'\u2212':wchar_t(*p));
 // Every admissible double fits easily into this shortest-roundtrip buffer.
 if(out.empty())out=L"0";
 out+=L" mm";return out;
}
inline bool parseRecords(const Spec& spec,std::vector<Record>& out,Issue& issue){
 for(size_t i=0;i<spec.rows.size();++i){
  const auto& r=spec.rows[i];
  if(r.size()>2)return fail(issue,L"측정 항목과 측정값 두 열을 사용하세요.",int(i),2);
  const auto label=labelOf(r.empty()?std::wstring_view{}:std::wstring_view(r[0]));
  const auto val=parseNumber(r.size()==2?std::wstring_view(r[1]):std::wstring_view{});
  if(val.state==NumberState::Invalid||(val&&(val.value<0.||val.value>physicalSpan)))
   return fail(issue,L"측정값은 0 이상 100 이하의 숫자(mm)로 입력하세요. 측정하지 않았다면 비워 두세요.",int(i),1);
  if(label.empty()&&!val)continue; // Empty worksheet rows are placeholders.
  if(out.size()>=maxRecords)
   return fail(issue,L"한 그림에는 측정 항목을 12개까지 넣을 수 있어요. 나머지는 다른 차트로 나누세요.",int(i),0);
  out.push_back({label.empty()?L"측정 "+std::to_wstring(out.size()+1):label,val});
 }
 return true;
}
inline void baseline(Scene& s,double l,double r,double y) {
 s.line({l,y},{r,y},ink,.88);
 // Only endpoint marks. No intermediate ticks, labels, bands, or icons.
 s.line({l,y-.92},{l,y+.92},ink,.70);
 s.line({r,y-.92},{r,y+.92},ink,.70);
}
inline void anchors(Scene& s,double l,double r,double y,bool stacked) {
 const double pt=8.45;
 s.text({l,y,18.,3.7},leftAnchor,pt,ink);
 const double w=r-l-22.;
 if(stacked) {
  s.text({r-w,y,w,3.7},L"상상할 수 있는",pt,ink,2);
  s.text({r-w,y+3.85,w,3.7},L"가장 심한 통증",pt,ink,2);
 } else {
  s.text({r-w,y,w,3.7},rightAnchor,pt,ink,2);
 }
}
inline bool build(const Spec& spec,Frame f,Scene& scene,Issue& issue) {
 bool results=false,visual=false;
 if(!readLayout(spec,results,visual,issue))return false;
 if(!std::isfinite(f.w)||!std::isfinite(f.h)||f.w<(visual?visualMinContent:physicalMinContent))
  return fail(issue,visual
   ?L"보고서용 통증 VAS의 폭이 좁습니다. 차트 너비를 늘리거나 안쪽 여백을 줄이세요."
   :L"100 mm 선을 실제 크기로 넣을 공간이 없습니다. 넓은 단을 쓰거나 차트 너비를 늘리고, 안쪽 여백을 줄이세요.");
 const double span=visual?f.w-5.2:physicalSpan;
 const double left=(f.w-span)*.5,right=left+span;
 const bool compactAnchors=measure(rightAnchor,8.45)+.45>span-22.;
 if(!results){
  if(f.h<26.)return fail(issue,L"빈 통증 VAS의 안내와 양끝 문구가 들어가도록 차트 높이를 늘리세요.");
  const double y=std::clamp(f.h*.5-3.2,9.5,f.h-13.6);
  scene.text({left,y-7.1,span,4.0},L"통증의 정도에 해당하는 지점에 표시해 주세요.",9.,ink,1);
  baseline(scene,left,right,y);
  anchors(scene,left,right,y+2.25,false);
  return scene.text({left,y+9.35,span,3.5},L"인쇄 배율 100% (용지 맞춤 끄기)",7.8,muted,1);
 }

 std::vector<Record> records;
 if(!parseRecords(spec,records,issue))return false;
 if(records.empty())records.push_back({L"입력된 측정값 없음",{}});
 const double anchorDepth=compactAnchors?7.55:3.7,reserve=17.+(compactAnchors?3.85:0.);
 const double lanes=double(records.size());
 if(f.h<reserve+lanes*9.4)
  return fail(issue,L"측정 항목이 서로 겹치지 않도록 차트 높이를 늘리거나 항목을 나누세요.");
 const double step=std::min(18.5,(f.h-reserve)/lanes);
 const double top=std::max(1.4,(f.h-8.8-(lanes-1.)*step-8.7-anchorDepth)*.5);
 const double pt=f.w<68.?8.1:8.8;
 double bottom=0.;
 for(size_t i=0;i<records.size();++i){
  const auto& r=records[i];
  const double y=top+i*step;
  const auto score=r.measured?valueLabel(r.measured.value):std::wstring(L"미기록");
  const double field=std::clamp(measure(score,pt)+1.15,13.6,span*.52);
  const double labelWidth=span-field-2.1;
  scene.text({left,y,labelWidth,3.9},fitLabel(r.label,labelWidth,pt),pt,ink,0,true);
  if(r.label!=L"입력된 측정값 없음")
   scene.text({right-field,y,field,3.9},score,pt,r.measured?numberInk:muted,2, bool(r.measured));
  bottom=y+5.95;
  baseline(scene,left,right,bottom);
  if(!r.measured)continue;
  const double at=left+(r.measured.value/physicalSpan)*span;
  // A hollow vector mark stays visible in both color modes. Its center
  // identifies the position, including legitimate 0 and 100 mm endpoints.
  scene.ellipse({at-1.04,bottom-1.04,2.08,2.08},paper,numberInk,1.14);
 }
 anchors(scene,left,right,bottom+2.35,compactAnchors);
 const bool hasScore=std::any_of(records.begin(),records.end(),[](const Record& r){return bool(r.measured);});
 const auto note=!hasScore?(visual?L"측정값 입력 전 · 실측 불가":L"측정값을 입력하면 표시점과 거리가 나타납니다."):visual?L"보고서 표시용 · 이 선으로 실제 길이를 재지 마세요.":L"왼쪽 끝에서 표시점까지의 거리를 mm 단위로 나타냈습니다.";
 const double notePt=f.w<68.?7.5:7.8,room=f.w-1.8;
 const double noteY=std::min(f.h-4.35,bottom+2.35+anchorDepth+3.25);
 if(hasScore&&visual&&measure(note,notePt)+.45>room){
  scene.text({.9,f.h-7.9,room,3.45},L"보고서 표시용",notePt,muted,1,true);
  return scene.text({.9,f.h-4.35,room,3.55},L"이 선으로 실제 길이를 재지 마세요.",notePt,muted,1);
 }
 return scene.text({.9,noteY,room,3.55},note,notePt,muted,1);
}
}
