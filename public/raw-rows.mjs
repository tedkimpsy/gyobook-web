import {itemFont,nativeTypo} from './gyo.mjs';
// Raw rows from browser line boxes. Preserve UTF-16 graphemes, whitespace and all
// source characters; no synthesized punctuation or removed spaces.
export function rawRows(e,i=-1,d=null){
 let p=document.createElement('div');Object.assign(p.style,{position:'fixed',left:'-9999px',visibility:'hidden',width:e.w*96/25.4+'px',fontFamily:(d&&i>=0?'"'+itemFont(d,i).replaceAll('"','')+'",':'')+'Pretendard,"Pretendard Variable","Malgun Gothic","Noto Sans CJK KR",sans-serif',fontSize:e.pt*96/72+'px',fontWeight:d&&i>=0?nativeTypo(d,i,e).weight:e.bold?'700':'400',letterSpacing:d&&i>=0?nativeTypo(d,i,e).tracking:'normal',lineHeight:e.step,whiteSpace:'pre-wrap',tabSize:'48px',wordBreak:'keep-all',overflowWrap:'anywhere',lineBreak:'strict',margin:'0',padding:'0'});document.body.append(p);
 try{let rows=[];for(let line of e.text.replace(/\r\n?/g,'\n').split('\n')){if(!line){rows.push('');continue}p.textContent=line;let n=p.firstChild,rg=document.createRange(),curr='',last=null;
 for(let seg of new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(line)){rg.setStart(n,seg.index);rg.setEnd(n,seg.index+seg.segment.length);let rect=rg.getClientRects()[0],y=rect?.top;if(last!==null&&y!==undefined&&Math.abs(last-y)>1&&curr){rows.push(curr);curr=''}if(y!==undefined)last=y;curr+=seg.segment}rows.push(curr)}return rows
 }finally{p.remove()}
}
