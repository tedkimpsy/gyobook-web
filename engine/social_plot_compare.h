#pragma once
#include "social_compare_common.h"

namespace SocialPlot::Compare {
using namespace CompareTools;
struct LongTable{
 std::vector<std::wstring> keys,series;
 std::vector<std::vector<std::optional<double>>> data;
};
inline bool longitudinal(const Spec&s,LongTable&t,Issue&e){
 std::map<std::wstring,size_t> group,series;
 struct P{size_t row,col;std::optional<double> n;};
 std::vector<P> entries;
 std::map<std::pair<size_t,size_t>,bool> seen;
 if(s.rows.empty())return fail(e,L"차트를 그리려면 데이터 행이 필요합니다.");
 for(size_t i=0;i<s.rows.size();i++){
  if(s.rows[i].size()!=3)return fail(e,L"항목, 계열, 값을 입력해 주세요.",int(i));
  std::wstring k,c;
  if(!titleCell(s,i,0,k,e)||!titleCell(s,i,1,c,e))return false;
  auto a=group.emplace(k,t.keys.size()),b=series.emplace(c,t.series.size());
  if(a.second)t.keys.push_back(std::move(k));
  if(b.second)t.series.push_back(std::move(c));
  const size_t r=a.first->second,col=b.first->second;
  if(!seen.emplace(std::make_pair(r,col),true).second)
   return fail(e,L"이 항목과 계열의 값이 이미 있습니다.",int(i),1);
  auto n=parseNumber(s.rows[i][2]);
  if(n.state==NumberState::Invalid)return fail(e,L"유한한 숫자를 입력해 주세요.",int(i),2);
  if(!n&&s.kind!=Kind::GroupedBar)return fail(e,L"이 차트는 각 항목·계열에 값이 필요합니다. 빈칸을 0으로 처리하지 않습니다.",int(i),2);
  entries.push_back({r,col,n?std::optional<double>(n.value):std::nullopt});
 }
 if(t.series.size()>8)return fail(e,L"서로 구분할 수 있도록 한 차트의 계열은 최대 8개입니다.");
 t.data.assign(t.keys.size(),std::vector<std::optional<double>>(t.series.size()));
 for(const auto& q:entries)t.data[q.row][q.col]=q.n;
 if(s.kind!=Kind::GroupedBar){
  for(size_t i=0;i<t.keys.size();i++)for(size_t j=0;j<t.series.size();j++)
   if(!t.data[i][j])return fail(e,L"‘"+t.keys[i]+L" / "+t.series[j]+L"’ 값이 빠졌습니다.");
 }
 return true;
}
inline bool noteAxis(const Spec&s,Scene&d,Frame f,double y,std::wstring fallback={}){
 const auto caption=s.xLabel.empty()?std::move(fallback):s.xLabel;
 return label(d,{1.,y,f.w-2.,f.h-y},caption,8.15,muted,2);
}
inline double maxLabel(const std::vector<std::wstring>&labels,double pt){
 double w=0;for(const auto& l:labels)w=std::max(w,widthOf(l,pt));return w;
}
inline bool categoryHeader(const Spec&s,Scene&d,double w){
 return label(d,{0.,0.,w,5.1},s.yLabel,8.25,muted,0,true);
}
inline void valueAt(Scene& d,const Rect&p,double x,double y,double r,double n,bool positive,double gap=1.55){
 auto s=format(n);
 double w=std::clamp(widthOf(s,8.45)+1.25,8.,std::max(8.,r-1.));
 double pos=positive?x+gap:x-w-gap;
 if(pos<p.x-r+.9){pos=x+gap;positive=true;}
 d.text({pos,y-2.12,w,4.24},std::move(s),8.45,ink,positive?0:2);
}
inline void placedValue(Scene& d,const Spec&s,const Rect&p,double x,double y,double rail,double v,double span,double h,int bg){
 if(labelMode(s)==L"none")return;
 const auto txt=format(v);
 const double w=widthOf(txt,8.35)+1.5;
 if(labelMode(s)==L"inside"&&span>w+2.30&&h>=4.1){
  const double pos=v>=0.?x-w-1.:x+1.;
  d.onFill({pos,y-1.92,w,3.84},txt,8.35,bg);
 }else valueAt(d,p,x,y,rail,v,v>=0.);
}
// A target is a meaningful reference mark. Keep it clear even if the
// actual number lands at exactly the same x coordinate as the target.
inline void bulletValue(Scene&d,const Spec&s,Frame f,const Rect&p,double zero,
                        double edge,double target,double y,double band,double amount){
 if(labelMode(s)==L"none")return;
 const auto cap=format(amount);
 const double w=widthOf(cap,8.25)+2.1,h=4.20;
 auto safe=[&](double pos){
  return pos>=.15&&pos+w<=f.w-.2&&(target<pos-.63||target>pos+w+.63);
 };
 const double outside=edge+1.5;
 double inner=edge-w-.75;
 if(!safe(inner)&&target<=edge+.65)inner=target-w-1.;
 double pos=outside,yy=y-h*.5;bool knockout=false;
 if(labelMode(s)!=L"outside"&&band>=4.95&&inner>zero+.4&&safe(inner)){pos=inner;knockout=true;}
 else if(!safe(outside)){
  if(safe(std::max(target+1.05,outside)))pos=std::max(target+1.05,outside);
  else if(labelMode(s)!=L"outside"&&band>=4.95&&inner>zero+.4&&safe(inner)){pos=inner;knockout=true;}
  else {pos=std::clamp(edge-w*.5,.15,f.w-w-.2);yy=std::max(0.,y-band*.66-h-.55);}
 }
 if(knockout)d.onFill({pos+.17,yy+.36,w-.34,h-.72},cap,8.0,d.tone(0));
 else d.text({pos+.17,yy,w-.34,h},cap,8.25,ink,0);
}
// K06: shades encode successive intervals ending at the three supplied thresholds.
inline constexpr int bands[]={0xe9eff2,0xc8d9df,0x9bb6c2};
inline double thresholdKey(Scene& d,Rect box){
 const bool sameLine=box.w>=91.;
 double start=sameLine?box.x+34.:box.x;
 double top=box.y+(sameLine?0.:5.8);
 if(box.w<42.){
  label(d,{start,top,box.w,4.5},L"낮음 · 중간 · 높음",7.65,muted);
  return 5.8;
 }
 for(int i=0;i<3;++i){
  double left=start+i*(box.w<55.?14.:18.3);
  d.rect({left,top+1.25,4.5,2.45},bands[i],0x95aeb9,.34,pattern(2-i));
  label(d,{left+5.35,top,8.4,5.},i==0?L"낮음":i==1?L"중간":L"높음",8.,muted);
 }
 return sameLine?0.:5.8;
}
inline void dumbbellValues(Scene& d,const Rect& p,double a,double b,double y,double h,double first,double last){
 const double xx[]={a,b};
 for(int j=0;j<2;++j){
  const auto txt=format(j?last:first);
  double w=widthOf(txt,8.45)+1.55;
  if(w>p.w)return;
  const bool left=j?a>b:a<=b;
  double x=xx[j]-(left?w+2.05:-2.05),top=y-2.1;
  if(h>=12.7){
   x=xx[j]-w*.5;top=y+(j?1.9:-6.1);
  }else if(x<p.x||x+w>p.right())continue;
  d.text({std::clamp(x,p.x,p.right()-w),top,w,4.2},txt,8.45,d.tone(j),1,true);
 }
}
#include "social_compare_vertical.h"
inline bool basic(const Spec&s,Frame f,Scene&d,Issue&e){
 const bool grouped=s.kind==Kind::GroupedBar,stacked=s.kind==Kind::StackedBar;
 const bool pair=s.kind==Kind::Dumbbell,bul=s.kind==Kind::Bullet;
 const bool lollipop=s.kind==Kind::Lollipop;
 Table shortData;
 LongTable lt;
 if(grouped||stacked){
  if(!longitudinal(s,lt,e))return false;
 }else if(!readMatrix(s,shortData,e,bul?5:pair?2:1,bul?5:pair?2:1,bul))return false;
 const auto& keys=(grouped||stacked)?lt.keys:shortData.rowNames;
 const size_t count=keys.size(), n=(grouped||stacked)?lt.series.size():shortData.cols;
 std::vector<std::wstring> lg;
 if(grouped||stacked)lg=lt.series;
 if(pair){auto a=trim(option(s,L"first",L"처음")),b=trim(option(s,L"last",L"나중"));lg={a.empty()?L"처음":std::move(a),b.empty()?L"나중":std::move(b)};}
 bool missing=false;
 double lo=0.,hi=0.,needed=0.;
 if(grouped||stacked){
  for(const auto& z:lt.data){
   double neg=0.,pos=0.;
   for(auto c:z){
    if(!c){missing=true;continue;}
    needed=std::max(needed,widthOf(format(*c),8.45));
    if(!stacked){lo=std::min(lo,*c);hi=std::max(hi,*c);}
    else if(*c<0.)neg+=*c;else pos+=*c;
   }
   if(stacked){lo=std::min(lo,neg);hi=std::max(hi,pos);}
  }
 }else for(size_t i=0;i<count;i++){
  const auto& v=shortData.data[i];
  for(double c:v){lo=std::min(lo,c);hi=std::max(hi,c);}
  if(pair)needed=std::max(needed,widthOf(signedValue(v[1]-v[0]),8.45));
  else needed=std::max(needed,widthOf(format(v[0]),8.45));
  if(bul){
   if(v[2]>v[3]||v[3]>v[4])return fail(e,L"낮은 기준 ≤ 중간 기준 ≤ 높은 기준 순서로 입력해 주세요.",int(i),3);
   if(v[4]<=0.)return fail(e,L"높은 기준은 0보다 커야 합니다.",int(i),5);
  }
 }
 if(grouped&&std::none_of(lt.data.begin(),lt.data.end(),[](auto& r){
    return std::any_of(r.begin(),r.end(),[](auto c){return c.has_value();});
  }))return fail(e,L"그릴 값이 없습니다. 숫자가 있는 행을 한 줄 이상 입력해 주세요.");
 if(verticalMode(s))return vertical(s,f,d,e,shortData,lt,lg,lo,hi,missing);
 const bool canLabels=labelMode(s)!=L"none";
 double nameW=std::clamp(maxLabel(keys,8.85)+2.0,12.0,std::max(12.,std::min(f.w*.25,42.)));
 // Preserve a full label rail when this document explicitly provides one.
 if(const auto rail=parseNumber(option(s,L"name_rail_mm"));rail&&rail.value>0.)
  nameW=std::clamp(std::max(nameW,rail.value),12.,std::max(12.,std::min(f.w*.25,42.)));
 const bool matrixValue=stacked||(grouped&&n>=4&&f.w<90.);
 double rightW=matrixValue?8.:std::clamp(needed+3.8,12.,std::max(14.,f.w*.22));
 if(pair)rightW=std::max(rightW,18.);
 if(lo<0.&&nameW+rightW+30.<f.w)
  nameW=std::min(f.w*.32,nameW+std::min(needed+2.5,12.));
 const double left=nameW+2.2,right=f.w-rightW-1.6;
 if(right-left<26.)return fail(e,L"차트 너비를 늘려 주세요. 항목 이름과 값에 필요한 공간이 없습니다.");
 double top=categoryHeader(s,d,nameW)?5.0:6.4;
 if(!lg.empty()){
  const double end=pair&&canLabels?right:f.w;
  top=legend(lg,{left-.2,0.,end-left+.2,f.h},d,pair?Key::Pair:Key::Block)+2.15;
  top=std::max(top,s.yLabel.empty()?1.:5.2);
  if(pair&&canLabels)label(d,{right+1.1,0.,rightW-1.,5.1},L"차이",8.1,muted,2);
 }else if(bul){
  if(!bulletLegend(d,{left,0.,right-left,5.0},false))return fail(e,L"실제·목표 범례를 표시하려면 너비를 늘려 주세요.");
  top=7.30+thresholdKey(d,{left,0.,right-left,5.});
 }else if(s.yLabel.empty())top=2.1;
 const double foot=s.xLabel.empty()?8.65:14.45;
 const double note=missing?4.8:0.;
 Rect p{left,top,right-left,f.h-top-foot-note};
 const double h=p.h/count;
 const double required=grouped?std::max(5.,n*2.65+1.9):5.2;
 if(h<required)return fail(e,L"모든 항목을 읽을 수 있도록 차트 높이를 늘리거나 항목 수를 줄여 주세요.");
 const auto range=ticks(lo,hi,f.w<100.?3:4);
 axisH(d,range,p,f.w);
 auto x=[&](double c){return range.r.at(c,p.x,p.right());};
 const double zero=x(0.);
 const double space=visualSpace(s,1.35);
 const double hbar=std::max(1.85,std::min(bul?8.5:9.5,h*.56)-space*.46);
 for(size_t i=0;i<count;i++){
  const double y=p.y+(i+.5)*h;
  if(!label(d,{0.,y-h*.5,nameW-1.,h},keys[i],8.85,ink))
   return fail(e,L"항목 이름을 모두 표시하려면 차트 높이 또는 너비를 늘려 주세요.",int(i),0);
  if(grouped){
   const double shelf=std::max(1.05,std::min(h/n,labelMode(s)==L"inside"?8.05:6.5)-space*.78/n);
   for(size_t j=0;j<n;j++){
    const double vY=y+(double(j)+.5-n*.5)*shelf;
    if(!lt.data[i][j])continue;
    const double a=*lt.data[i][j],edge=x(a),w=std::abs(edge-zero);
    if(w>.005)d.rect({std::min(zero,edge),vY-shelf*.33,w,shelf*.66},d.tone(j),d.mode==Mode::Mono?axis:-1,.30,pattern(j));
    else dot(d,{zero,vY},1.04,paper,d.tone(j),.64);
    if(!matrixValue&&shelf>=3.8)placedValue(d,s,p,edge,vY,rightW,a,w,shelf*.66,d.tone(j));
   }
  }else if(stacked){
   std::wstring external;double outX=0.,positive=0.,negative=0.;int outsideCount=0;
   if(canLabels)
    for(size_t j=0;j<n;j++){
     const double a=*lt.data[i][j];
     const double sw=std::abs(x(a)-zero);
     const double middle=x((a<0.?negative:positive)+.5*a);
     if(a<0.)negative+=a;else positive+=a;
     if(labelMode(s)==L"outside"||sw<=widthOf(format(a),7.7)+3.4||hbar<4.){
      if(!external.empty())external+=L"  ·  ";
      external+=lt.series[j]+L" "+format(a);outX=middle;++outsideCount;
     }
    }
   const bool hasOutside=!external.empty()&&h>=9.2&&labelFits(external,p.w,4.3,7.6);
   if(labelMode(s)==L"outside"&&!hasOutside&&canLabels)
    return fail(e,L"바깥 값 표시를 위해 차트의 높이 또는 너비를 늘려 주세요.",int(i),0);
   const double cy=hasOutside?y-1.9:y;
   const double bh=hasOutside?std::min(hbar,std::max(3.6,h-5.4)):hbar;
   double neg=0.,pos=0.;
   for(size_t j=0;j<n;j++){
    const double a=*lt.data[i][j],beg=a<0.?neg:pos,end=beg+a;
    if(a<0.)neg=end;else pos=end;
    const double barW=std::abs(x(a+beg)-x(beg));if(barW<.006)continue;
    const double bx=std::min(x(beg),x(end));
    d.rect({bx,cy-bh*.5,barW,bh},d.tone(j),paper,.52,pattern(j));
    if(canLabels&&labelMode(s)!=L"outside"&&barW>widthOf(format(a),7.7)+3.4&&bh>=4.){
     const double lw=widthOf(format(a),7.7)+1.45;
     d.onFill({bx+(barW-lw)*.5,cy-1.77,lw,3.54},format(a),7.7,d.tone(j));
    }
   }
   if(neg==0.&&pos==0.)dot(d,{zero,cy},1.30,paper,axis,.57);
   if(hasOutside){
    const double ww=std::min(p.w,widthOf(external,7.6)+2.15);
    const double yy=cy+bh*.5+.4;

    const auto center=outsideCount==1?outX:p.x+p.w*.5;
    const auto start=std::clamp(center-ww*.5,p.x,p.right()-ww);
    label(d,{start+.6,yy,ww-1.20,4.2},external,7.6,muted,1);
   }
  }else{
   const auto& v=shortData.data[i];const double edge=x(v[0]);
   if(pair){
    auto b=x(v[1]);
    d.line({std::min(edge,b),y},{std::max(edge,b),y},axis,1.03);
    dot(d,{edge,y},3.12-space*.125,paper,d.tone(0),.88);dot(d,{b,y},2.02-space*.08,d.tone(1),d.tone(1),.55);
    if(canLabels)dumbbellValues(d,p,edge,b,y,h,v[0],v[1]);
    if(canLabels&&!label(d,{right+1.1,y-h*.5,rightW-1.,h},signedValue(v[1]-v[0]),8.5,ink,2,true))
     return fail(e,L"차이를 표시하려면 차트 너비를 늘려 주세요.",int(i),0);
   }else if(bul){
    const auto& colors=bands;
    double prev=0.;
    for(int j=0;j<3;j++){const auto a=x(prev),b=x(v[2+j]);if(b-a>.006)d.rect({a,y-hbar*.5,b-a,hbar},colors[j],-1,.44,pattern(2-j));prev=v[2+j];}
    if(edge-zero>.005)d.rect({zero,y-hbar*.35,edge-zero,hbar*.70},d.tone(0),axis,.54);
    else dot(d,{zero,y},1.08,paper,d.tone(0),.62);
    const double target=x(v[1]);
    d.line({target,y-hbar*.65},{target,y+hbar*.65},ink,1.23);
    bulletValue(d,s,f,p,zero,edge,target,y,hbar,v[0]);
    if(canLabels&&h>=hbar*1.3+12.){
     // Each shaded interval ends at the supplied value. A single row of
     // numbers still fits when two boundaries coincide.
     double x0[3],ww[3];bool separate=true;
     for(int j=0;j<3;++j){
      ww[j]=widthOf(format(v[j+2]),7.85)+1.4;
      if(ww[j]>p.w){separate=false;break;}
      x0[j]=std::clamp(x(v[j+2])-ww[j]*.5,p.x,p.right()-ww[j]);
      if(j&&x0[j]<x0[j-1]+ww[j-1]+.7)separate=false;
     }
     double top=y-hbar*.65-5.;
     if(separate){
      for(int j=0;j<3;++j){
       double edgeX=x(v[j+2]);
       d.line({edgeX,y-hbar*.5},{edgeX,top+4.2},muted,.46);
       d.text({x0[j],top,ww[j],4.},format(v[j+2]),7.85,muted,1);
      }
     }else{
      auto note=L"구간 기준  "+format(v[2])+L"  ·  "+format(v[3])+L"  ·  "+format(v[4]);
      label(d,{p.x,top,p.w,4.},note,7.75,muted,2);
     }
    }
    if(canLabels&&h>=hbar*1.3+10.){
     const auto text=L"목표 "+format(v[1]);const double tw=widthOf(text,7.85)+1.5;
     if(tw<p.w)d.text({std::clamp(target-tw*.5,p.x,p.right()-tw),y+hbar*.65+.37,tw,3.95},text,7.85,ink,1,true);
    }
   }else if(lollipop){
    d.line({zero,y},{edge,y},d.tone(0),1.06);
    const double marker=3.18-space*.10;
    dot(d,{edge,y},marker,d.tone(0),paper,.50);
    if(canLabels)valueAt(d,p,edge,y,rightW,v[0],v[0]>=0.,marker*.50+.85);
   }else{
    if(std::abs(edge-zero)>.005)d.rect({std::min(zero,edge),y-hbar*.5,std::abs(edge-zero),hbar},d.tone(v[0]<0.?1:0),-1,.42,pattern(v[0]<0.?1:0));
    else dot(d,{zero,y},1.18,paper,axis,.57);
    placedValue(d,s,p,edge,y,rightW,v[0],std::abs(edge-zero),hbar,d.tone(v[0]<0.?1:0));
   }
  }
 }
 if(missing)
  label(d,{0.,f.h-note,f.w-1.,note},L"공란: 해당 계열의 값 없음",7.7,muted);
 if(!s.xLabel.empty()&&!label(d,{left,p.bottom()+6.85,f.w-left-1.,foot-6.85},s.xLabel,8.2,muted,2))
  return fail(e,L"축 제목을 표시하려면 차트 너비를 늘려 주세요.");
 return !d.overflow||fail(e,L"도형이 너무 많습니다. 한 차트의 항목 수를 줄여 주세요.");
}
inline bool radial(const Spec&s,Frame f,Scene&d,Issue&e){
 LongTable t;if(!longitudinal(s,t,e))return false;
 const size_t ka=t.keys.size(),ks=t.series.size();
 if(ka<3||ka>12)return fail(e,L"레이더 차트에는 3~12개의 축이 필요합니다.");
 if(ks>4)return fail(e,L"겹침을 줄이기 위해 레이더 차트에는 최대 4개 계열을 넣을 수 있습니다.");
 double min=0.,max=0.;
 for(const auto& row:t.data)for(auto v:row){min=std::min(min,*v);max=std::max(max,*v);}
 auto noMin=trim(option(s,L"range_min")),noMax=trim(option(s,L"range_max"));
 if(!noMin.empty()){auto a=parseNumber(noMin);if(!a)return fail(e,L"공통 범위 최솟값에 숫자를 입력해 주세요.");min=a.value;}
 if(!noMax.empty()){auto a=parseNumber(noMax);if(!a)return fail(e,L"공통 범위 최댓값에 숫자를 입력해 주세요.");max=a.value;}
 else if(max==min)max=min+1.;
 else max=ticks(min,max).r.hi;
 Range range{min,max};if(!range.valid())return fail(e,L"공통 범위의 최솟값은 최댓값보다 작아야 합니다.");
 for(size_t r=0;r<s.rows.size();r++){
   const auto n=parseNumber(s.rows[r][2]).value;
   if(n<min||n>max)return fail(e,L"모든 값을 공통 범위 안에 두어 주세요.",int(r),2);
 }
 const bool side=f.w>=118.&&maxLabel(t.series,8.3)<f.w*.23-12.;
 const double dataW=std::min(f.w*.41,79.);
 const double keyW=std::clamp(maxLabel(t.keys,8.25)+2.8,12.,std::max(12.,dataW*.41));
 const double colW=(dataW-keyW)/ks;
 const double pitch=std::min(9.15,(f.h-18.)/(ka+1));
 bool table=side&&pitch>=5.6&&maxLabel(t.keys,8.25)+1.1<=keyW&&
            maxLabel(t.series,8.25)+6.1<=colW&&labelMode(s)!=L"none";
 for(auto& row:t.data)for(auto v:row)if(widthOf(format(*v),8.45)+1.8>colW)table=false;
 const double plotW=table?f.w-dataW-6.:side?f.w*.73:f.w;
 const double lg=side?0.:legend(t.series,{0.,0.,f.w,f.h},d,Key::Marker);
 const double y0=side?4.0:lg+4.8,y1=f.h-8.9,xrail=std::clamp(maxLabel(t.keys,8.05)+5.,12.,std::max(12.,std::min(24.,plotW*.2)));
 const double radius=std::min((plotW-2*xrail)*.5,(y1-y0-7.4)*.5);
 if(radius<11.)return fail(e,L"축 이름을 표시할 수 있도록 차트 너비와 높이를 늘려 주세요.");
 const Pt P{plotW*.50,(y0+y1)*.5};
 if(table){
  const double x=f.w-dataW,y=P.y-(ka+1)*pitch*.5;
  d.text({x,y,keyW,pitch},L"항목",8.1,muted,0,true);
  for(size_t k=0;k<ks;++k){
   double xx=x+keyW+k*colW;
   double w=widthOf(t.series[k],8.25)+1.2;
   mark(d,{xx+(colW-w)*.5-1.7,y+pitch*.5},2.55,int(k),d.tone(k),k%2==0);
   d.text({xx+2.15,y,colW-2.15,pitch},t.series[k],8.25,d.tone(k),1,true);
  }
  d.line({x,y+pitch},{f.w,y+pitch},axis,.66);
  for(size_t j=0;j<ka;++j){
   const double yy=y+(j+1)*pitch;
   d.text({x,yy,keyW,pitch},t.keys[j],8.25,ink);
   for(size_t k=0;k<ks;++k)
    d.text({x+keyW+k*colW,yy,colW,pitch},format(*t.data[j][k]),8.45,d.tone(k),1,true);
   d.line({x,yy+pitch},{f.w,yy+pitch},rule,.48);
  }
 }else if(side){
  const double legendW=f.w-plotW-2.2,legendY=P.y-t.series.size()*3.08;
  legend(t.series,{plotW+2.2,legendY,legendW,f.h-legendY},d,Key::Marker);
 }
 auto angle=[&](size_t j){return -pi*.5+j*2*pi/ka;};
 for(int ring=1;ring<=4;ring++){
  std::vector<Pt> pts;for(size_t j=0;j<ka;j++)pts.push_back(polar(P,radius*ring/4.,angle(j)));
  d.polygon(pts,-1,ring==4?axis:rule,ring==4?.63:.42);
 }
 for(size_t j=0;j<ka;j++){
  const auto edge=polar(P,radius,angle(j));d.line(P,edge,rule,.44);
  const double c=std::cos(angle(j)),g=std::sin(angle(j));
  const double width=std::abs(c)<.3?plotW*.56:std::max(xrail-2.35,std::min(plotW*.35,plotW*.5-std::abs(edge.x-P.x)-2.35));
  const double adj=std::abs(c)<.3?edge.x-width*.5:(c>0.?edge.x+2.35:edge.x-2.35-width);
  const double left=std::clamp(adj,0.,plotW-width);
  const double y=edge.y+(g<-.88?-7.15:g>.88?1.2:-3.5);
  if(!label(d,{left,y,width,7.15},t.keys[j],8.05,ink,std::abs(c)<.3?1:(c>0?0:2)))
   return fail(e,L"모든 축 이름을 표시하려면 차트 너비를 늘려 주세요.",int(j),0);
 }
 // Draw the lines first so a later series never erases another series' mark.
 std::vector<std::vector<Pt>> vertices(ks);
 for(size_t k=0;k<ks;k++){
  auto& pts=vertices[k];
  for(size_t j=0;j<ka;j++)pts.push_back(polar(P,radius*range.norm(*t.data[j][k]),angle(j)));
  d.polygon(pts,-1,d.tone(k),1.05+.16*(k%3));
 }
 for(size_t k=0;k<ks;k++)for(size_t j=0;j<ka;j++){
  const auto p=vertices[k][j];double gap=3.;
  for(size_t other=0;other<ks;other++)if(other!=k){
   const auto b=vertices[other][j];
   gap=std::min(gap,std::max(std::abs(p.x-b.x),std::abs(p.y-b.y)));
  }
  // A near tie at the left or right spoke gets two leaders in the free
  // margin, with the axis name left on the spoke and both marks unmoved.
  if(table&&ks==2&&ka==4&&(j==1||j==3)&&gap>=.58&&gap<2.15){
   const double side=j==1?1.:-1.,dy=k==0?-6.6:6.6;
   const auto caption=t.series[k]+L"  "+format(*t.data[j][k]);
   const double width=widthOf(caption,8.1)+1.4;
   const Pt end{P.x+side*(radius-2.2),p.y+dy};
   const double x=side<0?end.x-width-.8:end.x+.8;
   if(x>.1&&x+width<plotW-.1&&std::abs(p.x-P.x)>radius*.4&&side*(end.x-p.x)>=2.){
    d.line({p.x+side*.28,p.y+dy*.108},end,d.tone(k),.68);
    d.text({x,end.y-2.15,width,4.3},caption,8.1,d.tone(k),side<0?2:0,true);
   }
  }
  // Preserve exact coordinates. For coincident values, nest the second symbol.
  const double size=ks==2&&gap<.58?(k==0?3.3:.94):std::clamp(gap-.43,.92,2.35);
  mark(d,p,size,int(k),d.tone(k),k%2==0);
 }
 // Keep labels outside the polygon: a white patch over a ring erases data.
 std::wstring levels=L"중심에서 바깥으로";
 for(int ring=0;ring<=4;++ring)levels+=(ring?L"  ·  ":L"  ")+format(min+(max-min)*ring/4.,4);
 const auto rangeLabel=(s.xLabel.empty()?L"공통 범위":s.xLabel)+L"  "+format(min)+L"–"+format(max);
 const double rangeW=widthOf(rangeLabel,8.)+2.4;
 if(widthOf(levels,8.)+rangeW+4.>=f.w)levels.replace(0,std::wstring_view(L"중심에서 바깥으로").size(),L"눈금");
 if(widthOf(levels,8.)+rangeW+4.<f.w){
  d.text({0.,f.h-5.,f.w-rangeW-2.,5.},levels,8.,muted);
  d.text({f.w-rangeW,f.h-5.,rangeW,5.},rangeLabel,8.,muted,2);
 }else if(!label(d,{0.,f.h-5.,f.w,5.},rangeLabel,8.0,muted,2))
   return fail(e,L"공통 범위 표시를 위해 차트 너비를 늘려 주세요.");
 return !d.overflow||fail(e,L"도형이 너무 많습니다.");
}
inline bool build(const Spec&s,Frame f,Scene&d,Issue&e){
 if(s.kind==Kind::Radar)return radial(s,f,d,e);
 if(int(s.kind)<1||int(s.kind)>6)return fail(e,L"알 수 없는 비교 차트입니다.");
 return basic(s,f,d,e);
}
}

