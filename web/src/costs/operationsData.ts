export type Row={brandId:string|null;requestId?:string|null;project?:string;model:string;source:string;
  input:number;output:number;cacheRead:number;cacheWrite5m:number;cacheWrite1h:number;usd:number};
export function group(rows:Row[]){
  const groups=new Map<string,{area:string;brand:string;request:string;model:string;source:string;tokens:number;usd:number}>();
  for(const r of rows){
    const area=r.requestId?'Producción':/(^|-)braindy-app(-|$)/i.test(r.project??'')?'Desarrollo estimado':'Sin clasificar';
    const brand=r.brandId||'—',request=r.requestId||'—';
    const key=JSON.stringify([area,brand,request,r.model,r.source]);
    const item=groups.get(key)??{area,brand,request,model:r.model,source:r.source,tokens:0,usd:0};
    item.tokens+=r.input+r.output+r.cacheRead+r.cacheWrite1h+r.cacheWrite5m;
    item.usd+=r.usd;
    groups.set(key,item);
  }
  return [...groups.values()].sort((a,b)=>b.usd-a.usd);
}

export function readUsage(raw:string){
  if(raw.length>5000000) throw Error();
  let entries:unknown[];
  try{const parsed=JSON.parse(raw);entries=parsed.registros??[parsed];}
  catch{entries=raw.trim().split('\n').map(line=>JSON.parse(line));}
  if(!Array.isArray(entries)||!entries.length) throw Error();
  const seen=new Set<string>();
  const out:Row[]=[];
  for(const entry of entries){
    const x=(entry as {usage?:unknown})?.usage??entry;
    if(!x||typeof x!=='object'||!('provider' in x))continue;
    const a=x as Record<string,unknown>;
    if(a.provider!=='chatgpt'||a.reused)continue;
    const u=(a.tokens??a.local) as Record<string,number>;
    if(![a.brand,a.request,a.role,a.runId].every(s=>typeof s==='string'&&s.length>0)||
      !u||![u.input,u.output].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error();
    const key=JSON.stringify([a.runId,a.role]);
    if(seen.has(key))throw Error();
    seen.add(key);
    out.push({brandId:String(a.brand),requestId:String(a.request),model:String(a.role),source:a.tokens?'ChatGPT':'Texto local',
      input:u.input,output:u.output,cacheRead:0,cacheWrite1h:0,cacheWrite5m:0,usd:0});
  }
  if(!out.length)throw Error();
  return out;
}

export const initial={brand:'',headline:'',lines:'',contact:'',ink:'#012F51',paper:'#ffffff',size:'1080x1350',font:'Montserrat'};
export type Design=typeof initial;
export function layout(d:Design,measure:(s:string,size:number)=>number){
  const height=Number(d.size.split('x')[1]);
  if(!['1080x1350','1080x1080','1080x1920'].includes(d.size)||
     !['Montserrat','Arial','Georgia'].includes(d.font))throw Error('Formato incorrecto');
  function luminance(c:string){
    if(!/^#[a-f0-9]{6}$/i.test(c))throw Error('Color incorrecto');
    return [1,3,5].reduce((sum,i,k)=>{
      const n=parseInt(c.slice(i,i+2),16)/255;
      return sum+[.2126,.7152,.0722][k]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
    },.05);
  }
  const ratio=luminance(d.ink)/luminance(d.paper);
  if(Math.max(ratio,1/ratio)<4.5)throw Error('Aumenta el contraste entre texto y fondo');
  const lines=d.lines.trim().split('\n'),title=d.headline.trim().split('\n');
  if(title.length>3||lines.length>6)throw Error('Usa hasta tres líneas de título y seis de contenido');
  const rows=[{s:d.brand,y:100,size:38},...title.map((s,i)=>({s,y:245+i*86,size:76})),
    ...lines.map((s,i)=>({s,y:290+title.length*86+i*84,size:44})),{s:d.contact,y:height-86,size:40}];
  if(rows.some(r=>!r.s.trim()||/[\u0000-\u001f]/.test(r.s)))throw Error('Completa los campos sin líneas vacías');
  if(rows.some(r=>measure(r.s,r.size)>920))throw Error('Texto fuera del margen. Divide la línea o acórtala');
  if(rows.at(-2)!.y>height-210)throw Error('Falta espacio. Elige un formato más alto');
  const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="'+height+'" viewBox="0 0 1080 '+height+'">'+
    '<rect width="100%" height="100%" fill="'+d.paper+'"/><g fill="'+d.ink+'" font-family="'+d.font+'" font-weight="700">'+
    rows.map(r=>'<text x="80" y="'+r.y+'" font-size="'+r.size+'">'+escape(r.s)+'</text>').join('')+
    '<path stroke="'+d.ink+'" stroke-width="3" d="M80 139H1000 M80 '+(height-154)+'H1000"/></g></svg>';
}
