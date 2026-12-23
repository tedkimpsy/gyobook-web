#pragma once
// Included within Compare after LongTable. Text stays upright; the axes and
// actual data projections swap dimensions, not the rendered scene.
struct ColumnsPlot{
 Rect area;Ticks ticks_;double zero=0.;
 double y(double v)const{return ticks_.r.at(v,area.bottom(),area.y);}
};
inline ColumnsPlot verticalAxis(Scene&d,Rect p,Ticks tick,bool percentage=false){
 ColumnsPlot coord{p,tick,0.};coord.zero=coord.y(0.);
 d.line({p.x,p.y},{p.x,p.bottom()},axis,.5);
 for(int j=0;j<14;j++){
  auto v=tick.r.lo+j*tick.step;if(v>tick.r.hi+1e-8*tick.step)break;
  if(std::abs(v)<tick.step*1e-9)v=0.;
  const double y=coord.y(v);
  d.line({p.x,y},{p.right(),y},v==0.?axis:rule,v==0.?.62:.38);
  d.text({0.,y-2.,p.x-1.35,4.},percentage?percent(v):format(v),7.85,muted,2);
 }
 return coord;
}
inline void vValue(Scene&d,const ColumnsPlot& a,double x,double y,double w,double value,bool inside,bool positive,double gap=.82,int bg=-1,double fillWidth=0.){
 constexpr double h=3.9;
 double cap=positive?y-h-gap:y+gap;
 auto s=format(value);
 const double tw=widthOf(s,7.9)+.85;
 const bool fits=bg>=0&&tw+.12<=fillWidth&&std::abs(y-a.zero)>=4.65;
 inside=fits&&(inside||cap+h>a.area.bottom()+.92);
 if(!inside&&cap+h>a.area.bottom()+.92)cap=a.area.bottom()-h-.15;
 if(inside)cap=positive?y+.35:y-h-.35;
 cap=std::max(0.,cap);
 if(widthOf(s,7.9)+.25>w)return;
 if(inside)d.onFill({x-tw*.5,cap,tw,h},std::move(s),7.9,bg);
 else d.text({x-w*.5,cap,w,h},std::move(s),7.9,ink,1);
}
inline void bulletValueVertical(Scene&d,const Spec&s,Frame f,const ColumnsPlot& p,double x,double end,
                                double target,double zero,double barWidth,double slot,double val){
 if(labelMode(s)==L"none")return;
 const auto text=format(val);const double h=4.12,w=widthOf(text,8.0)+2.04;
 if(w>slot-.55)return;
 auto safe=[&](double y){return y>=.1&&y+h<=p.area.bottom()+.65&&
   (target<y-.61||target>y+h+.61);};
 const double outside=end-h-1.22;
 double inner=end+.60;
 if(!safe(inner)&&target>=end-.65)inner=target+.95;
 const bool wantInside=labelMode(s)!=L"outside";
 double y=outside,center=x;bool frame=false;
 if(wantInside&&w<=barWidth*.70&&inner+h<=zero&&safe(inner)){y=inner;frame=true;}
 else if(!safe(outside)){
  if(labelMode(s)!=L"outside"&&w<=barWidth*.70&&inner+h<=zero&&safe(inner)){y=inner;frame=true;}
  else if(safe(std::min(outside,target-h-.96)))y=std::min(outside,target-h-.96);
  else if(slot*.5>=barWidth*.71+w+.85){
   center=x+barWidth*.71+.75+w*.5;y=std::max(.08,end-h*.5);
  }else{
   y=std::max(.08,end-h*1.85);
   frame=false;
  }
 }
 const auto xpos=std::clamp(center-w*.5,.15,f.w-w-.15);
 if(frame)d.onFill({xpos+.18,y,w-.36,h},text,8.,d.tone(0));
 else d.text({xpos+.18,y,w-.36,h},text,8.0,ink,1);
}
inline bool vertical(const Spec&s,Frame f,Scene&d,Issue&e,const Table&shortData,const LongTable&lt,
                     const std::vector<std::wstring>& lg,double lo,double hi,bool missing){
 const bool grouped=s.kind==Kind::GroupedBar,stacked=s.kind==Kind::StackedBar,
      pair=s.kind==Kind::Dumbbell,bul=s.kind==Kind::Bullet,lollipop=s.kind==Kind::Lollipop;
 const auto& keys=(grouped||stacked)?lt.keys:shortData.rowNames;
 const size_t count=keys.size(), series=(grouped||stacked)?lt.series.size():shortData.cols;
 const auto tick=ticks(lo,hi);
 const auto canLabels=labelMode(s)!=L"none";
 const double space=visualSpace(s,1.35);
 const auto inside=labelMode(s)==L"inside";
 const double margin=std::max(9.,std::min(f.w*.22,std::max(widthOf(format(tick.r.lo),7.85),widthOf(format(tick.r.hi),7.85))+3.6));
 double top=1.5;
 if(!lg.empty())top=legend(lg,{margin,0.,f.w-margin-1.,f.h},d,pair?Key::Pair:Key::Block);
 if(bul){
  if(!bulletLegend(d,{margin,0.,f.w-margin-1.,4.75},true))
   return fail(e,L"실제·목표 범례를 표시하려면 너비를 늘려 주세요.");
  top=5.4+thresholdKey(d,{margin,0.,f.w-margin-1.,4.75});
 }
 if(!s.xLabel.empty()){
  if(!label(d,{margin,top,f.w-margin-1.,4.8},s.xLabel,8.0,muted,2))
   return fail(e,L"값 축 제목을 표시하려면 차트 너비를 늘려 주세요.");
  top+=4.82;
 }
 top+=4.8;
 const double zoneW=(f.w-margin-1.35)/count;
 double namesHeight=4.5;
 for(const auto& c:keys)namesHeight=std::max(namesHeight,lines(c,zoneW-1.2,8.45).size()*(8.45*.38+1.05));
 double note=(s.yLabel.empty()?0.:4.0)+(missing?4.45:0.)+(pair&&canLabels?4.3:0.);
 Rect p{margin,top,f.w-margin-1.35,f.h-top-namesHeight-note-5.3};
 if(p.h<18.0||zoneW<(grouped?series*3.0+1.:7.3)||namesHeight>f.h*.31)
  return fail(e,L"모든 범주를 세로형으로 표시하려면 차트 너비 또는 높이를 늘려 주세요.");
 std::vector<std::wstring> outside(count);
 double outsideH=0.;
 if(stacked&&canLabels){
  const bool explicitOutside=labelMode(s)==L"outside";
  for(size_t i=0;i<count;i++){
   const double minW=std::max(2.5,std::min(12.,std::max(3.,zoneW-1.0)*.66)-space*.55);
   for(size_t j=0;j<series;j++){
    const double value=*lt.data[i][j],dataH=std::abs(value)*p.h/(tick.r.hi-tick.r.lo);
    if(explicitOutside||dataH<5.35||widthOf(format(value),7.9)+2.1>=minW){
     if(!outside[i].empty())outside[i]+=L" · ";
     outside[i]+=lg[j]+L" "+format(value);
    }
   }
   if(!outside[i].empty()){
    const auto oh=lines(outside[i],zoneW-1.15,7.45).size()*(7.45*.38+1.05);
    if(oh>8.25){
     if(explicitOutside)return fail(e,L"바깥 값 표시를 위해 각 항목의 너비를 늘려 주세요.",int(i),0);
     outside[i].clear();
    }else outsideH=std::max(outsideH,oh);
   }
  }
  p.h-=outsideH;
  if(p.h<18.)return fail(e,L"바깥 값과 도형을 표시하려면 차트 높이를 늘려 주세요.");
 }
 const auto coords=verticalAxis(d,p,tick);
 const double zero=coords.zero;
 for(size_t i=0;i<count;i++){
  const double x=p.x+(i+.5)*zoneW;
  if(!label(d,{x-zoneW*.5+.35,p.bottom()+2.45,zoneW-.7,namesHeight},keys[i],8.45,ink,1))
   return fail(e,L"항목 이름을 세로형으로 표시하려면 차트 너비 또는 높이를 늘려 주세요.",int(i),0);
  const double room=std::max(3.,zoneW-1.0),w=std::max(2.5,std::min(12.,room*.66)-space*.55);
  if(grouped){
   const double slot=std::max(1.55,std::min(7.5,room/series)-space*.77/series);
   for(size_t j=0;j<series;j++){
    if(!lt.data[i][j])continue;
    const double v=*lt.data[i][j],y=coords.y(v),cx=x+(double(j)+.5-series*.5)*slot;
    const double h=std::abs(y-zero);
    if(h>.006)d.rect({cx-slot*.34,std::min(zero,y),slot*.68,h},d.tone(j),d.mode==Mode::Mono?axis:-1,.38,pattern(j));
    else dot(d,{cx,zero},1.04,paper,d.tone(j),.61);
    const auto vw=widthOf(format(v),7.9);
    if(canLabels&&vw<=slot-.3)
     vValue(d,coords,cx,y,slot,v,inside,v>=0.,.82,d.tone(j),slot*.68);
   }
  }else if(stacked){
   double neg=0.,pos=0.;
   for(size_t j=0;j<series;j++){
    const double v=*lt.data[i][j],a=v<0.?neg:pos,b=a+v;
    if(v<0.)neg=b;else pos=b;
    const double l=coords.y(a),r=coords.y(b),h=std::abs(l-r);
    if(h<=.005)continue;
    d.rect({x-w*.5,std::min(l,r),w,h},d.tone(j),paper,.52,pattern(j));
    if(canLabels&&labelMode(s)!=L"outside"&&h>=4.7&&widthOf(format(v),7.9)+2.1<w){
     const double mid=(l+r)*.5;
     const double tw=widthOf(format(v),7.9)+1.05;
     d.onFill({x-tw*.5,mid-1.95,tw,3.9},format(v),7.9,d.tone(j));
    }
   }
   if(neg==0.&&pos==0.)dot(d,{x,zero},1.3,paper,axis,.52);
   if(!outside[i].empty())
    label(d,{x-zoneW*.5+.4,p.bottom()+namesHeight+2.0,zoneW-.8,outsideH},outside[i],7.45,muted,1);
  }else{
   const auto& v=shortData.data[i];const double end=coords.y(v[0]);
   if(pair){
    const double b=coords.y(v[1]);
    d.line({x,std::min(end,b)},{x,std::max(end,b)},axis,1.03);
    dot(d,{x,end},3.15-space*.125,paper,d.tone(0),.86);dot(d,{x,b},2.04-space*.08,d.tone(1),d.tone(1),.58);
    if(canLabels){
     for(int j=0;j<2;++j){
      auto txt=format(v[j]);double tw=widthOf(txt,8.25)+1.05;
      const double center=j?b:end;
      if(tw+2.5<zoneW*.5)d.text({j?x+2.05:x-tw-2.05,std::clamp(center-2.05,p.y,p.bottom()-4.1),tw,4.1},txt,8.25,d.tone(j),1,true);
      else if(tw<zoneW-.65){
       bool higher=j?b<end:end<=b;
       double ty=higher?center-6.15:center+1.9;
       if(ty>=p.y-4.45&&ty+4.1<=p.bottom()+.25)d.text({x-tw*.5,ty,tw,4.1},txt,8.25,d.tone(j),1,true);
      }
     }
     const auto diff=L"차이 "+signedValue(v[1]-v[0]);
     label(d,{x-zoneW*.5+.4,p.bottom()+namesHeight+2.80,zoneW-.8,4.3},diff,8.05,muted,1);
    }
   }else if(bul){
    const auto& colors=bands;
    double prev=coords.y(0.);
    for(int j=0;j<3;j++){
     const double y=coords.y(v[2+j]);
     if(prev-y>.004)d.rect({x-w*.5,y,w,prev-y},colors[j],-1,.5,pattern(2-j));
     prev=y;
    }
    if(zero-end>.004)d.rect({x-w*.35,end,w*.70,zero-end},d.tone(0),axis,.53);
    else dot(d,{x,zero},1.13,paper,d.tone(0),.60);
    const double target=coords.y(v[1]);
    d.line({x-w*.69,target},{x+w*.69,target},ink,1.22);
    bulletValueVertical(d,s,f,coords,x,end,target,zero,w,zoneW,v[0]);
    if(canLabels){
     double lastTop=p.bottom()+1.;
     for(int j=0;j<3;++j){
      auto txt=format(v[j+2]);double ww=widthOf(txt,7.85)+1.5,yy=coords.y(v[j+2])-2.05;
      if(w*.52+ww+1.8<zoneW*.5&&yy+4.2<lastTop){
       d.text({x+w*.5+1.1,yy,ww,4.1},txt,7.85,muted);
       lastTop=yy;
      }
     }
     auto text=L"목표 "+format(v[1]);const double tw=widthOf(text,7.8)+1.1;
     if(w*.71+tw+1.2<zoneW*.5)
      d.text({x-w*.71-tw-.55,std::clamp(target-1.95,p.y,p.bottom()-3.9),tw,3.9},text,7.8,ink,2,true);
    }
   }else if(lollipop){
    d.line({x,zero},{x,end},d.tone(0),1.01);
    const double marker=2.79-space*.10;
    dot(d,{x,end},marker,d.tone(0),paper,.50);
    if(canLabels)vValue(d,coords,x,end,zoneW-1.,v[0],false,v[0]>=0.,marker*.5+.72);
   }else{
    if(std::abs(end-zero)>.005)d.rect({x-w*.5,std::min(zero,end),w,std::abs(end-zero)},d.tone(v[0]<0.?1:0),-1,.42,pattern(v[0]<0.?1:0));
    else dot(d,{x,zero},1.18,paper,axis,.57);
    if(canLabels)vValue(d,coords,x,end,zoneW-1.,v[0],inside&&std::abs(end-zero)>4.8,v[0]>=0.,.82,d.tone(v[0]<0.?1:0),w);
   }
  }
 }
 double y=p.bottom()+namesHeight+outsideH+2.85+(pair&&canLabels?4.35:0.);
 if(missing){
  label(d,{0.,y,f.w,4.4},L"공란: 해당 계열의 값 없음",7.75,muted);
  y+=4.4;
 }
 if(!s.yLabel.empty()&&!label(d,{0.,y,f.w,f.h-y},s.yLabel,8.15,muted,2))
  return fail(e,L"항목 축 제목을 표시하려면 차트 너비를 늘려 주세요.");
 return !d.overflow||fail(e,L"도형이 너무 많습니다. 한 차트의 항목 수를 줄여 주세요.");
}

