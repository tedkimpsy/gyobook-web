export const palettes=[
 ["물안개",[0xafcfc2,0xb2c7d3,0x7194b3]],
 ["가을숲",[0x70aa82,0xf0ad61,0xce6667]],
 ["푸른 물결",[0xd8ebf2,0x8bb8d2,0x436ea1]],
 ["보랏빛 새벽",[0xe8ddf1,0xb8a0d1,0x745891]],
 ["먹구름",[0xe6e6e6,0xb1b1b1,0x6c6c6c]],
 ["A · 솔바람",[0xA7BEA7,0x73A7A4,0x517C97],[0xD4E3D2,0xC6DBE5,0xB6D1CB],0x355969],
 ["B · 볕 든 들판",[0x91A56F,0xE5A362,0xBA6E62],[0xDBE4C6,0xF2D2A9,0xEBC5B9],0x794B39],
 ["C · 꽃그늘",[0x78B2AC,0xA29BC7,0xAD7495],[0xCBE5DF,0xDED7EE,0xE5C7D8],0x604766],
 ["D · 모래 여울",[0x81A4AC,0xDDB16E,0x98738E],[0xD0E3E8,0xF0DFC2,0xDECBDD],0x674B60],
 ["금빛 바다",[0x34475e,0x5c8d8a,0xceaa68],[0xeaf2ee,0xe4ebf0,0xf1e8d5],0x34475e],
 ["사막길",[0xe8dfc9,0xc99a60,0x6f4d3b],[0xf2ead7,0xe6d4bf,0xd5c0a7],0x584031],
 ["이끼 바위",[0xa8c9b2,0x434953,0xa85a70],[0xe0ece4,0xeadde4,0xd5dce3],0x434953],
 ["해질녘 항구",[0xde8d51,0x60949b,0x36466b],[0xf4e1ce,0xd9e7ec,0xcbd7e3],0x36466b],
 ["들녘의 등불",[0x485676,0xd2a665,0x69465e],[0xe0e5ef,0xebdce6,0xf2e7d4],0x4c405e],
 ["장미 정원",[0x8d4d61,0xce9a67,0x5f8678],[0xeed8de,0xdce8e1,0xf3e6d2],0x654552],
];
// Color algorithm identical to native R545 GroupEdit::ContinuumPalette::color.
function fade(a,b,t){let c=0;for(const bit of [0,8,16])c|=Math.round((1-t)*((a>>bit)&255)+t*((b>>bit)&255))<<bit;return c;}
export function paletteColor(choice,part){if(choice<0||choice>=15||part<0||part>=38)throw Error('invalid palette');const [,c,fill]=palettes[choice];if(part<2)return c[part*2];const i=part-2,t=fill?(i<18?.5*i/18:.5+.5*(i-18)/17):(i+.5)/36;return t<.5?fade(c[0],c[1],t*2):fade(c[1],c[2],t*2-1);}
export function applyPalette(parts,choice){
 if(parts.length<53||parts[6].kind!==8||parts[7].kind!==8||parts.slice(8,44).some(p=>p.kind!==1))throw Error('not a native V30 gradient layer');
 const [,r,fill,ink]=palettes[choice]??[];if(!r)throw Error('unknown palette');
 const tail=(parts.length-44-3)%3===2?5:3,n=(parts.length-44-tail)/3;
 if(!Number.isInteger(n)||n<2||n>8)throw Error('invalid markers');
 const a=parts.map(p=>({...p}));for(let k=0;k<38;k++)a[6+k].bg=paletteColor(choice,k);
 a[1].bg=fill?fill[0]:0xeaf2ee;a[2].bg=fill?fill[1]:0xe4ebf0;
 for(let j=0;j<n;j++){const k=44+3*j, ring=a[k];if(ring.kind!==2||a[k+1].kind!==3||a[k+2].kind!==0)throw Error('invalid marker geometry');
 ring.fg=fill?ink:choice===4?0x424242:choice===2||choice===3?0x38504d:-1;
 if(tail===5){if(choice<2)ring.fg=choice===0?0x2c4645:0x3e3d31;if(Math.abs(ring.stroke-.58)<.001||Math.abs(ring.stroke-.83)<.001)ring.stroke=choice<2?.83:.58;}
 a[k+1].fg=fill?ink:0x899594;}
 for(let j=0;j<a.length;j++)if(a[j].kind===0)a[j].fg=fill?0x242c2b:j===a.length-1?0x47535a:0x121719;
 if(tail===5)for(let side=0;side<2;side++)a[a.length-5+side].bg=choice===8||choice===9?paletteColor(choice,side):a[1+side].bg;
 // Never rewrite the author's explanatory text; native UI adjusts only untouched stock guide.
 return a;
}
