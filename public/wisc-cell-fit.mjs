import {clinicalSchemas as schemas} from './clinical-schema.mjs';
// Fixed K-WISC-V numeric table records. Native R54.5 stores these in fixed-height rows.
export function wiscCellLocation(e){
 if(e.kind!==0||e.group<=0||!(e.type===53||e.type===54))return null;
 const cols=e.type===53?5:6,first=e.type===53?211:118,n=e.type===53?80:36,k=e.idx-first;
 return k>=0&&k<n?{row:Math.floor(k/cols),col:k%cols}:null;
}
export function wiscLabel(type,row,col){let q=schemas[type];return (q?.rowNames[row]??String(row+1))+' \u00b7 '+(q?.colNames[col]??String(col+1))}
export function wiscPrintIssue(raw){let tokens=[...String(raw).matchAll(/(53|54):(\d+)p\/(\d+)r\/(\d+)c/g)];return tokens.map(m=>m[2]+'\ucabd \u00b7 '+wiscLabel(+m[1],+m[3]-1,+m[4]-1)).join('; ')}
export function wiscOneLine(text,widthMM,style){
 text=String(text??'').trim();if(!text)return true;if(/[\r\n\u2028\u2029]/u.test(text))return false;
 const node=document.createElement('span');
 Object.assign(node.style,{position:'fixed',left:'-20000px',top:'0',visibility:'hidden',pointerEvents:'none',display:'inline-block',whiteSpace:'pre',width:'max-content',height:'auto',maxWidth:'none',margin:'0',padding:'0',border:'0',fontFamily:style.fontFamily,fontSize:style.fontSize,fontWeight:style.fontWeight,fontStyle:style.fontStyle||'normal',letterSpacing:style.letterSpacing||'normal',textRendering:'geometricPrecision'});
 node.textContent=text;document.body.append(node);
 try{const width=node.getBoundingClientRect().width;return Number.isFinite(width)&&width<=widthMM*96/25.4+1/64}
 finally{node.remove()}
}
