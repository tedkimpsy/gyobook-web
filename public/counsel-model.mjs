export const portraits=['adult-f','adult-m','adult-f2','adult-m2','youth-f','youth-m','child-f','child-m','wheelchair-f','wheelchair-m','older-f','older-m'];
export const presets=[
 [
  "성인 개인상담",
  [
   0,
   1
  ],
  [
   "상담자",
   "내담자"
  ]
 ],
 [
  "아동 개인상담",
  [
   0,
   7
  ],
  [
   "상담자",
   "아동"
  ]
 ],
 [
  "청소년 개인상담",
  [
   1,
   4
  ],
  [
   "상담자",
   "청소년"
  ]
 ],
 [
  "어머니와 아동",
  [
   1,
   0,
   6
  ],
  [
   "상담자",
   "어머니",
   "아동"
  ]
 ],
 [
  "아버지와 아동",
  [
   0,
   1,
   7
  ],
  [
   "상담자",
   "아버지",
   "아동"
  ]
 ],
 [
  "부모와 아동",
  [
   0,
   1,
   2,
   6
  ],
  [
   "상담자",
   "아버지",
   "어머니",
   "아동"
  ]
 ],
 [
  "커플상담 · 여성 2명",
  [
   1,
   0,
   2
  ],
  [
   "상담자",
   "파트너 1",
   "파트너 2"
  ]
 ],
 [
  "커플상담 · 남성 2명",
  [
   0,
   1,
   3
  ],
  [
   "상담자",
   "파트너 1",
   "파트너 2"
  ]
 ],
 [
  "커플상담 · 다른 구성",
  [
   0,
   1,
   2
  ],
  [
   "상담자",
   "파트너 1",
   "파트너 2"
  ]
 ],
 [
  "가족상담",
  [
   0,
   1,
   10,
   5
  ],
  [
   "상담자",
   "가족 1",
   "가족 2",
   "청소년"
  ]
 ],
 [
  "집단상담",
  [
   0,
   1,
   2,
   5,
   11
  ],
  [
   "상담자",
   "참여자 1",
   "참여자 2",
   "참여자 3",
   "참여자 4"
  ]
 ],
 [
  "휠체어를 사용하는 내담자",
  [
   1,
   8
  ],
  [
   "상담자",
   "내담자"
  ]
 ]
];
export function presetModel(i){const [title,arts,roles]=presets[i];return {title,arrangement:arts.length>=4?'shared':'rows',explanation:'',people:arts.map((art,j)=>({art,face:0,role:roles[j],speech:'',thought:''}))};}
export function decodeCounsel(parts){
 const t=parts[0];if(!t||![7959,7956].includes(t.idx)||t.kind!==0)throw Error('unknown native 697 group');
 const m={title:t.text,arrangement:t.idx===7956?'shared':'rows',explanation:'',people:[]};
 for(const p of parts.slice(1)){if(p.idx===7958){m.explanation=p.text;continue;}if(p.idx<7960)continue;
 const raw=p.idx%10000,i=Math.floor((raw-7960)/10),k=(raw-7960)%10;if(i<0||i>=6||k<0||k>9)throw Error('invalid native layer');
 const a=m.people[i]??={role:'',speech:'',thought:''};
 if(k===0){const d=Math.floor(p.idx/10000)-1;a.art=d%12;a.face=Math.floor(d/24);a.flipped=(Math.floor(d/12)%2)===1;a.image=p.image;}
 if(k===1)a.role=p.text;if(k===3)a.speech=p.text;if(k===5)a.thought=p.text;
 }return validate(m);
}
export function validate(m){
 if(!m)throw Error('상담 장면 정보가 없습니다.');
 if(typeof m.title!=='string'||m.title.length>96)throw Error('장면 제목은 96자 이내로 입력하세요.');
 if(typeof m.explanation!=='string'||m.explanation.length>320)throw Error('해설은 320자 이내로 입력하세요.');
 if(!['shared','rows'].includes(m.arrangement))throw Error('장면 배치 방식을 선택하세요.');
 if(!Array.isArray(m.people)||m.people.length<2||m.people.length>6)throw Error('상담 인물을 2~6명 선택하세요.');
 for(let i=0;i<m.people.length;i++){let p=m.people[i],n=(i+1)+'번 인물';
  if(!p)throw Error(n+' 정보가 없습니다.');
  if(!Number.isInteger(p.art)||p.art<0||p.art>11)throw Error(n+' 그림을 선택하세요.');
  if(!Number.isInteger(p.face)||p.face<0||p.face>2)throw Error(n+' 방향을 선택하세요.');
  if(!p.role)throw Error(n+' 이름을 입력하세요.');
  if(p.role.length>48)throw Error(n+' 이름은 48자 이내로 입력하세요.');
  if(typeof p.speech!=='string'||p.speech.length>300)throw Error(n+' 발화는 300자 이내로 입력하세요.');
  if(typeof p.thought!=='string'||p.thought.length>300)throw Error(n+' 생각은 300자 이내로 입력하세요.');
 }
 return m;
}

export function patchTSV(m){
 validate(m);const hex=s=>Array.from(new TextEncoder().encode(s),b=>b.toString(16).padStart(2,'0')).join('');
 return ['title_hex\t'+hex(m.title||'상담 장면')+'\t','arrangement\t'+m.arrangement,'count\t'+m.people.length,'explanation_hex\t'+hex(m.explanation)+'\t',...m.people.flatMap((p,i)=>['art','face','role','speech','thought'].map(k=>['art','face'].includes(k)?k+'\t'+i+'\t'+p[k]:k+'_hex\t'+i+'\t'+hex(p[k])))].join('\n')+'\n';
}
export function facing(i,n,cols,face,shared){if(face!==0)return face===2;if(shared)return i*2>=n;const r=Math.floor(i/cols)*cols,k=Math.min(cols,n-r);return k===1?i%2!==0:(i-r)*2>=k;}

