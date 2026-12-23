#pragma once
#include "social_plot_encoding.h"
#include <set>

namespace SocialPlot::Relation {
namespace Plot {
using Encoding::add;using Encoding::cell;using Encoding::trim;
struct Observation{double x=0.,y=0.,size=0.;int group=0;};
inline Range pad(double a,double b,double proportion){
 auto range=expanded(a,b);
 const double span=(range.hi-range.lo)*proportion;
 return {range.lo-span,range.hi+span};
}
inline bool fitLine(const std::vector<Observation>&p,Rect b,Range x,Range y,Scene& scene){
 if(p.size()<3)return false;
 long double sx=0.L,sy=0.L;
 for(auto& a:p){sx+=a.x;sy+=a.y;}
 sx/=p.size();sy/=p.size();
 long double xx=0.L,xy=0.L;
 for(auto& a:p){const long double dx=a.x-sx;xx+=dx*dx;xy+=dx*(a.y-sy);}
 if(!(xx>0.L))return false;
 const long double m=xy/xx;
 double left=x.lo,right=x.hi;
 if(m!=0.L){
  double a=double(sx+(y.lo-sy)/m),z=double(sx+(y.hi-sy)/m);
  if(a>z)std::swap(a,z);
  left=std::max(left,a);right=std::min(right,z);
 }
 if(!(std::isfinite(left)&&std::isfinite(right)&&right>left))return false;
 const auto prediction=[&](double a){return std::clamp(double(sy+(a-sx)*m),y.lo,y.hi);};
 return scene.line({Encoding::xpos(b,x,left),Encoding::ypos(b,y,prediction(left))},
                  {Encoding::xpos(b,x,right),Encoding::ypos(b,y,prediction(right))},muted,.85,true);
}
inline bool points(const Spec&s,Frame f,Scene& out,Issue&e,bool bubble){
 if(!Encoding::frame(f,52.,40.,e))return false;
 std::vector<Observation> data;std::vector<std::wstring> names;size_t missing=0;
 bool namedGroups=false;
 double xMin=std::numeric_limits<double>::infinity(),xMax=-xMin,yMin=xMin,yMax=-xMin,maxSize=0.;
 for(size_t i=0;i<s.rows.size();++i){
  const auto& r=s.rows[i];auto x=parseNumber(cell(r,0)),y=parseNumber(cell(r,1));
  auto size=bubble?parseNumber(cell(r,2)):Number{NumberState::Valid,0.};
  auto group=trim(cell(r,bubble?3:2));
  if(x.state==NumberState::Invalid||y.state==NumberState::Invalid||size.state==NumberState::Invalid)
   return fail(e,L"좌표와 크기는 숫자로 입력하세요.",int(i),x.state==NumberState::Invalid?0:y.state==NumberState::Invalid?1:2);
  if(bubble&&size&&size.value<0.)return fail(e,L"버블 크기에는 0 이상의 값을 입력하세요.",int(i),2);
  if(!x||!y||!size){
   if(x||y||(bubble&&size)||!group.empty())++missing;
   continue;
  }
  namedGroups|=!group.empty();if(group.empty())group=L"미지정";
  const int g=add(names,group);
  if(g>=8)return fail(e,L"계열은 여덟 개까지 표시합니다.",int(i),bubble?3:2);
  data.push_back({x.value,y.value,size.value,g});
  xMin=std::min(xMin,x.value);xMax=std::max(xMax,x.value);
  yMin=std::min(yMin,y.value);yMax=std::max(yMax,y.value);maxSize=std::max(maxSize,size.value);
 }
 if(data.empty())return fail(e,L"X와 Y"+std::wstring(bubble?L", 크기":L"")+L"가 모두 들어 있는 행이 필요합니다.");
 const auto trend=option(s,L"trend",L"none");
 if(!bubble&&trend!=L"none"&&trend!=L"linear"&&trend!=L"ols")return fail(e,L"추세선은 ‘없음’ 또는 ‘선형’을 선택하세요.");
 const bool wantLine=!bubble&&trend!=L"none";
 const double bottomNote=(missing||wantLine)?4.1:0.;
 const double legendH=namedGroups?Encoding::rings(f,names.size()):0.;
 const bool side=bubble&&maxSize>0.&&f.w>=93.&&f.h-legendH-bottomNote>=57.;
 const double sizeH=bubble&&!side?4.8:0.;
 auto xx=pad(xMin,xMax,bubble?.15:.095),yy=pad(yMin,yMax,bubble?.15:.075);
 if(!bubble){
  auto snap=[](Range& a,double low){
   if(low>0.&&a.lo<0.&&-a.lo<.03*(a.hi-a.lo))a.lo=0.;
  };
  snap(xx,xMin);snap(yy,yMin);
 }
 // A discrete count example may pin integer ticks without affecting the
 // normal relation-chart defaults, or filtering later edited observations.
 std::vector<double> yTicks;
 if(!bubble){
  const auto from=parseNumber(option(s,L"count_y_min")),to=parseNumber(option(s,L"count_y_max")),step=parseNumber(option(s,L"count_y_step"));
  if(from&&to&&step&&from.value>=0.&&to.value>from.value&&to.value<=1000000.&&step.value>=1.&&
     std::trunc(from.value)==from.value&&std::trunc(to.value)==to.value&&std::trunc(step.value)==step.value&&
     yMin>=from.value&&yMax<=to.value){
   const double n=(to.value-from.value)/step.value;
   if(n>=1.&&n<=8.&&n==std::trunc(n)&&int(n)+1<=std::max(2,int((f.h-21.)/6.25))){
    yy={from.value,to.value};
    for(int i=0;i<=int(n);++i)yTicks.push_back(from.value+i*step.value);
   }
  }
 }
 const double left=Encoding::yRail(yy,f,6),top=6.65,xH=10.55;
 Rect plot{left,top,f.w-left-4.6-(side?31.:0.),f.h-top-xH-legendH-sizeH-bottomNote-1.8};
 if(plot.h<17.||plot.w<21.)return fail(e,L"축과 범례를 읽을 수 있도록 차트 영역을 넓혀 주세요.");
 Encoding::axisY(out,plot,yy,s.yLabel.empty()?std::wstring_view(L"Y"):std::wstring_view(s.yLabel),6,yTicks);
 const auto xlabel=s.xLabel.empty()?std::wstring(L"X"):s.xLabel;
 out.text({plot.x,plot.bottom()+6.2,plot.w,4.},Encoding::clip(xlabel,plot.w,8.6),8.6,ink,1,true);
 auto xticks=Encoding::ticks(xx,6);
 if(plot.w>90.&&xticks.size()<8&&xx.hi-xx.lo>0.){
  auto fine=Encoding::ticks({xx.lo,(xx.lo+xx.hi)*.5},4);
  if(fine.size()>2){
   double step=fine[1]-fine[0];
   if(step>0.&&(xx.hi-fine[0])/step<10.){
    xticks.clear();
    for(int i=0;i<=10;++i){double x=fine[0]+i*step;if(x<=xx.hi)xticks.push_back(x);}
   }
  }
 }
 double edge=-1.;std::wstring previous;
 for(double v:xticks){
  double x=Encoding::xpos(plot,xx,v);
  auto t=Encoding::numberLabel(v,18.,8.);
  double width=std::clamp(Encoding::approx(t,8.)+1.,5.,18.);
  double a=std::clamp(x-width/2,0.,f.w-width);
  if(t.empty()||t==previous||a<edge+.55)continue;
  if(x>plot.x+.1)out.line({x,plot.y},{x,plot.bottom() },0xe4e9ed,.34);
  out.line({x,plot.bottom()},{x,plot.bottom()+1.},axis,.5);
  out.text({a,plot.bottom()+1.55,width,4.},t,8.,muted,1);
  previous=t;edge=a+width;
 }
 const bool lineShown=wantLine&&fitLine(data,plot,xx,yy,out);
 bool hasZero=false;
 if(bubble)std::stable_sort(data.begin(),data.end(),[](const auto& a,const auto& b){return a.size>b.size;});
 // The worksheet may opt in to a smaller radius. Use one factor for
 // both the plot and the key so areas always encode the same quantities.
 const auto pct=parseNumber(option(s,L"bubble_radius_pct"));
 const double factor=bubble&&pct&&pct.value>=50.&&pct.value<=100.?pct.value/100.:1.;
 const double maxR=factor*std::min({5.6,plot.w*.096,plot.h*.105});
 auto radius=[&](double n){return maxSize>0.?maxR*std::sqrt(n/maxSize):0.;};
 for(const auto& a:data){
  const Pt p{Encoding::xpos(plot,xx,a.x),Encoding::ypos(plot,yy,a.y)};const int ink=out.tone(a.group);
  if(!bubble)Encoding::point(out,p,2.8,ink,a.group);
  else if(a.size>0.){
   double r=radius(a.size);
   // Do not impose a minimum visible diameter: the area is proportional.
   out.ellipse({p.x-r,p.y-r,r*2,r*2},Encoding::mix(ink,paper,.42),ink,std::min(.52,r*.30));
   if(namedGroups&&r>=1.15)Encoding::point(out,p,std::min(2.35,1.35*r),ink,a.group);
  }else{
   hasZero=true;out.line({p.x-.63,p.y-.63},{p.x+.63,p.y+.63},muted,.53);
   out.line({p.x-.63,p.y+.63},{p.x+.63,p.y-.63},muted,.53);
  }
 }
 const double bottom=plot.bottom()+xH+1.;
 if(namedGroups)Encoding::legend(out,f,bottom,names,true,false);
 if(side){
  const double x=f.w-28.,step=(plot.h-6.-(hasZero?5.:0.))/3.;
  out.line({x-3.,plot.y},{x-3.,plot.bottom()},rule,.5);
  auto sizeTitle=option(s,L"bubble_size_title");
  if(sizeTitle.empty()||sizeTitle.size()>9)sizeTitle=L"크기 (원 면적)";
  out.text({x,top,28.,4.5},std::wstring(sizeTitle),8.3,ink,0,true);
  for(int j=0;j<3;++j){
   double value=maxSize*(j==0?1.:j==1?.5:.25);
   if(maxSize>=4.&&std::floor(maxSize)==maxSize)value=std::round(value);
   double r=radius(value),cy=top+6.+step*(j+.5);
   out.ellipse({x+6.-r,cy-r,r*2,r*2},0xe7eef1,axis,std::min(.52,r*.30));
   out.text({x+13.,cy-2.2,15.,4.4},Encoding::numberLabel(value,15.,8.4),8.4,ink,0,true);
  }
  if(hasZero)out.text({x,plot.bottom()-4.,28.,4.},L"×  크기 0",8.,ink);
 }else if(bubble){
  std::wstring t=maxSize>0.?L"원 면적 ∝ 크기 · 최대 "+Encoding::compact(maxSize)+(hasZero?L" · × 0":L""):L"×  크기 0";
  Encoding::note(out,f,f.h-bottomNote-4.6,t,7.6);
 }
 if(missing||wantLine){
  auto label=missing?L"결측 "+Encoding::val(double(missing))+L"행 제외":std::wstring{};
  if(wantLine){if(!label.empty())label+=L" · ";label+=lineShown?L"최소제곱선":L"추세선: 관측값 부족";}
  Encoding::note(out,f,f.h-4.15,label,7.25);
 }
 return !out.overflow||fail(e,L"표시할 관측점이 너무 많습니다.");
}
inline double luminance(int c){return .2126*((c>>16)&255)+.7152*((c>>8)&255)+.0722*(c&255);}
inline bool heat(const Spec&s,Frame f,Scene& out,Issue&e){
 if(!Encoding::frame(f,52.,39.,e))return false;
 std::vector<std::wstring> rows,cols;std::map<std::pair<int,int>,Number> table;
 double lo=std::numeric_limits<double>::infinity(),hi=-lo;size_t observations=0;
 for(size_t i=0;i<s.rows.size();++i){
  const auto&r=s.rows[i];auto a=trim(cell(r,0)),b=trim(cell(r,1));
  auto v=parseNumber(cell(r,2));
  if(a.empty()&&b.empty()&&v.state==NumberState::Missing)continue;
  if(a.empty()||b.empty())return fail(e,L"행 이름과 열 이름을 모두 입력하세요.",int(i),a.empty()?0:1);
  if(v.state==NumberState::Invalid)return fail(e,L"값은 숫자나 결측으로 입력하세요.",int(i),2);
  int row=add(rows,a),col=add(cols,b);
  if(!table.emplace(std::make_pair(row,col),v).second)return fail(e,L"같은 행·열의 값은 한 번만 입력하세요.",int(i),2);
  if(v){lo=std::min(lo,v.value);hi=std::max(hi,v.value);++observations;}
 }
 if(rows.empty()||cols.empty()||!observations)return fail(e,L"숫자가 있는 행·열을 한 개 이상 입력하세요.");
 const size_t total=rows.size()*cols.size();
 if(total>900)return fail(e,L"히트맵의 행과 열을 곱한 값은 900 이하여야 합니다.");
 const bool bipolar=lo<0.&&hi>0.;const double radius=std::max(std::abs(lo),std::abs(hi));
 Range scale=bipolar?Range{-radius,radius}:expanded(lo,hi);
 double nameWidth=0.;
 for(const auto& name:rows)nameWidth=std::max(nameWidth,Encoding::approx(name,7.75));
 const double left=std::clamp(nameWidth+2.35,10.5,std::min(32.,f.w*.32)),top=6.6;
 const bool keyBox=option(s,L"key_border")==L"1"&&f.h>=54.;
 const double keyGap=keyBox?3.5:1.05;
 const double tail=(bipolar?13.7:9.5)+(f.h>=54.?2.25:0.)+keyGap-1.05;
 const double keyHeight=f.h>=54.?3.55:1.8;
 const double w=(f.w-left-1.)/cols.size(),h=(f.h-top-tail)/rows.size(),legendY=f.h-tail+keyGap;
 const auto printedLabels=option(s,L"labels",L"auto");
 if(printedLabels==L"inside"&&(w<6.1||h<4.0))return fail(e,L"셀 안에 값을 표시하려면 히트맵을 넓히거나 항목 수를 줄여 주세요.");
 const bool showInside=printedLabels!=L"none"&&w>=6.1&&h>=4.0;
 if(w<4.0||h<3.5)return fail(e,L"행과 열을 읽을 수 있도록 히트맵을 넓히거나 항목 수를 줄이세요.");
 auto fill=[&](double value){
  if(bipolar){
   const int end=value<0.?0xbe593e:0x226b82;
   return Encoding::mix(0xf8fafb,end,std::clamp(std::abs(value)/radius,0.,1.));
  }
  const double t=lo==hi?.64:scale.norm(value);
  return Encoding::mix(0xf3f8fa,0x16586d,std::clamp(.11+.89*t,0.,1.));
 };
 for(size_t j=0;j<cols.size();++j)
  out.text({left+j*w,1.4,w,4.5},Encoding::clip(cols[j],w,7.75),7.75,ink,1,true);
 for(size_t i=0;i<rows.size();++i){
  const double y=top+i*h;
  out.text({0.,y+(h-4.)*.5,left-1.3,4.},Encoding::clip(rows[i],left-1.3,7.75),7.75,ink,2,true);
  for(size_t j=0;j<cols.size();++j){
   const double x=left+j*w;auto it=table.find({int(i),int(j)});
   const bool there=it!=table.end()&&bool(it->second);
   const double value=there?it->second.value:0.;
   const int bg=there?fill(value):0xf5f6f7;
   const auto pattern=out.mode==Mode::Mono&&there&&bipolar&&value<0.?
     Pattern::ReverseDiagonal:Pattern::Solid;
   // Reserve the number's own quiet surface. Encoding remains discernible
   // in monochrome via a slim key alongside the cell, never over its digits.
   out.rect({x+.15,y+.13,w-.30,h-.26},bg,there?paper:rule,.40);
   if(pattern!=Pattern::Solid){
    const double markW=showInside?std::clamp(w*.21,1.85,3.7):std::clamp(w*.32,1.8,4.4);
    out.rect({x+.37,y+.37,markW,h-.74},bg,-1,.36,pattern);
   }

   if(showInside){
    const double font=w>15.&&h>7.?9.6:7.45;
    auto label=there?Encoding::numberLabel(value,w-.9,font):std::wstring(L"—");
    if(there&&label.empty()&&printedLabels==L"inside")
     return fail(e,L"셀에 숫자를 표시할 수 있도록 히트맵을 넓혀 주세요.",int(i),int(j));
    out.onFill({x+.45,y+(h-3.85)*.5,w-.9,3.85},label,font,out.color(bg));
   }else if(!there)out.line({x+w*.33,y+h*.5},{x+w*.67,y+h*.5},muted,.6);
  }
 }
 const int segments=7;const double length=std::clamp((f.w-left)*.54,17.,47.);
 const auto low=Encoding::compact(lo==hi?lo:scale.lo),high=Encoding::compact(lo==hi?hi:scale.hi);
 const double lowW=std::clamp(Encoding::approx(low,7.9)+.7,5.5,std::min(left*2.,length));
 const double highW=std::clamp(Encoding::approx(high,7.9)+.7,5.5,std::min((f.w-left-length)*2.,length));
 for(int i=0;i<segments;++i){
  const double x=left+i*length/segments,t=double(i)/(segments-1),v=scale.lo+t*(scale.hi-scale.lo);
  out.rect({x,legendY,length/segments+.04,keyHeight},fill(v));
 }
 if(keyBox)out.rect({left,legendY,length,keyHeight},-1,muted,.52);
 out.text({left-lowW*.5,legendY+keyHeight+.35,lowW,3.6},Encoding::numberLabel(lo==hi?lo:scale.lo,lowW,7.9),7.9,ink,1);
 out.text({left+length-highW*.5,legendY+keyHeight+.35,highW,3.6},Encoding::numberLabel(lo==hi?hi:scale.hi,highW,7.9),7.9,ink,1);
 if(bipolar&&length>=19.5&&std::max(lowW,highW)*.5+2.65<length*.5)
  out.text({left+length*.5-2.3,legendY+keyHeight+.35,4.6,3.6},L"0",7.9,ink,1);
 if(total>observations)out.text({left+length+3.,legendY+(keyHeight-4.)*.5,f.w-left-length-3.,4.},L"— 결측",8.,ink);
 if(bipolar)Encoding::note(out,f,f.h-4.2,out.mode==Mode::Mono?L"0이 중앙 · ↘ 음수":L"색 농도: 0을 기준으로 구분",7.05);
 return !out.overflow||fail(e,L"히트맵에 표시할 요소가 너무 많습니다.");
}
inline bool pairs(const Spec&s,Frame f,Scene& out,Issue&e){
 auto optionCount=parseNumber(option(s,L"variables",L"3"));
 if(!optionCount||optionCount.value!=std::floor(optionCount.value)||optionCount.value<2.||optionCount.value>6.)
  return fail(e,L"변수 수는 2부터 6까지 선택하세요.");
 const int vars=int(optionCount.value);
 if(!Encoding::frame(f,vars*13.+15.,vars*9.0+14.,e))return false;
 std::vector<std::wstring> labels;std::set<std::wstring> seen;
 std::vector<Range> domains(vars);std::vector<std::vector<Number>> input;
 std::vector<double> lo(vars,std::numeric_limits<double>::infinity()),hi(vars,-std::numeric_limits<double>::infinity());
 for(int j=0;j<vars;++j){
  auto title=trim(option(s,L"var"+std::to_wstring(j+1)));
  if(title.empty())title=L"변수 "+std::to_wstring(j+1);
  if(!seen.insert(title).second)return fail(e,L"변수 이름을 서로 다르게 지정하세요.",-1,j);
  labels.push_back(std::move(title));
 }
 for(size_t i=0;i<s.rows.size();++i){
  const auto&r=s.rows[i];std::vector<Number> read;bool active=false;
  for(int j=0;j<vars;++j){
   const auto data=parseNumber(cell(r,j));
   if(data.state==NumberState::Invalid)return fail(e,L"변수 값은 숫자나 결측으로 입력하세요.",int(i),j);
   read.push_back(data);
   if(data){active=true;lo[j]=std::min(lo[j],data.value);hi[j]=std::max(hi[j],data.value);}
  }
  if(active)input.push_back(std::move(read));
 }
 for(int j=0;j<vars;++j){if(!std::isfinite(lo[j]))return fail(e,L"이 변수에 값이 하나도 없습니다.",-1,j);domains[j]=pad(lo[j],hi[j],.045);}
 // One mark per plotted pair. Never decimate observations silently.
 size_t total=0;
 for(int j=0;j<vars;++j)for(int k=0;k<j;++k)for(auto& r:input)if(r[j]&&r[k])++total;
 if(!total)return fail(e,L"같은 행에 두 변수 이상의 값이 들어 있는 관측이 필요합니다.");
 if(total+size_t(vars*vars*9)>maxDraws)return fail(e,L"페어 플롯에 넣을 관측값이 너무 많습니다. 변수 수나 행 수를 줄여 주세요.");
 double rail=0.;for(const auto& name:labels)rail=std::max(rail,Encoding::approx(name,8.15));
 const double left=std::clamp(rail+2.1,9.4,std::min({25.,f.w*.28,f.w-vars*10.9})),top=5.4;
 const double gap=f.w>=105.?1.75:1.2;
 // An ellipsis in the key removes the meanings of the upper cells.
 const std::wstring note=L"대각선은 분포 · 왼쪽 아래는 산점도 · 오른쪽 위는 피어슨 상관계수(r)와 두 값이 모두 있는 행 수(n)";
 const bool compactKey=Encoding::approx(note,7.65)>f.w-.6;
 const double reserve=compactKey?10.95:6.8;
 const double w=(f.w-left-(vars-1)*gap)/vars,h=(f.h-top-reserve-(vars-1)*gap)/vars;
 if(w<9.5||h<6.8)return fail(e,L"변수별 패널과 캡션을 읽을 수 있도록 차트를 넓혀 주세요.");
 for(int j=0;j<vars;++j){
  double px=left+j*(w+gap);
  out.text({px,0.,w,4.6},Encoding::clip(labels[j],w,8.15),8.15,ink,1,true);
 }
 for(int i=0;i<vars;++i){
  double py=top+i*(h+gap);
  out.text({0.,py+(h-4.)*.5,left-1.5,4.},Encoding::clip(labels[i],left-1.5,8.15),8.15,ink,2,true);
  for(int j=0;j<vars;++j){
   const double px=left+j*(w+gap);
   Rect panel{px,py,w,h},plot{px+1.45,py+1.1,w-2.9,h-2.2};
   if(i<j){
    // Center and rescale each pair separately, excluding only its missing rows.
    int n=0;double ax=0.,ay=0.,dx=0.,dy=0.;
    for(const auto& row:input)if(row[i]&&row[j]){
     double x=row[j].value,y=row[i].value;
     if(!n){ax=x;ay=y;}
     dx=std::max(dx,std::abs(x-ax));dy=std::max(dy,std::abs(y-ay));++n;
    }
    double mx=0.,my=0.,xx=0.,yy=0.,xy=0.;int count=0;
    if(dx>0.&&dy>0.)for(const auto& row:input)if(row[i]&&row[j]){
     double x=(row[j].value-ax)/dx,y=(row[i].value-ay)/dy;
     ++count;double a=x-mx,b=y-my;mx+=a/count;my+=b/count;
     xx+=a*(x-mx);yy+=b*(y-my);xy+=a*(y-my);
    }
    bool valid=n>=2&&xx>0.&&yy>0.;
    const double r=valid?std::clamp(xy/std::sqrt(xx*yy),-1.,1.):0.;
    wchar_t digits[32];std::swprintf(digits, sizeof(digits)/sizeof(digits[0]), L"%.2f", std::abs(r)<.005?0.:r);
    const bool wide=w>=20.,tall=h>=9.;
    std::wstring label=valid?(wide?L"r = ":L"")+std::wstring(digits):(n<2?L"부족":L"상수");
    out.rect(panel,valid?Encoding::mix(0xf6f8fa,r<0.?0xbd5838:0x187c79,.18*std::abs(r)):0xf5f5f5,rule,.42);
    const double line=std::min(5.,h*.5);
    out.text({px,py+h*.5-line,w,line},label,wide&&tall?10.:7.2,ink,1,true);
    out.text({px,py+h*.5,w,line},(wide?L"n = ":L"n")+std::to_wstring(n),tall?8.:7.,muted,1);
    continue;
   }
   out.rect(panel,paper,rule,.42);
   if(i==j){
    constexpr int bins=7;std::array<int,bins> counts{};
    for(const auto& row:input)if(row[i]){
     const int index=std::clamp(int(domains[i].norm(row[i].value)*bins),0,bins-1);
     ++counts[index];
    }
    const int high=*std::max_element(counts.begin(),counts.end());
    if(high>0)for(int bin=0;bin<bins;++bin)if(counts[bin]){
     const double sw=plot.w/bins,hh=plot.h*.91*counts[bin]/high;
     out.rect({plot.x+bin*sw+.14,plot.bottom()-hh,sw-.28,hh},
              Encoding::mix(out.tone(size_t(i)),paper,.30),-1,.35);
    }
   }else{
    int n=0;
    for(const auto& row:input)if(row[j]&&row[i]){
     ++n;Encoding::point(out,{Encoding::xpos(plot,domains[j],row[j].value),Encoding::ypos(plot,domains[i],row[i].value)},w>=18.&&h>=14.?1.85:1.1,out.tone(0));
    }
    if(!n)out.text({panel.x,panel.y+(panel.h-4.)*.5,panel.w,4.},L"—",7.3,muted,1);
   }
  }
 }
 if(compactKey){
  const bool tiny=f.w<64.;
  Encoding::note(out,f,f.h-8.35,tiny?L"대각선: 분포 · 아래: 산점도":L"대각선: 분포 · 왼쪽 아래: 산점도",7.65);
  Encoding::note(out,f,f.h-4.2,tiny?L"위: 피어슨 r · 유효 쌍 n":L"오른쪽 위: 피어슨 상관계수(r)와 유효한 쌍의 수(n)",7.65);
 }else Encoding::note(out,f,f.h-4.2,note,7.65);
 return !out.overflow||fail(e,L"페어 플롯에 표시할 요소가 너무 많습니다.");
}
}
inline bool build(const Spec&s,Frame f,Scene&out,Issue&e){
 switch(s.kind){
 case Kind::Scatter:return Plot::points(s,f,out,e,false);
 case Kind::Bubble:return Plot::points(s,f,out,e,true);
 case Kind::Heatmap:return Plot::heat(s,f,out,e);
 case Kind::PairPlot:return Plot::pairs(s,f,out,e);
 default:return fail(e,L"관계 차트의 종류를 확인하세요.");
 }
}
}




