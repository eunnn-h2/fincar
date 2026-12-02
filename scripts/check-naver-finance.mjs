// Offline integrity and coverage checks for the published vehicle finance snapshot.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const source=await fs.readFile(new URL('js/script.js',root),'utf8');
const start=source.indexOf('const vehicleCatalog = ');
const end=source.indexOf('\n',source.indexOf('];',start)+2);
const catalog=JSON.parse(JSON.stringify(vm.runInNewContext(`${source.slice(start,end)}; vehicleCatalog`,{},{timeout:1000})));
const context=vm.createContext({window:{}});
vm.runInContext(await fs.readFile(new URL('js/naver-finance-data.js',root),'utf8'),context,{timeout:3000});
const data=JSON.parse(JSON.stringify(context.window.NaverFinanceData));
assert.equal(data.version,2);
const models=catalog.flatMap(brand=>brand.cars.map(car=>[brand.name,car.name].join('|')));
const keys=catalog.flatMap(brand=>brand.cars.flatMap(car=>(car.detailModels||[]).flatMap(model=>model.trims.map(trim=>[brand.name,car.name,model.name,trim].join('|')))));
assert.deepEqual(Object.keys(data.models).sort(),models.sort());
assert.deepEqual(Object.keys(data.vehicles).sort(),keys.sort());
assert.equal(data.coverage.models,models.length);
assert.equal(data.coverage.configurations,keys.length);
assert.ok(Number.isFinite(Date.parse(data.fetchedAt)));
for(const [id,rows]of Object.entries(data.rateSets)){
  assert.ok(Array.isArray(rows),`Invalid rate set ${id}`);
  assert.equal(new Set(rows.map(row=>row.code)).size,rows.length,`Duplicate financier in ${id}`);
  for(const row of rows){
    assert.equal(typeof row.name,'string');
    assert.ok(row.name.length>0&&Number.isFinite(row.rate)&&row.rate>=0&&row.rate<=100,`Invalid rate in ${id}`);
  }
}
for(const [key,vehicle]of Object.entries(data.vehicles)){
  assert.equal(vehicle.modelKey,key.split('|').slice(0,2).join('|'),`Cross-car mapping: ${key}`);
  assert.ok(['exact-trim','model-maximum'].includes(vehicle.scope));
  const records=vehicle.scope==='exact-trim'?vehicle.records:data.models[vehicle.modelKey].records;
  assert.ok(Object.hasOwn(records,'24|100'),`Missing reference condition: ${key}`);
  for(const id of Object.values(records))assert.ok(Object.hasOwn(data.rateSets,id),`Broken rate reference: ${key}`);
  if(vehicle.scope==='exact-trim')assert.ok(/^car_\d+$/.test(vehicle.trimNcrId)&&vehicle.autoPrice>1000000);
}
for(const model of Object.values(data.models)){
  assert.ok(model.sourceTrimCount>0);
  const hasQuotes=Object.values(model.records).some(id=>data.rateSets[id]?.length>0);
  assert.equal(model.status,hasQuotes?'available':'no-quoted-products');
  for(const term of data.terms)for(const amount of data.downPaymentsManwon){
    assert.ok(Object.hasOwn(model.records,`${term}|${amount}`),'Incomplete model conditions');
    assert.ok(Object.hasOwn(data.rateSets,model.records[`${term}|${amount}`]),'Broken model rate reference');
  }
}
assert.deepEqual(data.coverage.noProductModels.slice().sort(),Object.entries(data.models).filter(([,model])=>model.status==='no-quoted-products').map(([key])=>key).sort());
console.log(`PASS: ${models.length} cars, ${keys.length} configurations, ${data.coverage.quoteConditions} verified quote conditions; ${data.coverage.noProductModels.length} cars with no Naver products; no missing or cross-car mappings.`);
