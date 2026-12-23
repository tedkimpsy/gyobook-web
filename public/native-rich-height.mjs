import {nativeBoundary,plainGraphemeSafe,graphemeSegments} from './korean-wrap.mjs';
const seg=new Intl.Segmenter('ko',{granularity:'grapheme'});
const pict=/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;
const lower=(a,x)=>{let l=0,h=a.length;while(l<h){let m=(l+h)>>1;if(a[m]<x)l=m+1;else h=m}return l};
const glyphWidthCache=new Map();if(typeof document!=='undefined'&&document.fonts)for(const k of ['loading','loadingdone','loadingerror'])document.fonts.addEventListener(k,()=>glyphWidthCache.clear());
export function makeNativeRichMeter(text,runs,base,family,keepWords=false,options={}){
 const canvas=document.createElement('canvas').getContext('2d');if(!canvas)throw Error('글자 폭을 측정할 수 없습니다.');canvas.fontKerning='none';
 const span=[],ends=plainGraphemeSafe(text)?Array.from({length:text.length+1},(_,i)=>i):[0,...Array.from(seg.segment(text),x=>x.index+x.segment.length)];let last=0;
 const append=(from,to,r={})=>{if(to<=from)return;let size=r.size?Math.max(1,Math.round(400*r.size/(100*base.pt))):400,weight=(!!base.bold!==!!(r.flags&1))?700:(options.weight&&Number(options.weight)!==700?Number(options.weight):400),font=(r.flags&2?'italic ':'')+weight+' '+size+'px '+JSON.stringify(r.face||family)+',Pretendard,"Malgun Gothic",sans-serif';span.push({from,to,size,font,extra:Math.round(size*(String(options.tracking).endsWith('em')?parseFloat(options.tracking):0))})};
 for(let r of runs){append(last,r.from);append(r.from,r.to,r);last=r.to}append(last,text.length);
 const widths=new Map(),plans=new Map();
 function integerWidth(t,r){let n=0;for(const g of graphemeSegments(t)){let ch=g.segment,k=options.integerAdvances+'|'+r.font+'|'+ch,v=glyphWidthCache.get(k);if(v===undefined){v=pict.test(ch)?Math.round(r.size*1.14):(options.integerAdvances==='upper'?Math.ceil(canvas.measureText(ch).width-1e-6):Math.round(canvas.measureText(ch).width));if(glyphWidthCache.size>=20000)glyphWidthCache.clear();glyphWidthCache.set(k,v)}n+=v+r.extra*ch.length}return n}
 let prefix=null;if(options.integerAdvances&&runs.length===0&&span.length===1){prefix=new Float64Array(text.length+1);let total=0;canvas.font=span[0].font;for(let g of graphemeSegments(text)){total+=integerWidth(g.segment,span[0]);prefix[g.index+g.segment.length]=total}}
 function width(a,b){if(prefix)return prefix[b]-prefix[a];let k=a+':'+b;if(widths.has(k))return widths.get(k);let total=0;for(let r of span){if(r.to<=a)continue;if(r.from>=b)break;let t=text.slice(Math.max(a,r.from),Math.min(b,r.to));canvas.font=r.font;if(options.integerAdvances){total+=integerWidth(t,r);continue}if(pict.test(t)){let part='';for(let g of seg.segment(t)){if(pict.test(g.segment)){if(part){total+=Math.round(canvas.measureText(part).width);part=''}total+=Math.round(r.size*1.14)}else part+=g.segment}if(part)total+=Math.round(canvas.measureText(part).width)}else {let advance=options.groupAdvance?.(t,r.font,r.size);total+=Math.round(Number.isFinite(advance)?advance:canvas.measureText(t).width)}}if(widths.size<20000)widths.set(k,total);return total}
 function rows(a,w){let k=a+':'+w;if(plans.has(k))return plans.get(k);let limit=Math.max(1,Math.floor(400*w*72/25.4/base.pt)),cuts=[],p=a;
  while(p<text.length){let end=text.indexOf('\n',p);if(end<0)end=text.length;if(p===end){cuts.push(end+1);p=end+1;continue}
   let lo=lower(ends,p),max=lower(ends,end),hi=Math.min(max,lo+256);
   while(hi<max&&width(p,ends[hi])<=limit)hi=Math.min(max,hi+256);
   while(lo<hi){let m=(lo+hi+1)>>1;if(width(p,ends[m])<=limit)lo=m;else hi=m-1}
   let cut=ends[lo];if(cut<=p)cut=ends[lower(ends,p)+1]??end;
   if(cut<end){let suffix=text.slice(p,Math.min(end,cut+512)),fit=cut-p,step=nativeBoundary(suffix,fit);cut=p+step;
    if(keepWords&&cut<end&&!/[ \t\u3000]/.test(text[cut])&&!/[ \t\u3000]/.test(text[cut-1])){let begin=cut;while(begin>p&&!/[ \t\u3000]/.test(text[begin-1]))begin--;let finish=cut;while(finish<end&&!/[ \t\u3000]/.test(text[finish])&&finish-begin<512)finish++;if(begin>p&&finish<end&&/[\uac00-\ud7a3]/.test(text.slice(begin,finish))&&width(begin,finish)<=limit)cut=begin}
    if(keepWords&&cut+1<end&&text[cut]===' '&&!/[ \t]/.test(text[cut+1])&&text[cut-1]!==' '&&/[\uac00-\ud7a3]/.test(text.slice(p,cut)))cut++;
   }
   if(cut<=p)throw Error('글자 폭에 맞는 줄을 나눌 수 없습니다.');if(cut===end&&end<text.length)cut=end+1;cuts.push(cut);p=cut
  }
  plans.set(k,cuts);return cuts
 }
 function peak(a,b){let v=base.pt;for(let r of runs)if(r.to>a&&r.from<b&&r.size)v=Math.max(v,r.size/100);return v}
 return {height(a,b,w){if(b===a)return 1.1*base.pt*25.4/72;let cuts=rows(a,w),n=lower(cuts,b)+1;if(n>cuts.length)n=cuts.length;return (1.1+Math.max(0,n-1)*base.step)*peak(a,b)*25.4/72},bandEnd(a,w){if(!runs.some(r=>r.size>base.pt*100))return text.length;let cs=rows(a,w),start=a,v=cs.length?peak(a,cs[0]):base.pt;for(let end of cs){if(peak(start,end)!==v)return start;start=end}return text.length},rows};
}
