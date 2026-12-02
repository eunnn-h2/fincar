import fs from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const models=JSON.parse(await fs.readFile(new URL('.finance-research/naver-model-candidates.json',root),'utf8'));
function extract(html){
  const marker='window.naver.search.ext.car_kb.props = ';
  const offset=html.indexOf(marker);
  if(offset<0)return null;
  const start=offset+marker.length;
  let depth=0,quoted=false,escaped=false;
  for(let i=start;i<html.length;i++){
    const c=html[i];
    if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;}
    else if(c==='"')quoted=true;
    else if(c==='{')depth++;
    else if(c==='}'&&--depth===0)return JSON.parse(html.slice(start,i+1));
  }
  return null;
}
const normalize=value=>value.normalize('NFKC').toLowerCase().replaceAll('메르세데스-벤츠','벤츠').replaceAll('르노코리아','르노').replaceAll('e-트론','e-tron').replace(/[\s._-]/g,'');
const output=[];
for(const model of models.filter(m=>!m.groups.length)){
  await new Promise(resolve=>setTimeout(resolve,4000));
  const url=new URL('https://search.naver.com/search.naver');
  url.search=new URLSearchParams({where:'nexearch',query:`${model.brand} ${model.car}`}).toString();
  const response=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(20000)});
  if(response.status===403||response.status===429)throw Error('Search request limit: stopped immediately; existing vehicle map preserved.');
  if(!response.ok)throw Error(`HTTP ${response.status}`);
  const props=extract(await response.text());
  const header=props?.homeData?.header;
  const grades=props?.homeData?.result?.basicInfo?.grades||[];
  const exact=header&&normalize(header.autoName)===normalize(`${model.brand} ${model.car}`);
  output.push({...model,sourceUrl:url.href,header,grades,exactModelMatch:!!exact});
  console.log(`${model.brand} ${model.car}: ${header?.autoName||'not listed'}, exact=${!!exact}`);
}
await fs.writeFile(new URL('.finance-research/naver-missing-models.json',root),JSON.stringify(output,null,2));
