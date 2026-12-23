import {strict as a} from 'node:assert';
import {readFileSync,writeFileSync} from 'node:fs';
import {openGyo,serializeGyo} from '../public/gyo.mjs';
import {examShadow,examOptions,updateExamPolicy,insertExamInstruction,examPrefixTextTarget,replaceExamPrefixText} from '../public/exam-layout.mjs';
import {layoutPortableExam,projectPortableExam} from '../public/exam-portable.mjs';
import {assembleExam} from '../public/exam-interleaves.mjs';
const q=name=>openGyo(readFileSync(new URL('exam38/'+name+'-edited.gyo',import.meta.url)));
const measure=e=>e.text.split(/\r?\n/),o=examOptions(q('Q41'));
const d=assembleExam([{doc:q('Q41')},{doc:q('Q42')}],o,true),orig=serializeGyo(d);
if(process.argv[2])writeFileSync(process.argv[2],orig);
const t=insertExamInstruction(d,0,true,'TEACHERNOTE',measure),m=insertExamInstruction(t,1,false,'PUBLICNOTE',measure),raw=serializeGyo(m);
const cooked=layoutPortableExam(m,o,measure);a.deepEqual(examShadow(cooked).questions.map(x=>x.sourcePage),[1,4]);
const re=openGyo(serializeGyo(cooked));a.deepEqual(serializeGyo(re),serializeGyo(cooked));
const pos=re.items.findIndex(x=>x.text==='PUBLICNOTE');a.ok(examPrefixTextTarget(re,pos));
const changed=replaceExamPrefixText(re,pos,'PUBLICNOTE-EDIT',measure).doc;
for(const [mode,count,publicFlag,privateFlag] of [['student',3,true,false],['teacher',5,true,true],['key',1,false,false],['document',4,true,true]]){
 const p=projectPortableExam(changed,mode,measure),content=p.items.map(x=>x.text).join('\n');
 a.equal(p.pages,mode==='document'?(p.pages>4?5:4):count);a.equal(content.includes('PUBLICNOTE-EDIT'),publicFlag);a.equal(content.includes('TEACHERNOTE'),privateFlag);
 if(mode==='teacher')a.ok(content.includes('(4쪽)'));if(mode==='key')a.ok(content.includes('(3쪽)'));
 if(mode==='student'){a.equal(p.items.filter(e=>e.text==='정답'||e.text==='해설').length,0);a.equal(p.items.find(x=>x.text==='PUBLICNOTE-EDIT').page,1)}
}
const hidden=updateExamPolicy(changed,{placement:2});a.ok(!projectPortableExam(hidden,'document',measure).items.some(x=>x.text==='TEACHERNOTE'));
const bad=openGyo(raw);bad.tail+='\nGYO_TEACHER_PAGE 0 1\n';a.throws(()=>examShadow(openGyo(serializeGyo(bad))));a.deepEqual(serializeGyo(d),orig);
console.log('mixed exam: two question sections, ordinary/teacher leaf edit, four role projections, key references, fail-closed and reopen passed');
