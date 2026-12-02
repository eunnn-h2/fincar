import fs from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const catalog=JSON.parse(await fs.readFile(new URL('data/naver-finance-catalog.json',root),'utf8'));
const verifiedModels=JSON.parse(await fs.readFile(new URL('.finance-research/naver-verified-models.json',root),'utf8'));
const verifiedById=new Map(verifiedModels.filter(m=>m.status==='verified').map(m=>[m.subSeriesNcrId,m]));
let missing=[];
try{missing=JSON.parse(await fs.readFile(new URL('.finance-research/naver-missing-models.json',root),'utf8'));}catch{}
const tokenKey=(value,{hybrid=false}={})=>{
  let s=value.normalize('NFKD').replace(/\p{M}/gu,'').normalize('NFC').toLowerCase().replaceAll('a/t','').replaceAll('a.t','')
    .replaceAll('단일트림','').replaceAll('자동','').replaceAll('2wd','')
    .replaceAll('awd','4wd').replaceAll('e-4wd','4wd').replaceAll('e-tron','etron')
    .replaceAll('e-트론','etron').replaceAll('전기','ev').replaceAll('패키지','')
    .replaceAll('플러스','plus').replaceAll('+','plus')
    .replace(/\bsmart\b/g,'스마트').replace(/\bmodern\b/g,'모던')
    .replace(/\bpremium\b/g,'프리미엄').replace(/\bexclusive\b/g,'익스클루시브')
    .replace(/\binspiration\b/g,'인스퍼레이션').replace(/\bflux\b/g,'플럭스')
    .replaceAll('에이치-픽','h-pick');
  if(hybrid)s=s.replaceAll('하이브리드','').replaceAll('hybrid','').replaceAll('hev','');
  return (s.match(/\d+(?:\.\d+)?|[a-z]+|[가-힣]+/g)||[]).map(token=>/^\d/.test(token)?String(Number(token)):token).sort().join('|');
};
const vehicles=[],unmatched=[],modelEntries=[];
for(const model of catalog.models){
  const supplement=missing.find(m=>m.brand===model.brand&&m.car===model.car&&(m.exactModelMatch ||
    (m.brand==='아우디'&&m.car==='A3'&&m.header?.autoName==='아우디 A3 세단') ||
    (m.brand==='테슬라'&&m.car==='모델Y L'&&m.header?.autoName==='테슬라 모델 Y'&&m.grades.some(g=>g.gradeName==='L AWD'))));
  const modelKey=[model.brand,model.car].join('|');
  const candidates=model.groups.flatMap(group=>{
    const verified=verifiedById.get(group.subSeriesId);
    if(!verified)return [];
    return group.trims.map(trim=>({...trim,subSeriesNcrId:group.subSeriesId,seriesNcrId:verified.seriesNcrId,sourceCarName:group.carName,
      autoPrice:trim.trimNcrId===verified.referenceTrim?verified.referencePrice:trim.autoPrice}));
  });
  if(supplement){
    for(const grade of supplement.grades.filter(g=>model.car!=='모델Y L'||g.gradeName==='L AWD'))for(const trim of grade.trims)candidates.push({
      trimNcrId:trim.trimNcrId,gradeNcrId:grade.gradeNcrId,gradeName:grade.gradeName,trimName:trim.trimName,
      autoPrice:trim.trimPrice.value*(trim.trimPrice.unit==='만원'?10000:1),
      subSeriesNcrId:supplement.header.subSeriesNcrId,seriesNcrId:supplement.header.seriesNcrId,
      sourceCarName:supplement.header.autoName,modelYear:Number(supplement.header.modelYear)
    });
  }
  // A car-level maximum uses only that car's publicly listed, priced trims.
  // This also covers site package names that Naver does not expose as separate trims.
  const sourceTrims=[...new Map(candidates.filter(c=>Number.isSafeInteger(c.autoPrice)&&c.autoPrice>0).map(c=>[c.trimNcrId,c])).values()];
  modelEntries.push({key:modelKey,sourceTrims});
  for(const detail of model.detailModels||[])for(const trim of detail.trims){
    const key=[model.brand,model.car,detail.name,trim].join('|');
    const options={hybrid:model.car.includes('하이브리드')};
    let wantedName=`${detail.name} ${trim}`;
    if(model.brand==='현대'&&['쏘나타','쏘나타 하이브리드'].includes(model.car)&&trim==='S')wantedName=`${detail.name} 에스`;
    if(model.car==='봉고3'){
      wantedName=wantedName.replace('LPG','').replaceAll('기본형','');
      if(!wantedName.includes('1.2톤'))wantedName=`1톤 ${wantedName}`;
      if(wantedName.includes('4WD'))wantedName=wantedName.replace('M/T','');
    }
    if(model.car==='포터2 일렉트릭')wantedName=wantedName.replace('180Ah','180.9Ah');
    if(model.car==='GV70'&&detail.name.includes('AWD'))wantedName=wantedName.replace('기본모델','');
    if(model.car.startsWith('스포티지')&&trim==='X-Line')wantedName=`${detail.name} 시그니처 X-Line`;
    const highRoof=trim.includes('하이루프');
    if(highRoof)wantedName=wantedName.replace('하이루프','');
    const wanted=tokenKey(wantedName,options);
    const matches=candidates.filter(c=>(!highRoof||c.sourceCarName.includes('하이루프'))&&tokenKey(`${c.gradeName} ${c.trimName}`,options)===wanted);
    matches.sort((a,b)=>(b.modelYear||0)-(a.modelYear||0));
    const newest=matches.filter(m=>m.modelYear===matches[0]?.modelYear);
    const distinct=[...new Map(newest.map(m=>[m.trimNcrId,m])).values()];
    if(distinct.length===1&&Number.isSafeInteger(distinct[0].autoPrice)&&distinct[0].autoPrice>0){
      vehicles.push({key,modelKey,scope:'exact-trim',...distinct[0]});
    }else{
      vehicles.push({key,modelKey,scope:'model-maximum'});
      unmatched.push({key,reason:distinct.length?'ambiguous-or-unpriced':'not-matched',candidates:candidates.map(c=>({id:c.trimNcrId,grade:c.gradeName,trim:c.trimName,year:c.modelYear,price:c.autoPrice}))});
    }
  }
}
await fs.writeFile(new URL('.finance-research/naver-config-candidates.json',root),JSON.stringify({vehicles,unmatched},null,2));
const config={version:2,terms:[3,6,12,24,36,48,60],downPaymentsManwon:[0,100,300,500,1000,2000],models:modelEntries,vehicles};
if(modelEntries.some(m=>!m.sourceTrims.length))throw Error('A car has no verified, priced Naver source. Existing config preserved.');
await fs.writeFile(new URL('data/naver-finance-vehicles.json',root),JSON.stringify(config,null,2)+'\n');
console.log(`Mapped ${modelEntries.length} cars / ${vehicles.length} site configurations. Exact trim mappings: ${vehicles.length-unmatched.length}; car-level maximum mappings: ${unmatched.length}.`);
