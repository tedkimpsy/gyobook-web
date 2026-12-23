import {nativeBoundary} from './korean-wrap.mjs';
import {openGyo,serializeGyo,itemBlock,tailInfo} from './gyo.mjs';
import {browserDiagramNeed} from './diagram-portable.mjs';
const IDS=new Set([689,691,692,693,694,695,696]),assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const mm=25.4/72;
function nativeNoteNeed(e){const c=document.createElement('canvas').getContext('2d');c.font=(e.bold?'700':'400')+' 400px Pretendard';const limit=Math.max(1,Math.floor(e.w/(e.pt*mm/400))),seg=new Intl.Segmenter('ko',{granularity:'grapheme'});let n=0;for(let s of e.text.replace(/\\r\\n?/g,'\\n').split('\\n')){do{let cut=s.length;if(c.measureText(s).width>limit){let bs=[0,...Array.from(seg.segment(s),x=>x.index+x.segment.length)],lo=0,hi=bs.length-1;while(lo<hi){let mid=Math.ceil((lo+hi)/2);if(c.measureText(s.slice(0,bs[mid])).width<=limit)lo=mid;else hi=mid-1}cut=nativeBoundary(s,bs[lo]);if(cut<=0)break}n++;s=s.slice(cut)}while(s.length)}return (1.1+Math.max(0,n-1)*e.step)*e.pt*mm}
function plan(d,w,measure){let v=d.items,i=0;const part=kind=>{let k=i++;assert(v[k]?.kind===kind,'상담 도해 원본 요소 불일치');return k};
 const rect=(k,x,y,width,h)=>{assert(v[k]&&Number.isFinite(x+y+width+h)&&width>=0&&h>=0,'상담 도해 배치 범위 오류');Object.assign(v[k],{x,y,w:width,h})};
 const text=(x,y,width,pt=null)=>{let k=part(0),e=v[k];if(pt!==null)e.pt=pt;rect(k,x,y,width,0);let n=measure(e,k,d);if(Math.abs(itemBlock(d,0))===692&&width<45&&e.text.length>30)n=Math.max(n,nativeNoteNeed(e));let h=Math.max(2,n+.5);rect(k,x,y,width,h);return y+h};
 const picture=(x,y,width,height)=>{let k=part(5),e=v[k],ratio=e.w/e.h;assert(ratio>0&&d.images[Number(e.data)-1],'원본 그림이 없습니다.');let fit=Math.min(width,height*ratio),h=fit/ratio;rect(k,x+(width-fit)*.5,y,fit,h);return y+h};
 const bubble=(x,y,width,form)=>{let frame=part(8),dots=[];if(form==='thought')dots=[part(2),part(2)];let pad=width<45?2.5:3.4,b=text(x+pad,y+2.95,width-2*pad);b=text(x+pad,b+.45,width-2*pad);let h=b-y+2.15,speech=form==='speech';rect(frame,x,y,width,speech?h/.915:h);if(form==='thought'){rect(dots[0],x+width*(x<1?.57:.47),y+h+1,1.65,1.65);rect(dots[1],x+width*(x<1?.59:.45),y+h+3.25,1.12,1.12)}return y+(speech?h/.915:h)+(form==='thought'?4.6:0)};
 return {v,w,part,rect,text,picture,bubble,get cursor(){return i},done:()=>assert(i===v.length,'상담 도해 원본 요소 수 불일치')};
}
function holding(p){let {w,text,picture,part,rect}=p,side=w>=95?17:12,y=text(0,0,w)+3;
 const dialogue=()=>{let a=text(0,y,side),b=text(side+2,y,w-side-2);y=Math.max(a,b)+1.6};
 const cut=()=>{let k=p.cursor,e=p.v[k],wide=Math.min(w,124),ratio=e.w/e.h;y+=1;y=picture(0,y,wide,wide/ratio)+3;let im=p.v[k];im.x=(w-wide)*.5};
 const note=()=>{rect(part(3),0,y,w,0);y=text(0,y+2,w)+4};
 y=text(0,y,w);cut();dialogue();dialogue();note();y=text(0,y,w);cut();dialogue();dialogue();dialogue();note();text(0,y,w);
}
function counselling(p,id){const {v,w,text,picture,bubble,rect}=p,variant=id-691,wide=w>=109,medium=w>=77,gutter=wide?4.2:3.2,col=(w-gutter)*.5,dual=variant===1&&v.length===15,seating=variant===3&&v.length===23;let y=text(0,0,w)+3;
 if(variant<=2){if(variant===2){let a=bubble(0,y,medium?col:w,'thought'),b=bubble(medium?col+gutter:0,medium?y:a+1.8,medium?col:w,'thought');y=Math.max(a,b)+2.7}
  let a=bubble(0,y,medium?col:w,'speech'),b=bubble(medium?col+gutter:0,medium?y:a+2,medium?col:w,'speech');y=picture(0,Math.max(a,b)+1.2,w,(wide?73:medium?55:32)*(dual?.912:1));
  if(variant===1){y=dual?text(0,y+1.6,w)+1.8:y+3.5;let n=p.cursor,a=bubble(0,y,medium?col:w,'note'),o=p.cursor,b=bubble(medium?col+gutter:0,medium?y:a+2.2,medium?col:w,'note');if(dual&&medium){v[n].h=v[o].h=Math.max(a,b)-y}}
  return;
 }
 let art=p.cursor;y=picture(0,y,w,wide?65:48)+3;let count=variant===3?5:variant===4?3:4,keyed=v.length>2+3*count;
 if(seating)y=text(0,y-2.8,w)+2;else if(keyed)y+=4;
 for(let i=0;i<count;){let full=!medium||i===0||i+1===count,a=bubble(0,y,full?w:col,keyed?'note':'speech');i++;if(!full){a=Math.max(a,bubble(col+gutter,y,col,keyed?'note':'speech'));i++}y=a+2.3}
 if(keyed){let q=v[art],dots=[[.13,.33,.50,.68,.87],[.14,.50,.84],[.12,.38,.61,.86]],sx=[.104,.303,.512,.713,.913],sy=[.113,.100,.054,.077,.143],extended=[.172,.5,.809];for(let n=0;n<count;n++){if(seating){let xx=q.x+q.w*sx[n],cy=q.y+q.h*sy[n],k=p.cursor,h=text(xx-3,0,6,wide?9.4:7.8);v[k].y=cy-h*.5+.35;continue}let xx=q.x+q.w*(variant===4&&q.w>1.55*q.h?extended[n]:dots[variant-3][n]);text(xx-3,q.y+q.h+.15,6,9.4)}}
}
export function specialResponsiveV(source,width,measure=browserDiagramNeed){let d=openGyo(serializeGyo(source)),id=Math.abs(itemBlock(d,0));
 assert(IDS.has(id)&&d.pages===1&&width>=80&&width<=287&&d.items.every((e,i)=>e.page===0&&e.group===d.items[0].group&&Math.abs(itemBlock(d,i))===id),'정확한 원본 상담 도해가 필요합니다.');
 let landscape=width>210,left=((landscape?297:210)-width)/2,top=20,row='GYO_LAYOUT'+(landscape?'_H':'')+' '+[left,left,top,20,4,8,1].join(' ');
 d.tail=d.tail.replace(/^\s*GYO_LAYOUT(?:_H)?\s+[^\r\n]+$/gm,row);if(!/^\s*GYO_LAYOUT(?:_H)?\s+/m.test(d.tail))d.tail+='\n'+row+'\n';
 d.tail=d.tail.replace(/^\s*GYO_BLOCK\s+(\d+)\s+(-?\d+)\s+(\d+)\s+([^\s]+)\s+([^\s]+)\s*$/gm,(_all,i,k,c,_w,g)=>'\nGYO_BLOCK '+i+' '+k+' '+c+' '+width+' '+g+'\n');d.meta=tailInfo(d.tail);
 d.items=d.items.map(e=>({...e,raw:undefined,original:undefined}));let p=plan(d,width,measure);if(id===689)holding(p);else counselling(p,id);p.done();
 for(let e of d.items){e.x+=left;e.y+=top;assert(e.x>=left-.06&&e.y>=top-.06&&e.x+e.w<=left+width+.06&&e.y+e.h<=(landscape?210:297)-20+.06,'도해가 쪽 또는 단 경계를 넘습니다.')}
 return openGyo(serializeGyo(d))
}

