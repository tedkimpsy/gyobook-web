#pragma once
#include "social_plot_api.h"
namespace SocialPlot::Geography {
// Fictional districts, polygons and example counts. No external tiles or
// third-party boundaries are needed to try any of the three map variants.
inline constexpr auto fictionalGeoJson=LR"geo(
{"type":"FeatureCollection","features":[
{"type":"Feature","id":"NW","properties":{"name":"늘빛","code":"NW"},"geometry":{"type":"Polygon","coordinates":[[[126.05,37.12],[126.18,37.25],[126.44,37.21],[126.52,37.31],[126.8,37.24],[126.8,36.62],[126.18,36.62],[126.08,36.73],[126.22,36.88],[126.05,37.12]],[[126.41,36.98],[126.62,36.96],[126.59,36.80],[126.39,36.83],[126.41,36.98]]]}},
{"type":"Feature","id":"NE","properties":{"name":"물결","code":"NE"},"geometry":{"type":"Polygon","coordinates":[[[126.8,37.24],[127.02,37.22],[127.18,37.10],[127.42,37.15],[127.55,37.02],[127.51,36.83],[127.41,36.62],[126.8,36.62],[126.8,37.24]]]}},
{"type":"Feature","id":"SW","properties":{"name":"솔바람","code":"SW"},"geometry":{"type":"Polygon","coordinates":[[[126.18,36.62],[126.8,36.62],[126.8,36.04],[126.59,35.96],[126.33,36.02],[126.38,36.20],[126.25,36.32],[126.12,36.45],[126.18,36.62]]]}},
{"type":"Feature","id":"SE","properties":{"name":"이음","code":"SE"},"geometry":{"type":"MultiPolygon","coordinates":[[[[126.8,36.62],[127.41,36.62],[127.49,36.48],[127.32,36.33],[127.43,36.16],[127.17,36.03],[127.00,36.13],[126.8,36.04],[126.8,36.62]]],[[[127.39,35.99],[127.49,35.96],[127.56,36.04],[127.49,36.09],[127.39,35.99]]]]}}
]}
)geo";
inline Spec exampleGeo(Kind kind){
 Spec x;x.kind=kind;x.xLabel=L"건수";x.options[L"geojson"]=fictionalGeoJson;x.options[L"join"]=L"id";
 switch(kind){
  case Kind::Choropleth:
   x.title=L"지역별 자료 이용 건수 · 가상 예시";
   x.rows={{L"NW",L"18"},{L"NE",L"47"},{L"SW",L"0"},{L"SE",L""}};
   x.options[L"classes"]=L"5";
   break;
  case Kind::Cartogram:
   x.title=L"지역별 이용 건수에 비례한 면적 · 가상 예시";
   x.rows={{L"NW",L"21"},{L"NE",L"49"},{L"SW",L"7"},{L"SE",L"28"}};
   x.options[L"method"]=L"noncontiguous";
   break;
  case Kind::DotDensity:
   x.title=L"지역별 이용 건수의 분포 · 가상 예시";
   x.rows={{L"NW",L"42"},{L"NE",L"60"},{L"SW",L"24"},{L"SE",L""}};
   x.options[L"input"]=L"counts";x.options[L"dot_value"]=L"2";
   break;
  default:break;
 }
 return x;
}
} // SocialPlot::Geography
