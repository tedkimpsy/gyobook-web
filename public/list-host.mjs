import {makeItem,layout,dimensions,serializeGyo,openGyo,tailInfo} from './gyo.mjs';
import {setList,listToken} from './rich-core.mjs';
import {listEnterPlan} from './list-check.mjs';
const prefix=t=>/^(?:\u2022|\d{1,6}\.)  /.exec(t)?.[0]??'';
export const prefixLength=e=>prefix(e?.text??'').length;
export const plainList=e=>e?.kind===0&&e.idx===-3&&e.type===0&&e.group===0&&!!prefix(e.text);
const mutable=(d,i)=>plainList(d.items[i])&&!d.meta.objectMap.has(i)&&d.items.slice(i).every((e,j)=>plainList(e)&&!d.meta.objectMap.has(i+j))&&d.items[i].page>=0;
const clone=d=>openGyo(serializeGyo(d));
function bounds(doc,e){let l=layout(doc,e.page);return Math.max(0,Math.round((e.x-l.left)/6))}
export function relayoutList(d,i,measure){
 for(let j=i;j<d.items.length;j++){
  let e=d.items[j],previous=d.items[j-1],level=bounds(d,e),pg=j===i?e.page:previous.page,y=j===i?e.y:previous.y+previous.h+1;
  let l=layout(d,pg),dim=dimensions(d,pg);if(l.columns!==1)throw Error('다단 목록은 별도 편집이 필요합니다.');
  let x=l.left+level*6,w=dim.w-l.right-x,h=measure(e.text,w,e.pt,e.step,e.bold);
  if(h>dim.h-l.top-l.bottom)throw Error('한 목록 항목이 쪽 높이를 초과합니다.');
  if(y+h>dim.h-l.bottom){pg++;if(pg>=2000)throw Error('쪽 수 한도');let n=layout(d,pg),sz=dimensions(d,pg);x=n.left+level*6;w=sz.w-n.right-x;y=n.top;h=measure(e.text,w,e.pt,e.step,e.bold)}
  Object.assign(e,{page:pg,x,y,w,h,raw:undefined,original:undefined});
 }
 d.pages=Math.max(d.pages,...d.items.map(e=>e.page+1));return clone(d)
}
export function convertList(doc,i,kind,measure,{number=1}={}){
 let d=clone(doc),e=d.items[i];if(!e||e.kind!==0||e.group||d.meta.objectMap.has(i)||i!==d.items.length-1||e.text.includes('\n')||layout(d,e.page).columns!==1)throw Error('문서 마지막 일반 본문만 목록으로 변환할 수 있습니다.');
 if(e.data?.startsWith('webflow:')&&d.items.filter(x=>x.data===e.data).length!==1)throw Error('여러 쪽 본문은 현재 목록 변환할 수 없습니다.');
 e.idx=-3;e.data='';e.text=e.text.replace(/^(?:- |\* |\d{1,6}\. )$/,'');d=clone(setList(d,i,kind,{number}));return{doc:relayoutList(d,i,measure),index:i,caret:prefixLength(d.items[i])}
}
export function listKey(doc,i,value,a,b,key,shift,measure){
 if(!mutable(doc,i))return null;let d=clone(doc);d.items[i].text=value;let e=d.items[i],head=prefix(value),len=head.length;if(!len)return null;
 if(key==='Tab'){let level=bounds(d,e),next=Math.max(0,Math.min(5,level+(shift?-1:1))),l=layout(d,e.page);e.x=l.left+next*6;return {doc:relayoutList(d,i,measure),index:i,caret:Math.max(a,len),end:Math.max(b,len)}}
 if(key==='Enter'){let result=listEnterPlan(d,i,Math.max(len,a),Math.max(len,b),{shift});if(result.kind==='soft-break'||result.kind==='end-list'){let q=clone(result.doc);if(result.kind==='end-list'&&i===q.items.length-1)q.items[i].data='webflow:v1:'+crypto.randomUUID();return {doc:relayoutList(q,i,measure),index:i,caret:result.caret}}
  let right={...e,text:result.nextPrefix+value.slice(Math.max(b,len)),raw:undefined,original:undefined};e.text=value.slice(0,Math.max(a,len));d.items.splice(i+1,0,right);
  if(result.renumberFrom){let n=result.renumberFrom+1;for(let k=i+2;k<d.items.length&&listToken(d.items[k])===result.token;k++){let p=prefix(d.items[k].text);if(Number(p.match(/^\d+/)?.[0])!==n-1)break;d.items[k].text=n+'.  '+d.items[k].text.slice(p.length);n++}}
  return {doc:relayoutList(d,i,measure),index:i+1,caret:result.nextPrefix.length};
 }
 if(key==='Backspace'&&a===b&&a<=len){let level=bounds(d,e);if(level>0){e.x=layout(d,e.page).left+(level-1)*6;return {doc:relayoutList(d,i,measure),index:i,caret:len}}
  let prev=d.items[i-1];if(prev&&plainList(prev)&&!d.meta.objectMap.has(i-1)&&listToken(prev)===listToken(e)){let caret=prev.text.length;prev.text+=value.slice(len);let tok=listToken(e),n=Number(head.match(/^\d+/)?.[0]);d.items.splice(i,1);if(tok&&n){let expected=n+1;for(let k=i;k<d.items.length&&listToken(d.items[k])===tok;k++){let p=prefix(d.items[k].text);if(+p.match(/^\d+/)?.[0]!==expected)break;d.items[k].text=(expected-1)+'.  '+d.items[k].text.slice(p.length);expected++}}return {doc:relayoutList(d,i-1,measure),index:i-1,caret}}
  let q=clone(setList(d,i,'none'));return {doc:relayoutList(q,i,measure),index:i,caret:0};
 }
 return null
}
export function makeCheckbox(doc,pos,group){let i=doc.items.length,side=5.5;let d={...doc,items:[...doc.items,makeItem({...pos,kind:1,w:side,h:side,fg:0x096a60,bg:0xffffff,group,idx:0}),makeItem({...pos,x:pos.x+side+3,w:pos.w-side-3,h:Math.max(7,side),text:'확인할 내용',group,idx:0})]};d.tail+='\nGYO_BLOCK '+i+' 108 0 100 -1\nGYO_BLOCK '+(i+1)+' 108 0 100 -1\n';d.meta=tailInfo(d.tail);return{doc:clone(d),index:i}
}
