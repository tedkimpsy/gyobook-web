const graphemes=new Intl.Segmenter('ko',{granularity:'grapheme'});
const words=new Intl.Segmenter('ko',{granularity:'word'});
const boundaries=(text,segmenter)=>[0,...Array.from(segmenter.segment(text),q=>q.index+q.segment.length)];
export function adjacentBoundary(text,offset,direction,word=false){const a=boundaries(text,word?words:graphemes);return direction<0?(a.filter(x=>x<offset).at(-1)??0):(a.find(x=>x>offset)??text.length)}
function offset(root,node,position){if(!node||!(node===root||root.contains(node)))return null;const r=root.ownerDocument.createRange();r.selectNodeContents(root);try{r.setEnd(node,position);return r.toString().length}catch{return null}}
function point(root,at){let walker=root.ownerDocument.createTreeWalker(root,NodeFilter.SHOW_TEXT),n,last=null;while(n=walker.nextNode()){last=n;if(at<=n.length)return[n,Math.max(0,at)];at-=n.length}return last?[last,last.length]:[root,0]}
export function inlineRange(root){let s=root.ownerDocument.getSelection(),a=offset(root,s?.anchorNode,s?.anchorOffset),b=offset(root,s?.focusNode,s?.focusOffset);return a===null||b===null?null:{start:Math.min(a,b),end:Math.max(a,b),direction:a>b?'backward':'forward'}}
export function setInlineRange(root,a,b=a,direction='forward'){let s=root.ownerDocument.getSelection(),p=point(root,a),q=point(root,b);if(direction==='backward')[p,q]=[q,p];s.setBaseAndExtent(p[0],p[1],q[0],q[1])}
export function inlineSelectionRect(root){let s=root.ownerDocument.getSelection();if(!inlineRange(root)||!s.rangeCount)return root.getBoundingClientRect();return s.getRangeAt(0).getBoundingClientRect()}
function glyphRect(root,a,b=a){let p=point(root,a),q=point(root,b),r=root.ownerDocument.createRange();r.setStart(p[0],p[1]);r.setEnd(q[0],q[1]);return r.getBoundingClientRect()}
function sameRow(a,b){return Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>Math.min(a.height,b.height)*.35}
function verticalEdge(root,pos,direction){let text=root.textContent,bs=boundaries(text,graphemes);if(!text.length)return {x:root.getBoundingClientRect().left,relativeX:0};let caret=glyphRect(root,pos),ref=direction<0?glyphRect(root,0,bs[1]):glyphRect(root,bs.at(-2),bs.at(-1));if(!caret.height){let k=pos===text.length?adjacentBoundary(text,pos,-1):pos;caret=glyphRect(root,k,adjacentBoundary(text,k,1))}return sameRow(caret,ref)?{x:caret.left,relativeX:caret.left-root.getBoundingClientRect().left}:null}
export function closestInlineEdge(root,x,last=false){let text=root.textContent,bs=boundaries(text,graphemes);if(!text.length)return 0;let indices=last?Array.from({length:bs.length-1},(_,i)=>bs.length-2-i):Array.from({length:bs.length-1},(_,i)=>i),row=null,best=last?text.length:0,distance=Infinity;for(let i of indices){let r=glyphRect(root,bs[i],bs[i+1]);if(!r.height)continue;if(row&&!sameRow(r,row))break;row??=r;for(let [at,px]of [[bs[i],r.left],[bs[i+1],r.right]]){let d=Math.abs(px-x);if(d<distance){distance=d;best=at}}}return best}
export function singleTextDiff(old,next){let a=0,z=0,lim=Math.min(old.length,next.length);while(a<lim&&old[a]===next[a])a++;while(a+z<lim&&old[old.length-1-z]===next[next.length-1-z])z++;let oldB=new Set(boundaries(old,graphemes)),newB=new Set(boundaries(next,graphemes));while(a>0&&(!oldB.has(a)||!newB.has(a)))a--;while(z>0&&(!oldB.has(old.length-z)||!newB.has(next.length-z)))z--;return{a,b:old.length-z,insert:next.slice(a,next.length-z)}}
export function bindRichInline(root,{text,range=[0,0],onReplace,onStyle,onNavigate,onSelect,onBlur,onComposition,onUndo,onRedo,onEscape,onCommit,onSlash,isCurrent=()=>true}){
 let last={start:range[0],end:range[1],direction:'forward'},composing=false,closed=false;const d=root.ownerDocument,ctrl=new AbortController(),signal=ctrl.signal;
 const listen=(name,fn)=>root.addEventListener(name,fn,{signal});
 const selection=()=>{const r=inlineRange(root);if(r)last=r;return last};
 const update=()=>{if(closed||!isCurrent())return;selection();if(!composing)onSelect?.(last)};
 const dispatch=(a,b,insert,kind='insertText')=>{if(!closed&&isCurrent())onReplace({a,b,insert:insert.replaceAll('\r\n','\n').replaceAll('\r','\n'),kind})};
 root.contentEditable='true';root.spellcheck=false;root.dataset.richInline='1';root.setAttribute('role','textbox');root.setAttribute('aria-multiline','true');root.setAttribute('aria-label','서식 있는 본문 편집');Object.assign(root.style,{outline:'none',cursor:'text',pointerEvents:'auto',userSelect:'text',minHeight:'1em'});
 Object.defineProperties(root,{value:{get:()=>root.textContent,configurable:true},selectionStart:{get:()=>selection().start,configurable:true},selectionEnd:{get:()=>selection().end,configurable:true},selectionDirection:{get:()=>selection().direction,configurable:true},setSelectionRange:{value:(a,b,dir)=>{last={start:a,end:b,direction:dir??'forward'};setInlineRange(root,a,b,dir)},configurable:true}});
 d.addEventListener('selectionchange',update,{signal});
 listen('beforeinput',ev=>{if(closed||!isCurrent()||composing||ev.isComposing||ev.inputType==='insertCompositionText')return;let r=selection(),type=ev.inputType;
  if(type==='historyUndo'||type==='historyRedo'){ev.preventDefault();(type==='historyUndo'?onUndo:onRedo)?.();return}
  if(type==='insertText'||type==='insertReplacementText'){ev.preventDefault();dispatch(r.start,r.end,ev.data??'',type);return}
  if(type==='insertParagraph'||type==='insertLineBreak'){ev.preventDefault();dispatch(r.start,r.end,'\n',type);return}
  if(type.startsWith('delete')){ev.preventDefault();dispatch(r.start,r.end,'',type);return}
  if(type.startsWith('format')||type==='insertFromDrop'||type==='insertFromPaste')ev.preventDefault();
 });
 for(let type of ['copy','cut'])listen(type,ev=>{let r=selection();if(r.start===r.end||!ev.clipboardData)return;ev.preventDefault();ev.stopPropagation();ev.clipboardData.setData('text/plain',text.slice(r.start,r.end));if(type==='cut')dispatch(r.start,r.end,'','deleteByCut')});
 listen('paste',ev=>{const s=ev.clipboardData?.getData('text/plain');if(s!==undefined&&s!==''){ev.preventDefault();ev.stopPropagation();let r=selection();dispatch(r.start,r.end,s,'insertFromPaste')}});
 listen('compositionstart',()=>{composing=true;onComposition?.(true)});
 const external=()=>{if(closed||!isCurrent()||composing)return;let value=root.textContent;if(value!==text){let q=singleTextDiff(text,value);dispatch(q.a,q.b,q.insert,'composition')}};
 listen('compositionend',()=>{composing=false;onComposition?.(false);external()});
 listen('input',()=>external());
 listen('keydown',ev=>{if(composing||ev.isComposing)return;let r=selection(),mod=ev.ctrlKey||ev.metaKey,k=ev.key.toLowerCase();let style=mod&&!ev.altKey?(ev.shiftKey?(k==='x'?'strike':null):({b:'bold',i:'italic',u:'underline',' ':'clear'})[k]??null):null;
  if(style){ev.preventDefault();ev.stopPropagation();onStyle?.(style,r);return}
  if(mod&&(k==='z'||k==='y')){ev.preventDefault();ev.stopPropagation();(k==='y'||ev.shiftKey?onRedo:onUndo)?.();return}
  if(k==='escape'){ev.preventDefault();ev.stopPropagation();onEscape?.();return}
  if(mod&&!ev.shiftKey&&!ev.altKey&&k==='enter'&&onCommit){ev.preventDefault();ev.stopPropagation();onCommit();return}
  if(!mod&&!ev.altKey&&k==='/'&&onSlash?.()){ev.preventDefault();ev.stopPropagation();return}
  if(!ev.shiftKey&&r.start===r.end&&(k==='backspace'&&r.start===0||k==='delete'&&r.end===text.length)){ev.preventDefault();ev.stopPropagation();dispatch(r.start,r.end,'',mod?(k==='backspace'?'deleteWordBackward':'deleteWordForward'):(k==='backspace'?'deleteContentBackward':'deleteContentForward'));return}
  if(!ev.shiftKey&&!ev.altKey&&!mod&&r.start===r.end&&(k==='arrowup'||k==='arrowdown')){let edge=verticalEdge(root,r.start,k==='arrowup'?-1:1);if(edge&&onNavigate?.(k,{...r,x:edge.x,relativeX:edge.relativeX},false)){ev.preventDefault();ev.stopPropagation();return}}
  if(!ev.shiftKey&&!ev.altKey&&((mod&&(k==='home'||k==='end'))||(!mod&&r.start===r.end&&(k==='arrowleft'&&r.start===0||k==='arrowright'&&r.end===text.length)))){if(onNavigate?.(k,r,mod)){ev.preventDefault();ev.stopPropagation()}}
 });
 listen('blur',()=>{queueMicrotask(()=>{if(!closed&&isCurrent()&&!root.contains(d.activeElement)&&!composing)onBlur?.()})});
 root.focus({preventScroll:true});root.setSelectionRange(range[0],range[1]);return {dispose(){closed=true;ctrl.abort();root.removeAttribute('contenteditable')}};
}
