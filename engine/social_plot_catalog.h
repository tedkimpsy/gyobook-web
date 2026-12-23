#pragma once
#include "social_plot_api.h"
#include "social_plot_appearance.h"
#if __has_include("social_plot_geo_examples.h")
#include "social_plot_geo_examples.h"
#define GYO_SOCIAL_GEO_EXAMPLES 1
#endif
#include <iomanip>

namespace SocialPlot {
inline std::wstring_view name(Kind kind){
 static constexpr std::wstring_view n[]={
  L"막대",L"그룹형 막대",L"누적 막대",L"롤리팝",L"덤벨·갭",L"불릿",L"레이더",
  L"선",L"영역",L"누적 영역",L"슬로프",L"스파크라인",L"스트림",
  L"히스토그램",L"커널 밀도 (KDE)",L"박스",L"바이올린",L"리지라인",L"로렌츠",
  L"산점도",L"버블",L"히트맵",L"페어 플롯",
  L"파이",L"도넛",L"트리맵",L"와플",L"발산형 리커트",
  L"생키",L"네트워크",L"코드 (Chord)",L"워드 클라우드",L"의사결정 나무",L"경로",
  L"단계구분도",L"카토그램",L"점 밀도 지도",L"NPS 미터",L"통증 시각상사척도 (VAS)",L"얼굴 통증 척도",L"리커트 설문 문항",L"PHQ-9 · GAD-7 치료 경과"
 };
 return known(kind)?n[int(kind)-1]:std::wstring_view{};
}
inline int variableCount(const std::map<std::wstring,std::wstring>& options){
 auto i=options.find(L"variables");if(i==options.end()||i->second.empty())return 3;
 auto r=parseNumber(i->second);return r&&r.value>=2.&&r.value<=6.&&r.value==std::floor(r.value)?int(r.value):0;
}
inline std::vector<Column> columns(Kind k,const std::map<std::wstring,std::wstring>& opts){
 auto is=[&](const wchar_t* key,const wchar_t* value){const auto p=opts.find(key);return p!=opts.end()&&p->second==value;};
 const auto text=[](const wchar_t* s,bool req=true){return Column{s,false,req};};
 const auto val=[](const wchar_t* s,bool req=true){return Column{s,true,req};};
 switch(k){
 case Kind::Bar:case Kind::Lollipop:case Kind::Pie:case Kind::Donut:case Kind::Waffle:return {text(L"항목"),val(L"값")};
 case Kind::GroupedBar:case Kind::StackedBar:return {text(L"항목"),text(L"계열"),val(L"값",false)};
 case Kind::Radar:return {text(L"축"),text(L"계열"),val(L"값")};
 case Kind::Dumbbell:case Kind::Slope:return {text(L"항목"),val(L"처음",false),val(L"나중",false)};
 case Kind::Bullet:return {text(L"항목"),val(L"실제"),val(L"목표"),val(L"낮은 기준"),val(L"중간 기준"),val(L"높은 기준")};
 case Kind::Line:case Kind::Area:case Kind::StackedArea:case Kind::Stream:return {text(L"시점"),text(L"계열"),val(L"값",false)};
 case Kind::Sparkline:return {text(L"행 이름"),text(L"시점"),val(L"값",false)};
 case Kind::Histogram:
  if(is(L"input",L"bins"))return {val(L"하한"),val(L"상한"),val(L"빈도")};
  [[fallthrough]];
 case Kind::KDE:case Kind::BoxPlot:case Kind::Violin:case Kind::Ridgeline:return {text(L"그룹",false),val(L"값",false)};
 case Kind::Lorenz:return {val(L"값",false)};
 case Kind::Scatter:return {val(L"X",false),val(L"Y",false),text(L"계열",false)};
 case Kind::Bubble:return {val(L"X",false),val(L"Y",false),val(L"크기",false),text(L"계열",false)};
 case Kind::Heatmap:return {text(L"행 이름"),text(L"열 이름"),val(L"값",false)};
 case Kind::PairPlot:{
  std::vector<Column> out;
  const int n=variableCount(opts);
  for(int i=1;i<=n;++i){
   const auto num=std::to_wstring(i);auto p=opts.find(L"var"+num);
   out.push_back({p==opts.end()||p->second.empty()?L"변수 "+num:p->second,true,false});
  }
  return out;
 }
 case Kind::Treemap:return {text(L"경로"),val(L"값")};
 case Kind::Likert:return {text(L"항목"),val(L"응답 순서"),val(L"빈도")};
 case Kind::Sankey:case Kind::Chord:return {text(L"출발"),text(L"도착"),val(L"값")};
 case Kind::Network:return {text(L"노드 A"),text(L"노드 B"),val(L"가중치")};
 case Kind::WordCloud:return {text(L"단어"),val(L"빈도")};
 case Kind::DecisionTree:{
  auto q=opts.find(L"rejoin");
  if(q!=opts.end()&&q->second==L"yes")return {text(L"질문"),text(L"다음 항목"),text(L"답·조건",false),text(L"돌아갈 질문",false)};
  return {text(L"질문"),text(L"다음 항목"),text(L"답·조건",false)};
 }
 case Kind::PathDiagram:return {text(L"출발"),text(L"도착"),val(L"계수")};
 case Kind::Choropleth:case Kind::Cartogram:return {text(L"지역 ID"),val(L"값",false)};
 case Kind::Nps:return {val(L"추천 점수 (0~10)"),val(L"응답 수 (명)")};
 case Kind::PainVAS:return {text(L"측정 항목",false),val(L"측정값 (mm)",false)};
 case Kind::PainFaces:return {text(L"측정 항목",false),val(L"선택 점수",false)};
 case Kind::Questionnaire:return {text(L"문항")};
 case Kind::TreatmentTracking:return {text(L"측정일 (YYYY-MM-DD)",false),val(L"PHQ-9",false),val(L"GAD-7",false),text(L"메모",false)};
 case Kind::DotDensity:
  if(is(L"input",L"events"))return {text(L"지역 ID"),val(L"경도"),val(L"위도")};
  return {text(L"지역 ID"),val(L"값",false)};
 }
 return {};
}
inline std::vector<OptionField> familyOptions(Kind k){
 using Type=OptionType;using Options=std::vector<OptionField>;
 Options o;
 switch(k){
 case Kind::Radar:return {{L"range_min",L"공통 축 최소",Type::Number,{}},{L"range_max",L"공통 축 최대",Type::Number,{}}};
 case Kind::Slope:return {{L"before",L"왼쪽 시점",Type::Text,{}},{L"after",L"오른쪽 시점",Type::Text,{}}};
 case Kind::Sparkline:return {{L"scale",L"축 범위",Type::Choice,{{L"shared",L"공유 축"},{L"row",L"행별 축"}}}};
 case Kind::Stream:return {{L"offset",L"흐름 기준선",Type::Choice,{{L"silhouette",L"가운데 대칭"}}}};
 case Kind::Histogram:return {{L"input",L"입력 형태",Type::Choice,{{L"raw",L"원관측값"},{L"bins",L"구간별 집계"}}},
                             {L"bins",L"구간 수 (빈칸: 자동)",Type::Number,{}},{L"scale",L"세로축",Type::Choice,{{L"count",L"빈도"},{L"density",L"확률밀도"}}}};
 case Kind::KDE:case Kind::Violin:case Kind::Ridgeline:return {{L"bandwidth",L"대역폭 (빈칸: 자동)",Type::Number,{}}};
 case Kind::BoxPlot:return {{L"boxrule",L"상자 수염",Type::Choice,{{L"tukey",L"1.5 × IQR"}}}};
 case Kind::Scatter:return {{L"trend",L"추세선",Type::Choice,{{L"none",L"표시하지 않음"},{L"ols",L"선형 추세"}}}};
 case Kind::PairPlot:{
  o={{L"variables",L"변수 수",Type::Choice,{{L"2",L"2개"},{L"3",L"3개"},{L"4",L"4개"},{L"5",L"5개"},{L"6",L"6개"}}}};
  constexpr const wchar_t* ids[]={L"var1",L"var2",L"var3",L"var4",L"var5",L"var6"};
  constexpr const wchar_t* labels[]={L"변수 1 이름",L"변수 2 이름",L"변수 3 이름",L"변수 4 이름",L"변수 5 이름",L"변수 6 이름"};
  for(int i=0;i<6;++i)o.push_back({ids[i],labels[i],Type::Text,{}});
  return o;
 }
 case Kind::Likert:return {{L"neutral",L"중립 응답 번호",Type::Number,{}}};
 case Kind::Network:return {{L"directed",L"링크",Type::Choice,{{L"0",L"무방향"},{L"1",L"방향 포함"}}}};
 case Kind::PainFaces:return {{L"faces_view",L"얼굴 척도 표시",Type::Choice,{{L"blank",L"빈 척도"},{L"result",L"선택한 얼굴"}}}};
 case Kind::Questionnaire:return {{L"survey_points",L"응답 단계 수",Type::Choice,{{L"3",L"3점"},{L"5",L"5점"},{L"7",L"7점"},{L"9",L"9점"},{L"10",L"10점"}}},
  {L"survey_low",L"왼쪽 응답 문구",Type::Text,{}},{L"survey_mid",L"가운데 응답 문구",Type::Text,{}},{L"survey_high",L"오른쪽 응답 문구",Type::Text,{}}};
 case Kind::PainVAS:return {{L"vas_view",L"척도 표시",Type::Choice,{{L"blank",L"빈 척도"},{L"results",L"측정 결과"}}},
                            {L"vas_size",L"결과 선 길이",Type::Choice,{{L"physical",L"실제 100 mm"},{L"visual",L"보고서 표시용"}}}};
 case Kind::DecisionTree:return {{L"root",L"루트 ID (빈칸: 추론)",Type::Text,{}}};
 case Kind::Choropleth:case Kind::Cartogram:case Kind::DotDensity:{
  o={{L"geojson",L"GeoJSON 지도",Type::LocalGeoJson,{}},{L"join",L"지역 ID 속성",Type::Text,{}}};
  if(k==Kind::Choropleth)o.push_back({L"classes",L"구간 수 (3~7)",Type::Choice,{{L"3",L"3개"},{L"4",L"4개"},{L"5",L"5개"},{L"6",L"6개"},{L"7",L"7개"}}});
  if(k==Kind::Cartogram)o.push_back({L"method",L"카토그램 방식",Type::Choice,{{L"noncontiguous",L"비연속형 면적 변환"}}});
  if(k==Kind::DotDensity){
   o.push_back({L"input",L"점의 출처",Type::Choice,{{L"counts",L"지역 합계 기반 모의 점"},{L"events",L"실제 사건 좌표"}}});
   o.push_back({L"dot_value",L"점 하나의 단위",Type::Number,{}});
  }
  return o;
 }
 default:return {};
 }
}
inline std::vector<OptionField> editableOptions(Kind k){
 auto f=familyOptions(k),a=appearanceOptions(k);f.insert(f.end(),a.begin(),a.end());return f;
}
inline Spec example(Kind k){
 #ifdef GYO_SOCIAL_GEO_EXAMPLES
 if(int(k)>=35&&int(k)<=37)return Geography::exampleGeo(k);
 #endif
 Spec s;s.kind=k;s.title=std::wstring(name(k));
 using Rows=std::vector<std::vector<std::wstring>>;
 const Rows generic={{L"집단 A",L"12"},{L"집단 B",L"8"},{L"집단 C",L"17"}};
 const Rows series={{L"시점 1",L"계열 A",L"10"},{L"시점 2",L"계열 A",L"13"},{L"시점 3",L"계열 A",L"17"},{L"시점 4",L"계열 A",L"11"},
                    {L"시점 1",L"계열 B",L"7"},{L"시점 2",L"계열 B",L"9"},{L"시점 3",L"계열 B",L"6"},{L"시점 4",L"계열 B",L"12"}};
 const Rows samples={{L"집단 A",L"3"},{L"집단 A",L"5"},{L"집단 A",L"6"},{L"집단 A",L"7"},{L"집단 A",L"9"},{L"집단 A",L"11"},
                     {L"집단 B",L"4"},{L"집단 B",L"5"},{L"집단 B",L"8"},{L"집단 B",L"12"},{L"집단 B",L"13"},{L"집단 B",L"16"}};
 switch(k){
 case Kind::Bar:case Kind::Lollipop:case Kind::Pie:case Kind::Donut:case Kind::Waffle:s.rows=generic;break;
 case Kind::GroupedBar:case Kind::StackedBar:case Kind::Radar:
 case Kind::Line:case Kind::Area:case Kind::StackedArea:case Kind::Stream:s.rows=series;break;
 case Kind::Dumbbell:case Kind::Slope:s.rows={{L"집단 A",L"8",L"12"},{L"집단 B",L"14",L"11"},{L"집단 C",L"14",L"17"}};break;
 case Kind::Bullet:s.rows={{L"집단 A",L"56",L"64",L"38",L"55",L"90"},{L"집단 B",L"72",L"68",L"38",L"55",L"90"}};break;
 case Kind::Sparkline:
  s.rows=series;for(auto& r:s.rows)std::swap(r[0],r[1]);s.options[L"scale"]=L"shared";break;
 case Kind::Histogram:case Kind::KDE:case Kind::BoxPlot:case Kind::Violin:case Kind::Ridgeline:s.rows=samples;break;
 case Kind::Lorenz:s.rows={{L"0"},{L"2"},{L"5"},{L"8"},{L"13"},{L"21"},{L"27"}};break;
 case Kind::Scatter:case Kind::Bubble:
  for(int i=0;i<12;i++){
    std::vector<std::wstring> row{std::to_wstring(1+i),std::to_wstring((i*7)%13+i/2+1)};
    if(k==Kind::Bubble)row.push_back(std::to_wstring(4+i*i%23));
    row.push_back(i<6?L"계열 A":L"계열 B");s.rows.push_back(std::move(row));
  }break;
 case Kind::Heatmap:
  for(int i=0;i<4;++i)for(int j=0;j<5;++j)s.rows.push_back({L"집단 "+std::to_wstring(i+1),L"항목 "+std::to_wstring(j+1),
    i==2&&j==1?L"":std::to_wstring((3*i+2*j)%9)});
  break;
 case Kind::PairPlot:
  for(int i=0;i<12;++i)s.rows.push_back({std::to_wstring(1+i),std::to_wstring((i*7)%13+i/2+1),std::to_wstring(7+i*i%23)});
  break;
 case Kind::Treemap:s.rows={{L"지원/교육",L"45"},{L"지원/연구",L"30"},{L"운영/시설",L"16"},{L"운영/협력",L"9"}};break;
 case Kind::Likert:
  for(int i=0;i<3;++i)for(int j=1;j<=5;++j)s.rows.push_back({L"문항 "+std::to_wstring(1+i),std::to_wstring(j),std::to_wstring(3+(i*5+j*9)%19)});
  break;
 case Kind::Sankey:s.rows={{L"사업 A",L"중간 지원",L"18"},{L"사업 B",L"중간 지원",L"12"},{L"중간 지원",L"완료",L"21"},{L"중간 지원",L"진행",L"9"}};break;
 case Kind::Chord:
  s.title=L"팀 간 자료 공유";s.xLabel=L"건";s.yLabel=L"가상 예시";
  s.rows={{L"기획",L"연구",L"14"},{L"기획",L"편집",L"9"},{L"연구",L"검토",L"11"},{L"편집",L"홍보",L"7"},{L"검토",L"기획",L"5"},{L"홍보",L"연구",L"3"},{L"연구",L"기획",L"2"}};
  break;
 case Kind::Network:s.rows={{L"연구",L"상담",L"7"},{L"상담",L"평가",L"3"},{L"평가",L"장학",L"5"},{L"장학",L"연구",L"2"}};break;
 case Kind::WordCloud:s.rows={{L"관계",L"25"},{L"경험",L"16"},{L"기록",L"14"},{L"지원",L"11"},{L"학교",L"8"},{L"지역",L"6"}};break;
 case Kind::DecisionTree:s.rows={{L"필수 자료 확인",L"추가 요건 확인",L"자료 있음"},{L"필수 자료 확인",L"자료 보완",L"자료 없음"},{L"추가 요건 확인",L"진행",L"요건 충족"},{L"추가 요건 확인",L"요건 보완",L"요건 미충족"}};break;
 case Kind::PathDiagram:s.rows={{L"기초",L"중간",L"0.42"},{L"중간",L"결과",L"-0.31"},{L"기초",L"결과",L"0.17"}};break;
 case Kind::Nps:{
  constexpr int counts[]={2,1,2,3,4,6,6,12,18,28,38};
  for(int i=0;i<11;++i)s.rows.push_back({std::to_wstring(i),std::to_wstring(counts[i])});
  s.title=L"NPS 미터 · 예시";break;
 }
 case Kind::PainVAS:case Kind::PainFaces:s.rows={{L"",L""}};break;
 case Kind::TreatmentTracking:s.rows={{L"",L"",L"",L""}};break;
 case Kind::Questionnaire:
  s.title=L"수업 경험 설문";s.options[L"survey_preset"]=L"A";
  s.rows={{L"수업의 핵심 내용을 이해했다."},{L"실습이 배운 내용을 적용하는 데 도움이 되었다."},{L"궁금한 점을 질문할 기회가 충분했다."}};break;
 case Kind::Choropleth:case Kind::Cartogram:case Kind::DotDensity:
  // Deliberately fictional polygons; separate from municipal boundaries.
  s.options[L"geojson"]=LR"({"type":"FeatureCollection","features":[{"type":"Feature","id":"A","properties":{"id":"A"},"geometry":{"type":"Polygon","coordinates":[[[0,0],[2,0],[2,2],[0,2],[0,0]]]}},{"type":"Feature","id":"B","properties":{"id":"B"},"geometry":{"type":"Polygon","coordinates":[[[2,0],[4,0],[4,2],[2,2],[2,0]]]}},{"type":"Feature","id":"C","properties":{"id":"C"},"geometry":{"type":"Polygon","coordinates":[[[0,2],[3,2],[3,4],[0,4],[0,2]]]}}]})";
  s.options[L"join"]=L"id";s.rows={{L"A",L"50"},{L"B",L"32"},{L"C",L"18"}};
  if(k==Kind::Cartogram)s.options[L"method"]=L"noncontiguous";
  if(k==Kind::DotDensity){s.options[L"input"]=L"counts";s.options[L"dot_value"]=L"3";}
  break;
 }
 return s;
}
inline bool safeControl(std::wstring_view v,bool multiline=false){
 for(size_t i=0;i<v.size();++i){
  const auto c=uint32_t(v[i]);
  if(c==0||(c<32&&!(multiline&&(c==L'\r'||c==L'\n'||c==L'\t')))||c==0x7f)return false;
  if constexpr(sizeof(wchar_t)==2){
   if(c>=0xd800&&c<=0xdbff){if(++i>=v.size()||v[i]<0xdc00||v[i]>0xdfff)return false;}
   else if(c>=0xdc00&&c<=0xdfff)return false;
  }else if((c>=0xd800&&c<=0xdfff)||c>0x10ffff)return false;
 }
 return true;
}
namespace Questionnaire {
// Omitted settings identify pre-spacing GYO records. Never infer a preset
// merely from the number of choices, captions or appearance options.
struct Intervals {
 bool enabled=false;
 double head=4.2,prompt=3.5,digit=1.8,ends=2.,rows=4.5,afterIntro=3.2;
};
inline bool readIntervals(const Spec& s,Intervals& result,Issue& issue){
 const auto key=option(s,L"survey_preset");
 if(!key.empty()&&key!=L"A"&&key!=L"B")return fail(issue,L"설문 간격은 A 또는 B를 선택하세요.");
 Intervals v;
 if(key==L"B")v={true,5.6,5.,2.6,3.,5.5,4.};
 v.enabled=!key.empty();
 struct Setting {const wchar_t* id,* label;double lo,hi;double& target;};
 const Setting fields[]={
  {L"survey_head",L"제목과 지시문",1.,10.,v.head},
  {L"survey_prompt",L"문항과 응답 원",0.,10.,v.prompt},
  {L"survey_digit",L"응답 원과 숫자",0.,8.,v.digit},
  {L"survey_ends",L"숫자와 양끝 설명",0.,8.,v.ends},
  {L"survey_rows",L"구분선 위아래",1.,10.,v.rows}};
 for(const auto& field:fields){
  const auto raw=option(s,field.id);
  if(raw.empty())continue;
  const auto value=parseNumber(raw);
  if(!value||value.value<field.lo||value.value>field.hi)
   return fail(issue,std::wstring(field.label)+L" 간격은 "+std::to_wstring(int(field.lo))+L"~"+std::to_wstring(int(field.hi))+L" mm로 입력하세요.");
  v.enabled=true;field.target=value.value;
 }
 result=v;return true;
}
}
inline bool envelope(const Spec&s,Issue& issue){
 issue={};
 if(!known(s.kind)||!known(s.mode))return fail(issue,L"차트의 종류 또는 색상 모드를 확인하세요.");
 if(s.rows.empty()||s.rows.size()>maxRows)return fail(issue,L"자료는 1~1,024행을 입력하세요.");
 if(s.options.size()>24)return fail(issue,L"차트 옵션이 너무 많습니다.");
 if(!appearanceValid(s,issue))return false;
 if(s.kind==Kind::Questionnaire){
  Questionnaire::Intervals gaps;if(!Questionnaire::readIntervals(s,gaps,issue))return false;
 }
 for(const auto* t:{&s.title,&s.xLabel,&s.yLabel})if(t->size()>maxTitleChars||!safeControl(*t))
  return fail(issue,L"제목과 축 이름은 줄바꿈 없이 96자 이내로 입력하세요.");
 for(const auto& [key,value]:s.options){
  if(key.empty()||key.size()>24||std::any_of(key.begin(),key.end(),[](wchar_t c){return !(c>=L'a'&&c<=L'z'||c>=L'0'&&c<=L'9'||c==L'_');}))
   return fail(issue,L"지원하지 않는 옵션 이름입니다.");
  bool mapKey=key==L"geojson"&&int(s.kind)>=35&&int(s.kind)<=37;
  if(value.size()>(mapKey?maxGeoChars:maxCellChars)||!safeControl(value,mapKey))return fail(issue,L"옵션의 길이 또는 입력 문자를 확인하세요.");
 }
 const auto col=columns(s.kind,s.options);
 if(col.empty()||col.size()>maxColumns)return fail(issue,L"차트의 열 수를 확인하세요.");
 for(size_t r=0;r<s.rows.size();++r){
  const auto& row=s.rows[r];
  if(row.size()!=col.size())return fail(issue,L"이 종류에 필요한 열 개수와 입력 표 열이 다릅니다.",int(r),-1);
  for(size_t c=0;c<row.size();++c){
   const auto& t=row[c];const auto& field=col[c];
   if(t.size()>maxCellChars||!safeControl(t))return fail(issue,L"셀에는 줄바꿈 없이 128자까지 입력할 수 있습니다.",int(r),int(c));
   if(field.numeric){
    auto n=parseNumber(t);
    if(n.state==NumberState::Invalid)return fail(issue,L"숫자 형식을 확인하세요.",int(r),int(c));
    if(field.required&&!n)return fail(issue,L"이 칸의 숫자를 입력하세요.",int(r),int(c));
   }else if(field.required&&t.find_first_not_of(L" \u3000\u00a0")==std::wstring::npos)
    return fail(issue,L"이 칸은 비워둘 수 없습니다.",int(r),int(c));
  }
 }
 return true;
}
inline bool encode(const Spec&s,std::wstring& output,Issue& issue){
 if(!envelope(s,issue))return false;
 std::wostringstream stream;stream.imbue(std::locale::classic());
 stream<<L"SOCIAL1 "<<int(s.kind)<<L' '<<int(s.mode)<<L' '<<std::quoted(s.title)<<L' '<<std::quoted(s.xLabel)<<L' '<<std::quoted(s.yLabel)
       <<L' '<<s.options.size()<<L' '<<s.rows.size()<<L'\n';
 for(const auto& p:s.options)stream<<std::quoted(p.first)<<L' '<<std::quoted(p.second)<<L'\n';
 for(const auto& row:s.rows){
   stream<<row.size();for(const auto& cell:row)stream<<L' '<<std::quoted(cell);stream<<L'\n';
 }
 if(!stream)return fail(issue,L"차트 데이터를 저장할 수 없습니다.");
 output=stream.str();return true;
}
inline bool decode(std::wstring_view text,Spec& output,Issue& issue){
 const size_t max=2*maxGeoChars+maxRows*maxColumns*(2*maxCellChars+4)+16384;
 if(text.empty()||text.size()>max)return fail(issue,L"저장된 차트 데이터의 길이를 확인하세요.");
 std::wistringstream stream{std::wstring(text)};stream.imbue(std::locale::classic());
 std::wstring signature;Spec s;int kind=0,mode=0;size_t options=0,rows=0;
 if(!(stream>>signature>>kind>>mode>>std::quoted(s.title)>>std::quoted(s.xLabel)>>std::quoted(s.yLabel)>>options>>rows)||
    signature!=L"SOCIAL1"||options>24||rows==0||rows>maxRows||!known(Kind(kind))||!known(Mode(mode)))
  return fail(issue,L"지원하지 않는 차트 파일 버전이거나 데이터가 올바르지 않습니다.");
 s.kind=Kind(kind);s.mode=Mode(mode);s.rows.reserve(rows);
 for(size_t i=0;i<options;++i){
  std::wstring key,value;
  if(!(stream>>std::quoted(key)>>std::quoted(value))||!s.options.emplace(std::move(key),std::move(value)).second)
   return fail(issue,L"저장된 차트 옵션을 읽을 수 없습니다.");
 }
 for(size_t i=0;i<rows;++i){
  size_t n=0;if(!(stream>>n)||n==0||n>maxColumns)return fail(issue,L"저장된 표의 행 구성을 확인하세요.",int(i));
  std::vector<std::wstring> row(n);
  for(size_t j=0;j<n;++j)if(!(stream>>std::quoted(row[j])))return fail(issue,L"저장된 셀을 읽을 수 없습니다.",int(i),int(j));
  s.rows.push_back(std::move(row));
 }
 stream>>std::ws;if(!stream.eof())return fail(issue,L"차트 레코드 끝에 알 수 없는 내용이 있습니다.");
 if(!envelope(s,issue))return false;
 output=std::move(s);return true;
}
}
