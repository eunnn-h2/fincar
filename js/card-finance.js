/* 고객용 금융조건 조회: 견적 선택값 및 전송 데이터와 독립적으로 동작 */
(() => {
  const data = window.FinanceData;
  const groups = {
    'normal':data.personal.normal, 'low':data.personal.low, 'auto':data.personal.auto,
    'other':data.personal.other, 'business-normal':data.business.normal,
    'business-cashback':data.business.cashback, 'personal-cashback':data.personal.cashback
  };
  const categories = {
    'personal-installment': { title:'개인할부', products:['normal','low','auto','other'] },
    'business-installment': { title:'법인할부', products:['business-normal'] },
    'business-cashback': { title:'법인캐시백', products:['business-cashback'] },
    'personal-cashback': { title:'개인캐시백', products:['personal-cashback'] }
  };
  const state = { category:'personal-installment', product:'normal', term:'', deposit:'', amount:'', expanded:true };
  const fmt = n => Number(n).toLocaleString('ko-KR');
  const select = (id,label,values) => `<label class="cf-filter"><span>${label}</span><select data-cf-filter="${id}">${values.map(([v,t])=>`<option value="${v}" ${String(v)===state[id]?'selected':''}>${t}</option>`).join('')}</select></label>`;
  const condition = rate => {
    const parts=[];
    if(rate.d!==undefined) parts.push(`선수금 ${rate.d}%`);
    if(rate.t) parts.push(rate.t[0]===rate.t[1]?`${rate.t[0]}개월`:`${rate.t[0]}~${rate.t[1]}개월`);
    if(rate.a!==undefined) parts.push(rate.a===0?'금액 제한 없음':rate.max?`<span class="cf-amount-range"><span>${fmt(rate.a)}만원 이상 ~</span><span>${fmt(rate.max)}만원 미만</span></span>`:`${fmt(rate.a)}만원 이상`);
    if(rate.extra) parts.push(rate.extra);
    return parts.join(' · ') || '세부 조건 상담 확인';
  };
  const matching = (r,cash) => cash ? (!state.amount || r.a===undefined || (+state.amount>=r.a && (r.max===undefined || +state.amount<r.max))) :
    (!state.term || !r.t || (+state.term>=r.t[0]&&+state.term<=r.t[1])) && (!state.deposit || r.d===undefined || +state.deposit===r.d);
  const rateText = r => r==null?'—':String(r).endsWith('~')?`${String(r).slice(0,-1)}%~`:String(r).split(' / ').map(x=>`${x}%`).join(' / ');
  const chipLabel = name => {
    if(name.includes('하나카드')) return 'HANA';
    if(name.includes('우리카드')) return 'WOORI';
    if(name.includes('국민카드')) return 'KB';
    if(name.includes('롯데카드')) return 'LOTTE';
    if(name.includes('신한카드')) return 'SHINHAN';
    if(name.includes('삼성카드')) return 'SAMSUNG';
    if(name.includes('농협카드')) return 'NH';
    if(name.includes('하나캐피탈')) return 'CAPITAL';
    if(name.includes('하나은행')) return 'HANA';
    return 'CARD';
  };
  const brandSummary = item => item.rates.length === 1 ? '적용 조건 안내' : `${item.rates.length}개 조건 비교`;
  const brandHeader = item => `<div class="cf-brand"><div class="cf-card-chip" data-brand="${chipLabel(item.name)}" aria-hidden="true"><span>${chipLabel(item.name)}</span></div><div class="cf-brand-text"><div class="cf-name">${item.name}</div><div class="cf-brand-sub">${brandSummary(item)}</div></div></div>`;
  function body(){
    const category=categories[state.category];
    const group=groups[state.product];
    const cash=!!group.cash;
    const filtered=group.rows.map(item=>({...item,rates:item.rates.filter(r=>matching(r,cash))})).filter(item=>item.rates.length);
    return `<div class="cf-products cf-categories" role="group" aria-label="금융 분류">${Object.entries(categories).map(([id,c])=>`<button type="button" data-cf-category="${id}" aria-pressed="${state.category===id}">${c.title}</button>`).join('')}</div>
      ${category.products.length>1?`<div class="cf-products" role="group" aria-label="개인할부 상품 종류">${category.products.map(id=>`<button type="button" data-cf-product="${id}" aria-pressed="${state.product===id}">${groups[id].title}</button>`).join('')}</div>`:''}
      <p class="cf-desc">${group.description}</p>
      <div class="cf-filters">${cash?select('amount','결제금액',[['','전체 금액'],[100,'100만원'],[300,'300만원'],[500,'500만원'],[1000,'1,000만원'],[2000,'2,000만원'],[3000,'3,000만원'],[5000,'5,000만원']]):select('deposit','선수금',[['','전체'],[0,'0% (무선수)'],[10,'10%'],[20,'20%'],[30,'30%'],[40,'40%'],[50,'50%']])+select('term','할부기간',[['','전체'],[2,'2개월'],[7,'7개월'],[12,'12개월'],[24,'24개월'],[35,'35개월'],[36,'36개월'],[48,'48개월'],[60,'60개월'],[72,'72개월'],[120,'120개월']])}</div>
      <div class="cf-table" role="table" aria-label="금융사별 조건 비교"><div class="cf-table-head" role="row"><span role="columnheader">금융사</span><span role="columnheader">적용 조건</span><span role="columnheader">${cash?'고객 캐시백':'연 금리'}</span><span role="columnheader">캐시백(CM)</span></div>
      ${filtered.length?filtered.map(item=>`<div class="cf-item" role="rowgroup">${brandHeader(item)}<div class="cf-details">${item.rates.map(r=>`<div class="cf-rate" role="row"><span role="cell">${condition(r)}</span><strong role="cell">${rateText(r.r)}</strong><strong class="cf-cm" role="cell">${rateText(r.c)}</strong></div>`).join('')}${item.note?`<p class="cf-note">※ ${item.note}</p>`:''}</div></div>`).join(''):'<p class="cf-empty" role="status">원본 조건표에 해당하는 조건이 없습니다. 상담을 통해 확인해 주세요.</p>'}</div>
      <p class="cf-foot">※ 표시된 조건은 참고용입니다. 표에 명시되지 않은 선수금·기간·결제 조건은 상담 시 확인이 필요하며, 실제 적용 여부와 금리는 심사 및 금융사 정책에 따라 달라질 수 있습니다. 일시불 고객 캐시백과 CM은 원본의 별도 항목이며 합산하지 않습니다. —는 원본 미기재입니다.</p>`;
  }
  let scrollRevision=0;
  function scrollToTop(){
    const revision=++scrollRevision;
    const align=()=>{
      if(revision!==scrollRevision)return;
      const root=document.querySelector('.card-finance');
      if(!root)return;
      const header=document.querySelector('.wizard-header');
      const headerBottom=Math.max(0,header?.getBoundingClientRect().bottom || 0);
      window.scrollTo({top:Math.max(0,window.scrollY+root.getBoundingClientRect().top-headerBottom-8),left:0,behavior:'instant'});
    };
    align();
    window.requestAnimationFrame(()=>window.requestAnimationFrame(align));
    window.setTimeout(align,150);
  }
  window.CardFinance={scrollToTop,render:()=>`<details class="card-finance" aria-label="할부금융 조건표" ${state.expanded?'open':''}><summary class="cf-header"><div class="cf-heading"><h3>할부금융 조건표</h3><time datetime="${data.date}">${data.date.replace(/-/g,'.')} 기준</time></div><span class="cf-toggle"><span class="cf-toggle-open">접기</span><span class="cf-toggle-closed">펼치기</span><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg></span></summary><div class="cf-body">${body()}</div></details>`};
  document.addEventListener('toggle',e=>{if(e.target.matches('details.card-finance')){state.expanded=e.target.open;if(e.target.isConnected)scrollToTop();}},true);
  function refresh(el,focusSelector){const root=el.closest('.card-finance');el.blur();root.querySelector('.cf-body').innerHTML=body();if(focusSelector)root.querySelector(focusSelector)?.focus({preventScroll:true});scrollToTop();}
  document.addEventListener('click',e=>{
    const c=e.target.closest('[data-cf-category]');
    if(c && Object.hasOwn(categories,c.dataset.cfCategory)){
      if(state.category!==c.dataset.cfCategory){
        state.category=c.dataset.cfCategory;
        state.product=categories[state.category].products[0];
        state.term=state.deposit=state.amount='';
        refresh(c,`[data-cf-category="${state.category}"]`);
      }else{
        scrollToTop();
      }
      return;
    }
    const p=e.target.closest('[data-cf-product]');
    if(!p || !categories[state.category].products.includes(p.dataset.cfProduct))return;
    if(state.product!==p.dataset.cfProduct){
      state.product=p.dataset.cfProduct;
      state.term=state.deposit=state.amount='';
      refresh(p,`[data-cf-product="${state.product}"]`);
    }else{
      scrollToTop();
    }
  });
  document.addEventListener('change',e=>{const el=e.target.closest('[data-cf-filter]');if(!el)return;state[el.dataset.cfFilter]=el.value;refresh(el,`[data-cf-filter="${el.dataset.cfFilter}"]`);});
})();
