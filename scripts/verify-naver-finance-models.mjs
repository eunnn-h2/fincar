import fs from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const catalog=JSON.parse(await fs.readFile(new URL('data/naver-finance-catalog.json',root),'utf8'));
const day=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'});
const cache=new URL(`.finance-research/verified-models/${day}/`,root);
await fs.mkdir(cache,{recursive:true});
const groups=[...new Map(catalog.models.flatMap(m=>m.groups).map(g=>[g.subSeriesId,g])).values()];
const output=[];
function walk(value,found){
  if(!value||typeof value!=='object')return;
  if(value.auto?.trim?.ncr_id)found.push(value.auto);
  for(const child of Object.values(value))walk(child,found);
}
for(let index=0;index<groups.length;index++){
  const group=groups[index];
  const file=new URL(`${group.subSeriesId}.json`,cache);
  let verified;
  try{verified=JSON.parse(await fs.readFile(file,'utf8'));}catch{}
  if(!verified){
    const trim=group.trims.find(t=>Number.isSafeInteger(t.autoPrice)&&t.autoPrice>1000000);
    if(!trim){verified={subSeriesNcrId:group.subSeriesId,status:'unpriced',sourceCarName:group.carName};}
    else{
      const params={payment_type:'installment',trim_ncr_id:trim.trimNcrId,optional_items_ord:[],contract_period:'24',initial_payment:{card_type:'credit',amount:1000000}};
      const url=`https://autofin-search.naver.com/estimate/${trim.trimNcrId}/list?autofin_query=${encodeURIComponent(JSON.stringify(params))}`;
      const response=await fetch(url,{signal:AbortSignal.timeout(25000)});
      if(response.status===403||response.status===429)throw Error(`Stopped on rate limit HTTP ${response.status}`);
      const html=await response.text();
      const decoded=[...html.matchAll(/self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)/g)].map(m=>JSON.parse(m[1])).join('');
      const autos=[];
      for(const line of decoded.split('\n')){try{walk(JSON.parse(line.slice(line.indexOf(':')+1)),autos);}catch{}}
      const auto=autos.find(a=>a.trim.ncr_id===trim.trimNcrId&&a.sub_series?.ncr_id===group.subSeriesId);
      verified=auto?{subSeriesNcrId:group.subSeriesId,seriesNcrId:auto.series.ncr_id,status:'verified',sourceCarName:group.carName,sourceUrl:url,referenceTrim:trim.trimNcrId,referencePrice:Number(auto.trim.price)}:{subSeriesNcrId:group.subSeriesId,status:'not-in-finance-source',httpStatus:response.status,sourceCarName:group.carName,sourceUrl:url};
    }
    await fs.writeFile(file,JSON.stringify(verified));
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  output.push(verified);
  if(index%10===0||index===groups.length-1)console.log(`${index+1}/${groups.length} ${verified.sourceCarName}: ${verified.status}`);
}
await fs.writeFile(new URL('.finance-research/naver-verified-models.json',root),JSON.stringify(output,null,2));
console.log(`Finance source confirmed ${output.filter(x=>x.status==='verified').length}/${groups.length} listed vehicle groups.`);
