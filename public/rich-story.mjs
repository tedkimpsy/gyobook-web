import {readRich,writeRich,graphemeBoundary} from './rich-core.mjs';
import {paintRich,hasRich} from './rich-render.mjs';
import {richBaselineOffset} from './text-baseline.mjs';
import {makeNativeRichMeter} from './native-rich-height.mjs';
import {storyId,storyItems} from './flow-body.mjs';
import {readDocumentMeta} from './document-meta.mjs';
import {pageFrames} from './mixed-flow.mjs';
import {openGyo,serializeGyo,makeItem,itemFont,Scanner} from './gyo.mjs';

const allowed=new Set(['GYO_LAYOUT','GYO_LAYOUT_H','GYO_FOLIO','GYO_TEXT','GYO_TEXT2','GYO_SKIN','GYO_ROLE','GYO_FONT','GYO_KWORD','GYO_GAP']);
const inherited=new Set(['GYO_ROLE','GYO_FONT','GYO_KWORD']);
function typedStoryMeta(d,cells){let seen=new Set(),rows=new Map(cells.map(c=>[c.i,[]])),gap=null,skins=[];for(let r of d.meta.rows){if(!inherited.has(r.k)&&r.k!=='GYO_GAP'&&r.k!=='GYO_SKIN')continue;let sc=new Scanner(r.line);sc.token();let id=sc.number(),key=r.k+':'+id;if(!Number.isInteger(id)||seen.has(key))throw Error('Invalid rich story metadata');seen.add(key);
 if(r.k==='GYO_SKIN'){let pt=sc.number(),step=sc.number(),fg=sc.number(),bold=sc.number(),f=sc.q();if(id<1||id>8||pt<6||pt>48||step<1.05||step>3||!Number.isInteger(fg)||fg<0||fg>0xffffff||![0,1].includes(bold)||f.length>96||/[\x00-\x1f"\\\x7f]/.test(f))throw Error('Invalid paragraph style');skins.push(r.line)}
 else{let c=rows.get(id),e=d.items[id];if(!c||!e)throw Error('Invalid story item');if(r.k==='GYO_ROLE'){let n=sc.number();if(e.idx!==-3||!Number.isInteger(n)||n<1||n>5)throw Error('Invalid paragraph role')}
 if(r.k==='GYO_FONT'){let f=sc.q();if(!f||f.length>96||/[\x00-\x1f"\\\x7f]/.test(f))throw Error('Invalid inherited font')}
 if(r.k==='GYO_GAP'){let g=sc.number();if(gap!==null||id!==cells.at(-1).i||e.idx!==-3||g<0||g>30)throw Error('Invalid paragraph gap');gap=g}else c.push({k:r.k,suffix:r.line.trim().replace(/^\S+\s+\d+/, '')})}
 sc.skip();if(sc.p!==r.line.length)throw Error('Trailing rich story metadata')}
 let sig=[...rows.values()].map(r=>JSON.stringify(r.sort((a,b)=>a.k.localeCompare(b.k))));if(sig.some(s=>s!==sig[0]))throw Error('Mixed paragraph style in logical story');return {rows:rows.get(cells[0].i),gap};}

const baseKeys=['pt','step','bold','align','fg','bg','stroke','idx','type','group','kind'];
const normalize=d=>openGyo(serializeGyo(d));
export function richStoryInfo(d,i){
 const first=d.items[i],id=storyId(first);
 if(!id||d.images.length||[...d.meta.keyMap.keys()].some(k=>!allowed.has(k)))return null;
 const cells=storyItems(d,id);
 if(cells.length!==d.items.length||!cells.length||cells.some(({e})=>e.kind!==0||e.type||e.group||baseKeys.some(k=>e[k]!==first[k])))return null;
 if(cells.some(({e},j)=>j&&e.page<cells[j-1].e.page))return null;
 let meta;try{meta=typedStoryMeta(d,cells)}catch{return null}
 let offset=0, runs=[],text='',at=0;
 for(const {e,i:j} of cells){if(j===i)at=offset;let m=readRich(d,j);for(let r of m.runs)runs.push({...r,from:r.from+offset,to:r.to+offset});offset+=m.text.length;text+=m.text}
 if(text.length>100000||runs.length>10000)return null;
 return {id,cells,at,text,runs,meta,multi:cells.length>1,rich:cells.some(({i:j})=>hasRich(d,j))};
}
export function wholeRichStory(d,i){
 let info=richStoryInfo(d,i);if(!info)throw Error('연속 문단의 서식과 주석을 안전하게 분리할 수 없습니다.');
 let base=info.cells[0].e,virtual=normalize(writeRich({...d,items:[{...base,text:info.text,raw:undefined,original:undefined}],tail:'\n'},0,info.text,info.runs));
 return {info,virtual};
}
function partRuns(runs,a,b){return runs.filter(r=>r.to>a&&r.from<b).map(r=>({...r,from:Math.max(a,r.from)-a,to:Math.min(b,r.to)-a}))}
export function layoutRichStory(d,i,virtual,caret=0){
 const info=richStoryInfo(d,i);if(!info)throw Error('보호된 문단은 재배치할 수 없습니다.');
 virtual=normalize(virtual);if(virtual.items.length!==1||[...virtual.meta.keyMap.keys()].some(k=>!['GYO_TEXT','GYO_TEXT2'].includes(k))||storyId(virtual.items[0])!==info.id||virtual.items[0].idx!==info.cells[0].e.idx||/[\uE001-\uF8FF]/.test(virtual.items[0].text))throw Error('연속 문단에서는 목록 또는 관리되는 주석을 함께 바꿀 수 없습니다.');let m=readRich(virtual,0),text=m.text,runs=m.runs,base={...info.cells[0].e,...Object.fromEntries(baseKeys.map(k=>[k,m.item[k]]))};
 caret=Math.max(0,Math.min(caret,text.length));while(caret>0&&!graphemeBoundary(text,caret))caret--;
 const ends=[0,...Array.from(new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(text),z=>z.index+z.segment.length)];
 const meta=readDocumentMeta(d),first=base.page,fs=pageFrames(meta,first),dist=f=>Math.hypot(f.x-base.x,f.y-base.y),start=fs.reduce((j,f,k)=>dist(f)<dist(fs[j])?k:j,0);
 const el=document.createElement('div');Object.assign(el.style,{position:'fixed',visibility:'hidden',left:'-10000px',fontFamily:JSON.stringify(itemFont(d,i))+',Pretendard,"Malgun Gothic",sans-serif',fontSize:base.pt*96/72+'px',fontWeight:base.bold?'600':'400',whiteSpace:'pre-wrap',wordBreak:'keep-all',overflowWrap:'anywhere',lineBreak:'strict',lineHeight:String(base.step),padding:'0',border:'0',boxSizing:'border-box'});document.body.append(el);
 const plan=[],styles=[];let offset=0,k=0,target=null,done=false;
 const native=makeNativeRichMeter(text,runs,base,itemFont(d,i),!!d.meta.objectMap.get(i)?.get('GYO_KWORD'));
 function measure(a,b,w){
  el.style.width=w*96/25.4+'px';let part=text.slice(a,b),q=writeRich({...virtual,items:[{...base,text:part}],tail:'\n'},0,part,partRuns(runs,a,b));paintRich(el,q,0,1);if(!part||part.endsWith('\n'))el.append(document.createTextNode('\u200b'));
  return Math.max(base.pt*25.4/72*base.step+1,Math.ceil((el.scrollHeight+Math.max(0,richBaselineOffset(el))+2)*25.4/96*10)/10+.3,Math.ceil(native.height(a,b,w)*10)/10+.25);
 }
 try{
  for(let pg=first;pg<2000&&!done;pg++)for(let [frame,f]of pageFrames(meta,pg).entries()){
   if(pg===first&&frame<start)continue;
   let y=pg===first&&frame===start?Math.max(base.y,f.y):f.y;
   while(!done){
   let available=f.b-y;if(available<base.pt*25.4/72*base.step+1)break;
   let band=native.bandEnd(offset,f.w),lo=k,hi=ends.indexOf(band);if(hi<k)throw Error('글자 크기 구간의 경계를 확인할 수 없습니다.');
   while(lo<hi){let mid=Math.ceil((lo+hi)/2);if(measure(offset,ends[mid],f.w)<=available+.001)lo=mid;else hi=mid-1}
   if(lo===k&&offset<text.length)break;
   let cut=ends[lo];
   if(cut<band&&cut<text.length&&cut>offset&&!/\s/u.test(text[cut])&&!/\s/u.test(text[cut-1])){let prev=Math.max(text.lastIndexOf(' ',cut-1),text.lastIndexOf('\n',cut-1),text.lastIndexOf('\t',cut-1))+1;if(prev>offset&&cut-prev<40&&ends.includes(prev)&&measure(offset,prev,f.w)>=measure(offset,cut,f.w)-.3)cut=prev}
   let h=measure(offset,cut,f.w);if(h>available+.001)break;
   const index=plan.length;plan.push(makeItem({...base,page:pg,x:f.x,y,w:f.w,h,text:text.slice(offset,cut),data:info.id,raw:undefined,original:undefined}));styles.push(partRuns(runs,offset,cut));
   if(target===null&&(caret<cut||caret===cut&&cut===text.length))target={index,page:pg,position:Math.max(0,caret-offset)};
   offset=cut;k=ends.indexOf(cut);if(offset===text.length){done=true;break}
   if(cut<band)break;y+=h; // adjacent line bands, no paragraph gap
   }
  }
 }finally{el.remove()}
 if(!done||!plan.length)throw Error('서식을 포함한 문단의 조판 공간이 부족합니다.');
 let tail=d.meta.rows.filter(x=>x.k!=='GYO_TEXT'&&x.k!=='GYO_TEXT2'&&!inherited.has(x.k)&&x.k!=='GYO_GAP').map(x=>x.line.trim()).join('\n')+'\n';for(let j=0;j<plan.length;j++)for(let row of info.meta.rows)tail+=row.k+' '+j+row.suffix+'\n';if(info.meta.gap!==null)tail+='GYO_GAP '+(plan.length-1)+' '+info.meta.gap+'\n';let out={...d,items:plan,pages:Math.max(d.pages,...plan.map(e=>e.page+1)),tail};
 for(let j=0;j<plan.length;j++)out=writeRich(out,j,plan[j].text,styles[j]);
 return {doc:normalize(out),target:target??{index:plan.length-1,page:plan.at(-1).page,position:plan.at(-1).text.length}};
}
