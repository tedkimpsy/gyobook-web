import {readRich,spans} from './rich-core.mjs';
import {dimensions,itemFont,nativeTypo,itemMeta} from './gyo.mjs';
import {rasterSize} from './image-print-fit.mjs';
import {applyAdaptive} from './korean-wrap.mjs';
import {alignNativeBaseline} from './text-baseline.mjs';
import {classifyExport} from './export-policy.mjs';
import {bandsState,runningElements} from './running-bands.mjs';
import {rawRows} from './raw-rows.mjs';
import {wiscCellLocation,wiscLabel,wiscOneLine} from './wisc-cell-fit.mjs';
import {intentionallyHiddenClinicalGlyph} from './clinical-wizard.mjs';
import {projectNotes} from './notes.mjs';
import {hasReferences,isTocMarker} from './reference-projection.mjs';
import {linkManifest,tocProjection} from './reference-core.mjs';
const PX=96/25.4;
const defaultBlockers=new Set(['GYO_BOOKREF','GYO_DESIGN','GYO_TEXT','GYO_TEXT2','GYO_SPARK_CELL']);
const hasExplicit=(d,i)=>!!itemMeta(d,i,'GYO_FONT');
export async function scanSource(d,{mode='proof',wrap='auto',unsupportedKeys=defaultBlockers,signal,onProgress=()=>{}}={}){
 let fontCatalog=null;try{let r=await fetch('/api/fonts',{cache:'no-store',signal});if(r.ok)fontCatalog=await r.json()}catch{}const available=new Set(fontCatalog?.fonts??[]);for(let x of Object.values(fontCatalog?.aliases??{}))for(let y of x)available.add(y);let coverageCache=new Map(),fontIssueKeys=new Set();
 let clinicalHiddenCache=new Map(),issues=[],visible=Array(d.pages).fill(0),ink=Array.from({length:d.pages},()=>[]),rasterCache=new Map(),fonts=new Map();let limit=mode==='screen'?96:300;
 let add=(index,code,severity,message,detail='',page=index>=0?d.items[index]?.page:null)=>issues.push({index,code,severity,message,detail,page});
 let policy=classifyExport(d);if(policy.restricted)add(-1,'role','info','시험지 또는 정답 분리 원고','일반 PDF 대신 학생용·정답용·교사용을 선택하세요.');
 for(let k of d.meta.keyMap.keys())if(unsupportedKeys.has(k))add(-1,'unsupported','block','지원되지 않는 원본 조판 속성: '+k,'원본 데이터는 유지됩니다. 실제 지원되는 Windows 버전에서 출력하세요.');
 await document.fonts.ready;let ctx=document.createElement('canvas').getContext('2d');const bases=['monospace','serif','sans-serif'],sample='mmmmWWWWWGg기본한글값겹받침';
 const known=face=>{if(fonts.has(face))return fonts.get(face);let escaped=face.replaceAll('"',''),hits=0;for(let b of bases){ctx.font='40px '+b;const base=ctx.measureText(sample).width;ctx.font='40px "'+escaped+'",'+b;if(Math.abs(ctx.measureText(sample).width-base)>.05)hits++}let ok=hits>=1;fonts.set(face,ok);return ok};
 async function checkFace(index,face,text,weight){if(!face||!text.trim())return;let key=index+'|'+face;if(fontIssueKeys.has(key))return;fontIssueKeys.add(key);
 if(fontCatalog?.source==='system'&&!available.has(face)){add(index,'missing-font','block','출력용 컴퓨터에 미설치된 글꼴: '+face,'글꼴을 바꾸거나 해당 컴퓨터에 설치하세요. 지정 글꼴이 없으면 PDF가 중단됩니다.');return}
 if(!known(face))add(index,'font','warn','화면 글꼴 확인 필요: '+face,'현재 브라우저에서 정확한 글꼴을 사용했는지 확인할 수 없습니다.');
 let info=coverageCache.get(face);if(!info){try{info=await fetch('/api/font-coverage?name='+encodeURIComponent(face),{signal}).then(r=>r.json());coverageCache.set(face,info)}catch{return}}
 if(!info?.known)return;let cov=Number(weight)>=600?info.bold:info.regular;if(!cov)return;let ko=/[\uac00-\ud7a3]/u.test(text),latin=/[A-Za-z]/.test(text);if(ko&&cov.hangul<cov.hangulTotal||latin&&cov.latin<cov.latinTotal)add(index,'font-coverage','warn','문자 대체 가능성: '+face,'현대 한글 '+cov.hangul.toLocaleString()+'/'+cov.hangulTotal.toLocaleString()+'자, 영문 '+cov.latin+'/'+cov.latinTotal+'자 지원. 없는 문자는 대체 글꼴로 표시됩니다. 해당 문자의 실제 출력은 PDF에서 확인하세요.')}
 let box=document.createElement('div');box.style.cssText='position:fixed;left:-12000px;top:0;visibility:hidden;pointer-events:none;overflow:visible';document.body.append(box);
 try{for(let [i,e] of d.items.entries()){if(signal?.aborted)throw new DOMException('검수 취소','AbortError');if(i%60===0){onProgress(i,d.items.length);await new Promise(r=>setTimeout(r,0))}const {w:pw,h:ph}=dimensions(d,e.page);
 // Hidden teacher answers are not audited as student visible components; role status is explicit above.
 if(policy.restricted&&e.idx>610&&e.idx<=615&&e.data==='textbook:block:1')continue;
 if(e.kind===0&&!e.text.trim())continue;
 if(e.w<=0&&e.kind!==3&&e.kind!==4||e.h<=0&&e.kind!==3&&e.kind!==4){if(intentionallyHiddenClinicalGlyph(d,i,clinicalHiddenCache))continue;add(i,'size','block','개체 크기 오류');continue}visible[e.page]++;
 let inset=Math.min(e.x,e.y,pw-e.x-e.w,ph-e.y-e.h),stroke=e.kind&&e.kind!==5&&e.fg>=0?e.stroke*25.4/144:0;
 if(inset<-.01)add(i,'outside','warn','용지 밖 '+(-inset).toFixed(2)+' mm','의도한 도련이 아니라면 위치·크기를 조정하세요.');
 else if(inset<stroke-.01)add(i,'stroke','warn','테두리가 재단선 밖으로 '+(stroke-inset).toFixed(2)+' mm');
 else if(mode==='bleed'&&inset<.001&&e.kind&&!(e.kind===1&&e.fg<0&&e.bg>=0))add(i,'edge','warn','재단선에 닿은 개체','원본 배치가 도련까지 이어지는지 PDF 미리보기에서 확인하세요.');
 if(e.kind===5){try{let im=d.images[+e.data-1];if(!im)throw Error();let px=rasterCache.get(im);if(!px){px=await rasterSize(im);rasterCache.set(im,px)}let ppi=25.4*Math.min(px.w/e.w,px.h/e.h);if(ppi<limit-.00001)add(i,'ppi','warn','그림 해상도 '+ppi.toFixed(1)+' PPI / 기준 '+limit+' PPI',px.w+' × '+px.h+' px · '+e.w.toFixed(1)+' × '+e.h.toFixed(1)+' mm (브라우저 실제 배치 기준)')}catch{add(i,'image','block','그림 원본 또는 배치 오류')}continue}
 if(e.kind===10||e.kind===9){add(i,'complex','info',e.kind===10?'차트 내부는 출력 미리보기로 검수':'수식 내부는 출력 미리보기로 검수');continue}
 if(e.kind!==0)continue;
 let face=itemFont(d,i);if(hasExplicit(d,i))await checkFace(i,face,e.text,nativeTypo(d,i,e).weight);try{let m=d.meta.objectMap.get(i);if(m?.has('GYO_TEXT')||m?.has('GYO_TEXT2')){let rich=readRich(d,i);for(let run of spans(rich))if(run.face)await checkFace(i,run.face,rich.text.slice(run.from,run.to),run.flags&1?(e.bold?400:700):nativeTypo(d,i,e).weight)}}catch(e){if(signal?.aborted)throw e}
 let node=document.createElement('div');Object.assign(node.style,{position:'relative',width:e.w*PX+'px',height:e.h*PX+'px',fontFamily:'"'+face.replaceAll('"','')+'",Pretendard,"Pretendard Variable","Malgun Gothic",sans-serif',fontSize:e.pt*96/72+'px',lineHeight:e.step,fontWeight:nativeTypo(d,i,e).weight,letterSpacing:nativeTypo(d,i,e).tracking,whiteSpace:'pre-wrap',wordBreak:'keep-all',overflowWrap:'anywhere',lineBreak:'strict',textAlign:['left','center','right'][e.align]||'left',padding:'0',margin:'0',overflow:'visible'});node.textContent=e.text;box.append(node);let cell=wiscCellLocation(e);if(cell&&!wiscOneLine(e.text,e.w,getComputedStyle(node)))add(i,'wisc-cell-overflow','block','K-WISC-V '+wiscLabel(e.type,cell.row,cell.col)+' \ud45c \uce78 \ucd08\uacfc','\ub370\uc774\ud130 \ud3b8\uc9d1\uc5d0\uc11c \uc9e7\uc740 \ud45c\uae30\ub85c \ubc14\uafd4 \uc8fc\uc138\uc694.');applyAdaptive(node,node.textContent,e.w,wrap);alignNativeBaseline(node);let r=document.createRange();r.selectNodeContents(node.querySelector('.baseline-ink')||node);let b=node.getBoundingClientRect(),rects=Array.from(r.getClientRects()).filter(x=>x.width>.1&&x.height>.1),bottom=Math.max(0,...rects.map(x=>x.bottom-b.top))/PX;
 if(bottom>e.h+.3)add(i,'textheight','warn','글상자 높이 부족 '+(bottom-e.h).toFixed(2)+' mm','실제 브라우저 글줄 영역; 아래쪽 글자가 가려질 수 있습니다.');
 if(e.y+bottom>ph+.1)add(i,'textpage','warn','쪽 하단을 벗어난 글');
 for(let x of rects)ink[e.page].push({i,x:e.x+(x.x-b.x)/PX,y:e.y+(x.y-b.y)/PX,r:e.x+(x.right-b.x)/PX,b:e.y+(x.bottom-b.y)/PX});node.remove();
 }
 }finally{box.remove()}
 for(let p=0;p<d.pages;p++){if(!visible[p])add(-1,'empty','info','빈 페이지','의도한 빈 쪽인지 확인하세요.',p);let a=ink[p].sort((a,b)=>a.y-b.y),seen=new Set();for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length&&a[j].y<a[i].b-.40;j++){let x=a[i],y=a[j];if(x.i!==y.i&&Math.min(x.r,y.r)-Math.max(x.x,y.x)>.55&&Math.min(x.b,y.b)-Math.max(x.y,y.y)>.4&&!seen.has(y.i)){seen.add(y.i);add(y.i,'overlap','warn','글 겹침 의심','다른 문자 영역과 겹칩니다. 실제 출력에서 의도한 배치인지 확인하세요.');}}}
 // Verify generated output components using the same read-only projections used by screen/PDF.
 if(!policy.restricted){
  if(hasReferences(d)){
   try{let manifest=linkManifest(d),toc=tocProjection(d);if(manifest.references.length)add(-1,'references','info','연결된 그림·표 참조 '+manifest.references.length+'건','실제 출력 참조 대상이 확인되었습니다.');if(toc.sheets.length)add(-1,'toc','info','자동 목차 '+toc.sheets.length+'쪽','연결된 제목 '+manifest.toc.length+'건 · 출력 미리보기에서 확인하세요.')}
   catch(e){add(-1,'references','block','목차·상호참조 출력 확인 필요',e.message==='Broken cross-reference'?'연결된 그림·표 캡션이 없습니다.':e.message)}
  }
  if(d.meta.keyMap.has('GYO_NOTE')){
   try{let p=projectNotes(d,{wrap:rawRows}),n=p.index.order.length;
    if(p.clash>=0)add(-1,'notes','block','각주 공간 부족','본문을 위로 옮기거나 미주로 바꾸세요.',p.clash);
    if(p.limit)add(-1,'notes','block','주 전용 출력 페이지 한도 초과','주 내용 또는 문서 분량을 줄이세요.');
    if(!p.limit&&p.clash<0)add(-1,'notes','info','각주·미주 '+n+'개 · 추가 출력 '+p.sheets.length+'쪽',p.continued?'일부 각주가 출력 끝에서 이어집니다. PDF 미리보기에서 확인하세요.':'본문 번호와 주 위치를 실제 출력 미리보기에서 확인하세요.');
   }catch(e){add(-1,'notes','block','각주·미주 출력 확인 필요',e.message)}
  }
  let bands=null;try{bands=bandsState(d)}catch(e){add(-1,'bands','block','머리말·꼬리말 형식 확인 필요',e.message)}
  if(bands&&(bands.folio||bands.masters.length||bands.footers.length||d.meta.keyMap.has('GYO_DESIGN'))){
   let byPage=Array.from({length:d.pages},()=>[]);for(let [i,e] of d.items.entries())byPage[e.page].push({i,e});let count=0;
   for(let pg=0;pg<d.pages;pg++){
    if(signal?.aborted)throw new DOMException('검수 취소','AbortError');
    if(pg%30===0)await new Promise(r=>setTimeout(r,0));
    let generated;try{generated=runningElements(d,pg,bands)}catch(e){add(-1,'bands','block','머리말·꼬리말 출력 확인 필요',e.message,pg);continue}
    count+=generated.filter(e=>e.kind===0&&e.text).length;
    let {w,h}=dimensions(d,pg),folio=generated.find(e=>e.kind===0&&/^\d{2,4}$/.test(e.text)&&e.x===w-46&&e.y===h-15&&e.w===27&&e.h===5);
    if(!folio)continue;
    let hit=(x,y,r,b)=>Math.min(folio.x+folio.w,r)-Math.max(folio.x,x)>.01&&Math.min(folio.y+folio.h,b)-Math.max(folio.y,y)>.01,seen=new Set();
    for(let a of ink[pg])if(hit(a.x,a.y,a.r,a.b)&&!seen.has(a.i)){seen.add(a.i);add(a.i,'folio-overlap','warn','자동 쪽 번호와 글 겹침 의심','인쇄 쪽 번호와 실제 글 위치를 확인하세요.')}
    for(let {i,e} of byPage[pg])if(!seen.has(i)&&(e.kind===5||e.kind&&e.bg>=0)&&hit(e.x,e.y,e.x+e.w,e.y+e.h)){seen.add(i);add(i,'folio-overlap','warn','자동 쪽 번호와 그림·채움 겹침 의심','인쇄 쪽 번호와 개체 배치를 확인하세요.')}
   }
   if(count)add(-1,'bands','info','자동 쪽 번호·머리말·꼬리말 '+count+'개','실제 생성된 출력 구성입니다. 인쇄 미리보기에서 확인하세요.');
  }
 }
 return {issues,mode,limit,pages:d.pages,objects:d.items.length,roleRestricted:policy.restricted};
}
