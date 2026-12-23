import {openGyo,serializeGyo,remapIndexedRecord,tailInfo} from './gyo.mjs';
import {readDocumentMeta,serializeDocumentMeta,baseLayout} from './document-meta.mjs';
export const nativePacks=[{id:917,label:'교재 · 단원 시작과 개념 확인'},{id:918,label:'워크북 · 예시와 비교 실습'},{id:919,label:'보고서 · 결과와 한계'}];
const idx=new Set(['GYO_GENOGRAM','GYO_SPARK_CELL','GYO_FILL_COLUMN','GYO_KWORD','GYO_SIZED','GYO_ROLE','GYO_TYPO','GYO_FONT','GYO_COLUMN_END','GYO_CELL','GYO_BLOCK','GYO_GAP','GYO_TEXT','GYO_TEXT2','GYO_BOOKREF']);
const globals=new Set(['GYO_STYLE','GYO_SKIN','GYO_DESIGN']);
const safety=new Set(['GYO_EXAM','GYO_EXAM_START','GYO_ANSWERS','GYO_QANSWER','GYO_QORD','GYO_TEACHER_PAGE']);
const key=x=>x.trim().split(/\s+/,1)[0];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function check(v,s){if(!v)throw Error(s)}
export function nativePackPosition(doc,page,before){let m=readDocumentMeta(doc);check(Number.isInteger(page)&&page>=0&&page<doc.pages,'현재 쪽을 확인하세요.');check(!m.other.some(x=>safety.has(key(x))),'시험지·정답 문서에는 일반 페이지 묶음을 추가할 수 없습니다.');
for(const x of m.other){let k=key(x);check(!k||idx.has(k)||globals.has(k),'문서의 추가 속성을 보존할 수 없어 페이지 묶음을 넣을 수 없습니다.');if(idx.has(k)){let row=tailInfo(x).rows[0];check(Number.isInteger(row?.id)&&row.id>=0&&row.id<doc.items.length,'문서 속성의 대상이 잘못되었습니다.')}}
let reuse=doc.pages===1&&page===0&&!doc.items.length&&!Object.keys(m.sheets).length&&equal(m.layout,baseLayout())&&!m.other.some(x=>globals.has(key(x)));
let at=reuse?0:page+(before?0:1);
if(at>0&&at<doc.pages){let spans=new Map();for(let e of doc.items){for(let k of [e.group>0?'g:'+e.group:null,/^webflow:v1:/.test(e.data)?'s:'+e.data:null])if(k){let pair=spans.get(k)||[Infinity,-1];pair[0]=Math.min(pair[0],e.page);pair[1]=Math.max(pair[1],e.page);spans.set(k,pair)}if(e.page===at&&/^flow:continued/.test(e.data))throw Error('이어지는 표나 문단 사이에는 쪽을 넣을 수 없습니다. 묶음의 앞 또는 뒤를 선택하세요.');}
check(![...spans.values()].some(([a,b])=>a<at&&b>=at),'이어지는 표나 문단 사이에는 쪽을 넣을 수 없습니다. 묶음의 앞 또는 뒤를 선택하세요.');}
check(doc.pages+3-Number(reuse)<=2000,'문서의 최대 쪽 수를 초과합니다.');return {at,reuse,added:3-Number(reuse),total:doc.pages+3-Number(reuse)}}
export function insertNativePack(doc,src,page,before){let p=nativePackPosition(doc,page,before),d=openGyo(serializeGyo(doc)),m=readDocumentMeta(d),sm=readDocumentMeta(src);check(src.pages===3&&src.items.length&&d.items.length+src.items.length<=100000,'페이지 묶음의 요소 수를 확인하세요.');check(!Object.keys(sm.notes).length&&!Object.keys(sm.masters).length&&!Object.keys(sm.footers).length,'지원하지 않는 페이지 묶음의 속성입니다.');
for(let x of sm.other){let k=key(x);check(!k||['GYO_BLOCK','GYO_FONT','GYO_TYPO','GYO_KWORD','GYO_CELL','GYO_TEXT','GYO_TEXT2','GYO_SPARK_CELL'].includes(k),'페이지 묶음의 원본 속성이 올바르지 않습니다.');}
const off=d.items.length,io=d.images.length,high=Math.max(0,...d.items.map(e=>e.group));check(high+Math.max(0,...src.items.map(e=>e.group))<=2147483647,'그룹 번호 한도를 초과합니다.');
const shift=k=>Number(k)>=p.at?Number(k)+p.added:Number(k);
if(!p.reuse){for(let e of d.items)if(e.page>=p.at){e.page+=p.added;e.raw=undefined;e.original=undefined}m.sheets=Object.fromEntries(Object.entries(m.sheets).map(([k,v])=>[shift(k),v]));for(let z of ['masters','footers']){m[z]=Object.fromEntries(Object.values(m[z]).map(b=>{let x={...b,id:b.local?shift(b.id):b.id};return [x.local+':'+x.id,x]}))}}
for(let j=0;j<3;j++)m.sheets[p.at+j]=structuredClone(sm.sheets[j]??sm.layout);
d.pages=p.total;m.pages=d.pages;
for(let e of src.items){check(Number.isInteger(e.page)&&e.page>=0&&e.page<3&&e.group>0,'페이지 묶음 원본 요소를 확인하세요.');if(e.kind===5)check(Number.isInteger(+e.data)&&src.images[+e.data-1],'그림 참조를 확인하세요.');d.items.push({...e,page:p.at+e.page,group:high+e.group,data:e.kind===5?String(+e.data+io):e.data,raw:undefined,original:undefined})}
d.images.push(...src.images);
for(let s of sm.other){if(!s.trim())continue;let r=tailInfo(s).rows[0];check(Number.isInteger(r?.id)&&r.id>=0&&r.id<src.items.length,'페이지 묶음 원본 속성을 확인하세요.');m.other.push(remapIndexedRecord(s.trim(),r.id+off)+'\n')}
d.tail=serializeDocumentMeta(d,m);d.originalBytes=undefined;d.originalPages=-1;d.originalCount=-1;d.originalImageCount=-1;d.trailer=new Uint8Array();return {doc:openGyo(serializeGyo(d)),page:p.at,added:p.added}
}

