import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {parseAdvice,type Advice} from './relay.js';
import type {Job} from './prompt.js';

export function smallEdit(j:Job){
  if(j.reason!=='changes'||!j.versions.length||j.files.length||j.source?.length||j.comments.length!==1) return false;
  const text=j.comments[0].text.trim();
  const note=j.versions.at(-1)?.note?.trim();
  if(note && note!==text) return false;
  return /^(?:aumentar|reducir) (?:el )?logo (?:un )?(?:[1-9]|[12]\d)%[.]?$/i.test(text)
    || /^(?:alinear|centrar) (?:el )?(?:titular|logo)(?: a la (?:derecha|izquierda))?[.]?$/i.test(text);
}

export function memory(root:string,brand:string,context:string){
  const dir=join(root,createHash('sha256').update(JSON.stringify([brand,context])).digest('hex'));
  const file=(k:string)=>join(dir,createHash('sha256').update(k).digest('hex')+'.json');
  return {
    recall(key:string){
      try{
        if(Date.now()-statSync(file(key)).mtimeMs>86400000) return;
        const v=parseAdvice(readFileSync(file(key),'utf8'));
        if(v.decision==='pass') return v;
      }catch{ return; }
    },
    save(key:string,v:Advice){
      if(v.decision!=='pass') return;
      mkdirSync(dir,{recursive:true,mode:0o700});
      writeFileSync(file(key),JSON.stringify(v),{mode:0o600});
    },
  };
}
