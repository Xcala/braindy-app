import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { selected, roles, specialties, parseAdvice, type Turn } from '../src/worker/relay.js';
import { pilot, args } from '../src/worker/pilot.js';
import { buildPrompt, type Job } from '../src/worker/prompt.js';

const j:Job = {brandId:'a',brandName:'A',requestId:'b',category:'design',title:'Tarifa',text:'private-text',
  publish:false,folder:'out',cwd:'here',files:[],workspaces:{},dueDate:null,reason:'new',steps:[],comments:[],versions:[]};
function fixture(t:TestContext, mode='ok') {
  const home = mkdtempSync(join(tmpdir(),'relay-'));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  const calls:Turn[] = [];
  const run = (job=j,ctx='context')=>pilot(job,home,join(home,'log'),ctx,async()=>{},team=>buildPrompt(job,team),async turn=>{
    calls.push(turn);
    const result = turn.role==='builder' ? 'RESULTADO: listo' : JSON.stringify({
      decision:mode==='block' && turn.role==='marketer'?'block':'pass',brief:turn.role,check:'check',
    });
    return JSON.stringify({code:mode==='limit'?1:0,reply:JSON.stringify({
      result:mode==='bad'?'invalid':result,usage:{input_tokens:mode==='budget'?25000:42,output_tokens:10},
    })});
  });
  return {calls,run,log:()=>readFileSync(join(home,'pilot','usage.jsonl'),'utf8')};
}
test('off by default, exact scope, legacy prompt',()=>{
  assert.ok(!selected(j) && !selected(j,'a/*') && selected(j,'a/b'));
  assert.match(buildPrompt(j),/cuatro Brains/);
  assert.match(specialties({...j,title:'Video motion web fotografía editorial 3D'}).creator,/video.*motion.*UI.*editorial.*fotografía.*3D/);
  assert.throws(()=>parseAdvice('{"decision":"pass"}'));
});
test('independent contexts, guarded handoff, QA, usage and duplicate protection',async t=>{
  const f=fixture(t);
  assert.equal(await f.run(),'RESULTADO: listo');
  assert.deepEqual(f.calls.map(c=>c.role),roles);
  for (const [i,c] of f.calls.slice(0,3).entries()) {
    assert.deepEqual(Object.keys(JSON.parse(c.input).team),roles.slice(0,i));
    assert.equal(c.turns,1);
    assert.ok(args(c).includes('--strict-mcp-config'));
  }
  assert.match(f.calls[3].input,/braindy_quality_report/);
  assert.doesNotMatch(f.calls[3].input,/cuatro Brains/);
  await assert.rejects(f.run());
  assert.equal(f.calls.length,4);
  assert.doesNotMatch(f.log(),/private-text/);
  assert.match(f.log(),/duplicate/);
});
for(const [mode,n] of [['block',2],['budget',1],['bad',1],['limit',1]] as const)
  test('stop without retries: '+mode,async t=>{
    const f=fixture(t,mode);
    await assert.rejects(f.run());
    assert.equal(f.calls.length,n);
  });
test('oversize never sent',async t=>{
  const f=fixture(t);
  await assert.rejects(f.run({...j,text:'a'.repeat(10000)}));
  assert.equal(f.calls.length,0);
});
const change={...j,reason:'changes',comments:[{kind:'comment',text:'Aumentar el logo un 10%'}],
  versions:[{n:1,state:'changes',note:''}]};
test('logo resize reuses strategy only',async t=>{
  const f=fixture(t);
  await f.run(); await f.run(change);
  assert.deepEqual(f.calls.slice(4).map(c=>c.role),['creator','builder']);
  assert.match(f.calls.at(-1)!.input,/10%/);
});
test('new evidence, brand or context invalidates reuse',async t=>{
  const f=fixture(t);
  await f.run(); await f.run(change,'updated'); await f.run({...change,brandId:'other'});
  await f.run({...change,files:['new.pdf']});
  assert.equal(f.calls.length,16);
});
test('identity remains visible even with long history and new strategic work stays isolated',async t=>{
  const f=fixture(t);
  await f.run(j,'History: '+'x'.repeat(5000)+'\nTypography: Example\nColors: #abc');
  const shared=JSON.parse(f.calls[0].input);
  assert.match(shared.brandContext,/Typography: Example/);
  assert.match(shared.brandContext,/Colors: #abc/);
  assert.equal(shared.brandContext.length,2400);
  assert.ok(f.calls.slice(0,3).every(c=>args(c).includes('--tools') && !args(c).includes('bypassPermissions')));
});
test('extra instructions force reanalysis',async t=>{
  const f=fixture(t);
  await f.run();
  await f.run({...change,comments:[{kind:'comment',text:'Aumentar el logo un 10% y cambiar el precio'}]});
  assert.equal(f.calls.length,8);
});

import { chatgptDraft } from '../src/worker/chatgpt.js';
test('hosted draft cannot publish, cross requests or accept stale turns',async()=>{
  let calls=0;
  const bad=async()=>{calls++;return {id:'stale',text:'x'};};
  await assert.rejects(chatgptDraft({...j,publish:true},'',bad,'a/b',()=>{}));
  await assert.rejects(chatgptDraft(j,'',bad,'a/c',()=>{}));
  assert.equal(calls,0);
  await assert.rejects(chatgptDraft(j,'',bad,'a/b',()=>{}));
  assert.equal(calls,1);
});
test('hosted transport, missing tokens stay unknown and budget stops further work',async()=>{
  const events:object[]=[];
  const reply=async(t:{id:string;role:string})=>({id:t.id,text:t.role==='builder'?'local draft':
    JSON.stringify({decision:'pass',brief:t.role,check:'ok'})});
  const out=await chatgptDraft(j,'',reply,'a/b',e=>events.push(e));
  assert.equal(out.draft,'local draft');
  assert.equal(events.length,4);
  assert.ok(events.every(e=>Reflect.get(e,'tokens')===null));
  await assert.rejects(chatgptDraft(j,'',async t=>({...await reply(t),tokens:{input:99,output:4}}),'a/b',()=>{},50),/budget/);
});
import { compact, meter } from '../src/worker/contextMeter.js';
test('routing preserves the brief, comments and exclusions and deduplicates rules',()=>{
  const turn:Turn={role:'marketer',system:'Test. El JSON',specialty:'copy',turns:1,
    input:JSON.stringify({brief:'Brief',brandContext:'Avoid: X\nAvoid: X\nTypography: Y\nVoice: Z',
      team:{},comments:[{text:'Cambiar'}]})};
  const packet=JSON.parse(compact(turn).input);
  assert.deepEqual(packet.context,['Avoid: X','Voice: Z']);
  assert.equal(packet.comments[0].text,'Cambiar');
  assert.equal(packet.brief,'Brief');
});
test('wrong vocabulary fails closed',()=>assert.throws(()=>meter(new URL(import.meta.url).pathname),/invalid o200k/));
test('o200k examples',{skip:!process.env.BRAINDY_O200K},()=>{
  const count=meter(process.env.BRAINDY_O200K!);
  assert.deepEqual(['','hello world','antidisestablishmentarianism','お誕生日おめでとう','2 + 2 = 4'].map(count),[0,2,6,8,7]);
});
import {memory,smallEdit} from '../src/worker/savings.js';
test('small edits preserve QA, additional instructions and files force full flow',()=>{
  assert.ok(smallEdit(change));
  assert.ok(smallEdit({...change,comments:[{kind:'comment',text:'Centrar el titular'}]}));
  assert.ok(!smallEdit({...change,comments:change.comments.concat(change.comments)}));
  assert.ok(!smallEdit({...change,files:['new']}));
  assert.match(buildPrompt(change,undefined,true),/Solo ejecuta Creator y Builder/);
  assert.match(buildPrompt(change,undefined,true),/braindy_quality_report/);
});
test('brand and revision isolation',t=>{
  const root=mkdtempSync(join(tmpdir(),'brain-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const m=memory(root,'a','one');
  m.save('k',{decision:'pass',brief:'ok',check:'x'});
  assert.equal(memory(root,'a','one').recall('k')?.brief,'ok');
  assert.equal(memory(root,'b','one').recall('k'),undefined);
  assert.equal(memory(root,'a','two').recall('k'),undefined);
});
