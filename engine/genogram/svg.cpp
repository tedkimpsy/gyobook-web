#include "genogram.hpp"
#include <sstream>
#include <locale>
#include <iomanip>

namespace Genogram {
wstring svgEmojiData(const Mark&,double);
namespace {
wstring escape(const wstring& value){
    wstring s;
    for(auto ch:value)switch(ch){
        case L'&':s+=L"&amp;" ;break;
        case L'<':s+=L"&lt;" ;break;
        case L'>':s+=L"&gt;" ;break;
        case L'"':s+=L"&quot;" ;break;
        case L'\'':s+=L"&apos;" ;break;
        default:s+=ch;break;
    }
    return s;
}
wstring css(int rgb){
    if(rgb<0)return L"none";
    std::wostringstream out;out.imbue(std::locale::classic());
    out<<L"#"<<std::hex<<std::setw(6)<<std::setfill(L'0')<<(rgb&0xffffff);return out.str();
}
}
wstring svg(const Document& d,const Scene& scene){
    std::wostringstream o;o.imbue(std::locale::classic());o<<std::fixed<<std::setprecision(3);
    o<<L"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
     <<L"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\""<<d.display.widthMM<<L"mm\" height=\""
     <<d.display.widthMM*scene.height/scene.width<<L"mm\" viewBox=\"0 0 "<<scene.width<<L" "<<scene.height<<L"\">\n"
     <<L"<rect width=\"100%\" height=\"100%\" fill=\"white\"/>\n"
     <<L"<g stroke-linecap=\"round\" stroke-linejoin=\"round\" font-family=\"Malgun Gothic,맑은 고딕,Noto Sans KR,sans-serif\">\n";
    for(auto& m:scene.marks){
        auto b=m.box;
        if(m.shape==Shape::Emoji)if(auto data=svgEmojiData(m,d.display.widthMM/25.4*300./scene.width);!data.empty()){
            o<<L"<image x=\""<<b.x<<L"\" y=\""<<b.y<<L"\" width=\""<<b.w<<L"\" height=\""<<b.h<<L"\" href=\""<<data<<L"\"/>\n";continue;
        }
        if(m.shape==Shape::Text||m.shape==Shape::Emoji){
            o<<L"<text text-anchor=\"middle\" x=\""<<b.x+b.w*.5<<L"\" y=\""<<b.y+b.h*.5+m.font*.34
             <<L"\" font-size=\""<<m.font<<L"\" font-weight=\""<<(m.bold?700:400)
             <<L"\" fill=\""<<css(m.ink)<<L"\"";
            if(m.shape==Shape::Emoji)o<<L" font-family=\"Segoe UI Emoji,Noto Color Emoji,sans-serif\"";
            if(m.glyphStroke>=0)o<<L" stroke=\""<<css(m.glyphStroke)<<L"\" stroke-width=\""<<m.glyphWidth<<L"\"";
            o<<L" xml:space=\"preserve\">"<<escape(m.text)<<L"</text>\n";
            continue;
        }
        if(m.shape==Shape::Rectangle)o<<L"<rect x=\""<<b.x<<L"\" y=\""<<b.y<<L"\" width=\""<<b.w<<L"\" height=\""<<b.h<<L"\"";
        else if(m.shape==Shape::Ellipse)o<<L"<ellipse cx=\""<<b.x+b.w*.5<<L"\" cy=\""<<b.y+b.h*.5<<L"\" rx=\""<<b.w*.5<<L"\" ry=\""<<b.h*.5<<L"\"";
        else if(m.dash!=Dash::Solid){
            o<<L"<path d=\"";
            for(auto& v:dashSegments(m)){
                for(size_t i=0;i<v.size();++i)o<<(i?L"L":L"M")<<v[i].x<<L" "<<v[i].y<<L" ";
            }
            o<<L"\"";
        }else{
            o<<(m.shape==Shape::Polygon?L"<polygon":L"<polyline")<<L" points=\"";
            for(auto& p:m.pts)o<<p.x<<L","<<p.y<<L" ";
            o<<L"\"";
        }
        o<<L" fill=\""<<css(m.fill)<<L"\" stroke=\""<<css(m.ink)<<L"\" stroke-width=\""<<m.pen<<L"\"";
        o<<L"/>\n";
    }
    o<<L"</g>\n</svg>\n";return o.str();
}
} // namespace Genogram
