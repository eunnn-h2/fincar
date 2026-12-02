// Refresh verified Naver rates. Discover vehicles first when the site's catalog changes.
// node scripts/discover-naver-finance.mjs && node scripts/sync-naver-finance.mjs
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root=new URL('../',import.meta.url);
const config=JSON.parse(await fs.readFile(new URL('data/naver-finance-vehicles.json',root),'utf8'));
if(config.version!==2)throw Error('Run discover-naver-finance.mjs to build the vehicle map.');
const endpoint='https://autofin-search.naver.com/graphql';
const resume=process.argv.includes('--resume');
const day=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'});
const cache=new URL(`.finance-research/quotes/${day}/`,root);
await fs.mkdir(cache,{recursive:true});
const identity=trim=>[trim.trimNcrId,trim.autoPrice,trim.seriesNcrId,trim.subSeriesNcrId].join('|');
const sourceTrims=[...new Map(config.models.flatMap(model=>model.sourceTrims).map(trim=>[identity(trim),trim])).values()];
for(const trim of sourceTrims){
  if(!/^car_\d+$/.test(trim.trimNcrId)||!/^car_\d+$/.test(trim.seriesNcrId)||!/^car_\d+$/.test(trim.subSeriesNcrId)||!Number.isSafeInteger(trim.autoPrice)||trim.autoPrice<=0)throw Error('Invalid verified vehicle mapping.');
}
const tasks=sourceTrims.flatMap(trim=>config.terms.flatMap(term=>config.downPaymentsManwon
  .filter(amount=>amount*10000<trim.autoPrice)
  .map(amount=>({key:`${identity(trim)}|${term}|${amount}`,trim,term,amount}))));
const batches=[];
for(let offset=0;offset<tasks.length;offset+=24)batches.push(tasks.slice(offset,offset+24));
const results=new Map();
let cursor=0,completed=0,stopped=false;
const order=rows=>rows.sort((a,b)=>a.rate-b.rate||a.code.localeCompare(b.code));
function normalizeRows(edges){
  if(!Array.isArray(edges))throw Error('Invalid Naver response: missing quote rows.');
  const companies=new Map();
  for(const {node}of edges){
    if(!node.companyName||!node.companyCode||typeof node.rate!=='number'||!Number.isFinite(node.rate)||node.rate<0||node.rate>100)throw Error('Invalid Naver interest rate.');
    const previous=companies.get(node.companyCode);
    if(!previous||node.rate>previous.rate)companies.set(node.companyCode,{name:node.companyName,code:node.companyCode,rate:node.rate,updatedAt:node.updateTime});
  }
  return order([...companies.values()]);
}
async function worker(){
  while(!stopped&&cursor<batches.length){
    const batch=batches[cursor++];
    const file=new URL(`${createHash('sha256').update(batch.map(task=>task.key).join('\n')).digest('hex')}.json`,cache);
    let rows;
    if(resume)try{rows=JSON.parse(await fs.readFile(file,'utf8'));}catch{}
    if(!rows){
      const fields=batch.map(({trim,term,amount},index)=>`q${index}:installments(findAllInstallmentsInput:{autoPrice:${trim.autoPrice},cardType:credit,contractPeriod:${term},initialPayment:${amount*10000},seriesNcrId:${JSON.stringify(trim.seriesNcrId)},subSeriesNcrId:${JSON.stringify(trim.subSeriesNcrId)}}){edges{node{companyName companyCode rate updateTime}}}`);
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:`query VerifiedVehicleRates {${fields.join('\n')}}`}),signal:AbortSignal.timeout(30000)});
      if(!response.ok){stopped=true;throw Error(`Naver HTTP ${response.status}; stopped without replacing existing rates.`);}
      const data=await response.json();
      if(data.errors){stopped=true;throw Error(`Naver query failed: ${JSON.stringify(data.errors).slice(0,350)}`);}
      rows=batch.map((task,index)=>normalizeRows(data.data?.[`q${index}`]?.edges));
      await fs.writeFile(file,JSON.stringify(rows));
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    if(rows.length!==batch.length)throw Error('Invalid cached quote batch.');
    batch.forEach((task,index)=>results.set(task.key,rows[index]));
    completed++;
    if((completed%50===0&&!resume)||completed===batches.length)console.log(`Verified ${completed}/${batches.length} batches (${results.size}/${tasks.length} quote conditions)`);
  }
}
try{await Promise.all([worker(),worker()]);}catch(error){stopped=true;throw error;}
if(results.size!==tasks.length)throw Error('Incomplete quote collection; existing rates were preserved.');

const payload={version:2,source:endpoint,fetchedAt:new Date().toISOString(),terms:config.terms,downPaymentsManwon:config.downPaymentsManwon,rateSets:{},models:{},vehicles:{}};
const pools=new Map();
function intern(rows){
  const text=JSON.stringify(rows);
  if(!pools.has(text)){
    const id=`r${pools.size}`;
    pools.set(text,id);
    payload.rateSets[id]=rows;
  }
  return pools.get(text);
}
function recordsFor(trim){
  const records={};
  for(const term of config.terms)for(const amount of config.downPaymentsManwon){
    const rows=results.get(`${identity(trim)}|${term}|${amount}`);
    if(rows)records[`${term}|${amount}`]=intern(rows);
  }
  return records;
}
for(const model of config.models){
  const records={};
  for(const term of config.terms)for(const amount of config.downPaymentsManwon){
    const companies=new Map();
    for(const trim of model.sourceTrims){
      const rows=results.get(`${identity(trim)}|${term}|${amount}`)||[];
      for(const row of rows){const previous=companies.get(row.code);if(!previous||row.rate>previous.rate)companies.set(row.code,row);}
    }
    records[`${term}|${amount}`]=intern(order([...companies.values()]));
  }
  const hasQuotes=Object.values(records).some(id=>payload.rateSets[id].length>0);
  payload.models[model.key]={scope:'model-maximum',status:hasQuotes?'available':'no-quoted-products',sourceTrimCount:model.sourceTrims.length,records};
}
for(const vehicle of config.vehicles){
  payload.vehicles[vehicle.key]=vehicle.scope==='exact-trim'
    ?{scope:vehicle.scope,modelKey:vehicle.modelKey,trimNcrId:vehicle.trimNcrId,autoPrice:vehicle.autoPrice,records:recordsFor(vehicle)}
    :{scope:vehicle.scope,modelKey:vehicle.modelKey};
}
payload.coverage={models:config.models.length,configurations:config.vehicles.length,exactTrims:config.vehicles.filter(v=>v.scope==='exact-trim').length,sourceTrims:sourceTrims.length,quoteConditions:tasks.length};
payload.coverage.noProductModels=Object.entries(payload.models).filter(([,model])=>model.status==='no-quoted-products').map(([key])=>key);
const page=new URL('index.html',root);
const html=await fs.readFile(page,'utf8');
const dataVersion=createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0,12);
const marker=/(src="js\/naver-finance-data\.js\?v=)[^"]+/;
if(!marker.test(html))throw Error('Naver data script tag was not found; existing rates were preserved.');
const temporary=new URL('js/naver-finance-data.js.tmp',root);
await fs.writeFile(temporary,`/* Verified Naver quote snapshots. Refresh with scripts/sync-naver-finance.mjs. */\nwindow.NaverFinanceData = ${JSON.stringify(payload).replace(/</g,'\\u003c')};\n`);
await fs.rename(temporary,new URL('js/naver-finance-data.js',root));
await fs.writeFile(page,html.replace(marker,`$1naver-${dataVersion}`));
console.log(`Saved ${payload.coverage.models} cars, ${payload.coverage.configurations} configurations, ${tasks.length} verified quote conditions, ${pools.size} distinct rate sets.`);
