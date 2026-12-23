import {openDialogue,newDraft,prepareDialogue,mergeDialogue} from './dialogue-model.mjs';
function node(tag,cls,text){let n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function field(label,id,value,area=false){let l=node('label','field',label),i=node(area?'textarea':'input');i.id=id;i.value=value??'';l.append(i);return [l,i]}
function button(id,label,fn){let b=node('button','',label);b.type='button';b.id=id;b.onclick=fn;return b}
export function mountDialogue(host,{doc,index,nativeFit,preview,onCommit}){
 let m=openDialogue(doc,index),d=newDraft(m),selected=0,root=node('div','dialogue-grid'),left=node('section','dialogue-controls'),right=node('section','dialogue-result'),list=node('div','dialogue-rows'),error=node('p','dialogue-error'),out=node('div','dialogue-preview'); error.setAttribute('role','status');
 let [tl,title]=field('제목','dialogue-title',d.title); title.oninput=()=>d.title=title.value;
 let bar=node('div','dialogue-buttons'),form=node('div','dialogue-fields'),[nl,name]=field('화자','dialogue-name',''),[sl,speech]=field('발화','dialogue-speech','',true);
 name.oninput=()=>{d.turns[selected].name=name.value;rows()};speech.oninput=()=>{d.turns[selected].speech=speech.value;rows()};
 function rows(){list.replaceChildren();d.turns.forEach((t,i)=>{let b=button('dialogue-row-'+i,(i+1)+'. '+(t.name||'화자')+' · '+(t.speech||'발화').replace(/\n/g,' ').slice(0,45),()=>{selected=i;refresh()});b.className=i===selected?'selected':'';b.setAttribute('aria-pressed',String(i===selected));list.append(b)});del.disabled=d.turns.length===1;up.disabled=selected===0;down.disabled=selected===d.turns.length-1;}
 function refresh(){name.value=d.turns[selected].name;speech.value=d.turns[selected].speech;rows()}
 let add=button('dialogue-add','+ 발화',()=>{d.turns.splice(selected+1,0,{id:null,name:'화자',speech:'발화 내용'});selected++;refresh();name.focus();name.select()}),del=button('dialogue-delete','삭제',()=>{if(d.turns.length===1)return;d.turns.splice(selected,1);selected=Math.min(selected,d.turns.length-1);refresh()}),up=button('dialogue-up','위로',()=>{if(selected){[d.turns[selected-1],d.turns[selected]]=[d.turns[selected],d.turns[selected-1]];selected--;refresh()}}),down=button('dialogue-down','아래로',()=>{if(selected+1<d.turns.length){[d.turns[selected+1],d.turns[selected]]=[d.turns[selected],d.turns[selected+1]];selected++;refresh()}});
 bar.append(add,del,up,down);form.append(nl,sl);
 let chk=node('input');chk.type='checkbox';chk.id='dialogue-visible';chk.checked=d.commentary.visible;let check=node('label','dialogue-toggle');check.append(chk,document.createTextNode('해설 표시'));let [ml,marker]=field('해설 제목','dialogue-marker',d.commentary.label),[cl,comment]=field('해설 내용','dialogue-comment',d.commentary.text,true);
 function visibility(){d.commentary.visible=chk.checked;marker.disabled=comment.disabled=!chk.checked}chk.onchange=visibility;marker.oninput=()=>d.commentary.label=marker.value;comment.oninput=()=>d.commentary.text=comment.value;visibility();
 let pb=button('dialogue-preview','미리보기 갱신',async()=>{pb.disabled=true;error.textContent='';try{let f=await prepareDialogue(m,d,{nativeFit});out.replaceChildren(preview(f,{width:505,height:360}))}catch(e){error.textContent=e.message}finally{pb.disabled=false}});
 left.append(tl,node('h3','','대화 순서'),bar,list,form);right.append(node('h3','','미리보기'),pb,error,out,check,ml,cl);root.append(left,right);host.append(root);refresh();pb.click();
 return async()=>{let fitted=await prepareDialogue(m,d,{nativeFit}),r=mergeDialogue(m,fitted,d);onCommit(r)}
}