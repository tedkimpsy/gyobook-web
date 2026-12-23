#pragma once
#include "social_plot_api.h"
#include <functional>
#include <iomanip>
#include <numeric>
#include <queue>
#include <set>

namespace SocialPlot::NetworkFlow {
namespace impl {
struct Edge { size_t a,b; double w=0.; std::wstring label; };
struct Graph {std::vector<std::wstring> names;std::vector<Edge> edges;};
constexpr double pi=3.14159265358979323846;
inline std::wstring fmt(double x) {
 std::wostringstream s;s.imbue(std::locale::classic());s<<std::setprecision(5)<<x;return s.str();
}
#include "social_decision_links.h"
inline bool graph(const Spec&s,Graph&g,Issue&err){
 std::map<std::wstring,size_t> names;
 std::map<std::pair<size_t,size_t>,size_t> seen;
 auto node=[&](const std::wstring& x){if(auto it=names.find(x);it!=names.end())return it->second;size_t i=g.names.size();names[x]=i;g.names.push_back(x);return i;};
 const bool tree=s.kind==Kind::DecisionTree,path=s.kind==Kind::PathDiagram,edgeStrength=!(tree||path);
 if(s.rows.empty()||s.rows.size()>120)return fail(err,L"연결을 1개 이상, 120개 이하로 입력해 주세요.");
 for(size_t r=0;r<s.rows.size();r++){
  const auto& a=s.rows[r];
  if(a.size()<3||a[0].empty()||a[1].empty()||a[0].size()>28||a[1].size()>28)return fail(err,L"서로 연결할 항목 이름을 각각 1~28자로 입력해 주세요.",int(r));
  double weight=1.;
  if(!tree){auto n=parseNumber(a[2]);if(!n||(edgeStrength&&n.value<=0))return fail(err,edgeStrength?L"연결의 크기는 0보다 큰 수여야 합니다.":L"경로계수를 숫자로 입력해 주세요.",int(r),2);weight=n.value;}
  const size_t u=node(a[0]),v=node(a[1]);
  if(u==v)return fail(err,L"시작점과 끝점이 다른 연결을 입력해 주세요.",int(r),1);
  const auto key=std::make_pair(u,v);
  auto found=seen.find(key);
  if(found!=seen.end()){
   if(tree||path)return fail(err,L"같은 방향의 연결이 중복됐습니다.",int(r));
   g.edges[found->second].w+=weight;
  }else{
   if(tree&&a[2].size()>24)return fail(err,L"분기 문구는 24자까지 표시할 수 있습니다.",int(r),2);
   auto label=tree?a[2]:fmt(weight);
   if(path&&option(s,L"precision")==L"two"&&std::abs(weight*100.-std::round(weight*100.))<1e-7&&std::abs(weight)<100.){
    std::wostringstream os;os.imbue(std::locale::classic());os<<std::fixed<<std::setprecision(2)<<weight;label=os.str();
   }
   seen[key]=g.edges.size();g.edges.push_back({u,v,weight,label});
  }
 }
 if(g.names.size()>24)return fail(err,L"한 그림에는 항목을 24개까지 넣을 수 있습니다. 차트를 나눠 주세요.");
 if(tree&&!checkDecisionLinks(s,err))return false;
 return true;
}
inline bool layers(const Graph&g,std::vector<int>&rank,bool tree,Issue&err){
 std::vector<int> degree(g.names.size(),0);
 std::vector<std::vector<size_t>> out(g.names.size());
 for(const auto&e:g.edges){if(++degree[e.b]>1&&tree)return fail(err,L"의사결정 나무의 항목에는 바로 위 단계가 하나만 있어야 합니다.");out[e.a].push_back(e.b);}
 std::queue<size_t> q;
 for(size_t i=0;i<degree.size();i++)if(degree[i]==0)q.push(i);
 if(tree&&q.size()!=1)return fail(err,L"의사결정 나무의 시작 항목은 하나여야 합니다.");
 rank.assign(g.names.size(),0);
 size_t done=0;
 while(!q.empty()){
  auto v=q.front();q.pop();++done;
  for(auto b:out[v]){rank[b]=std::max(rank[b],rank[v]+1);if(--degree[b]==0)q.push(b);}
 }
 if(done!=g.names.size())return fail(err,L"출발점으로 되돌아오는 순환 연결이 있습니다. 순환은 네트워크 그래프로 표현해 주세요.");
 return true;
}
inline double textW(const std::wstring& s,double pt){
 double units=0.;for(wchar_t c:s){if(c>=0x2e80)units+=1.03;else if(c==L' ')units+=.32;else if(c>=L'A'&&c<=L'Z')units+=.69;else units+=.60;}
 return units*pt*25.4/72.;
}
inline double spaceMm(const Spec& input,double fallback){
 auto x=parseNumber(option(input,L"spacing_mm"));return x?std::clamp(x.value,0.,8.):fallback;
}
inline bool showValue(const Spec& input){return option(input,L"labels")!=L"none";}
inline bool sankey(const Spec& input,const Graph&g,Frame f,Scene&s,Issue&err){
 std::vector<int> rk;if(!layers(g,rk,false,err))return false;
 const int ncol=*std::max_element(rk.begin(),rk.end())+1;
 if(ncol>8||f.w/ncol<11.)return fail(err,L"흐름 단계가 많아 이 폭에서 이름을 표시하기 어렵습니다.");
 const size_t n=g.names.size();
 std::vector<double> out(n),in(n),node(n),sum(ncol);
 std::vector<int> count(ncol);
 for(auto e:g.edges){out[e.a]+=e.w;in[e.b]+=e.w;}
 for(size_t i=0;i<n;i++){node[i]=std::max(out[i],in[i]);sum[rk[i]]+=node[i];++count[rk[i]];}
 const int peak=*std::max_element(count.begin(),count.end());
 const double gap=std::max(3.7,peak<=3?f.h*.18:3.7)+spaceMm(input,1.7),top=6.,bottom=f.h-8.;
 double k=std::numeric_limits<double>::infinity();
 for(int i=0;i<ncol;i++){
  double a=bottom-top-std::max(0,count[i]-1)*gap;
  if(a<=1.)return fail(err,L"흐름의 항목이 많아 세로 여백이 부족합니다.");
  if(sum[i]>0.)k=std::min(k,a/sum[i]);
 }
 if(peak<=3&&f.h>40.)k=std::min(k,(bottom-top)*.55/(*std::max_element(sum.begin(),sum.end())));
 const double dx=(f.w-19.)/(ncol-1);
 std::vector<std::vector<size_t>> order(ncol);
 for(size_t i=0;i<n;i++)order[rk[i]].push_back(i);
 std::vector<double> y(n),x(n),next(ncol);
 for(int i=0;i<ncol;i++){
  next[i]=top+(bottom-top-(sum[i]*k+std::max(0,count[i]-1)*gap))*.5;
  for(auto j:order[i]){x[j]=3.+rk[j]*dx;y[j]=next[i];next[i]+=node[j]*k+gap;}
 }
 std::vector<size_t> seq(g.edges.size());std::iota(seq.begin(),seq.end(),0);
 std::stable_sort(seq.begin(),seq.end(),[&](size_t a,size_t b){const auto&p=g.edges[a];const auto&q=g.edges[b];return std::pair<double,double>(y[p.a],y[p.b])<std::pair<double,double>(y[q.a],y[q.b]);});
 std::vector<double> a(n),b(n);
 for(size_t j=0;j<n;j++){a[j]=y[j]+(node[j]-out[j])*k*.5;b[j]=y[j]+(node[j]-in[j])*k*.5;}
 for(auto z:seq){
  const auto e=g.edges[z];const double w=e.w*k,x0=x[e.a]+2.9,x1=x[e.b],y0=a[e.a],y1=b[e.b];
  const double a0=x0+(x1-x0)*.52,a1=x0+(x1-x0)*.48;
  const int tone=s.tone(out[e.b]==0.?e.b:e.a),fill=(((((tone>>16)&255)+510)/3)<<16)|(((((tone>>8)&255)+510)/3)<<8)|(((tone&255)+510)/3);
  s.path({Step::move({x0,y0}),Step::cubic({a0,y0},{a1,y1},{x1,y1}),Step::line({x1,y1+w}),Step::cubic({a1,y1+w},{a0,y0+w},{x0,y0+w}),Step::close()},fill,tone,.30);
  if(showValue(input)&&w>=4.1){
   const double textSize=w>6.?9.5:7.8,tw=textW(fmt(e.w),textSize)+1.6;
   if(tw<x1-x0)s.text({(x0+x1-tw)*.5,(y0+y1+w)*.5-1.95,tw,4.4},fmt(e.w),textSize,ink,1,true);
  }else if(showValue(input)&&option(input,L"thin_value")==L"terminal"&&out[e.b]==0.&&in[e.b]==e.w){
   // This terminal has exactly one inlet. Its value can sit outside the
   // narrow ribbon, attached to the correct node by a short leader.
   const double cy=y1+w*.5,tx=x1+6.3,avail=f.w-tx;
   const auto str=fmt(e.w);constexpr double pt=8.5;
   if(avail>=textW(str,pt)+1.1){
    s.line({x1+3.4,cy},{tx-.65,cy},tone,.42);
    s.text({tx,cy-2.05,avail,4.1},str,pt,ink,0,true);
   }
  }
  a[e.a]+=w;b[e.b]+=w;
 }
 for(size_t j=0;j<n;j++){
  const double h=node[j]*k;
  s.rect({x[j],y[j],2.9,h},s.tone(j),-1);
  const double w=std::min(dx-3.,f.w-x[j]-2.);
  auto name=g.names[j];double start=x[j],width=w;
  if(showValue(input)&&option(input,L"thin_value")==L"terminal_count"&&out[j]==0.&&in[j]>0.&&h<4.1){
   name+=L" "+fmt(in[j])+L"건";
   width=std::min({dx-3.,f.w-1.,textW(name,8.7)+1.});
   start=std::min(x[j],f.w-1.-width);
  }
  const auto sw=textW(name,8.7)<width?8.7:7.3;
  if(textW(name,sw)>width+.1)return fail(err,L"흐름 항목 이름이 길어 잘립니다. 이름을 줄이거나 폭을 넓혀 주세요.");
  s.text({start,y[j]-4.65,width,4.45},name,sw,ink,0,true);
 }
 s.text({1.,f.h-4.5,f.w-2.,3.3},L"왼쪽에서 오른쪽으로 이동합니다. 띠가 굵을수록 이동량이 많습니다.",7.6,muted,1);
 return !s.overflow;
}
inline Pt polar(Pt c,double r,double ang){return {c.x+r*std::cos(ang),c.y+r*std::sin(ang)};}
#include "social_flow_diagram.h"
inline bool words(const Spec&sp,Frame f,Scene&s,Issue&err){
 std::map<std::wstring,double> agg;
 if(sp.rows.empty()||sp.rows.size()>120)return fail(err,L"단어 1~120개를 입력해 주세요.");
 for(size_t j=0;j<sp.rows.size();j++){
  auto& r=sp.rows[j];if(r.size()!=2||r[0].empty()||r[0].size()>30)return fail(err,L"단어를 1~30자로 입력해 주세요.",int(j),0);
  auto v=parseNumber(r[1]);if(!v||v.value<=0)return fail(err,L"빈도는 0보다 큰 수로 입력해 주세요.",int(j),1);
  agg[r[0]]+=v.value;
 }
 std::vector<std::pair<std::wstring,double>> data(agg.begin(),agg.end());
 std::stable_sort(data.begin(),data.end(),[](auto&a,auto&b){return a.second>b.second;});
 if(data.size()>55)return fail(err,L"가독성을 위해 55개 이하로 줄이거나 그림을 나눠 주세요.");
 const auto start=s.items.size();
 double gain=1.;
 // Scale a sparse vocabulary as a group. Retry compactly for long words.
 if(data.size()<=16){
  double area=0.,longest=0.;
  for(const auto& it:data){
   double size=7.5+std::sqrt(it.second/data.front().second)*std::min(f.w*.13,19.);
   longest=std::max(longest,textW(it.first,size));
   area+=(textW(it.first,size)+1.5)*(size*.47+1.1);
  }
  gain=std::max(1.,std::min({2.2,(f.w-5.)/std::max(1.,longest),std::sqrt(f.w*(f.h-7.)*.54/area)}));
 }
 for(;;){
 s.items.resize(start);bool crowded=false;
 std::vector<Rect> placed;
 for(size_t j=0;j<data.size();j++){
  const auto&[word,v]=data[j];const double pt=gain*(7.5+std::sqrt(v/data.front().second)*std::min(f.w*.13,19.));
  const double w=textW(word,pt)+1.5,h=pt*25.4/72.*1.34+1.1;
  if(w>f.w-2.)return fail(err,L"가장 긴 단어가 차트 폭을 넘습니다. 폭을 넓혀 주세요.");
  bool done=false;
  for(int i=0;i<2100&&!done;i++){
   const double a=i*2.39996322972865,r=.87*std::sqrt(double(i))*std::max(1.,gain*.86);
   Rect q{f.w*.5+r*std::cos(a)*std::clamp(f.w/f.h,1.3,2.8)-w/2.,(f.h-5.)*.50+r*std::sin(a)-h/2.,w,h};
   if(q.x<.5||q.y<.5||q.right()>f.w-.5||q.bottom()>f.h-5.)continue;
   if(std::any_of(placed.begin(),placed.end(),[&](Rect t){const double gap=spaceMm(sp,.3);return q.x<t.right()+gap&&q.right()+gap>t.x&&q.y<t.bottom()+gap&&q.bottom()+gap>t.y;}))continue;
   s.text(q,word,pt,s.mode==Mode::Mono?ink:s.tone(j%6),1,j<5);
   placed.push_back(q);done=true;
  }
  if(!done){crowded=true;break;}
 }
 if(crowded){
  if(gain<=1.)return fail(err,L"모든 단어가 겹치지 않게 들어갈 공간이 부족합니다. 폭·높이를 넓히거나 그림을 나눠 주세요.");
  gain=std::max(1.,gain*.91);continue;
 }
 if(!placed.empty()){
  double l=f.w,r=0.,t=f.h,b=0.;
  for(const auto& q:placed){l=std::min(l,q.x);r=std::max(r,q.right());t=std::min(t,q.y);b=std::max(b,q.bottom());}
  for(size_t j=start;j<s.items.size();++j){
   auto& q=s.items[j].bounds;q.x+=(f.w-l-r)*.5;q.y+=(f.h-5.-t-b)*.5;
  }
 }
 break;
 }
 s.text({1.,f.h-3.8,f.w-2.,3.5},L"자주 나온 단어일수록 글자가 큽니다.",7.5,muted,1);
 return !s.overflow;
}
#include "social_decision_layout.h"
inline bool pathLayout(const Spec& input,const Graph&g,Frame f,Scene&s,Issue&err,bool tree,bool allowLeader,bool compact=false){
 std::vector<int> rk; if(!layers(g,rk,tree,err))return false;
 int cols=*std::max_element(rk.begin(),rk.end())+1;
 const bool vertical=option(input,L"orientation")==L"vertical";
 if(cols>7)return fail(err,L"경로는 7단계까지 그릴 수 있어요. 차트를 나눠 주세요.");
 if(!compact&&((!vertical&&f.w/cols<15.)||(vertical&&f.h/cols<11.)))
  return fail(err,vertical?L"‘03 모양’에서 높이를 늘리거나 경로를 나눠 주세요.":L"‘03 모양’에서 너비를 늘리거나 경로를 나눠 주세요.");
 std::vector<std::vector<size_t>> groups(cols);
 for(size_t j=0;j<g.names.size();j++)groups[rk[j]].push_back(j);
 if(compact){
  // This is a full-size fallback for narrow columns. Avoid ambiguous
  // crossings or outside links when the coefficient sits next to a short shaft.
  std::vector<int> edgeCount(cols);
  for(const auto& e:g.edges){
   if(rk[e.b]!=rk[e.a]+1||++edgeCount[rk[e.a]]>3)return false;
   for(const auto& q:g.edges)if(rk[e.a]==rk[q.a]&&e.a<q.a&&e.b>q.b)return false;
  }
 }
 std::vector<Rect> card(g.names.size());
 const int skipped=int(std::count_if(g.edges.begin(),g.edges.end(),[&](const Edge&e){return rk[e.b]>rk[e.a]+1;}));
 if(skipped>6)return fail(err,L"중간 단계를 건너뛰는 연결이 너무 많습니다. 넓은 차트나 여러 그림으로 나눠 주세요.");
 // Give each non-adjacent coefficient an outside lane. Interleaved
 // intervals prefer opposite sides, while nested arcs use the outer lane first.
 struct Link{int index,lo,hi;double width;int side=0;double track=0.;};
 std::vector<Link> detour;
 double needed=0.;
 for(size_t j=0;j<g.edges.size();++j){
  auto& e=g.edges[j];double w=showValue(input)?textW(e.label,8.)+2.2:0.;
  if(rk[e.b]>rk[e.a]+1)detour.push_back({int(j),rk[e.a],rk[e.b],w});
  else if(!tree)needed=std::max(needed,w);
 }
 std::stable_sort(detour.begin(),detour.end(),[](const auto& a,const auto& b){return a.hi-a.lo>b.hi-b.lo;});
 double best=1.e12;
 for(int bits=0;bits<(1<<skipped);++bits){
  double cost=0.;int count=0;
  for(int i=0;i<skipped;++i){
   const auto& x=detour[i];const auto& e=g.edges[x.index];bool useFarSide=(bits>>i)&1;count+=useFarSide;
   for(auto n:{e.a,e.b}){
    auto& list=groups[rk[n]];
    if(n!=(useFarSide?list.back():list.front()))cost+=500.;
   }
   // Put siblings using the same outer lane on its exposed side.
   for(int j=0;j<i;++j){
    auto& prev=g.edges[detour[j].index];
    for(auto n:{e.a,e.b})for(auto m:{prev.a,prev.b}){
     if(rk[n]!=rk[m]||groups[rk[n]].size()<2)continue;
     if((n==m)!=(((bits>>j)&1)==useFarSide))cost+=1.e4;
    }
   }
   for(int j=0;j<i;++j)if(((bits>>j)&1)==useFarSide){
    const auto& y=detour[j];
    if((x.lo<y.lo&&y.lo<x.hi&&x.hi<y.hi)||(y.lo<x.lo&&x.lo<y.hi&&y.hi<x.hi))cost+=100.;
    if(x.lo==y.lo||x.hi==y.hi)cost+=1.;
   }
  }
  cost+=std::abs(skipped-2*count)*.2;
  if(cost<best){best=cost;for(int i=0;i<skipped;++i)detour[i].side=(bits>>i)&1;}
 }
 for(int level=0;level<cols;++level){
  auto& list=groups[level];if(list.size()<2)continue;
  auto score=[&](size_t n){
   int v=0;
   for(auto& x:detour){
    auto& e=g.edges[x.index];if(e.a==n||e.b==n)v+=x.side?1:-1;
   }
   return v;
  };
  std::stable_sort(list.begin(),list.end(),[&](size_t a,size_t b){return score(a)<score(b);});
 }
 const double crossRoom=vertical?f.w:f.h-7.;
 double reserved[2]{};
 for(auto& x:detour){
  auto& used=reserved[x.side];
  const double laneW=vertical?std::max(4.6,x.width+2.8):6.9;
  x.track=used+laneW*.5+1.4;used+=laneW;
 }
 for(double& used:reserved)if(used>0.)used+=2.8;
 // Files saved before the new lane spacing may have less room. Keep the
 // largest spacing that still fits those cards, without changing the data.
 double minCard=7.2;
 for(const auto& name:g.names)minCard=std::max(minCard,1.21+textW(name,7.8)/1.88);
 if(skipped&&!tree){
  double minRoom=0.;
  const double extra=spaceMm(input,0.);
  for(auto& list:groups){
   double need=vertical?13.:9.;
   if(vertical)for(auto n:list)need=std::max(need,6.71+extra*.55+textW(g.names[n],7.8)/1.88);
   minRoom=std::max(minRoom,need*list.size());
  }
  const double ratio=std::clamp((crossRoom-minRoom-.001)/(reserved[0]+reserved[1]),.0,1.);
  if(ratio<1.){
   for(auto& x:detour)x.track*=ratio;
   for(auto& used:reserved)used*=ratio;
  }
 }
 if(tree){reserved[0]=skipped?5.4+skipped*4.7:0.;reserved[1]=0.;}
 const double bypass=reserved[0],crossExtent=crossRoom-reserved[0]-reserved[1];
 double colW=(vertical?(f.h-6.):f.w)/cols,extra=spaceMm(input,0.);
 double timePad=colW*.5;
 if(vertical&&cols>2&&colW<16.){
  timePad=std::min(timePad,4.95);
  colW=(f.h-6.-2.*timePad)/(cols-1);
 }
 const double available=std::max(5.5,(f.w-2.4-minCard*cols)/(cols-1));
 const double arrowGap=std::clamp(available-needed,4.8,8.0);
 double want=std::min(available,std::max(6.,needed+arrowGap)+extra*.3);
 // For many-to-many links, use more of the free space between the ranks.
 if(!tree&&cols==2&&g.edges.size()>=4){
  if(vertical){timePad=std::min(timePad,10.);colW=f.h-6.-2.*timePad;}
  else want=std::max(want,std::min(available,std::max(f.w*.51,std::min(57.,f.w-28.))));
 }
 if(!tree&&!vertical&&cols>1){
  // Keep an arrow and a visible line on each side of a printed number.
  double cw=std::min(33.,(f.w-2.4-want*(cols-1))/cols);
  if(cw<6.6)return fail(err,L"계수와 화살표를 함께 표시하기 어렵습니다. 세로형을 선택하거나 폭을 늘려 주세요.");
  if(colW-cw<want){timePad=1.2+cw*.5;colW=(f.w-2.*timePad)/(cols-1);}
 }
 for(int k=0;k<cols;k++){
  double cross=crossExtent/groups[k].size(),cursor=bypass+cross*.5;
  double boxW=std::min(33.,(vertical?cross:colW)-5.5-extra*.55);
  if(!tree&&!vertical)boxW=std::min(boxW,colW-want);
  if(cross<(vertical?13.:9.)||boxW<(tree?7.:6.6))return fail(err,L"이 단계의 항목 수가 많습니다. 차트 폭이나 높이를 늘려 주세요.");
  for(auto n:groups[k]){
   double est=textW(g.names[n],7.8);
   if(est>(boxW-1.2)*1.88)return fail(err,L"항목 이름이 카드 두 줄에 들어가지 않습니다.");
   double h=est>boxW-1.2?8.1:((boxW>23.&&cross>15.&&colW>25.)?8.4:5.6);
   if(!tree&&!vertical){
    int left=0,right=0;
    for(const auto& e:g.edges)if(rk[e.b]==rk[e.a]+1){left+=e.b==n;right+=e.a==n;}
    h=std::max(h,std::min(cross-1.2,std::max(left,right)*2.8));
   }
   card[n]=vertical?Rect{cursor-boxW*.5,k*colW+timePad-h*.5,boxW,h}:Rect{k*colW+timePad-boxW*.5,cursor-h*.5,boxW,h};
   cursor+=cross;
  }
 }
 if(allowLeader&&vertical&&cols>2&&showValue(input)){
  // Put unused space from simple ranks into the gaps with the most arrows.
  std::vector<double> heights(cols),weights(cols-1,0.);
  for(size_t n=0;n<card.size();++n)heights[rk[n]]=std::max(heights[rk[n]],card[n].h);
  for(auto& e:g.edges)if(rk[e.b]==rk[e.a]+1)weights[rk[e.a]]+=1.;
  const double room=f.h-7.8-std::accumulate(heights.begin(),heights.end(),0.);
  if(room>4.8*(cols-1)){
   const double base=std::min(6.,room*.72/(cols-1));
   const double unit=(room-base*(cols-1))/std::accumulate(weights.begin(),weights.end(),0.);
   double y=.9;
   for(int k=0;k<cols;++k){
    for(auto n:groups[k])card[n].y=y+(heights[k]-card[n].h)*.5;
    if(k+1<cols)y+=heights[k]+base+unit*weights[k];
   }
  }
 }
 if(!tree&&skipped){
  // Centre the occupied area, leaving equal margins even if all detours
  // are on one side of the row or column of nodes.
  double lo=crossRoom,hi=0.;
  for(auto a:card){lo=std::min(lo,vertical?a.x:a.y);hi=std::max(hi,vertical?a.right():a.bottom());}
  for(auto& x:detour){
   const double r=vertical?x.width*.5:1.8;
   if(x.side)hi=std::max(hi,crossRoom-x.track+r);else lo=std::min(lo,x.track-r);
  }
  const double offset=(crossRoom-lo-hi)*.5;
  for(auto& a:card)(vertical?a.x:a.y)+=offset;
  for(auto& x:detour)x.track+=x.side?-offset:offset;
 }
 // Adjacent incoming and outgoing edges have distinct attachment points.
 auto attach=[&](size_t id,bool source){
  auto& e=g.edges[id];auto n=source?e.a:e.b,other=source?e.b:e.a;
  const auto& a=card[n];
  auto center=[&](size_t i){auto b=card[i];return vertical?b.x+b.w*.5:b.y+b.h*.5;};
  int idx=0,count=0;
  if(!tree)for(auto& q:g.edges){
   if(rk[q.b]!=rk[q.a]+1||(source?q.a:q.b)!=n)continue;
   if(center(source?q.b:q.a)<center(other))++idx;
   ++count;
  }
  const double u=center(n)+(idx-(count-1)*.5)*std::min(4.,(vertical?a.w:a.h)/std::max(1,count))*(tree?0.:1.);
  return vertical?Pt{u,source?a.bottom():a.y}:Pt{source?a.right():a.x,u};
 };
 struct Arc{
  Pt u,c0,c1,v;
  int color;
  size_t edge;
  Pt point(double t)const{
   double q=1.-t;
   auto bez=[&](double a,double b,double c,double d){return a*q*q*q+3*b*t*q*q+3*c*t*t*q+d*t*t*t;};
   return {bez(u.x,c0.x,c1.x,v.x),bez(u.y,c0.y,c1.y,v.y)};
  }
 };
 std::vector<Arc> arcs;
 std::vector<Rect> marksUsed;
 struct Label{size_t id;int color;double size;};
 std::vector<Label> labels;
 struct Outer{Pt u,v;double lane,w;size_t id;int color;};
 std::vector<Outer> outer;
 auto overlaps=[](Rect p,Rect q,double d){
  return p.x<q.right()+d&&q.x<p.right()+d&&p.y<q.bottom()+d&&q.y<p.bottom()+d;
 };
 for(size_t id=0;id<g.edges.size();++id){
  const auto& e=g.edges[id];
  const double stroke=tree?.63:.48+2.6*std::abs(e.w)/(1.+std::abs(e.w));
  if(rk[e.b]>rk[e.a]+1){
   const int color=tree?s.tone(rk[e.a]):(e.w<0?s.color(0xa35337):s.color(0x225e65));
   const auto& link=*std::find_if(detour.begin(),detour.end(),[&](const auto& d){return d.index==int(id);});
   const int sign=link.side?1:-1;
   const double lane=link.side?crossRoom-link.track:link.track;
   auto port=[&](size_t n,bool first){
    const auto& a=card[n];
    const double farEdge=vertical?(link.side?a.right():a.x):(link.side?a.bottom():a.y);
    const double extent=vertical?a.h:a.w,base=vertical?a.y:a.x;
    int count=0,index=0;
    for(auto& alt:detour)if(alt.side==link.side){
     auto& other=g.edges[alt.index];
     if(other.a!=n&&other.b!=n)continue;
     ++count;if(alt.index==link.index)continue;
     if(first?(other.b==n||alt.hi>link.hi):(other.b==n&&alt.lo>link.lo))++index;
    }
    return Pt{base+extent*.5+(index-(count-1)*.5)*std::min(4.,extent/count),farEdge};
   };
   const Pt u=port(e.a,true),v=port(e.b,false);
   auto xy=[&](Pt p){return vertical?Pt{p.y,p.x}:p;};
   const double turn=std::min({(skipped==1?15.:7.),std::abs(lane-u.y)*.52,std::abs(lane-v.y)*.52,(v.x-u.x)*.22});
   const Pt p{u.x,lane-sign*turn},q{u.x+turn,lane},r{v.x-turn,lane},z{v.x,lane-sign*turn};
   if(!tree&&e.w<0){
    for(auto ends:{std::pair{u,p},std::pair{p,q},std::pair{q,r},std::pair{r,z},std::pair{z,v}})
     s.line(xy(ends.first),xy(ends.second),color,stroke,true);
   }else{
    const double k=turn*.55228475;
    s.path({Step::move(xy(u)),Step::line(xy(p)),Step::cubic(xy({u.x,p.y+sign*k}),xy({q.x-k,lane}),xy(q)),
     Step::line(xy(r)),Step::cubic(xy({r.x+k,lane}),xy({v.x,z.y+sign*k}),xy(z)),Step::line(xy(v))},-1,color,stroke);
   }
   s.polygon({xy(v),xy({v.x-.95,v.y+sign*2.1}),xy({v.x+.95,v.y+sign*2.1})},color);
   if(showValue(input)&&!e.label.empty()){
    outer.push_back({u,v,lane,link.width,id,color});
   }
   continue;
  }
  const Pt u=attach(id,true),v=attach(id,false);
  double d=vertical?v.y-u.y:v.x-u.x;
  const int color=tree?s.tone(rk[e.a]):(e.w<0?s.color(0xa35337):s.color(0x225e65));
  const Pt c0=vertical?Pt{u.x,u.y+d*.43}:Pt{u.x+d*.43,u.y};
  const Pt c1=vertical?Pt{v.x,u.y+d*.57}:Pt{u.x+d*.57,v.y};
  arcs.push_back({u,c0,c1,v,color,id});
  if(!tree&&e.w<0){
   if(std::abs(vertical?v.x-u.x:v.y-u.y)<.01)s.line(u,v,color,stroke,true);
   else{
    // Dashed native lines have no curve control points. Approximate the
    // same cubic by dashes of equal physical length, tangent to the tip.
    std::vector<Step> marks;
    Pt last=u;double phase=0.;
    for(int j=1;j<=48;++j){
     const Pt end=arcs.back().point(j/48.);
     double len=std::hypot(end.x-last.x,end.y-last.y);
     for(double start=0.;start<len-.0001;){
      const bool inked=phase<.76;
      const double stop=std::min(len,start+(inked?.76:1.49)-phase);
      auto pick=[&](double at){return Pt{last.x+(end.x-last.x)*at/len,last.y+(end.y-last.y)*at/len};};
      if(inked&&stop-start>.0001){
       marks.push_back(Step::move(pick(start)));marks.push_back(Step::line(pick(stop)));
       if(marks.size()>=96){s.path(std::move(marks),-1,color,stroke);marks.clear();}
      }
      phase+=stop-start;if(phase>1.48999)phase=0.;else if(inked&&phase>.75999)phase=.76;
      start=stop;
     }
     last=end;
    }
    if(!marks.empty())s.path(std::move(marks),-1,color,stroke);
   }
  }else s.path({Step::move(u),Step::cubic(c0,c1,v)},-1,color,stroke);
  if(vertical)s.polygon({v,{v.x-.9,v.y-2.},{v.x+.9,v.y-2.}},color);
  else s.polygon({v,{v.x-2.,v.y-.9},{v.x-2.,v.y+.9}},color);
 }
 // Slide a number along its own lane to leave other turns clear.
 for(auto& o:outer){
  if(o.w>f.w)return fail(err,L"우회선의 계수가 너무 깁니다.");
  Rect chosen{};double best=1.e9;
  for(int j=0;j<=24;++j){
   double step=(j%2?1.:-1.)*((j+1)/2)*.027;
   double along=o.u.x+(.5+step)*(o.v.x-o.u.x);
   Pt center=vertical?Pt{o.lane,along}:Pt{along,o.lane};
   Rect q{std::clamp(center.x-o.w*.5,0.,f.w-o.w),std::clamp(center.y-1.8,0.,f.h-9.6),o.w,3.6};
   double cost=std::abs(step);
   for(auto& other:outer)for(auto p:{other.u,other.v}){
    Rect arm{p.x-.25,std::min(p.y,other.lane),.5,std::abs(p.y-other.lane)};
    if(vertical)arm={arm.y,arm.x,arm.h,arm.w};
    if(overlaps(q,arm,.9))cost+=50.;
   }
   for(auto r:marksUsed)if(overlaps(q,r,.5))cost+=500.;
   for(auto r:card)if(overlaps(q,r,.5))cost+=500.;
   if(cost<best){chosen=q;best=cost;}
   if(cost==0.)break;
  }
  marksUsed.push_back(chosen);labels.push_back({o.id,o.color,8.});
 }
 // A midpoint shared by crossing curves would hide one of their coefficients.
 // Keep every number on its own path and away from other paths and arrowheads.
 if(showValue(input))for(const auto& a:arcs){
  const auto& label=g.edges[a.edge].label;
  if(label.empty())continue;
  double font=8.,w=textW(label,font)+2.2,h=3.8;
  const double off=vertical?(a.v.x-a.u.x):(a.v.y-a.u.y);
  Rect mark{};double bestCost=1.e9;
  auto attempt=[&](Pt mid,double cost){
   Rect q{mid.x-w*.5,mid.y-h*.5,w,h};
   if(q.x<0.||q.right()>f.w||q.y<0.||q.bottom()>f.h-6.)return;
   for(const auto& b:arcs){
    Rect tip=vertical?Rect{b.v.x-.9,b.v.y-2.,1.8,2.}:Rect{b.v.x-2.,b.v.y-.9,2.,1.8};
    if(overlaps(q,tip,a.edge==b.edge?.65:.15))return;
   }
   for(auto r:marksUsed)if(overlaps(q,r,.55))return;
   for(auto r:card)if(overlaps(q,r,.55))return;
   for(const auto& b:arcs)if(a.edge!=b.edge){
    if(vertical?(q.y>b.v.y+1.||q.bottom()<b.u.y-1.):(q.x>b.v.x+1.||q.right()<b.u.x-1.))continue;
    double dist=1.e5;
    for(int j=0;j<=48;++j){
     auto p=b.point(j/48.);
     dist=std::min(dist,std::max(std::abs(p.x-mid.x)-w*.5,std::abs(p.y-mid.y)-h*.5));
    }
    if(dist<.5)cost+=10.+(.5-dist)*3.;
    cost+=std::max(0.,2.-dist)*.12;
   }
   if(cost<bestCost){mark=q;bestCost=cost;}
  };
  for(int j=0;j<=32;++j){
   const double shift=(j%2?-1:1)*((j+1)/2)*.025;
   if(std::abs(shift)>=bestCost||(!vertical&&std::abs(off)<.01&&available<needed+3.7))break;
   attempt(a.point(.5+shift),std::abs(shift));
  }
  if((mark.w==0.||bestCost>=10.)&&std::abs(off)<.01){
   auto mid=a.point(.5);
   if(vertical){
    attempt({mid.x+w*.5+1.7,mid.y},.5);
    attempt({mid.x-w*.5-1.7,mid.y},.5);
   }else for(double dist:{3.4,6.,7.4}){
    if(dist<5.&&available<needed+1.3)continue;
    attempt({mid.x,mid.y-dist},dist);
    attempt({mid.x,mid.y+dist},dist+.1);
   }
  }
  if(mark.w==0.||bestCost>=10.){
   // Constrained spaces between ranks still need to show every value.
   // Try points close to the same curve before accepting an intersection.
   for(double side:{-1.,1.})for(int j=0;j<=12;++j){
    auto p=a.point(.2+.05*j);
    const double gap=std::abs(.5-.2-.05*j);
    if(vertical)attempt({p.x+side*(w*.5+.9),p.y},2.+gap);
    else attempt({p.x,p.y+side*3.},2.+gap);
   }
  }
  if(mark.w==0.){
   // Use a smaller inset for an individual coefficient in a crowded row.
   font=compact?8.:7.2;w=textW(label,font)+.6;h=compact?3.8:3.25;
   for(int j=0;j<=16;++j){
    const double shift=(j%2?-1.:1.)*((j+1)/2)*.05;
    Pt p=a.point(.5+shift);
    for(double delta:{0.,1.6,-1.6,3.,-3.,4.5,-4.5,6.,-6.}){
     const double cost=std::abs(shift)*4.+std::abs(delta);
     if(cost>=bestCost)continue;
     attempt(vertical?Pt{p.x+delta,p.y}:Pt{p.x,p.y+delta},cost);
    }
   }
  }
  if(mark.w==0.&&allowLeader){
   // A tightly packed rank may need a short leader to a free place in
   // the same gap. Keep a real coefficient, even for an old narrow chart.
   const auto anchor=a.point(.5);
   const double reach=std::min(38.,vertical?f.w:f.h);
   for(double distance=1.;distance<=reach&&distance<bestCost;distance+=.65)
    for(double side:{-distance,distance})for(double step:{0.,-.5,.5,-1.,1.})
     attempt(vertical?Pt{anchor.x+side,anchor.y+step}:Pt{anchor.x+step,anchor.y+side},distance+std::abs(step));
   if(mark.w>0.)s.line(anchor,{mark.x+w*.5,mark.y+h*.5},a.color,.42);
  }
  if(mark.w==0.)return fail(err,L"계수가 다른 선이나 화살표와 겹칩니다. 차트를 넓히거나 계수 표시를 꺼 주세요.");
  marksUsed.push_back(mark);labels.push_back({a.edge,a.color,font});
 }
 // Put every number on top of all strokes, including dashed lines and leaders.
 for(size_t i=0;i<labels.size();++i){
  auto& t=labels[i];s.rect(marksUsed[i],paper);s.text(marksUsed[i],g.edges[t.id].label,t.size,t.color,1,true);
 }
 for(size_t j=0;j<card.size();j++){
  const auto q=card[j];s.rect(q,tint(s.tone(rk[j]),.925),s.tone(rk[j]),.82);
  const bool large=q.h>8.2&&textW(g.names[j],9.5)<q.w-1.5;
  const auto boxH=large?4.5:q.h-.7;
  s.text({q.x+.5,q.y+(q.h-boxH)*.5,q.w-1.,boxH},g.names[j],large?9.5:7.8,ink,1,true);
 }
 if(!tree){
  bool neg=std::any_of(g.edges.begin(),g.edges.end(),[](const Edge& e){return e.w<0.;});
  if(neg||f.w>=68.)s.text({.5,f.h-4.3,f.w-1.,3.2},!neg?L"선이 굵을수록 계수의 절댓값이 큽니다.":f.w>=68.?L"선이 굵을수록 계수의 절댓값이 큽니다. 점선은 음수입니다.":L"점선은 음수입니다.",7.55,muted,1);
 }
 return !s.overflow;
}
// Reflow an older narrow chart without changing the frame stored in the file.
// Preserve every original endpoint and apply the same scale to PDF geometry.
inline bool paths(const Spec& input,const Graph& g,Frame f,Scene& s,Issue& err,bool tree){
 const size_t start=s.items.size();
 const bool over=s.overflow;
 // Enter this branch only if every previous attempt would fail the
 // 15 mm per level guard. Keep previous placements byte-for-byte.
 bool compact=false;
 if(!tree&&option(input,L"orientation")!=L"vertical"&&f.w*1.24<7*15.){
  std::vector<int> ranks;if(!layers(g,ranks,false,err))return false;
  int cols=*std::max_element(ranks.begin(),ranks.end())+1;
  compact=cols<=7&&f.w*1.24<cols*15.;
 }
 for(double scale:{1.,1.08,1.16,1.24}){
  if(compact&&scale!=1.)break;
  Issue reason;
  bool ok=pathLayout(input,g,{f.w*scale,f.h*scale},s,reason,tree,scale>=1.24,compact);
  if(scale==1.)err=reason;
  if(ok){
   for(size_t i=start;i<s.items.size()&&ok;++i)if(s.items[i].shape==Draw::Shape::Text){
    const auto& r=s.items[i].bounds;
    for(size_t j=start;j<i;++j)if(s.items[j].shape==Draw::Shape::Text){
     const auto& q=s.items[j].bounds;
     if(r.x<q.right()&&r.right()>q.x&&r.y<q.bottom()&&r.bottom()>q.y){ok=false;break;}
    }
   }
   if(!ok&&scale==1.)fail(err,L"경로의 숫자와 이름이 겹칩니다. 도표 크기를 늘려 주세요.");
  }
  if(ok){
   if(scale!=1.){
    auto point=[&](Pt& p){p.x/=scale;p.y/=scale;};
    for(size_t i=start;i<s.items.size();++i){
     auto& d=s.items[i];auto& r=d.bounds;
     r.x/=scale;r.y/=scale;r.w/=scale;r.h/=scale;
     d.stroke/=scale;d.pt/=scale;point(d.p0);point(d.p1);
     for(auto& n:d.nodes){point(n.end);point(n.c1);point(n.c2);}
    }
   }
   err={};return true;
  }
  s.items.resize(start);s.overflow=over;
 }
 if(compact){
  // A size in the panel includes both the default and user-set padding.
  const auto raw=parseNumber(option(input,L"padding_mm"));
  const double inset=2.*(1.+(raw?raw.value:0.));
  for(int width:{150,170,200,240,280}){
   Scene trial(s.mode);Issue reason;
   if(width<=f.w+inset||!pathLayout(input,g,{width-inset,f.h},trial,reason,false,false))continue;
   if(std::any_of(trial.items.begin(),trial.items.end(),[](const Draw& d){return d.shape==Draw::Shape::Text&&d.pt<7.5;}))continue;
   return fail(err,L"모양에서 너비를 "+std::to_wstring(width)+L"mm로 늘리거나 차트를 나누세요.");
  }
  return fail(err,L"모양에서 크기를 늘리거나 차트를 나누세요.");
 }
 return false;
}
} // impl

inline bool build(const Spec&sp,Frame f,Scene&s,Issue&err){
 if(!std::isfinite(f.w)||!std::isfinite(f.h)||f.w<38.||f.h<26.)return fail(err,L"이 그림에는 가로 38mm, 세로 26mm 이상이 필요합니다.");
 if(sp.kind==Kind::WordCloud)return impl::words(sp,f,s,err);
 if(sp.kind!=Kind::Sankey&&sp.kind!=Kind::Network&&sp.kind!=Kind::Chord&&sp.kind!=Kind::DecisionTree&&sp.kind!=Kind::PathDiagram)return fail(err,L"이 차트는 흐름·네트워크 유형이 아닙니다.");
 impl::Graph g;if(!impl::graph(sp,g,err))return false;
 if(sp.kind==Kind::Sankey)return impl::sankey(sp,g,f,s,err);
 if(sp.kind==Kind::Network||sp.kind==Kind::Chord)return impl::circular(sp,g,f,s,err,sp.kind==Kind::Chord);
 if(sp.kind==Kind::DecisionTree)return impl::decisionRender(sp,g,f,s,err);
 return impl::paths(sp,g,f,s,err,false);
}
} // namespace SocialPlot::NetworkFlow
