import {rules} from './genogram-guide-data.mjs';
const ink='#234642', ns='http://www.w3.org/2000/svg';
function svgIcon(ic){
 if(ic==='None')return null;
 const s=document.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 52 24');s.setAttribute('aria-hidden','true');s.setAttribute('fill','none');s.setAttribute('stroke',ink);s.setAttribute('stroke-width','1.55');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');
 function add(tag,o){let p=document.createElementNS(ns,tag);Object.entries(o).forEach(([k,v])=>p.setAttribute(k,v));s.append(p);return p}
 const L=(x1,y1,x2,y2,dash=false)=>add('line',{x1,y1,x2,y2,...(dash?{'stroke-dasharray':'3 2'}:{})}),R=(x,y,width,height,fill='none',stroke=ink)=>add('rect',{x,y,width,height,fill,stroke}),E=(x,y,w,h,fill='none',stroke=ink,dash=false)=>add('ellipse',{cx:x+w/2,cy:y+h/2,rx:w/2,ry:h/2,fill,stroke,...(dash?{'stroke-dasharray':'3 2'}:{})}),P=(d,fill='none')=>add('path',{d,fill}),poly=(pts,fill='none')=>P('M'+pts.map(x=>x.join(',')).join(' L')+(fill!=='none'?' Z':''),fill);
 const arrow=(x,y,hollow=false)=>poly([[x-5,y-3.6],[x,y],[x-5,y+3.6],[x-5,y-3.6]],hollow?'none':ink);
 function zig(a,z,y,amp){let k=Math.max(2,Math.floor((z-a)/4)),pts=[[a,y]];for(let i=1;i<=k;i++)pts.push([a+(z-a)*i/k,i===k?y:y+amp*(i%2===0?1:-1)]);poly(pts)}
 function wave(a,z,y,amp){let pts=[];for(let i=0;i<=40;i++)pts.push([a+(z-a)*i/40,y+amp*Math.sin(i*Math.PI*4/40)]);poly(pts)}
 function pair(dash){R(5,3,9,9);E(38,3,9,9);L(9.5,12,9.5,20);L(42.5,12,42.5,20);L(9.5,20,42.5,20,dash)}
 switch(ic){
 case 'Box':R(18,4,16,16);break;case 'Circle':E(18,4,16,16);break;case 'Arch':P('M18 11 A8 8 0 0 1 34 11 V20 H18 Z');break;
 case 'TransMan':R(18,4,16,16);E(19,5,14,14);break;case 'TransWoman':E(18,4,16,16);R(20.5,6.5,11,11);break;
 case 'Orient':E(18,3,16,16);poly([[20.5,7],[31.5,7],[26,17],[20.5,7]]);break;
 case 'Focus':R(16,2,20,20);R(20,6,12,12);break;case 'Death':R(18,4,16,16);L(18,4,34,20);L(34,4,18,20);break;
 case 'Date':R(20,10,12,12);L(13,7,21,7);L(24,7,27,7);break;
 case 'Union':case 'Partner':case 'Cohabit':case 'Separate':case 'Divorce':pair(ic==='Partner');if(ic==='Cohabit')L(12,16.5,40,16.5,true);if(ic==='Separate'||ic==='Divorce')L(23,23,29,15);if(ic==='Divorce')L(29,23,35,15);break;
 case 'Secret':pair(true);poly([[26,7],[21,15],[31,15]],ink);break;
 case 'Child':case 'Foster':case 'Adoption':L(12,3,40,3);if(ic==='Foster')L(26,3,26,15,true);else if(ic==='Adoption'){L(24,3,24,15);L(28,3,28,15,true)}else L(26,3,26,15);R(22,15,8,7);break;
 case 'Twin':case 'Identical':L(7,3,45,3);L(26,3,16,15);L(26,3,36,15);if(ic==='Identical')L(21,10,31,10);R(11,15,10,7);E(31,15,10,7);break;
 case 'Pregnant':case 'Miscarry':case 'Stillbirth':case 'Termination':L(12,3,40,3);L(26,3,26,13);if(ic==='Pregnant')poly([[26,13],[31,21],[21,21],[26,13]]);if(ic==='Miscarry')E(23.5,13,5,5,ink);if(ic==='Stillbirth'){R(21.5,13,9,9);L(22,13.5,30,21.5);L(30,13.5,22,21.5)}if(ic==='Termination'){L(22,13,30,21);L(30,13,22,21)}break;
 case 'Solid':L(5,12,47,12);break;case 'Close':L(5,9,47,9);L(5,15,47,15);break;case 'Fusion':[7,12,17].forEach(y=>L(5,y,47,y));break;case 'Far':L(5,12,47,12,true);break;case 'Hostile':zig(5,47,12,3.8);break;
 case 'Mixed':case 'FusedFight':L(5,7,47,7);L(5,17,47,17);if(ic==='FusedFight')L(5,12,47,12);zig(5,47,12,3.1);break;
 case 'Cutoff':case 'Repair':L(5,12,22,12);L(30,12,47,12);L(22,6,22,18);L(30,6,30,18);if(ic==='Repair')E(22,8,8,8,'white');break;
 case 'Focused':L(5,12,47,12);arrow(47,12);break;case 'Negative':L(5,12,42,12);zig(5,42,12,3.5);arrow(47,12);break;case 'Care':L(5,12,47,12);poly([[36,8],[41,12],[36,16]]);poly([[42,8],[47,12],[42,16]]);break;case 'Spiritual':wave(5,47,10,3);wave(5,47,14,-3);break;
 case 'Physical':case 'Emotional':case 'Sexual':if(ic==='Sexual'){L(5,7,43,7);L(5,17,43,17)}zig(5,42,12,3.8);arrow(47,12,ic==='Emotional');break;
 case 'Ill':case 'Substance':case 'Suspected':case 'Dual':case 'Remission':case 'Recovery':case 'DualRecovery':if(ic==='Ill'||ic==='Dual')R(18,4,8,16,ink,'none');if(ic==='Substance'||ic==='Dual')R(18,12,16,8,ink,'none');if(ic==='Suspected'){let count=0;for(let x=18;x<34;x+=3){let z=Math.min(34,x+8),u=12+(8-(z-x));L(x,20,z,u)}for(let y=14;y<20;y+=3)L(18,y,18+y-12,12)}if(['Remission','Recovery','DualRecovery'].includes(ic))R(18,12,8,8,ink,'none');if(ic==='Remission'||ic==='DualRecovery')L(26,4,26,20);else if(ic==='Recovery')L(26,12,26,20);if(ic==='Recovery'||ic==='DualRecovery')L(18,12,34,12);else if(ic==='Remission')L(18,12,26,12);R(18,4,16,16);break;
 case 'House':E(8,1.5,36,21,'none',ink,true);R(17,8,7,7);E(28,8,7,7);break;case 'Institution':R(13,6,26,12);break;case 'Pet':poly([[26,3],[35,12],[26,21],[17,12],[26,3]]);break;case 'Culture':case 'Migration':R(22,14,8,8);L(26,2,26,14);wave(16,36,7,2.25);if(ic==='Migration')wave(16,36,11,2.25);break;default:return null;
 }
 return s
}
const mk=(tag,cls,text='')=>{let n=document.createElement(tag);n.className=cls||'';n.textContent=text;return n};
const groups=[['','전체'],['People','사람'],['Family','가족 관계'],['Bonds','정서 관계'],['Health','건강'],['Context','생활 맥락']];
const statuses={Current:'원본 입력 가능',Partial:'원본 일부 지원',Reference:'범례 참고'};
export function mountGenogramGuide(host,{simple=false,onClose,ui={q:'',g:'',index:0},catalog=null}={}){
 let h=mk('div','geno-guide-head'),heading=mk('h3','',simple?'간편 가계도 도움말':'맥골드릭 표기 도움말'),close=mk('button','bordered','닫기');close.type='button';close.onclick=onClose;h.append(heading,close);host.append(h);
 if(simple){for(const [title,items] of [['인물 기호',catalog?.symbols||[]],['간편 관계와 메모',['기본 가족선','화살표','관계선 메모','인물 옆 메모']]]){host.append(mk('h4','',title),mk('p','geno-guide-simple',items.join(' · ')))}return}
 const q=mk('input','geno-guide-search');q.type='search';q.placeholder='표기 검색';q.setAttribute('aria-label','표기 검색');q.value=ui.q;const category=mk('select','geno-guide-category');category.setAttribute('aria-label','표기 분류');for(let [v,t] of groups)category.append(new Option(t,v));category.value=ui.g;const count=mk('div','geno-guide-count'),list=mk('div','geno-guide-list'),detail=mk('section','geno-guide-detail');host.append(q,category,count,list,detail);
 const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
 function display(i){ui.index=i;let r=rules[i];detail.replaceChildren();if(!r)return;let ic=svgIcon(r.icon);if(ic){ic.classList.add('geno-guide-big');detail.append(ic)}let head=mk('div','geno-guide-detail-head');head.append(mk('strong','',r.title),mk('span','geno-guide-status',statuses[r.status]));detail.append(head,mk('p','',r.detail));let a=mk('a','geno-guide-source',r.source);a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';detail.append(a);[...list.children].forEach(b=>b.classList.toggle('active',Number(b.dataset.rule)===i))}
 function draw(){list.replaceChildren();let hits=rules.map((r,i)=>({r,i})).filter(({r})=>(!ui.g||r.group===ui.g)&&(!ui.q||norm(r.title+' '+r.tags+' '+r.detail).includes(norm(ui.q))));count.textContent=hits.length+'개 표기';for(let {r,i} of hits){let b=mk('button','geno-guide-row');b.type='button';b.dataset.rule=i;let ic=svgIcon(r.icon);if(ic)b.append(ic);else b.append(mk('span','geno-guide-empty','—'));b.append(mk('span','',r.title));b.onclick=()=>display(i);list.append(b)}if(hits.length)display(hits.some(x=>x.i===ui.index)?ui.index:hits[0].i);else{detail.replaceChildren();list.append(mk('span','geno-guide-count','검색 결과 없음'))}}
 q.oninput=()=>{ui.q=q.value;draw()};category.onchange=()=>{ui.g=category.value;draw()};draw();
}
