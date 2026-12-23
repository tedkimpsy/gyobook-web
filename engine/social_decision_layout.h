#pragma once
// Included in SocialPlot::NetworkFlow::impl after layers() and textW().
// All dimensions other than type sizes and stroke widths are millimetres.
namespace decision {
struct Node{
 std::vector<size_t> children;
 std::wstring condition;
 std::vector<std::wstring> label,answer;
 Rect box{};
 double span=0.,divider=0.;
 int leaves=0,marker=0;
 std::wstring markerLabel;
};
// Minimise broken words first, then balance the lines. A single long Korean
// word may still split between syllables, never before final punctuation.
inline std::vector<std::wstring> lines(const std::wstring& str,double w,double pt){
 const int n=int(str.size());
 std::vector<double> cost(n+1,1.e12);cost[n]=0.;
 std::vector<int> cut(n+1,n);
 for(int i=n-1;i>=0;--i){
  if(str[i]==L' '){cost[i]=cost[i+1];cut[i]=i+1;continue;}
  for(int j=i+1;j<=n;++j){
   if(str[j-1]>=0xd800&&str[j-1]<=0xdbff)continue;
   const double used=textW(str.substr(i,j-i),pt);
   if(used>w)break;
   if(str[j-1]==L' ')continue;
   if(j<n&&std::wstring_view(L"?!,.:;)]}’”%").find(str[j])!=std::wstring_view::npos)continue;
   const bool split=j<n&&str[j]!=L' ';
   const double gap=1.-used/w,score=cost[j]+1.+gap*gap+(split?15.:0.);
   if(score<cost[i]){cost[i]=score;cut[i]=j;}
  }
 }
 std::vector<std::wstring> out;
 if(cost[0]>=1.e12)return out;
 for(int i=0;i<n;i=cut[i])if(str[i]!=L' ')out.push_back(str.substr(i,cut[i]-i));
 return out;
}
struct Layout{
 std::vector<Node> v;
 std::vector<int> level;
 size_t root=0,hot=size_t(-1);
 int depth=0;
 double font=9.5,branchPt=8.4,line=4.5,sub=4.,height=0.;
 bool vertical=false,outline=false;
 // Route in chart coordinates. Endpoints use the two card sides which
 // are perpendicular to the tree, leaving both parent and child ports free.
 using Route=std::vector<Pt>;
 std::vector<std::pair<size_t,size_t>> jumps;
 std::vector<Route> routes;
 static double distance(Pt a,Pt b){return std::abs(a.x-b.x)+std::abs(a.y-b.y);}
 bool markers=false;
 // The identifier belongs to the destination question. Sources that point
 // to the same question share its number, irrespective of input row order.
 void numberTargets(size_t i,int& count){
  auto& node=v[i];
  if(node.marker<0){
   node.marker=++count;
   node.markerLabel=std::to_wstring(node.marker)+L"번 질문";
  }
  for(auto j:node.children)numberTargets(j,count);
 }
 static constexpr double badgeRoom=5.9;
 double markerPt()const{return std::clamp(branchPt,7.5,8.35);}
 void mark(Scene& s,const Node& node,Rect& card,bool first)const{
  const bool destination=!node.children.empty();
  constexpr int palette[]={0x175e77,0x664c89,0x865321,0x27654b,0x854763};
  const int color=palette[(node.marker-1)%5];
  const double w=std::min(card.w-1.9,textW(node.markerLabel,markerPt())+4.6);
  Rect badge{card.x+(card.w-w)*.5,destination?card.y+1.05:card.bottom()-5.65,w,4.60};
  if(first)s.rect(badge,paper);
  else s.rect(badge,destination?color:paper,color,.75);
  s.text(badge,node.markerLabel,markerPt(),first?0x145753:destination?paper:color,1,true);
  if(destination)card.y+=badgeRoom;
  card.h-=badgeRoom;
 }
 bool routeAll(Frame f){
  if(markers)return true;
  if(jumps.empty())return true;
  auto attempt=[&](bool preferClear){
   if(buildRoutes(f,preferClear))return true;
   if(jumps.size()==1)return false;
   std::reverse(jumps.begin(),jumps.end());
   const bool ok=buildRoutes(f,preferClear);
   std::reverse(jumps.begin(),jumps.end());
   if(ok)std::reverse(routes.begin(),routes.end());
   return ok;
  };
  // With several returns the first route may block the only passage for
  // the next. Keep the shorter routing as a second choice.
  return attempt(true)||(jumps.size()>1&&attempt(false));
 }
 bool buildRoutes(Frame f,bool preferClear){
  routes.clear();
  std::vector<std::pair<Pt,Pt>> wires;
  branches([&](Pt a,Pt b){if(distance(a,b)>.001)wires.push_back({a,b});});
  std::vector<int> used(v.size(),0),count(v.size(),0);
  for(auto j:jumps)++count[j.second];
  for(auto jump:jumps){
   auto from=v[jump.first].box,to=v[jump.second].box;
   // Center a straight return between aligned cards. Stagger its port only
   // when another returning leaf shares the same lane.
   auto center=[&](Rect q){return vertical?q.y+q.h*.5:q.x+q.w*.5;};
   const bool shared=!preferClear?jumps.size()>1:std::any_of(jumps.begin(),jumps.end(),[&](auto j){
    return j.first!=jump.first&&std::abs(center(v[j.first].box)-center(from))<6;
   });
   const double offset=shared?((routes.size()%2)?2.9:-2.9):0.;
   double idx=used[jump.second]++-(count[jump.second]-1)*.5;
   const double pitch=std::min(6.2,((vertical?to.h:to.w)-2.)/count[jump.second]);
   if(count[jump.second]>1&&pitch<5.2)return false;
   std::vector<double> X{1.4,f.w-1.4},Y{1.4,f.h-1.4};
   auto port=[&](Rect q,int sign,double off,double extend){
    if(vertical)return Pt{(sign>0?q.right():q.x)+sign*extend,q.y+q.h*.5+off};
    return Pt{q.x+q.w*.5+off,(sign>0?q.bottom():q.y)+sign*extend};
   };
   for(auto& previous:routes)for(auto p:previous){
    X.insert(X.end(),{p.x-5.,p.x+5.});Y.insert(Y.end(),{p.y-5.,p.y+5.});
   }
   for(auto& a:v){
    auto q=a.box;
    X.insert(X.end(),{q.x-3.6,q.right()+3.6});
    Y.insert(Y.end(),{q.y-3.6,q.bottom()+3.6});
   }
   for(int sign:{-1,1})for(auto p:{port(from,sign,offset,5.2),port(to,sign,pitch*idx,5.9)}){
    X.push_back(p.x);Y.push_back(p.y);
   }
   auto clean=[](std::vector<double>& a,double bound){
    std::sort(a.begin(),a.end());
    a.erase(std::remove_if(a.begin(),a.end(),[=](double x){return x<.7||x>bound-.7;}),a.end());
    a.erase(std::unique(a.begin(),a.end(),[](double x,double y){return std::abs(x-y)<1.e-5;}),a.end());
   };
   clean(X,f.w);clean(Y,f.h);
   int nx=int(X.size()),ny=int(Y.size()),n=nx*ny;
   auto at=[&](Pt p){
    int x=int(std::lower_bound(X.begin(),X.end(),p.x-.0001)-X.begin());
    int y=int(std::lower_bound(Y.begin(),Y.end(),p.y-.0001)-Y.begin());
    return (x==nx||y==ny||std::abs(X[x]-p.x)+std::abs(Y[y]-p.y)>.001)?-1:x+y*nx;
   };
   auto point=[&](int i){return Pt{X[i%nx],Y[(i%n)/nx]};};
   auto clear=[&](double l,double r,double t,double u){
    for(auto& other:routes)for(size_t k=1;k<other.size();++k){
     auto p=other[k-1],q=other[k];
     // Leave room for rounded corners, the source dot and the arrowhead.
     const double gap=preferClear?4.99:4.8;
     if(r<std::min(p.x,q.x)-gap||l>std::max(p.x,q.x)+gap||u<std::min(p.y,q.y)-gap||t>std::max(p.y,q.y)+gap)continue;
     return false;
    }
    return true;
   };
   auto access=[&](Pt a,Pt b){return clear(std::min(a.x,b.x),std::max(a.x,b.x),std::min(a.y,b.y),std::max(a.y,b.y));};
   auto cost=[&](Pt a,Pt b){
    const double l=std::min(a.x,b.x),r=std::max(a.x,b.x),t=std::min(a.y,b.y),u=std::max(a.y,b.y);
    for(auto& node:v){
     auto q=node.box;
     if(r>q.x-3.45&&l<q.right()+3.45&&u>q.y-3.45&&t<q.bottom()+3.45)return 1.e9;
    }
    if(!clear(l,r,t,u))return 1.e9;
    double value=distance(a,b);
    for(auto& wire:wires){
     auto p=wire.first,q=wire.second;
     const double inset=preferClear?3.45:2.5;
     if(r<std::min(p.x,q.x)-inset||l>std::max(p.x,q.x)+inset||u<std::min(p.y,q.y)-inset||t>std::max(p.y,q.y)+inset)continue;
     if((l==r)==(p.x==q.x))value+=(preferClear?245.:145.);
     else if(r>=std::min(p.x,q.x)&&l<=std::max(p.x,q.x)&&u>=std::min(p.y,q.y)&&t<=std::max(p.y,q.y))value+=(preferClear?220.:43.);
    }
    return value;
   };
   // The two states per grid point distinguish horizontal and vertical
   // arrival. A bend penalty prefers long, legible runs over stair steps.
   using Q=std::pair<double,int>;
   std::priority_queue<Q,std::vector<Q>,std::greater<Q>> queue;
   std::vector<double> dist(2*n,1.e8),price(2*n,-1.);
   std::vector<int> prev(2*n,-1);
   int dir=vertical?0:1;
   for(int sign:{-1,1}){
    int pos=at(port(from,sign,offset,5.2));if(pos<0)continue;
    if(!access(port(from,sign,offset,0.),point(pos)))continue;
    int id=pos+n*dir;dist[id]=0.;prev[id]=sign==-1?-1:-2;queue.push({0.,id});
   }
   while(!queue.empty()){
    auto [d,j]=queue.top();queue.pop();if(d>dist[j])continue;
    int i=j%n,x=i%nx,y=i/nx;
    for(int b:{x>0?i-1:-1,x+1<nx?i+1:-1,y>0?i-nx:-1,y+1<ny?i+nx:-1}){
     if(b<0)continue;
     int axis=std::abs(b-i)==1?0:1,id=b+n*axis;
     if(prev[j]<0&&axis==dir){
      const double step=vertical?point(b).x-point(i).x:point(b).y-point(i).y;
      if((prev[j]==-1?-1.:1.)*step<0.)continue;
     }
     const double start=d+(axis==j/n?0.:5.8);
     if(start+.00001>=dist[id])continue;
     // The same grid edge is reachable from either end and both turn states.
     // Its obstacle and crossing costs depend only on the segment.
     double& edge=price[std::min(i,b)+axis*n];
     if(edge<0.)edge=cost(point(i),point(b));
     const double nd=start+edge;
     if(nd+.00001<dist[id]){dist[id]=nd;prev[id]=j;queue.push({nd,id});}
    }
   }
   double best=1.e7;int last=-1,side=0;
   for(int sign:{-1,1}){
    int pos=at(port(to,sign,pitch*idx,5.9));if(pos<0)continue;
    if(!access(port(to,sign,pitch*idx,0.),point(pos)))continue;
    for(int axis:{0,1}){
     int j=pos+axis*n;
     if(axis==dir&&prev[j]>=0){
      auto prior=point(prev[j]),here=point(j);
      if(sign*(vertical?prior.x-here.x:prior.y-here.y)<0.)continue;
     }
     double value=dist[j]+(axis==dir?0.:5.8);
     if(value<best){best=value;last=j;side=sign;}
    }
   }
   if(last<0)return false;
   Route reversed{port(to,side,pitch*idx,.16)};
   while(last>=0){reversed.push_back(point(last));last=prev[last];}
   reversed.push_back(port(from,last==-1?-1:1,offset,.84));
   Route route;
   for(auto it=reversed.rbegin();it!=reversed.rend();++it){
    if(route.size()>=2){
     auto a=route[route.size()-2],b=route.back();
     if((a.x==b.x&&b.x==it->x)||(a.y==b.y&&b.y==it->y))route.pop_back();
    }
    route.push_back(*it);
   }
   if(route.size()<2)return false;
   // A fixed port extension can leave a tiny U turn in a tight aisle.
   // Trim only the stub, never the arrowhead or the reserved clearance.
   auto across=[&](Pt p){return vertical?p.y:p.x;};
   auto along=[&](Pt p){return vertical?p.x:p.y;};
   auto trim=[&](double minimum){
    if(route.size()<6)return;
    auto a=route[0],b=route[1],c=route[2],d=route[3];
    if(distance(c,d)>=3.5)return;
    Pt elbow=vertical?Pt{d.x,a.y}:Pt{a.x,d.y};
    if(distance(a,elbow)<minimum||(along(a)-along(elbow))*(along(b)-along(elbow))>0.)return;
    if(distance(elbow,route[4])<3.5||cost(elbow,d)>distance(elbow,d)+.001)return;
    route[1]=elbow;route.erase(route.begin()+2,route.begin()+4);
   };
   if(route.size()>=6){
    trim(2.7);
    std::reverse(route.begin(),route.end());trim(3.4);std::reverse(route.begin(),route.end());
   }
   // On aligned cards a staggered source is redundant if the center is free.
   if(route.size()==4&&distance(route[1],route[2])<3.5&&std::abs(across(route.back())-center(from))<.001){
    const int sign=along(route[1])>along(route.front())?1:-1;
    auto start=port(from,sign,0.,.84),end=route.back();
    auto outer=port(from,sign,0.,3.6),entry=port(to,-sign,pitch*idx,3.6);
    if((along(end)-along(start))*sign>7.2&&(along(end)-along(route[2]))*sign>0.&&
       access(start,end)&&cost(outer,entry)<=distance(outer,entry)+.001)
     route={start,end};
   }
   routes.push_back(std::move(route));
  }
  return true;
 }
 void returnArrows(Scene& s)const{
  constexpr int tones[]={0xae471f,0x5d4ca0,0x1c638d,0x854363};
  size_t index=0;
  for(auto& r:routes){
   const int color=tones[index++%4];
   auto p=r.front(),tip=r.back(),before=r[r.size()-2];
   auto towards=[](Pt a,Pt b,double len){
    double t=len/std::max(.001,distance(a,b));
    return Pt{a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t};
   };
   double length=std::min(2.35,distance(tip,before)*.82);
   auto base=towards(tip,before,length);
   std::vector<Step> path{Step::move(p)};
   for(size_t j=1;j+1<r.size();j++){
    auto a=r[j-1],b=r[j],c=j+2==r.size()?base:r[j+1];
    const double radius=std::min({1.35,distance(a,b)*.45,distance(b,c)*.45});
    path.push_back(Step::line(towards(b,a,radius)));
    path.push_back(Step::cubic(b,b,towards(b,c,radius)));
   }
   path.push_back(Step::line(towards(tip,before,length*.72)));
   s.path(path,-1,paper,3.85);s.path(std::move(path),-1,color,1.23);
   s.ellipse({p.x-.82,p.y-.82,1.64,1.64},color);
   auto left=base,right=base;
   if(vertical){left.y-=1.08;right.y+=1.08;}else{left.x-=1.08;right.x+=1.08;}
   s.polygon({tip,left,right},color);
  }
 }
 bool prepare(const Spec& input,const Graph& g){
  Issue err;if(!layers(g,level,true,err)||level.empty())return false;
  root=std::find(level.begin(),level.end(),0)-level.begin();
  depth=1+*std::max_element(level.begin(),level.end());
  v.resize(g.names.size());
  auto focused=option(input,L"wizard_focus");
  if(!focused.empty())for(size_t i=0;i<g.names.size();i++)if(g.names[i]==focused)hot=i;
  for(auto& e:g.edges){
   v[e.a].children.push_back(e.b);
   if(showValue(input))v[e.b].condition=e.label;
  }
  vertical=option(input,L"orientation")==L"vertical";
  if(option(input,L"rejoin")==L"yes"){
   for(const auto& row:input.rows){
    if(row.size()!=4)return false;
    if(row[3].empty())continue;
    size_t from=std::find(g.names.begin(),g.names.end(),row[1])-g.names.begin();
    size_t to=std::find(g.names.begin(),g.names.end(),row[3])-g.names.begin();
    if(from>=v.size()||to>=v.size()||!v[from].children.empty()||v[to].children.empty())return false;
    jumps.push_back({from,to});
   }
  }
  markers=!jumps.empty()&&option(input,L"return_style")==L"markers";
  if(markers){
   for(auto jump:jumps)v[jump.second].marker=-1;
   int count=0;numberTargets(root,count);
   for(auto jump:jumps){
    auto& source=v[jump.first];source.marker=v[jump.second].marker;
    source.markerLabel=std::to_wstring(source.marker)+L"번으로";
   }
  }
  leaves(root);return true;
 }
 int leaves(size_t i){
  Node& a=v[i];for(size_t j:a.children)a.leaves+=leaves(j);
  return a.leaves=std::max(1,a.leaves);
 }
 double measure(size_t i,double gap){
  Node& a=v[i];double span=0.,divider=0.;
  for(auto j:a.children){if(span)span+=gap;span+=measure(j,gap);}
  return a.span=std::max(span,vertical?a.box.w:a.box.h);
 }
 void position(size_t i,double at,double gap){
  Node& a=v[i];double centre=at+a.span*.5;
  double content=0.;for(auto j:a.children){if(content)content+=gap;content+=v[j].span;}
  double next=at+(a.span-content)*.5;
  for(auto j:a.children){position(j,next,gap);next+=v[j].span+gap;}
  if(vertical)a.box.x=centre-a.box.w*.5;
  else a.box.y=centre-a.box.h*.5;
 }
 void stack(size_t i,double& y,double gap){
  v[i].box.y=y;y+=v[i].box.h+gap;
  for(auto j:v[i].children)stack(j,y,gap);
 }
 bool fit(const Graph& g,Frame f,double scale,double extra,bool folded,bool compact=false,double columnGap=12.25){
  outline=folded;font=scale;branchPt=std::max(7.5,font-.85);line=font*.472;sub=branchPt*.467;
  const bool noWires=jumps.empty()||markers;
  const double margin=noWires?1.8:vertical?(f.w>=100.?11.:7.5):5.2;
  const double top=noWires?1.8:11.;
  const double gap=(noWires?std::min(4.,font*.37):(!vertical&&jumps.size()>1?14.2:columnGap))+extra*.18;
  const double W=f.w-2.*margin;
  const double step=outline?std::min(6.,(W-30.)/depth):0.;
  const double aisle=(!noWires?((vertical||W>100.)?14.25:11.5):vertical?7.:(depth>=4&&W<82.?3.0:std::clamp(W*.055,4.,9.)))+extra*.42;
  const double unit=vertical?(W+gap)/v[root].leaves:(W+aisle)/depth;
  if(!outline&&unit-(vertical?gap:aisle)<font*(compact?1.38:1.55))return false;
  if(outline&&step<3.)return false;
  std::vector<double> band(depth,0.);
  for(size_t i=0;i<v.size();++i){
   Node& node=v[i];auto& q=node.box;
   q.w=outline?W-level[i]*step:vertical?std::min(65.,node.leaves*unit-gap):unit-aisle;
   q.x=margin+level[i]*(outline?step:unit);
   const double inner=q.w-(q.w<17.?1.5:q.w<23.?2.:3.4);node.divider=0.;
   node.label=lines(g.names[i],inner,font);
   node.answer=lines(node.condition,inner,branchPt);
   if(node.label.empty()||(!node.condition.empty()&&node.answer.empty()))return false;
   if(!outline&&(node.label.size()>(compact?7:4)||node.answer.size()>(compact?6:3)))return false;
   if(!outline&&font>7.5){
    auto broken=[](const std::wstring& raw,const std::vector<std::wstring>& parts){
     size_t pos=0;
     for(auto& part:parts){pos=raw.find(part,pos);if(pos==std::wstring::npos)return true;pos+=part.size();if(pos<raw.size()&&raw[pos]!=L' ')return true;}
     return false;
    };
    if(broken(g.names[i],node.label)||broken(node.condition,node.answer))return false;
   }
   q.h=(outline?2.5:compact?2.8:4.5)+node.label.size()*line+(node.answer.empty()?0.:node.answer.size()*sub+1.5);
   if(outline&&!node.answer.empty()&&q.w>=45.){
    const double cut=q.w*.40;
    auto condition=lines(node.condition,cut-2.2,branchPt),label=lines(g.names[i],q.w-cut-2.2,font);
    const double pairH=2.6+std::max(label.size()*line,condition.size()*sub);
    if(!condition.empty()&&!label.empty()&&pairH<q.h){
     node.divider=cut;node.answer=std::move(condition);node.label=std::move(label);q.h=pairH;
    }
   }
   if(!outline)q.h=std::max(q.h,compact?10.:i==root?13.5:12.);
   if(node.marker){
    if(textW(node.markerLabel,markerPt())+2.65>q.w)return false;
    q.h+=badgeRoom;
   }
   band[level[i]]=std::max(band[level[i]],q.h);
  }
  if(outline){
   double y=top;stack(root,y,1.7);height=y-1.7+margin;
  }else{
   double span=measure(root,gap);
   if(vertical){
    if(span>W+.001)return false;
    position(root,margin+(W-span)*.5,gap);
    double y=top;
    for(int k=0;k<depth;++k){
     for(size_t j=0;j<v.size();++j)if(level[j]==k)v[j].box.y=y+(band[k]-v[j].box.h)*.5;
     y+=band[k]+aisle;
    }
    height=y-aisle+top;
   }else{
    position(root,top,gap);height=span+2.*top;
   }
  }
  if(height>f.h+.001)return false;
  for(auto& n:v)n.box.y+=.5*(f.h-height);
  return true;
 }
 bool arrange(const Spec& input,const Graph& g,Frame f){
  if(!prepare(input,g))return false;
  const bool strict=option(input,L"wizard")==L"v1"||option(input,L"rejoin")==L"yes";
  for(bool folded:{false,true}){
   if(folded&&strict){
    for(double size:{8.5,8.,7.5})if(fit(g,f,size,spaceMm(input,0.),false,true)&&routeAll(f))return true;
    break;
   }
   for(double size:{9.5,9.,8.5,8.,7.5}){
    // Before forcing a Korean word across two lines, borrow space between
    // sibling cards. Keep the return path in the outer aisle and reject
    // any alternative which fails the same wire clearance checks.
    if(size==7.5&&!folded&&vertical&&!markers&&jumps.size()==1&&v[root].leaves>2){
     for(double space:{7.5,4.})for(double pt:{9.,8.5,8.})
      if(fit(g,f,pt,spaceMm(input,0.),false,false,space)&&routeAll(f))return true;
    }
    if(fit(g,f,size,spaceMm(input,0.),folded)&&routeAll(f))return true;
   }
  }
  return false;
 }
 template<class Emit> void branches(Emit seg)const{
  for(auto& a:v)if(!a.children.empty()){
   const auto q=a.box;
   if(outline){
    const double x=v[a.children.front()].box.x-3.;
    for(auto j:a.children){auto b=v[j].box;seg({x,b.y+b.h*.5},{b.x,b.y+b.h*.5});}
    auto last=v[a.children.back()].box;seg({x,q.bottom()},{x,last.y+last.h*.5});continue;
   }
   if(vertical){
    double y=1.e8;
    for(auto j:a.children)y=std::min(y,v[j].box.y);
    y-=3.5;
    const double x=q.x+q.w*.5;seg({x,q.bottom()},{x,y});
    double left=x,right=x;
    for(auto j:a.children){auto b=v[j].box;double u=b.x+b.w*.5;left=std::min(left,u);right=std::max(right,u);seg({u,y},{u,b.y});}
    seg({left,y},{right,y});
   }else{
    const double y=q.y+q.h*.5,x=(q.right()+v[a.children.front()].box.x)*.5;
    seg({q.right(),y},{x,y});
    double top=y,bot=y;
    for(auto j:a.children){auto b=v[j].box;double u=b.y+b.h*.5;top=std::min(top,u);bot=std::max(bot,u);seg({x,u},{b.x,u});}
    seg({x,top},{x,bot});
   }
  }
 }
 void paint(Scene& s)const{
  const int teal=0x145753,navy=0x1b3346,link=0x719493;
  auto seg=[&](Pt a,Pt b){if(std::abs(a.x-b.x)+std::abs(a.y-b.y)>.001)s.line(a,b,link,.94);};
  branches(seg);
  returnArrows(s);
  for(size_t i=0;i<v.size();++i){
   auto& node=v[i];auto q=node.box;
   const bool first=i==root,ask=!node.children.empty();
   if(i==hot)s.rect(q,first?0x134b72:0xe3f3ff,0x125b97,2.3);
   else s.rect(q,first?teal:ask?0xe5f3f0:paper,first?teal:ask?0x4a9087:0x9bafbf,ask?.85:.65);
   if(node.marker)mark(s,node,q,first);
   if(node.divider>0.){
    const double x=q.x+node.divider;
    s.line({x,q.y+1.1},{x,q.bottom()-1.1},ask?0xb6d5cf:0xd7e3e6,.55);
    double y=q.y+(q.h-node.answer.size()*sub)*.5;
    for(auto& t:node.answer){s.text({q.x+.5,y,node.divider-1.,sub},t,branchPt,teal,1,true);y+=sub;}
    y=q.y+(q.h-node.label.size()*line)*.5;
    for(auto& t:node.label){s.text({x+.5,y,q.w-node.divider-1.,line},t,font,first?paper:navy,1,true);y+=line;}
    continue;
   }
   // The divider is the boundary between two independently centered text
   // groups. A wrapped question keeps the same center as a one-line one.
   const double answerH=node.answer.size()*sub,labelH=node.label.size()*line;
   double y=q.y+(q.h-labelH)*.5;
   if(answerH>0.){
    const double divider=q.y+(q.h-answerH-labelH-1.5)*.5+answerH+.6;
    y=q.y+(divider-q.y-answerH)*.5;
    for(auto& t:node.answer){s.text({q.x+.7,y,q.w-1.4,sub},t,branchPt,teal,1,true);y+=sub;}
    s.line({q.x+2.,divider},{q.right()-2.,divider},ask?0xb6d5cf:0xd7e3e6,.55);
    y=divider+(q.bottom()-divider-labelH)*.5;
   }
   for(auto& t:node.label){s.text({q.x+.7,y,q.w-1.4,line},t,font,first?paper:navy,1,true);y+=line;}
  }
 }
};
}
inline double decisionHeight(const Spec& s,double width){
 Graph g;Issue err;decision::Layout layout;
 if(!graph(s,g,err))return 96.;
 auto p=parseNumber(option(s,L"padding_mm"));
 const double pad=2.*(1.+(p?p.value:0.));
 const double header=s.title.empty()?0.:10.75;
 if(!layout.arrange(s,g,{width-pad,239.-pad-header}))return option(s,L"wizard")==L"v1"||option(s,L"rejoin")==L"yes"?239.:96.;
 return std::ceil(std::max(34.,layout.height+header+pad));
}
inline bool paths(const Spec&,const Graph&,Frame,Scene&,Issue&,bool);
inline bool decisionRender(const Spec& s,const Graph& g,Frame f,Scene& out,Issue& err){
 decision::Layout layout;
 if(!layout.arrange(s,g,f)){
  if(option(s,L"wizard")!=L"v1"&&option(s,L"rejoin")!=L"yes")return paths(s,g,f,out,err,true);
  std::vector<int> ranks;if(!layers(g,ranks,true,err))return false;
  return fail(err,option(s,L"orientation")==L"vertical"
   ?L"세로형 나무의 가지가 겹칩니다. 본문 폭을 넓히거나 가로형을 선택하고, 긴 질문은 줄여 주세요."
   :L"가로형 나무의 단계가 들어가지 않습니다. 차트 폭과 높이를 늘리거나 세로형을 선택해 주세요.");
 }
 layout.paint(out);return !out.overflow;
}
