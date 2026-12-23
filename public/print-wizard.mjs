// Localize print-engine validation at the UI boundary; keep the original API and its checks intact.
const reasons=new Map([
 ['Invalid page range','쪽 번호는 쉼표로, 연속된 쪽은 붙임표로 구분하세요. 예: 1–3, 5'],
 ['Duplicate/empty page range','같은 쪽이 여러 번 포함됐습니다. 겹치는 번호나 범위를 한 번만 남기세요.'],
 ['Selected page range removes a reference destination','참조가 연결된 쪽이 빠졌습니다. 해당 쪽을 범위에 넣거나 전체를 출력하세요.'],
 ['Select a local ICC/ICM printer profile','프린터용 ICC 또는 ICM 파일을 선택하세요.'],
 ['ICC too large','ICC 프로파일은 16 MiB 이하인 파일을 선택하세요.'],
 ['Not a valid CMYK output-device ICC','이 파일은 CMYK 출력용 프로파일이 아닙니다. 인쇄소나 프린터에서 제공한 ICC 파일을 선택하세요.'],
 ['Invalid ICC tag table','ICC 파일을 읽을 수 없습니다. 다른 출력용 프로파일을 선택하세요.'],
 ['Invalid ICC tag range','ICC 파일을 읽을 수 없습니다. 다른 출력용 프로파일을 선택하세요.'],
 ['Raster DPI must be 300 or 600','이미지 해상도는 300 DPI 또는 600 DPI로 선택하세요.'],
 ['CMYK+ICC supported only for raster, matching Windows','CMYK 프로파일을 사용하려면 텍스트 및 도형에서 ‘전체 이미지 PDF’를 선택하세요.'],
 ['Distribution preset requires password','배포용 PDF의 열기 암호를 입력하세요.'],
 ['Restriction requires password','복사나 인쇄를 제한하려면 열기 암호를 입력하세요.'],
 ['Invalid password; local PDF engine limit 40 UTF-8 bytes','열기 암호를 줄여 주세요. 한글을 포함한 암호는 UTF-8 기준 40바이트까지 사용할 수 있습니다.'],
 ['Raster page too large','이미지로 변환하기에 쪽이 너무 큽니다. 해상도를 낮추거나 원본 벡터와 텍스트 유지를 선택하세요.'],
 ['Source lacks real 3 mm bleed; render with bleed in source editor. No white-padding substitute.','원고에 3 mm 재단 여백이 없습니다. 원고에 여백을 마련하거나 재단 여백 옵션을 끄세요.'],
 ['Linked text requires live output','링크를 유지하려면 텍스트 및 도형에서 ‘원본 벡터와 텍스트 유지’를 선택하세요.'],
 ['Outline visual comparison failed; original preserved','글자를 아웃라인으로 바꾼 뒤 모양이 달라 출력을 중단했습니다. 원고는 바뀌지 않았습니다.'],
]);
const rangeReasons=new Set(['Invalid page range','Page range outside document','Duplicate/empty page range','Selected page range removes a reference destination']);
export function printJobFeedback(raw,pages=''){
 let key=String(raw||'').trim();try{const j=JSON.parse(key);if(j&&typeof j.error==='string')key=j.error.trim()}catch{}
 let text=reasons.get(key);
 if(key==='Page range outside document'){
   const reversed=String(pages).split(',').some(s=>{let m=/^\s*(\d+)\s*[-–—]\s*(\d+)\s*$/.exec(s);return m&&Number(m[1])>Number(m[2])});
   text=reversed?'시작 쪽이 끝 쪽보다 큽니다. 2–4처럼 작은 쪽 번호부터 입력하세요.':'출력할 PDF에 없는 쪽 번호입니다. 첫 쪽은 1입니다. 쪽 번호를 다시 확인하세요.';
 }
 if(!text)text=/^[가-힣]/u.test(key)?key:'인쇄용 PDF를 만들지 못했습니다. 출력 설정을 확인한 뒤 다시 시도하세요.';
 return {text,field:rangeReasons.has(key)?'pages':null}
}

export function mountPrintWizard(host,{chooseProfile=null,chooseFont=null,features={live:true,outline:true,raster:true,bleed:true,crop:true,watermark:true,security:true},onExport=async()=>{},onCancel=()=>{},hostActions=false}={}){
 const d=host.ownerDocument;host.replaceChildren();const el=(t,s,p)=>{let x=d.createElement(t);if(s)x.textContent=s;if(p)p.append(x);return x};
 let root=el("section","",host);root.style.cssText="font:400 14px Pretendard,'Pretendard Variable',sans-serif;color:#243630;padding:0;display:grid;gap:12px;width:100%;box-sizing:border-box";
 if(!hostActions){let h=el("h2","PDF 내보내기",root);h.style.margin=0;}root.dataset.noSpell="1";
 const group=name=>{let p=el("fieldset","",root);p.style.cssText="border:1px solid #d6e1da;border-radius:9px;display:grid;gap:12px;padding:14px 16px";let l=el("legend",name,p);l.style.fontWeight="600";return p};
 const input=(p,label,t="text",v="")=>{let l=el("label",label,p);l.style.cssText="display:grid;gap:6px";let e=el("input","",l);e.type=t;e.value=v;e.style.cssText="font:inherit;border:1px solid #cbd8d2;border-radius:7px;padding:9px;min-width:0";if(t==="checkbox"){l.style.cssText="display:flex;flex-direction:row-reverse;justify-content:flex-end;align-items:center;gap:10px";e.style.cssText="accent-color:#086151;width:17px;height:17px;margin:0"}return e};
 const select=(p,label,v)=>{let l=el("label",label,p);l.style.cssText="display:grid;gap:6px";let e=el("select","",l);e.style.cssText="font:inherit;border:1px solid #cbd8d2;border-radius:7px;padding:9px;background:white";for(let [k,t] of v){let o=el("option",t,e);o.value=k}return e};
 const button=(p,t)=>{let b=el("button",t,p);b.type="button";b.style.cssText="border:1px solid #cbd8d2;background:white;border-radius:7px;padding:9px 14px;color:inherit;font:inherit;cursor:pointer";return b};
 let doc=group("출력"),range=input(doc,"쪽 범위 (예: 1–3, 5)");range.placeholder="전체";range.dataset.printField="pages";range.addEventListener("input",()=>{range.removeAttribute("aria-invalid");error.textContent=""});
 let type=select(doc,"텍스트 및 도형",[["live","원본 벡터와 텍스트 유지"],["outline","글자 아웃라인"],["raster","전체 이미지 PDF"]].filter(([k])=>features[k]));let dpi=select(doc,"이미지 해상도",[[300,"300 DPI"],[600,"600 DPI"]]);let profile=null,profileLabel=null;
 if(chooseProfile){let row=el("div","",doc);row.style.cssText="display:flex;gap:9px;align-items:center";let pick=button(row,"CMYK ICC 선택"),clear=button(row,"해제");profileLabel=el("span","RGB",row);pick.onclick=async()=>{let v=await chooseProfile();if(v){profile=v;profileLabel.textContent=String(v).split(/[\\/]/).pop();type.value="raster";refresh()}};clear.onclick=()=>{profile=null;profileLabel.textContent="RGB";refresh()}}
 let bleed=features.bleed?input(doc,"원본 재단 여백 3 mm 유지","checkbox"):null,crop=features.crop?input(doc,"재단선 표시","checkbox"):null;
 let mark=null,opacity=null,font=null;
 if(features.watermark){let g=group("워터마크");mark=input(g,"문자");mark.maxLength=64;opacity=input(g,"불투명도 (%)","number",13);opacity.min=5;opacity.max=35;if(chooseFont){let b=button(g,"워터마크 글꼴 선택");b.onclick=async()=>{let v=await chooseFont();if(v){font=v;b.textContent=String(v).split(/[\\/]/).pop()}}}}
 let preset=null,pwd=null,copy=null,print=null;
 if(features.security){let g=group("배포 보안");preset=input(g,"배포용 (복사 · 인쇄 제한)","checkbox");pwd=input(g,"열기 암호","password");pwd.autocomplete="new-password";copy=input(g,"텍스트 복사 제한","checkbox");print=input(g,"인쇄 제한","checkbox");preset.onchange=()=>{if(preset.checked){copy.checked=true;print.checked=true}copy.disabled=print.disabled=preset.checked};let t=el("p","PDF 뷰어의 권한 제한은 우회될 수 있습니다. 화면 촬영을 완전히 막지는 못합니다.",g);t.style.cssText="margin:0;color:#65776f;font-size:13px"}
 let error=el("p","",root);error.role="status";error.style.cssText="margin:0;color:#a52b2b;min-height:20px";let buttons=el("div","",root);buttons.style.cssText="display:flex;justify-content:flex-end;gap:8px";button(buttons,"취소").onclick=()=>{if(pwd)pwd.value="";onCancel()};let submit=button(buttons,"내보내기");if(hostActions)buttons.hidden=true;submit.style.background="#086151";submit.style.color="white";
 function refresh(){dpi.disabled=type.value!=="raster";if(type.value!=="raster"&&profile){profile=null;if(profileLabel)profileLabel.textContent="RGB"}}
 type.onchange=refresh;refresh();function readOptions({visual=false}={}){let o={mode:type.value,dpi:+dpi.value,pages:range.value.replaceAll("–","-").replaceAll("—","-"),bleed:!!bleed?.checked,crop_marks:!!crop?.checked,watermark:mark?.value??"",opacity:+(opacity?.value??13),restrict_copy:!!copy?.checked,restrict_print:!!print?.checked,distribution:!!preset?.checked};if(o.watermark.trim()){if(!Number.isInteger(o.opacity)||o.opacity<5||o.opacity>35)throw Error("워터마크 불투명도를 5~35% 사이의 정수로 입력하세요.");if(/[\x00-\x1f\x7f]/.test(o.watermark))throw Error("워터마크에는 줄바꿈이나 제어 문자를 넣을 수 없습니다.")}else{o.watermark="";o.opacity=13}if(profile)o.profile=profile;if(font)o.watermark_font=font;if(!visual&&pwd?.value)o.password=pwd.value;if(!visual&&(o.restrict_copy||o.restrict_print||o.distribution)&&!o.password)throw Error("열기 암호를 입력하세요.");if(visual){delete o.password;o.restrict_copy=false;o.restrict_print=false;o.distribution=false}return o}submit.onclick=async()=>{error.textContent="";try{let o=readOptions();submit.disabled=true;await onExport(o);error.textContent="";if(pwd)pwd.value=""}catch(e){error.textContent=e?.message??"내보내기에 실패했습니다."}finally{submit.disabled=false}};return {element:root,readOptions,report:message=>{error.textContent=message||""},submit:()=>submit.click(),dispose:()=>{if(pwd)pwd.value="";host.replaceChildren()}}
}
