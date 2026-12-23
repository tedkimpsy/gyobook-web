#pragma once
#include "social_flow_order.h"
// Included inside SocialPlot::NetworkFlow::impl. The circular arc is shared by
// the ribbon and its sector. Each cubic spans at most 22.5 degrees.
inline void arcTo(std::vector<Step>& path,Pt c,double r,double from,double sweep){
 int cuts=std::max(1,int(std::ceil(std::abs(sweep)*8./pi)));
 double da=sweep/cuts,tangent=r*(4./3.)*std::tan(da/4.);
 for(int k=0;k<cuts;k++){
  double a=from+k*da,b=a+da;Pt u=polar(c,r,a),v=polar(c,r,b);
  path.push_back(Step::cubic({u.x-tangent*std::sin(a),u.y+tangent*std::cos(a)},
    {v.x+tangent*std::sin(b),v.y-tangent*std::cos(b)},v));
 }
}
inline int tint(int color,double amount){
 auto one=[&](int shift){return int(std::lround(((color>>shift)&255)*(1.-amount)+255*amount))<<shift;};
 return one(16)|one(8)|one(0);
}
// An otherwise independent small return can cut back through the face of
// a larger ribbon. Use a sampled outline to compare alternate bends, while
// keeping every source arc, destination and arrowhead at its data position.
struct ChordOutline {
 static constexpr int cuts=15;
 std::array<Pt,cuts*2+5> p;
 double from,to,x0=1.e9,y0=1.e9,x1=-1.e9,y1=-1.e9;
 static Pt point(Pt a,const Step& b,double t){
  const double s=1.-t;
  return {a.x*s*s*s+3.*b.c1.x*t*s*s+3.*b.c2.x*t*t*s+b.end.x*t*t*t,
          a.y*s*s*s+3.*b.c1.y*t*s*s+3.*b.c2.y*t*t*s+b.end.y*t*t*t};
 }
 ChordOutline(const std::vector<Step>& path,double f,double t):from(f),to(t){
  const auto n=path.size();int k=0;
  for(int j=0;j<=cuts;j++)p[k++]=point(path[n-8].end,path[n-7],double(j)/cuts);
  for(int j=6;j>=3;j--)p[k++]=path[n-j].end;
  for(int j=1;j<=cuts;j++)p[k++]=point(path[n-3].end,path[n-2],double(j)/cuts);
  for(auto v:p){x0=std::min(x0,v.x);y0=std::min(y0,v.y);x1=std::max(x1,v.x);y1=std::max(y1,v.y);}
 }
 bool contains(Pt q)const{
  if(q.x<x0||q.x>x1||q.y<y0||q.y>y1)return false;
  bool hit=false;Pt a=p.back();
  for(auto b:p){
   if((a.y>q.y)!=(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
   a=b;
  }
  return hit;
 }
 int overlap(const ChordOutline& other)const{
  if(other.x0>x1||other.y0>y1||other.x1<x0||other.y1<y0)return 0;
  auto between=[&](double a){return (a<from?a+2*pi:a)<(to<from?to+2*pi:to);};
  if(between(other.from)!=between(other.to))return 0; // unavoidable crossing
  int hits=0;
  for(int i=1;i<cuts;i++){
   Pt a=p[i],b=p[p.size()-1-i];
   hits+=other.contains(a)+other.contains(b)+2*other.contains({(a.x+b.x)*.5,(a.y+b.y)*.5});
  }
  return hits;
 }
};
inline void separateReturn(std::vector<Step>& path,std::vector<ChordOutline>& outlines,
                            Pt c,double r,double a,double w,double tip,double neck){
 const double from=a+w*.5;
 auto score=[&](){
  ChordOutline current(path,from,tip);int cost=0;
  for(const auto& other:outlines)cost+=current.overlap(other);
  return cost;
 };
 if(w<.35){
  int cost=score();
  if(cost>0){
   // Trailing path layout: incoming cubic, four arrow points, return
   // cubic, then close. Only the cubic controls may move.
   const auto n=path.size();
   auto& left=path[n-7];auto& right=path[n-2];Step bestL=left,bestR=right;
   const auto base=polar(c,neck,tip);const double bend=std::abs(std::remainder(from-tip,2*pi));
   // Normalised radii of each pair of control points. Use the first
   // collision-free route and stop after a fixed number of attempts.
   constexpr double choices[][2]={{.27,.27},{.18,.18},{.1,.1},{.38,.38},{.50,.50},{.65,.65},{.76,.76},
                                   {.88,.88},{.16,.72},{.72,.16},{.08,.48},{.48,.08},{.03,.03}};
   for(const auto& pair:choices){
    const double sourcePull=pair[0],tipPull=pair[1];
    if(tipPull>neck/r-.015||std::min(sourcePull,tipPull)<.75-bend)continue;
    const auto at=polar(c,r*tipPull,tip);
    auto target=[&](Pt q){return Pt{at.x+.82*(q.x-base.x),at.y+.82*(q.y-base.y)};};
    left.c1=polar(c,r*sourcePull,a+w);left.c2=target(left.end);
    right.c2=polar(c,r*sourcePull,a);right.c1=target(path[n-3].end);
    int now=score();
    if(now<cost){cost=now;bestL=left;bestR=right;}
    if(!cost)break;
   }
   left=bestL;right=bestR;
  }
 }
 outlines.emplace_back(path,from,tip);
}
inline bool circular(const Spec& input,const Graph& data,Frame f,Scene& s,Issue& err,bool chord){
 const bool directed=chord||option(input,L"directed",L"0")==L"1";
 Graph g=data;
 if(!directed){
  g.edges.clear();
  for(auto edge:data.edges){
   auto p=std::find_if(g.edges.begin(),g.edges.end(),[&](const Edge& other){
    return other.a==edge.b&&other.b==edge.a;});
   if(p!=g.edges.end())p->w+=edge.w;else g.edges.push_back(edge);
  }
 }
 const int n=int(g.names.size()),m=int(g.edges.size());
 if(n<2||n>(chord?12:18))return fail(err,L"원형 배치는 항목 수를 줄여 주세요.");
 double labelW=0.,total=0.,highest=0.;
 std::vector<double> weight(n),start(n),mid(n),sweep(n),src(m),dst(m);
 for(const auto& e:g.edges){
  weight[e.a]+=e.w;weight[e.b]+=e.w;total+=e.w;highest=std::max(highest,e.w);
 }
 if(!std::isfinite(total)||total<=0.)return fail(err,L"연결 값의 합계가 표시할 수 있는 범위를 벗어났습니다.");
 for(const auto& name:g.names)labelW=std::max(labelW,textW(name,8.8));
 bool side=f.w>=111.&&f.h>=35.;
 if(textW(input.yLabel,7.6)+9.>f.w)return fail(err,L"자료 출처를 한 줄에 맞게 줄이거나 차트 폭을 넓혀 주세요.");
 const double foot=input.yLabel.empty()?0.:5.6;
 double tableWidth=side?std::clamp(std::max((labelW*.8+6.)/.33,f.w*.404),44.,std::min(90.,f.w*.48)):f.w;
 // Chord's side key can be narrower than the full-width stacked key,
 // including when the chart itself is wider. Preserve the actual unit.
 if(side&&chord&&!input.xLabel.empty()){
  const auto compactHeading=std::wstring(L"이동량(")+input.xLabel+L")";
  const double required=(textW(compactHeading,7.)+1.7)/.34;
  if(required>tableWidth){
   const double cap=std::min(90.,f.w*.48);
   const double candidate=std::max(tableWidth,required+.1);
   // The circle and node labels take priority over a cramped side key.
   const double dw=f.w-candidate-6.;
   const double fn=dw>=75.?8.8:7.6;
   const double rad=(dw-2.*(labelW*fn/8.8+1.5)-11.)*.5;
   if(candidate<=cap&&rad>=8.)tableWidth=candidate;
   else{side=false;tableWidth=f.w;}
  }
 }

 const double rowH=side?std::clamp((f.h-foot-19.)/std::max(4,m),5.1,9.3):5.1;
 const bool key=side||f.h>=65.;
 const int capacity=key?std::max(0,int(((side?f.h-19.:f.h-50.)-foot)/rowH+.00001)):0;
 int rows=std::min(m,capacity);
 if(rows<m&&side&&rows>0&&12.2+rows*rowH+4.8+6.6>f.h-foot)--rows;
 // In narrow columns, leave room for the circle, its captions and the
 // extra line reporting how many table rows are visible.
 if(chord&&!side){
  const double reserve=std::max(44.,4.5*(n-1));
  while(rows>0&&f.h-foot-5.-12.2-rows*rowH-(rows<m?4.8:0.)<reserve)--rows;
 }
 const double keyH=rows?12.2+rows*rowH+(rows<m?4.8:0.):0.;
 const double diagramW=side?f.w-tableWidth-6.:f.w,diagramH=f.h-foot-(side?0.:keyH+5.);
 const double font=diagramW>=75.?8.8:7.6;
 labelW=labelW*font/8.8+1.5;

 const double radius=std::min((diagramW-2.*labelW-11.)*.5,diagramH*.5-9.5);
 if(radius<8.||!std::isfinite(radius))return fail(err,L"항목 이름과 연결을 함께 읽을 수 있도록 차트 너비 또는 높이를 늘리세요.");
 const Pt c{diagramW*.5,diagramH*.5};
 const double angleGap=chord?std::min(.074,pi/n*.22):0.;
 const double factor=(2*pi-n*angleGap)*.5/total;
 double angle=-pi*.5+angleGap*.5;
 const auto orderOfNodes=flowRing(g);
 for(int pos=0;pos<n;++pos){int j=orderOfNodes.id[pos];
  start[j]=angle;sweep[j]=chord?weight[j]*factor:2*pi/n;
  mid[j]=chord?angle+sweep[j]*.5:angle;angle+=sweep[j]+angleGap;
 }
 const double outer=radius+std::min(3.35,radius*.123);
 bool hairlines=false;
 if(chord){
  // Allocate both incoming and outgoing arcs in descending circular order,
  // so reciprocal flows are distinct instead of drawing on top of each other.
  for(int node=0;node<n;node++){
   std::vector<int> ports;for(int i=0;i<m;i++)if(int(g.edges[i].a)==node||int(g.edges[i].b)==node)ports.push_back(i);
   auto order=[&](int i){auto& e=g.edges[i];return orderOfNodes.offset(node,int(e.a+e.b)-node,n);};
   std::stable_sort(ports.begin(),ports.end(),[&](int a,int b){
    if(order(a)!=order(b))return order(a)>order(b);
    return g.edges[a].a==size_t(node)&&g.edges[b].a!=size_t(node);
   });
   double at=start[node];
   for(auto i:ports){const auto& e=g.edges[i];(int(e.a)==node?src[i]:dst[i])=at;at+=e.w*factor;}
  }
  std::vector<int> seq(m);std::iota(seq.begin(),seq.end(),0);
  std::stable_sort(seq.begin(),seq.end(),[&](int a,int b){return g.edges[a].w>g.edges[b].w;});
  std::vector<ChordOutline> outlines;outlines.reserve(m);
  for(auto i:seq){
   const auto& e=g.edges[i];const double a=src[i],b=dst[i],w=e.w*factor;
   const int tone=s.tone(e.a);
   // A directed ribbon with one continuous silhouette. Keep the exact
   // angular allocation, inset both ends equally from the outside ring,
   // and taper the destination into a built-in arrow (no overlaid glyph).
   const double r=radius-.44;
   const double head=std::min(.38*r,std::max(1.45,r*w*.43));
   const double tip=b+w*.5,neck=r-head;
   const double destination=radius-.65;
   // Subpixel flows collapse to nothing on screen. Preserve exact sector
   // angles and route a hairline through the centre of each such flow.
   if(r*w<.32){
    hairlines=true;
    const double startAngle=a+w*.5;
    const double delta=std::abs(std::remainder(tip-startAngle,2*pi));
    const double control=r*std::clamp(.86-.37*delta,.23,.84);
    std::vector<Step> line{Step::move(polar(c,r,startAngle)),Step::cubic(polar(c,control,startAngle),
           polar(c,control,tip),polar(c,destination,tip))};
    s.path(line,-1,paper,1.24);
    s.path(std::move(line),-1,tone,.69);
    continue;
   }
   std::vector<Step> path{Step::move(polar(c,r,a))};
   arcTo(path,c,r,a,w);
   // In a frame pointing at the destination midpoint, project the two
   // boundary rays onto the base of the triangle. A bounded half-angle
   // leaves a distinct point even for a destination spanning a semicircle.
   const double wing=std::min(.46*r,std::max(std::min(.82,r*w*.48),std::tan(std::min(.64,w*.50))*neck));
   const double inset=wing*(.61+.11*std::clamp(1.-w/.24,0.,1.)+.10*std::clamp((w-1.)/.72,0.,1.));
   auto local=[&](double x,double y){return Pt{c.x+x*std::cos(tip)-y*std::sin(tip),c.y+x*std::sin(tip)+y*std::cos(tip)};};
   const double turn=std::remainder(a+w*.5-tip,2*pi);
   const double adjacent=std::clamp(1.-(std::abs(turn)-w)/.8,0.,1.);
   // Make the inside bend shallower on neighbouring sectors. Keep the
   // two controls nearly symmetric for very narrow ribbons.
   auto ribbonEdge=[&](double angle,int sign,bool forward){
    const double inner=turn*sign>0.?adjacent*std::min(1.,w/.24):0.;
    const double shortRun=std::clamp(1.-std::abs(turn)/2.,0.,1.);
    const double localFlow=std::clamp(1.-std::abs(turn),0.,1.)*std::clamp(1.-w/.35,0.,1.);
    const double pull=std::min(.84,.28+.12*shortRun+.31*inner+.46*localFlow);
    const double widening=std::min(.052,w*.13)*inner;
    auto source=polar(c,r,angle),p=polar(c,r*pull,angle+sign*widening);
    auto q=local(neck-r*std::max(.12,.31-.16*inner-.19*localFlow),sign*inset*(1.-.12*inner));
    auto target=local(neck,sign*inset);
    path.push_back(forward?Step::cubic(p,q,target):Step::cubic(q,p,source));
   };
   ribbonEdge(a+w,-1,true);
   path.push_back(Step::line(local(neck,-wing)));
   path.push_back(Step::line(polar(c,destination,tip)));
   path.push_back(Step::line(local(neck,wing)));
   path.push_back(Step::line(local(neck,inset)));
   ribbonEdge(a,1,false);
   path.push_back(Step::close());
   separateReturn(path,outlines,c,r,a,w,tip,neck);
   const double whiteRule=std::min(.74,r*w*.34);
   s.path(std::move(path),tint(tone,s.mode==Mode::Mono?.23:.32),whiteRule<.19?-1:paper,std::max(.1,whiteRule));
  }
  for(int j=0;j<n;j++){
   const double a=start[j],w=sweep[j];std::vector<Step> arc{Step::move(polar(c,radius,a))};
   arcTo(arc,c,radius,a,w);
   arc.push_back(Step::line(polar(c,outer,a+w)));arcTo(arc,c,outer,a+w,-w);arc.push_back(Step::close());
   s.path(std::move(arc),s.tone(j),-1);
  }
 }else{
  auto pos=[&](size_t i){return polar(c,radius,mid[i]);};
  for(const auto& e:g.edges){
   auto a=pos(e.a),b=pos(e.b);
   double d=std::hypot(b.x-a.x,b.y-a.y);if(d<.1)continue;
   const double nx=(a.y-b.y)/d,ny=(b.x-a.x)/d;
   double bend=directed?std::min(6.,d*.14):0.;
   Pt control{(a.x+b.x)*.5+bend*nx,(a.y+b.y)*.5+bend*ny};
   double len=std::hypot(b.x-control.x,b.y-control.y);
   Pt u{(b.x-control.x)/len,(b.y-control.y)/len};
   Pt tip{b.x-u.x*3.1,b.y-u.y*3.1},stem{tip.x-u.x*2.85,tip.y-u.y*2.85};
   auto col=directed?s.tone(e.a):s.color(0x365f71);
   s.path({Step::move(a),Step::cubic(control,control,directed?stem:b)},-1,col,.62+2.10*e.w/highest);
   if(directed)s.polygon({tip,{stem.x-u.y*1.42,stem.y+u.x*1.42},{stem.x+u.y*1.42,stem.y-u.x*1.42}},col);
  }
  for(int j=0;j<n;j++){
   auto p=pos(j);s.ellipse({p.x-2.9,p.y-2.9,5.8,5.8},s.tone(j),paper,.73);
  }
 }
 for(bool right:{false,true}){
  std::vector<int> ids;
  for(int j=0;j<n;j++)if((std::cos(mid[j])>=0.)==right)ids.push_back(j);
  std::stable_sort(ids.begin(),ids.end(),[&](int a,int b){return std::sin(mid[a])<std::sin(mid[b]);});
  double last=0.;int left=int(ids.size());
  for(int j:ids){
   auto pt=polar(c,outer+3.1,mid[j]);double ux=std::cos(mid[j]);
   const bool center=std::abs(ux)<.16;
   double y=pt.y-1.9;
   if(center)y+=std::sin(mid[j])>0.?1.65:-1.65;
   y=std::clamp(y,last,std::max(last,diagramH-4.5*left));last=y+4.5;--left;
   double x=center?pt.x-labelW*.5:right?pt.x:pt.x-labelW;
   x=std::clamp(x,0.,diagramW-labelW);
   if(chord){
    // Labels near a pole can be centred on opposite sides of the same
    // narrow gap. Move only crowded labels, and keep their whole box
    // outside the ring when a neighbour has pushed them vertically.
    bool paired=false;
    if(center)for(int k=0;k<n;k++)if((std::cos(mid[k])>=0.)!=right&&
          std::abs(std::sin(mid[j])-std::sin(mid[k]))*(outer+3.1)<5.9)paired=true;
    const double dy=std::max(0.,std::abs(y+2.19-c.y)-2.19);
    const double clear=outer+1.2;
    if(paired||dy<clear){
     const double dx=std::max(.8,std::sqrt(std::max(0.,clear*clear-dy*dy)));
     x=right?std::max(x,c.x+dx):std::min(x,c.x-dx-labelW);
    }
   }
   s.text({x,y,labelW,4.38},g.names[j],font,ink,center?1:right?0:2,true);
  }
 }
 const double tx=side?f.w-tableWidth:0.,ty=side?std::max(1.,(diagramH-keyH-6.)*.5):diagramH+1.;
 if(rows){
  const double w=tableWidth,third=w*.34,sz=side?8.45:7.25;
  for(const auto& name:g.names)if(textW(name,7.)>tableWidth*.33-6.)return fail(err,L"항목명이 표에 들어가도록 이름을 줄이거나 차트 폭을 넓혀 주세요.");
  s.rect({tx,ty,w,6.4},s.color(0xeaf1f1));
  auto row=[&](double y,const std::wstring& a,const std::wstring& b,const std::wstring& value,int tone){
   const double col=(w-third)*.5;
   auto fit=[](const std::wstring& text,double room,double pt){
    return std::clamp(pt*room/std::max(.01,textW(text,pt)),7.0,pt);
   };
   if(tone>=0)s.rect({tx+1.35,y+.85,2.25,2.25},tone);
   const auto left=tone<0?1.5:5.;
   s.text({tx+left,y,col-left-1.,4.2},a,fit(a,col-left-1.,sz),ink,0,tone<0);
   s.text({tx+col+1.,y,col-1.2,4.2},b,fit(b,col-1.2,sz),ink,0,tone<0);
   s.text({tx+w-third,y,third-1.7,4.2},value,chord?fit(value,third-1.7,sz):sz,ink,2,true);
  };
  const auto unit=input.xLabel.empty()?std::wstring():L" ("+input.xLabel+L")";
  std::wstring heading=(chord?L"이동량":option(input,L"weight_name")==L"referrals"?L"의뢰 건수":L"가중치")+unit;
  if(chord&&!unit.empty()&&textW(heading,sz)>third-1.7)heading=L"이동량"+unit.substr(1);
  if(textW(heading,chord?7.:sz)>third-1.7)return fail(err,L"단위는 표 머리글에 들어가게 짧게 적어 주세요.");
  row(ty+1.28,directed?L"출발":L"항목 A",directed?L"도착":L"항목 B",heading,-1);
  for(int i=0;i<rows;i++){
   const auto& e=g.edges[i];const double y=ty+6.4+i*rowH;
   row(y+(rowH-4.05)*.5,g.names[e.a],g.names[e.b],fmt(e.w),s.tone(e.a));
   s.line({tx,y+rowH},{tx+w,y+rowH},rule,.4);
  }
  if(rows<m)s.text({tx,ty+6.9+rows*rowH,w,4.},L"전체 "+std::to_wstring(m)+L"개 중 첫 "+std::to_wstring(rows)+L"개 연결",7.4,muted);
 }
 auto caption=hairlines?L"미세한 이동은 가는 선으로 표시합니다.":chord?L"띠의 시작 폭은 이동량, 화살촉은 도착지입니다.":directed&&option(input,L"weight_name")==L"referrals"?L"선 굵기는 의뢰 건수, 화살촉은 방향입니다.":directed?L"선 굵기는 가중치, 화살촉은 방향입니다.":L"선이 굵을수록 연결이 강합니다.";
 if(chord&&textW(caption,side?7.55:7.35)>tableWidth-.6)
  caption=hairlines?L"가는 선은 소량의 이동입니다.":L"띠 너비는 양, 화살촉은 방향";
 if(side)s.text({tx,ty+keyH,tableWidth,5.6},caption,7.55,muted);
 else s.text({0.,f.h-foot-4.6,f.w,4.4},caption,7.35,muted,1);
 if(!input.yLabel.empty())s.text({0.,f.h-4.7,f.w,4.6},L"자료  "+input.yLabel,7.6,muted,2);
 return !s.overflow;
}
