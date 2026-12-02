import fs from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const catalog = JSON.parse(await fs.readFile(new URL('.finance-research/site-catalog.json', root), 'utf8'));
const groups = JSON.parse(await fs.readFile(new URL('.finance-research/naver-promotion-catalog.json', root), 'utf8'));
const normalize = value => value.normalize('NFKC').toLowerCase()
  .replaceAll('메르세데스-벤츠', '벤츠').replaceAll('르노코리아', '르노')
  .replaceAll('쌍용', 'kgm').replace(/[\s._-]/g, '');
const aliases = {
  '팰리세이드': ['팰리세이드', '팰리세이드 하이루프'],
  '팰리세이드 하이브리드': ['팰리세이드 하이브리드', '팰리세이드 하이브리드 하이루프'],
  '카니발': ['카니발', '카니발 하이루프'], '카니발 하이브리드': ['카니발 하이브리드', '카니발 하이루프 하이브리드'],
  'i4': ['i4', 'i4 M'], 'i5': ['i5', 'i5 M'], 'i7': ['i7', 'i7 M'],
  '렉스턴 뉴 아레나': ['렉스턴'], '트랙스 크로스오버': ['트랙스'],
  '포터2': ['포터'], '포터2 일렉트릭': ['포터 일렉트릭'], '봉고3': ['봉고'],
  '아르카나 하이브리드': ['아르카나 하이브리드 E-Tech'],
  '2시리즈': ['2시리즈 그란쿠페', '2시리즈 액티브 투어러'],
  'A클래스 해치백': ['A클래스'], 'C클래스 아방가르드': ['C클래스'],
  'E클래스 아방가르드': ['E클래스'], 'E클래스 익스클루시브': ['E클래스'],
  'AMG SL 로드스터': ['AMG SL'],
  'AMG GT 43 쿠페': ['AMG GT', 'AMG GT 4도어 쿠페'],
  'AMG GT 55 쿠페': ['AMG GT'], 'AMG GT 63 S E 쿠페': ['AMG GT E 퍼포먼스'],
  'CLE AMG 카브리올레': ['CLE 카브리올레', 'AMG CLE 카브리올레'], 'CLE AMG 쿠페': ['CLE', 'AMG CLE'],
  '마이바흐 SL 모노그램 시리즈': ['마이바흐 SL'], '마이바흐 EQS': ['마이바흐 EQS SUV'],
  'XC40 하이브리드': ['XC40'], 'XC60 하이브리드': ['XC60 플러그인 하이브리드'],
  'XC90 하이브리드': ['XC90 플러그인 하이브리드'], '더 뉴 레인지로버': ['레인지로버', '레인지로버 LWB']
};
const models = catalog.flatMap(brand => brand.cars.map(car => {
  const names = (aliases[car.name] || [car.name]).map(name => normalize(`${brand.name} ${name}`));
  const candidates = groups.filter(group => names.includes(normalize(group.carName)));
  return { brand: brand.name, car: car.name, detailModels: car.detailModels, groups: candidates };
}));
await fs.writeFile(new URL('.finance-research/naver-model-candidates.json', root), JSON.stringify(models, null, 2));
console.log(`Matched model names: ${models.filter(model => model.groups.length).length}/${models.length}`);
console.log('Not in public listing:', models.filter(model => !model.groups.length).map(model => `${model.brand} ${model.car}`).join(', '));
