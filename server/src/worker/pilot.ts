// Opt-in, native Claude binary only. No new provider, credentials, shell or permission grants.
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { parseAdvice, relay, type Turn, type Hooks } from './relay.js';
import type { Job } from './prompt.js';

export function args(t: Turn) {
  const common = ['-p','--output-format','json','--max-turns',String(t.turns),
    '--permission-mode','dontAsk','--disallowedTools','Agent,Task'];
  return t.role === 'builder'
    ? [...common,'--model','sonnet','--append-system-prompt',t.system]
    : [...common,'--model','sonnet','--safe-mode','--strict-mcp-config','--tools','','--system-prompt',t.system];
}

export function invoke(turn: Turn, cwd: string): Promise<string> {
  return new Promise((resolve,reject) => {
    const child = spawn('claude',args(turn),{
      cwd, shell:false, windowsHide:true, env:{...process.env, BRAINDY_UID:'autopilot',
        ...(turn.role === 'builder' ? {} : {CLAUDE_CODE_MAX_OUTPUT_TOKENS:'1000'})},
    });
    let data = '', stopped = false;
    const stop = () => { stopped = true; child.kill(); };
    const timer = setTimeout(stop, turn.role === 'builder' ? 45*60_000 : 90_000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',(s:string)=>{ if (!stopped) data += s; if (data.length > 2_000_000) stop(); });
    child.stderr.resume();
    child.once('error',()=>{clearTimeout(timer); reject(Error('launch'));});
    child.stdin.on('error',stop);
    child.once('close',code=>{
      clearTimeout(timer);
      if (stopped || (code !== 0 && !data)) reject(Error('stopped'));
      else resolve(JSON.stringify({code, reply:data}));
    });
    child.stdin.end(turn.input);
  });
}

export async function pilot(j: Job, home: string, log: string, context: string,
  step: Hooks['step'], build: Hooks['build'], exec = invoke) {
  const hash = (v:string)=>createHash('sha256').update(v).digest('hex');
  const dir = join(home,'pilot',hash(JSON.stringify([j.brandId,j.requestId])));
  mkdirSync(dir,{recursive:true,mode:0o700});
  const usage = join(home,'pilot','usage.jsonl');
  let inputTokens = 0;
  let current = 'init';
  const audit = (fields: Record<string,unknown>) => appendFileSync(usage, JSON.stringify({
    at:new Date().toISOString(), brand:j.brandId, request:j.requestId, role:current, ...fields,
  })+'\n',{mode:0o600});
  try {
    // One reservation per revision. A crash, quota error or duplicate watcher must never replay a delivery.
    const revision = hash(JSON.stringify([j.reason,j.title,j.text,j.comments,j.versions,j.files,j.source]));
    writeFileSync(join(dir,revision+'.lock'),new Date().toISOString(),{flag:'wx',mode:0o600});
    return await relay(j,context,{
      step:async (role,state,reused)=>{
        current = role;
        await step(role,state,reused);
        audit({state,reused:!!reused});
      },
      build,
      recall:key=>{
        const file = join(dir,key+'.json');
        try {
          if (Date.now()-statSync(file).mtimeMs < 24*3600_000) return parseAdvice(readFileSync(file,'utf8'));
        } catch { /* missing or invalid advice is a cache miss */ }
        return undefined;
      },
      save:(key,advice)=>writeFileSync(join(dir,key+'.json'),JSON.stringify(advice),{mode:0o600}),
      call:async t=>{
        const started = Date.now();
        const {code,reply} = JSON.parse(await exec(t,t.role==='builder'?j.cwd:dir));
        const r = JSON.parse(reply);
        const u = r.usage;
        const count = (n:unknown)=>typeof n==='number' && Number.isFinite(n) && n>=0 ? n : null;
        const input = count(u?.input_tokens), output = count(u?.output_tokens);
        const cacheRead = count(u?.cache_read_input_tokens), cacheWrite = count(u?.cache_creation_input_tokens);
        audit({specialty:t.specialty,ms:Date.now()-started,model:Object.keys(r.modelUsage??{}),
          session:r.session_id, input,output,cacheRead,cacheWrite,turns:r.num_turns,
          apiEquivalent:count(r.total_cost_usd),error:code!==0 || !!r.is_error});
        if (code!==0 || r.is_error || typeof r.result!=='string' || !r.result.trim()) throw Error('provider');
        if (t.role !== 'builder') {
          if (input===null || output===null) throw Error('unmetered');
          inputTokens += input + output + (cacheRead??0) + (cacheWrite??0);
          if (inputTokens>24000) throw Error('budget');
        }
        return r.result;
      },
    });
  } catch (e) {
    const reason = e instanceof Error && /^(oversize|blocked:\w+|advice|launch|stopped|provider|unmetered|budget)$/.test(e.message)
      ? e.message : (e as NodeJS.ErrnoException)?.code==='EEXIST' ? 'duplicate' : 'check';
    audit({state:'halt',reason});
    writeFileSync(log, current+' '+reason+'\n',{mode:0o600});
    throw Error('pilot stopped');
  }
}
