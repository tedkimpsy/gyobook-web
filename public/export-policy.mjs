import {itemBlock,assertKnownMetadata} from './gyo.mjs';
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
const rawQuestionMessage='이 파일은 문항 서식입니다. 서식 갤러리에서 ‘시험지로 시작’을 선택하거나 시험지에 문항으로 추가한 다음 학생용·정답 및 해설·교사용 PDF를 선택하세요. 정답 보호를 위해 원본 문항의 PDF 출력은 중지됩니다.';
const legacyTeacherMessage='이 자료는 교사용 해설 페이지 또는 이전 답안 서식입니다. 학생용·정답 및 해설·교사용으로 안전하게 나눌 시험지 정보가 확인되지 않아 PDF 출력은 중지됩니다. GYO 원본을 저장한 다음 Windows R54.5에서 원본과 교사용 페이지를 확인하거나 새 시험지에 문항·답안을 각각 구성하세요. 이전 자료를 자동 변환하지 않습니다.';
const incompleteExamMessage='시험지의 문항·답안 구분 정보가 완전하지 않습니다. GYO 원본을 보존하고 시험지 메뉴에서 문항·정답 및 해설을 확인하세요. 안전한 분리 출력을 검증하기 전에는 PDF를 내보낼 수 없습니다.';
function blockedExamMessage(c){if(c.legacyPages.length||c.keys.includes('GYO_TEACHER_PAGE'))return legacyTeacherMessage;if(c.roles)return rawQuestionMessage;return incompleteExamMessage;}
export function assertOrdinaryReview(d){
 assertKnownMetadata(d);
 const c=classifyExport(d);if(c.restricted&&!c.exam)throw Error(blockedExamMessage(c));if(c.restricted)throw Error('문항·정답·교사용 쪽이 확인됩니다. 일반 검토 PDF 대신 시험지 메뉴에서 학생용·정답 및 해설·교사용 PDF를 선택하세요.');
}
export function assertExamReview(d){
 assertKnownMetadata(d);
 const c=classifyExport(d);if(!c.exam)throw Error(c.restricted?blockedExamMessage(c):'이 문서는 시험지로 구성되어 있지 않습니다. 일반 문서는 일반 검토용 PDF를 선택하세요. 시험지는 서식 갤러리에서 ‘시험지로 시작’으로 새로 구성하세요.');
}
