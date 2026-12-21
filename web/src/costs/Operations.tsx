import {useMemo,useState} from 'react';
import {group,readUsage,initial,layout,type Row,type Design} from './operationsData';

function Ledger({rows}:{rows:Row[]}){
  const list=useMemo(()=>group(rows),[rows]);
  return <div style={{overflow:'auto',maxHeight:360}}>
    {['Desarrollo estimado','Producción','Sin clasificar'].map(area=>{
      const items=list.filter(x=>x.area===area);
      if(!items.length)return null;
      const tokens=items.reduce((n,x)=>n+x.tokens,0);
      const usd=items.reduce((n,x)=>n+x.usd,0);
      return <details key={area}><summary style={{cursor:'pointer',padding:8}}>{area} · {tokens.toLocaleString()} tokens {usd>0?' · US$ '+usd.toFixed(2)+' equiv.':''}</summary>
        <table style={{width:'100%',textAlign:'left'}}><thead><tr>{['Marca','Pedido','Modelo o rol','Origen','Tokens','USD equiv.'].map(x=><th key={x}>{x}</th>)}</tr></thead>
          <tbody>{items.map((x,i)=><tr key={i}><td>{x.brand}</td><td>{x.request}</td><td>{x.model}</td><td>{x.source}</td><td>{x.tokens.toLocaleString()}</td><td>{['api','claude-code'].includes(x.source)?x.usd.toFixed(4):'—'}</td></tr>)}</tbody></table></details>;
    })}
  </div>;
}

function Editor(){
  const [d,set]=useState<Design>(initial);
  const [error,fail]=useState('');
  const [svg,show]=useState('');
  const update=(next:Design)=>{set(next);show('');fail('');};
  async function check(){
    show('');fail('');
    try{
      const font='700 44px '+d.font;
      await document.fonts.load(font);
      const ctx=document.createElement('canvas').getContext('2d')!;
      show(layout(d,(s,n)=>{ctx.font='700 '+n+'px '+d.font;return ctx.measureText(s).width;}));
    }catch(e){fail(e instanceof Error?e.message:'Revisa la plantilla');}
  }
  const uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  const fields={brand:'Marca',headline:'Título',lines:'Contenido, una línea por dato',contact:'Cierre o contacto',ink:'Texto',paper:'Fondo'};
  return <div className="col g8">
    <p>Plantilla tipográfica local. Las plantillas JSON se guardan en tu dispositivo. Revisa la marca y el contenido antes de entregar.</p>
    <label>Cargar plantilla JSON <input type="file" accept=".json" onChange={async e=>{
      const f=e.target.files?.[0];if(!f)return;
      try{if(f.size>32000)throw Error();
        const obj=JSON.parse(await f.text());
        if(!Object.keys(initial).every(k=>typeof obj[k]==='string'))throw Error();
        update(Object.fromEntries(Object.keys(initial).map(k=>[k,obj[k]])) as Design);
      }catch{fail('Plantilla no válida');}
    }}/></label>
    {(Object.keys(fields) as (keyof typeof fields)[]).map(k=><label key={k}>{fields[k]}{' '}
      {k==='lines'||k==='headline'?<textarea className="input" rows={3} value={d[k]} onChange={e=>update({...d,[k]:e.target.value})}/>:
      <input className="input" type={k==='paper'||k==='ink'?'color':'text'} value={d[k]} onChange={e=>update({...d,[k]:e.target.value})}/>}</label>)}
    {(['size','font'] as const).map(k=><label key={k}>{k==='size'?'Formato':'Fuente'} <select className="input" value={d[k]} onChange={e=>update({...d,[k]:e.target.value})}>
      {(k==='size'?['1080x1350','1080x1080','1080x1920']:['Montserrat','Arial','Georgia']).map(v=><option key={v}>{v}</option>)}</select></label>)}
    <button className="btn" onClick={check}>Validar y previsualizar</button>
    {error&&<p role="alert">{error}</p>}
    {svg&&<><img style={{width:'100%',maxWidth:380}} src={uri} alt="Borrador"/>
      <a download="plantilla.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(d))}>Guardar plantilla</a>
      <a download="arte.svg" href={uri}>Descargar SVG editable</a></>}
  </div>;
}

export function Operations({rows}:{rows?:Row[]}){
  const [extra,set]=useState<Row[]|null>(null);
  const [open,toggle]=useState(false);
  return <div className="card col g8">
    <details><summary style={{cursor:'pointer'}}>Consumo por actividad y pedido</summary>
      <p>El desarrollo se estima por la carpeta braindy-app. Los pedidos identificados tienen prioridad. El equivalente API incluye caché y puede diferir del cobro.</p>
      {rows?.length?<Ledger rows={rows}/>:<p>Sin registros disponibles en el periodo.</p>}
      <label>Comparar registro local de ChatGPT (JSON o JSONL, periodo del archivo) <input type="file" accept=".json,.jsonl" onChange={async e=>{
        const f=e.target.files?.[0];if(!f)return;
        try{if(f.size>5000000)throw Error();set(readUsage(await f.text()));}catch{set([]);}
      }}/></label>
      {extra&&(extra.length?<Ledger rows={extra}/>:<p role="alert">Registro inválido, duplicado o sin medición.</p>)}
      <small>El texto local excluye herramientas y razonamiento. Los archivos se procesan solo en este navegador.</small>
    </details>
    <details onToggle={e=>{if(e.currentTarget.open)toggle(true);}}><summary style={{cursor:'pointer'}}>Plantillas editables sin IA</summary>{open&&<Editor/>}</details>
  </div>;
}
