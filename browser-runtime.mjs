import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
export function discoverBrowser(root,{env=process.env,platform=process.platform,exists=p=>{try{fs.accessSync(p,process.platform==='win32'?fs.constants.F_OK:fs.constants.X_OK);return fs.statSync(p).isFile()}catch{return false}},spawn=spawnSync}={}){
 if(env.GYO_CHROME)return exists(env.GYO_CHROME)?env.GYO_CHROME:undefined;
 const pt=platform==='win32'?path.win32:path.posix;
 const system=platform==='win32'?['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']:platform==='darwin'?['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Chromium.app/Contents/MacOS/Chromium']:['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/chromium-browser'];
 let found=system.find(exists);if(found&&platform!=='linux')return found;
 const python=env.GYO_PYTHON||(env.VIRTUAL_ENV&&exists(pt.join(env.VIRTUAL_ENV,platform==='win32'?'Scripts/python.exe':'bin/python'))?pt.join(env.VIRTUAL_ENV,platform==='win32'?'Scripts/python.exe':'bin/python'):platform==='win32'?'python':'python3');
 try{let r=spawn(python,[pt.join(root,'browser_path.py')],{encoding:'utf8',windowsHide:true,timeout:12000,maxBuffer:16000,env});let p=r.stdout?.trim();if(r.status===0&&p&&!/[\r\n]/.test(p)&&exists(p))return p}catch{}
 return found
}
