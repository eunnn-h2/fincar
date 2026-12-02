// Rebuild the complete site-to-Naver vehicle map from public car listings.
// This deliberately stops on request limits instead of bypassing them.
import fs from 'node:fs/promises';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
await fs.mkdir(new URL('.finance-research/',root),{recursive:true});
const source=await fs.readFile(new URL('js/script.js',root),'utf8');
const start=source.indexOf('const vehicleCatalog = ');
const end=source.indexOf('\n',source.indexOf('];',start)+2);
if(start<0||end<0)throw Error('Vehicle catalog was not found.');
const catalog=vm.runInNewContext(`${source.slice(start,end)}; vehicleCatalog`,{},{timeout:1000});
const site=catalog.map(brand=>({name:brand.name,cars:brand.cars.map(car=>({name:car.name,detailModels:car.detailModels||[]}))}));
await fs.writeFile(new URL('.finance-research/site-catalog.json',root),JSON.stringify(site));
const groups=[];
let complete=false;
for(let page=1;page<=50;page++){
  const response=await fetch(`https://car.naver.com/api/v2/vertical/all-promotion/special-sale?page=${page}&size=10`,{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error(`Public car listing HTTP ${response.status}; stopped.`);
  const data=(await response.json()).result;
  if(!Array.isArray(data?.items))throw Error('Invalid public car listing.');
  groups.push(...data.items);
  if(!data.hasNext){complete=true;break;}
  await new Promise(resolve=>setTimeout(resolve,500));
}
if(!complete)throw Error('Public car listing exceeded its expected page count.');
await fs.writeFile(new URL('.finance-research/naver-promotion-catalog.json',root),JSON.stringify(groups));
await import('./map-naver-finance.mjs');
await import('./collect-naver-finance-trims.mjs');
await import('./collect-naver-finance-missing.mjs');
await import('./verify-naver-finance-models.mjs');
await import('./build-naver-finance-config.mjs');
