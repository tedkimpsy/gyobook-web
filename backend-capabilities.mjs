import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
// Only affects this process and its owned child browsers, never system font config.
export const portableOnly=process.env.GYO_PORTABLE==='1'||process.platform!=='win32';
export const nativeWindowsAllowed=!portableOnly;
export function backendChoice({native=false,portable=false}={}){return nativeWindowsAllowed&&native?'native-r545':portable?'portable':'unavailable'}
export function capability(choice){return choice!=='unavailable'}
const escapeXml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
if(process.platform==='linux'&&portableOnly&&!process.env.GYO_FONTCONFIG_LOCAL){
 const root=path.dirname(fileURLToPath(import.meta.url)),dir=fs.mkdtempSync(path.join(os.tmpdir(),'gyobook-fontconfig-')),cache=path.join(dir,'cache');fs.mkdirSync(cache);
 const prior=process.env.FONTCONFIG_FILE,base=prior&&path.isAbsolute(prior)&&fs.existsSync(prior)?prior:'/etc/fonts/fonts.conf';
 const config=path.join(dir,'fonts.conf');fs.writeFileSync(config,'<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd"><fontconfig><include ignore_missing="yes">'+escapeXml(base)+'</include><dir>'+escapeXml(path.join(root,'fonts'))+'</dir><cachedir>'+escapeXml(cache)+'</cachedir></fontconfig>');
 process.env.FONTCONFIG_FILE=config;process.env.GYO_FONTCONFIG_LOCAL='1';process.once('exit',()=>{try{fs.rmSync(dir,{recursive:true,force:true})}catch{}});
}
