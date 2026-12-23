import {clinicalFindingFilter} from './clinical-spell-lexicon.mjs';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
/** Local-only service. A single queue keeps ordered JSON lines; no logging of text. */
export class SpellService {
  constructor({python=process.env.GYO_PYTHON||'python3',root=process.env.GYO_SPELL_ROOT||resolve(here,'../../Spellcheck_PoC')}={}){
    this.python=python;this.root=root;this.proc=null;this.queue=[];this.counter=0;
  }
  #start(){
    this.proc=spawn(this.python,[resolve(this.root,'spellcheck.py')],{stdio:['pipe','pipe','ignore'],windowsHide:true});
    const p=this.proc;
    createInterface({input:p.stdout,crlfDelay:Infinity}).on('line',line=>{
      const item=this.queue.shift();if(!item)return;
      clearTimeout(item.timer);
      try{const out=JSON.parse(line);if(out.revision!==item.token)throw Error('Worker revision mismatch');
      if(out.error)throw Error('Spellcheck worker rejected request');out.revision=item.revision;if(Array.isArray(out.findings))out.findings=clinicalFindingFilter(out.findings);item.resolve(out)}catch(e){item.reject(e)}
    });
    p.on('error',()=>this.#fail(p));p.on('exit',()=>this.#fail(p));p.stdin.on('error',()=>this.#fail(p));
  }
  #fail(p){if(this.proc!==p)return;this.proc=null;for(const x of this.queue.splice(0)){clearTimeout(x.timer);x.reject(Error('Local spellcheck worker unavailable'))}try{p.kill()}catch{}}
  #input(q){
    if(!q||typeof q.text!=='string'||q.text.length>100000)throw Error('Invalid text');
    if(typeof q.revision!=='string'&&typeof q.revision!=='number')throw Error('Missing revision');
    let o={text:q.text,revision:q.revision,composing:!!q.composing,suggest:!!q.suggest};
    for(const name of ['allow','ignore','terms']){const a=q[name]??[];if(!Array.isArray(a)||a.length>2000||a.some(x=>typeof x!=='string'||x.length>128))throw Error('Invalid dictionary');o[name]=a}
    o.language=['ko','en_US','auto'].includes(q.language)?q.language:'auto';o.reset_whitespace=q.reset_whitespace!==false;return o;
  }
  async check(q){
    q=this.#input(q);if(q.composing)return {revision:q.revision,skipped_composing:true,findings:[]};
    if(!this.proc)this.#start();if(this.queue.length>50)throw Error('Busy');
    const p=this.proc,token=++this.counter;
    return new Promise((resolve,reject)=>{const timer=setTimeout(()=>this.#fail(p),12000);this.queue.push({resolve,reject,timer,token,revision:q.revision});p.stdin.write(JSON.stringify({...q,revision:token})+'\n')});
  }
  async spacing(q){
    q=this.#input(q);if(q.composing)return {revision:q.revision,skipped_composing:true,findings:[]};
    // Heavy Kiwi never remains resident. One request, one child process.
    if(this.spacingBusy)throw Error('Spacing check already running');this.spacingBusy=true;
    try{return await new Promise((resolvePromise,reject)=>{
      const p=spawn(this.python,[resolve(this.root,'spacing.py')],{stdio:['pipe','pipe','ignore'],windowsHide:true});
      let s='',done=false;const finish=(error,val)=>{if(done)return;done=true;clearTimeout(timer);error?reject(error):resolvePromise(val)};
      const timer=setTimeout(()=>{p.kill();finish(Error('Spacing check timed out'))},30000);
      p.stdout.setEncoding('utf8');p.stdout.on('data',x=>{s+=x;if(s.length>5e6){p.kill();finish(Error('Response too large'))}});
      p.stdin.on('error',()=>finish(Error('Worker unavailable')));p.on('error',()=>finish(Error('Worker unavailable')));
      p.on('close',code=>{try{if(code)throw Error('Spacing worker unavailable');const out=JSON.parse(s);if(out.revision!==q.revision)throw Error('Worker revision mismatch');finish(null,out)}catch(e){finish(e)}});
      p.stdin.end(JSON.stringify(q));
    })}finally{this.spacingBusy=false}
  }
  close(){if(this.proc)this.#fail(this.proc)}
}
export function installSpellRoutes(service){
  return async (req,res)=>{
    const route=req.url?.split('?')[0];if(!['/api/spellcheck','/api/spacing'].includes(route))return false;
    res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
    // Caller must bind to 127.0.0.1 or ::1. Reject cross-origin browser requests.
    const host=req.headers.host||'';
    const origin=req.headers.origin;
    if(req.method!=='POST'||!(/^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/.test(host))||(origin&&origin!=='http://'+host)||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)){
      res.statusCode=403;res.end(JSON.stringify({error:'Local requests only'}));return true;
    }
    try{let b='';req.setEncoding('utf8');for await(const c of req){b+=c;if(Buffer.byteLength(b)>950000)throw Error('Request too large')}
      const q=JSON.parse(b),data=route==='/api/spacing'?await service.spacing(q):await service.check(q);
      res.end(JSON.stringify(data))
    }catch(e){res.statusCode=400;res.end(JSON.stringify({error:'Local spellcheck unavailable or invalid request'}))}
    return true;
  }
}
