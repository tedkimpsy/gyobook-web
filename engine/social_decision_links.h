#pragma once
// An optional fourth K33 column links the action at a leaf to a question.
// Keep it out of the tree used by layers(). Never discard it on print or edit.
inline bool checkDecisionLinks(const Spec& s,Issue& err){
 const auto mode=option(s,L"rejoin");
 if(mode.empty())return true;
 if(mode!=L"yes")return fail(err,L"돌아가기 설정을 읽을 수 없습니다.");
 std::set<std::wstring> questions,ends;
 for(const auto& row:s.rows){
  if(row.size()!=4)return fail(err,L"돌아갈 질문이 있는 표에는 네 번째 열이 필요합니다.");
  questions.insert(row[0]);
 }
 for(size_t r=0;r<s.rows.size();++r){
  const auto& v=s.rows[r];
  if(v[3].empty()){if(!questions.count(v[1]))ends.insert(v[1]);continue;}
  if(questions.count(v[1]))return fail(err,L"하위 분기가 있는 질문은 바로 돌아갈 수 없습니다. 그 아래에 답을 추가한 뒤 연결하세요.",int(r),3);
  if(!questions.count(v[3])||v[3]==v[1])return fail(err,L"돌아갈 질문을 찾을 수 없습니다. 현재 도표의 질문을 지정하세요.",int(r),3);
 }
 // A question is usable only if some route, which need not be direct,
 // can still reach a real result. A loop with no exit would trap the reader.
 for(size_t step=0;step<=s.rows.size();step++){
  size_t n=ends.size();
  for(const auto& row:s.rows){
   if(!row[3].empty()&&ends.count(row[3]))ends.insert(row[1]);
   if(ends.count(row[1]))ends.insert(row[0]);
  }
  if(ends.size()==n)break;
 }
 for(size_t r=0;r<s.rows.size();++r)if(!ends.count(s.rows[r][1]))
  return fail(err,L"이 경로에서는 최종 결과에 도달할 수 없습니다. 돌아가지 않고 끝나는 답을 하나 이상 추가하세요.",int(r),3);
 return true;
}
