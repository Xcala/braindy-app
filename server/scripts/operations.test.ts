import test from 'node:test';
import assert from 'node:assert/strict';
import {group,initial,layout,readUsage} from '../../web/src/costs/operations.js';
const d={...initial,brand:'A & B',headline:'Texto <nuevo>',lines:'Uno\nDos',contact:'Cierre'};
const measure=(s:string)=>s.length*20;
test('SVG escapes content and exports exact sizes',()=>{
  for(const size of ['1080x1350','1080x1080','1080x1920']){
    const svg=layout({...d,size},measure);
    assert.match(svg,/A &amp; B/);
    assert.match(svg,/&lt;nuevo&gt;/);
    assert.ok(svg.includes('height="'+size.slice(5)+'"'));
  }
});
test('blocks contrast, overflow, missing fields and injection',()=>{
  for(const x of [{paper:d.ink},{lines:'a'.repeat(100)},{contact:''},{font:'"><script>'},{size:'1x1'},{ink:'red'}])
    assert.throws(()=>layout({...d,...x},measure));
});
test('split attributable costs without counting them twice',()=>{
  const r={brandId:'a',model:'m',project:'C--braindy-app',source:'claude-code',input:1,output:2,cacheRead:4,cacheWrite1h:0,cacheWrite5m:0,usd:2};
  const list=group([r,r,{...r,requestId:'id'},{...r,project:''}]);
  assert.equal(list.length,3);
  assert.equal(list[0].tokens,14);
  assert.equal(list.reduce((s,x)=>s+x.usd,0),8);
});
test('accept local measurements, prefer provider, reject duplicates',()=>{
  const x={brand:'x',request:'r',role:'creator',runId:'1',provider:'chatgpt',local:{input:3,output:2}};
  assert.equal(readUsage(JSON.stringify({registros:[x]}))[0].input,3);
  assert.equal(readUsage(JSON.stringify({usage:{...x,tokens:{input:9,output:1}}}))[0].input,9);
  assert.throws(()=>readUsage(JSON.stringify({registros:[x,x]})));
});
