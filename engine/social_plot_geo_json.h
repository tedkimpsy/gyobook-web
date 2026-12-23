#pragma once
#include "social_plot_api.h"
#include <set>
#include <charconv>
#include <iomanip>
namespace SocialPlot::Geography {
using std::size_t;
using std::vector;
using std::map;
using std::wstring;
using std::wstring_view;
namespace Json {
enum class Type { Null, Bool, Num, Str, Ary, Obj };
struct Value {
 Type type=Type::Null;
 wstring text;
 double number=0.;
 vector<Value> array;
 map<wstring,Value> object;
 const Value* get(wstring_view key)const{
  auto it=object.find(wstring(key));return it==object.end()?nullptr:&it->second;
 }
 bool is(wstring_view s)const{return type==Type::Str&&text==s;}
};
struct Reader {
 explicit Reader(wstring_view s):s(s){}
 wstring_view s;
 size_t p=0,made=0;
 void spaces(){while(p<s.size()&&(s[p]==L' '||s[p]==L'\t'||s[p]==L'\n'||s[p]==L'\r'))++p;}
 bool has(wchar_t c){spaces();if(p>=s.size()||s[p]!=c)return false;++p;return true;}
 bool literal(wstring_view t){if(s.substr(p,t.size())!=t)return false;p+=t.size();return true;}
 static int hex(wchar_t c){return c>=L'0'&&c<=L'9'?c-L'0':c>=L'a'&&c<=L'f'?c-L'a'+10:c>=L'A'&&c<=L'F'?c-L'A'+10:-1;}
 bool unit(unsigned& u){
  u=0;
  for(int j=0;j<4;++j){if(p>=s.size())return false;auto d=hex(s[p++]);if(d<0)return false;u=(u<<4)|unsigned(d);}
  return true;
 }
 bool string(wstring& out){
  if(!has(L'"'))return false;
  while(p<s.size()){
   auto c=s[p++];unsigned u=unsigned(c);
   if(c==L'"')return true;
   if(u<32)return false;
   if(c==L'\\'){
    if(p>=s.size())return false;
    auto q=s[p++];
    switch(q){
     case L'"':case L'\\':case L'/':u=unsigned(q);break;
     case L'b':u=8;break;case L'f':u=12;break;case L'n':u=10;break;case L'r':u=13;break;case L't':u=9;break;
     case L'u':
      if(!unit(u))return false;
      if(u>=0xd800&&u<=0xdbff){
       unsigned lo=0;if(!literal(L"\\u")||!unit(lo)||lo<0xdc00||lo>0xdfff)return false;
       if(sizeof(wchar_t)==2){out.push_back(wchar_t(u));u=lo;}
       else u=0x10000+((u-0xd800)<<10)+(lo-0xdc00);
      }else if(u>=0xdc00&&u<=0xdfff)return false;
      break;
     default:return false;
    }
   }else if(sizeof(wchar_t)==2&&u>=0xd800&&u<=0xdbff){
    if(p>=s.size()||unsigned(s[p])<0xdc00||unsigned(s[p])>0xdfff)return false;
    out.push_back(c);u=unsigned(s[p++]);
   }else if(u>=0xd800&&u<=0xdfff)return false;
   out.push_back(wchar_t(u));
  }
  return false;
 }
 static bool digit(wchar_t c){return c>=L'0'&&c<=L'9';}
 bool digits(){const auto begin=p;while(p<s.size()&&digit(s[p]))++p;return p>begin;}
 bool number(Value& v){
  const auto begin=p;
  if(p<s.size()&&s[p]==L'-')++p;
  if(p>=s.size()||!digit(s[p]))return false;
  if(s[p]==L'0')++p;else digits();
  if(p<s.size()&&s[p]==L'.'){++p;if(!digits())return false;}
  if(p<s.size()&&(s[p]==L'e'||s[p]==L'E')){
   ++p;if(p<s.size()&&(s[p]==L'+'||s[p]==L'-'))++p;
   if(!digits())return false;
  }
  if(p-begin>80)return false;
  v.text=s.substr(begin,p-begin);std::wistringstream in(v.text);in.imbue(std::locale::classic());
  if(!(in>>v.number)||!in.eof()||!std::isfinite(v.number))return false;
  v.type=Type::Num;return true;
 }
 bool read(Value& v,int dep=0){
  if(dep>40||++made>55000)return false;
  spaces();if(p>=s.size())return false;
  if(s[p]==L'"'){v.type=Type::Str;return string(v.text);}
  if(s[p]==L'-'||digit(s[p]))return number(v);
  if(s[p]==L'n')return literal(L"null");
  if(s[p]==L't'||s[p]==L'f'){v.type=Type::Bool;return literal(s[p]==L't'?L"true":L"false");}
  if(has(L'[')){
   v.type=Type::Ary;if(has(L']'))return true;
   do {Value item;if(!read(item,dep+1))return false;v.array.push_back(std::move(item));} while(has(L','));
   return has(L']');
  }
  if(has(L'{')){
   v.type=Type::Obj;if(has(L'}'))return true;
   do {
    wstring key;if(!string(key)||!has(L':'))return false;
    Value item;if(!read(item,dep+1)||!v.object.emplace(std::move(key),std::move(item)).second)return false;
   } while(has(L','));
   return has(L'}');
  }
  return false;
 }
};
inline bool read(wstring_view raw,Value& out,Issue& err){
 if(raw.size()>maxGeoChars)return fail(err,L"GeoJSON은 40만 자 이하로 준비하세요.");
 Reader r(raw);if(!raw.empty()&&raw.front()==wchar_t(0xfeff))++r.p;
 if(!r.read(out)){return fail(err,L"GeoJSON의 괄호, 숫자 또는 속성 이름을 확인하세요. 문자 "+std::to_wstring(r.p+1)+L" 부근.");}
 r.spaces();if(r.p!=raw.size())return fail(err,L"GeoJSON 개체 뒤에 별도 문자가 있습니다. 문자 "+std::to_wstring(r.p+1)+L" 부근.");
 return true;
}
}
inline wstring tidy(wstring_view s){
 auto a=s.find_first_not_of(L" \t\r\n\u3000\u00a0");
 if(a==wstring_view::npos)return {};
 return wstring(s.substr(a,s.find_last_not_of(L" \t\r\n\u3000\u00a0")-a+1));
}
inline wstring numeric(double n,int precision=6){
 if(n==0.)return L"0";
 std::wostringstream o;o.imbue(std::locale::classic());o<<std::setprecision(precision)<<n;return o.str();
}
inline bool idValue(const Json::Value* raw,wstring& id){
 if(!raw)return false;
 if(raw->type==Json::Type::Str)id=tidy(raw->text);
 else if(raw->type==Json::Type::Num){
  // Preserve exact integer codes as written; avoid joining two 53+ bit codes
  // through an imprecise floating conversion. \"7\" and numeric 7 otherwise match a table cell.
  if(raw->text.find_first_of(L".Ee")==wstring::npos)id=(raw->number==0.&&raw->text==L"-0")?L"0":raw->text;
  else{
   char buffer[96]{};const double v=raw->number==0.?0.:raw->number;
   auto q=std::to_chars(buffer,buffer+sizeof(buffer),v,std::chars_format::general);
   if(q.ec!=std::errc{})return false;
   id.assign(buffer,q.ptr);
  }
 }else return false;
 return !id.empty()&&id.size()<=maxCellChars&&std::none_of(id.begin(),id.end(),[](wchar_t ch){return ch<32||ch==127||ch==0x2028||ch==0x2029;});
}
} // SocialPlot::Geography
