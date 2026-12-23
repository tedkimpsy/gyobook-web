#pragma once
#include "social_plot_api.h"
namespace SocialPlot {
enum Appearance:int {Orientation=1,Spacing=2,ValueLabels=4,ValueFormat=8};
inline int appearance(Kind k){
 const int n=int(k);
 if(n>=1&&n<=6)return Orientation|Spacing|ValueLabels;
 if(k==Kind::Line||k==Kind::Area||k==Kind::Heatmap)return ValueLabels;
 if(k==Kind::Likert)return Orientation|Spacing|ValueLabels;
 if(n>=24&&n<=27)return ValueLabels|ValueFormat;
 if(k==Kind::Sankey)return Spacing|ValueLabels;
 if(k==Kind::WordCloud)return Spacing;
 if(k==Kind::DecisionTree||k==Kind::PathDiagram)return Orientation|Spacing|ValueLabels;
 return 0; // additional flags are only enabled for implemented families
}
inline bool insideLabels(Kind k){return k!=Kind::Line&&k!=Kind::Area&&k!=Kind::Lollipop&&k!=Kind::Dumbbell&&k!=Kind::Waffle&&k!=Kind::Sankey&&k!=Kind::DecisionTree&&k!=Kind::PathDiagram;}
inline bool outsideLabels(Kind k){return k!=Kind::Likert&&k!=Kind::Heatmap;}
inline double mm(const Spec&s,std::wstring_view key,double fallback){
 const auto n=parseNumber(option(s,key));return n?n.value:fallback;
}
inline bool appearanceValid(const Spec&s,Issue& error){
 struct RangeField{const wchar_t* key,* label;double lo,hi;};
 constexpr RangeField ranges[]={{L"width_mm",L"가로",33.,285.},{L"height_mm",L"세로",30.,285.},
   {L"padding_mm",L"안쪽 여백",0.,12.},{L"stroke_scale",L"선 굵기 배율",.6,2.2},{L"spacing_mm",L"요소 간격",0.,8.}};
 for(auto& range:ranges){
  auto p=s.options.find(range.key);if(p==s.options.end()||p->second.empty())continue;
  if(p->second==L"auto"&&(std::wstring_view(range.key)==L"width_mm"||std::wstring_view(range.key)==L"height_mm"||
                          std::wstring_view(range.key)==L"spacing_mm"))continue;
  auto n=parseNumber(p->second);
  if(!n||n.value<range.lo||n.value>range.hi)return fail(error,std::wstring(range.label)+L" 옵션의 허용 범위를 확인하세요.");
 }
 auto validMode=[&](std::wstring_view key,int flag,std::initializer_list<std::wstring_view> modes){
  auto p=s.options.find(std::wstring(key));if(p==s.options.end()||p->second.empty())return true;
  return appearance(s.kind)&flag&&std::find(modes.begin(),modes.end(),p->second)!=modes.end();
 };
 if(!validMode(L"orientation",Orientation,{L"horizontal",L"vertical"}))return fail(error,L"이 차트에서 지원하는 방향을 선택하세요.");
 const bool edgeLabels=!insideLabels(s.kind);
 if(!validMode(L"labels",ValueLabels,{L"auto",L"inside",L"outside",L"none"})||(edgeLabels&&option(s,L"labels")==L"inside")||(!outsideLabels(s.kind)&&option(s,L"labels")==L"outside"))return fail(error,L"이 차트에서 지원하는 값 표시 위치를 선택하세요.");
 if(!validMode(L"value_format",ValueFormat,{L"amount",L"percent",L"both"}))return fail(error,L"이 차트에서 지원하는 값 표시 단위를 선택하세요.");
 if(!option(s,L"spacing_mm").empty()&&!(appearance(s.kind)&Spacing))return fail(error,L"이 차트는 개별 요소 간격 설정을 제공하지 않습니다.");
 return true;
}
inline std::vector<OptionField> appearanceOptions(Kind k){
 using Type=OptionType;
 std::vector<OptionField> o={{L"width_mm",L"가로 mm (빈칸: 자동)",Type::Number,{}},
                             {L"height_mm",L"세로 mm (빈칸: 자동)",Type::Number,{}},
                             {L"padding_mm",L"안쪽 여백 mm",Type::Number,{}},
                             {L"stroke_scale",L"선 굵기 배율",Type::Number,{}}};
 if(appearance(k)&Orientation)o.push_back({L"orientation",L"방향",Type::Choice,{{L"horizontal",L"가로형"},{L"vertical",L"세로형"}}});
 if(appearance(k)&Spacing)o.push_back({L"spacing_mm",L"요소 간격 mm (빈칸: 자동)",Type::Number,{}});
 if(appearance(k)&ValueLabels){
  std::vector<std::pair<std::wstring,std::wstring>> rows={{L"auto",L"자동"},{L"outside",L"바깥쪽"},{L"none",L"숨김"}};
  if(!outsideLabels(k))rows.erase(rows.begin()+1);
  if(insideLabels(k))rows.insert(rows.begin()+1,{L"inside",L"안쪽"});
  o.push_back({L"labels",L"값 표시",Type::Choice,std::move(rows)});
 }
 if(appearance(k)&ValueFormat)o.push_back({L"value_format",L"값 단위",Type::Choice,{{L"amount",L"입력값"},{L"percent",L"백분율"},{L"both",L"입력값·백분율"}}});
 return o;
}
}
