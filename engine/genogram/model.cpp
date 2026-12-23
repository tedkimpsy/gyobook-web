#include "genogram.hpp"
#include <queue>
#include <sstream>
#include <locale>
#include <tuple>

namespace Genogram {
using std::to_wstring;
namespace {
bool fail(wstring& error,const wstring& message) {error=message;return false;}
bool validText(const wstring& t,size_t limit) {
    if(t.size()>limit)return false;
    for(size_t i=0;i<t.size();++i){
        unsigned ch=t[i];
        if(ch<32 || ch==127 || ch==0xffff || ch==0xfffe)return false;
        if(ch>=0xd800 && ch<=0xdfff){
            if(ch>=0xdc00 || ++i==t.size() || t[i]<0xdc00 || t[i]>0xdfff)return false;
        }
    }
    return true;
}
bool validNoteText(const wstring& s){
    if(s.size()>maxPersonNoteText||std::count(s.begin(),s.end(),L'\n')>9)return false;
    auto row=s;for(auto& ch:row)if(ch==L'\n')ch=L' ';
    return validText(row,maxPersonNoteText);
}
wstring noteEncode(const wstring& s){
    wstring out;
    for(auto c:s)if(c==L'\n')out+=L"\\n";else if(c==L'\\')out+=L"\\\\";else out+=c;
    return out;
}
bool noteDecode(const wstring& s,wstring& out){
    for(size_t i=0;i<s.size();++i){
        auto c=s[i];
        if(c==L'\\'){
            if(++i==s.size())return false;
            if(s[i]==L'n')c=L'\n';
            else if(s[i]!=L'\\')return false;
        }
        out+=c;
    }
    return validNoteText(out);
}
bool isId(int n){return n>=1&&n<=maxId;}
bool number(const wstring& s, int& result) {
    if(s.empty()||s.size()>9)return false;
    size_t start=s[0]==L'-'?1:0;
    if(s.size()==start)return false;
    int n=0;
    for(size_t i=start;i<s.size();++i){
        if(s[i]<L'0'||s[i]>L'9')return false;
        n=n*10+int(s[i]-L'0');
    }
    result=start?-n:n;
    return true;
}
}
bool validAge(const wstring& s) {
    int n;
    return s.empty()||(s.size()<=maxAge && s[0]!=L'-' && number(s,n) && n<=150);
}
bool validBirthDate(const wstring& s){
    if(s.empty())return true;
    if(s.size()!=4&&s.size()!=10)return false;
    for(size_t i=0;i<s.size();++i){
        if(i==4||i==7){if(s[i]!=L'-')return false;}
        else if(s[i]<L'0'||s[i]>L'9')return false;
    }
    int y=std::stoi(s.substr(0,4));if(y<1)return false;
    if(s.size()==4)return true;
    int m=std::stoi(s.substr(5,2)),d=std::stoi(s.substr(8,2));
    if(m<1||m>12||d<1)return false;
    int days[]={31,28,31,30,31,30,31,31,30,31,30,31};
    days[1]=28+((y%4==0&&(y%100!=0||y%400==0))?1:0);
    return d<=days[m-1];
}
wstring choiceName(const Document& d,int id){
    auto p=d.person(id);if(!p)return L"없음";
    wstring s=nameOf(*p);
    for(auto& q:d.people)if(q.id!=id&&nameOf(q)==s)return s+L" ("+to_wstring(id)+L")";
    return s;
}
wstring linkName(const Document& d,const Link& r) {
    if(group(r.kind)==Group::Parent)
        return wstring(kindName(r.kind))+L"  "+choiceName(d,r.b)+L"  ←  "+choiceName(d,r.a)+
               (r.other?L"·"+choiceName(d,r.other):L"");
    return wstring(kindName(r.kind))+L"    "+choiceName(d,r.a)+(directed(r.kind)?L"  →  ":L"  —  ")+choiceName(d,r.b);
}
bool validate(const Document& d,wstring& error,std::map<int,int>* rows) {
    error.clear();
    if(d.people.empty()||d.people.size()>maxPeople)
        return fail(error,L"인물은 1명부터 "+to_wstring(maxPeople)+L"명까지 넣을 수 있습니다.");
    if(d.links.size()>maxLinks||d.twinPairs.size()>maxPeople/2)return fail(error,L"관계 수가 허용 범위를 벗어났습니다.");
    if(!validText(d.title,maxTitle))return fail(error,L"제목의 길이나 문자를 확인해 주세요.");
    if(int(d.display.names)<0||int(d.display.names)>2 ||
       (d.display.widthMM!=172 && d.display.widthMM!=120 && d.display.widthMM!=82))
        return fail(error,L"그림의 표시 설정을 확인해 주세요.");
    if(d.homes.size()>maxHouseholds)return fail(error,L"가구는 최대 "+to_wstring(maxHouseholds)+L"개까지 만들 수 있습니다.");
    size_t totalEvents=0;
    std::set<int> ids,linkIds,birthChildren,homeIds;
    std::set<std::tuple<int,Pair,int>> parentRoles;
    std::set<Pair> couples,bonds,plainArrows;
    std::map<int,vector<Pair>> graph;
    for(const auto& p:d.people){
        if(!isId(p.id)||!ids.insert(p.id).second)return fail(error,L"인물 번호가 중복되거나 범위를 벗어났습니다.");
        if(p.fixed&&(p.fixed->x<-pinLimit||p.fixed->x>pinLimit||p.fixed->y<-pinLimit||p.fixed->y>pinLimit||p.fixed->row<-pinLimit||p.fixed->row>pinLimit))return fail(error,L"인물의 고정 위치 범위를 확인해 주세요.");
        if(int(p.symbol)<0 || int(p.symbol)>int(Symbol::Institution) || p.history>3||p.culture>3||p.healthTags>7||int(p.health)<0||int(p.health)>int(Health::BothRecovery) || p.dx < -maxOffset || p.dx > maxOffset ||
           p.dy < -maxOffset || p.dy > maxOffset)return fail(error,L"인물 기호 또는 위치를 확인해 주세요.");
        if(!validText(p.name,maxName) || !validText(p.memo,maxMemo)||!validText(p.marker,16))return fail(error,L"이름이나 메모의 길이와 문자를 확인해 주세요.");
        if(!validText(p.residence,maxContext)||!validText(p.education,maxContext)||!validText(p.occupation,maxContext)||!validText(p.income,maxContext))
            return fail(error,L"거주지·학력·직업·연소득에는 한 줄씩 입력해 주세요.");
        if(!validBirthDate(p.born)||!validBirthDate(p.died)||!validBirthDate(p.event))
            return fail(error,L"출생·사망·임신 기록의 연도 또는 날짜를 확인해 주세요.");
        if(!p.born.empty()&&!p.died.empty()&&p.died.substr(0,4)<p.born.substr(0,4))
            return fail(error,L"사망 연도가 출생 연도보다 앞섭니다.");
        if(p.born.size()==10&&p.died.size()==10&&p.died<p.born)
            return fail(error,L"사망 날짜가 출생 날짜보다 앞섭니다.");
        if(!validAge(p.age))return fail(error,L"나이는 0~150 사이의 숫자로 적거나 비워 두세요.");
    }
    std::set<int> noteIds;
    if(d.notes.size()>maxPersonNotes)return fail(error,L"메모는 120개까지 추가할 수 있습니다.");
    for(const auto& n:d.notes){
        if(!isId(n.id)||!noteIds.insert(n.id).second||!ids.count(n.owner)||!validNoteText(n.text)||
           n.dx<-personNoteLimit||n.dx>personNoteLimit||n.dy<-personNoteLimit||n.dy>personNoteLimit||
           (!n.placed&&(n.dx||n.dy)))return fail(error,L"메모의 인물, 위치 또는 내용을 확인해 주세요.");
    }
    if(!ids.count(d.focus))return fail(error,L"기준 인물을 찾을 수 없습니다.");
    for(auto& home:d.homes){
        if(!isId(home.id)||!homeIds.insert(home.id).second||home.name.find_first_not_of(L" 　")==wstring::npos||
           !validText(home.name,maxLabel)||!validText(home.period,maxLabel))
            return fail(error,L"가구 이름, 기간 또는 번호를 확인해 주세요.");
        for(auto id:home.members)if(!ids.count(id))return fail(error,L"가구 구성원을 찾지 못했습니다.");
    }
    auto edge=[&](int a,int b,int delta){graph[a].push_back({b,delta});graph[b].push_back({a,-delta});};
    for(const auto& r:d.links){
        if(!isId(r.id)||!linkIds.insert(r.id).second)return fail(error,L"관계 번호가 중복되거나 범위를 벗어났습니다.");
        if(int(r.kind)<0||int(r.kind)>int(Kind::PlainArrow)||!validText(r.label,maxLabel))
            return fail(error,L"관계 종류 또는 설명을 확인해 주세요.");
        if(!ids.count(r.a)||!ids.count(r.b)||(r.other&&!ids.count(r.other)))
            return fail(error,L"관계를 맺을 인물을 선택해 주세요.");
        if(r.a==r.b || r.a==r.other || r.b==r.other)return fail(error,L"서로 다른 사람을 선택해 주세요.");
        auto g=group(r.kind);
        totalEvents+=r.events.size();
        if(totalEvents>maxUnionRecords||r.events.size()>maxUnionEvents||(!r.events.empty()&&g!=Group::Couple))
            return fail(error,L"관계 한 건에 이력을 최대 "+to_wstring(maxUnionEvents)+L"개 기록할 수 있습니다.");
        std::set<std::pair<wstring,int>> distinct;
        wstring date;
        for(const auto& ev:r.events){
            if(ev.date.empty()||!validBirthDate(ev.date)||ev.date<date||int(ev.action)<0||int(ev.action)>int(UnionAction::End)||
               !distinct.emplace(ev.date,int(ev.action)).second)
                return fail(error,L"관계 이력의 날짜·종류를 확인해 주세요. 같은 날짜의 같은 사건은 한 번만 기록합니다.");
            date=ev.date;
        }
        if(((g!=Group::Parent||reproductiveRole(r.kind))&&r.other) || (g!=Group::Couple&&!optionallyLabelled(r.kind)&&!r.label.empty()))
            return fail(error,L"관계 형식에 맞지 않는 항목이 있습니다.");
        if(g==Group::Parent){
            if(r.kind==Kind::Child&&!birthChildren.insert(r.b).second)
                return fail(error,L"이미 생물학적 부모가 연결되어 있습니다. 기존 연결을 편집하세요.");
            if(!parentRoles.insert({r.b,pairOf(r.a,r.other),int(r.kind)}).second)
                return fail(error,L"같은 사람과 자녀 사이에 같은 관계가 이미 있습니다.");
            if(contextOnly(d.person(r.a)->symbol)||contextOnly(d.person(r.b)->symbol)||(r.other&&contextOnly(d.person(r.other)->symbol)))
                return fail(error,L"반려동물·기관 기호는 부모 또는 자녀로 연결할 수 없습니다.");
            if(!reproductiveRole(r.kind)){edge(r.a,r.b,1);if(r.other)edge(r.other,r.b,1);}
        }else if(g==Group::Couple){
            if(contextOnly(d.person(r.a)->symbol)||contextOnly(d.person(r.b)->symbol))
                return fail(error,L"반려동물·기관 기호는 부부·파트너로 연결할 수 없습니다.");
            if(!couples.insert(pairOf(r.a,r.b)).second)
                return fail(error,L"두 사람의 부부·파트너 관계가 이미 있습니다. 기존 관계를 수정하세요.");
            edge(r.a,r.b,0);
        }else if(r.kind==Kind::PlainArrow){
            if(!plainArrows.insert({r.a,r.b}).second)return fail(error,L"같은 방향의 화살표가 이미 있습니다.");
        }else if(!bonds.insert(pairOf(r.a,r.b)).second){
            return fail(error,L"두 사람의 정서 관계가 이미 있습니다. 기존 관계를 수정하세요.");
        }
    }
    std::set<int> twinMembers;
    for(const auto& t:d.twinPairs){
        auto a=d.parents(t.first),b=d.parents(t.second);
        if(t.first==t.second||!a||!b||a->kind!=Kind::Child||b->kind!=Kind::Child||
           pairOf(a->a,a->other)!=pairOf(b->a,b->other)||int(t.type)<0||int(t.type)>2||
           !twinMembers.insert(t.first).second||!twinMembers.insert(t.second).second)
            return fail(error,L"쌍둥이는 같은 생물학적 부모에 연결된 두 사람을 선택하세요.");
    }
    // Propagate generation constraints across each component, in both directions.
    // This also detects indirect ancestor cycles through a partner.
    std::map<int,int> level;
    for(auto& start:d.people)if(!level.count(start.id)){
        level[start.id]=0;
        std::queue<int> q;q.push(start.id);
        while(!q.empty()){
            int a=q.front();q.pop();
            for(auto [b,delta]:graph[a]){
                int to=level[a]+delta;
                auto it=level.emplace(b,to);
                if(it.second)q.push(b);
                else if(it.first->second!=to)
                    return fail(error,L"세대가 맞지 않습니다. 부모와 자녀의 방향, 부부 연결을 확인해 주세요.");
            }
        }
    }
    if(rows)*rows=std::move(level);
    return true;
}
bool upsert(Document& d,Link r,wstring& error){
    Document draft=d;
    if(!r.id){r.id=d.nextLink();draft.links.push_back(r);}
    else if(auto old=draft.link(r.id)){
        if(!old->events.empty()){
            if(group(r.kind)!=Group::Couple||pairOf(r.a,r.b)!=pairOf(old->a,old->b))
                return fail(error,L"이력이 있는 관계의 인물은 변경할 수 없습니다. 다른 두 사람은 새 관계로 연결하세요.");
            r.events=old->events;
        }
        *old=std::move(r);
    }
    else return fail(error,L"편집 중인 관계를 찾지 못했습니다.");
    if(!validate(draft,error))return false;
    d=std::move(draft);return true;
}
bool appendUnion(Document& d,int id,UnionAction action,const wstring& when,wstring& why){
    Document n=d;
    auto r=n.link(id);
    if(!r||group(r->kind)!=Group::Couple)return fail(why,L"먼저 부부·파트너 관계를 저장하세요.");
    const auto at=std::upper_bound(r->events.begin(),r->events.end(),when,[](const wstring& a,const UnionEvent& b){return a<b.date;});
    r->events.insert(at,{action,when});
    if(!validate(n,why))return false;
    d=std::move(n);return true;
}
bool removeUnion(Document& d,int id,int at,wstring& why){
    auto r=d.link(id);
    if(!r||at<0||size_t(at)>=r->events.size())return fail(why,L"삭제할 이력 한 건을 선택하세요.");
    r->events.erase(r->events.begin()+at);return true;
}
bool removePerson(Document& d,int id,wstring& error){
    if(!d.person(id))return fail(error,L"인물을 선택해 주세요.");
    if(d.people.size()==1)return fail(error,L"한 명은 남겨 주세요. 처음부터 시작하려면 새로 만들기를 누르세요.");
    Document next=d;
    next.people.erase(std::remove_if(next.people.begin(),next.people.end(),[id](auto& p){return p.id==id;}),next.people.end());
    next.notes.erase(std::remove_if(next.notes.begin(),next.notes.end(),[id](const PersonNote& n){return n.owner==id;}),next.notes.end());
    next.links.clear();
    for(auto r:d.links){
        if(r.touches(id)){
            if(group(r.kind)!=Group::Parent || r.b==id || !r.other)continue;
            if(r.a==id)r.a=r.other;
            r.other=0;
        }
        next.links.push_back(r);
    }
    clearTwins(next,id);
    for(auto& home:next.homes)home.members.erase(id);
    if(next.focus==id)next.focus=next.people[0].id;
    if(!validate(next,error))return false;
    d=std::move(next);return true;
}
vector<int> siblingOrder(const Document& d,int id){
    vector<int> result;
    auto origin=d.parents(id);if(!origin)return result;
    auto key=pairOf(origin->a,origin->other);
    for(auto& p:d.people){
        auto r=d.parents(p.id);
        if(r&&pairOf(r->a,r->other)==key)result.push_back(p.id);
    }
    return result;
}
bool moveSibling(Document& d,int id,int index,wstring& error){
    auto order=siblingOrder(d,id);
    if(index<0||index>=int(order.size()))return fail(error,L"같은 부모에게 연결된 형제자매의 순서를 확인하세요.");
    if(order[index]==id)return true;
    // Keep unrelated list slots and stable person IDs. Never infer the order
    // from an age at death or a missing date.
    std::set<int> family(order.begin(),order.end());
    order.erase(std::find(order.begin(),order.end(),id));
    order.insert(order.begin()+index,id);
    auto next=d;int n=0;
    for(auto& p:next.people)if(family.count(p.id)){
        p=*d.person(order[n++]);p.dx=0;p.dy=0;
    }
    if(!validate(next,error))return false;
    d=std::move(next);return true;
}
bool addPerson(Document& d,int sel,Add what,int coParent,int& added,wstring& error){
    if(!d.person(sel))return fail(error,L"먼저 인물을 한 명 선택하세요.");
    Document t=d;
    int id=0;
    auto add=[&](wstring name,Symbol sym=Symbol::Unspecified){
        int n=t.nextPerson();
        wstring label=name;
        if(!label.empty()){
            int seq=2;
            while(std::any_of(t.people.begin(),t.people.end(),[&](const Person& p){return p.name==label;}))
                label=name+L" "+to_wstring(seq++);
        }
        t.people.push_back({n,label,sym});return n;
    };
    auto rel=[&](Kind k,int a,int b,int other=0){t.links.push_back({t.nextLink(),k,a,b,other});};
    const Link* org=d.parents(sel);
    switch(what){
    case Add::Father:case Add::Mother:case Add::Parent:case Add::Parents:
        {
        if(org&&(org->other || what==Add::Parents))
            return fail(error,L"연결된 부모를 바꾸려면 관계 설정에서 해당 자녀를 선택하세요.");
        wstring father=L"아버지",mother=L"어머니";
        auto origin=d.parents(d.focus);
        if(origin&&(origin->a==sel||origin->other==sel)&&origin->kind==Kind::Child){
            auto symbol=d.person(sel)->symbol;
            if(symbol==Symbol::Male){father=L"친할아버지";mother=L"친할머니";}
            else if(symbol==Symbol::Female){father=L"외할아버지";mother=L"외할머니";}
        }
        if(what==Add::Parents){
            id=add(father,Symbol::Male);
            int m=add(mother,Symbol::Female);
            rel(Kind::Child,id,sel,m); // Shared parentage leaves the couple status open.
        }else{
            id=what==Add::Father?add(father,Symbol::Male):
               what==Add::Mother?add(mother,Symbol::Female):add(L"부모");
            if(org)t.link(org->id)->other=id;
            else rel(Kind::Child,id,sel);
        }
        }
        break;
    case Add::Partner:
        id=add(L"배우자");rel(Kind::Married,sel,id);break;
    case Add::Sibling:
        if(!org)return fail(error,L"부모를 한 명 이상 추가하면 같은 부모 아래에 형제자매를 넣을 수 있습니다.");
        id=add(L"형제자매");rel(Kind::Child,org->a,id,org->other);break;
    case Add::Child:
        id=add(L"자녀");rel(Kind::Child,sel,id,coParent);break;
    case Add::Alone:id=add(L"");break;
    }
    if(!validate(t,error))return false;
    d=std::move(t);added=id;return true;
}
Document example(Sample which){
    Document d;
    using S=Symbol;using K=Kind;
    auto person=[&](const wchar_t* name,S sex,const wchar_t* age=L"",bool dead=false,const wchar_t* note=L""){
        int n=d.nextPerson();d.people.push_back({n,name,sex,age,dead,note});return n;
    };
    auto couple=[&](int a,int b,K kind=K::Married,const wchar_t* label=L""){
        d.links.push_back({d.nextLink(),kind,a,b,0,label});
    };
    auto child=[&](int a,int c,int b=0,K k=K::Child){d.links.push_back({d.nextLink(),k,a,c,b});};
    switch(which){
    case Sample::Blank:person(L"본인",S::Unspecified);break;
    case Sample::Three:
        d.title=L"3세대 가계도";
        person(L"친할아버지",S::Male,L"76",true);
        person(L"친할머니",S::Female,L"74");
        person(L"외할아버지",S::Male,L"73");
        person(L"외할머니",S::Female,L"71");
        person(L"아버지",S::Male,L"48");
        person(L"어머니",S::Female,L"46");
        person(L"오빠",S::Male,L"20");
        d.focus=person(L"본인",S::Female,L"17",false,L"고등학생");
        person(L"동생",S::Male,L"12");
        couple(1,2);couple(3,4);couple(5,6,K::Married,L"2004년");
        child(1,5,2);child(3,6,4);
        child(5,7,6);child(5,8,6);child(5,9,6);
        couple(5,8,K::Conflict);couple(6,8,K::Close);
        break;
    case Sample::Nuclear:
        d.title=L"두 세대 가족";
        person(L"아버지",S::Male,L"42");person(L"어머니",S::Female,L"41");
        d.focus=person(L"본인",S::Male,L"15");person(L"동생",S::Female,L"11");
        couple(1,2);child(1,3,2);child(1,4,2);break;
    case Sample::Single:
        d.title=L"한부모 가족";
        person(L"어머니",S::Female,L"43");
        person(L"첫째",S::Female,L"16");d.focus=person(L"둘째",S::Male,L"13");
        child(1,2);child(1,3);couple(2,3,K::Close);
        for(auto& p:d.people)p.resident=true;
        break;
    case Sample::Remarriage:
        d.title=L"재혼 가족";
        person(L"아버지",S::Male,L"48");person(L"어머니",S::Female,L"45");person(L"새아버지",S::Male,L"47");
        d.focus=person(L"본인",S::Unspecified,L"17");person(L"동생",S::Female,L"8");
        couple(1,2,K::Divorced,L"2013년 이혼");couple(3,2,K::Married,L"2016년");
        child(1,4,2);child(2,5,3);couple(1,4,K::Distant);break;
    case Sample::Adoption:
        d.title=L"입양과 위탁";
        person(L"보호자 A",S::Male,L"46");person(L"보호자 B",S::Female,L"45");
        person(L"첫째",S::Female,L"15");d.focus=person(L"둘째",S::Male,L"11");person(L"셋째",S::Unspecified,L"6");
        couple(1,2,K::Partners);child(1,3,2);child(1,4,2,K::Adopted);child(1,5,2,K::Foster);break;
    }
    return d;
}

// Strict, line-oriented v1. Tabs and line breaks are not legal inside edit
// fields. No embedded code, file paths, binary images, or host document data.
bool clearTwins(Document& d,int first){
    const auto n=d.twinPairs.size();
    d.twinPairs.erase(std::remove_if(d.twinPairs.begin(),d.twinPairs.end(),
                 [&](const Twins& t){return t.first==first||t.second==first;}),d.twinPairs.end());
    return n!=d.twinPairs.size();
}
wstring twinRecordWarning(const Document& d,int first,int second){
    const auto a=d.person(first),b=d.person(second);if(!a||!b)return {};
    if(!a->born.empty()&&!b->born.empty()&&validBirthDate(a->born)&&validBirthDate(b->born)){
        if(std::abs(std::stoi(a->born.substr(0,4))-std::stoi(b->born.substr(0,4)))>1)
            return L"두 사람의 출생 연도가 2년 이상 차이 납니다. 출생 기록을 확인하세요.";
        return {}; // Use recorded birth dates rather than possibly stale displayed ages.
    }
    if(!a->deceased&&!b->deceased&&!a->age.empty()&&!b->age.empty()&&validAge(a->age)&&validAge(b->age)
       &&std::abs(std::stoi(a->age)-std::stoi(b->age))>1)
        return L"입력된 두 사람의 나이가 2세 이상 차이 납니다. 나이를 확인한 뒤 연결하세요.";
    return {};
}
bool setTwins(Document& d,int first,int second,Zygosity type,wstring& why){
    if(const auto warning=twinRecordWarning(d,first,second);!warning.empty())return fail(why,warning);
    if(const auto t=twinsOf(d,second);t&&t->first!=first&&t->second!=first)
        return fail(why,L"선택한 인물에 이미 쌍둥이 연결이 있습니다. 기존 연결을 먼저 해제하세요.");
    Document next=d;clearTwins(next,first);
    auto order=siblingOrder(next,first);
    auto a=std::find(order.begin(),order.end(),first),b=std::find(order.begin(),order.end(),second);
    if(a!=order.end()&&b!=order.end()&&std::abs(a-b)>1&&!moveSibling(next,second,int(a-order.begin())+(b>a?1:0),why))return false;
    next.twinPairs.push_back({first,second,type});
    if(!validate(next,why))return false;d=std::move(next);return true;
}
wstring serialize(const Document& d) {
    std::wostringstream out;out.imbue(std::locale::classic());
    const auto& f=d.display;
    const bool v9=!d.notes.empty();
    const bool v8=v9||std::any_of(d.people.begin(),d.people.end(),[](const Person& p){return p.fixed.has_value();});
    const bool v7=v8||f.simple||std::any_of(d.people.begin(),d.people.end(),[](const Person& p){return !p.marker.empty();})||
        std::any_of(d.links.begin(),d.links.end(),[](const Link& a){return a.kind==Kind::PlainArrow;});
    const bool v6=v7||f.lifeContext||f.annualIncome||std::any_of(d.people.begin(),d.people.end(),[](const Person& p){return p.hasContext();});
    const bool v5=v6||!d.homes.empty()||std::any_of(d.links.begin(),d.links.end(),[](const Link& r){return !r.events.empty();});
    const bool v4=v5||f.sensitiveBonds||f.genderDetails||f.personalContext||
        std::any_of(d.people.begin(),d.people.end(),[](const Person& p){return p.symbol>Symbol::InducedAbortion||!p.died.empty()||!p.event.empty()||p.health!=Health::None||p.healthTags||p.orientation||p.culture;})||
        std::any_of(d.links.begin(),d.links.end(),[](const Link& r){return r.kind>Kind::AdoptionDissolved;})||
        std::any_of(d.links.begin(),d.links.end(),[&](const Link& r){return secondaryParent(d,r)||(r.kind==Kind::Foster&&!r.label.empty());});
    const bool v3=v4||std::any_of(d.people.begin(),d.people.end(),[](const Person& p){return !p.born.empty()||p.symbol==Symbol::InducedAbortion;})||
        std::any_of(d.links.begin(),d.links.end(),[](const Link& r){return r.kind>=Kind::Dating||(r.kind==Kind::Adopted&&!r.label.empty());});
    const bool v2=v3||f.history||!d.twinPairs.empty()||std::any_of(d.people.begin(),d.people.end(),
        [](const Person& p){return p.history||p.symbol==Symbol::Pregnancy;});
    int flags=int(f.ages)+2*int(f.memos)+4*int(f.bonds)+8*int(f.legend)+16*int(f.mono)+32*int(f.labels)+64*int(!f.household)+128*int(f.history)+256*int(f.sensitiveBonds)+512*int(f.genderDetails)+1024*int(f.personalContext)+8192*int(f.simple)+2048*int(f.lifeContext)+4096*int(f.annualIncome);
    out<<L"GYOGEN\t"<<(v9?9:v8?8:v7?7:v6?6:v5?5:v4?4:v3?3:v2?2:1)<<L"\nD\t"<<d.focus<<L'\t'<<int(f.names)<<L'\t'<<flags<<L'\t'<<f.widthMM<<L'\t'<<d.title<<L'\n';
    for(auto& p:d.people){
        out<<L"P\t"<<p.id<<L'\t'<<int(p.symbol)<<L'\t'<<p.age<<L'\t'<<int(p.deceased)
            <<L'\t'<<p.dx<<L'\t'<<p.dy<<L'\t'<<p.name<<L'\t'<<p.memo;
        if(v2)out<<L'\t'<<int(p.resident)<<L'\t'<<p.history;
        else if(p.resident)out<<L"\t1";
        if(v3)out<<L'\t'<<p.born;
        if(v4)out<<L'\t'<<p.died<<L'\t'<<p.event<<L'\t'<<int(p.health)<<L'\t'<<p.healthTags<<L'\t'<<int(p.orientation)<<L'\t'<<p.culture;
        out<<L'\n';
    }
    size_t contexts=0;
    if(v6)for(auto& p:d.people)if(p.hasContext()){
        out<<L"C\t"<<p.id<<L'\t'<<p.residence<<L'\t'<<p.education<<L'\t'<<p.occupation<<L'\t'<<p.income<<L'\n';++contexts;
    }
    size_t annotations=0;
    if(v7)for(const auto& p:d.people)if(!p.marker.empty()){out<<L"A\t"<<p.id<<L'\t'<<p.marker<<L'\n';++annotations;}
    size_t pins=0;
    if(v8)for(const auto& p:d.people)if(p.fixed){
        out<<L"Q\t"<<p.id<<L'\t'<<p.fixed->x<<L'\t'<<p.fixed->y<<L'\t'<<p.fixed->row<<L'\n';++pins;
    }
    if(v9)for(const auto& n:d.notes)out<<L"N\t"<<n.id<<L'\t'<<n.owner<<L'\t'<<n.dx<<L'\t'<<n.dy<<L'\t'<<int(n.placed)<<L'\t'<<noteEncode(n.text)<<L'\n';
    for(auto& r:d.links)out<<L"R\t"<<r.id<<L'\t'<<int(r.kind)<<L'\t'<<r.a<<L'\t'<<r.b<<L'\t'<<r.other<<L'\t'<<r.label<<L'\n';
    size_t unionNum=0;
    if(v5)for(auto& r:d.links)for(auto& ev:r.events){
        out<<L"U\t"<<r.id<<L'\t'<<int(ev.action)<<L'\t'<<ev.date<<L'\n';++unionNum;
    }
    for(auto& t:d.twinPairs)out<<L"T\t"<<t.first<<L'\t'<<t.second<<L'\t'<<int(t.type)<<L'\n';
    if(v5)for(const auto& home:d.homes){
        out<<L"H\t"<<home.id<<L'\t'<<home.name<<L'\t'<<home.period<<L'\n';
        for(int id:home.members)out<<L"M\t"<<home.id<<L'\t'<<id<<L'\n';
    }
    out<<L"END\t"<<d.people.size()<<L'\t'<<d.links.size();
    if(v2)out<<L'\t'<<d.twinPairs.size();
    if(v5)out<<L'\t'<<d.homes.size()<<L'\t'<<unionNum;
    if(v6)out<<L'\t'<<contexts;
    if(v7)out<<L'\t'<<annotations;
    if(v8)out<<L'\t'<<pins;
    if(v9)out<<L'\t'<<d.notes.size();
    out<<L'\n';
    return out.str();
}
bool parse(const wstring& s,Document& d,wstring& error) {
    Document t;
    if(s.empty() || s.size()>512*1024 || s.find(L'\0')!=wstring::npos)
        return fail(error,L"가계도 파일의 크기나 내용을 확인해 주세요.");
    std::wistringstream in(s);
    wstring line;int row=0;bool done=false,v2=false,v3=false,v4=false,v5=false,v6=false,v7=false,v8=false,v9=false;int unionNum=0,annotations=0,pins=0;std::set<int> contextIds;
    while(std::getline(in,line)){
        ++row;
        if(!line.empty()&&line.back()==L'\r')line.pop_back();
        auto bad=[&](){return fail(error,to_wstring(row)+L"행을 읽을 수 없습니다. 가계도 원본을 확인하세요.");};
        if(row==1){
            if(!line.empty()&&line[0]==0xfeff)line.erase(0,1);
            v9=line==L"GYOGEN\t9";v8=v9||line==L"GYOGEN\t8";v7=v8||line==L"GYOGEN\t7";v6=v7||line==L"GYOGEN\t6";v5=v6||line==L"GYOGEN\t5";v4=v5||line==L"GYOGEN\t4";v3=v4||line==L"GYOGEN\t3";v2=v3||line==L"GYOGEN\t2";
            if(!v2&&line!=L"GYOGEN\t1")return fail(error,L"이 버전에서 읽을 수 있는 가계도 원본(.ggram)이 아닙니다.");
            continue;
        }
        if(done||line.size()>512)return bad();
        vector<wstring> c;
        for(size_t pos=0;;){
            auto end=line.find(L'\t',pos);c.push_back(line.substr(pos,end-pos));
            if(end==wstring::npos)break;
            pos=end+1;
        }
        auto num=[&](size_t i,int& n){return i<c.size()&&number(c[i],n);};
        int a=0,b=0;
        if(row==2){
            if(c.size()!=6||c[0]!=L"D"||!num(1,t.focus)||!num(2,a)||!num(3,b)||!num(4,t.display.widthMM)||b<0||b>(v7?16383:v6?8191:v4?2047:v2?255:127))return bad();
            t.title=c[5];auto& f=t.display;f.names=Names(a);
            f.ages=(b&1)!=0;f.memos=(b&2)!=0;f.bonds=(b&4)!=0;f.legend=(b&8)!=0;f.mono=(b&16)!=0;f.labels=(b&32)!=0;f.household=(b&64)==0;f.history=(b&128)!=0;f.sensitiveBonds=(b&256)!=0;f.genderDetails=(b&512)!=0;f.personalContext=(b&1024)!=0;f.simple=(b&8192)!=0;f.lifeContext=(b&2048)!=0;f.annualIncome=(b&4096)!=0;
        }else if(c[0]==L"P"){
            Person p;
            if((v2?(v4?c.size()!=18&&c.size()!=16:c.size()!=(v3?12:11)):(c.size()!=9&&c.size()!=10))||t.people.size()>=maxPeople||!num(1,p.id)||!num(2,a)||!num(4,b)||(b!=0&&b!=1)||!num(5,p.dx)||!num(6,p.dy))return bad();
            if(v2){int r=0,h=0;if(!num(9,r)||!num(10,h)||r<0||r>1||h<0||h>3)return bad();p.resident=r!=0;p.history=unsigned(h);}
            else if(c.size()==10){if(c[9]!=L"1")return bad();p.resident=true;}
            if(v3)p.born=c[11];
            if(v4){
                p.died=c[12];p.event=c[13];
                int h=0,tags=0,orientation=0,culture=0;
                if(!num(14,h)||h<0||h>int(Health::BothRecovery)||!num(15,tags)||tags<0||tags>7||
                   (c.size()>16&&(!num(16,orientation)||orientation<0||orientation>1||!num(17,culture)||culture<0||culture>3)))return bad();
                p.orientation=orientation!=0;p.culture=unsigned(culture);
                p.health=Health(h);p.healthTags=unsigned(tags);
            }
            if(a>(v4?int(Symbol::Institution):v3?int(Symbol::InducedAbortion):int(Symbol::Pregnancy)))return bad();
            p.symbol=Symbol(a);p.deceased=b!=0;p.age=c[3];p.name=c[7];p.memo=c[8];t.people.push_back(std::move(p));
        }else if(c[0]==L"C"){
            if(!v6||c.size()!=6||!num(1,a)||!contextIds.insert(a).second)return bad();
            auto p=t.person(a);if(!p)return bad();
            p->residence=c[2];p->education=c[3];p->occupation=c[4];p->income=c[5];
            if(!p->hasContext())return bad();
        }else if(c[0]==L"A"){
            if(!v7||c.size()!=3||!num(1,a)||c[2].empty()||!validText(c[2],16)||++annotations>maxPeople)return bad();
            auto p=t.person(a);if(!p||!p->marker.empty())return bad();p->marker=c[2];
        }else if(c[0]==L"Q"){
            int x,y,rowY;
            if(!v8||c.size()!=5||!num(1,a)||!num(2,x)||!num(3,y)||!num(4,rowY)||x<-pinLimit||x>pinLimit||y<-pinLimit||y>pinLimit||rowY<-pinLimit||rowY>pinLimit||++pins>maxPeople)return bad();
            auto p=t.person(a);if(!p||p->fixed)return bad();p->fixed=LayoutPin{x,y,rowY};
        }else if(c[0]==L"N"){
            PersonNote n;int placed=0;
            if(!v9||c.size()!=7||t.notes.size()>=maxPersonNotes||!num(1,n.id)||!num(2,n.owner)||
               !num(3,n.dx)||!num(4,n.dy)||!num(5,placed)||(placed!=0&&placed!=1)||!noteDecode(c[6],n.text))return bad();
            n.placed=placed!=0;t.notes.push_back(std::move(n));
        }else if(c[0]==L"R"){
            Link r;
            if(c.size()!=7||t.links.size()>=maxLinks||!num(1,r.id)||!num(2,a)||!num(3,r.a)||!num(4,r.b)||!num(5,r.other))return bad();
            if(!v7&&a>=int(Kind::PlainArrow))return bad();
            if(!v4&&a>int(Kind::AdoptionDissolved))return bad();
            if(!v3&&(a>=int(Kind::Dating)||(a==int(Kind::Adopted)&&!c[6].empty())))return bad();
            r.kind=Kind(a);r.label=c[6];
            if(!v4&&((r.kind==Kind::Foster&&!r.label.empty())||
                (group(r.kind)==Group::Parent&&t.parents(r.b))))return bad();
            t.links.push_back(std::move(r));
        }else if(c[0]==L"T"){
            int z=0;
            if(!v2||c.size()!=4||t.twinPairs.size()>=maxPeople/2||!num(1,a)||!num(2,b)||!num(3,z)||z<0||z>2)return bad();
            t.twinPairs.push_back({a,b,Zygosity(z)});
        }else if(c[0]==L"U"){
            if(!v5||c.size()!=4||!num(1,a)||!num(2,b)||b<0||b>int(UnionAction::End)||++unionNum>maxUnionRecords)return bad();
            auto r=t.link(a);if(!r||r->events.size()>=maxUnionEvents)return bad();
            r->events.push_back({UnionAction(b),c[3]});
        }else if(c[0]==L"H"){
            if(!v5||c.size()!=4||!num(1,a)||t.homes.size()>=maxHouseholds||t.home(a))return bad();
            t.homes.push_back({a,c[2],c[3]});
        }else if(c[0]==L"M"){
            if(!v5||c.size()!=3||!num(1,a)||!num(2,b))return bad();
            auto h=t.home(a);if(!h||h->members.size()>=maxPeople||!h->members.insert(b).second)return bad();
        }else if(c[0]==L"END"){
            int n=0,homeNum=0,eventNum=0,contextNum=0,annotationNum=0,pinNum=0,noteNum=0;
            if(c.size()!=(v9?10u:v8?9u:v7?8u:v6?7u:v5?6u:v2?4u:3u)||!num(1,a)||!num(2,b)||a!=int(t.people.size())||b!=int(t.links.size())||
               (v2&&(!num(3,n)||n!=int(t.twinPairs.size())))||
               (v5&&(!num(4,homeNum)||!num(5,eventNum)||homeNum!=int(t.homes.size())||eventNum!=unionNum))||
               (v6&&(!num(6,contextNum)||contextNum!=int(contextIds.size())))||
               (v7&&(!num(7,annotationNum)||annotationNum!=annotations))||
               (v8&&(!num(8,pinNum)||pinNum!=pins||(!v9&&pins==0)))||
               (v9&&(!num(9,noteNum)||noteNum!=int(t.notes.size())||noteNum==0)))return bad();
            done=true;
        }else return bad();
    }
    if(!done)return fail(error,L"파일 끝이 누락됐습니다. 원래 파일을 다시 확인하세요.");
    if(!validate(t,error))return false;
    d=std::move(t);return true;
}
} // namespace Genogram
