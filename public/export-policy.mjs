import {itemBlock} from './gyo.mjs';
import {legacyGeometry} from './legacy-s08.mjs';
const specialKeys=new Set(['GYO_EXAM','GYO_EXAM_START','GYO_ANSWERS','GYO_QANSWER','GYO_QORD','GYO_TEACHER_PAGE']);
const questionKind=k=>k>=41&&k<=46||k>=130&&k<=139;
export function classifyExport(d){
 const found=[...d.meta.keyMap.keys()].filter(k=>specialKeys.has(k));
 const marked=d.items.some((e,i)=>questionKind(Math.abs(itemBlock(d,i)))||e.idx>=610&&e.idx<=615&&e.data==='textbook:block:1'||e.data==='textbook:block:1'&&e.idx>=620&&e.idx<=647);
 let pages=new Map();for(let e of d.items){if(!pages.has(e.page))pages.set(e.page,[]);pages.get(e.page).push(e)}
 const legacy=[];for(let [page,items] of pages){let hint=items.some(e=>e.text==='06   /   해설'||(e.y<45&&e.text==='최초 접수와 추가 접수를 구분하는 법')||e.text.includes('인화지 9장을 확인함'));let fixed=items.filter(e=>e.kind&&legacyGeometry.some(a=>e.kind===a[0]&&Math.abs(e.x-a[1])<.02&&Math.abs(e.y-a[2])<.02&&Math.abs(e.w-a[3])<.02)).length;if(hint||fixed>=8)legacy.push(page)}
 return {exam:d.meta.keyMap.has('GYO_EXAM'),restricted:found.length>0||marked||legacy.length>0,keys:found,roles:marked,legacyPages:legacy}
}
export function assertOrdinaryReview(d){
 const c=classifyExport(d);if(c.roles&&!c.exam)throw Error('이 파일은 문항 서식입니다. 서식 갤러리에서 ‘시험지로 시작’을 선택하거나 시험지에 문항으로 추가한 다음 학생용·정답 및 해설·교사용 PDF를 선택하세요. 정답 보호를 위해 일반 PDF 출력은 중지됩니다.');if(c.restricted)throw Error('문항·정답·교사용 쪽 또는 이전 서식이 확인됩니다. 이 문서는 일반 검토 PDF 출력이 불가합니다. 지원되는 시험지 형식으로 분리하거나 Windows R54.5에서 확인하세요.');
}
