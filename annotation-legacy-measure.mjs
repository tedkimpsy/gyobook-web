import advances from './annotation-advances.mjs';
const closing=',.!?;:…)]}〉》」』】〕’”。，、%）］｝〗〙〛！？：；％‰·ㆍ℃°',opening='([{〈《「『【〔‘“（［｛〖〘〚';
const plain=/^[\u0020-\u007e\u00a0-\u024f\u0391-\u03ff\u2000-\u206f\u2100-\u22ff\u3000-\u303f\u3131-\u318e\uac00-\ud7a3\uff00-\uffef\n\r]*$/u;
function cut(s,n){if(n>=s.length)return s.length;let b=n,k=Math.max(s.slice(0,n).lastIndexOf(' '),s.slice(0,n).lastIndexOf('\t'));if(k>=0&&(k+1)*4>n*3)b=k+1;while(b>0){let ink=b;while(ink>0&&' \t\u3000'.includes(s[ink-1]))ink--;if(ink>0&&opening.includes(s[ink-1]))b=ink-1;else if(closing.includes(s[b]))b--;else break}return Math.max(1,b)}
export function measureLegacyAnnotation(fields){return fields.map(f=>{
 const s=f.text.replaceAll('\r',''),weight=String(f.weight),max=Math.max(1,Math.floor(400*f.widthMM*72/25.4/f.pt));if(!plain.test(s)||s.includes('\t'))throw Error('복합 문자에는 공통 텍스트 측정 백엔드가 필요합니다.');
 const rows=[];const width=t=>[...t].reduce((n,c)=>{let a=advances[c.charCodeAt(0)]?.[weight];if(a===undefined)throw Error('Unsupported glyph: '+c);return n+a},0);
 if(s){let parts=s.split('\n');if(parts.at(-1)==='')parts.pop();for(let text of parts){if(!text){rows.push({text:'',widthMM:0});continue}while(text.length){let count=0,sum=0;while(count<text.length){let w=width(text[count]);if(sum+w>max)break;sum+=w;count++}let n=cut(text,count),t=text.slice(0,n);rows.push({text:t,widthMM:width(t)/400*f.pt*25.4/72});text=text.slice(n)}}}
 return {id:f.id,rows}
})}
