#pragma once
// Independent of Windows and the host document. All public coordinates are in
// diagram units, before the export transform. IDs are stable across edits.
#include <algorithm>
#include <cmath>
#include <map>
#include <optional>
#include <set>
#include <string>
#include <utility>
#include <vector>

namespace Genogram {
using std::wstring;
using std::vector;
inline constexpr int maxPeople=120, maxLinks=480, maxId=10000000;
inline constexpr int maxName=32, maxAge=3, maxMemo=56, maxLabel=24, maxTitle=64;
inline constexpr int maxContext=44;
inline constexpr int maxPersonNotes=120,maxPersonNoteText=180,personNoteLimit=2048;
inline constexpr int maxOffset=6000;
inline constexpr int pinLimit=40000;
inline constexpr int maxUnionEvents=12, maxHouseholds=12, maxUnionRecords=1200;
// Preserve v1-v3 values. The appended v4 entries are never inferred.
enum class Symbol : int { Male, Female, Unspecified, Pregnancy, InducedAbortion,
    Miscarriage, Stillbirth, Nonbinary, TransMale, TransFemale, Pet, Institution };
enum class Kind : int {
    Married, Partners, Separated, Divorced,
    Child, Adopted, Foster,
    Close, Fused, Conflict, Distant, Cutoff, Mixed,
    Dating, Remarried, AdoptionDissolved,
    Committed, SecretAffair, FusedConflict, CutoffRepaired, FocusedOn, Caretaker,
    PhysicalAbuse, EmotionalAbuse, SexualAbuse, Spiritual, Connected, NegativeFocus, SpermDonor, EggDonor, GestationalCarrier, InstitutionalTie, PlainArrow
};
inline bool directed(Kind k){return (k>=Kind::FocusedOn&&k<=Kind::SexualAbuse)||k==Kind::NegativeFocus;}
inline bool reproductiveRole(Kind k){return k>=Kind::SpermDonor&&k<=Kind::GestationalCarrier;}
inline bool optionallyLabelled(Kind k){return k==Kind::PlainArrow||reproductiveRole(k)||k==Kind::Adopted||k==Kind::Foster||
    k==Kind::AdoptionDissolved||k==Kind::InstitutionalTie;}
inline bool sensitive(Kind k){return (k>=Kind::PhysicalAbuse&&k<=Kind::SexualAbuse)||k==Kind::SecretAffair||reproductiveRole(k);}
enum class Group : int { Couple, Parent, Bond };
inline Group group(Kind k) {
    return k==Kind::Dating||k==Kind::Remarried||k==Kind::Committed||k==Kind::SecretAffair||k<Kind::Child ? Group::Couple :
        k==Kind::AdoptionDissolved||reproductiveRole(k)||k<Kind::Close ? Group::Parent : Group::Bond;
}
inline const wchar_t* kindName(Kind k) {
    constexpr const wchar_t* labels[]={
        L"혼인", L"동거", L"별거", L"이혼",
        L"생물학적 자녀", L"입양 자녀", L"위탁 자녀",
        L"친밀", L"밀착", L"갈등", L"소원", L"단절", L"친밀과 갈등", L"교제 중", L"재혼", L"입양 후 파양",
        L"헌신적 동반 관계",L"비밀 외도",L"밀착과 갈등",L"단절 후 회복",L"관심 집중",L"돌봄",
        L"신체적 학대",L"정서적 학대",L"성적 학대",L"영적 연결",L"연결",L"부정적 관심 집중",
        L"정자 제공",L"난자 제공",L"임신·출산을 맡은 사람",L"기관 연결",L"방향 화살표"
    };
    static_assert(sizeof(labels)/sizeof(*labels)==int(Kind::PlainArrow)+1);
    return int(k)>=0 && int(k)<int(sizeof(labels)/sizeof(*labels)) ? labels[int(k)] : L"";
}
inline const wchar_t* symbolName(Symbol s) {
    constexpr const wchar_t* labels[]={L"남성",L"여성",L"미지정",L"임신 중인 태아",L"인공임신중지",L"자연유산",L"사산",
        L"논바이너리",L"트랜스젠더 남성",L"트랜스젠더 여성",L"반려동물",L"기관·단체"};
    static_assert(sizeof(labels)/sizeof(*labels)==int(Symbol::Institution)+1);
    return int(s)>=0&&int(s)<int(sizeof(labels)/sizeof(*labels))?labels[int(s)]:L"";
}
inline bool prenatal(Symbol s){return s>=Symbol::Pregnancy&&s<=Symbol::Stillbirth;}
inline bool genderDetail(Symbol s){return s>=Symbol::Nonbinary&&s<=Symbol::TransFemale;}
inline bool contextOnly(Symbol s){return s==Symbol::Pet||s==Symbol::Institution;}
inline Symbol baseGender(Symbol s){
    return s==Symbol::TransMale?Symbol::Male:s==Symbol::TransFemale?Symbol::Female:s==Symbol::Nonbinary?Symbol::Unspecified:s;
}
enum class Health : int { None, Illness, Substance, SuspectedSubstance, Both, IllnessRemission, SubstanceRecovery, BothRecovery };
inline const wchar_t* healthName(Health h){
    constexpr const wchar_t* labels[]={L"별도 병력 기호 없음",L"신체·심리적 질환",L"알코올·약물 오남용",L"알코올·약물 오남용 의심",
        L"질환과 알코올·약물 오남용",L"신체·심리적 질환 관해",L"알코올·약물 오남용 회복",L"질환 관해와 오남용 회복"};
    return int(h)>=0&&int(h)<=int(Health::BothRecovery)?labels[int(h)]:L"";
}
struct LayoutPin {
    int x=0,y=0,row=0;
    bool operator==(const LayoutPin& v)const{return x==v.x&&y==v.y&&row==v.row;}
    bool operator!=(const LayoutPin& v)const{return !(*this==v);}
};
struct Person {
    int id=0;
    wstring name;
    Symbol symbol=Symbol::Unspecified;
    wstring age;                          // An empty string is different from "0".
    bool deceased=false;
    wstring memo;
    int dx=0, dy=0;                       // Manual offsets relative to auto layout.
    bool resident=false;                  // Member of the one highlighted household.
    unsigned history=0;                  // Explicit records only: 1 psychiatric, 2 substance misuse.
    wstring born;                         // ISO Gregorian year or date, explicitly recorded.
    wstring died,event;                   // Separate, never inferred from age or spelling.
    Health health=Health::None;
    unsigned healthTags=0;                // Explicit historical S/O/L annotations, separate from clinical status.
    bool orientation=false;               // Voluntary and hidden unless separately opted in.
    unsigned culture=0;                   // Directed report only: 1 relocation, 2 two or more cultural settings.
    wstring residence,education,occupation,income;   // Explicit text; no default currency or inferred status.
    bool hasContext()const{return !residence.empty()||!education.empty()||!occupation.empty()||!income.empty();}
    std::optional<LayoutPin> fixed;             // Exact world coordinates (v8 Q record).
    wstring marker;                       // Optional visible Unicode annotation (v7 A record).
};
enum class UnionAction : int { Dating, Cohabitation, Marriage, Separation, Reconciliation, Divorce, Remarriage, End };
inline const wchar_t* unionName(UnionAction k){
    static constexpr const wchar_t* labels[]={L"교제 시작",L"동거 시작",L"혼인",L"별거",L"화해",L"이혼",L"재혼",L"관계 종료"};
    return int(k)>=0&&int(k)<=int(UnionAction::End)?labels[int(k)]:L"";
}
// Optional timeline under a stable couple-link ID, independent of its current line.
struct UnionEvent { UnionAction action;wstring date; };
struct HomeGroup {int id=0;wstring name,period;std::set<int> members;};
// Couple & bond: a and b are the two people. Parent: a and other are the
// parents (other==0 for a single parent), b is the child. Birth role is unique.
// Never infer a marriage from a shared child.
struct Link {
    int id=0;
    Kind kind=Kind::Married;
    int a=0, b=0, other=0;
    wstring label;
    vector<UnionEvent> events;
    bool touches(int id_) const {return a==id_ || b==id_ || (other && other==id_);}
};
enum class Names : int { AsEntered, Numbers, None };
enum class Zygosity : int { Unknown=0,Fraternal=1,Identical=2 };
struct Twins {int first=0,second=0;Zygosity type=Zygosity::Unknown;};
struct Display {
    Names names=Names::AsEntered;
    bool ages=true, memos=false, bonds=true, legend=true, mono=false, labels=true;
    int widthMM=172;
    bool household=true;
    bool history=false;                   // Never printed unless explicitly enabled.
    bool lifeContext=false,annualIncome=false;
    bool simple=false;                    // Reversible drawing view, not a change to family relations.
    bool sensitiveBonds=false,genderDetails=false,personalContext=false;  // Editable record and output visibility are independent.
};
struct PersonNote {
    int id=0,owner=0,dx=0,dy=0;
    bool placed=false;
    wstring text;
};
struct Document {
    wstring title;
    int focus=1;
    vector<Person> people;
    vector<Link> links;
    Display display;
    vector<Twins> twinPairs;
    vector<HomeGroup> homes;
    vector<PersonNote> notes;
    PersonNote* note(int id){for(auto& x:notes)if(x.id==id)return &x;return nullptr;}
    const PersonNote* note(int id) const{for(auto& x:notes)if(x.id==id)return &x;return nullptr;}
    int nextNote() const{int n=1;for(const auto& x:notes)n=std::max(n,x.id+1);return n;}
    HomeGroup* home(int key){for(auto& a:homes)if(a.id==key)return &a;return nullptr;}
    const HomeGroup* home(int key)const{for(auto& a:homes)if(a.id==key)return &a;return nullptr;}
    int nextHome()const{int next=1;for(auto& a:homes)next=std::max(next,a.id+1);return next;}
    Person* person(int id) {for(auto& p:people) if(p.id==id) return &p; return nullptr;}
    const Person* person(int id) const {for(auto& p:people) if(p.id==id) return &p; return nullptr;}
    Link* link(int id) {for(auto& r:links) if(r.id==id) return &r; return nullptr;}
    const Link* link(int id) const {for(auto& r:links) if(r.id==id) return &r; return nullptr;}
    const Link* parents(int id) const {
        const Link* other=nullptr;
        for(auto& r:links) if(group(r.kind)==Group::Parent&&r.b==id&&!reproductiveRole(r.kind)){
            if(r.kind==Kind::Child)return &r;
            if(!other)other=&r;
        }
        return other;
    }
    int nextPerson() const {int n=1;for(auto& p:people)n=std::max(n,p.id+1);return n;}
    int nextLink() const {int n=1;for(auto& r:links)n=std::max(n,r.id+1);return n;}
};
using Pair=std::pair<int,int>;
inline Pair pairOf(int a,int b) { return {std::min(a,b),std::max(a,b)}; }
inline wstring numberName(int id) {return L"인물 "+std::to_wstring(id);}
inline wstring nameOf(const Person& p) {
    return p.name.find_first_not_of(L" 　")==wstring::npos ? numberName(p.id) : p.name;
}
inline wstring displayName(const Document& d,const Person& p) {
    return d.display.names==Names::None ? L"" : d.display.names==Names::Numbers ? numberName(p.id) : nameOf(p);
}
wstring choiceName(const Document&, int);
wstring linkName(const Document&, const Link&);
inline bool secondaryParent(const Document& d,const Link& r){
    const auto* p=d.parents(r.b);
    return group(r.kind)==Group::Parent&&!reproductiveRole(r.kind)&&p&&p->id!=r.id;
}
bool validAge(const wstring&);
bool validBirthDate(const wstring&);
bool validate(const Document&, wstring& error, std::map<int,int>* rows=nullptr);
bool upsert(Document&, Link r, wstring& error);
bool appendUnion(Document&,int,UnionAction,const wstring&,wstring&);
bool removeUnion(Document&,int,int,wstring&);
bool removePerson(Document&, int id, wstring& error);
vector<int> siblingOrder(const Document&,int person);
bool moveSibling(Document&,int person,int index,wstring& error);
wstring twinRecordWarning(const Document&,int first,int second);
bool setTwins(Document&,int first,int second,Zygosity,wstring&);
bool clearTwins(Document&,int first);
inline const Twins* twinsOf(const Document& d,int id){
    for(auto& t:d.twinPairs)if(t.first==id||t.second==id)return &t;return nullptr;
}
inline bool sourceHeader(const wstring& s){
    return s.rfind(L"GYOGEN\t1\n",0)==0||s.rfind(L"GYOGEN\t2\n",0)==0||s.rfind(L"GYOGEN\t3\n",0)==0||s.rfind(L"GYOGEN\t4\n",0)==0||s.rfind(L"GYOGEN\t5\n",0)==0||s.rfind(L"GYOGEN\t6\n",0)==0||s.rfind(L"GYOGEN\t7\n",0)==0||s.rfind(L"GYOGEN\t8\n",0)==0||s.rfind(L"GYOGEN\t9\n",0)==0;
}
enum class Add { Alone, Father, Mother, Parent, Parents, Partner, Sibling, Child };
bool addPerson(Document&, int selected, Add, int coParent, int& added, wstring& error);
enum class Sample { Blank, Three, Nuclear, Single, Remarriage, Adoption };
Document example(Sample);
wstring serialize(const Document&);
bool parse(const wstring&,Document&,wstring& error);

struct Point {
    double x=0,y=0;
    Point operator+(Point p) const {return {x+p.x,y+p.y};}
    Point operator-(Point p) const {return {x-p.x,y-p.y};}
    Point operator*(double w) const {return {x*w,y*w};}
};
struct Box {
    double x=0,y=0,w=0,h=0;
    double right() const {return x+w;}
    double bottom() const {return y+h;}
    bool contains(Point p) const {return p.x>=x&&p.x<=right()&&p.y>=y&&p.y<=bottom();}
};
enum class Shape { Line, Rectangle, Ellipse, Polygon, Text, Emoji };
enum class Dash { Solid, Broken, Dotted, DashDot };
struct Mark {
    Shape shape=Shape::Line;
    Box box;
    vector<Point> pts;
    int ink=-1,fill=-1;                    // 0xRRGGBB, -1 means none.
    double pen=1.7;
    Dash dash=Dash::Solid;
    wstring text;
    double font=15;
    int glyphStroke=-1;                  // Outline around glyphs, not the containing box.
    double glyphWidth=0;
    bool bold=false;
    int linkId=0;
};
struct PersonMarks { int id=0;size_t first=0,symbolEnd=0,caption=0,last=0; };
struct Scene {
    double width=0, height=0;
    Point worldOrigin{};                  // Render translation of raw graph coordinates.
    std::map<int,double> rowHeight;            // Auto-row target (before translation).
    int generations=0;
    vector<Mark> marks;
    vector<PersonMarks> people;         // Drawn symbol/caption indices, in paint order.
    std::map<int,Point> centers;
    std::map<int,Box> targets,noteTargets;
    int noteAt(Point p) const {
        for(auto it=noteTargets.rbegin();it!=noteTargets.rend();++it)if(it->second.contains(p))return it->first;return 0;
    }
    vector<wstring> warnings;
    int personAt(Point) const;
    int linkAt(Point,double tolerance) const;
};
// All output backends consume the same dash geometry. Hit testing retains
// the continuous centre line, including the spaces between dashes.
vector<vector<Point>> dashSegments(const Mark&);
bool compile(const Document&,Scene&,wstring& error);
wstring svg(const Document&,const Scene&);
} // namespace Genogram


