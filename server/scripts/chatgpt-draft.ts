// JSON lines over stdin/stdout for a ChatGPT host. An explicit snapshot only, never watches a queue.
import {join} from 'node:path';
import {homedir} from 'node:os';
import { createInterface } from 'node:readline';
import { chatgptDraft } from '../src/worker/chatgpt.js';
async function run(){
  process.env.BRAINDY_MEMORY_DIR ??= join(homedir(),'braindy-worker','chatgpt-memory');
  const lines=createInterface({input:process.stdin,terminal:false});
  const iter=lines[Symbol.asyncIterator]();
  async function read(){
    const line=await iter.next();
    if(line.done || line.value.length>100000) throw Error('missing input');
    return JSON.parse(line.value);
  }
  try {
    const {job,context}=await read();
    const out=await chatgptDraft(job,context,async turn=>{
      console.log(JSON.stringify({turn}));
      return read();
    },process.argv[2],entry=>console.log(JSON.stringify({usage:entry})));
    console.log(JSON.stringify(out));
  } finally { lines.close(); }
}
run().catch(()=>{console.error('Draft halted');process.exitCode=1;});
