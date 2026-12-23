#pragma once
#include "social_compare_common.h"

namespace SocialPlot::Composition {
using namespace CompareTools;
struct Part {std::wstring name;double value=0.;size_t row=0;};
inline bool parts(const Spec&s,std::vector<Part>&v,double&sum,Issue&e){
 if(s.rows.empty())return fail(e,L"구성비를 그리려면 항목이 필요합니다.");
 if(s.rows.size()>8&&s.kind!=Kind::Treemap)
  return fail(e,L"색과 무늬를 구분할 수 있도록 한 차트에 항목을 8개까지 넣을 수 있습니다.");
 if(s.rows.size()>36)
  return fail(e,L"한 트리맵에 항목을 36개까지 넣을 수 있습니다.");
 std::map<std::wstring,bool> used;
 for(size_t i=0;i<s.rows.size();i++){
  if(s.rows[i].size()!=2)return fail(e,L"항목 이름과 값을 입력해 주세요.",int(i));
  Part norm;norm.row=i;
  if(!titleCell(s,i,0,norm.name,e)||!sample(s,i,1,norm.value,e,true))return false;
  if(!used.emplace(norm.name,true).second)return fail(e,L"같은 이름이 두 번 입력되었습니다.",int(i),0);
  sum+=norm.value;v.push_back(std::move(norm));
 }
 if(!(sum>0.))return fail(e,L"합계가 0이면 구성비를 계산할 수 없습니다. 0보다 큰 값을 한 개 이상 입력해 주세요.");
 return true;
}
inline std::wstring displayValue(const Spec&s,double value,double sum){
 const auto mode=quantityMode(s);
 if(mode==L"amount")return format(value);
 if(mode==L"percent")return percent(value/sum*100.);
 return format(value)+L"  ·  "+percent(value/sum*100.);
}
// Very light grayscale slices need black labels. Keep the first three
// comparison tones dark enough for bold white type in the common 3-part case.
inline int partTone(const Scene& d,size_t i){
 constexpr int mono[]={0x202020,0x494949,0x727272,0x9a9a9a,0xb5b5b5,0xd6d6d6,0x383838,0x828282};
 return d.mode==Mode::Mono?mono[i%8]:d.tone(i);
}
inline int partToneForSpec(const Spec&s,const Scene&d,size_t i){
 if(s.kind==Kind::Waffle&&option(s,L"waffle_unit")==L"documents"&&d.mode==Mode::Color&&i<2)
  return i==0?0x83c1b4:0x263b61;
 return partTone(d,i);
}
inline bool sideLegend(const Spec&s,Scene& d,Rect r,const std::vector<Part>& parts,double sum,Issue& e,const std::vector<bool>& printed={},bool patterned=true){
 const bool labels=labelMode(s)!=L"none";
 // With enough width, give every slice its own aligned, named row. The
 // figures stay readable for tiny (including zero) slices and B/W copies.
 if(labels&&r.w>=51.&&r.h>=14.+parts.size()*6.7){
  const auto qm=quantityMode(s);
  const bool showQuantity=qm!=L"percent",showPercent=qm!=L"amount";
  const double pt=r.w>64.?9.1:8.35;
  const double qpt=pt-.05;
  double qa=showQuantity?9.:0.,qb=showPercent?11.:0.,nw=9.;
  for(const auto& q:parts){
   if(showQuantity)qa=std::max(qa,widthOf(format(q.value),qpt)+2.45);
   if(showPercent)qb=std::max(qb,widthOf(percent(q.value/sum*100.),qpt)+2.45);
   nw=std::max(nw,widthOf(q.name,pt)+1.3);
  }
  if(showQuantity)qa=std::max(qa,widthOf(format(sum),qpt)+2.);
  const double textWidth=r.w-qa-qb-15.;
  const double rowH=std::clamp((r.h-13.5)/parts.size(),6.7,11.5);
  const double high=13.5+rowH*parts.size(),tx=r.x+2.1;
  const double col2=r.right()-qb-1.8,col1=col2-qa-(showPercent?4.5:.4);
  auto make=[&](double x,double y,double w,double h,std::wstring content,double size,int c,int align=0,bool bold=false){
   d.text({x,y,w,h},std::move(content),size,c,align,bold);
  };
  if(textWidth>=nw&&col1>tx+10.){
   double y=r.y+(r.h-high)*.5;
   const int hi=d.mode==Mode::Mono?0xf1f1f1:0xeff4f5,guide=d.mode==Mode::Mono?0xbababa:0xd1dcdf;
   d.rect({r.x,y,r.w,6.7},hi);
   make(tx,y,10.,6.7,L"항목",8.25,muted,0,true);
   if(showQuantity)make(col1,y,qa,6.7,s.kind==Kind::Waffle&&option(s,L"waffle_unit")==L"documents"?L"건수":L"값",8.,muted,2,true);
   if(showPercent)make(col2,y,qb,6.7,L"비율",8.,muted,2,true);
   y+=6.7;
   for(size_t i=0;i<parts.size();i++){
    const auto& q=parts[i];
    d.rect({tx,y+rowH*.5-1.25,3.0,2.5},partToneForSpec(s,d,i),-1,.0,patterned&&i%2?Pattern::Diagonal:Pattern::Solid);
    make(tx+4.95,y,textWidth,rowH,q.name,pt,ink);
    if(showQuantity)make(col1,y,qa,rowH,format(q.value),qpt,ink,2,true);
    if(showPercent)make(col2,y,qb,rowH,percent(q.value/sum*100.),qpt,muted,2);
    y+=rowH;d.line({r.x,y},{r.right(),y},i+1==parts.size()?axis:guide,i+1==parts.size()?.63:.38);
   }
   make(tx,y,10.,6.8,L"합계",8.4,ink,0,true);
   if(showQuantity)make(col1,y,qa,6.8,format(sum),qpt,ink,2,true);
   if(showPercent)make(col2,y,qb,6.8,L"100%",qpt,ink,2,true);
   return true;
  }
 }
 double numberWidth=0.;
 for(const auto& p:parts){
  const auto cap=labels?displayValue(s,p.value,sum):L"";
  numberWidth=std::max(numberWidth,widthOf(cap,8.0)+1.2);
 }
 const double num=labels?std::clamp(numberWidth,12.,std::max(12.,std::min(27.,r.w*.51))):0.;
 double namesWidth=0.;
 for(const auto& q:parts)namesWidth=std::max(namesWidth,widthOf(q.name,8.60)+1.1);
 const double fit=std::min(r.w,5.7+namesWidth+num+(labels?5.1:0.));
 r.x+=std::min(6.,(r.w-fit)*.30);r.w=fit;
 // Keep keys together instead of stretching two short rows over the entire
 // chart. Longer names/values get the exact extra line only where needed.
 const auto valueAt=[&](size_t i){return labels&&(printed.size()<=i||!printed[i])?displayValue(s,parts[i].value,sum):L"";};
 std::vector<double> heights;double total=0.;
 for(size_t i=0;i<parts.size();i++){
  const auto countA=lines(parts[i].name,r.w-num-6.15,8.6).size();
  const auto countB=lines(valueAt(i),std::max(1.,num-.45),8.0).size();
  const double h=std::max({5.55,countA*4.33+1.05,countB*4.10+1.05});
  heights.push_back(h);total+=h;
 }
 if(total>r.h+.01)return fail(e,L"범례에 모든 항목을 표시하려면 도표 높이를 늘려 주세요.");
 double y=r.y+(r.h-total)*.5;
 for(size_t i=0;i<parts.size();i++){
  const auto& p=parts[i];const double cell=heights[i];
  d.rect({r.x,y+cell*.5-1.18,3.8,2.36},partTone(d,i),axis,.40,patterned&&i%2?Pattern::Diagonal:Pattern::Solid);
  const auto value=valueAt(i);
  if(!label(d,{r.x+5.6,y,r.w-num-5.7,cell},p.name,8.60,ink))
   return fail(e,L"범례의 항목 이름을 표시하려면 도표 높이 또는 너비를 늘려 주세요.",int(p.row),0);
  if(!value.empty()&&!label(d,{r.right()-num,y,num,cell},value,8.0,muted,2))
   return fail(e,L"범례의 값과 비율을 표시하려면 도표 너비를 늘려 주세요.",int(p.row),1);
  y+=cell;
 }
 return true;
}
inline void arc(std::vector<Step>& a,Pt center,double r,double from,double to){
 const int seg=std::max(1,int(std::ceil(std::abs(to-from)/(pi*.25))));
 const double step=(to-from)/seg;
 for(int j=0;j<seg;j++){
  const double l=from+j*step,h=l+step,k=(4./3.)*std::tan(step*.25)*r;
  const auto p=polar(center,r,l),q=polar(center,r,h);
  a.push_back(Step::cubic({p.x-k*std::sin(l),p.y+k*std::cos(l)},
                          {q.x+k*std::sin(h),q.y-k*std::cos(h)},q));
 }
}
inline void wedge(Scene& d,Pt center,double r,double ring,double from,double to,int fill,size_t i){
 if(to<=from)return;
 if(to-from>=2*pi-1e-11&&ring<=0.){
  d.ellipse({center.x-r,center.y-r,2*r,2*r},fill,axis,.48);
  return;
 }
 std::vector<Step> a;
 a.push_back(Step::move(polar(center,r,from)));
 arc(a,center,r,from,to);
 if(ring>0.){
  a.push_back(Step::line(polar(center,ring,to)));
  arc(a,center,ring,to,from);
 }else a.push_back(Step::line(center));
 a.push_back(Step::close());
 if(d.path(std::move(a),fill,paper,.78)&&d.mode==Mode::Mono)
  d.items.back().pattern=pattern(i);
}
inline bool circle(const Spec&s,Frame f,Scene&d,Issue&e,const std::vector<Part>&v,double sum){
 if(f.w<62.0)return fail(e,L"원과 범례를 함께 표시하려면 도표의 안쪽 너비가 62mm 이상이어야 합니다.");
 const bool ring=s.kind==Kind::Donut;
 const bool stack=f.w<95.&&f.h>=74.&&v.size()<=4;
 const double legendW=std::clamp(f.w*.435,32.,f.w*.54);
 const double legendH=stack?14.+v.size()*6.85:f.h-3.;
 const double use=stack?f.w:f.w-legendW-4.25, planeH=stack?f.h-legendH-1.:f.h;
 const double R=std::min({use*.5-1.85,planeH*.5-1.85,39.});
 if(R<11.)return fail(e,L"원과 범례를 표시할 수 있도록 차트의 너비 또는 높이를 늘려 주세요.");
 const auto P=Pt{use*.5,planeH*.5};
 const double cut=ring?R*.46:0.;
 struct Slice{size_t key; double a,b;};std::vector<Slice> slices;
 double a=-pi*.5;int remaining=0;
 for(auto& p:v)if(p.value>0.)++remaining;
 for(size_t j=0;j<v.size();++j){
  if(v[j].value<=0.)continue;
  const double stop=--remaining==0?pi*1.5:a+2*pi*(v[j].value/sum);
  wedge(d,P,R,cut,a,stop,partTone(d,j),j);
  slices.push_back({j,a,stop});a=stop;
 }
 // Use the same labelling policy around the entire circle. If any slice
 // is too small, the adjacent key still carries every exact value.
 if(labelMode(s)==L"inside"||labelMode(s)==L"auto"){
  const auto start=d.items.size();
  for(int pass=0;pass<3;++pass){
   const bool names=pass==0;
   if(pass==2&&quantityMode(s)!=L"both")break;
   bool all=true;
   for(const auto& slice:slices){
    const auto j=slice.key;const auto& q=v[j];
    const double share=q.value/sum*100.;
    auto caption=(pass==2||quantityMode(s)==L"amount")?format(q.value):
       percent(share);
    const double font=R>=35.?9.15:R>=25.?8.6:7.95;
    const auto width=[&](const std::wstring& t){return widthOf(t,font)+1.9;};
    const double lw=std::max(width(caption),names?width(q.name):0.);
    const double step=font*.395+1.,lh=step*(names?2.:1.);
    const double angle=(slice.a+slice.b)*.5;
    bool ok=false;
    for(double shift:{0.,-.035,.035,-.08,.08,-.14,.14}){
     auto mid=polar(P,R*((ring?.73:.6)+shift),angle);
     const double dx=mid.x-P.x,dy=mid.y-P.y,hw=lw*.5+.12,hh=lh*.5+.1;
     if(std::hypot(std::max(0.,std::abs(dx)-hw),std::max(0.,std::abs(dy)-hh))<cut+.33||
        std::hypot(std::abs(dx)+hw,std::abs(dy)+hh)>R-.33)continue;
     bool inside=true;
     for(double x:{dx-hw,dx+hw})for(double y:{dy-hh,dy+hh})
      if(std::abs(std::remainder(std::atan2(y,x)-angle,2*pi))>(slice.b-slice.a)*.5-.01)inside=false;
     if(!inside)continue;
     auto fill=partTone(d,j);
     if(names)d.onFill({mid.x-lw*.5,mid.y-lh*.5,lw,step},q.name,font,fill);
     d.onFill({mid.x-lw*.5,mid.y+lh*.5-step,lw,step},caption,font,fill);
     ok=true;break;
    }
    if(!ok){all=false;break;}
   }
   if(all)break;
   d.items.resize(start);
  }
 }
 if(ring&&labelMode(s)!=L"none"){
  const double inner=cut*1.7;
  double pt=std::min(16.,R*.64);
  while(pt>8.5&&widthOf(format(sum),pt)>inner-1.)pt-=.5;
  if(widthOf(format(sum),pt)<=inner-1.&&labelFits(L"합계",inner,4.6,8.4)){
   d.text({P.x-inner*.5,P.y-5.3,inner,4.45},L"합계",8.4,muted,1);
   d.text({P.x-inner*.5,P.y-.92,inner,6.65},format(sum),pt,ink,1,true);
  }
 }
 const double keyX=stack?.7:std::min(use+4.25,P.x+R+(f.w<102.?4.6:8.1));
 return sideLegend(s,d,{keyX,stack?f.h-legendH:(f.h-legendH)*.5,f.w-keyX-.7,legendH},v,sum,e,{},false);
}
struct Treen{
 std::wstring name;
 int item=-1,group=-1;
 double sum=0.;
 std::vector<Treen> children;
};
inline bool addLeaf(Treen& tree,const Part& p,size_t item,Issue& e){
 auto source=std::wstring_view(p.name);
 Treen* cursor=&tree;
 int depth=0;
 size_t at=0;
 for(;;){
  auto end=source.find(L'/',at);const auto name=trim(source.substr(at,end==std::wstring_view::npos?source.size()-at:end-at));
  if(name.empty()||++depth>7)return fail(e,L"경로는 비어 있지 않은 이름을 /로 이어서 7단계까지 입력해 주세요.",int(p.row),0);
  if(cursor->item>=0)return fail(e,L"부모 경로에 값이 이미 있습니다. 가장 안쪽 항목에만 값을 넣어 주세요.",int(p.row),0);
  auto it=std::find_if(cursor->children.begin(),cursor->children.end(),[&](const Treen& n){return n.name==name;});
  if(it==cursor->children.end()){
   cursor->children.push_back({name});
   it=cursor->children.end()-1;
  }
  cursor=&*it;
  if(end==std::wstring_view::npos){
   if(cursor->item>=0||!cursor->children.empty())return fail(e,L"경로가 겹칩니다. 부모·자식 경로에 값을 동시에 넣을 수 없습니다.",int(p.row),0);
   cursor->item=int(item);cursor->sum=p.value;
   return true;
  }
  at=end+1;
 }
}
inline double totals(Treen& tree){
 for(auto& n:tree.children)tree.sum+=totals(n);
 return tree.sum;
}
// Balanced binary partition using exact subtree mass; each recursion chooses
// the longest side, so very unequal leaves need no minimum fabricated area.
inline void tile(const Spec&s,Scene&d,const Treen& n,Rect r,const std::vector<Part>&v,double sum,int color){
 if(n.item>=0){
  const auto i=size_t(n.item);
  const auto group=color>=0?size_t(color):i;
  const auto c=partTone(d,group);
  // The first path component is the key, not the ordinal of the leaf.
  d.rect(r,c,paper,.70,group%2?Pattern::Diagonal:Pattern::Solid);
  const auto mode=labelMode(s);
  const double margin=r.w>=24.?1.55:.8;
  const double content=r.w-2.*margin;
  auto corner=[&](double offset,const std::wstring& t,double size){
   const auto width=widthOf(t,size)+1.5;
   if(width>content||offset+4.6>r.h-.35)return false;
   d.onFill({r.x+margin,r.y+offset,width,4.6},t,size,c,0);return true;
  };
  if(corner(.85,n.name,r.w>=22.?9.25:8.15)&&(mode==L"inside"||mode==L"auto")){
   const auto q=quantityMode(s);
   auto number=displayValue(s,v[i].value,sum);
   if(!corner(5.65,number,9.)&&!corner(5.65,number,8.1)&&q==L"both"){
    if(corner(5.65,format(v[i].value),8.25))
     corner(10.45,percent(v[i].value/sum*100.),8.1);
   }
  }
  return;
 }
 std::vector<const Treen*> sorted;
 for(const auto& p:n.children)if(p.sum>0.)sorted.push_back(&p);
 std::stable_sort(sorted.begin(),sorted.end(),[](auto l,auto r){return l->sum>r->sum;});
 auto loop=[&](auto&& again,size_t a,size_t b,double mass,Rect p)->void{
  if(b-a<=1){if(b>a){const auto* z=sorted[a];tile(s,d,*z,p,v,sum,color<0?z->group:color);}return;}
  double total=0.,best=-1.,distance=mass;size_t split=a+1;
  for(size_t i=a;i+1<b;i++){
   total+=sorted[i]->sum;
   const auto dist=std::abs(total-mass*.5);
   if(dist<distance){best=total;split=i+1;distance=dist;}
  }
  if(!(best>0.&&best<mass)){
   // A ratio below coordinate precision cannot consume a visible tile.
   // Keep the dominant branch visible and retain the exact entries in the table.
   if(b>a){const auto* z=sorted[a];tile(s,d,*z,p,v,sum,color<0?z->group:color);}
   return;
  }
  const auto f=best/mass;
  if(p.w>=p.h){
   Rect cut{p.x,p.y,p.w*f,p.h},tail{cut.right(),p.y,p.w-cut.w,p.h};
   again(again,a,split,best,cut);again(again,split,b,mass-best,tail);
  }else{
   Rect cut{p.x,p.y,p.w,p.h*f},tail{p.x,cut.bottom(),p.w,p.h-cut.h};
   again(again,a,split,best,cut);again(again,split,b,mass-best,tail);
  }
 };
 loop(loop,0,sorted.size(),n.sum,r);
 if(color>=0)d.rect(r,-1,axis,.58);
}
inline bool treemap(const Spec&s,Frame f,Scene&d,Issue&e,const std::vector<Part>&v,double sum){
 Treen root;
 for(size_t i=0;i<v.size();i++)if(!addLeaf(root,v[i],i,e))return false;
 totals(root);for(size_t j=0;j<root.children.size();j++)root.children[j].group=int(j);
 const auto count=root.children.size();
 const bool stacked=f.w<94.&&count<=4&&f.h>=27.+count*6.2;
 const bool side=!stacked&&f.w>=94.&&count<=8;
 const bool labels=labelMode(s)!=L"none";
 const bool hierarchy=std::any_of(root.children.begin(),root.children.end(),[](const auto& child){return !child.children.empty();});
 const bool show=side||(stacked&&(hierarchy||labelMode(s)==L"outside"));
 const double w=show&&side?f.w*.59:f.w-1.;
 const double h=f.h-(show&&stacked?9.+count*6.5:6.5);
 if(h<12.)return fail(e,L"트리맵을 그릴 높이가 부족합니다.");
 tile(s,d,root,{.45,.55,w-.7,h},v,sum,-1);
 if(show){
  const double x=stacked?.45:w+3.15,cell=stacked?6.5:std::min(11.,h/count);
  if(cell<4.4)return fail(e,L"트리맵 범례를 위해 차트 높이를 늘려 주세요.");
  const double start=stacked?h+1.45:std::max(.7,(h-cell*count-6.)*.5);
  for(size_t j=0;j<count;j++){
   const auto& q=root.children[j];const auto y=start+j*cell;
   auto cap=labels?displayValue(s,q.sum,sum):L"";
   const double avail=f.w-x-1.;
   const double valueW=cap.empty()?0.:std::min(avail*.6,widthOf(cap,8.45)+2.2);
   d.rect({x,y+cell*.5-1.34,3.4,2.68},partTone(d,j),-1,.4,j%2?Pattern::Diagonal:Pattern::Solid);
   if(!label(d,{x+4.65,y,avail-5.5-valueW,cell},q.name,8.6,ink,0,true)||
      (!cap.empty()&&!label(d,{f.w-1.-valueW,y,valueW,cell},cap,8.45,ink,2)))
    return fail(e,L"트리맵의 그룹 범례를 표시하려면 차트 너비나 높이를 늘려 주세요.");
   d.line({x,y+cell},{f.w-1.,y+cell},rule,.48);
  }
  if(side&&labels&&start+cell*count+6.<f.h){
   const auto total=L"전체 합계   "+format(sum);
   if(widthOf(total,8.55)<f.w-x-1.){
    d.text({x,start+cell*count+.4,f.w-x-1.,5.2},total,8.55,ink,2,true);
   }else d.text({.4,f.h-5.35,f.w-1.3,5.2},total,8.,ink,2,true);
   return !d.overflow||fail(e,L"트리맵의 도형이 너무 많습니다.");
  }
 }
 auto note=labels?L"전체 합계   "+format(sum):std::wstring{};
 if(!note.empty()&&!label(d,{.4,f.h-5.35,f.w-1.3,5.2},note,8.4,muted,2,true))
  return fail(e,L"트리맵 단위를 표시하려면 차트 너비를 늘려 주세요.");
 return !d.overflow||fail(e,L"트리맵의 도형이 너무 많습니다.");
}
// Hamilton / largest remainder. Unequal floating-point evaluation of equal
// remainders does not reorder tied rows. The exact share remains in the legend.
inline std::vector<int> allocate(const std::vector<Part>&v,double sum){
 struct Rem{size_t i;long long remainder;};
 std::vector<int> out(v.size());
 std::vector<Rem> leftover;int whole=0;
 for(size_t j=0;j<v.size();j++){
  const double q=100.*(v[j].value/sum);
  const int lower=int(std::floor(q));
  whole+=lower;out[j]=lower;
  if(v[j].value>0.)leftover.push_back({j,std::llround((q-lower)*1.0e10)});
 }
 std::stable_sort(leftover.begin(),leftover.end(),[](auto a,auto b){return a.remainder>b.remainder;});
 for(int k=0;k<100-whole&&k<int(leftover.size());k++)++out[leftover[k].i];
 return out;
}
inline bool waffle(const Spec&s,Frame f,Scene&d,Issue&e,const std::vector<Part>&v,double sum){
 if(f.w<62.0)return fail(e,L"100칸과 범례를 함께 표시하려면 도표의 안쪽 너비가 62mm 이상이어야 합니다.");
 auto cells=allocate(v,sum);
 if(std::accumulate(cells.begin(),cells.end(),0)!=100)return fail(e,L"100칸 배분을 계산할 수 없습니다. 입력값을 확인해 주세요.");
 const double legendW=std::clamp(f.w*.46,30.,f.w*.56),available=f.w-legendW-3.35;
 // A tall, narrow frame has space for a larger 10x10 grid and a full-width
 // numeric key below it. Check label wrapping before changing orientation.
 const double keyHeight=14.5+v.size()*6.85;
 const double stackedSide=std::min(f.w,f.h-7.-keyHeight-2.8);
 const bool stacked=stackedSide>=available*1.20&&
  std::all_of(v.begin(),v.end(),[&](const Part& q){return widthOf(q.name,9.1)<f.w*.40&&widthOf(displayValue(s,q.value,sum),8.)<25.;});
 const double step=(stacked?stackedSide:std::min(available,f.h-7.))/10.;
 if(step<2.2)return fail(e,L"10×10 칸과 범례를 표시하려면 차트 너비 또는 높이를 늘려 주세요.");
 const double side=10.*step;
 const double x=((stacked?f.w:available)-side)*.5;
 const double y=(f.h-7.-side-(stacked?keyHeight+2.8:0.))*.5;
 size_t i=0;int k=0;
 for(size_t j=0;j<v.size();j++)for(int h=0;h<cells[j];h++,k++){
  ++i;const double inset=std::clamp(step*.12,.22,.65);
  d.rect({x+(k%10)*step+inset*.5,y+(k/10)*step+inset*.5,step-inset,step-inset},partToneForSpec(s,d,j),axis,.39,j%2?Pattern::Diagonal:Pattern::Solid);
 }
 const double lh=f.h-7.;
 const double keyX=std::min(available+3.35,x+side+(f.w<101.?4.70:8.10));
 const Rect key=stacked?Rect{.35,y+side+2.8,f.w-.70,keyHeight}:Rect{keyX,0.,f.w-keyX-.70,lh};
 if(!sideLegend(s,d,key,v,sum,e))return false;
 bool exactDocuments=option(s,L"waffle_unit")==L"documents"&&std::abs(sum-100.)<1e-9;
 for(size_t j=0;j<v.size();++j)exactDocuments=exactDocuments&&std::abs(v[j].value-cells[j])<1e-9;
 std::wstring note=exactDocuments?L"한 칸은 서류 한 건(1%)입니다.":L"1칸 = 1%   ·   칸 수는 근삿값";
 if(f.w>=95.&&v.size()<=5&&labelMode(s)!=L"none"){
  auto summary=note+L"     /     ";
  for(size_t j=0;j<v.size();++j){if(j)summary+=L"  ·  ";summary+=v[j].name+L" "+std::to_wstring(cells[j])+L"칸";}
  if(widthOf(summary,8.15)<f.w-5.)note=summary;
 }
 const auto noteX=stacked?.35:std::min(x,std::max(.0,f.w-widthOf(note,8.15)-3.));
 if(!label(d,{noteX,f.h-5.2,f.w-noteX-.25,5.08},note,8.15,muted))
  return fail(e,L"와플 차트의 배분 기준을 표시하려면 너비를 늘려 주세요.");
 return i==100;
}
struct Response{int level=0;double count=0.;size_t source=0;};
struct ItemResponse{std::wstring name;std::vector<Response> rows;};
inline int responseColor(int j,int mid,int low,int last,Mode mode){
 if(j==mid)return mode==Mode::Mono?0xe1e1e1:0xe5e9eb;
 if(mode==Mode::Mono){
  const int intensities[]={0xbebebe,0x666666,0x494949,0x282828};
  const int depth=j<=low?low-j:j-(low+(mid>0?2:1));
  return intensities[std::clamp(depth,0,3)]-(j>low?0x1d1d1d:0);
 }
 const int warm[]={0xd6ab94,0xa44c30,0x843623,0x632116},cool[]={0x98c4be,0x176e6a,0x10575a,0x0e3d46};
 if(j<=low)return warm[std::clamp(low-j,0,3)];
 return cool[std::clamp(j-(low+(mid>0?2:1)),0,3)];
}
inline std::wstring responsePercent(double x){
 std::wostringstream f;f.imbue(std::locale::classic());f<<std::fixed<<std::setprecision(1)<<x;
 auto s=f.str();
 if(s.size()>2&&s.compare(s.size()-2,2,L".0")==0)s.resize(s.size()-2);
 return s+L"%";
}
inline Pattern responsePattern(int j,int mid,int low){
 if(j==mid)return Pattern::Dots;
 return j<=low?Pattern::Diagonal:Pattern::Solid;
}
#include "social_likert_vertical.h"
inline bool likert(const Spec&s,Frame f,Scene&d,Issue&e){
 if(s.rows.empty())return fail(e,L"리커트 차트에 표시할 항목이 없습니다.");
 std::map<std::wstring,size_t> ix;
 std::vector<ItemResponse> items;
 int n=0;
 for(size_t r=0;r<s.rows.size();r++){
  if(s.rows[r].size()!=3)return fail(e,L"항목, 응답 순서, 빈도를 입력해 주세요.",int(r));
  std::wstring name;double k=0.,freq=0.;
  if(!titleCell(s,r,0,name,e)||!sample(s,r,1,k,e)||!sample(s,r,2,freq,e,true))return false;
  if(k<1.||k>7.||k!=std::trunc(k))return fail(e,L"응답 순서는 1~7 사이 정수로 입력해 주세요.",int(r),1);
  auto h=ix.emplace(name,items.size());
  if(h.second)items.push_back({std::move(name),{}});
  auto& z=items[h.first->second].rows;
  if(std::any_of(z.begin(),z.end(),[&](auto q){return q.level==int(k);}))
   return fail(e,L"같은 항목에서 이 응답 순서가 이미 입력되었습니다.",int(r),1);
  n=std::max(n,int(k));z.push_back({int(k),freq,r});
 }
 if(n<2)return fail(e,L"응답 순서를 최소 2단계 입력해 주세요.");
 int mid=n%2?(n+1)/2:0;
 const auto optionMid=trim(option(s,L"neutral"));
 if(!optionMid.empty()&&optionMid!=L"auto"){
  const auto a=parseNumber(optionMid);
  if(!a||a.value<0||a.value>n||a.value!=std::trunc(a.value))
   return fail(e,L"중립 단계는 입력한 응답 순서 또는 0(없음)으로 선택해 주세요.");
  mid=int(a.value);
 }
 const int low=mid?mid-1:n/2;
 double nameW=13.;
 for(auto& item:items){
  nameW=std::max(nameW,widthOf(item.name,8.6)+2.);
  if(item.rows.size()!=size_t(n))
   return fail(e,L"‘"+item.name+L"’에 빠진 응답 순서가 있습니다. 응답이 없었다면 0을 입력해 주세요.");
  std::sort(item.rows.begin(),item.rows.end(),[](auto a,auto b){return a.level<b.level;});
  const auto sum=std::accumulate(item.rows.begin(),item.rows.end(),0.,[](auto x,auto y){return x+y.count;});
  if(!(sum>0.))return fail(e,L"‘"+item.name+L"’의 전체 빈도가 0이라 비율을 그릴 수 없습니다.");
 }
 if(verticalMode(s))return likertVertical(s,f,d,e,items,n,mid,low);
 nameW=std::min(nameW,std::max(13.,std::min(f.w*.26,43.)));
 const double y0=likertLegend(s,d,f,nameW+1.35,n,mid,low),foot=13.25;
 if(y0<0.)return fail(e,L"응답 범례를 표시하려면 차트 너비를 늘려 주세요.");
 Rect p{nameW+1.8,y0,f.w-nameW-10.2,f.h-y0-foot};
 const double h=p.h/items.size();
 if(h<5.65||p.w<25.)return fail(e,L"리커트 차트의 모든 범주를 표시하려면 너비·높이를 늘려 주세요.");
 const int span=likertSpan(items,mid,low);
 const auto r=Range{-double(span),double(span)};
 const auto startTicks=d.items.size();
 axisH(d,{r,p.w<62.?double(span):25.},p,f.w,true);
 for(auto k=startTicks;k<d.items.size();k++){
  auto& tick=d.items[k];auto& t=tick.content;
  if(!t.empty()&&t.front()==L'−')t.erase(t.begin());
  if(t==L"0%"&&mid)t=L"중심";
 }
 auto xx=[&](double v){return r.at(v,p.x,p.right());};
 for(size_t k=0;k<items.size();k++){
  const auto& item=items[k];
  const auto sum=std::accumulate(item.rows.begin(),item.rows.end(),0.,[](auto x,auto y){return x+y.count;});
  const double hn=mid?50.*item.rows[mid-1].count/sum:0.;
  double begin=-hn;
  for(int j=1;j<=low;j++)begin-=100.*item.rows[j-1].count/sum;
  const double wanted=std::max(1.7,std::min(10.8,h*.59)-visualSpace(s,1.25)*.54);
  const double font=f.w>112.?8.6:7.85;
  bool callouts=false;
  if(labelMode(s)!=L"none"&&h>=9.)for(const auto& row:item.rows){
   const double value=row.count*100./sum;
   if(value>0.&&(wanted<4.10||xx(value)-xx(0.)<widthOf(responsePercent(value),font)+2.75))callouts=true;
  }
  const double bh=callouts?std::min(wanted,h-6.1):wanted;
  const double y=p.y+(k+.5)*h+(callouts?std::max(0.,5.55-(h-bh)*.5):0.);
  struct Note{double x,w;std::wstring text;};std::vector<Note> outer;
  if(!label(d,{0.,p.y+k*h,nameW-1.,h},item.name,8.6,ink))
   return fail(e,L"항목 이름을 표시하려면 차트 너비 또는 높이를 늘려 주세요.");
  for(auto q:item.rows){
   const auto a=100.*q.count/sum;
   const double l=xx(begin),rr=xx(begin+a);begin+=a;
   if(rr-l<=1e-8)continue;
   d.rect({l,y-bh*.5,rr-l,bh},responseColor(q.level,mid,low,n,d.mode),paper,.44,responsePattern(q.level,mid,low));
   const auto labelText=responsePercent(a);auto lw=widthOf(labelText,font)+1.95;
   if(labelMode(s)!=L"none"&&rr-l>=lw+.8&&bh>=4.10){
    d.onFill({l+(rr-l-lw)*.5+.25,y-1.90,lw-.50,3.8},labelText,font,responseColor(q.level,mid,low,n,d.mode));
   }else if(labelMode(s)!=L"none"){
    outer.push_back({(l+rr)*.5,lw,labelText});
   }
  }
  if(!outer.empty()&&callouts){
   // Offset narrow categories from the bar and space neighbouring labels
   // along the same baseline without moving the underlying data.
   const double left=p.x-2.;double last=left;std::vector<double> at;
   for(auto& note:outer){at.push_back(std::max(last,note.x-.5*note.w));last=at.back()+note.w+.85;}
   double right=f.w-.15;
   for(size_t i=outer.size();i-->0;){
    at[i]=std::min(at[i],right-outer[i].w);right=at[i]-.85;
   }
   if(at.front()>=left-.001){
    double shift=0.;
    for(size_t i=0;i<outer.size();++i)shift+=outer[i].x-at[i]-outer[i].w*.5;
    const double limit=f.w-.15-at.back()-outer.back().w;
    shift=std::max(left-at.front(),std::min(limit,shift/outer.size()));
    for(auto& x:at)x+=shift;
    for(size_t i=0;i<outer.size();++i){
     const auto& note=outer[i];const double cx=at[i]+note.w*.5;
     d.line({note.x,y-bh*.5-.15},{cx,y-bh*.5-1.45},muted,.53);
     d.rect({at[i],y-bh*.5-5.18,note.w,3.57},paper);
     d.text({at[i],y-bh*.5-5.18,note.w,3.57},note.text,8.05,ink,1,true);
    }
   }
  }
 }
 const auto note=s.xLabel.empty()?axisCaption(mid,n,false,f.w):s.xLabel;
 if(!label(d,{0.,f.h-5.1,f.w,5.1},note,8.0,muted,2))
  return fail(e,L"응답 비율 단위를 표시하려면 차트 너비를 늘려 주세요.");
 return !d.overflow||fail(e,L"도형이 너무 많습니다.");
}
inline bool build(const Spec&s,Frame f,Scene&d,Issue&e){
 if(s.kind==Kind::Likert)return likert(s,f,d,e);
 if(s.kind!=Kind::Pie&&s.kind!=Kind::Donut&&s.kind!=Kind::Treemap&&s.kind!=Kind::Waffle)
  return fail(e,L"알 수 없는 구성비 차트입니다.");
 std::vector<Part> v;double sum=0.;if(!parts(s,v,sum,e))return false;
 if(s.kind==Kind::Pie||s.kind==Kind::Donut)return circle(s,f,d,e,v,sum);
 if(s.kind==Kind::Treemap)return treemap(s,f,d,e,v,sum);
 return waffle(s,f,d,e,v,sum);
}
}
