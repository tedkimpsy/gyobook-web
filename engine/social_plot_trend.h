#pragma once
#include "social_plot_encoding.h"
#include <set>

namespace SocialPlot::Trend {
namespace Plot {
using Encoding::cell;using Encoding::trim;using Encoding::find;using Encoding::add;
struct Data {
 std::vector<std::wstring> when,series;
 std::vector<std::vector<Number>> values;
 bool missing=false;
 size_t valid=0;
};
struct Record{int time,series;Number number;};
inline bool read(const Spec&s,Data& d,Issue&e,bool rowSeries){
 std::vector<Record> got;std::set<std::pair<int,int>> seen;
 for(size_t i=0;i<s.rows.size();++i){
  const auto&r=s.rows[i];auto first=trim(cell(r,0)),second=trim(cell(r,1));
  const auto n=parseNumber(cell(r,2));
  if(first.empty()&&second.empty()&&n.state==NumberState::Missing)continue;
  const auto& time=rowSeries?second:first;
  auto legend=rowSeries?first:second;
  if(time.empty())return fail(e,L"시점을 입력하세요.",int(i),rowSeries?1:0);
  if(legend.empty())legend=rowSeries?L"행 1":L"계열 1";
  if(n.state==NumberState::Invalid)return fail(e,L"값은 숫자나 결측으로 입력하세요.",int(i),2);
  const int ti=add(d.when,time),si=add(d.series,legend);
  if(d.series.size()>8)return fail(e,L"한 그림에는 계열을 여덟 개까지 넣을 수 있어요.",int(i),rowSeries?0:1);
  if(d.when.size()>240)return fail(e,L"한 그림에는 시점을 240개까지 넣을 수 있어요.",int(i),rowSeries?1:0);
  if(!seen.insert({si,ti}).second)return fail(e,L"한 계열의 같은 시점은 한 번만 입력하세요.",int(i),rowSeries?1:0);
  if((s.kind==Kind::StackedArea||s.kind==Kind::Stream)&&n&&n.value<0.)
    return fail(e,L"이 누적 차트에는 0 이상인 값을 입력하세요.",int(i),2);
  if(n)++d.valid;
  got.push_back({ti,si,n});
 }
 if(!d.valid)return fail(e,L"그릴 수 있는 숫자를 한 개 이상 입력하세요.");
 d.values.assign(d.series.size(),std::vector<Number>(d.when.size()));
 for(const auto& r:got)d.values[r.series][r.time]=r.number;
 d.missing=d.valid!=d.series.size()*d.when.size();
 return true;
}
inline Range domain(const Data& d,bool origin=false,int only=-1){
 double lo=std::numeric_limits<double>::infinity(),hi=-lo;
 for(size_t k=0;k<d.values.size();++k){
  if(only>=0&&k!=size_t(only))continue;
  for(auto p:d.values[k])if(p){lo=std::min(lo,p.value);hi=std::max(hi,p.value);}
 }
 return expanded(lo,hi,origin);
}
inline bool numericTimes(const Data&d,std::vector<double>& v){
 for(const auto& t:d.when){auto n=parseNumber(t);if(!n){v.clear();return false;}v.push_back(n.value);}
 // Preserve the user's entered order. Use numeric spacing only for strictly
 // increasing time, or a steadily decreasing sequence; otherwise labelled slots.
 if(v.size()<2)return true;
 bool up=true,down=true;
 for(size_t i=1;i<v.size();++i){up&=v[i]>v[i-1];down&=v[i]<v[i-1];}
 if(!up&&!down){v.clear();return false;}
 return true;
}
inline std::vector<double> coords(const Data&d,Rect p){
 std::vector<double> out,dates;bool continuous=numericTimes(d,dates);
 for(size_t i=0;i<d.when.size();++i){
  double t=d.when.size()<=1?.5:continuous?(dates[i]-dates.front())/(dates.back()-dates.front()):double(i)/(d.when.size()-1);
  out.push_back(p.x+t*p.w);
 }
 return out;
}
inline void trace(Scene& s,const std::vector<Number>& val,const std::vector<double>& xs,
                  Range range,Rect box,size_t group,bool dots,bool spark=false){
 int color=s.tone(group);
 for(size_t i=0;i<val.size();++i){
  if(!val[i])continue;
  const Pt at{xs[i],Encoding::ypos(box,range,val[i].value)};
  if(i&&val[i-1])s.line({xs[i-1],Encoding::ypos(box,range,val[i-1].value)},at,color,spark?.94:1.02,s.mode==Mode::Mono&&group%2);
  const bool isolated=!(i&&val[i-1])&&!(i+1<val.size()&&val[i+1]);
  if(dots||isolated||(spark&&i+1==val.size()))Encoding::point(s,at,spark?1.33:1.68,color,group);
 }
}
inline void fillRun(Scene& s,const std::vector<double>& xs,const std::vector<Number>& top,const std::vector<Number>& low,
                    Range range,Rect p,size_t group,bool borderLine){
 const int edge=s.tone(group),fill=Encoding::mix(edge,paper,borderLine?0.:.77);
 auto y=[&](const Number& n){return Encoding::ypos(p,range,n.value);};
 for(size_t i=0;i<top.size();){
  if(!top[i]||!low[i]){++i;continue;}
  size_t end=i+1;while(end<top.size()&&top[end]&&low[end])++end;
  if(end-i<2){Encoding::point(s,{xs[i],y(top[i])},1.65,edge,group);i=end;continue;}
  // Adjacent chunks share one edge but no artificial stroke on their join.
  for(size_t from=i;from+1<end;){
   const size_t stop=std::min(end,from+(maxPathSteps-2)/2);
   std::vector<Pt> polygon;polygon.reserve((stop-from)*2);
   for(size_t k=from;k<stop;++k)polygon.push_back({xs[k],y(top[k])});
   for(size_t k=stop;k>from;--k)polygon.push_back({xs[k-1],y(low[k-1])});
   s.polygon(polygon,fill,-1,.4);from=stop-1;
  }
  if(borderLine)for(size_t k=i+1;k<end;++k)s.line({xs[k-1],y(top[k-1])},{xs[k],y(top[k])},paper,.85);
  i=end;
 }
}
inline bool slope(const Spec&s,Frame f,Scene& out,Issue&e){
 if(!Encoding::frame(f,50.,40.,e))return false;
 struct Row{std::wstring label;Number first,last;};
 std::vector<Row> v;std::set<std::wstring> labels;double lo=std::numeric_limits<double>::infinity(),hi=-lo;
 bool incomplete=false;size_t plotted=0;
 for(size_t i=0;i<s.rows.size();++i){
  const auto&r=s.rows[i];auto title=trim(cell(r,0));auto a=parseNumber(cell(r,1)),b=parseNumber(cell(r,2));
  if(title.empty()&&a.state==NumberState::Missing&&b.state==NumberState::Missing)continue;
  if(title.empty())return fail(e,L"비교할 항목 이름을 입력하세요.",int(i),0);
  if(!labels.insert(title).second)return fail(e,L"같은 항목이 두 줄에 입력됐어요.",int(i),0);
  if(a.state==NumberState::Invalid||b.state==NumberState::Invalid)
    return fail(e,L"처음과 나중의 값에는 숫자나 결측을 입력하세요.",int(i),a.state==NumberState::Invalid?1:2);
  if(v.size()>=8)return fail(e,L"슬로프 그래프는 여덟 항목까지 표시합니다.",int(i),0);
  if(!a||!b)incomplete=true;
  for(auto n:{a,b})if(n){lo=std::min(lo,n.value);hi=std::max(hi,n.value);++plotted;}
  v.push_back({std::move(title),a,b});
 }
 if(!plotted)return fail(e,L"비교할 값을 한 개 이상 입력하세요.");
 const bool direct=f.w>=80.&&f.h>=15.+v.size()*5.5;
 const double legend=direct?0.:Encoding::rings(f,v.size());
 const double note=incomplete?4.5:0.;
 const double foot=legend+5.9+note;
 Range scale=expanded(lo,hi);
 const double inset=(scale.hi-scale.lo)*.075;scale.lo-=inset;scale.hi+=inset;
 const double left=Encoding::yRail(scale,f), top=s.yLabel.empty()?3.1:6.65;
 Rect body{left,top,f.w-left-6.,f.h-top-foot-1.1};
 if(body.h<21.||body.w<23.)return fail(e,L"두 시점과 범례를 읽을 수 있도록 차트를 넓혀 주세요.");
 const bool rankTop=option(s,L"rank_top")==L"1";
 Encoding::axisY(out,body,scale,s.yLabel,6,rankTop);
 const auto rankY=[&](double v){return rankTop?scale.at(v,body.y,body.bottom()):Encoding::ypos(body,scale,v);};
 const double margin=direct?std::min(33.,body.w*.31):body.w*.14;
 const double x0=body.x+margin,x1=body.right()-margin;
 for(double x:{x0,x1})out.line({x,body.y},{x,body.bottom()},rule,.42);
 auto name0=option(s,L"before",L"처음"),name1=option(s,L"after",L"나중");
 for(auto d:{std::make_pair(x0,name0),std::make_pair(x1,name1)}){
  double w=std::min(30.,body.w*.42);
  out.text({d.first-w*.5,body.bottom()+1.6,w,4.},Encoding::clip(d.second,w,8.),8.,ink,1,true);
 }
 std::vector<std::wstring> keys;
 for(size_t i=0;i<v.size();++i){
  auto& d=v[i];int c=out.tone(i);
  const double a=d.first?rankY(d.first.value):0., b=d.last?rankY(d.last.value):0.;
  if(d.first&&d.last)out.line({x0,a},{x1,b},c,1.0,out.mode==Mode::Mono&&i%2);

  keys.push_back(d.label);
 }
 // Paint ties after all series and leaders, once per exact measurement.
 auto countAt=[&](int side,double val){
  return std::count_if(v.begin(),v.end(),[&](const Row& r){
   const auto n=side?r.last:r.first;return n&&n.value==val;
  });
 };
 if(direct)for(int side:{0,1}){
  struct Mark{size_t i;double y,pos,value;};
  std::vector<Mark> m;
  for(size_t i=0;i<v.size();++i){
   auto n=side?v[i].last:v[i].first;if(!n)continue;
   double y=rankY(n.value);m.push_back({i,y,y,n.value});
  }
  if(m.empty())continue;
  std::stable_sort(m.begin(),m.end(),[](auto a,auto b){return a.y<b.y;});
  double gap=std::min(5.8,(body.h-3.)/std::max<size_t>(1,m.size()-1));
  for(size_t i=0;i<m.size();){
   size_t j=i+1;while(j<m.size()&&m[j].value==m[i].value)++j;
   for(size_t k=i;k<j;++k)m[k].pos=m[k].y+(double(k-i)-.5*(j-i-1))*gap;
   i=j;
  }
  double next=body.y+1.5;
  for(auto& a:m){a.pos=std::max(next,a.pos);next=a.pos+gap;}
  next=body.bottom()-1.5;
  for(auto i=m.rbegin();i!=m.rend();++i){i->pos=std::min(next,i->pos);next=i->pos-gap;}
  for(auto a:m){
   int color=out.tone(a.i);double sign=side?1.:-1.,x=side?x1:x0;
   // A moved label must never look like a second measurement.
   // Leaders only separate crowded captions; markers stay on the data.
   const bool moved=countAt(side,a.value)>1||std::abs(a.pos-a.y)>.20;
   if(moved)out.line({x,a.y},{x+sign*3.9,a.pos},color,.56,out.mode==Mode::Mono&&a.i%2);
   const double pad=moved?4.9:2.6;
   double w=margin-pad-.5;
   auto n=Encoding::numberLabel(a.value,w*.48,8.4);
   auto key=Encoding::clip(keys[a.i],std::max(1.,w-Encoding::approx(n,8.4)-2.),8.4);
   out.text({side?x+pad:x-pad-w,a.pos-2.1,w,4.2},side?n+L"  "+key:key+L"  "+n,8.4,ink,side?0:2,true);
  }
 }else Encoding::legend(out,f,body.bottom()+6.6,keys,true);
 for(int side:{0,1}){
  std::set<double> marked;
  for(size_t i=0;i<v.size();++i){
   const auto n=side?v[i].last:v[i].first;
   if(!n||!marked.insert(n.value).second)continue;
   const Pt pos{side?x1:x0,rankY(n.value)};
   if(countAt(side,n.value)>1)out.ellipse({pos.x-1.03,pos.y-1.03,2.06,2.06},paper,ink,1.05);
   else Encoding::point(out,pos,1.85,out.tone(i),i);
  }
 }
 if(incomplete)Encoding::note(out,f,f.h-4.1,L"결측은 빈자리로 남겨 두었습니다.");
 return !out.overflow||fail(e,L"표시할 요소가 너무 많습니다.");
}
inline bool cellTrace(const Spec&s,const Data&d,size_t row,Frame f,Scene& out,Issue&e){
 if(row>=d.values.size())return fail(e,L"표시할 계열을 선택하세요.");
 if(!Encoding::frame(f,12.,5.8,e))return false;
 const auto method=option(s,L"scale",L"shared");
 if(method!=L"shared"&&method!=L"row")return fail(e,L"스파크라인 축은 ‘공유’와 ‘행별’ 중에서 선택하세요.");
 Rect p{1.25,1.,f.w-2.5,f.h-2.};
 const auto range=domain(d,false,method==L"row"?int(row):-1);
 if(std::none_of(d.values[row].begin(),d.values[row].end(),[](const Number& n){return bool(n);})){
   out.text({1.,0.,f.w-2.,std::min(4.2,f.h)},L"—",7.,muted,1);return true;
 }
 if(range.lo<0.&&range.hi>0.)out.line({p.x,Encoding::ypos(p,range,0.)},{p.right(),Encoding::ypos(p,range,0.)},rule,.4);
 trace(out,d.values[row],coords(d,p),range,p,row,false,true);
 return !out.overflow||fail(e,L"스파크라인이 너무 복잡합니다.");
}
inline bool spark(const Spec&s,Frame f,Scene& out,Issue&e){
 if(!Encoding::frame(f,46.,22.,e))return false;
 Data d;if(!read(s,d,e,true))return false;
 const auto method=option(s,L"scale",L"shared"); if(method!=L"shared"&&method!=L"row")return fail(e,L"스파크라인 축 설정을 확인하세요.");
 double rail=0.;
 for(auto& label:d.series)rail=std::max(rail,Encoding::approx(label,7.8));
 const double side=std::clamp(rail+4.2,11.5,std::min(36.,f.w*.34));
 const bool detailed=f.h>=12.+d.series.size()*16.&&f.w>=68.;
 const double available=f.h-(detailed?12.:5.8),rowH=available/d.series.size();
 if(rowH<6.25)return fail(e,L"스파크라인 행을 표시할 공간이 부족합니다. 차트의 높이를 늘려 주세요.");
 for(size_t i=0;i<d.series.size();++i){
  const double y=i*rowH;
  if(i)out.line({0.,y},{f.w,y},rule,.36);
  out.text({0.,y+(rowH-4.)*.5,side-1.7,4.},Encoding::clip(d.series[i],side-1.7,7.8),7.8,ink,0,true);
  if(detailed){
   Rect r{side+3.,y+6.,f.w-side-8.,rowH-11.};
   auto scale=domain(d,false,method==L"row"?int(i):-1);
   auto xs=coords(d,r);
   if(scale.lo<0.&&scale.hi>0.)out.line({r.x,Encoding::ypos(r,scale,0.)},{r.right(),Encoding::ypos(r,scale,0.)},rule,.4);
   trace(out,d.values[i],xs,scale,r,i,xs.size()<=20,true);
   double edge=-1.;
   for(size_t j=0;j<xs.size();++j){
    auto n=d.values[i][j];if(!n)continue;
    const double w=std::min(13.,Encoding::approx(Encoding::compact(n.value),8.2)+2.);
    double x=std::clamp(xs[j]-w*.5,side,f.w-w);
    if(x<edge||j+1<xs.size()&&x+w>xs.back()-8.)continue;
    edge=x+w+.8;
    double yy=Encoding::ypos(r,scale,n.value);
    out.text({x,yy-5.5,w,4.},Encoding::numberLabel(n.value,w,8.2),8.2,ink,1,true);
   }
   if(!i){r.y=0.;r.h=available;Encoding::timeTicks(out,r,d.when,xs,L"");}
   continue;
  }
  Scene child(out.mode);
  if(!cellTrace(s,d,i,{f.w-side,rowH},child,e))return false;
  for(auto &shape:child.items){
   shape.bounds.x+=side;shape.bounds.y+=y;
   shape.p0.x+=side;shape.p0.y+=y;shape.p1.x+=side;shape.p1.y+=y;
   for(auto& step:shape.nodes){step.end.x+=side;step.end.y+=y;step.c1.x+=side;step.c1.y+=y;step.c2.x+=side;step.c2.y+=y;}
   out.append(std::move(shape));
  }
 }
 const auto mode=option(s,L"scale",L"shared");
 Encoding::note(out,f,f.h-4.1,mode==L"row"?L"세로축: 행별 범위":L"세로축: 모든 행에 같은 범위");
 return !out.overflow||fail(e,L"스파크라인이 너무 복잡합니다.");
}
inline void endValues(Scene&out,const Data&d,Frame f,Rect p,Range r){
 struct Endpoint{size_t i;double real,placed,value;};
 std::vector<Endpoint> marks;
 for(size_t k=0;k<d.values.size();++k){
  const auto& last=d.values[k].back();
  if(last){const auto y=Encoding::ypos(p,r,last.value);marks.push_back({k,y,y,last.value});}
 }
 if(marks.empty())return;
 std::stable_sort(marks.begin(),marks.end(),[](const Endpoint& a,const Endpoint& b){return a.real<b.real;});
 const double top=std::max(2.4,p.y+.7),bottom=p.bottom()-.3;
 constexpr double step=4.;
 if(step*(marks.size()-1)>bottom-top)return;
 marks[0].placed=std::clamp(marks[0].real,top,bottom);
 for(size_t i=1;i<marks.size();++i)marks[i].placed=std::max(marks[i].real,marks[i-1].placed+step);
 marks.back().placed=std::min(marks.back().placed,bottom);
 for(size_t i=marks.size()-1;i>0;--i)marks[i-1].placed=std::min(marks[i-1].placed,marks[i].placed-step);
 for(const auto& m:marks){
  const auto tone=out.tone(m.i);
  out.line({p.right()+.8,m.real},{p.right()+3.75,m.placed},tone,.46,out.mode==Mode::Mono&&m.i%2);
  const double start=p.right()+4.8,w=f.w-start-.6;
  out.text({start,m.placed-1.9,w,3.8},Encoding::numberLabel(m.value,w,7.4),7.4,tone,0,true);
 }
}
inline bool time(const Spec&s,Frame f,Scene& out,Issue&e){
 if(!Encoding::frame(f,50.,39.,e))return false;
 Data data;if(!read(s,data,e,false))return false;
 const bool stream=s.kind==Kind::Stream,stack=stream||s.kind==Kind::StackedArea,area=s.kind!=Kind::Line;
 if(stream&&option(s,L"offset",L"silhouette")!=L"silhouette")return fail(e,L"스트림에서 사용할 수 있는 기준선은 중앙 정렬입니다.");
 const double footerH=(stream?4.35:0.)+(data.missing?4.35:0.);
 const double legendH=Encoding::rings(f,data.series.size());
 const double xH=s.xLabel.empty()?6.15:10.4;
 const double top=s.yLabel.empty()?(stream?2.4:3.25):6.65;
 const auto labels=option(s,L"labels",L"auto");
 const bool inlineValues=!stack&&labels!=L"none"&&labels!=L"outside"&&data.series.size()<=3&&
   f.w>35.+data.when.size()*14.&&f.h>=56.;
 const bool wantValues=!stack&&!inlineValues&&(labels==L"outside"||
   labels==L"auto"&&f.w>=93.&&data.series.size()<=3);
 size_t endpoints=0;double labelW=0.;
 for(const auto& series:data.values)if(series.back()){
  ++endpoints;labelW=std::max(labelW,Encoding::approx(Encoding::compact(series.back().value),7.4));
 }
 const bool labelValues=wantValues&&endpoints;
 auto range=domain(data,area);
 std::vector<std::vector<Number>> lower,upper;
 if(stack){
  lower.assign(data.series.size(),std::vector<Number>(data.when.size()));
  upper=lower;
  double lo=0.,hi=0.;size_t complete=0;bool contiguous=false,last=false;
  for(size_t i=0;i<data.when.size();++i){
   double sum=0.;bool all=true;
   for(size_t j=0;j<data.series.size();++j){const auto&v=data.values[j][i];if(!v){all=false;break;}sum+=v.value;}
   if(!all){last=false;continue;}
   contiguous|=last;last=true;++complete;
   double base=stream?-sum*.5:0.;lo=std::min(lo,base);hi=std::max(hi,base+sum);
   for(size_t j=0;j<data.series.size();++j){
    lower[j][i]={NumberState::Valid,base};base+=data.values[j][i].value;upper[j][i]={NumberState::Valid,base};
   }
  }
  if(complete<2||!contiguous)return fail(e,L"모든 계열의 값이 있는 시점이 두 곳 이상 연속되어야 합니다.");
  range=stream?expanded(lo,hi,true):Range{0.,hi>0.?hi:1.};
 }
 if(!stack&&!area&&!inlineValues){
  const double inset=(range.hi-range.lo)*.075;
  range.lo-=inset;range.hi+=inset;
 }
 // Preserve amounts in a narrow column when the time slots still have room.
 // A centered stream has no numbered vertical axis to fall back on.
 const bool bandLabels=stack&&labels!=L"none"&&f.h>=55.&&
  (f.w>35.+data.when.size()*14.||f.w>=std::max(61.,(stream?7.6:19.)+17.*(data.when.size()-1)));
 if(inlineValues||bandLabels){
  const double pad=(range.hi-range.lo)*.13;
  range.hi+=pad;
  if(!stack&&(!area||range.lo<0.))range.lo-=pad;
 }
 const double left=stream?4.:Encoding::yRail(range,f,6);
 const double right=labelValues?std::clamp(labelW+6.1,13.8,23.5):3.6;
 Rect panel{left,top,f.w-left-right,f.h-top-xH-legendH-footerH-2.65};
 if(labelValues&&(panel.w<21.||panel.h-1.<4.*(endpoints-1)))return fail(e,L"마지막 값과 축을 함께 읽을 수 있도록 차트를 넓혀 주세요.");
 if(panel.h<16.||panel.w<23.)return fail(e,L"축과 범례를 읽을 수 있도록 차트 영역을 넓혀 주세요.");
 auto points=panel;if(!stack&&!area){points.x+=1.6;points.w-=3.2;}
 if(stream&&bandLabels&&panel.w>17.*(data.when.size()-1)+6.){
  const double reserve=std::min(8.,(panel.w-17.*(data.when.size()-1))*.5-1.);
  const double l=std::min(reserve,std::max(0.,8.4-panel.x));
  const double r=std::min(reserve,std::max(0.,8.4-(f.w-panel.right())));
  panel.x+=l;panel.w-=l+r;points=panel;
 }
 auto xs=coords(data,points);
 if(!stack){
  Encoding::axisY(out,panel,range,s.yLabel,6);
  if(!area){
   for(size_t i=0;i<data.series.size();++i)trace(out,data.values[i],xs,range,panel,i,data.when.size()<=25);
  }else if(data.series.size()==2&&xs.size()<=48){
   // Coalesce adjacent pieces of the same fill before drawing. Separate
   // trapezoids leave faint vertical seams in antialiased vector viewers.
   std::array<std::vector<std::vector<Pt>>,3> bands;
   const double base=Encoding::ypos(panel,range,0.);
   for(size_t i=1;i<xs.size();++i){
    std::vector<int> active;
    for(int k:{0,1})if(data.values[k][i-1]&&data.values[k][i])active.push_back(k);
    auto value=[&](int k,double t){return data.values[k][i-1].value*(1.-t)+data.values[k][i].value*t;};
    std::vector<double> cuts{0.,1.};
    for(int k:active){
     double a=value(k,0.),b=value(k,1.);
     if((a>0&&b<0)||(a<0&&b>0))cuts.push_back(a/(a-b));
    }
    if(active.size()==2){
     double a=value(0,0)-value(1,0),b=value(0,1)-value(1,1);
     if((a>0&&b<0)||(a<0&&b>0))cuts.push_back(a/(a-b));
    }
    std::sort(cuts.begin(),cuts.end());
    for(size_t t=1;t<cuts.size();++t){
     double a=cuts[t-1],b=cuts[t],mid=(a+b)*.5;
     if(b<=a)continue;
     if(active.size()==2&&std::abs(value(active[0],mid))<std::abs(value(active[1],mid)))std::swap(active[0],active[1]);
     double l=xs[i-1]+(xs[i]-xs[i-1])*a,r=xs[i-1]+(xs[i]-xs[i-1])*b;
     for(auto k:active){
      bool overlap=active.size()==2&&k==active.back()&&value(0,mid)*value(1,mid)>0.;
      auto& runs=bands[overlap?2:k];
      const Pt at{l,Encoding::ypos(panel,range,value(k,a))};
      if(runs.empty()||std::abs(runs.back().back().x-l)>1e-8||std::abs(runs.back().back().y-at.y)>1e-8)
       runs.push_back({at});
      runs.back().push_back({r,Encoding::ypos(panel,range,value(k,b))});
     }
    }
   }
   // Paint the shared area last, even after the two series cross.
   for(size_t j=0;j<bands.size();++j)for(auto& path:bands[j]){
    const int fill=j==2?Encoding::mix(Encoding::mix(out.tone(0),out.tone(1),.5),paper,.68):Encoding::mix(out.tone(j),paper,.8);
    path.push_back({path.back().x,base});path.push_back({path.front().x,base});
    out.polygon(path,fill,-1,.4);
   }
  }else{
   std::vector<Number> low(data.when.size(),Number{NumberState::Valid,0.});
   for(size_t i=0;i<data.series.size();++i)fillRun(out,xs,data.values[i],low,range,panel,i,false);
  }
  // Publish all outlines after the fills so one area cannot hide another.
  if(area)for(size_t i=0;i<data.series.size();++i)
    trace(out,data.values[i],xs,range,panel,i,data.when.size()<=20);
 }else{
  if(stream){
   out.line({panel.x,Encoding::ypos(panel,range,0.)},{panel.right(),Encoding::ypos(panel,range,0.)},axis,.56,true);
   if(!s.yLabel.empty())out.text({0.,0.,f.w,4.5},Encoding::clip(s.yLabel,f.w,8.),8.,ink,0,true);
  }else Encoding::axisY(out,panel,range,s.yLabel,6);
  for(size_t j=0;j<data.series.size();++j)fillRun(out,xs,upper[j],lower[j],range,panel,j,true);
 }
 std::vector<Rect> claimed;
 std::vector<double> grid;
 if((bandLabels||inlineValues)&&!stream)for(double t:Encoding::ticks(range,std::min(6,std::max(2,int(panel.h/6.25)))))
  grid.push_back(Encoding::ypos(panel,range,t));
 auto gridFree=[&](double center){return std::none_of(grid.begin(),grid.end(),[&](double y){return std::abs(y-center)<1.92;});};
 if(bandLabels||inlineValues)for(size_t i=0;i<xs.size();++i){
  double slot=std::min(17.,i?xs[i]-xs[i-1]:17.);
  if(i+1<xs.size())slot=std::min(slot,xs[i+1]-xs[i]);
  if(slot<8.)continue;
  const double w=slot-1.;
  auto py=[&](double val){return Encoding::ypos(panel,range,val);};
  // Evaluate both ends of the actual label footprint, including end points
  // where the entire word must move to one side of the data coordinate.
  auto footprint=[&](const std::wstring& txt,double pt){
   double size=std::min(w,Encoding::approx(txt,pt)+1.85);
   const double margin=.5+.5*(bandLabels&&!stream?w:size);
   return Rect{std::clamp(xs[i],panel.x+margin,panel.right()-margin)-size*.5,0.,size,4.2};
  };
  auto limits=[&](const std::vector<Number>& row,Rect b){
   double y=py(row[i].value),lo=y,hi=y;
   auto edge=[&](size_t j,double dx){
    if(!row[j])return;
    double end=y+(py(row[j].value)-y)*std::clamp(dx/std::abs(xs[j]-xs[i]),0.,1.);
    lo=std::min(lo,end);hi=std::max(hi,end);
   };
   if(i)edge(i-1,xs[i]-b.x);
   if(i+1<xs.size())edge(i+1,b.right()-xs[i]);
   return std::pair<double,double>{lo,hi};
  };
  if(bandLabels){
   if(!upper.back()[i])continue;
   double peak=upper.back()[i].value,sum=stream?peak*2.:peak;
   auto total=Encoding::numberLabel(sum,w-7.,8.5);
   if(w>=13.&&!total.empty()){
    auto text=L"합계 "+total;
    auto b=footprint(text,8.5);
    if(stream)b.x=std::clamp(xs[i]-b.w*.5,.05,f.w-b.w-.05);
    b.y=limits(upper.back(),b).first-5.65;
    while(!gridFree(b.y+2.1)&&b.y>panel.y-.5)b.y-=.42;
    out.text(b,text,8.5,ink,1,true);
   }
   if((!i||!upper.back()[i-1])&&(i+1==xs.size()||!upper.back()[i+1]))continue;
   for(size_t k=0;k<data.series.size();++k){
    auto v=Encoding::numberLabel(data.values[k][i].value,w,9.1);if(v.empty())continue;
    auto b=footprint(v,9.1);
    const double top=limits(upper[k],b).second,bottom=limits(lower[k],b).first;
    if(bottom-top<5.7)continue;
    b.h=4.6;b.y=(top+bottom-b.h)*.5;
    out.text(b,v,9.1,gray(out.tone(k))>0x767676?0:paper,1,true);
   }
  }else{
   std::vector<std::pair<double,size_t>> order;
   for(size_t k=0;k<data.values.size();++k)if(data.values[k][i])order.push_back({py(data.values[k][i].value),k});
   std::sort(order.begin(),order.end());
   for(size_t j=0;j<order.size();++j){
    auto [y,k]=order[j];auto v=Encoding::numberLabel(data.values[k][i].value,w,8.6);if(v.empty())continue;
    auto b=footprint(v,8.6);
    const double sign=j&&y-order[j-1].first<10.?1.:-1.;
    auto free=[&](double center){
     if(center+2.1>panel.bottom()+.2||center-2.1<panel.y-1.)return false;
     for(const auto& other:claimed)if(b.x<other.right()+.4&&b.right()+.4>other.x&&std::abs(other.y+2.1-center)<4.7)return false;
     for(const auto& row:data.values)if(row[i]){
      auto [lo,hi]=limits(row,b);
      if(center>lo-2.58&&center<hi+2.58)return false;
      if(std::abs(center-py(row[i].value))<3.38)return false;
     }
     return true;
    };
    // Do not put a value between two very close series to avoid a light gridline.
    const bool outward=option(s,L"close_labels")==L"outward"&&order.size()==2&&order[1].first-order[0].first<10.;
    double fallback=0.,pick=0.;
    for(double delta:{3.75,4.85,5.95,7.05,8.15}){
     for(double offset:{sign*delta,-sign*delta})if(free(y+offset)){
       if(outward&&offset*sign<0.)continue;
       if(!fallback)fallback=y+offset;
      if(gridFree(y+offset)){pick=y+offset;break;}
     }
     if(pick)break;
    }
    if(!pick)pick=fallback;
    if(!pick&&outward)
     for(double d:{3.75,4.85,5.95,7.05,8.15})if(free(y-sign*d)){pick=y-sign*d;break;}
    if(!pick)continue;
    b.y=pick-2.1;claimed.push_back(b);
    out.text(b,v,8.6,Encoding::mix(out.tone(k),ink,.28),1,true);
   }
  }
 }
 if(labelValues)endValues(out,data,f,panel,range);
 Encoding::timeTicks(out,panel,data.when,xs,s.xLabel);
 Encoding::legend(out,f,panel.bottom()+xH+1.55,data.series,!stack&&data.when.size()<=(area?20u:25u),stack,!stack);
 if(data.missing)Encoding::note(out,f,f.h-footerH+.15,stack?L"결측이 있는 시점은 표시하지 않아요.":L"결측 시점에서는 선을 잇지 않아요.");
 if(stream)Encoding::note(out,f,f.h-4.1,L"전체 두께는 합계. 위치는 중앙 정렬.");
 return !out.overflow||fail(e,L"표시할 요소가 너무 많습니다.");
}
}
inline bool sparklineCell(const Spec&s,size_t seriesRow,Frame f,Scene&scene,Issue&e){
 if(s.kind!=Kind::Sparkline)return fail(e,L"표 셀에는 스파크라인만 넣을 수 있어요.");
 Plot::Data data;if(!Plot::read(s,data,e,true))return false;
 Scene draft(scene.mode);if(!Plot::cellTrace(s,data,seriesRow,f,draft,e))return false;
 for(auto& item:draft.items)if(!scene.append(std::move(item)))return fail(e,L"표시할 요소가 너무 많습니다.");
 return true;
}
inline bool build(const Spec&s,Frame f,Scene&scene,Issue&e){
 if(s.kind==Kind::Slope)return Plot::slope(s,f,scene,e);
 if(s.kind==Kind::Sparkline)return Plot::spark(s,f,scene,e);
 if(s.kind==Kind::Line||s.kind==Kind::Area||s.kind==Kind::StackedArea||s.kind==Kind::Stream)return Plot::time(s,f,scene,e);
 return fail(e,L"추세 차트의 종류를 확인하세요.");
}
}


