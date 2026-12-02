import fs from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const models = JSON.parse(await fs.readFile(new URL('.finance-research/naver-model-candidates.json', root), 'utf8'));
const day=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'});
const cache = new URL(`.finance-research/trims/${day}/`, root);
await fs.mkdir(cache, { recursive: true });
const groups = [...new Map(models.flatMap(model=>model.groups).map(group=>[group.subSeriesId,group])).values()];
for (let index=0;index<groups.length;index++) {
  const group=groups[index];
  const file=new URL(`${group.subSeriesId}.json`,cache);
  let trims;
  try { trims=JSON.parse(await fs.readFile(file,'utf8')); } catch {}
  if (!trims) {
    trims=[];
    for(let page=1;page<=30;page++) {
      const url=`https://car.naver.com/api/v2/vertical/all-promotion/special-sale/${group.subSeriesId}/trims?page=${page}&size=10`;
      const response=await fetch(url,{signal:AbortSignal.timeout(20000)});
      if(!response.ok) throw new Error(`Stopped on HTTP ${response.status}: ${url}`);
      const data=(await response.json()).result;
      if(!Array.isArray(data?.items)) throw new Error('Invalid public trim list.');
      trims.push(...data.items);
      if(!data.hasNext) break;
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    trims=trims.map(trim=>({trimNcrId:trim.trimId,gradeNcrId:trim.gradeId,gradeName:trim.gradeName,trimName:trim.trimName,modelYear:trim.modelYear,autoPrice:trim.basePrice?.value*(trim.basePrice?.unit==='만원'?10000:1)}));
    await fs.writeFile(file,JSON.stringify(trims));
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  group.trims=trims;
  if(index%5===0 || index===groups.length-1) console.log(`${index+1}/${groups.length} ${group.carName}: ${trims.length} trims`);
}
const byId=new Map(groups.map(group=>[group.subSeriesId,group]));
for(const model of models) model.groups=model.groups.map(group=>byId.get(group.subSeriesId));
await fs.writeFile(new URL('data/naver-finance-catalog.json',root),JSON.stringify({fetchedAt:new Date().toISOString(),models},null,2)+'\n');
console.log(`Collected ${groups.reduce((n,g)=>n+g.trims.length,0)} public trim records.`);
