import {readReferences} from './reference-core.mjs';
const fail=()=>{throw Error('상호참조 표기는 그대로 유지하세요. 삭제·삽입은 상호참조 메뉴에서 처리하세요.')};
export function storyLinks(doc,old){
 if(!doc.meta.keyMap.has('GYO_BOOKREF'))return new Map();
 const refs=readReferences(doc).refs,links=new Map();
 for(let {e,i} of old){let r=refs.get(i);if(!r)continue;if(r.id)fail();
  for(let [t,id] of r.links){if(!e.text.includes(t)||links.has(t)&&links.get(t)!==id)fail();links.set(t,id)}}
 for(let {e,i} of old){let r=refs.get(i);for(let [t,id] of links)if(e.text.includes(t)&&r?.links.get(t)!==id)fail()}
 return links
}
export function linkRanges(text,links){
 const a=[];for(let [token,id] of links)for(let at=0;(at=text.indexOf(token,at))!==-1;at+=token.length)a.push({at,end:at+token.length,token,id});a.sort((a,b)=>a.at-b.at);
 if(a.some((q,i)=>i&&q.at<a[i-1].end))fail();return a
}
export function validateStoryLinks(doc,old,newText){
 const links=storyLinks(doc,old);
 const before=old.flatMap(({e})=>linkRanges(e.text,links)).map(q=>q.token);
 const after=linkRanges(newText,links).map(q=>q.token);
 if(JSON.stringify(before)!==JSON.stringify(after))fail();
 return links
}
export function safeLinkCut(text,cut,links){for(let q of linkRanges(text,links))if(q.at<cut&&cut<q.end)return q.at;return cut}
export function remapStoryLinkRows(newItems,indexes,links){let out='';for(let [j,e] of newItems.entries()){const rows=[...new Set(linkRanges(e.text,links).map(q=>q.token))];if(rows.length)out+='\nGYO_BOOKREF '+indexes[j]+' 0 '+rows.length+rows.map(t=>' '+links.get(t)+' '+JSON.stringify(t)).join(' ')+'\n'}return out}
