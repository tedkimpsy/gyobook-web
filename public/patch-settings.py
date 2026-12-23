from pathlib import Path
p=Path(__file__).parent/'app.mjs';s=p.read_text(encoding='utf-8-sig')
start=s.index('function settingsDialog(){');end=s.index('try{let f=await (await fetch(\'/api/features\')).json();',start)
old=s[start:end]
new="""const preferenceKey='gyobook-r04-settings',preferenceDefaults={zoom:'100',wrap:'auto',view:'single',mode:'write'};
function readAppPrefs(){let v={};try{v=JSON.parse(localStorage.getItem(preferenceKey)||'{}')}catch{};return {zoom:['50','75','100','125','150','200'].includes(v.zoom)?v.zoom:'100',wrap:['auto','keep','adaptive'].includes(v.wrap)?v.wrap:'auto',view:['single','continuous','facing'].includes(v.view)?v.view:'single',mode:['write','free'].includes(v.mode)?v.mode:'write'}}
let appPrefs=readAppPrefs();
function settingsDialog(){
 if(recoveryComposing)return toast('한글 입력을 마친 뒤 설정을 변경하세요.');finishEdit();
 let body=el('div','app-preferences'),controls={};function group(title){let sec=el('section','pref-section'),h=el('h3');h.textContent=title;sec.append(h);body.append(sec);return sec}
 function choose(parent,key,label,items){let row=el('label','pref-row'),caption=el('span'),n=el('select');caption.textContent=label;n.setAttribute('aria-label',label);for(let [value,title] of items)n.append(new Option(title,value));n.value=appPrefs[key];controls[key]=n;row.append(caption,n);parent.append(row)}
 let view=group('보기');choose(view,'zoom','기본 확대',[50,75,100,125,150,200].map(x=>[String(x),x+'%']));choose(view,'view','기본 쪽 보기',[['single','한 쪽'],['continuous','여러 쪽'],['facing','맞쪽']]);
 let editGroup=group('편집');choose(editGroup,'wrap','한글 줄바꿈',[['auto','자동'],['keep','어절 유지'],['adaptive','적응형']]);choose(editGroup,'mode','시작 편집 모드',[['write','쓰기'],['free','자유 배치']]);
 let reset=el('button','pref-reset');reset.type='button';reset.textContent='기본값 복원';reset.onclick=()=>{for(let [k,n] of Object.entries(controls))n.value=preferenceDefaults[k]};body.append(reset);
 show('환경설정',body,()=>{let next=Object.fromEntries(Object.entries(controls).map(([k,n])=>[k,n.value]));try{localStorage.setItem(preferenceKey,JSON.stringify(next))}catch{throw Error('환경설정을 저장하지 못했습니다.')};appPrefs=next;changeView(()=>{zoom=Number(next.zoom)/100;wrapMode=next.wrap;$('zoom').value=next.zoom;$('wrap-mode').value=next.wrap;$('view-mode').value=next.view;viewHost.setMode(next.view,page)})},'저장')
}
$('settings').onclick=settingsDialog;
$('zoom').value=appPrefs.zoom;zoom=Number(appPrefs.zoom)/100;$('wrap-mode').value=appPrefs.wrap;wrapMode=appPrefs.wrap;$('view-mode').value=appPrefs.view;mode=appPrefs.mode;$('write').classList.toggle('active',mode==='write');$('free').classList.toggle('active',mode==='free');
"""
assert 'function settingsDialog' in old and 'localStorage' in old;s=s[:start]+new+s[end:]
a="""$('view-mode').onchange=()=>changeView(()=>viewHost.setMode($('view-mode').value,page))
}"""
b="""$('view-mode').onchange=()=>changeView(()=>viewHost.setMode($('view-mode').value,page));if(appPrefs.view!=='single')viewHost.setMode(appPrefs.view,page)
}"""
assert s.count(a)==1;s=s.replace(a,b);p.write_text(s,encoding='utf-8')
