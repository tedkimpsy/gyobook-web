export const contracts={665:{offset:44,stride:3,tail:[3,5],min:0,max:10000,gap:600},690:{offset:5,stride:2,tail:[2,3],min:30,max:970,gap:75}};
const round=Math.round, clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function decodeGroup(id,parts){
 const c=contracts[id]; if(!c)throw Error('unsupported native diagram');
 let tail=c.tail.find(t=>((parts.length-c.offset-t)%c.stride===0)); const n=(parts.length-c.offset-tail)/c.stride;
 if(n<2||n>8||!Number.isInteger(n))throw Error('unrecognized native group');
 const result=[];
 for(let i=0;i<n;i++){const j=c.offset+i*c.stride,d=parts[j],label=parts[j+c.stride-1];if(d.kind!==2||label.kind!==0)throw Error('invalid marker/label layer');
 const k=d.idx-(id===665?181000:451000);
 result.push({x:id===665?(k>=0&&k<=10000?k:round(i*10000/(n-1))):Math.floor(k/1001),y:id===665?0:k%1001,label:label.text,source:i});
 }
 validate(id,result);return result;
}
export function validate(id,rows){
 const c=contracts[id];if(!c||rows.length<2||rows.length>8)throw Error('2–8 markers');
 rows.forEach((r,i)=>{if(!Number.isInteger(r.x)||r.x<c.min||r.x>c.max||i&&r.x-rows[i-1].x<c.gap||id===690&&(!Number.isInteger(r.y)||r.y<90||r.y>880)||typeof r.label!=='string'||/[\r\n\t]/.test(r.label)||!Number.isInteger(r.source)||r.source<0||r.source>7)throw Error('invalid marker or label');});return rows;
}
export function patchTSV(id,rows){return validate(id,rows).map(r=>[r.x,r.y,r.source,r.label].join('\t')).join('\n')+'\n';}
export function addPoint(id,rows,label='새 항목'){
 const c=contracts[id];if(rows.length===8)throw Error('최대 8개');
 if(id===665){let start=0,largest=-1,k=0,x=0;for(let i=0;i<=rows.length;i++){let end=i<rows.length?rows[i].x:10000;if(end-start>largest){largest=end-start;k=i;x=Math.floor((start+end)/2)}start=end}let a=rows[Math.max(0,k-1)];return validate(id,[...rows.slice(0,k),{x,y:0,source:a.source,label:label==='새 항목'?'새 표지점':label},...rows.slice(k)])}
 let best=-1,x=0,k=0;
 for(let i=0;i<=rows.length;i++){const lo=i?rows[i-1].x+c.gap:c.min,hi=i===rows.length?c.max:rows[i].x-c.gap;if(hi-lo>=0&&hi-lo>best){best=hi-lo;x=round((lo+hi)/2);k=i;}}
 if(best<0)throw Error('공간 부족');
 const a=rows[Math.max(0,k-1)],b=rows[Math.min(k,rows.length-1)];
 return validate(id,[...rows.slice(0,k),{x,y:round((a.y+b.y)/2),source:a.source,label},...rows.slice(k)]);
}
export function removePoint(id,rows,index){return validate(id,rows.filter((_,i)=>i!==index));}
export function distribute(id,rows){const c=contracts[id];const lo=id===665?rows[0].x:c.min,hi=id===665?rows.at(-1).x:c.max;return validate(id,rows.map((r,i)=>({...r,x:round(lo+(hi-lo)*i/(rows.length-1)),...(id===665?{rawX:undefined}:{})})));}
export function curvePath(rows){validate(690,rows);const n=rows.length, rise=[],step=[],t=Array(n).fill(0);for(let i=0;i<n-1;i++){step[i]=rows[i+1].x-rows[i].x;rise[i]=(rows[i+1].y-rows[i].y)/step[i];}
 t[0]=rise[0];t[n-1]=rise[n-2];for(let i=1;i<n-1;i++)if(rise[i-1]*rise[i]>0){const w1=2*step[i]+step[i-1],w2=step[i]+2*step[i-1];t[i]=(w1+w2)/(w1/rise[i-1]+w2/rise[i]);}
 for(let i=0;i<n-1;i++){if(!rise[i]){t[i]=t[i+1]=0;continue;}const q=(t[i]/rise[i])**2+(t[i+1]/rise[i])**2;if(q>9){const k=3/Math.sqrt(q);t[i]*=k;t[i+1]*=k;}}
 let path='M '+rows[0].x+' '+rows[0].y;for(let i=0;i<n-1;i++){const a=rows[i],b=rows[i+1],dx=step[i]/3,lo=Math.min(a.y,b.y),hi=Math.max(a.y,b.y);path+=' C '+[round(a.x+dx),round(clamp(a.y+t[i]*dx,lo,hi)),round(b.x-dx),round(clamp(b.y-t[i+1]*dx,lo,hi)),b.x,b.y].join(' ');}return path;
}
