/* 네이버 검증 데이터: 트림 일치 결과 또는 같은 차종 내 공개 최대 금리. */
(() => {
  const state = { vehicleKey:'', term:'', amount:'' };
  const formatRate = rate => Number.isInteger(rate)?rate.toFixed(1):String(rate);
  const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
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
  const brandHeader = item => `<div class="cf-brand"><div class="cf-brand-content"><div class="cf-card-chip" data-brand="${chipLabel(item.name)}" aria-hidden="true"><span>${chipLabel(item.name)}</span></div><div class="cf-brand-text"><div class="cf-name">${escapeHtml(item.name)}</div></div></div></div>`;
  function body(){
    const data=window.NaverFinanceData;
    const selected=data?.vehicles?.[state.vehicleKey];
    const vehicle=selected?.scope==='model-maximum'?data.models?.[selected.modelKey]:selected;
    const recordKey=`${Number(state.term)}|${Number(state.amount)}`;
    const hasAmount=/^\d{1,7}$/.test(state.amount);
    const verified=hasAmount && Object.hasOwn(vehicle?.records || {},recordKey);
    const record=verified?vehicle.records[recordKey]:null;
    const rows=typeof record==='string'?(data.rateSets?.[record]||[]):(record||[]);
    const message=!hasAmount?'선수금을 입력한 뒤 조회해 주세요.':verified?'해당 조건으로 조회된 금융상품이 없습니다.':'선택한 차량·기간·선수금 조건의 금리는 상담을 통해 확인해 주세요.';
    return `<div class="cf-table cf-table-maximum" role="table" aria-label="카드사별 최대 금리(연)"><div class="cf-table-head" role="row"><span role="columnheader">카드사</span><span role="columnheader">최대 금리(연)</span></div>
      ${rows.length?rows.map(item=>`<div class="cf-item" role="rowgroup">${brandHeader(item)}<div class="cf-details"><div class="cf-rate" role="row"><strong role="cell">${formatRate(item.rate)}%</strong></div></div></div>`).join(''):`<p class="cf-empty" role="status">${message}</p>`}</div>`;
  }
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
      if(targetSection==='initialCost')return section;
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
    // 결제 조건 재렌더링과 스크롤 위치 복원이 끝난 뒤 한 번만 이동합니다.
    window.requestAnimationFrame(()=>window.requestAnimationFrame(align));
  }
  window.CardFinance={scrollToTop,render:({vehicleKey='',term='',amount=''}={})=>{
    state.vehicleKey=String(vehicleKey);
    state.term=String(term);
    state.amount=String(amount);
    return `<section class="card-finance" aria-label="할부금융 조건표"><header class="cf-header"><h3>할부금융 조건표</h3></header><div class="cf-body">${body()}</div></section>`;
  }};
})();
