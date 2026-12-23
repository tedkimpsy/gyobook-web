/** Curated exact domain vocabulary. No manuscript or telemetry leaves the host. */
const bases=['내담자','상담자','피상담자','학교상담','학교상담자','전문상담교사','상담심리사','사례개념화','상담심리학','학교심리학','임상심리학','정신역동','정신역동치료','심리치료','정신분석','정신화','대상관계','자기심리학','반영기능','전이','역전이','치료동맹','정신상태검사','심리평가','심리검사','반구조화면담','수퍼비전','슈퍼비전','수퍼바이지','수퍼바이저'];
const common=['','의','도','만','에','에서','에게','한테','께','부터','까지','처럼','마다','보다','에서는','에게는','에도','에서도','에게도','와의','과의','으로부터','로부터'];
export const clinicalWords=new Set(['초진단적','범진단적']);
for(const base of bases){for(const stem of [base,base+'들']){let j=(stem.charCodeAt(stem.length-1)-0xac00)%28;let suffixes=[...common,j?'은':'는',j?'이':'가',j?'을':'를',j?'과':'와',j&&j!==8?'으로':'로'];for(let s of suffixes){if((s==='와의'&&j)||(s==='과의'&&!j)||(s==='로부터'&&j&&j!==8)||(s==='으로부터'&&(!j||j===8)))continue;clinicalWords.add(stem+s)}}}
export function clinicalFindingFilter(findings){return findings.filter(x=>!clinicalWords.has(x.token))}
