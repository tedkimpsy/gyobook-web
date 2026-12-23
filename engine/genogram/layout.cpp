#include "genogram.hpp"
#include <numeric>
#include <limits>
#include <tuple>
#include <functional>

namespace Genogram {
namespace {
using std::map;
using std::min;
using std::max;
constexpr double radius=24, space=154;
double length(Point p) {return std::hypot(p.x,p.y);}
double distance(Point p,Point a,Point b){
    auto v=b-a;double n=v.x*v.x+v.y*v.y;
    double t=n>0?std::clamp(((p.x-a.x)*v.x+(p.y-a.y)*v.y)/n,0.,1.):0.;
    return length(p-(a+v*t));
}
double unit(wchar_t c){
    if(c>=0xdc00&&c<=0xdfff)return 0;
    if(c>=256)return 1.04;
    if(c==L' ')return .34;
    if(c==L'W'||c==L'M'||c==L'm'||c==L'w')return .96;
    return .63;
}
double measure(const wstring& s,double size){
    double n=0;for(auto ch:s)n+=unit(ch);
    return size*n;
}
vector<wstring> wrap(const wstring& s,double size,double width){
    vector<wstring> out;double n=0;wstring line;
    for(auto ch:s){
        double w=unit(ch)*size;
        if(n+w>width&&!line.empty()){
            auto gap=line.find_last_of(L" 　");
            if(gap!=wstring::npos&&gap>0&&measure(line.substr(0,gap),size)>=width*.55){
                out.push_back(line.substr(0,gap));
                line.erase(0,gap+1);n=measure(line,size);
            }else{out.push_back(line);n=0;line.clear();}
        }
        if(n==0&&ch==L' ')continue;
        line+=ch;n+=w;
    }
    if(!line.empty())out.push_back(line);
    return out;
}
struct Caption {
    vector<wstring> names,detail,life;
    wstring age;
    double h=30,half=33;
};
Caption caption(const Document& d,const Person& p){
    Caption c;
    const auto named=prenatal(p.symbol)&&p.name.empty()&&d.display.names==Names::AsEntered
        ?wstring(symbolName(p.symbol)):displayName(d,p);
    c.names=wrap(named,16,142);
    if(p.deceased&&d.display.ages&&!p.age.empty())c.age=L"향년 "+p.age+L"세";
    if(d.display.memos&&!d.display.simple){
        for(auto& t:wrap(p.memo,13,142))c.detail.push_back(t);
    }
    if(d.display.lifeContext&&!d.display.simple&&!prenatal(p.symbol)&&!contextOnly(p.symbol)){
        if(!p.education.empty())for(auto& t:wrap(L"학력 "+p.education,12,153))c.life.push_back(t);
        if(!p.occupation.empty())for(auto& t:wrap(L"직업 "+p.occupation,12,153))c.life.push_back(t);
    }
    c.h=32+21.*c.names.size()+18.*c.detail.size()+(c.age.empty()?0.:21.)+18.*c.life.size()+(c.life.empty()?0.:3.);
    if(p.id==d.focus&&p.symbol==Symbol::Unspecified){c.h+=5;c.half=max(c.half,36.);}
    for(auto& t:c.names)c.half=max(c.half,measure(t,16)*.5+5);
    if(!c.age.empty())c.half=max(c.half,measure(c.age,13)*.5+5);
    for(auto& t:c.detail)c.half=max(c.half,measure(t,13)*.5+5);
    for(auto& t:c.life)c.half=max(c.half,measure(t,12)*.5+5);
    return c;
}
struct Block {
    vector<int> ids;
    int row=0;
    double key=0;
};
// Order adjacent partners before spacing the layers. For a chain of three
// partners the shared person is in the middle regardless of insertion order.
vector<int> partners(const Document& d,vector<int> people,const map<int,std::set<int>>& adjacent){
    if(people.size()==2){
        auto a=d.person(people[0]),b=d.person(people[1]);
        if(a->symbol==Symbol::Female&&b->symbol==Symbol::Male)std::swap(people[0],people[1]);
        return people;
    }
    if(people.size()<2)return people;
    vector<int> out;
    std::set<int> used;
    while(out.size()<people.size()){
        int pick=0,best=100000;
        for(int id:people)if(!used.count(id)){
            const auto& links=adjacent.at(id);
            int score=int(links.size());
            if(!out.empty()&&links.count(out.back()))score-=1000;
            for(auto a:links)if(used.count(a))score-=10;
            if(score<best){pick=id;best=score;}
        }
        used.insert(pick);out.push_back(pick);
    }
    return out;
}
struct Family {
    int a=0,b=0;
    const Link* couple=nullptr;
    vector<const Link*> children;
    Point join;
    bool elevated=false;
};
map<Pair,Family> families(const Document& d){
    map<Pair,Family> result;
    for(auto& r:d.links){
        if(group(r.kind)==Group::Bond||reproductiveRole(r.kind)||secondaryParent(d,r)||(!d.display.sensitiveBonds&&sensitive(r.kind)))continue;
        bool child=group(r.kind)==Group::Parent;
        int b=child?r.other:r.b;
        auto& f=result[pairOf(r.a,b)];
        f.a=r.a;f.b=b;
        if(child)f.children.push_back(&r);else f.couple=&r;
    }
    return result;
}
double minSpan(const Family& f,const Document& d){
    return f.couple && d.display.labels ? max(182.,min(256.,measure(f.couple->label,13)+82)) : 182.;
}
using Layer=map<int,vector<int>>;
// Pool adjacent violators. With the cumulative separation subtracted, the
// nearest collision-free row is a nondecreasing least-squares fit.
void separate(const vector<int>& order,const vector<double>& gaps,map<int,double>& x){
    if(order.empty())return;
    struct Run {size_t start=0,n=0;double sum=0;};
    vector<Run> spans;vector<double> offset(order.size());
    for(size_t i=0;i<order.size();++i){
        offset[i]=i?offset[i-1]+gaps[i-1]:0.;
        spans.push_back({i,1,x[order[i]]-offset[i]});
        while(spans.size()>1){
            auto& a=spans[spans.size()-2];auto b=spans.back();
            if(a.sum/a.n<=b.sum/b.n)break;
            a.sum+=b.sum;a.n+=b.n;spans.pop_back();
        }
    }
    for(auto& r:spans)for(size_t i=r.start;i<r.start+r.n;++i)x[order[i]]=r.sum/r.n+offset[i];
}
void place(const Document& d,Scene& s,map<int,int> row,const map<int,Caption>& cap,map<Pair,Family>& fam){
    map<int,std::set<int>> joint;
    map<int,vector<int>> above,below;
    for(auto& [key,f]:fam){
        if(f.b){joint[f.a].insert(f.b);joint[f.b].insert(f.a);}
        for(auto* r:f.children){
            above[r->b].push_back(r->a);below[r->a].push_back(r->b);
            if(r->other){above[r->b].push_back(r->other);below[r->other].push_back(r->b);}
        }
    }
    // Secondary caregivers share the child's validated parental generation.
    // They stay out of the primary Family drawing and its child-node loop,
    // yet are connected for ordering and are never shifted to the focus row.
    std::set<int> secondaryRows;
    for(const auto& r:d.links)if(secondaryParent(d,r)){
        below[r.a].push_back(r.b);secondaryRows.insert(row[r.a]);
        if(r.other){below[r.other].push_back(r.b);secondaryRows.insert(row[r.other]);}
    }
    // Align disconnected adults with the focus if possible.
    for(auto& p:d.people)if(!joint.count(p.id)&&!above.count(p.id)&&!below.count(p.id))row[p.id]=row[d.focus];
    map<int,vector<Block>> blocks;std::set<int> used;
    map<int,double> x;
    for(auto& p:d.people)if(!used.count(p.id)){
        vector<int> part={p.id};used.insert(p.id);
        for(size_t i=0;i<part.size();++i)for(int person:joint[part[i]])if(used.insert(person).second)part.push_back(person);
        auto list=partners(d,part,joint);
        auto& layer=blocks[row[p.id]];
        double base=layer.empty()?0:x[layer.back().ids.back()]+space;
        layer.push_back({list,row[p.id]});
        for(auto id:list){x[id]=base;base+=182;}
    }
    for(auto& [level,bs]:blocks){
        double mid=x[bs.back().ids.back()]*.5;
        for(auto& b:bs)for(int id:b.ids)x[id]-=mid;
    }
    Layer layers;
    // Barycentric sweeps keep both sides of a family next to each other.
    for(int k=0;k<6;++k){
        bool down=(k%2==1);
        auto sweep=[&](int level,vector<Block>& bs){
            for(auto& b:bs){
                double sum=0;int n=0;
                for(auto id:b.ids){
                    auto& adj=down?above[id]:below[id];
                    for(int a:adj){sum+=x[a];++n;}
                }
                b.key=n?sum/n:(x[b.ids.front()]+x[b.ids.back()])*.5;
            }
            std::stable_sort(bs.begin(),bs.end(),[](const Block& a,const Block& b){return a.key<b.key;});
            auto& ids=layers[level];ids.clear();
            for(auto& b:bs)for(auto id:b.ids)ids.push_back(id);
            for(size_t i=0;i<ids.size();++i)x[ids[i]]=(double(i)-(ids.size()-1)*.5)*space;
        };
        if(down){for(auto& [l,bs]:blocks)sweep(l,bs);}
        else for(auto it=blocks.rbegin();it!=blocks.rend();++it)sweep(it->first,it->second);
    }
    // These are world-space separations, independent of fit or zoom.
    // Additional room for a same-row annotation is constrained to its two adjacent nodes.
    std::map<Pair,double> arrowRoom;
    if(d.display.simple && d.display.labels && d.display.bonds)
        for(const auto& a:d.links)if(a.kind==Kind::PlainArrow&&row[a.a]==row[a.b]&&!a.label.empty()){
            const auto pair=pairOf(a.a,a.b);
            arrowRoom[pair]=max(arrowRoom[pair],std::clamp(measure(a.label,12.)+147.,232.,390.));
        }
    map<int,vector<double>> gaps;
    for(auto& [l,ids]:layers){
        for(size_t i=1;i<ids.size();++i){
            int a=ids[i-1],b=ids[i];auto f=fam.find(pairOf(a,b));
            double gap=f!=fam.end()?minSpan(f->second,d):146.;
            if(d.display.simple)gap=max({gap+45.,224.,arrowRoom[pairOf(a,b)]});
            gaps[l].push_back(max(gap,cap.at(a).half+cap.at(b).half+(d.display.simple?46.:24.)));
        }
        separate(ids,gaps[l],x);
    }
    // A single child sits under its parents' midpoint. Multiple children
    // share that target and the projection fans them out symmetrically.
    for(int round=0;round<8;++round){
        for(auto& [l,ids]:layers){
            for(int id:ids){
                auto& a=above[id];
                if(!a.empty())x[id]=a.size()==1?x[a[0]]:(x[a[0]]+x[a[1]])*.5;
                else if(joint[id].size()==1){
                    int mate=*joint[id].begin();
                    auto& origin=above[mate];
                    if(!origin.empty()){
                        double center=origin.size()==1?x[origin[0]]:(x[origin[0]]+x[origin[1]])*.5;
                        auto f=fam.find(pairOf(id,mate));
                        bool left=std::find(ids.begin(),ids.end(),id)<std::find(ids.begin(),ids.end(),mate);
                        x[id]=center+(left?-1.:1.)*minSpan(f->second,d);
                    }
                }
            }
            separate(ids,gaps[l],x);
        }
        // Move only isolated parent blocks toward their children. This keeps
        // the grandparents centred without tearing a remarriage chain apart.
        for(auto it=layers.rbegin();it!=layers.rend();++it){
            int l=it->first;
            for(auto& b:blocks[l]){
                if(b.ids.size()>2)continue;
                int a=b.ids.front(),z=b.ids.back();
                if(!above[a].empty()||!above[z].empty())continue;
                auto f=fam.find(pairOf(a,z==a?0:z));
                if(f==fam.end()||f->second.children.empty())continue;
                double low=1e9,high=-1e9;
                for(auto* r:f->second.children){low=min(low,x[r->b]);high=max(high,x[r->b]);}
                double delta=(low+high-x[a]-x[z])*.5;
                x[a]+=delta;if(a!=z)x[z]+=delta;
            }
            separate(it->second,gaps[l],x);
        }
    }
    double y=0;
    map<int,double> naturalRows,pinnedRows;
    for(auto& [l,ids]:layers){
        double h=0.;
        vector<int> fixedY;
        for(int id:ids){
            const auto p=d.person(id);h=max(h,cap.at(id).h);
            if(p->fixed)fixedY.push_back(p->fixed->row);
        }
        naturalRows[l]=y;
        if(!fixedY.empty()){
            std::sort(fixedY.begin(),fixedY.end());pinnedRows[l]=fixedY[fixedY.size()/2];
        }
        y+=d.display.simple?max(222.,h+150.):max(174.,h+104.)+(secondaryRows.count(l)?37.:0.);
    }
    auto automaticY=[&](int l){
        if(auto here=pinnedRows.find(l);here!=pinnedRows.end())return here->second;
        auto winner=pinnedRows.end();
        for(auto i=pinnedRows.begin();i!=pinnedRows.end();++i)
            if(winner==pinnedRows.end()||std::abs(i->first-l)<std::abs(winner->first-l))winner=i;
        return winner==pinnedRows.end()?naturalRows.at(l):winner->second+naturalRows.at(l)-naturalRows.at(winner->first);
    };
    for(auto& [l,ids]:layers)for(int id:ids)s.rowHeight[id]=automaticY(l);
    // Automatic placement is solved around the exact manual anchors. The
    // unpinned (legacy) branch remains unchanged for old documents.
    const auto autos=x;
    if(!pinnedRows.empty()){
        struct Item{int id;double x,y,half,h;};
        vector<Item> used;
        for(const auto& p:d.people)if(p.fixed){
            const auto q=Point{double(p.fixed->x),double(p.fixed->y)};
            used.push_back({p.id,q.x,q.y,cap.at(p.id).half,cap.at(p.id).h});
            s.centers[p.id]=q;
        }
        for(auto& [l,ids]:layers)for(int id:ids){
            const auto p=d.person(id);
            if(p->fixed)continue;
            const double yy=s.rowHeight.at(id)+p->dy;
            double priority=autos.at(id)+p->dx;
            auto linked=[&](const vector<int>& ids2){
                double total=0.;int n=0;
                for(int other:ids2)if(const auto q=d.person(other);q&&q->fixed){
                    total+=q->fixed->x-autos.at(other);++n;
                }
                if(n)priority+=total/n;
                return n>0;
            };
            if(!linked(above[id]))linked(below[id]);
            const double half=cap.at(id).half;
            vector<std::pair<double,double>> blocked;
            for(auto& a:used)if(yy+cap.at(id).h+10.>a.y-34.&&a.y+a.h+10.>yy-34.){
                double pad=a.half+half+(d.display.simple?26.:19.);
                blocked.push_back({a.x-pad,a.x+pad});
            }
            auto allowed=[&](double w){return std::none_of(blocked.begin(),blocked.end(),[&](auto b){return w>b.first&&w<b.second;});};
            double xx=priority;
            if(!allowed(xx)){
                double dist=1e12;
                for(auto b:blocked)for(double c:{std::floor(b.first),std::ceil(b.second)})
                    if(allowed(c)&&std::abs(c-priority)<dist){dist=std::abs(c-priority);xx=c;}
            }
            xx=std::round(xx);
            s.centers[id]={xx,yy};used.push_back({id,xx,yy,half,cap.at(id).h});
        }
    }else for(auto& [l,ids]:layers)for(int id:ids){
        auto p=d.person(id);s.centers[id]={std::round(x[id])+p->dx,s.rowHeight.at(id)+p->dy};
    }
    s.generations=int(layers.size());
    for(auto& p:d.people){
        auto a=s.centers.at(p.id);
        const auto& c=cap.at(p.id);
        s.targets[p.id]={a.x-c.half,a.y-31,2*c.half,c.h+31};
    }
    for(auto& [key,f]:fam)if(f.b){
        auto a=s.centers.at(f.a),b=s.centers.at(f.b);
        f.join=(a+b)*.5;
        for(int id:layers[row[f.a]])if(id!=f.a&&id!=f.b){
            double u=s.centers.at(id).x;
            if(u>min(a.x,b.x)&&u<max(a.x,b.x)){f.elevated=true;break;}
        }
    }else{
        auto a=s.centers.at(f.a);
        f.join={a.x,a.y+cap.at(f.a).h+3};
    }
}

struct Brush {
    Scene& s;
    const bool mono,iconMono;
    int fg=0x203943,soft=0x4e656b,net=0x465e65,accent=0x006b60;
    int current=0;
    explicit Brush(Scene& sc,bool bw,bool simple=false):s(sc),mono(bw||simple),iconMono(bw){
        if(mono){fg=0x151515;soft=0x383838;net=0x212121;accent=fg;}
    }
    void push(Mark m){m.linkId=current;s.marks.push_back(std::move(m));}
    void path(vector<Point> p,int color,double size=1.8,Dash dash=Dash::Solid,int fill=-1,bool closed=false){
        if(p.size()<2)return;
        double x0=p[0].x,x1=x0,y0=p[0].y,y1=y0;
        for(auto q:p){x0=min(x0,q.x);y0=min(y0,q.y);x1=max(x1,q.x);y1=max(y1,q.y);}
        Mark m;m.shape=closed?Shape::Polygon:Shape::Line;m.box={x0,y0,x1-x0,y1-y0};m.pts=std::move(p);
        m.ink=color;m.pen=size;m.dash=dash;m.fill=fill;push(std::move(m));
    }
    void line(Point a,Point b,int color,double size=1.8,Dash dash=Dash::Solid){
        if(length(b-a)>.05)path({a,b},color,size,dash);
    }
    void box(Box b,int ink,int fill,double size=1.8,bool circle=false){
        Mark m;m.shape=circle?Shape::Ellipse:Shape::Rectangle;m.box=b;
        m.ink=ink;m.fill=fill;m.pen=size;push(std::move(m));
    }
    void text(Point center,const wstring& words,double size,int color,bool bold=false,bool back=false,double limit=10000,int glyphStroke=-1,double glyphWidth=0){
        if(words.empty())return;
        double w=min(measure(words,size)+6,limit);
        Mark m;m.shape=Shape::Text;m.box={center.x-w*.5,center.y-size*.70,w,size*1.4};
        m.ink=color;m.font=size;m.text=words;m.bold=bold;m.glyphStroke=glyphStroke;m.glyphWidth=glyphWidth;
        if(back)box(m.box,-1,0xffffff);
        push(std::move(m));
    }
    // Marker records retain the original Unicode cluster. Only the view
    // chooses between the system color face and an outline fallback.
    static size_t emojiEnd(const wstring& t,size_t i){
        auto scalar=[&](size_t& a){
            unsigned u=t[a++];if(u>=0xd800&&u<=0xdbff&&a<t.size()&&t[a]>=0xdc00&&t[a]<=0xdfff)
                u=0x10000+((u-0xd800)<<10)+(t[a++]-0xdc00);return u;
        };
        size_t j=i;
        unsigned q=scalar(j);
        const bool key=q==35||q==42||(q>=48&&q<=57);
        if(key){const size_t k=j<t.size()&&t[j]==0xfe0f?j+1:j;return k<t.size()&&t[k]==0x20e3?k+1:i;}
        if(!((q>=0x1f000&&q<=0x1faff)||(q>=0x2600&&q<=0x27bf)||q==0x203c||q==0x2049||q==0x2764))return i;
        auto modifier=[&](){
            while(j<t.size()){
                size_t z=j;auto k=scalar(z);
                if(k==0xfe0f||k==0xfe0e||(k>=0x1f3fb&&k<=0x1f3ff)||(k>=0xe0020&&k<=0xe007f))j=z;else break;
            }
        };
        modifier();
        if(q>=0x1f1e6&&q<=0x1f1ff&&j<t.size()){
            size_t k=j;auto next=scalar(k);if(next>=0x1f1e6&&next<=0x1f1ff)j=k;
        }
        while(j+1<t.size()&&t[j]==0x200d){++j;scalar(j);modifier();}
        return j;
    }
    void emoji(Point at,const wstring& words,double size,int ink){
        Mark m;m.shape=Shape::Emoji;m.ink=ink;m.font=size;m.text=words;
        const double edge=size*1.28;m.box={at.x-edge*.5,at.y-edge*.5,edge,edge};
        m.bold=iconMono;push(std::move(m));
    }
    void annotation(Point at,const wstring& words,double size,int ink,double emojiScale=1.){
        if(words.empty())return;
        struct Part {wstring s;bool symbol;double w;};
        vector<Part> parts;
        double width=0.;
        for(size_t start=0;start<words.size();){
            size_t end=emojiEnd(words,start);
            const bool sym=end!=start;
            if(!sym){++end;while(end<words.size()&&emojiEnd(words,end)==end)++end;}
            auto str=words.substr(start,end-start);
            double w=sym?size*1.22*emojiScale:measure(str,size);
            parts.push_back({str,sym,w});width+=w;start=end;
        }
        if(parts.size()==1&&!parts.front().symbol){text(at,words,size,ink);return;}
        double left=at.x-width*.5;
        for(const auto& part:parts){
            const Point c{left+part.w*.5,at.y};
            if(part.symbol)emoji(c,part.s,size*emojiScale,ink);
            else text(c,part.s,size,ink);
            left+=part.w;
        }
    }
    static bool crossesBox(Point a,Point b,Box box,double pad=0.){
        double from=0.,to=1.;
        auto cut=[&](double o,double delta,double lo,double hi){
            if(std::abs(delta)<1e-7)return o>=lo&&o<=hi;
            double first=(lo-o)/delta,last=(hi-o)/delta;if(first>last)std::swap(first,last);
            from=max(from,first);to=min(to,last);return to>=from;
        };
        return cut(a.x,b.x-a.x,box.x-pad,box.right()+pad)&&cut(a.y,b.y-a.y,box.y-pad,box.bottom()+pad);
    }
    bool placeNoteFits(Point at,double hw,double hh)const{
        Box label{at.x-hw,at.y-hh,hw*2,hh*2};
        for(const auto& t:s.targets){
            const auto& b=t.second;
            if(label.x<b.right()+3.&&label.right()>b.x-3.&&label.y<b.bottom()+2.&&label.bottom()>b.y-2.)return false;
        }
        for(const auto& mark:s.marks){
            const auto& b=mark.box;
            if(label.x>=b.right()+4.||label.right()<=b.x-4.||label.y>=b.bottom()+4.||label.bottom()<=b.y-4.)continue;
            if(mark.shape==Shape::Text)return false;
            for(size_t i=1;i<mark.pts.size();++i)
                if(crossesBox(mark.pts[i-1],mark.pts[i],label,2.+mark.pen*.5))return false;
        }
        return true;
    }
    void directional(Point a,Point b,const wstring& words=L"",double borderA=0.,bool samePair=false, double borderB=0.,bool circleA=true,bool circleB=true,bool diamondA=false,bool diamondB=false){
        const double l=length(b-a);if(l<4)return;
        const Point u=(b-a)*(1./l),side={-u.y,u.x};
        const double shift=samePair?13.:0.;
        auto crossing=[&](Point along,double r,bool circle,bool diamond){
            if(!r)return 0.;
            if(circle)return std::sqrt(std::max(0.,r*r-shift*shift));
            const Point s=side*shift;
            if(diamond){
                double edge=1e9;
                for(int i:{-1,1})for(int j:{-1,1}){
                    const double rate=i*along.x+j*along.y;
                    if(rate>0.001)edge=min(edge,(r*1.18+1.5-i*s.x-j*s.y)/rate);
                }
                return edge;
            }
            double t=1e9;
            if(std::abs(along.x)>.001)t=min(t,(r-std::copysign(1.,along.x)*s.x)/std::abs(along.x));
            if(std::abs(along.y)>.001)t=min(t,(r-std::copysign(1.,along.y)*s.y)/std::abs(along.y));
            return t;
        };
        a=a+side*shift+u*crossing(u,borderA,circleA,diamondA);
        b=b+side*shift-u*crossing(u*(-1),borderB,circleB,diamondB);
        const double remain=length(b-a);if(remain<16)return;
        const Point m=(a+b)*.5;
        const double gap=words.empty()?0.:min(remain*.34,min((measure(words,12.)*.5+9.)/max(.03,std::abs(u.x)),12./max(.03,std::abs(u.y))));
        const int ink=mono?0x485052:0x405759;
        if(gap>0){
            const double hw=measure(words,12.)*.5+9.,hh=10.;
            Point at=m,leaderA{},leaderB{};
            bool useLeader=false;
            if(!placeNoteFits(at,hw,hh)){
                auto clearLeader=[&](Point start,Point finish){
                    auto cross=[&](Point h,Point k){
                        const auto orient=[](Point x,Point y,Point z){auto a=y-x,b=z-x;return a.x*b.y-a.y*b.x;};
                        if(max(start.x,finish.x)+1.5<min(h.x,k.x)||max(h.x,k.x)+1.5<min(start.x,finish.x)||
                           max(start.y,finish.y)+1.5<min(h.y,k.y)||max(h.y,k.y)+1.5<min(start.y,finish.y))return false;
                        return orient(start,finish,h)*orient(start,finish,k)<=0.&&orient(h,k,start)*orient(h,k,finish)<=0.;
                    };
                    for(const auto& t:s.targets)if(crossesBox(start,finish,t.second,2.))return false;
                    for(const auto& mk:s.marks){
                        if(mk.shape==Shape::Text&&crossesBox(start,finish,mk.box,2.))return false;
                        for(size_t j=1;j<mk.pts.size();++j)if(cross(mk.pts[j-1],mk.pts[j]))return false;
                    }
                    return true;
                };
                struct Candidate {Point at,origin,end;double score;bool leader;};
                vector<Candidate> candidates;
                for(int off:{15,-15,23,-23,32,-32,45,-45,62,-62,81,-81,112,-112})
                    for(double along:{0.,.13,-.13,.23,-.23,.34,-.34}){
                        auto p=m+u*(along*remain)+side*off;
                        if(crossesBox(a,b,{p.x-hw,p.y-hh,2*hw,2*hh},3.))continue;
                        if(!placeNoteFits(p,hw,hh))continue;
                        const Point origin=m+u*(along*remain), toward=(p-origin)*(1./std::abs(double(off)));
                        const double border=min(hw/max(.0001,std::abs(toward.x)),hh/max(.0001,std::abs(toward.y)));
                        const Point end=p-toward*(border+3.);
                        const bool leader=length(end-origin)>=5. && clearLeader(origin,end);
                        candidates.push_back({p,origin,end,std::abs(off)+std::abs(along)*remain*.55+(leader?0.:148.),leader});
                    }
                if(!candidates.empty()){
                    const auto best=std::min_element(candidates.begin(),candidates.end(),[](const Candidate& a,const Candidate& b){return a.score<b.score;});
                    at=best->at;useLeader=best->leader;leaderA=best->origin;leaderB=best->end;
                }
            }
            if(length(at-m)<.01){
                line(a,m-u*gap,ink,1.12);line(m+u*gap,b-u*7.5,ink,1.12);
            }else{
                line(a,b-u*7.5,ink,1.12);
                if(useLeader)line(leaderA,leaderB,mono?0x9aa2a2:0x83a29e,.8);
            }
            annotation(at,words,12.,ink,1.25);
        }else line(a,b-u*7.5,ink,1.12);
        path({b,b-u*8.+side*3.4,b-u*8.-side*3.4},-1,0.,Dash::Solid,ink,true);
    }
    void symbol(Point a,Symbol sym,double r,int ink,int fill,double pen){
        if(sym==Symbol::Unspecified){
            double d=r*1.18;
            path({{a.x,a.y-d},{a.x+d,a.y},{a.x,a.y+d},{a.x-d,a.y}},ink,pen,Dash::Solid,fill,true);
        }else if(sym==Symbol::InducedAbortion){
            line(a-Point{r*.48,r*.48},a+Point{r*.48,r*.48},ink,pen);
            line(a+Point{-r*.48,r*.48},a+Point{r*.48,-r*.48},ink,pen);
        }else if(sym==Symbol::Pregnancy){
            path({{a.x,a.y-r},{a.x+r,a.y+r*.68},{a.x-r,a.y+r*.68}},ink,pen,Dash::Solid,fill,true);
        }else if(sym==Symbol::Miscarriage){
            const double dot=r*.25;box({a.x-dot,a.y-dot,dot*2,dot*2},ink,ink,pen,true);
        }else if(sym==Symbol::Stillbirth){
            const double dot=r*.52;box({a.x-dot,a.y-dot,dot*2,dot*2},ink,fill,pen);
            cross(a,dot*.71,ink,pen);
        }else if(sym==Symbol::Nonbinary){
            vector<Point> arch{a+Point{-r,r},a+Point{-r,-r*.10}};
            for(int i=0;i<=22;i++){
                const double t=3.141592653589793*(1.+i/22.);
                arch.push_back(a+Point{std::cos(t)*r,-r*.10+std::sin(t)*r*.9});
            }
            arch.push_back(a+Point{r,r});
            path(std::move(arch),ink,pen,Dash::Solid,fill,true);
        }else if(sym==Symbol::TransMale||sym==Symbol::TransFemale){
            const double core=r*.79;
            box({a.x-r,a.y-r,r*2,r*2},ink,fill,pen,sym==Symbol::TransFemale);
            box({a.x-core,a.y-core,core*2,core*2},ink,fill,pen*.8,sym==Symbol::TransMale);
        }else if(sym==Symbol::Pet){
            const double q=r*.80;
            path({a+Point{0.,-q},a+Point{q,0.},a+Point{0.,q},a+Point{-q,0.}},ink,pen,Dash::Solid,fill,true);
        }else if(sym==Symbol::Institution){
            box({a.x-r*1.18,a.y-r*.43,r*2.36,r*.86},ink,fill,pen);
        }else box({a.x-r,a.y-r,r*2,r*2},ink,fill,pen,sym==Symbol::Female);
    }
    void historyMarker(Point a,Symbol sym,double r,unsigned flags,int ink){
        if(prenatal(sym)||!flags)return;
        // Keep the outer identity outline recognizable while using the existing
        // optional health marks in its safely inset area.
        if(sym==Symbol::Nonbinary)r*=.77;
        sym=baseGender(sym);
        const double shell=r*.91;
        for(int k=0;k<2;++k)if(flags&(1u<<k)){
            vector<Point> p;
            if(sym==Symbol::Female){
                for(int i=0;i<=22;++i){
                    double angle=(k==0?1.5707963267948966:0.)+3.141592653589793*i/22.;
                    p.push_back(a+Point{std::cos(angle)*shell,std::sin(angle)*shell});
                }
            }else if(sym==Symbol::Unspecified){
                const double d=shell*1.18;
                p=k==0?vector<Point>{a-Point{0,d},a-Point{d,0},a+Point{0,d}}:
                       vector<Point>{a-Point{d,0},a+Point{0,d},a+Point{d,0}};
            }else{
                p=k==0?vector<Point>{a-Point{shell,shell},a-Point{0,shell},a+Point{0,shell},a+Point{-shell,shell}}:
                       vector<Point>{a+Point{-shell,0},a+Point{shell,0},a+Point{shell,shell},a+Point{-shell,shell}};
            }
            path(std::move(p),-1,0.,Dash::Solid,ink,true);
        }
    }
    vector<Point> healthOutline(Point a,Symbol s,double r){
        if(s==Symbol::Female||s==Symbol::TransFemale){
            vector<Point> v;
            for(int i=0;i<48;i++){double t=6.283185307179586*i/48.;v.push_back(a+Point{r*std::cos(t),r*std::sin(t)});}
            return v;
        }
        if(s==Symbol::Unspecified)return {a+Point{-r,0},a+Point{0,-r},a+Point{r,0},a+Point{0,r}};
        if(s==Symbol::Nonbinary){
            vector<Point> v{a+Point{-r,r},a+Point{-r,-r*.10}};
            for(int i=0;i<=30;i++){double t=3.141592653589793*(1.+i/30.);v.push_back(a+Point{r*std::cos(t),-.10*r+.9*r*std::sin(t)});}
            v.push_back(a+Point{r,r});return v;
        }
        return {a+Point{-r,-r},a+Point{r,-r},a+Point{r,r},a+Point{-r,r}};
    }
    void clinical(Point a,Symbol s,double r,Health status,int ink){
        if(status==Health::None||prenatal(s))return;
        const auto ring=healthOutline(a,s,r*.92);
        auto cut=[](vector<Point> list,bool axis,double at,bool larger){
            vector<Point> out;
            if(list.empty())return out;
            auto value=[&](Point p){return (axis?p.y:p.x)-at;};
            auto inside=[&](double v){return larger?v>=-1e-8:v<=1e-8;};
            for(size_t i=0;i<list.size();++i){
                Point p=list[i],q=list[(i+1)%list.size()];double u=value(p),v=value(q);
                if(inside(u))out.push_back(p);
                if(inside(u)!=inside(v)&&abs(u-v)>1e-8)out.push_back(p+(q-p)*(u/(u-v)));
            }
            return out;
        };
        auto fill=[&](vector<Point> v){if(v.size()>=3)path(std::move(v),-1,0.,Dash::Solid,ink,true);};
        auto left=cut(ring,false,a.x,false),below=cut(ring,true,a.y,true);
        auto lowerLeft=cut(left,true,a.y,true);
        if(status==Health::Illness||status==Health::Both)fill(left);
        if(status==Health::Substance||status==Health::Both)fill(below);
        if(status==Health::SuspectedSubstance){
            const double step=max(2.,r*.21);
            for(double c=-r*2.;c<=r*2.;c+=step){
                // Intersect diagonal x+y=c with the clipped lower half.
                vector<Point> at;
                for(size_t i=0;i<below.size();++i){
                    const auto p=below[i],q=below[(i+1)%below.size()];
                    const double u=p.x+p.y-a.x-a.y-c,v=q.x+q.y-a.x-a.y-c;
                    if(u*v<=0.&&abs(u-v)>1e-8)at.push_back(p+(q-p)*(u/(u-v)));
                }
                if(at.size()>=2)line(at[0],at[1],ink,max(.8,r*.055));
            }
            line(a+Point{-r*.92,0},a+Point{r*.92,0},ink,max(.8,r*.055));
        }
        if(status>=Health::IllnessRemission){
            fill(lowerLeft);
            const double inset=r*.91,stroke=max(.8,r*.056);
            line(a+Point{0,status==Health::SubstanceRecovery?0.:-inset},a+Point{0,inset},ink,stroke);
            line(a+Point{-inset,0},a+Point{status==Health::IllnessRemission?0.:inset,0},ink,stroke);
        }
    }
    void cross(Point a,double r,int ink,double pen){
        line(a-Point{r,r},a+Point{r,r},ink,pen);
        line(a-Point{r,-r},a+Point{r,-r},ink,pen);
    }
    bool obstructed(Box b,int self){
        auto hit=[&](Box q,double pad){return b.x<q.right()+pad&&b.right()>q.x-pad&&b.y<q.bottom()+pad&&b.bottom()>q.y-pad;};
        for(auto& [id,t]:s.targets)if(id!=self&&hit(t,1.7))return true;
        auto segment=[&](Point a,Point z,double pad){
            auto v=z-a;double u=0.,w=1.;
            auto clip=[&](double p,double q){
                if(std::abs(p)<1e-8)return q>=0;
                const double t=q/p;
                if(p<0)u=max(u,t);else w=min(w,t);
                return u<=w;
            };
            return clip(-v.x,a.x-b.x+pad)&&clip(v.x,b.right()+pad-a.x)&&
               clip(-v.y,a.y-b.y+pad)&&clip(v.y,b.bottom()+pad-a.y);
        };
        for(auto& m:s.marks){
            if(!hit(m.box,2.3))continue;
            if(m.shape==Shape::Text)return true;
            if(m.ink<0||m.pts.size()<2)continue;
            for(size_t i=1;i<m.pts.size();i++)if(segment(m.pts[i-1],m.pts[i],max(1.7,m.pen*.5+.8)))return true;
        }
        return false;
    }
    void dateNear(Point a,const wstring& value,int sign,int self){
        if(value.empty())return;
        const double size=12.,w=measure(value,size)+6.,h=size*1.4;
        for(double rise:{42.,57.,73.,91.,114.})for(double side:{0.,22.,45.,73.}){
            const Point p{a.x+sign*(radius+7.+side+w*.5),a.y-rise};
            if(!obstructed({p.x-w*.5,p.y-h*.5,w,h},self)){text(p,value,size,soft);return;}
        }
        // Last resort outside any diagram mark on the requested side. Dates
        // remain visible and unbacked even after deliberate manual overlap.
        double edge=a.x;
        for(auto& m:s.marks)edge=sign<0?min(edge,m.box.x):max(edge,m.box.right());
        text({edge+sign*(16.+w*.5),a.y-57.},value,size,soft);
        s.warnings.push_back(L"날짜가 선과 겹쳐 기호 바깥으로 옮겨 표시했습니다.");
    }
    void cultureMark(Point a,unsigned flags,double factor=1.){
        if(!flags)return;
        const int color=mono?fg:0x955f54;
        line(a,a-Point{0.,32.*factor},color,max(1.,1.7*factor));
        const int count=(flags&1)?2:1;
        for(int lane=0;lane<count;++lane){
            vector<Point> curve;
            for(int i=0;i<=24;++i){
                const double t=i/24.;
                curve.push_back(a+Point{(t-.5)*29.*factor,(-17.-lane*7.+std::sin(t*6.283185307179586)*3.6)*factor});
            }
            path(std::move(curve),color,max(1.,1.55*factor));
        }
    }
    void person(const Person& p,const Caption& cap,bool focus,bool ages,bool history,bool identifiers,bool context){
        auto a=s.centers.at(p.id);
        const Symbol shown=identifiers?p.symbol:baseGender(p.symbol);
        int color=focus?accent:fg;
        int fill=focus&&!mono?0xe2f4ef:0xffffff;
        PersonMarks hit{p.id,s.marks.size()};
        const bool ageWithMarker=ages&&!p.age.empty()&&!p.marker.empty()&&!p.deceased&&!prenatal(p.symbol)&&!contextOnly(p.symbol);
        const Point ageAt=ageWithMarker?a+Point{0.,-3.5}:a;
        const double ageSize=ageWithMarker?15.:(p.age.size()==3?15.:18.);
        if(focus)symbol(a,shown,radius+5,color,0xffffff,2.1);
        symbol(a,shown,radius,color,fill,focus?2.45:2.15);
        if(history&&(p.history||p.health!=Health::None)&&!prenatal(p.symbol)&&!contextOnly(p.symbol)){
            if(p.health==Health::None)historyMarker(a,shown,radius,p.history,mono?0x3c3c3c:0x52676d);
            else clinical(a,shown,radius,p.health,mono?0x333333:0x52676d);
            if(p.deceased)cross(a,shown==Symbol::Unspecified?17:22,0x101010,2.3);
            else if(ages&&!p.age.empty())
                text(ageAt,p.age,ageSize,0xffffff,true,false,10000,0x192b30,1.10);
        }else if(!prenatal(p.symbol)&&!contextOnly(p.symbol)){
            if(p.deceased)cross(a,shown==Symbol::Unspecified?17:22,color,2.0);
            else if(ages&&!p.age.empty())text(ageAt,p.age,ageSize,color,true);
        }
        if(identifiers&&p.orientation&&!prenatal(p.symbol)&&!contextOnly(p.symbol)){
            const double q=p.age.empty()?12.:4.5;
            const Point o=a+Point{0.,p.age.empty()?0.:-17.};
            path({o+Point{-q,-q*.59},o+Point{q,-q*.59},o+Point{0,q}},mono?fg:0x914737,1.42,Dash::Solid,-1,true);
        }
        if(!p.marker.empty()&&!prenatal(p.symbol)){
            const auto center=a+Point{0,ageWithMarker?15.:(ages&&!p.age.empty()?13.:0.)};
            annotation(center,p.marker,ageWithMarker?12.:(ages&&!p.age.empty()?15.:23.),color);
        }
        hit.symbolEnd=s.marks.size();
        if(context&&!prenatal(p.symbol)&&!contextOnly(p.symbol)&&p.culture)cultureMark(a-Point{0,radius+3.},p.culture);
        if(ages&&!contextOnly(p.symbol)){
            if(prenatal(p.symbol))dateNear(a,p.event,-1,p.id);
            else {dateNear(a,p.born,-1,p.id);if(p.deceased)dateNear(a,p.died,1,p.id);}
        }
        hit.caption=s.marks.size();
        if(history&&p.healthTags&&!prenatal(p.symbol)){
            wstring mark;for(int i=0;i<3;++i)if(p.healthTags&(1u<<i)){if(!mark.empty())mark+=L" ";mark+=wstring(1,L"SOL"[i]);}
            text(a+Point{radius+8.+measure(mark,11)*.5,18.},mark,11,soft,true);
        }
        double y=a.y+43;
        if(p.symbol==Symbol::Unspecified&&focus)y+=5;
        if(contextOnly(p.symbol)){
            text({a.x,y-9.},symbolName(p.symbol),12,soft,true);y+=8;
        }
        for(auto& t:cap.names){text({a.x,y},t,16,color,true,true);y+=21;}
        if(!cap.age.empty()){text({a.x,y},cap.age,13,soft);y+=21;}
        if(!cap.life.empty())y+=3.;
        for(auto& t:cap.life){text({a.x,y-2},t,12,soft);y+=18;}
        for(auto& t:cap.detail){text({a.x,y-2},t,13,soft,false,true);y+=18;}
        hit.last=s.marks.size();s.people.push_back(hit);
    }
    void pairLine(Point a,Point b,Kind type,bool legend=false,bool shared=false){
        if(a.x>b.x)std::swap(a,b);
        Point delta=b-a;double size=length(delta);if(size<1)return;
        Point u=delta*(1./size),v={-u.y,u.x};
        auto style=shared||type==Kind::Dating?Dash::Dotted:type==Kind::Partners||type==Kind::SecretAffair?Dash::Broken:Dash::Solid;
        line(a,b,net,1.9,style);
        if(type==Kind::Committed)line(a-v*4.,b-v*4.,net,1.55,Dash::Dotted);
        if(type==Kind::SecretAffair){
            Point m=(a+b)*.5-v*(legend?5.:8.);
            const int color=mono?fg:0xb04833;const double q=legend?4.1:6.3;
            path({m-v*q,m+u*q+v*q,m-u*q+v*q},color,1.,Dash::Solid,color,true);
        }
        if(type==Kind::Separated||type==Kind::Divorced){
            auto m=(a+b)*.5+u*(legend?0.:-min(size*.14,22.));
            Point slash=u*(legend?3.:4.)-v*(legend?6.:9.);
            if(type==Kind::Divorced){
                line(m-u*3.2-slash,m-u*3.2+slash,fg,2.);
                line(m+u*3.2-slash,m+u*3.2+slash,fg,2.);
            }else line(m-slash,m+slash,fg,2.);
        }
    }
    void bond(Point a,Point b,Kind k,bool legend=false,bool head=true){
        Point delta=b-a;double size=length(delta);
        if(size<1)return;
        Point u=delta*(1./size),v={-u.y,u.x};
        int c=mono?fg:(k==Kind::Distant?0x626c7b:(k==Kind::Close||k==Kind::Fused)?0x007868:0xb04833);
        double step=legend?2.1:2.6;
        if(k==Kind::Close||k==Kind::Fused||k==Kind::Mixed){
            auto gap=k==Kind::Fused?step*1.62:k==Kind::Mixed?step*2:step;
            for(int sign:{-1,1})line(a+v*(gap*sign),b+v*(gap*sign),k==Kind::Mixed&&!mono?accent:c,1.7);
            if(k==Kind::Fused)line(a,b,c,1.7);
        }
        if(k==Kind::Conflict||k==Kind::Mixed||k==Kind::FusedConflict||k==Kind::PhysicalAbuse||k==Kind::EmotionalAbuse||k==Kind::SexualAbuse||k==Kind::NegativeFocus){
            const bool rail=k==Kind::FusedConflict||k==Kind::SexualAbuse;
            const Point end=directed(k)&&head?b-u*(legend?5.:8.):b;
            if(rail){
                for(int sign:{-1,1})line(a+v*(step*sign*2.15),end+v*(step*sign*2.15),c,1.45);
                if(k==Kind::FusedConflict)line(a,end,c,1.45);
            }else if(k==Kind::NegativeFocus)line(a,end,c,1.35);
            const int count=int(std::clamp(length(end-a)/(legend?4.4:6.1),4.,260.));
            const double amp=k==Kind::Mixed||rail?step*1.2:(legend?3.2:4.5);
            vector<Point> z{a};
            for(int i=1;i<count;++i)z.push_back(a+(end-a)*(double(i)/count)+v*(i%2==1?amp:-amp));
            z.push_back(end);path(std::move(z),c,1.85);
        }
        if(k==Kind::Spiritual){
            if(!mono)c=0x6d5888;
            const int n=int(std::clamp(size/2.3,12.,220.));
            const int waves=max(2,int(size/(legend?13.:17.)));
            for(int lane:{-1,1}){
                vector<Point> w;
                for(int i=0;i<=n;i++){
                    const double f=double(i)/n;
                    w.push_back(a+delta*f+v*(lane*(std::sin(f*waves*6.283185307179586)*(legend?2.2:3.5))));
                }
                path(std::move(w),c,1.55);
            }
        }
        if(k==Kind::FocusedOn||k==Kind::Caretaker||k==Kind::Connected)line(a,b,mono?fg:0x317668,1.8);
        if(k==Kind::InstitutionalTie)line(a,b,mono?fg:0x466867,1.65,Dash::Broken);
        if(directed(k)&&head){
            if(k==Kind::FocusedOn||k==Kind::Caretaker)c=mono?fg:0x317668;
            const double L=min(size*.25,legend?5.5:8.5),W=L*.62;
            const bool filled=k==Kind::PhysicalAbuse||k==Kind::SexualAbuse||k==Kind::FocusedOn||k==Kind::NegativeFocus;
            auto arrow=[&](Point tip){
                if(filled)path({tip-u*L+v*W,tip,tip-u*L-v*W},c,1.4,Dash::Solid,c,true);
                else path({tip-u*L+v*W,tip,tip-u*L-v*W},c,1.55);
            };
            arrow(b);if(k==Kind::Caretaker)arrow(b-u*(L+2.));
        }
        if(k==Kind::Distant)line(a,b,c,2.,Dash::Broken);
        if(k==Kind::Cutoff||k==Kind::CutoffRepaired){
            auto m=(a+b)*.5;
            double gap=min(size*.16,5.);
            line(a,m-u*gap,c,1.8);line(m+u*gap,b,c,1.8);
            for(int sign:{-1,1}){
                auto p=m+u*(gap*sign);auto h=v*(legend?6.:9.);
                line(p-h,p+h,c,2.);
            }
            if(k==Kind::CutoffRepaired){
                const double ring=legend?3.0:4.2;
                box({m.x-ring,m.y-ring,ring*2,ring*2},c,0xffffff,1.6,true);
            }
        }
    }
    // A cut-off has one break, even if the line bends around a label.
    void branch(Point a,Point b,Kind k){
        if(k==Kind::Cutoff||k==Kind::CutoffRepaired)line(a,b,mono?fg:0xb04833,1.8);
        else bond(a,b,k);
    }
    void emotional(const Link& r,const Document& d){
        Point a=s.centers.at(r.a),b=s.centers.at(r.b);
        if(r.kind==Kind::PlainArrow){
            const bool reverse=std::any_of(d.links.begin(),d.links.end(),[&](const Link& q){return q.kind==Kind::PlainArrow&&q.a==r.b&&q.b==r.a;});
            directional(a,b,d.display.labels?r.label:L"",radius+(d.focus==r.a?5:0),reverse||std::abs(a.x-b.x)<10.,radius+(d.focus==r.b?5:0),
                d.person(r.a)->symbol==Symbol::Female,d.person(r.b)->symbol==Symbol::Female,
                d.person(r.a)->symbol==Symbol::Unspecified,d.person(r.b)->symbol==Symbol::Unspecified);
            return;
        }
        if(directed(r.kind)){
            const Point dlt=b-a;
            vector<Point> p{a};
            const double side=dlt.x<0?-1.:1.;
            if(std::abs(dlt.y)<52.){
                double y=min(a.y,b.y)-55.;
                for(auto& q:d.people)if(q.id!=r.a&&q.id!=r.b){
                    auto c=s.centers.at(q.id);
                    if(c.x>min(a.x,b.x)&&c.x<max(a.x,b.x)&&std::abs(c.y-a.y)<55.)y=min(y,c.y-60.);
                }
                p.push_back({a.x+side*20.,y});p.push_back({b.x-side*20.,y});
            }else if(std::abs(dlt.x)<77.){
                const double edge=max(s.targets.at(r.a).right(),s.targets.at(r.b).right())+22.;
                p.push_back({edge,a.y});p.push_back({edge,b.y});
            }
            p.push_back(b);
            const auto dv=p.back()-p[p.size()-2];const double len=length(dv);
            if(len<2.)return;
            const auto dir=dv*(1./len);
            const double rim=radius+(r.b==d.focus?5.:0.);
            const auto sym=d.display.genderDetails?d.person(r.b)->symbol:baseGender(d.person(r.b)->symbol);
            const double stop=(sym==Symbol::Female||sym==Symbol::TransFemale?rim:
                sym==Symbol::Unspecified?rim*1.18/(abs(dir.x)+abs(dir.y)):
                rim/max(abs(dir.x),abs(dir.y)))+3.5;
            if(len<=stop+1.)return;
            p.back()=p.back()-dir*stop;
            for(size_t k=1;k<p.size();++k)bond(p[k-1],p[k],r.kind,false,k+1==p.size());
            return;
        }
        if(a.x>b.x)std::swap(a,b);
        Point delta=b-a;
        double size=length(delta);if(size<.5)return;
        // Offset same-row emotional lines from the partnership. Align nearly
        // vertical links to one side so they cannot erase a parent stem.
        if(std::abs(delta.y)<52){
            double shift=15;
            for(auto& p:d.people)if(p.id!=r.a&&p.id!=r.b){
                auto c=s.centers.at(p.id);
                if(c.x>a.x&&c.x<b.x&&std::abs(c.y-a.y)<55){shift=60;break;}
            }
            bool pair=false;
            for(auto& q:d.links){
                if(group(q.kind)==Group::Couple&&pairOf(q.a,q.b)==pairOf(r.a,r.b))pair=true;
                if(group(q.kind)==Group::Parent&&pairOf(q.a,q.other)==pairOf(r.a,r.b))pair=true;
            }
            if(shift>40||pair){
                double level=min(a.y,b.y)-max(55.,shift);
                auto v1=Point{a.x+15,level},v2=Point{b.x-15,level};
                branch(a,v1,r.kind);bond(v1,v2,r.kind);branch(v2,b,r.kind);
            }else bond(a,b,r.kind);
        }else if(std::abs(delta.x)<50){
            double x=max(s.targets.at(r.a).right(),s.targets.at(r.b).right())+21;
            Point m1={x,a.y+std::clamp(delta.y*.15,-23.,23.)},m2={x,b.y-std::clamp(delta.y*.15,-23.,23.)};
            branch(a,m1,r.kind);bond(m1,m2,r.kind);branch(m2,b,r.kind);
        }else{
            Point upper=a.y<b.y?a:b,lower=a.y<b.y?b:a;
            int id=s.centers.at(r.a).y<s.centers.at(r.b).y?r.a:r.b;
            auto bounds=s.targets.at(id);
            double side=upper.x<lower.x?1.:-1.;
            double edge=side>0?bounds.right():bounds.x;
            double dist=std::abs(upper.x-edge)+6.;
            double projected=std::abs(upper.x-lower.x)*32./std::abs(upper.y-lower.y);
            if(dist>projected+10.){
                auto elbow=Point{edge+side*8.,upper.y+17.};
                branch(upper,elbow,r.kind);bond(elbow,lower,r.kind);
            }else{
                // A double line or a zigzag extends beyond its centre line.
                // When space at the name is marginal, move the hidden start
                // inside the upper symbol. Keep the lower endpoint and the
                // straight route, leaving wider labels to the elbow above.
                const double clearance=dist+(r.kind==Kind::Mixed?2.:0.);
                if(projected<clearance&&bounds.h>63.){
                    const double dy=std::abs(upper.y-lower.y);
                    const double offset=min(14.,(clearance-projected)*dy/(dy-32.));
                    (a.y<b.y?a:b).x+=side*offset;
                }
                bond(a,b,r.kind);
            }
        }
    }
};
Dash branchDash(Kind k){return k==Kind::Adopted||k==Kind::AdoptionDissolved?Dash::Broken:k==Kind::Foster?Dash::Broken:Dash::Solid;}
void drawFamilies(const Document& d,Brush& b,map<Pair,Family>& fam,const map<int,Caption>& cap){
    auto& s=b.s;int elevated=0;
    struct UnionRail {Point left,right;vector<std::pair<Point,Point>> stems;};
    map<Pair,UnionRail> rails;
    // Fix the visible union rail before calculating the sibling bus. When an
    // adult has been moved vertically, join the two symbols via a horizontal
    // rail and a vertical leg rather than using a slanted partnership line.
    for(auto& [key,f]:fam)if(f.b){
        auto a=s.centers.at(f.a),z=s.centers.at(f.b);
        if(a.x>z.x)std::swap(a,z);
        UnionRail rail{a,z,{}};
        if(f.elevated){
            const double y=min(a.y,z.y)-52.-22.*(elevated++%4);
            rail.left={a.x,y};rail.right={z.x,y};
            rail.stems={{a,rail.left},{z,rail.right}};
            f.join={a.x+(z.x-a.x)*.27,y};
        }else if(d.display.simple&&std::abs(a.y-z.y)<12.){
            const double y=max(a.y,z.y)+radius+21.;
            rail.left={a.x,y};rail.right={z.x,y};
            rail.stems={{a+Point{0,radius},rail.left},{z+Point{0,radius},rail.right}};
            f.join={f.join.x,y};
        }else if(std::abs(a.y-z.y)>.01){
            if(z.x-a.x<radius*2.+8.){
                // Vertically aligned adults have no drawable rail between
                // their centers. Branch on a common outside lane instead.
                const auto top=a.y<=z.y?a:z,bottom=a.y<=z.y?z:a;
                const double skirt=max(s.targets.at(f.a).right(),s.targets.at(f.b).right())+31.;
                rail.left=top;rail.right={skirt,top.y};
                rail.stems={{{skirt,top.y},{skirt,bottom.y}},{{skirt,bottom.y},bottom}};
                f.join={skirt-15.,top.y};
            }else{
                const double y=min(a.y,z.y);
                rail.left={a.x,y};rail.right={z.x,y};
                if(a.y>y)rail.stems.push_back({rail.left,a});
                if(z.y>y)rail.stems.push_back({rail.right,z});
                f.join=(rail.left+rail.right)*.5;
            }
        }
        rails.emplace(key,std::move(rail));
    }
    // The midpoint of integer-laid-out adults may be half a unit away
    // from a single aligned child. Do not create a tiny horizontal stair.
    for(auto& [key,f]:fam)if(f.children.size()==1){
        const double x=s.centers.at(f.children.front()->b).x;
        bool underRail=false;
        if(auto it=rails.find(key);it!=rails.end()){
            const auto& rail=it->second;
            underRail=x>=rail.left.x+radius+5.&&x<=rail.right.x-radius-5.;
        }
        if(underRail||std::abs(f.join.x-x)<=3.)f.join.x=x;
    }
    // Each parent unit owns a lane. Overlapping horizontal buses on the
    // same y coordinate can make two unrelated parent units appear joined.
    struct Bus {const Family* family;double low,high,y;};
    vector<Bus> buses;
    for(auto& [key,f]:fam){
        if(f.children.empty())continue;
        const auto a=s.centers.at(f.a),z=f.b?s.centers.at(f.b):a;
        double bottom=max(a.y+cap.at(f.a).h,z.y+(f.b?cap.at(f.b).h:cap.at(f.a).h));
        const double joinX=f.join.x;
        double next=1e9,low=joinX,high=joinX;
        for(const auto* entry:f.children){const auto p=s.centers.at(entry->b);next=min(next,p.y);low=min(low,p.x);high=max(high,p.x);}
        if(high-low<.5)continue;
        const double desired=std::min(std::round((bottom+next-30)*.5),next-radius-12.);
        double level=desired,bestScore=1e12;
        // Once topmost and bottommost edges leave enough space, prefer a
        // short move upward. It keeps more lower child stems from crossing.
        const double upper=bottom+6,lower=next-28;
        for(int k=0;k<=2*int(buses.size())+2;++k){
            const double delta=k%2?-(k+1)/2.:k/2.;
            const double y=desired+14.*delta;
            if(k&&upper<lower&&(y<upper||y>lower))continue;
            double score=std::abs(delta)+.1*(delta>0.);
            for(const auto& prior:buses)if(min(prior.high,high)+4.>=max(prior.low,low)){
                const auto gap=std::abs(y-prior.y);
                if(gap<13.9)score+=gap<.1?1e6:100.+(14.-gap)*5.;
            }
            if(score<bestScore){bestScore=score;level=y;}
        }
        // Very dense manual layouts can consume the normal interval. A
        // nearby independent lane is still clearer than a coincident bus.
        if(bestScore>=100000.){
            for(size_t k=1;k<=buses.size()+1;++k){
                const double y=desired-12.*k;
                if(std::none_of(buses.begin(),buses.end(),[&](const Bus& prior){
                   return min(prior.high,high)+4.>=max(prior.low,low)&&std::abs(y-prior.y)<8.;
                })){level=y;break;}
            }
            s.warnings.push_back(L"가족 연결선이 가까이 모였습니다. 세대 사이 간격을 조정해 주세요.");
        }
        buses.push_back({&f,low,high,level});
    }
    auto vertical=[&](const Family& owner,Point a,Point z,int color,double pen,Dash dash=Dash::Solid){
        if(std::abs(a.x-z.x)>.5){b.line(a,z,color,pen,dash);return;}
        if(a.y>z.y)std::swap(a,z);
        vector<double> gaps;
        for(const auto& other:buses)if(other.family!=&owner&&a.x>=other.low-.2&&a.x<=other.high+.2&&
            other.y>a.y+4.&&other.y<z.y-4.)gaps.push_back(other.y);
        if(gaps.empty()){b.line(a,z,color,pen,dash);return;}
        std::sort(gaps.begin(),gaps.end());
        const double x=a.x;
        for(const auto y:gaps){
            if(y-3.>a.y)b.line(a,{x,y-3.},color,pen,dash);
            a.y=max(a.y,y+3.);
        }
        b.line(a,z,color,pen,dash);
    };
    for(auto& [key,f]:fam){
        int id=f.couple?f.couple->id:f.children.front()->id;
        b.current=id;
        if(f.b){
            const auto& rail=rails.at(key);
            const auto left=rail.left,right=rail.right;
            for(const auto& [a,z]:rail.stems)
                if(std::abs(a.x-z.x)<.01)vertical(f,a,z,b.net,1.8);else b.line(a,z,b.net);
            b.pairLine(left,right,f.couple?f.couple->kind:Kind::Married,false,!f.couple);
            if(f.couple && (f.couple->kind==Kind::Dating||f.couple->kind==Kind::Remarried||(d.display.labels&&!f.couple->label.empty()))){
                double limit=max(60.,min(186.,std::abs(right.x-left.x)-72.));
                auto label=f.couple->label;
                if(f.couple->kind==Kind::Dating||f.couple->kind==Kind::Remarried){
                    const wstring kind=kindName(f.couple->kind);label=kind+(d.display.labels&&!label.empty()?L" · "+label:L"");
                }
                auto labels=wrap(label,13,limit);
                for(size_t k=0;k<labels.size();++k)
                    {
                        const Point markCenter=(left+right)*.5-Point{0.,16.+18.*(labels.size()-1-k)};
                        bool has=false;for(size_t n=0;n<labels[k].size();++n)if(Brush::emojiEnd(labels[k],n)>n){has=true;break;}
                        if(has)b.annotation(markCenter,labels[k],13,b.soft);
                        else b.text(markCenter,labels[k],13,b.soft,false,true);
                    }
            }
        }
        if(f.children.empty())continue;
        double bottom=s.centers.at(f.a).y+cap.at(f.a).h;
        if(f.b)bottom=max(bottom,s.centers.at(f.b).y+cap.at(f.b).h);
        double next=1e9,low=f.join.x,high=f.join.x;
        for(auto* r:f.children){
            auto p=s.centers.at(r->b);
            next=min(next,p.y);
            // A twin pair attaches to the sibling rail at its junction, not at
            // either child's centre. Keep the parent stem in the rail extent.
            double branchX=p.x;
            if(auto tw=twinsOf(d,r->b)){
                const int other=tw->first==r->b?tw->second:tw->first;
                if(std::any_of(f.children.begin(),f.children.end(),[&](auto* q){return q->b==other;}))
                    branchX=(p.x+s.centers.at(other).x)*.5;
            }
            low=min(low,branchX);high=max(high,branchX);
        }
        if(next-bottom<54)s.warnings.push_back(L"부모와 자녀 사이의 간격을 넓혀 주세요.");
        double bus=std::round((bottom+next-30)*.5);
        for(const auto& q:buses)if(q.family==&f){bus=q.y;break;}
        auto childLine=[&](const Link& r,Point a,Point z){
            const bool adopted=r.kind==Kind::Adopted||r.kind==Kind::AdoptionDissolved;
            vertical(f,a,z,b.net,1.8,adopted?Dash::Solid:branchDash(r.kind));
            if(adopted)vertical(f,a+Point{4.5,0.},z+Point{4.5,0.},b.net,1.6,Dash::Broken);
        };
        auto drawAdoption=[&](const Link& r,Point p){
            if(r.kind!=Kind::AdoptionDissolved&&((r.kind!=Kind::Adopted&&r.kind!=Kind::Foster)||!d.display.labels||r.label.empty()))return;
            wstring label=r.kind==Kind::AdoptionDissolved?L"입양 후 파양":r.kind==Kind::Foster?L"위탁":L"입양";
            if(d.display.labels&&!r.label.empty())label+=L" · "+r.label;
            const auto lines=wrap(label,12,99);
            for(size_t i=0;i<lines.size();++i)b.text({p.x+66,bus+10.+15.*i},lines[i],12,b.soft,false,true);
        };
        b.current=f.children.front()->id;
        if(f.children.size()==1&&high-low<.5){
            auto* r=f.children.front();
            const auto child=s.centers.at(r->b);
            childLine(*r,f.join,child);drawAdoption(*r,child);
        }else{
            vertical(f,f.join,{f.join.x,bus},b.net,1.8);
            b.line({low,bus},{high,bus},b.net);
            std::set<int> drawnTwins;
            for(auto* r:f.children){
                b.current=r->id;
                auto p=s.centers.at(r->b);
                if(auto tw=twinsOf(d,r->b)){
                    if(drawnTwins.count(r->b))continue;
                    const int other=tw->first==r->b?tw->second:tw->first;
                    auto q=s.centers.at(other);if(p.x>q.x)std::swap(p,q);
                    drawnTwins.insert(r->b);drawnTwins.insert(other);
                    const Point junction{(p.x+q.x)*.5,bus};
                    b.line(junction,p,b.net,1.8);b.line(junction,q,b.net,1.8);
                    if(tw->type==Zygosity::Identical)b.line(junction+(p-junction)*.58,junction+(q-junction)*.58,b.fg,1.65);
                    if(tw->type==Zygosity::Unknown)b.text({junction.x,bus+max(10.,(min(p.y,q.y)-bus)*.36)},L"?",13.,b.soft,true);
                 }else childLine(*r,{p.x,bus},p);
              drawAdoption(*r,p);
            }
        }
    }
    b.current=0;
}
struct RoleCaption {int id,tone;Point a,z;vector<wstring> lines;bool onRail;};
vector<RoleCaption> drawAdditional(const Document& d,Brush& b){
    // An explicitly entered placement or donor role remains distinct from
    // the child's birth line; one child ID and one symbol are kept.
    vector<RoleCaption> captions;
    std::map<int,int> order;
    std::map<Pair,int> ports;
    for(auto& r:d.links){
        if(!reproductiveRole(r.kind)&&!secondaryParent(d,r))continue;
        if(sensitive(r.kind)&&!d.display.sensitiveBonds)continue;
        b.current=r.id;
        auto child=b.s.centers.at(r.b),origin=b.s.centers.at(r.a);
        if(r.other)origin=(origin+b.s.centers.at(r.other))*.5;
        const double sign=origin.x<=child.x?-1.:1.;
        const int rank=order[r.b]++;
        const double level=std::min(5,rank)*9.;
        const double x=child.x+sign*(radius+29.+level);
        const double left=std::min(origin.x,x),right=std::max(origin.x,x);
        double rail=origin.y+42.;
        if(!reproductiveRole(r.kind)){
            for(auto& [id,t]:b.s.targets)if(id!=r.b&&t.right()>=left&&t.x<=right&&std::abs(b.s.centers.at(id).y-origin.y)<=33.)
                rail=std::max(rail,t.bottom()+9.);
            const double lowest=std::max(b.s.targets.at(r.a).bottom(),r.other?b.s.targets.at(r.other).bottom():0.);
            rail=std::clamp(std::max(rail,lowest+10.)+level,origin.y+32.,std::max(origin.y+32.,child.y-50.));
            if(origin.y+56.>child.y)b.s.warnings.push_back(L"출생과 양육의 연결선을 구별할 수 있도록 양육 가족과 자녀의 간격을 넓혀 주세요.");
        }else rail=std::min(origin.y-37.-level,child.y-47.);
        // Different arrows on the same side use separate entry ports.
        const int entry=ports[{r.b,int(sign)}]++;
        const double lift=entry==0?0.:std::min(2,(entry+1)/2)*11.*(entry%2?1.:-1.);
        const Point mid1{origin.x,rail},mid2{x,rail},end{x,child.y+lift};
        const auto target=d.person(r.b);
        const double tipW=prenatal(target->symbol)?radius+3.:0.;
        const Point tip{child.x+sign*tipW,child.y+lift};
        const int tone=b.mono?b.fg:0x526969;
        const bool adopted=r.kind==Kind::Adopted||r.kind==Kind::AdoptionDissolved;
        const auto side=[&](int fromId){
            auto a=b.s.centers.at(fromId);const auto z=b.s.targets.at(fromId);
            if(reproductiveRole(r.kind)){b.line(a,mid1,tone,1.65,Dash::Broken);return;}
            // Exit the caregiver's side, leaving their name clear of the stem.
            const double dir=x>=a.x?1.:-1.;
            const double sx=dir>0?z.right()+6.:z.x-6.;
            const Point q{sx,a.y},t{sx,rail};
            b.line(a+Point{dir*(radius*.95),0.},q,tone,1.6,Dash::Broken);
            b.line(q,t,tone,1.6,Dash::Broken);
            b.line(t,{x,rail},tone,1.65,Dash::Broken);
        };
        side(r.a);if(r.other)side(r.other);
        if(reproductiveRole(r.kind))b.line(mid1,mid2,tone,1.65,Dash::Broken);
        b.line(mid2,end,tone,1.65,Dash::Broken);
        if(adopted)b.line(mid2+Point{sign*4.,0.},end+Point{sign*4.,0.},tone,1.4);
        b.line(end,tip,tone,1.55,Dash::Broken);
        wstring name=kindName(r.kind);if(d.display.labels&&!r.label.empty())name+=L" · "+r.label;
        captions.push_back({r.id,tone,mid1,mid2,wrap(name,12.,151.),!reproductiveRole(r.kind)});
    }
    b.current=0;
    return captions;
}
void separateRoleCrossings(const Document& d,Scene& scene){
    // A crossing is not a new relationship. Break only the secondary
    // placement/donor stroke, preserving biological and emotional lines.
    // Endpoints and all own path segments remain joined. Neither an arrow
    // nor an extra marker is invented for a generic placement link.
    std::set<int> roles;
    for(auto& link:d.links)if(reproductiveRole(link.kind)||secondaryParent(d,link))roles.insert(link.id);
    if(roles.empty())return;
    auto all=std::move(scene.marks);
    scene.marks.reserve(all.size());
    auto cross=[](Point a,Point b){return a.x*b.y-a.y*b.x;};
    for(size_t i=0;i<all.size();++i){
        auto& m=all[i];
        if(m.shape!=Shape::Line||m.pts.size()!=2||!roles.count(m.linkId)){scene.marks.push_back(m);continue;}
        auto a=m.pts[0],vec=m.pts[1]-a;
        const double length=std::hypot(vec.x,vec.y);
        vector<std::pair<double,double>> gaps;
        if(length>18.){
            for(size_t j=0;j<all.size();++j){
                const auto& n=all[j];
                if(!n.linkId||n.linkId==m.linkId||n.shape!=Shape::Line||n.pts.size()<2||
                    (roles.count(n.linkId)&&m.linkId<n.linkId)||
                    n.box.x>m.box.right()+1.||n.box.right()<m.box.x-1.||
                    n.box.y>m.box.bottom()+1.||n.box.bottom()<m.box.y-1.)continue;
                for(size_t k=1;k<n.pts.size();++k){
                    const auto c=n.pts[k-1],delta=n.pts[k]-c;
                    const double den=cross(vec,delta),len=std::hypot(delta.x,delta.y);
                    if(len<2.||std::abs(den)<length*len*.17)continue;
                    const double at=cross(c-a,delta)/den,on=cross(c-a,vec)/den;
                    if(at*length<7.||at*length>length-7.||on<0.||on>1.)continue;
                    // Shared polyline joints are suppressed by matching
                    // relation IDs and the endpoint margins above.
                    const double gap=(3.3+std::max(m.pen,n.pen)*.6)/length;
                    gaps.push_back({at-gap,at+gap});
                }
            }
        }
        if(gaps.empty()){scene.marks.push_back(m);continue;}
        std::sort(gaps.begin(),gaps.end());
        auto section=[&](double f,double t){
            if((t-f)*length<1.2)return;
            Mark copy=m;const auto x=a+vec*f,z=a+vec*t;
            copy.pts={x,z};copy.box={min(x.x,z.x),min(x.y,z.y),std::abs(z.x-x.x),std::abs(z.y-x.y)};
            scene.marks.push_back(std::move(copy));
        };
        double last=0.;
        for(auto& [start,end]:gaps){section(last,start);last=max(last,end);}
        section(last,1.);
    }
}
void roleCaptions(Brush& b,const vector<RoleCaption>& captions){
    // Labels are placed after the geometry and the person symbols (including
    // optional dates/cultural markers), without a solid background.
    for(auto& c:captions){
        if(c.lines.empty())continue;
        const double size=12.,leading=16.;
        Point pos{};bool good=false;
        const vector<double> offsets=c.onRail?vector<double>{-15.,15.,-33.,32.,-53.,50.,-80.,78.}:
            vector<double>{-13.,13.,-30.,29.,-49.,45.,-72.,72.,-99.};
        const vector<double> shifts=c.onRail?vector<double>{0.}:vector<double>{0.,43.,-43.,76.,-76.};
        for(double offset:offsets) {
            for(double shift:shifts){
                for(double frac:{.52,.35,.68,.21,.81}){
                    auto p=c.a+(c.z-c.a)*frac;
                    p.x+=shift;
                    p.y+=offset-(offset<0.?leading*(c.lines.size()-1):0.);
                    bool clear=true;
                    for(size_t j=0;j<c.lines.size();++j){
                        const double w=measure(c.lines[j],size)+6.;
                        if(b.obstructed({p.x-w*.5,p.y+leading*j-size*.7,w,size*1.4},0)){clear=false;break;}
                    }
                    if(clear){pos=p;good=true;break;}
                }
                if(good)break;
            }
            if(good)break;
        }
        if(!good){
            double top=std::min(c.a.y,c.z.y);
            for(auto& m:b.s.marks)top=min(top,m.box.y);
            pos={(c.a.x+c.z.x)*.5,top-15.-leading*(c.lines.size()-1)};
        }
        b.current=c.id;
        for(size_t j=0;j<c.lines.size();++j)b.text(pos+Point{0.,leading*j},c.lines[j],size,c.tone);
    }
    b.current=0;
}
// A household is explicit. Merge the marked boxes only where a larger
// boundary does not falsely include another person.
void householdBoundary(Brush& b,Box q,int tone=-1,Dash style=Dash::Dotted){
    vector<Point> pts;
    double rad=min(19.,min(q.w,q.h)/2.);
    Point corners[]={{q.right()-rad,q.y+rad},{q.right()-rad,q.bottom()-rad},{q.x+rad,q.bottom()-rad},{q.x+rad,q.y+rad}};
    for(int i=0;i<4;++i)for(int j=0;j<=10;++j){
        double theta=(i-1+j/10.)*1.5707963267948966;
        pts.push_back(corners[i]+Point{std::cos(theta),std::sin(theta)}*rad);
    }
    pts.push_back(pts.front());b.path(std::move(pts),tone<0?(b.mono?0x595959:0x538174):tone,1.55,style);
}
void household(const Document& d,Brush& b){
    if(!d.display.household)return;
    vector<Box> homes,others;
    for(auto& p:d.people){
        Box r=b.s.targets.at(p.id);
        if(p.resident)homes.push_back({r.x-13,r.y-13,r.w+26,r.h+26});
        else others.push_back(r);
    }
    if(homes.empty())return;
    auto merge=[](Box a,Box z){
        double x=min(a.x,z.x),y=min(a.y,z.y);
        return Box{x,y,max(a.right(),z.right())-x,max(a.bottom(),z.bottom())-y};
    };
    auto safe=[&](Box x){
        for(auto& o:others)if(min(o.right(),x.right())>max(o.x,x.x)&&min(o.bottom(),x.bottom())>max(o.y,x.y))return false;
        return true;
    };
    Box all=homes.front();for(auto& q:homes)all=merge(all,q);
    if(safe(all)){householdBoundary(b,all);return;}
    // Keep adjacent marked people together. With someone else between
    // marked people, two smaller outlines are more accurate than one box.
    for(size_t i=0;i<homes.size();++i)for(size_t j=i+1;j<homes.size();){
        auto u=merge(homes[i],homes[j]);
        if(safe(u)){homes[i]=u;homes.erase(homes.begin()+j);}
        else ++j;
    }
    for(auto& r:homes)householdBoundary(b,r);
    b.s.warnings.push_back(L"다른 인물이 들어가지 않도록 같은 가구의 경계를 나누어 표시했습니다.");
}
struct HomeCaption {Box bounds;wstring title;int tone;};
vector<HomeCaption> drawHomes(const Document& d,Brush& b){
    vector<HomeCaption> labels;
    if(!d.display.household)return labels;
    constexpr int palette[]={0x3d7667,0x73578b,0x98623a,0x3b608b};
    auto merge=[](Box a,Box z){double x=min(a.x,z.x),y=min(a.y,z.y);return Box{x,y,max(a.right(),z.right())-x,max(a.bottom(),z.bottom())-y};};
    std::map<int,int> membership;
    size_t k=0;
    for(auto& home:d.homes){
        const int color=b.mono?0x595959:palette[k%4]; const Dash path=(k%2==0)?Dash::Broken:Dash::DashDot;++k;
        vector<Box> sections,others;
        for(auto& person:d.people){
            Box body=b.s.targets.at(person.id);
            if(!home.members.count(person.id)){others.push_back(body);continue;}
            const double pad=14.+std::min(3,membership[person.id]++)*7.;
            sections.push_back({body.x-pad,body.y-pad,body.w+pad*2.,body.h+pad*2.});
        }
        if(sections.empty())continue;
        auto safe=[&](Box x){
            for(auto& o:others)if(min(o.right(),x.right())>max(o.x,x.x)&&min(o.bottom(),x.bottom())>max(o.y,x.y))return false;
            return true;
        };
        Box all=sections.front();for(auto& q:sections)all=merge(all,q);
        if(safe(all))sections={all};
        else for(size_t i=0;i<sections.size();++i)for(size_t j=i+1;j<sections.size();){
            auto u=merge(sections[i],sections[j]);
            if(safe(u)){sections[i]=u;sections.erase(sections.begin()+j);}
            else ++j;
        }
        auto title=home.name;if(!home.period.empty())title+=L" · "+home.period;
        for(auto& section:sections){householdBoundary(b,section,color,path);labels.push_back({section,title,color});}
        if(sections.size()>1)b.s.warnings.push_back(L"다른 사람이 포함되지 않도록 ‘"+home.name+L"’ 가구의 경계를 나눴습니다.");
    }
    return labels;
}
bool captionClear(Brush& b,Point p,const vector<wstring>& lines,double size,double leading){
    for(size_t i=0;i<lines.size();++i){
        const double w=measure(lines[i],size)+6.,h=size*1.4;
        if(b.obstructed({p.x-w*.5,p.y+i*leading-h*.5,w,h},0))return false;
    }
    return true;
}
void livingLabels(const Document& d,Brush& b){
    if(!d.display.lifeContext&&!d.display.annualIncome)return;
    const double font=12.,lead=18.;
    for(const auto& hit:b.s.people){
        const auto& p=*d.person(hit.id);
        if(!p.hasContext()||prenatal(p.symbol)||contextOnly(p.symbol))continue;
        const auto center=b.s.centers.at(hit.id);
        double upperDate=center.y-41.,dateX=center.x;
        for(size_t j=hit.symbolEnd;j<hit.caption;++j){
            const auto& mark=b.s.marks[j];
            if(mark.shape!=Shape::Text||(mark.text!=p.born&&mark.text!=p.died))continue;
            if(mark.box.y<=upperDate){upperDate=mark.box.y;dateX=mark.box.x+mark.box.w*.5;}
        }
        auto textHalf=[&](const vector<wstring>& lines){
            double widest=0.;for(auto& t:lines)widest=max(widest,measure(t,font)+6.);
            return widest*.5;
        };
        // If another glyph forces a wide lateral offset, identify the
        // owner in text instead of leaving a floating financial annotation.
        // Hidden names stay hidden even in this exceptional case.
        const auto owner=d.display.names==Names::AsEntered?nameOf(p):numberName(p.id);
        auto namedContext=[&](vector<wstring>& lines,Point& at,double capY){
            auto tags=wrap(L"("+owner+L")",font,155.);
            if(tags.empty())return;
            vector<wstring> explicitOwner=tags;
            explicitOwner.insert(explicitOwner.end(),lines.begin(),lines.end());
            const auto delta=lead*double(tags.size());
            const double bottomMargin=lead*(explicitOwner.size()-1)+font*.70+2.;
            const Point q{at.x,min(at.y-delta,capY-bottomMargin)};
            for(double step:{0.,-14.,14.,-30.,30.,-49.,45.,-71.})for(double dx:{0.,-18.,18.,-37.,37.,-57.,57.,-87.,87.,-121.,121.}){
                const Point local{q.x+dx,min(q.y+step,capY-bottomMargin)};
                if(captionClear(b,local,explicitOwner,font,lead)){
                    at=local;lines=std::move(explicitOwner);return;
                }
            }
            // Unusually crowded layout: keep the annotation at this
            // generation's height in the margin, not over another family.
            double left=at.x,right=at.x;
            for(auto& m:b.s.marks){left=min(left,m.box.x);right=max(right,m.box.right());}
            const auto half=textHalf(explicitOwner);
            at={at.x<=center.x?left-half-20.:right+half+20.,q.y};
            lines=std::move(explicitOwner);
        };
        if(d.display.annualIncome&&!p.income.empty()){
            auto lines=wrap(L"연소득 "+p.income,font,172.);
            const double half=textHalf(lines);
            Point target{center.x,upperDate-12.-lead*(lines.size()-1)};bool done=false;
            for(double dy:{0.,18.,36.,56.,82.}){
                for(double x:{dateX,center.x,center.x-half-10.,center.x+half+10.,center.x-half-38.,center.x+half+38.,
                              center.x-half-66.,center.x+half+66.,center.x-half-103.,center.x+half+103.}){
                    Point q{x,target.y-dy};
                    if(!captionClear(b,q,lines,font,lead))continue;
                    target=q;done=true;break;
                }
                if(done)break;
            }
            if(!done){
                double top=upperDate;
                for(auto& m:b.s.marks)top=min(top,m.box.y);
                target={center.x,top-18.-lead*(lines.size()-1)};
            }
            if(!done||std::abs(target.x-dateX)>textHalf(lines)+18.||std::abs(target.x-center.x)>textHalf(lines)+18.)namedContext(lines,target,upperDate);
            for(size_t j=0;j<lines.size();++j)b.text(target+Point{0.,j*lead},lines[j],font,b.soft);
            upperDate=min(upperDate,target.y-10.);
        }
        if(d.display.lifeContext&&!p.residence.empty()){
            auto lines=wrap(L"거주 "+p.residence,font,182.);
            Point near{center.x,upperDate-11.};
            bool isConnected=false;
            if(auto parent=d.parents(hit.id)){
                double best=0.;
                for(auto& line:b.s.marks)if(line.shape==Shape::Line&&line.linkId==parent->id&&line.pts.size()==2){
                    auto start=line.pts[0],end=line.pts[1];
                    if(start.y>end.y)std::swap(start,end);
                    const auto height=end.y-start.y;
                    if(end.y<center.y-5.||std::abs(end.x-center.x)>4.||height<=best)continue;
                    best=height;near=start+(end-start)*.14;isConnected=true;
                }
            }
            Point target{};bool done=false;
            const double half=textHalf(lines);
            if(isConnected)for(double dy:{0.,17.,-17.,35.,-35.,52.,-53.}){
                for(double shift:{-10.,10.,-28.,28.,-48.,48.,-74.,74.}){
                    const Point q{near.x+shift+(shift>0.?half:-half),near.y+dy};
                    if(!captionClear(b,q,lines,font,lead))continue;
                    target=q;done=true;break;
                }
                if(done)break;
            }
            if(!done){
                for(double rise:{0.,19.,38.,60.,88.}){
                    for(double x:{dateX,center.x,center.x-half-14.,center.x+half+14.,center.x-half-42.,center.x+half+42.}){
                        const Point q{x,upperDate-12.-lead*(lines.size()-1)-rise};
                        if(!captionClear(b,q,lines,font,lead))continue;
                        target=q;done=true;break;
                    }
                    if(done)break;
                }
            }
            if(!done){
                double top=upperDate;
                for(auto& m:b.s.marks)top=min(top,m.box.y);
                target={center.x,top-16.-lead*(lines.size()-1)};
                b.s.warnings.push_back(L"거주지와 연결선이 겹쳐 거주지를 그림 위쪽에 표시했습니다.");
            }
            if(!done||std::abs(target.x-near.x)>textHalf(lines)+31.)namedContext(lines,target,center.y-35.);
            for(size_t j=0;j<lines.size();++j)b.text(target+Point{0.,j*lead},lines[j],font,b.soft);
        }
    }
}
void homeCaptions(Brush& b,const vector<HomeCaption>& labels){
    for(auto& c:labels){
        const auto lines=wrap(c.title,12.,185.); if(lines.empty())continue;
        auto q=c.bounds;
        const double y=q.y-12.-16.*(lines.size()-1);
        Point chosen{};bool good=false;
        for(double depth:{0.,20.,40.,63.,94.}){
            for(double x:{q.x+q.w*.5,q.x+q.w*.3,q.x+q.w*.7,q.x-38.,q.right()+38.}){
                const Point p{x,y-depth};
                if(captionClear(b,p,lines,12.,16.)){chosen=p;good=true;break;}
            }
            if(good)break;
        }
        if(!good){
            for(auto& m:b.s.marks)q.y=min(q.y,m.box.y);
            chosen={c.bounds.x+c.bounds.w*.5,q.y-18.-16.*(lines.size()-1)};
        }
        for(size_t i=0;i<lines.size();++i)b.text(chosen+Point{0.,16.*i},lines[i],12.,c.tone,true);
    }
}
void unionCaptions(const Document& d,Brush& b,const map<Pair,Family>& fam){
    if(!d.display.labels)return;
    // A stored current kind still controls the line. The chronology is
    // independent, explicitly dated, and always contains the older events.
    for(auto& [key,f]:fam){
        if(!f.couple||f.couple->events.empty())continue;
        const auto& r=*f.couple;
        vector<wstring> lines;
        for(auto& ev:r.events)lines.push_back(ev.date+L"  "+unionName(ev.action));
        const Point line=f.join;
        double leading=16.;
        const double reserve=(!r.label.empty()||r.kind==Kind::Dating||r.kind==Kind::Remarried)?58.:25.;
        Point p{};bool clear=false;
        for(double rise:{0.,20.,40.,64.,94.,132.,178.}){
            for(double dx:{0.,28.,-28.,72.,-72.,125.,-125.}){
                p={line.x+dx,line.y-reserve-rise-leading*(lines.size()-1)};
                if(captionClear(b,p,lines,12.,leading)){clear=true;break;}
            }
            if(clear)break;
        }
        if(!clear){
            double top=line.y;
            for(auto& m:b.s.marks)top=min(top,m.box.y);
            p={line.x,top-16.-leading*(lines.size()-1)};
        }
        const auto tail=p+Point{0.,leading*(lines.size()-1)+11.};
        const auto from=Point{line.x,line.y-4.};
        if(std::abs(tail.y-from.y)>12.){
            // This guide is hairline and never obscures any existing marks.
            const double length=std::hypot(tail.x-from.x,tail.y-from.y);
            bool safe=true;
            for(double at=6.;at<length-7.;at+=7.){
                auto check=from+(tail-from)*(at/length);
                if(b.obstructed({check.x-1.,check.y-1.,2.,2.},0)){safe=false;break;}
            }
            if(safe){b.current=r.id;b.line(from,tail,b.soft,1.1,Dash::Dotted);b.current=0;}
        }
        b.current=r.id;
        for(size_t i=0;i<lines.size();++i)b.text(p+Point{0.,leading*i},lines[i],12.,b.soft);
        b.current=0;
    }
}
struct Entry {int type; wstring label;double w;};
vector<Entry> keyEntries(const Document& d,const map<Pair,Family>& fam){
    vector<Entry> entries;
    auto add=[&](int type,const wstring& l){entries.push_back({type,l,(type<5?33.:49.)+measure(l,13)+18.});};
    bool sym[int(Symbol::Institution)+1]={},dead=false,orientation=false;unsigned culture=0;std::set<Kind> used;
    for(auto& p:d.people){
        sym[int(d.display.genderDetails?p.symbol:baseGender(p.symbol))]=true;dead|=p.deceased&&!prenatal(p.symbol)&&!contextOnly(p.symbol);
        if(!prenatal(p.symbol)&&!contextOnly(p.symbol)){orientation|=p.orientation;culture|=p.culture;}
    }
    for(int i=0;i<3;++i)if(sym[i])add(i,symbolName(Symbol(i)));
    if(sym[3])add(7,symbolName(Symbol::Pregnancy));
    if(sym[4])add(26,symbolName(Symbol::InducedAbortion));
    for(int i=5;i<=int(Symbol::Institution);++i)if(sym[i])add(100+i,symbolName(Symbol(i)));
    if(orientation&&d.display.genderDetails)add(120,L"성적 지향 표식(본인 확인)");
    if(d.display.personalContext&&(culture&1))add(121,L"이주 경험");
    if(d.display.personalContext&&(culture&2))add(122,L"둘 이상 문화에서 생활");
    if(d.display.history){
        bool psyche=false,substance=false;
        bool choices[int(Health::BothRecovery)+1]={};unsigned flags=0;
        for(auto& p:d.people)if(!prenatal(p.symbol)){
            if(p.health==Health::None){psyche|=(p.history&1)!=0;substance|=(p.history&2)!=0;}
            else choices[int(p.health)]=true;
            flags|=p.healthTags;
        }
        if(psyche)add(8,L"정신과적 병력");
        if(substance)add(9,L"약물 오남용");
        for(int i=1;i<=int(Health::BothRecovery);++i)if(choices[i])add(300+i,healthName(Health(i)));
        if(flags&1)add(311,L"흡연");
        if(flags&2)add(312,L"비만 기록");
        if(flags&4)add(313,L"언어 관련 어려움 기록");
    }
    bool twinKinds[3]={};for(auto& t:d.twinPairs)twinKinds[int(t.type)]=true;
    for(int i=0;i<3;++i)if(twinKinds[i])add(30+i,i==0?L"쌍둥이 · 접합성 미상":i==1?L"이란성 쌍둥이":L"일란성 쌍둥이");
    add(3,L"기준 인물");if(dead)add(4,L"사망");
    for(auto& r:d.links)if((d.display.bonds||group(r.kind)!=Group::Bond)&&(!sensitive(r.kind)||d.display.sensitiveBonds))used.insert(r.kind);
    if(d.display.household){
        if(std::any_of(d.people.begin(),d.people.end(),[](auto& p){return p.resident;}))add(6,L"같은 가구");
        if(std::any_of(d.homes.begin(),d.homes.end(),[](const HomeGroup& h){return !h.members.empty();}))add(6,L"이름을 붙인 가구");
    }
    for(auto type:used)add(int(type)>int(Kind::AdoptionDissolved)?200+int(type):10+int(type),kindName(type));
    for(auto& [key,f]:fam)if(f.b&&!f.couple){add(5,L"두 부모 · 관계 미지정");break;}
    return entries;
}
void drawLegend(Brush& b,const vector<Entry>& entries,double y){
    double w=b.s.width;
    b.line({27,y},{w-27,y},b.mono?0xb0b0b0:0xd5dfde,1.);
    size_t i=0;
    while(i<entries.size()){
        size_t j=i;double total=0;
        while(j<entries.size()&&total+entries[j].w<=w-46){total+=entries[j++].w;}
        if(j==i){total+=entries[j++].w;}
        // Avoid leaving one symbol stranded on a row by itself.
        if(j+1==entries.size() && j-i>=3){
            size_t target=(entries.size()-i+1)/2;
            double next=entries[j].w;
            while(j-i>target&&next+entries[j-1].w<=w-46){
                --j;total-=entries[j].w;next+=entries[j].w;
            }
        }
        double x=(w-total)*.5+6;y+=29;
        for(;i<j;++i){
            auto& e=entries[i];int type=e.type;
            if(type<5){
                Point a{x+10,y};
                if(type<3)b.symbol(a,Symbol(type),7.5,b.fg,0xffffff,1.6);
                if(type==3){
                    b.symbol(a,Symbol::Female,9,b.accent,0xffffff,1.6);
                    b.symbol(a,Symbol::Female,5.9,b.accent,b.mono?0xffffff:0xe2f4ef,1.4);
                }
                if(type==4){
                    b.symbol(a,Symbol::Male,7.4,b.fg,0xffffff,1.3);b.cross(a,6,b.fg,1.35);
                }
            }else if(type==7){
                b.symbol({x+14,y},Symbol::Pregnancy,8,b.fg,0xffffff,1.5);
            }else if(type==26){
                b.symbol({x+14,y},Symbol::InducedAbortion,10,b.fg,0xffffff,1.6);
            }else if(type>300&&type<=307){
                Point a{x+14,y};b.symbol(a,Symbol::Male,8,b.fg,0xffffff,1.4);
                b.clinical(a,Symbol::Male,8,Health(type-300),b.mono?0x333333:0x52676d);
            }else if(type>310&&type<=313){
                b.text({x+15,y},wstring(1,L"SOL"[type-311]),12,b.soft,true);
            }else if(type==120){
                Point a{x+13,y};const double q=7.;
                b.path({a+Point{-q,-q*.59},a+Point{q,-q*.59},a+Point{0,q}},b.fg,1.4,Dash::Solid,-1,true);
            }else if(type==121||type==122){
                b.cultureMark({x+15,y+9},type==121?1:2,.52);
            }else if(type>=100&&type<120){
                b.symbol({x+14,y},Symbol(type-100),8.2,b.fg,0xffffff,1.5);
            }else if(type==8||type==9){
                Point a{x+14,y};b.symbol(a,Symbol::Male,7.7,b.fg,0xffffff,1.5);
                b.historyMarker(a,Symbol::Male,7.7,type==8?1u:2u,b.mono?0x393939:0x52676d);
            }else if(type>=30&&type<=32){
                Point a{x+16,y-9},p{x+3,y+9},q{x+29,y+9};
                b.line(a,p,b.net,1.6);b.line(a,q,b.net,1.6);
                if(type==32)b.line(a+(p-a)*.58,a+(q-a)*.58,b.fg,1.6);
                if(type==30)b.text({x+20,y+2},L"?",9.,b.soft,true);
            }else if(type==6){
                householdBoundary(b,{x+1,y-8,31,16});
            }else{
                Point a{x,y},z{x+33,y};auto k=type==5?Kind::Child:Kind(type>=200?type-200:type-10);
                if(type==5||group(k)==Group::Couple)b.pairLine(a,z,k,true,type==5);
                else if(group(k)==Group::Parent){
                    b.line({x+5,y-7},{x+28,y-7},b.net,1.6);
                    if(reproductiveRole(k))b.line({x+16.5,y-7},{x+16.5,y+10},b.net,1.8,Dash::Broken);
                    else if(k==Kind::Adopted||k==Kind::AdoptionDissolved){
                        b.line({x+14,y-7},{x+14,y+10},b.net,1.65);
                        b.line({x+19,y-7},{x+19,y+10},b.net,1.65,Dash::Broken);
                    }else b.line({x+16.5,y-7},{x+16.5,y+10},b.net,1.8,branchDash(k));
                }
                else if(k==Kind::PlainArrow)b.directional(a,z);else b.bond(a,z,k,true);
            }
            b.text({x+(type<5?29.:43.)+measure(e.label,13)*.5,y},e.label,13,b.fg);
            x+=e.w;
        }
    }
    b.s.height=y+26;
}
} // namespace

vector<vector<Point>> dashSegments(const Mark& m){
    vector<vector<Point>> answer;
    if(m.pts.size()<2||m.dash==Dash::Solid)return answer;
    double pattern[4]={7.,5.,1.,4.};int n=2;
    if(m.dash==Dash::Dotted)pattern[0]=1.;
    if(m.dash==Dash::DashDot){pattern[0]=8.;pattern[1]=4.;n=4;}
    if(length(m.pts.back()-m.pts.front())<.0001){
        double perimeter=0.;
        for(size_t k=1;k<m.pts.size();++k)perimeter+=length(m.pts[k]-m.pts[k-1]);
        double period=std::accumulate(pattern,pattern+n,0.);
        if(perimeter<.01)return answer;
        double ratio=perimeter/(max(1.,std::round(perimeter/period))*period);
        for(int k=0;k<n;++k)pattern[k]*=ratio;
    }
    int phase=0;
    double remaining=pattern[0];
    vector<Point> stroke;
    for(size_t k=1;k<m.pts.size();++k){
        Point a=m.pts[k-1],b=m.pts[k];auto delta=b-a;
        double dist=length(delta);if(dist<1e-6)continue;
        Point unit=delta*(1./dist);
        double offset=0.;
        while(offset<dist-1e-6){
            double part=min(remaining,dist-offset);
            if(phase%2==0){
                if(stroke.empty())stroke.push_back(a+unit*offset);
                stroke.push_back(a+unit*(offset+part));
            }
            offset+=part;remaining-=part;
            if(remaining<1e-6){
                if(!stroke.empty()){answer.push_back(std::move(stroke));stroke.clear();}
                phase=(phase+1)%n;remaining=pattern[phase];
            }
        }
    }
    if(stroke.size()>=2)answer.push_back(std::move(stroke));
    return answer;
}
// Notes are part of the simplified view only. They are measured before the
// scene bounds are finalized, so a long note at an edge never clips.
static void drawPersonNotes(const Document& d,Brush& b){
    if(!d.display.simple)return;
    auto& sc=b.s;
    for(const auto& n:d.notes){
        if(n.text.empty())continue;
        const auto anchor=sc.centers.at(n.owner);
        const auto owner=sc.targets.at(n.owner);
        vector<wstring> rows;
        for(size_t start=0;;){
            const auto pos=n.text.find(L'\n',start);
            auto part=n.text.substr(start,(pos==wstring::npos? n.text.size():pos)-start);
            auto visual=wrap(part,12.,137.);
            if(visual.empty())rows.push_back(L"");else for(auto& v:visual)rows.push_back(std::move(v));
            if(pos==wstring::npos)break;start=pos+1;
        }
        double sum=0.;
        for(const auto& row:rows)sum=max(sum,measure(row,12.));
        const double w=std::clamp(sum+22.,74.,159.),h=rows.size()*17.+14.;
        Box card;
        auto fits=[&](Box q){
            if(!b.placeNoteFits({q.x+w*.5,q.y+h*.5},w*.5+3.,h*.5+3.))return false;
            for(const auto& a:sc.noteTargets){
                const Box other=a.second;
                if(q.x<other.right()+7.&&q.right()>other.x-7.&&q.y<other.bottom()+7.&&q.bottom()>other.y-7.)return false;
            }
            return true;
        };
        bool fit=false;
        if(n.placed){
            Box preferred{anchor.x+n.dx,anchor.y+n.dy,w,h};
            double score=1e10;
            for(int xx:{0,-18,18,-37,37,-60,60,-90,90,-132,132})
                for(int yy:{0,-18,18,-37,37,-60,60,-90,90,-132,132}){
                    const double cost=std::hypot(double(xx),double(yy));
                    if(cost>=score)continue;
                    auto q=preferred;q.x+=xx;q.y+=yy;
                    if(fits(q)){card=q;fit=true;score=cost;}
                }
        }
        if(!fit){
            for(double dist:{14.,30.,54.,84.,128.,178.,246.,335.,455.}){
                for(double dy:{0.,-25.,26.,-50.,51.,-77.,78.,-111.,112.}){
                    for(int side:{1,-1}){
                        Box q{side>0?owner.right()+dist:owner.x-dist-w,anchor.y+dy-h*.5,w,h};
                        if(fits(q)){card=q;fit=true;break;}
                    }
                    if(fit)break;
                }
                if(fit)break;
            }
            if(!fit){
                double edge=owner.right();
                for(const auto& a:sc.targets)edge=max(edge,a.second.right());
                for(const auto& a:sc.noteTargets)edge=max(edge,a.second.right());
                for(const auto& a:sc.marks)edge=max(edge,a.box.right());
                card={edge+16.,anchor.y-h*.5,w,h};
            }
        }
        sc.noteTargets[n.id]=card;
        // The note bounds are for hit-testing and spacing, not for drawing.
        double y=card.y+15.;
        for(const auto& raw:rows){
            const double ww=measure(raw,12.);
            b.annotation({card.x+10.+ww*.5,y},raw,12.,0x203834);
            y+=17.;
        }
    }
}
bool compile(const Document& d,Scene& result,wstring& error){
    std::map<int,int> level;if(!validate(d,error,&level))return false;
    Scene s;
    auto fam=families(d);
    map<int,Caption> cap;
    for(auto& p:d.people)cap[p.id]=caption(d,p);
    place(d,s,level,cap,fam);
    Brush b(s,d.display.mono,d.display.simple);
    if(!d.display.simple)household(d,b);
    const auto namedHomes=d.display.simple?decltype(drawHomes(d,b)){}:drawHomes(d,b);
    drawFamilies(d,b,fam,cap);
    auto roleLabels=d.display.simple?decltype(drawAdditional(d,b)){}:drawAdditional(d,b);
    if(d.display.bonds)for(auto& r:d.links)if(group(r.kind)==Group::Bond&&(!d.display.simple||r.kind==Kind::PlainArrow)&&(!sensitive(r.kind)||d.display.sensitiveBonds)){
        b.current=r.id;b.emotional(r,d);
    }
    b.current=0;
    if(!d.display.simple)separateRoleCrossings(d,s);
    for(auto& p:d.people)b.person(p,cap[p.id],p.id==d.focus,d.display.ages,d.display.history&&!d.display.simple,d.display.genderDetails&&!d.display.simple,d.display.personalContext&&!d.display.simple);
    if(!d.display.simple)livingLabels(d,b);
    roleCaptions(b,roleLabels);
    if(!d.display.simple)unionCaptions(d,b,fam);
    homeCaptions(b,namedHomes);
    drawPersonNotes(d,b);
    double l=1e9,r=-1e9,t=1e9,bt=-1e9;
    for(auto& m:s.marks){
        l=min(l,m.box.x);r=max(r,m.box.right());t=min(t,m.box.y);bt=max(bt,m.box.bottom());
    }
    // Preserve the old note extents without adding a visible fill or stroke.
    for(const auto& item:s.noteTargets){
        const auto& q=item.second;
        l=min(l,q.x);r=max(r,q.right());t=min(t,q.y);bt=max(bt,q.bottom());
    }
    for(const auto& tw:d.twinPairs)
        if(const auto warning=twinRecordWarning(d,tw.first,tw.second);!warning.empty()){
            s.warnings.push_back(L"쌍둥이 기록: "+warning);break;
        }
    for(auto& [id,p]:s.targets)for(auto& [other,q]:s.targets)if(id<other){
        if(min(p.right(),q.right())-max(p.x,q.x)>0&&min(p.bottom(),q.bottom())-max(p.y,q.y)>0)
            s.warnings.push_back(L"인물이나 이름이 겹칩니다. 인물을 끌어 옮기거나 자동 정렬을 눌러 주세요.");
    }
    auto entries=keyEntries(d,fam);
    double minW=d.people.size()<=2?370.:d.people.size()<=5?490.:640.;
    if(!d.display.legend||d.display.simple)minW=d.people.size()==1?185.:300.;
    s.width=std::ceil(max(max(minW,r-l+106.),min(740.,measure(d.title,21)+76.)));
    auto titles=wrap(d.title,21,s.width-62.);
    double header=titles.empty()?38.:45.+titles.size()*29.;
    double dx=(s.width-r-l)*.5,dy=header-t;
    s.worldOrigin={dx,dy};
    for(auto& m:s.marks){m.box.x+=dx;m.box.y+=dy;for(auto& p:m.pts){p.x+=dx;p.y+=dy;}}
    for(auto& [id,p]:s.centers)p=p+Point{dx,dy};
    for(auto& [id,p]:s.targets){p.x+=dx;p.y+=dy;}
    for(auto& [id,p]:s.noteTargets){p.x+=dx;p.y+=dy;}
    for(size_t i=0;i<titles.size();++i)b.text({s.width*.5,31.+29.*i},titles[i],21,b.fg,true);
    s.height=std::ceil(bt+dy+34.);
    if(d.display.legend&&!d.display.simple)drawLegend(b,entries,s.height-6.);
    if(s.width>d.display.widthMM*6.5 || s.height*d.display.widthMM/s.width>247.)
        s.warnings.push_back(L"지면에서 글자가 작아질 수 있습니다. 내보낼 너비와 인물 간격을 확인하세요.");
    result=std::move(s);return true;
}
int Scene::personAt(Point p) const{
    auto contains=[&](const Mark& m){
        if(m.shape==Shape::Line&&m.pts.size()==2){
            const auto a=m.pts[0],d=m.pts[1]-a,b=p-a;
            const auto dot=d.x*d.x+d.y*d.y;
            if(dot<.01)return false;
            const double t=std::clamp((b.x*d.x+b.y*d.y)/dot,0.,1.);
            return length(b-d*t)<=4.;
        }
        if(!m.box.contains(p))return false;
        if(m.shape==Shape::Ellipse){
            const auto x=(p.x-m.box.x)*2./m.box.w-1.,y=(p.y-m.box.y)*2./m.box.h-1.;
            return x*x+y*y<=1.;
        }
        if(m.shape==Shape::Polygon){
            bool inside=false;
            for(size_t i=0,j=m.pts.size()-1;i<m.pts.size();j=i++){
                const auto a=m.pts[i],b=m.pts[j];
                if((a.y>p.y)!=(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
            }
            return inside;
        }
        return m.shape==Shape::Rectangle||m.shape==Shape::Text;
    };
    // Resolve actual topmost painted person first. The coarse targets remain
    // useful for collision warnings and household geometry, not mouse input.
    for(auto it=people.rbegin();it!=people.rend();++it){
        for(size_t i=it->caption;i<it->last;++i)
            if(marks[i].shape==Shape::Text&&contains(marks[i]))return it->id;
        for(size_t i=it->first;i<it->symbolEnd;++i)
            if(contains(marks[i]))return it->id;
    }
    return 0;
}
int Scene::linkAt(Point p,double tolerance) const{
    int hit=0;double best=tolerance;
    for(auto& m:marks)if(m.linkId){
        if(m.shape==Shape::Text&&m.box.contains(p))return m.linkId;
        for(size_t i=1;i<m.pts.size();++i){
            double dist=distance(p,m.pts[i-1],m.pts[i]);
            if(dist<=best){best=dist;hit=m.linkId;}
        }
    }
    return hit;
}
} // namespace Genogram

