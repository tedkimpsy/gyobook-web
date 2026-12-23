/** Curated exact domain vocabulary. No manuscript or telemetry leaves the host. */
const bases=['내담자','상담자','피상담자','학교상담','학교상담자','전문상담교사','상담심리사','사례개념화','상담심리학','학교심리학','임상심리학','정신역동','정신역동치료','심리치료','정신분석','정신화','대상관계','자기심리학','반영기능','전이','역전이','치료동맹','정신상태검사','심리평가','심리검사','반구조화면담','수퍼비전','슈퍼비전','수퍼바이지','수퍼바이저',"방어기제","명료화","훈습","자기보고","사례회의","상담기록","위기개입","담임교사","특수교사","상담심리전문가","임상심리전문가","정신건강임상심리사","심리측정학","이상심리학","발달심리학","인지행동치료","인간중심상담","게슈탈트치료","정서중심치료","해결중심상담","동기면담","심리교육","역할연습","생태도","자살사고","자해행동","반복측정","내재화","외현화","표준점수","임상척도","타당도척도","신뢰구간","학습목표","수련생","역량평가","심리도식","사례공식화","정신약물학","행동관찰"];
const common=['','의','도','만','에','에서','에게','한테','께','부터','까지','처럼','마다','보다','에서는','에는','에게는','에도','에서도','에게도','와의','과의','으로부터','로부터'];
export const clinicalWords=new Set(['초진단적','범진단적']);
for(const base of bases){for(const stem of [base,base+'들']){let j=(stem.charCodeAt(stem.length-1)-0xac00)%28;let suffixes=[...common,j?'은':'는',j?'이':'가',j?'을':'를',j?'과':'와',j&&j!==8?'으로':'로'];for(let s of suffixes){if((s==='와의'&&j)||(s==='과의'&&!j)||(s==='로부터'&&j&&j!==8)||(s==='으로부터'&&(!j||j===8)))continue;clinicalWords.add(stem+s)}}}
// Exact editing terms, not generic morphology. NIKL Online 가나다 324447:
// "줄 바꿈" is spaced. Keep the finding and supply meaning-preserving choices;
// do not suppress the issue or autocorrect the manuscript.
const editingSpacingCandidates=new Map([
 ['줄바꿈',['줄 바꿈']],
 ['줄바꿈되는지',['줄 바꿈이 되는지','줄이 바뀌는지']],
 ['줄바꿈이되는지',['줄 바꿈이 되는지']],
 ['줄바꿈되다',['줄 바꿈이 되다','줄이 바뀌다']],
 ['줄바꿈됩니다',['줄 바꿈이 됩니다','줄이 바뀝니다']],
 ['줄바꿈했는지',['줄 바꿈을 했는지','줄을 바꿨는지']]
]);
export function clinicalFindingFilter(findings){return findings.filter(x=>!clinicalWords.has(x.token)).map(x=>Array.isArray(x.suggestions)&&editingSpacingCandidates.has(x.token)?{...x,suggestions:[...editingSpacingCandidates.get(x.token)]}:x)}
