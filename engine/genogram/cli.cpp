#ifdef _WIN32
#include <io.h>
#include <fcntl.h>
#endif
#include "genogram.hpp"
#include <iostream>
#include <fstream>
#include <sstream>
#include <iomanip>
#include <codecvt>
#include <locale>
#include <stdexcept>
#include <iterator>
#include <filesystem>
#include <cstring>

// Keep UTF-16 code units in wchar_t strings on both Windows and macOS/Linux.
// The source model limits and emoji/grapheme layout logic expect UTF-16 units.
namespace Genogram { wstring svgEmojiData(const Mark&,double){return {}; } }
namespace Bridge {
using namespace Genogram;
using std::string;
std::wstring from8(const string& s){std::wstring_convert<std::codecvt_utf8_utf16<wchar_t>,wchar_t> c;return c.from_bytes(s);}
string to8(const wstring& s){std::wstring_convert<std::codecvt_utf8_utf16<wchar_t>,wchar_t> c;return c.to_bytes(s);}
string json(const string& a){
 string r="\"";static const char* h="0123456789abcdef";for(unsigned char c:a){if(c=='"')r+="\\\"";else if(c=='\\')r+="\\\\";else if(c=='\n')r+="\\n";else if(c=='\r')r+="\\r";else if(c=='\t')r+="\\t";else if(c<32){r+="\\u00";r+=h[c>>4];r+=h[c&15];}else r+=char(c);}return r+"\"";
}
string j(const wstring& s){return json(to8(s));}
string b(bool x){return x?"true":"false";}
string n(double x){if(!std::isfinite(x))throw std::runtime_error("nonfinite scene coordinate");std::ostringstream q;q.imbue(std::locale::classic());q<<std::setprecision(12)<<x;return q.str();}
string point(Point p){return "{\"x\":"+n(p.x)+",\"y\":"+n(p.y)+"}";}
string box(Box p){return "{\"x\":"+n(p.x)+",\"y\":"+n(p.y)+",\"w\":"+n(p.w)+",\"h\":"+n(p.h)+"}";}
template<typename V,typename F> string list(const V& a,F f){string r="[";bool comma=false;for(auto& x:a){if(comma)r+=",";comma=true;r+=f(x);}return r+"]";}
template<typename V,typename F> string dict(const V& a,F f){string r="{";bool comma=false;for(auto& x:a){if(comma)r+=",";comma=true;r+=json(std::to_string(x.first))+":"+f(x.second);}return r+"}";}
template<class F> string obj(F f){string r="{";auto field=[&](const char* k,string value){if(r.size()>1)r+=",";r+=json(k)+":"+value;};f(field);return r+"}";}
string symbols(){string r="[";for(int i=0;i<=int(Symbol::Institution);i++){if(i)r+=",";r+=j(symbolName(Symbol(i)));}return r+"]";}
string kinds(){string r="[";for(int i=0;i<=int(Kind::PlainArrow);i++){if(i)r+=",";r+=j(kindName(Kind(i)));}return r+"]";}
string healths(){string r="[";for(int i=0;i<=int(Health::BothRecovery);i++){if(i)r+=",";r+=j(healthName(Health(i)));}return r+"]";}
string unions(){string r="[";for(int i=0;i<=int(UnionAction::End);i++){if(i)r+=",";r+=j(unionName(UnionAction(i)));}return r+"]";}
string output(const Document& d){
 Scene scene;wstring why;if(!compile(d,scene,why))throw std::runtime_error(to8(why));
 const auto& f=d.display;
 return obj([&](auto put){
  put("source",j(serialize(d)));put("svg",j(svg(d,scene)));put("title",j(d.title));put("focus",n(d.focus));
  put("display",obj([&](auto p){p("names",n(int(f.names)));p("ages",b(f.ages));p("memos",b(f.memos));p("bonds",b(f.bonds));p("legend",b(f.legend));p("mono",b(f.mono));p("labels",b(f.labels));p("widthMM",n(f.widthMM));p("household",b(f.household));p("history",b(f.history));p("lifeContext",b(f.lifeContext));p("annualIncome",b(f.annualIncome));p("simple",b(f.simple));p("sensitiveBonds",b(f.sensitiveBonds));p("genderDetails",b(f.genderDetails));p("personalContext",b(f.personalContext));}));
  put("people",list(d.people,[](auto& x){return obj([&](auto p){p("id",n(x.id));p("name",j(x.name));p("symbol",n(int(x.symbol)));p("age",j(x.age));p("deceased",b(x.deceased));p("memo",j(x.memo));p("dx",n(x.dx));p("dy",n(x.dy));p("resident",b(x.resident));p("history",n(x.history));p("born",j(x.born));p("died",j(x.died));p("event",j(x.event));p("health",n(int(x.health)));p("healthTags",n(x.healthTags));p("orientation",b(x.orientation));p("culture",n(x.culture));p("residence",j(x.residence));p("education",j(x.education));p("occupation",j(x.occupation));p("income",j(x.income));p("marker",j(x.marker));p("fixed",x.fixed?obj([&](auto q){q("x",n(x.fixed->x));q("y",n(x.fixed->y));q("row",n(x.fixed->row));}):"null");});}));
  put("links",list(d.links,[](auto& x){return obj([&](auto p){p("id",n(x.id));p("kind",n(int(x.kind)));p("a",n(x.a));p("b",n(x.b));p("other",n(x.other));p("label",j(x.label));p("group",n(int(group(x.kind))));p("directed",b(directed(x.kind)));p("optionalLabel",b(optionallyLabelled(x.kind)));p("sensitive",b(sensitive(x.kind)));p("events",list(x.events,[](auto& e){return obj([&](auto q){q("action",n(int(e.action)));q("date",j(e.date));});}));});}));
  put("twins",list(d.twinPairs,[](auto& x){return obj([&](auto p){p("first",n(x.first));p("second",n(x.second));p("type",n(int(x.type)));});}));
  put("homes",list(d.homes,[](auto& x){return obj([&](auto p){p("id",n(x.id));p("name",j(x.name));p("period",j(x.period));p("members",list(x.members,[](int i){return n(i);}));});}));
  put("notes",list(d.notes,[](auto& x){return obj([&](auto p){p("id",n(x.id));p("owner",n(x.owner));p("dx",n(x.dx));p("dy",n(x.dy));p("placed",b(x.placed));p("text",j(x.text));});}));
  put("scene",obj([&](auto p){p("width",n(scene.width));p("height",n(scene.height));p("worldOrigin",point(scene.worldOrigin));p("centers",dict(scene.centers,point));p("targets",dict(scene.targets,box));p("noteTargets",dict(scene.noteTargets,box));p("rowHeight",dict(scene.rowHeight,[](double v){return n(v);}));p("generations",n(scene.generations));p("warnings",list(scene.warnings,[](auto& x){return j(x);}));p("marks",list(scene.marks,[](auto& m){return obj([&](auto q){q("shape",n(int(m.shape)));q("box",box(m.box));q("points",list(m.pts,point));q("ink",n(m.ink));q("fill",n(m.fill));q("pen",n(m.pen));q("dash",n(int(m.dash)));q("text",j(m.text));q("font",n(m.font));q("bold",b(m.bold));q("linkId",n(m.linkId));});}));}));
  put("catalog",obj([](auto p){p("symbols",symbols());p("kinds",kinds());p("health",healths());p("unionActions",unions());}));
 });
}
string read(const string& p,size_t cap=2*1024*1024){
 std::istream* in=&std::cin;std::ifstream f;if(p!="-"){f.open(std::filesystem::u8path(p),std::ios::binary);if(!f)throw std::runtime_error("Cannot read input file");in=&f;}
 string a;char buf[4096];while(in->good()){in->read(buf,sizeof buf);auto len=in->gcount();if(len>0){a.append(buf,size_t(len));if(a.size()>cap)throw std::runtime_error("Input too large");}}return a;
}
void write(const string& p,const string& v){std::ofstream f(std::filesystem::u8path(p),std::ios::binary);if(!f||!f.write(v.data(),std::streamsize(v.size())))throw std::runtime_error("Write failed");}
std::vector<string> split(const string& s,char sep){std::vector<string>x;size_t p=0;while(true){auto q=s.find(sep,p);x.push_back(s.substr(p,q==string::npos?q:q-p));if(q==string::npos)break;p=q+1;}return x;}
int i(const string& a){size_t p=0;int v=std::stoi(a,&p);if(p!=a.size())throw std::runtime_error("Invalid integer");return v;}
bool flag(const string& a){int v=i(a);if(v!=0&&v!=1)throw std::runtime_error("Expected 0 or 1");return v!=0;}
int hx(char c){if(c>='0'&&c<='9')return c-'0';if(c>='a'&&c<='f')return c-'a'+10;if(c>='A'&&c<='F')return c-'A'+10;throw std::runtime_error("Invalid UTF8 hex field");}
wstring hex(const string& a){if(a.size()%2||a.size()>16384)throw std::runtime_error("Invalid UTF8 hex field");string r;for(size_t k=0;k<a.size();k+=2)r+=char((hx(a[k])<<4)|hx(a[k+1]));return from8(r);}
void require(bool ok,const wstring& why=L"Invalid edit"){if(!ok)throw std::runtime_error(to8(why));}
Person& person(Document& d,int id){auto p=d.person(id);if(!p)throw std::runtime_error("Person not found");return *p;}
void setPerson(Person& p,const string& k,const string& v){
 if(k=="name")p.name=hex(v);else if(k=="age")p.age=hex(v);else if(k=="memo")p.memo=hex(v);else if(k=="born")p.born=hex(v);else if(k=="died")p.died=hex(v);else if(k=="event")p.event=hex(v);else if(k=="residence")p.residence=hex(v);else if(k=="education")p.education=hex(v);else if(k=="occupation")p.occupation=hex(v);else if(k=="income")p.income=hex(v);else if(k=="marker")p.marker=hex(v);
 else if(k=="symbol")p.symbol=Symbol(i(v));else if(k=="health")p.health=Health(i(v));else if(k=="healthTags")p.healthTags=unsigned(i(v));else if(k=="history")p.history=unsigned(i(v));else if(k=="culture")p.culture=unsigned(i(v));else if(k=="deceased")p.deceased=flag(v);else if(k=="resident")p.resident=flag(v);else if(k=="orientation")p.orientation=flag(v);else throw std::runtime_error("Person field not recognized");
}
void setDisplay(Display&f,const string&k,const string&v){
 if(k=="names")f.names=Names(i(v));else if(k=="widthMM")f.widthMM=i(v);
 else if(k=="ages")f.ages=flag(v);else if(k=="memos")f.memos=flag(v);else if(k=="bonds")f.bonds=flag(v);else if(k=="legend")f.legend=flag(v);else if(k=="mono")f.mono=flag(v);else if(k=="labels")f.labels=flag(v);else if(k=="household")f.household=flag(v);else if(k=="history")f.history=flag(v);else if(k=="lifeContext")f.lifeContext=flag(v);else if(k=="annualIncome")f.annualIncome=flag(v);else if(k=="simple")f.simple=flag(v);else if(k=="sensitiveBonds")f.sensitiveBonds=flag(v);else if(k=="genderDetails")f.genderDetails=flag(v);else if(k=="personalContext")f.personalContext=flag(v);else throw std::runtime_error("Display field not recognized");
}
void applyPatch(Document& d,const string& patch){
 Document orig=d;wstring why;size_t count=0;for(auto line:split(patch,'\n')){
 if(!line.empty()&&line.back()=='\r')line.pop_back();if(line.empty())continue;if(++count>1000)throw std::runtime_error("Too many operations");
 auto c=split(line,'\t');auto key=c[0];auto argc=[&](size_t s){if(c.size()!=s)throw std::runtime_error("Wrong patch column count for "+key);};
 if(key=="person"){argc(4);setPerson(person(d,i(c[1])),c[2],c[3]);}
 else if(key=="add"){argc(4);int op=i(c[2]),added=0;if(op<0||op>7)throw std::runtime_error("Add kind out of range");require(addPerson(d,i(c[1]),Add(op),i(c[3]),added,why),why);}
 else if(key=="removePerson"){argc(2);require(removePerson(d,i(c[1]),why),why);}
 else if(key=="link"){argc(7);Link r{};r.id=i(c[1]);r.kind=Kind(i(c[2]));r.a=i(c[3]);r.b=i(c[4]);r.other=i(c[5]);r.label=hex(c[6]);require(upsert(d,r,why),why);}
 else if(key=="removeLink"){argc(2);int id=i(c[1]);if(!d.link(id))throw std::runtime_error("Link not found");d.links.erase(std::remove_if(d.links.begin(),d.links.end(),[&](auto& p){return p.id==id;}),d.links.end());}
 else if(key=="display"){argc(3);setDisplay(d.display,c[1],c[2]);}
 else if(key=="title"){argc(2);d.title=hex(c[1]);}
 else if(key=="focus"){argc(2);d.focus=i(c[1]);}
 else if(key=="move"){argc(5);int id=i(c[1]);auto& p=person(d,id);Scene sc;require(compile(d,sc,why),why);int row=int(std::round(sc.rowHeight.at(id)));int x=i(c[2]),y=i(c[3]);bool manual=flag(c[4]);p.fixed=LayoutPin{x,manual?y:row,row};p.dx=p.dy=0;}
 else if(key=="pin"){argc(5);auto& p=person(d,i(c[1]));p.fixed=LayoutPin{i(c[2]),i(c[3]),i(c[4])};p.dx=p.dy=0;}
 else if(key=="clearPin"){argc(2);auto& p=person(d,i(c[1]));p.fixed.reset();p.dx=p.dy=0;}
 else if(key=="clearPins"){argc(1);for(auto& p:d.people){p.fixed.reset();p.dx=p.dy=0;}}
 else if(key=="note"){argc(7);int id=i(c[1]);PersonNote p{};p.id=id?id:d.nextNote();p.owner=i(c[2]);p.dx=i(c[3]);p.dy=i(c[4]);p.placed=flag(c[5]);p.text=hex(c[6]);if(id){auto q=d.note(id);if(!q)throw std::runtime_error("Note not found");*q=p;}else d.notes.push_back(std::move(p));}
 else if(key=="removeNote"){argc(2);int id=i(c[1]);if(!d.note(id))throw std::runtime_error("Note not found");d.notes.erase(std::remove_if(d.notes.begin(),d.notes.end(),[&](auto& x){return x.id==id;}),d.notes.end());}
 else if(key=="twins"){argc(4);require(setTwins(d,i(c[1]),i(c[2]),Zygosity(i(c[3])),why),why);}
 else if(key=="clearTwins"){argc(2);require(clearTwins(d,i(c[1])));}
 else if(key=="sibling"){argc(3);require(moveSibling(d,i(c[1]),i(c[2]),why),why);}
 else if(key=="union"){argc(4);require(appendUnion(d,i(c[1]),UnionAction(i(c[2])),hex(c[3]),why),why);}
 else if(key=="removeUnion"){argc(3);require(removeUnion(d,i(c[1]),i(c[2]),why),why);}
 else if(key=="home"){argc(5);int id=i(c[1]);HomeGroup h{};h.id=id?id:d.nextHome();h.name=hex(c[2]);h.period=hex(c[3]);if(!c[4].empty())for(auto a:split(c[4],','))h.members.insert(i(a));if(id){auto p=d.home(id);if(!p)throw std::runtime_error("Household not found");*p=std::move(h);}else d.homes.push_back(std::move(h));}
 else if(key=="removeHome"){argc(2);int id=i(c[1]);if(!d.home(id))throw std::runtime_error("Household not found");d.homes.erase(std::remove_if(d.homes.begin(),d.homes.end(),[&](auto& p){return p.id==id;}),d.homes.end());}
 else throw std::runtime_error("Unknown patch operation "+key);
 }
 // Mirror native Studio::remember: old relative offset becomes stable fixed world
 // coordinates on real edits. Explicit pin change/reset always wins.
 if(serialize(orig)!=serialize(d)){
 Scene old;if(compile(orig,old,why))for(const auto& prior:orig.people)if(!prior.fixed&&(prior.dx||prior.dy)){
  auto now=d.person(prior.id);if(!now||now->fixed||now->dx!=prior.dx||now->dy!=prior.dy)continue;
  auto q=old.centers.at(prior.id)-old.worldOrigin;now->fixed=LayoutPin{int(std::round(q.x)),int(std::round(q.y)),int(std::round(old.rowHeight.at(prior.id)))};now->dx=now->dy=0;
 }}
 require(validate(d,why),why);
}
Document parsed(const string& s){Document d;wstring why;require(parse(from8(s),d,why),why);return d;}
}
int main(int argc,char**argv){
 using namespace Bridge;using namespace Genogram;
#ifdef _WIN32
 // Keep exact UTF-8 bytes and NUL-separated protocol; no CRT CRLF translation.
 _setmode(_fileno(stdin),_O_BINARY);_setmode(_fileno(stdout),_O_BINARY);_setmode(_fileno(stderr),_O_BINARY);
#endif
 try{
  if(argc<2)throw std::runtime_error("Usage: inspect|apply|edit|render|sample");
  string cmd=argv[1];Document d;
  if(cmd=="sample"){if(argc<3||argc>4)throw std::runtime_error("sample 0..5 [simple]");int s=i(argv[2]);if(s<0||s>5)throw std::runtime_error("Invalid sample");d=example(Sample(s));if(argc==4)d.display.simple=flag(argv[3]);}
  else if(cmd=="apply"){if(argc!=3)throw std::runtime_error("apply -");auto data=read(argv[2]);auto sep=data.find('\0');if(sep==string::npos)throw std::runtime_error("Expected model NUL patch");d=parsed(data.substr(0,sep));applyPatch(d,data.substr(sep+1));}
  else if(cmd=="edit"){if(argc!=4&&argc!=6)throw std::runtime_error("edit input.ggram patch.tsv [output.ggram output.svg]");d=parsed(read(argv[2]));applyPatch(d,read(argv[3],512*1024));if(argc==6){Scene s;wstring why;require(compile(d,s,why),why);write(argv[4],to8(serialize(d)));write(argv[5],to8(svg(d,s)));}}
  else if(cmd=="inspect"||cmd=="render"){if(argc!=3)throw std::runtime_error("inspect|render model.ggram|-");d=parsed(read(argv[2]));if(cmd=="render"){Scene s;wstring why;require(compile(d,s,why),why);std::cout<<to8(svg(d,s));return 0;}}
  else throw std::runtime_error("Unknown command");
  std::cout<<output(d)<<"\n";return 0;
 }catch(const std::exception& e){std::cerr<<"{\"error\":"<<json(e.what())<<"}\n";return 2;}
}


