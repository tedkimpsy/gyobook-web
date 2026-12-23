#pragma once
// Included within Composition after response roles and palette.
inline std::wstring levelName(const Spec&s,int j,int mid){
 auto text=trim(option(s,L"label_"+std::to_wstring(j)));
 if(text.empty())text=L"응답 "+std::to_wstring(j);
 if(j==mid)text+=L" (중립)";
 return text;
}
inline double likertLegend(const Spec&s,Scene&d,Frame f,double left,int n,int mid,int low){
 if(f.w<120.)left=.5;
 double lx=left,ly=.6;
 for(int j=1;j<=n;j++){
  const auto text=levelName(s,j,mid);
  const auto w=widthOf(text,8.1)+8.25;
  // Keep the last key off a row of its own if the last two fit together.
  const auto next=j==n-1?widthOf(levelName(s,n,mid),8.1)+8.25:0.;
  const bool pair=next>0.&&lx+w+next>f.w&&left+w+next<=f.w;
  if((lx+w>f.w||pair)&&lx>left+.01){lx=left;ly+=5.2;}
  if(lx+w>f.w+.001)return -1.;
  d.rect({lx,ly+.76,3.45,2.44},responseColor(j,mid,low,n,d.mode),axis,.41,responsePattern(j,mid,low));
  d.text({lx+4.9,ly,w-4.9,4.15},text,8.1,ink);
  lx+=w;
 }
 return ly+6.38;
}
inline int likertSpan(const std::vector<ItemResponse>&items,int mid,int low){
 double maxSide=0.;
 for(auto& item:items){
  const double sum=std::accumulate(item.rows.begin(),item.rows.end(),0.,[](auto x,auto y){return x+y.count;});
  double neg=0.,pos=0.;
  for(auto q:item.rows){
   const double v=100.*q.count/sum;
   if(q.level==mid){neg+=v*.5;pos+=v*.5;}
   else if(q.level<=low)neg+=v;else pos+=v;
  }
  maxSide=std::max({maxSide,neg,pos});
 }
 return std::clamp(25*int(std::ceil(maxSide/25.-1e-10)),50,100);
}
inline std::wstring axisCaption(int mid,int n,bool vertical,double w){
 std::wstring direction=vertical?L"아래 1  ·  위 ":L"왼쪽 1  ·  오른쪽 ";
 direction+=std::to_wstring(n);
 if(w>=98.)direction=L"응답 비율(%)    "+direction;
 if(mid)direction+=w>=98.?L"    /    중립 응답은 양쪽에 절반씩 배분":L"   /   중립은 절반씩";
 return direction;
}
inline bool likertVertical(const Spec&s,Frame f,Scene&d,Issue&e,const std::vector<ItemResponse>&items,int n,int mid,int low){
 const double margin=std::max(12.3,widthOf(L"100%",8.0)+2.7);
 const double legendTop=likertLegend(s,d,f,margin,n,mid,low);
 if(legendTop<0.)return fail(e,L"응답 범례를 표시하려면 차트 너비를 늘려 주세요.");
 const double xstep=(f.w-margin-1.4)/items.size();
 double labelH=4.9;
 for(const auto& x:items)labelH=std::max(labelH,lines(x.name,xstep-1.3,8.55).size()*(8.55*.38+1.05));
 const double top=legendTop+2.65,foot=labelH+8.15;
 const Rect p{margin,top,f.w-margin-1.4,f.h-top-foot};
 if(xstep<7.4||p.h<18.)return fail(e,L"모든 항목을 세로로 보려면 차트 너비 또는 높이를 늘려 주세요.");
 const int span=likertSpan(items,mid,low);
 const Range r{-double(span),double(span)};
 auto yy=[&](double a){return r.at(a,p.bottom(),p.y);};
 for(int i=-span;i<=span;i+=25){
  const auto y=yy(i);d.line({p.x,y},{p.right(),y},i==0?axis:rule,i==0?.65:.4);
  d.line({p.x-.48,y},{p.x,y},axis,.38);
  if(p.h*25/(span*2)>=4.1||i%50==0||std::abs(i)==span&&p.h*25/(span*2)>=3.5)
   d.text({0.,y-1.92,p.x-1.43,3.84},!i&&mid?L"중심":percent(std::abs(i)),8.0,muted,2);
 }
 for(size_t j=0;j<items.size();j++){
  const auto& item=items[j];
  const bool notes=labelMode(s)!=L"none"&&xstep>=17.5&&p.h>=n*4.15;
  const double w=std::clamp(std::min(20.5,xstep*.69)-visualSpace(s,1.7)*.56,2.3,notes?xstep-13.25:xstep);
  const double x=p.x+(j+.5)*xstep-(notes?std::max(0.,12.35-(xstep-w)*.5):0.);
  struct Callout{double y;std::wstring text;};
  std::vector<Callout> outer;
  const double total=std::accumulate(item.rows.begin(),item.rows.end(),0.,[](auto a,auto b){return a+b.count;});
  double begin=mid?-50.*item.rows[mid-1].count/total:0.;
  for(int k=1;k<=low;k++)begin-=100.*item.rows[k-1].count/total;
  for(auto q:item.rows){
   const double share=100.*q.count/total;
   const double y=yy(begin+share),h=yy(begin)-y;begin+=share;
   if(h<=1e-7)continue;
   d.rect({x-w*.5,y,w,h},responseColor(q.level,mid,low,n,d.mode),paper,.44,responsePattern(q.level,mid,low));
   if(labelMode(s)!=L"none"){
    const auto text=responsePercent(share);const double font=f.w>110.?8.65:7.85;
    const auto labelWidth=widthOf(text,font)+1.9;
    if(h>=4.25&&labelWidth<=w){
     d.onFill({x-labelWidth*.5,y+(h-4.)*.5,labelWidth,4.},text,font,responseColor(q.level,mid,low,n,d.mode));
    }else if(notes)outer.push_back({y+h*.5,text});
   }
  }
  if(!outer.empty()){
   std::vector<double> ys;
   double stop=p.bottom()-2.;
   for(const auto& q:outer){ys.push_back(std::min(stop,q.y));stop=ys.back()-4.1;}
   double start=p.y+2.;
   for(size_t i=ys.size();i-->0;){
    ys[i]=std::max(start,ys[i]);start=ys[i]+4.1;
    const auto right=x+w*.5;
    d.line({right,outer[i].y},{right+1.10,ys[i]},rule,.47);
    d.rect({right+1.15,ys[i]-1.9,11.,3.8},paper);
    d.text({right+2.05,ys[i]-1.9,10.1,3.8},outer[i].text,7.9,ink,0,true);
   }
  }
  if(!label(d,{x-xstep*.5+.35,p.bottom()+2.08,xstep-.7,labelH},item.name,8.55,ink,1))
   return fail(e,L"항목 이름을 세로로 표시하려면 차트 너비 또는 높이를 늘려 주세요.",int(j),0);
 }
 if(!label(d,{0.,f.h-4.9,f.w,4.9},s.xLabel.empty()?axisCaption(mid,n,true,f.w):s.xLabel,8.0,muted,2))
  return fail(e,L"응답 비율 단위를 표시할 너비가 필요합니다.");
 return !d.overflow||fail(e,L"리커트 차트의 도형 수가 너무 많습니다.");
}
