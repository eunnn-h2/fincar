/* 고객용 금융조건 조회: 결제 조건의 선수금 비율·할부기간으로 금리를 조회 */
(() => {
  const data = window.FinanceData;
  const groups = {
    'normal':data.personal.normal, 'low':data.personal.low, 'auto':data.personal.auto,
    'other':data.personal.other, 'business-normal':data.business.normal,
    'business-cashback':data.business.cashback, 'personal-cashback':data.personal.cashback
  };
  const categories = {
    'personal-installment': { title:'개인할부', products:['normal','low','auto','other'] },
    'personal-cashback': { title:'개인캐시백', products:['personal-cashback'] },
    'business-installment': { title:'법인할부', products:['business-normal'] },
    'business-cashback': { title:'법인캐시백', products:['business-cashback'] }
  };
  const state = { category:'personal-installment', product:'normal', term:'', deposit:'', amount:'', payment:'', expanded:true };
  const fmt = n => Number(n).toLocaleString('ko-KR');
  const select = (id,label,values) => `<label class="cf-filter"><span>${label}</span><select data-cf-filter="${id}">${values.map(([v,t])=>`<option value="${v}" ${String(v)===state[id]?'selected':''}>${t}</option>`).join('')}</select><svg class="cf-filter-chevron" aria-hidden="true" viewBox="0 0 16 16"><path d="m4 6 4 4 4-4"/></svg></label>`;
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
  const brandHeader = item => `<div class="cf-brand"><div class="cf-card-chip" data-brand="${chipLabel(item.name)}" aria-hidden="true"><span>${chipLabel(item.name)}</span></div><div class="cf-brand-text"><div class="cf-name">${item.name}</div></div></div>`;
  function body(){
    const category=categories[state.category];
    const group=groups[state.product];
    const cash=!!group.cash;
    const filtered=group.rows.map(item=>({...item,rates:item.rates.filter(r=>matching(r,cash))})).filter(item=>item.rates.length);
    return `<div class="cf-controls"><div class="cf-products cf-categories" role="group" aria-label="금융 분류">${Object.entries(categories).map(([id,c])=>`<button type="button" data-cf-category="${id}" aria-pressed="${state.category===id}">${c.title}</button>`).join('')}</div>
      ${category.products.length>1?`<div class="cf-product-nav"><button type="button" class="cf-product-arrow" data-cf-slide="-1" aria-label="이전 상품 보기" disabled><svg aria-hidden="true" viewBox="0 0 16 16"><path d="m10 3-5 5 5 5"/></svg></button><div class="cf-products" role="group" aria-label="개인할부 상품 종류">${category.products.map(id=>`<button type="button" data-cf-product="${id}" aria-pressed="${state.product===id}">${groups[id].title}</button>`).join('')}</div><button type="button" class="cf-product-arrow" data-cf-slide="1" aria-label="다음 상품 보기"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="m6 3 5 5-5 5"/></svg></button></div>`:''}
      <p class="cf-desc">${group.description}</p>
      ${cash?`<p class="cf-filter-hint">결제금액을 눌러 조건을 선택하세요.</p><div class="cf-filters">${select('amount','결제금액',[['','전체 금액'],[100,'100만원'],[300,'300만원'],[500,'500만원'],[1000,'1,000만원'],[2000,'2,000만원'],[3000,'3,000만원'],[5000,'5,000만원']])}</div>`:`<p class="cf-filter-hint">${[state.deposit!==''?`선수금 ${state.deposit}%`:'',state.term?`${state.term}개월`:''].filter(Boolean).join(' · ') || '전체 할부 조건'} 기준</p>`}
      </div><div class="cf-table${cash?' cf-table-cashback':''}" role="table" aria-label="금융사별 조건 비교"><div class="cf-table-head" role="row"><span role="columnheader">금융사</span><span role="columnheader">적용 조건</span><span role="columnheader">${cash?'캐시백':'연 금리'}</span></div>
      ${filtered.length?filtered.map(item=>`<div class="cf-item" role="rowgroup">${brandHeader(item)}<div class="cf-details">${item.rates.map(r=>`<div class="cf-rate" role="row"><span role="cell">${condition(r)}</span><strong role="cell">${rateText(r.r)}</strong></div>`).join('')}${item.note?`<p class="cf-note">※ ${item.note}</p>`:''}</div></div>`).join(''):'<p class="cf-empty" role="status">원본 조건표에 해당하는 조건이 없습니다. 상담을 통해 확인해 주세요.</p>'}</div>
      `;
  }
  function updateProductArrows(){
    document.querySelectorAll('.cf-product-nav').forEach(nav=>{
      const row=nav.querySelector('.cf-products');
      nav.querySelector('[data-cf-slide="-1"]').disabled=row.scrollLeft<=1;
      nav.querySelector('[data-cf-slide="1"]').disabled=row.scrollLeft+row.clientWidth>=row.scrollWidth-1;
    });
  }
  window.addEventListener('resize',updateProductArrows);
  document.addEventListener('scroll',e=>{
    if(e.target.matches?.('.cf-product-nav .cf-products'))updateProductArrows();
  },true);
  let scrollRevision=0;
  let activeScroll=null;
  function cancelScroll(){
    ++scrollRevision;
    if(!activeScroll)return;
    window.cancelAnimationFrame(activeScroll.frame);
    activeScroll.restore();
    activeScroll=null;
  }
  // 사용자가 직접 스크롤하거나 다른 항목을 누르면 자동 이동을 멈춥니다.
  ['wheel','touchstart','pointerdown'].forEach(type=>window.addEventListener(type,cancelScroll,{passive:true}));
  window.addEventListener('keydown',event=>{
    if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))cancelScroll();
  });
  function scrollToTop(targetSection=''){
    cancelScroll();
    const revision=++scrollRevision;
    const findTarget=()=>{
      if(targetSection==='actions')return document.querySelector('#wizardActions');
      const section=document.querySelector('[data-option-section="initialCost"]');
      if(!section)return;
      const root=section.querySelector('.card-finance');
      const hasPayment=!!section?.querySelector('[data-group="initialCost"] button.active');
      const rateSection=section?.querySelector('[data-option-section="rate"]');
      const needsRate=!!rateSection && !rateSection.querySelector('[data-group="rate"] button.active');
      const termSection=section?.querySelector('[data-option-section="installmentTerm"]');
      const needsTerm=!!termSection && !termSection.querySelector('[data-group="installmentTerm"] button.active') && !termSection.querySelector('select')?.value;
      const requested=targetSection?section?.querySelector(`[data-option-section="${targetSection}"]`):null;
      return needsRate?rateSection:(requested || (needsTerm?termSection:(hasPayment?(root || section):(section.querySelector('legend') || section))));
    };
    const align=()=>{
      if(revision!==scrollRevision)return;
      const target=findTarget();
      if(!target)return;
      const header=document.querySelector('.wizard-header');
      const headerBottom=Math.max(0,header?.getBoundingClientRect().bottom || 0);
      const root=document.documentElement;
      const body=document.body;
      const start=window.scrollY;
      const maxScroll=Math.max(0,(document.scrollingElement || root).scrollHeight-window.innerHeight);
      const destination=Math.min(maxScroll,Math.max(0,start+target.getBoundingClientRect().top-headerBottom-8));
      const distance=destination-start;
      if(Math.abs(distance)<2)return;
      const rootBehavior=root.style.scrollBehavior;
      const bodyBehavior=body.style.scrollBehavior;
      root.style.scrollBehavior='auto';
      body.style.scrollBehavior='auto';
      const animation={frame:0,restore:()=>{
        root.style.scrollBehavior=rootBehavior;
        body.style.scrollBehavior=bodyBehavior;
      }};
      activeScroll=animation;
      const duration=Math.min(1000,Math.max(720,Math.abs(distance)*.8));
      let startedAt=null;
      const step=now=>{
        if(revision!==scrollRevision)return;
        if(startedAt===null)startedAt=now;
        const progress=Math.min(1,(now-startedAt)/duration);
        const eased=progress<.5?4*progress**3:1-(-2*progress+2)**3/2;
        // 브라우저 기본 smooth 대신 프레임별 위치를 직접 갱신해 이동 시간을 보장합니다.
        window.scrollTo({top:start+distance*eased,left:0,behavior:'instant'});
        if(progress<1){
          animation.frame=window.requestAnimationFrame(step);
        }else{
          animation.restore();
          activeScroll=null;
        }
      };
      animation.frame=window.requestAnimationFrame(step);
    };
    updateProductArrows();
    // 결제 조건 재렌더링과 스크롤 위치 복원이 끝난 뒤 한 번만 이동합니다.
    window.requestAnimationFrame(()=>window.requestAnimationFrame(align));
  }
  window.CardFinance={scrollToTop,render:({payment='',deposit='',term=''}={})=>{
    state.deposit=String(deposit);
    state.term=String(term);
    if(state.payment!==payment){
      state.payment=payment;
      const business=state.category.startsWith('business-');
      state.category=`${business?'business':'personal'}-${payment==='일시불'?'cashback':'installment'}`;
      state.product=categories[state.category].products[0];
      state.amount='';
    }
    window.requestAnimationFrame(updateProductArrows);
    return `<details class="card-finance" aria-label="할부금융 조건표" ${state.expanded?'open':''}><summary class="cf-header"><div class="cf-heading"><h3>할부금융 조건표</h3><time datetime="${data.date}">${data.date.replace(/-/g,'.')} 기준</time></div><span class="cf-toggle"><span class="cf-toggle-open">접기</span><span class="cf-toggle-closed">펼치기</span><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg></span></summary><div class="cf-body">${body()}</div></details>`;
  }};
  document.addEventListener('toggle',e=>{if(e.target.matches('details.card-finance')){const changed=state.expanded!==e.target.open;state.expanded=e.target.open;if(changed && e.target.isConnected)scrollToTop();}},true);
  function refresh(el,focusSelector){
    const root=el.closest('.card-finance');
    const productScroll=root.querySelector('.cf-products:not(.cf-categories)')?.scrollLeft || 0;
    el.blur();
    root.querySelector('.cf-body').innerHTML=body();
    const products=root.querySelector('.cf-products:not(.cf-categories)');
    if(products)products.scrollLeft=productScroll;
    if(focusSelector)root.querySelector(focusSelector)?.focus({preventScroll:true});
    scrollToTop();
  }
  // Touch swipes use native scrolling; desktop users can drag the product row.
  let drag=null;
  let suppressProductClick=false;
  document.addEventListener('pointerdown',e=>{
    const row=e.target.closest('.cf-products:not(.cf-categories)');
    if(!row || e.pointerType!=='mouse' || e.button!==0)return;
    suppressProductClick=false;
    drag={row,id:e.pointerId,x:e.clientX,left:row.scrollLeft,moved:false};
  });
  document.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x;
    if(!drag.moved && Math.abs(dx)<5)return;
    drag.moved=true;
    suppressProductClick=true;
    drag.row.setPointerCapture(e.pointerId);
    drag.row.classList.add('cf-dragging');
    drag.row.scrollLeft=drag.left-dx;
    e.preventDefault();
  });
  const endDrag=e=>{
    if(!drag || drag.id!==e.pointerId)return;
    drag.row.classList.remove('cf-dragging');
    if(drag.row.hasPointerCapture(e.pointerId))drag.row.releasePointerCapture(e.pointerId);
    drag=null;
    window.setTimeout(()=>{suppressProductClick=false;},0);
  };
  document.addEventListener('pointerup',endDrag);
  document.addEventListener('pointercancel',endDrag);
  document.addEventListener('click',e=>{
    if(suppressProductClick && e.target.closest('.cf-products:not(.cf-categories)')){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
  document.addEventListener('click',e=>{
    const arrow=e.target.closest('[data-cf-slide]');
    if(arrow){
      const row=arrow.closest('.cf-product-nav').querySelector('.cf-products');
      row.scrollBy({left:Number(arrow.dataset.cfSlide)*Math.max(120,row.clientWidth*.75),behavior:'smooth'});
      return;
    }
    const c=e.target.closest('[data-cf-category]');
    if(c && Object.hasOwn(categories,c.dataset.cfCategory)){
      if(state.category!==c.dataset.cfCategory){
        state.category=c.dataset.cfCategory;
        state.product=categories[state.category].products[0];
        state.amount='';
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
      state.amount='';
      refresh(p,`[data-cf-product="${state.product}"]`);
    }else{
      scrollToTop();
    }
  });
  document.addEventListener('change',e=>{const el=e.target.closest('[data-cf-filter]');if(!el)return;state[el.dataset.cfFilter]=el.value;refresh(el,`[data-cf-filter="${el.dataset.cfFilter}"]`);});
})();
