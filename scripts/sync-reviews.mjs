import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const SOURCE = 'https://www.agautoplan.com/review';
const ROLLING_MONTHS = 3; // 기존 사이트 후기 노출 기간
const MAX_PAGES = 300; // safety guard for full/repair; never report full if reached
const OUTPUT = path.resolve('data/reviews.json');
const MODE = process.env.REVIEW_SYNC_MODE || 'incremental';
const TARGET_ID = String(process.env.REVIEW_SYNC_ID || '').trim();
const MAX_DETAIL_FETCHES_PER_RUN = 70;
const MAX_CONSECUTIVE_ERRORS = 8;
const SITE_MARKET = 'domestic';
if (!['incremental', 'full', 'repair', 'refresh'].includes(MODE)) throw new Error(`Unsupported mode: ${MODE}`);
if (MODE === 'refresh' && !/^\d+$/.test(TARGET_ID)) throw new Error('refresh 모드에서는 게시글 ID(idx)를 입력하세요.');


// 후기 분류는 메이커 + 국내/수입 차종명을 함께 검사합니다.
// 차종명이 단독으로 나오는 E200, 아토3, 모델Y 등의 후기에도 적용합니다.
function reviewMarket(review = {}) {
  const titleModel = `${review.title || ''} ${review.model || ''}`.toLowerCase();
  const brand = String(review.brand || '').toLowerCase();
  const importNames = [
    '메르세데스', '벤츠', 'mercedes', 'maybach', '마이바흐', 'bmw', '비엠더블유',
    '아우디', 'audi', '볼보', 'volvo', '폭스바겐', 'volkswagen', '포르쉐', 'porsche',
    '랜드로버', '레인지로버', 'land rover', 'range rover', '재규어', 'jaguar',
    '렉서스', 'lexus', '토요타', '도요타', 'toyota', '테슬라', 'tesla', '폴스타', 'polestar',
    '지프', 'jeep', '포드', 'ford', '링컨', 'lincoln', '캐딜락', 'cadillac',
    '푸조', 'peugeot', '마세라티', 'maserati', '람보르기니', 'lamborghini',
    '페라리', 'ferrari', '벤틀리', 'bentley', '롤스로이스', 'rolls-royce',
    'rolls royce', 'byd', '비야디', '미니', 'mini'
  ];
  const importModels = [
    '올로드콰트로', '콰트로', '이트론', 'e-tron', 'etron', 'xc40', 'xc60', 'xc90', 'ex30', 'ex40',
    'ec40', 's60', 's90', 'v60', 'v90', '티구안', '아테온', '투아렉', '파사트', '제타',
    '카이엔', '마칸', '파나메라', '타이칸', '911 카레라', '디펜더', '디스커버리', '이보크',
    '랭글러', '체로키', '레니게이드', '글래디에이터', '익스플로러', '브롱코',
    '머스탱', '노틸러스', '에비에이터', '코세어', '에스컬레이드', '리릭',
    '그레칼레', '기블리', '르반떼', '벤테이가', '컨티넨탈', '플라잉스퍼',
    '컬리넌', '고스트', '팬텀', '스펙터', '우루스', '우라칸', '레부엘토',
    '아토3', '돌핀', '푸로산게', '라브4', '프리우스', '알파드', '시에나',
    '컨트리맨', '클럽맨', '에이스맨', '모델y', '모델 y', '모델3', '모델 3',
    '모델s', '모델 s', '모델x', '모델 x'
  ];
  const domesticNames = ['현대', '기아', '제네시스', '르노', 'kgm', 'kg모빌리티', '쉐보레', 'chevrolet'];
  const domesticModels = [
    '타스만', '타스맨', 'tasman',
    '펠리세이드','pv5','pv7','qm6','sm6','그랜저','아반떼','쏘나타','소나타','싼타페','투싼','팰리세이드','코나',
    '캐스퍼','스타리아','아이오닉','포터','봉고','모닝','카니발','쏘렌토',
    '스포티지','셀토스','니로','토레스','액티언','티볼리','렉스턴','코란도',
    '아르카나','그랑 콜레오스','그랑콜레오스','트랙스','트레일블레이저',
    '트래버스','콜로라도','타호','이쿼녹스'
  ];
  const word = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // 영문 짧은 모델명은 앞뒤 단어 경계를 검사해 오분류를 막는다.
  const has = (text, keyword) => {
    if (/[a-z0-9]/i.test(keyword) && keyword.length < 6) {
      return new RegExp(`(^|[^a-z0-9])${word(keyword)}(?=$|[^a-z0-9])`, 'i').test(text);
    }
    if (/^[가-힣]{1,2}$/.test(keyword)) {
      return new RegExp(`(^|[^가-힣])${word(keyword)}(?=$|[^가-힣])`).test(text);
    }
    return text.includes(keyword);
  };
  const importShort = [
    'e200','e220','e250','e300','e350','e450','s350','s400','s450','s500','s580',
    'c200','c220','c300','eqa','eqb','eqe','eqs','gle','glc','gls','cla','cls','cle','gla','glb','amg',
    '320i','330i','520i','530i','540i','740i','x1','x2','x3','x4','x5','x6','x7','xm','z4','i4','i5','i7','ix',
    'a3','a4','a5','a6','a7','a8','q3','q4','q5','q6','q7','q8',
    'es300','nx','rx','ux','lm','ls','id.4','id.5','atto 3','seal', '씰'
  ];
  const domesticShort = ['k3','k5','k8','k9','ev3','ev4','ev5','ev6','ev9','g70','g80','g90','gv60','gv70','gv80','레이'];
  // 벤츠 모델의 플러그인 하이브리드/디젤 접미사(e, de, d)까지 정확히 인식합니다.
  if (/(?:^|[^a-z0-9])(?:[ec]\s*(?:200|220|250|300|350|400|450)|s\s*(?:350|400|450|500|580))\s*-?\s*(?:de|e|d)(?=$|[^a-z0-9])/i.test(titleModel)) return 'import';
  if (importNames.some(name => has(titleModel, name)) || importModels.some(name => has(titleModel, name)) || importShort.some(name => has(titleModel, name))) return 'import';
  if (domesticNames.some(name => has(titleModel, name)) || domesticModels.some(name => has(titleModel, name)) || domesticShort.some(name => has(titleModel, name))) return 'domestic';
  if (importNames.some(name => has(brand, name))) return 'import';
  if (domesticNames.some(name => has(brand, name))) return 'domestic';
  return 'unknown';
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
// Sequential, conservative pacing for the original board. Never rotate IPs or bypass access restrictions.
const MIN_NAVIGATION_INTERVAL_MS = 5000;
let lastNavigationAt = 0;
function accessDenied(error) { return /HTTP (?:403|429)\b/.test(error?.message || ''); }
function accessState(error) {
  const now = Date.now();
  const retryAfter = String(error?.retryAfter || '').trim();
  const serverTime = /^\d+$/.test(retryAfter) ? now + Number(retryAfter) * 1000 : Date.parse(retryAfter);
  const retryNotBefore = Number.isFinite(serverTime) && serverTime > now && serverTime <= 8.64e15
    ? new Date(serverTime).toISOString() : null;
  return {status:'blocked', reason:String(error.message), retryNotBefore, retryAfterSource:retryNotBefore ? 'server' : null};
}
function activeAccessState(metadata, now = Date.now()) {
  const recordedAt = Date.parse(metadata.lastCollectionIssue?.recordedAt);
  return [metadata.sourceAccess, metadata.previousBoardAccess].find(state => {
    const deadline = Date.parse(state?.retryNotBefore);
    if (state?.status !== 'blocked' || !(deadline > now)) return false;
    if (state.retryAfterSource === 'server') return true;
    if (Object.hasOwn(state, 'retryAfterSource')) return false;
    // Older archives stored max(local one-hour timer, server Retry-After).
    // Remove the recognizable old local timer; preserve longer/ambiguous deadlines.
    const delta = deadline - recordedAt;
    return !(Number.isFinite(delta) && delta >= 3600000 - 2000 && delta <= 3600000);
  });
}
function accessNotice(state) {
  return state.retryNotBefore
    ? `접근 제한: ${state.retryNotBefore} (UTC) 이후 재실행. 서버 지정 대기 시간을 준수합니다.`
    : '접근 제한: 추가 요청을 중단했습니다. 자체 1시간 대기 제한은 없으며, 원본 접근이 허용된 후 재실행하세요.';
}
async function navigateBoard(page, url, timeout = 60000) {
  await sleep(Math.max(0, MIN_NAVIGATION_INTERVAL_MS - (Date.now() - lastNavigationAt)));
  lastNavigationAt = Date.now();
  const response = await page.goto(url, {waitUntil:'domcontentloaded', timeout});
  if (!response?.ok()) {
    const error = new Error(`HTTP ${response?.status() || 'no response'}`);
    if (accessDenied(error)) error.retryAfter = response?.headers()?.['retry-after'];
    throw error;
  }
  return response;
}
async function writeArchive(next) {
  const temp = `${OUTPUT}.tmp`;
  await fs.writeFile(temp, JSON.stringify(next,null,2)+'\n','utf8');
  await fs.rename(temp,OUTPUT);
}

function koreaToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());

  const value = type => Number(parts.find(part => part.type === type)?.value || 0);
  return new Date(value('year'), value('month') - 1, value('day'));
}

// 한국 날짜 기준. 1~3월에는 전년도 전체 + 올해를 함께 보존한다.
function galleryStartDate() {
  const today = koreaToday();
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  return new Date(year - (month <= 3 ? 1 : 0), 0, 1);
}

function rollingStartDate() {
  const today = koreaToday();
  const first = new Date(today.getFullYear(), today.getMonth() - ROLLING_MONTHS, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(today.getDate(), lastDay));
}

function parseRelativeDate(text = '') {
  const value = clean(text);
  if (!value) return null;

  const today = koreaToday();

  if (/오늘|방금|\d+\s*(?:분|시간)\s*전/.test(value)) {
    return today;
  }

  if (/어제/.test(value)) {
    today.setDate(today.getDate() - 1);
    return today;
  }

  const daysAgo = value.match(/(\d+)\s*일\s*전/);
  if (daysAgo) {
    today.setDate(today.getDate() - Number(daysAgo[1]));
    return today;
  }

  return null;
}

function parseDate(text = '') {
  const value = String(text || '');
  const patterns = [
    { re: /(20\d{2})\s*[.\/-]\s*(\d{1,2})\s*[.\/-]\s*(\d{1,2})/, shortYear: false },
    { re: /(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/, shortYear: false },
    // 아임웹이 최신 글 날짜를 26.09.03처럼 2자리 연도로 표시하는 경우 대응
    { re: /(?:^|\D)(\d{2})\s*[.\/-]\s*(\d{1,2})\s*[.\/-]\s*(\d{1,2})(?:\D|$)/, shortYear: true }
  ];

  for (const { re, shortYear } of patterns) {
    const m = value.match(re);
    if (!m) continue;
    const year = shortYear ? 2000 + Number(m[1]) : Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const d = new Date(year, month - 1, day);
    if (
      !Number.isNaN(d.getTime()) &&
      d.getFullYear() === year &&
      d.getMonth() === month - 1 &&
      d.getDate() === day
    ) return d;
  }

  return parseRelativeDate(value);
}

function parseImageDate(url = '') {
  // 날짜 텍스트가 DOM에 없을 때 아임웹 업로드/썸네일 경로의 YYYYMMDD를 최후 보조값으로 사용한다.
  const m = String(url || '').match(/\/(?:upload|thumbnail)\/(20\d{2})(\d{2})(\d{2})\//i);
  if (!m) return null;

  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(year, month - 1, day);
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) return null;
  return d;
}

function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function clean(s='') {
  return String(s).replace(/\s+/g, ' ').trim();
}

function labelValue(text, label) {
  const re = new RegExp(`${label}\\s*[:：]\\s*([^\\n\\r]{1,160})`, 'i');
  return clean(text.match(re)?.[1] || '');
}

function guessBrand(text='') {
  const brands = [
    '현대','기아','제네시스','르노','KGM','쉐보레','벤츠','메르세데스','BMW',
    '아우디','볼보','폭스바겐','포르쉐','랜드로버','레인지로버','렉서스','토요타',
    '미니','MINI','테슬라','폴스타','지프','포드','링컨','캐딜락','푸조','마세라티',
    '벤틀리','롤스로이스','BYD'
  ];
  const lower = String(text).toLowerCase();
  return brands.find(b => lower.includes(b.toLowerCase())) || (/(?:타스만|타스맨|\btasman\b)/i.test(lower) ? '기아' : '') || (/(?:^|[^a-z0-9])(?:[ec]\s*(?:200|220|250|300|350|400|450)|s\s*(?:350|400|450|500|580))\s*-?\s*(?:de|e|d)(?=$|[^a-z0-9])/i.test(lower) ? '벤츠' : '');
}

function isInvalidTitle(value='') {
  const title = clean(value);
  if (!title) return true;
  return /접속할\s*수\s*없|페이지를\s*찾을\s*수\s*없|찾을\s*수\s*없|오류|error|not\s*found|없어요/i.test(title);
}

function normalizeReviewTitle(value='') {
  const title = clean(value)
    .replace(/^(?:\[?공지\]?|NOTICE)\s*[:：-]?\s*/i, '')
    .trim();
  return isInvalidTitle(title) ? '' : title;
}

async function collectCurrentPageItems(page) {
  return await page.evaluate(() => {
    const result = [];
    const seen = new Set();
    const anchors = [...document.querySelectorAll('a[href*="bmode=view"][href*="idx="]')];

    const abs = raw => {
      if (!raw) return '';
      try { return new URL(raw, location.href).href; } catch { return String(raw); }
    };

    const pickTitle = (a, card) => {
      const candidates = [
        a.getAttribute('title'),
        a.getAttribute('aria-label'),
        ...[...card.querySelectorAll('h1,h2,h3,h4,h5,.title,[class*="title"],strong,b')].map(el => el.textContent),
        a.textContent
      ].filter(Boolean).map(s => String(s).replace(/\s+/g, ' ').trim());

      return candidates.find(t => /출고\s*후기/.test(t)) || '';
    };

    for (const a of anchors) {
      const href = (a.getAttribute('href') || '').replace(/&amp;/g, '&');
      const id = href.match(/[?&]idx=(\d+)/)?.[1];
      if (!id || seen.has(id)) continue;

      const style = getComputedStyle(a);
      const rect = a.getBoundingClientRect();
      if (style.display === 'none' || style.visibility === 'hidden' || rect.width === 0 || rect.height === 0) continue;

      const cardSelector = 'li,article,tr,.list-style,.board-list,.board_list,.card,.item,[class*="board_item"],[class*="list_item"]';
      let card = a;
      for (let el = a; el && el !== document.body; el = el.parentElement) {
        const linkedIds = [...el.querySelectorAll('a[href*="bmode=view"][href*="idx="]')]
          .map(link => (link.getAttribute('href') || '').replace(/&amp;/g, '&').match(/[?&]idx=(\d+)/)?.[1]).filter(Boolean);
        if (linkedIds.some(linkedId => linkedId !== id)) break;
        card = el;
        if (el.matches(cardSelector) && /출고\s*후기/.test(el.innerText || '') && /(?:20\d{2}[.\/-]|\d{2}[.\/-]\d{1,2}[.\/-]|오늘|방금|어제|시간\s*전|일\s*전)/.test(el.innerText || '')) break;
      }

      const text = (card.innerText || '').trim();
      const title = pickTitle(a, card);
      const imageCandidates = [];
      const pushImage = (raw, score = 0) => {
        const url = abs(raw);
        if (!url) return;
        const lower = url.toLowerCase();
        if (/logo|icon|profile|avatar|favicon|loading|spinner|blank|transparent|placeholder/.test(lower)) return;
        if (/cdn\.imweb\.me\/upload|imweb\.me\/upload/.test(lower)) score += 300000;
        if (/thumbnail/.test(lower)) score -= 50000;
        imageCandidates.push({ url, score });
      };

      for (const img of card.querySelectorAll('img')) {
        const rect = img.getBoundingClientRect();
        const width = Math.max(img.naturalWidth || 0, rect.width || 0, Number(img.getAttribute('width')) || 0);
        const height = Math.max(img.naturalHeight || 0, rect.height || 0, Number(img.getAttribute('height')) || 0);

        if (width && height && (width < 160 || height < 90)) continue;

        let score = Math.min(width * height, 5_000_000);
        if (width >= 300) score += 250000;
        if (height >= 160) score += 200000;

        [
          img.currentSrc,
          img.getAttribute('data-src'),
          img.getAttribute('data-original'),
          img.getAttribute('data-lazy-src'),
          img.getAttribute('data-image'),
          img.getAttribute('src'),
          img.getAttribute('srcset')
        ].filter(Boolean).forEach(raw => pushImage(raw, score));
      }

      for (const el of card.querySelectorAll('[style*="background"]')) {
        const bg = getComputedStyle(el).backgroundImage || el.style.backgroundImage || '';
        const match = bg.match(/url\(["']?(.*?)["']?\)/i);
        if (!match?.[1]) continue;

        const rect = el.getBoundingClientRect();
        if (rect.width && rect.height && (rect.width < 160 || rect.height < 90)) continue;

        let score = Math.min((rect.width || 0) * (rect.height || 0), 5_000_000) + 100000;
        pushImage(match[1], score);
      }

      imageCandidates.sort((a, b) => b.score - a.score);
      const image = imageCandidates[0]?.url || '';

      seen.add(id);
      result.push({ id, href: abs(href), text, title, image });
    }

    return result;
  });
}


// DOM can temporarily disappear during full navigation or an AJAX board update.
async function scrollReviewListBottom(page) {
  const ready = await page.waitForFunction(() => {
    const body = document.body;
    const root = document.documentElement;
    if (!body || !root) return false;
    window.scrollTo(0, Math.max(body.scrollHeight, root.scrollHeight));
    return true;
  }, null, { timeout: 15000 });
  await ready.dispose();
}

async function readReviewScrollMetrics(page) {
  const ready = await page.waitForFunction(() => {
    const body = document.body;
    const root = document.documentElement;
    if (!body || !root) return false;
    const height = Math.max(body.scrollHeight, root.scrollHeight);
    return height > 0 ? { height, step: Math.max(600, Math.floor(innerHeight * 0.85)) } : false;
  }, null, { timeout: 15000 });
  try { return await ready.jsonValue(); }
  finally { await ready.dispose(); }
}

// Use the same visible review-link criteria as collectCurrentPageItems.
// Use the board's actual page/q links, not generic numeric or Next buttons.
function sourceListUrl(pageNumber, variant = 0) {
  if (pageNumber === 1 && variant === 0) return SOURCE;
  const url = new URL(SOURCE + '/');
  const query = Buffer.from('a:1:{s:12:"keyword_type";s:3:"all";}').toString('base64');
  url.searchParams.set('page', String(pageNumber));
  url.searchParams.set('q', query);
  if (variant === 1) url.searchParams.set('t', 'board');
  return url.href;
}

async function waitForReviewList(page, seenIds = []) {
  const ready = await page.waitForFunction(previous => {
    if (!document.body || !document.documentElement) return false;
    const seen = new Set(previous);
    const ids = [...document.querySelectorAll('a[href*="bmode=view"][href*="idx="]')]
      .filter(a => {
        const style = getComputedStyle(a);
        const rect = a.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
      })
      .map(a => (a.getAttribute('href') || '').replace(/&amp;/g, '&').match(/[?&]idx=(\d+)/)?.[1])
      .filter(Boolean);
    return ids.some(id => !seen.has(id));
  }, seenIds, { timeout: 45000 });
  await ready.dispose();
}

// Checkpoint only a validated list page. Never interpret an access denial as the end.
async function readBoardPage(page, pageNo, seenIds = []) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const url = sourceListUrl(pageNo, attempt === 2 ? 1 : 0);
    try {
      await navigateBoard(page, url);
      const current = new URL(page.url());
      if (pageNo > 1 && current.searchParams.get('page') !== String(pageNo)) throw new Error(`페이지 주소 불일치: ${page.url()}`);
      await waitForReviewList(page, seenIds);
      await scrollReviewListBottom(page);
      await page.waitForTimeout(800);
      await page.evaluate(() => window.scrollTo(0, 0));
      const found = await collectCurrentPageItems(page);
      if (!found.some(item => !seenIds.includes(item.id))) throw new Error('새 후기 ID 없음');
      const total = await page.evaluate(() => {
        const match = (document.body?.innerText || '').match(/고객\s*후기\s*([\d,]+)(?=\s|$)/);
        return match ? Number(match[1].replace(/,/g,'')) : null;
      });
      if (found.length < 12 && !(Number.isInteger(total) && total > 0 && pageNo === Math.ceil(total/12) && found.length === total - (pageNo-1)*12)) throw new Error(`목록 ${found.length}건: 마지막 페이지 확인 불가`);
      return {items:found,total};
    } catch (error) {
      lastError = error;
      console.warn(`[목록 ${pageNo}페이지 시도 ${attempt}/3] ${error.message} / URL: ${page.url()}`);
      // 403/429 is an explicit source response, not a transient DOM timeout.
      if (accessDenied(error)) throw error;
      if (attempt < 3) await sleep(attempt * 5000);
    }
  }
  throw lastError || new Error(`목록 ${pageNo}페이지 확인 실패`);
}
async function collectBoardOrder(page, saved = null) {
  const cutoff = galleryStartDate(), cutoffKey = isoDate(cutoff);
  let ordered = [], seen = new Set(), pageNo = 1, knownPages = 0, lastPageIds = [], lastPage = 0;
  // A completed list snapshot can be reused while full details are being verified.
  // New posts after that snapshot are discovered by subsequent incremental runs.
  const validSaved = saved?.version === 1 && saved.cutoff === cutoffKey && Array.isArray(saved.items) &&
    saved.items.length > 0 && saved.items.every(i => /^\d+$/.test(String(i.id))) &&
    new Set(saved.items.map(i=>String(i.id))).size === saved.items.length &&
    Number.isInteger(saved.lastPage) && saved.lastPage >= 1 && Array.isArray(saved.lastPageIds) && saved.lastPageIds.length > 0;
  if (validSaved) {
    ordered = saved.items.map(normalizeItem);
    seen = new Set(ordered.map(i=>i.id));
    lastPage = saved.lastPage; lastPageIds = saved.lastPageIds.map(String);
    pageNo = lastPage + 1;
  }
  const checkpoint = complete => ({version:1,cutoff:cutoffKey,complete,lastPage,lastPageIds,items:ordered.map(toPending)});
  if (validSaved && saved.complete) {
    console.log(`전체 목록 저장본 재사용: ${ordered.length}건 (상세 이어받기)`);
    return {items:ordered,checkpoint:checkpoint(true)};
  }
  if (validSaved) {
    try {
      // Recheck the boundary before continuing; shifting pagination must not silently skip posts.
      const anchor = await readBoardPage(page,lastPage);
      if (JSON.stringify(anchor.items.map(i=>String(i.id))) !== JSON.stringify(lastPageIds)) {
        console.warn('목록 순서 변경 확인: 누락 방지를 위해 목록만 처음부터 확인 (검증 완료 상세는 유지)');
        ordered=[]; seen=new Set(); pageNo=1; lastPage=0; lastPageIds=[];
      } else console.log(`목록 ${lastPage}페이지까지 저장본 확인: ${pageNo}페이지부터 계속`);
    } catch(error) {
      return {items:ordered,checkpoint:checkpoint(false),error,failedPage:lastPage};
    }
  }
  for (; pageNo <= MAX_PAGES; pageNo++) {
    // Leave time for the workflow to save the checkpoint before its hard timeout.
    if (Date.now() - started >= (MODE === 'full' ? 135 : 38) * 60_000) return {items:ordered,checkpoint:checkpoint(false),error:new Error('목록 실행 시간 한도 도달: 이어받기 기록 저장'),failedPage:pageNo};
    let items,total;
    try { ({items,total}=await readBoardPage(page,pageNo,[...seen])); }
    catch(error) { return {items:ordered,checkpoint:checkpoint(false),error,failedPage:pageNo}; }
    const fresh = items.filter(item => !seen.has(item.id));
    console.log(`목록 ${pageNo}페이지: ${items.length}건 / 처음 발견 ${fresh.length}건`);
    for (const item of fresh) {
      seen.add(item.id);
      ordered.push({...item,listDate:parseDate(item.text),sourceOrder:ordered.length});
    }
    lastPage=pageNo; lastPageIds=items.map(i=>String(i.id));
    const pageDates = items.map(item => parseDate(item.text)).filter(Boolean);
    if (pageDates.length === items.length && pageDates.every(date => date < cutoff)) {
      console.log(`목록 ${pageNo}페이지에서 보관 시작일 ${cutoffKey} 이전 도달, 탐색 종료`);
      return {items:ordered,checkpoint:checkpoint(true)};
    }
    const pageKnown = items.every(item => ids.has(String(item.id)) || excluded.has(String(item.id)) || pending.has(String(item.id)));
    knownPages = pageKnown ? knownPages + 1 : 0;
    if (MODE === 'incremental' && pageNo >= 2 && knownPages >= 2) return {items:ordered,checkpoint:checkpoint(true)};
    if (Number.isInteger(total) && total > 0 && pageNo === Math.ceil(total/12) && items.length === total - (pageNo-1)*12) {
      console.log(`게시판 전체 ${total}건 기준 마지막 페이지 확인`);
      return {items:ordered,checkpoint:checkpoint(true)};
    }
  }
  return {items:ordered,checkpoint:checkpoint(false),error:new Error('전체 목록 안전 한도 도달: 완료로 처리하지 않음'),failedPage:pageNo};
}

function normalizeImageCandidate(raw = '') {
  let value = String(raw || '')
    .replace(/\\u002F/gi, '/')
    .replace(/\\u0026/gi, '&')
    .replace(/\\\//g, '/')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .trim();

  if (!value) return '';
  try { value = decodeURIComponent(value); } catch {}
  value = value.replace(/["'<>),;]+$/g, '');
  if (value.startsWith('//')) value = `https:${value}`;
  return value;
}

function isJunkImageUrl(raw = '') {
  const lower = normalizeImageCandidate(raw).toLowerCase();
  return !lower ||
    /logo|icon|profile|avatar|favicon|loading|spinner|blank|transparent|placeholder|og-image|screenshot|car-img-bg|vehicle-stage-bg/.test(lower) ||
    lower.startsWith('data:image/svg') || lower.startsWith('data:image/gif');
}

function scoreImageUrl(raw = '') {
  const url = normalizeImageCandidate(raw);
  if (!url || isJunkImageUrl(url)) return -Infinity;
  let score = 0;
  if (/cdn\.imweb\.me\/upload\//i.test(url)) score += 5000;
  else if (/cdn\.imweb\.me\/thumbnail\//i.test(url)) score += 3000;
  else if (/imweb|cdn|upload|files|image/i.test(url)) score += 900;
  if (/\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(url)) score += 500;
  if (/thumbnail/i.test(url)) score -= 250;
  return score;
}

function pickBestImageUrl(candidates = []) {
  return [...new Set(candidates.map(normalizeImageCandidate).filter(Boolean))]
    .filter(url => !isJunkImageUrl(url))
    .map(url => ({ url, score: scoreImageUrl(url) }))
    .sort((a, b) => b.score - a.score)[0]?.url || '';
}

function extractImwebImagesFromHtml(html = '') {
  let source = String(html || '')
    .replace(/\\u002F/gi, '/')
    .replace(/\\u0026/gi, '&')
    .replace(/\\\//g, '/')
    .replace(/&amp;/gi, '&');

  // URL encoded script/JSON 안의 CDN 주소도 한 번 더 펼친다.
  try { source += `\n${decodeURIComponent(source)}`; } catch {}

  const urls = [];
  const patterns = [
    /https?:\/\/cdn\.imweb\.me\/(?:upload|thumbnail)\/[^\s"'<>\\)]+/gi,
    /\/\/cdn\.imweb\.me\/(?:upload|thumbnail)\/[^\s"'<>\\)]+/gi,
    /https?%3A%2F%2Fcdn\.imweb\.me%2F(?:upload|thumbnail)%2F[^\s"'<>]+/gi,
    /https?:\/\/[^\s"'<>\\)]+\.(?:jpe?g|png|webp|avif)(?:\?[^\s"'<>\\)]*)?/gi
  ];

  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const url = normalizeImageCandidate(match[0]);
      if (!url || isJunkImageUrl(url)) continue;
      urls.push(url);
    }
  }
  return [...new Set(urls)];
}

function extractImwebImageFromHtml(html = '') {
  return pickBestImageUrl(extractImwebImagesFromHtml(html));
}

async function collectRuntimeImageCandidates(page) {
  return await page.evaluate(() => {
    const values = [];
    const add = raw => { if (raw) values.push(String(raw)); };

    for (const entry of performance.getEntriesByType('resource')) add(entry.name);

    for (const img of document.querySelectorAll('img')) {
      add(img.currentSrc); add(img.src); add(img.srcset);
      for (const attr of img.attributes || []) add(attr.value);
    }
    for (const source of document.querySelectorAll('picture source, source[srcset]')) {
      add(source.getAttribute('src')); add(source.getAttribute('srcset'));
      for (const attr of source.attributes || []) add(attr.value);
    }

    for (const el of document.querySelectorAll('*')) {
      for (const attr of el.attributes || []) add(attr.value);
      const style = getComputedStyle(el);
      add(style.backgroundImage);
      add(style.content);
      for (let i = 0; i < style.length; i += 1) {
        const name = style[i];
        if (name?.startsWith('--')) add(style.getPropertyValue(name));
      }
    }

    for (const script of document.scripts) add(script.textContent);
    return values;
  }).catch(() => []);
}

async function parseDetail(page, item) {
  const { id, sourceOrder } = item;
  const url = item.href || `${SOURCE}/?bmode=view&idx=${id}`;

  let data;
  try {
    const canonicalUrl = `${SOURCE}/?bmode=view&idx=${id}`;
    await navigateBoard(page, canonicalUrl, 30000);
    const ready = await page.waitForFunction(expected => {
      if (new URL(location.href).searchParams.get('idx') !== String(expected)) return false;
      return [...document.querySelectorAll('.board_txt_area,.board_view_body,.board_view .fr-view,.board_view .board-content,[class*="board_view"] [class*="editor"]')]
        .some(el => el.getClientRects().length && (el.innerText.trim() || el.querySelector('img')));
    }, id, { timeout: 25000 });
    await ready.dispose();
    // Re-read height on every scroll, including after lazy-loading expands the document.
    let reachedBottom = false;
    for (let i = 0; i < 240; i++) {
      const state = await page.evaluate(() => ({ y: window.scrollY, height: Math.max(document.body?.scrollHeight || 0, document.documentElement?.scrollHeight || 0), step: Math.max(400, Math.floor(window.innerHeight * 0.7)), viewport: window.innerHeight }));
      if (!state.height) throw new Error('본문 DOM 소실');
      if (state.y + state.viewport >= state.height - 4) {
        await page.waitForTimeout(550);
        const nextHeight = await page.evaluate(() => Math.max(document.body?.scrollHeight || 0, document.documentElement?.scrollHeight || 0));
        if (nextHeight === state.height) { reachedBottom = true; break; }
      }
      await page.evaluate(top => window.scrollTo(0, top), state.y + state.step);
      await page.waitForTimeout(160);
    }
    if (!reachedBottom) throw new Error('본문 끝까지 스크롤하지 못함');
    await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
    const capture = () => {
      const pageText = document.body?.innerText || '';
      const trim = value => String(value || '').replace(/\s+/g, ' ').trim();
      const titleCandidates = [
        document.querySelector('.board_view .title')?.textContent,
        document.querySelector('.board_txt_area h1')?.textContent,
        document.querySelector('[class*="board_title"]')?.textContent,
        document.querySelector('h1')?.textContent,
        document.title
      ].filter(Boolean).map(trim);
      const title = titleCandidates.find(text => /출고\s*후기/.test(text)) || titleCandidates[0] || '';

      // 원본 게시글을 담은 편집기만 선택한다. .board_view 전체를 선택하면
      // 아임웹의 공통 푸터/결제인증/관련 위젯이 함께 들어오는 경우가 있다.
      const selectors = [
        '.board_txt_area .fr-view', '.board_view_body .fr-view',
        '.board_txt_area .board_view_body', '.board_view_body .board_txt_area',
        '.board_txt_area', '.board_view_body',
        '.board_view .fr-view', '.board_view .board-content',
        '[class*="board_view"] [class*="editor"]',
        
      ].filter(Boolean);
      const candidates = [...new Set(selectors.flatMap(sel => [...document.querySelectorAll(sel)]))]
        .filter(el => !el.closest('header,footer,nav') && el.getClientRects().length > 0)
        .map(el => ({
          el,
          text: trim(el.innerText),
          count: el.querySelectorAll('img,picture,figure').length,
          size: el.outerHTML.length,
          // 메인 글의 필수 키워드로 광고/메뉴 블록을 구분한다.
          detail: /담당자|차량\s*모델명|진행\s*방식/.test(el.innerText || '')
        }))
        .filter(item => item.text.length > 0 || item.count > 0);
      const editorial = candidates.filter(item => !item.el.matches('.board_view'));
      // 편집기 영역 중 콘텐츠가 가장 많은 것을 먼저 고르되 같은 분량이면 좁은 영역 우선.
      // .board_view 최상위 요소는 더 정확한 편집기가 없을 때만 보조로 사용한다.
      const pool = editorial.length ? editorial : candidates;
      pool.sort((a, b) => Number(b.detail) - Number(a.detail) || b.count - a.count || b.text.length - a.text.length || a.size - b.size);
      const roots = pool.filter(item => !pool.some(other => other.el !== item.el && other.el.contains(item.el)));
      const root = roots.length === 1 || (roots.length > 1 && roots.every(item => item.text === roots[0].text && item.count === roots[0].count)) ? roots[0].el : null;

      const urlOf = raw => {
        if (!raw) return '';
        const value = String(raw).trim().replace(/&amp;/gi, '&').replace(/\\\//g, '/');
        try {
          const result = new URL(value, location.href);
          return /^https?:$/.test(result.protocol) ? result.href : '';
        } catch { return ''; }
      };
      const urlKey = raw => {
        try {
          const url = new URL(raw);
          // 썸네일과 원본은 주소가 다를 수 있지만 같은 파일이다.
          const parts = url.pathname.split('/').filter(Boolean);
          return `${url.hostname}/${parts.slice(-2).join('/').toLowerCase()}`;
        } catch { return String(raw || ''); }
      };
      const junkImage = (url, img) => {
        const details = [url, img?.getAttribute('alt'), img?.getAttribute('title'),
          img?.closest('a')?.getAttribute('href'), img?.parentElement?.getAttribute('title')].join(' ').toLowerCase();
        if (/escrow|에스크로|kbes|kb-escrow|안심결제|결제인증|favicon|avatar|profile|placeholder|loading|spinner|blank\.gif|transparent|\/logo[\/_\.]/i.test(details)) return true;
        const rect = img?.getBoundingClientRect();
        const width = Math.max(img?.naturalWidth || 0, rect?.width || 0);
        const height = Math.max(img?.naturalHeight || 0, rect?.height || 0);
        // 원본 출고 사진은 본문 폭을 사용하는 반면 KB 에스크로 등의 마크는 작다.
        // Small images can be part of the original review; retain them.
        return false;
      };
      const findImage = img => {
        const srcset = img.getAttribute('data-srcset') || img.getAttribute('srcset') || '';
        const values = [img.getAttribute('data-original'), img.getAttribute('data-original-src'),
          img.getAttribute('data-lazy-src'), img.getAttribute('data-src'),
          img.getAttribute('data-image'), img.getAttribute('src'), img.currentSrc,
          srcset.split(',').map(p => p.trim().split(/\s+/)[0]).filter(Boolean).at(-1)];
        const candidates = values.map(urlOf).filter(Boolean);
        return candidates.find(url => !junkImage(url, img)) || '';
      };

      const allowed = new Set(['DIV','SECTION','ARTICLE','P','BR','SPAN','FONT','STRONG','B','EM','I','U','S','SUB','SUP','H1','H2','H3','H4','H5','H6','BLOCKQUOTE','UL','OL','LI','FIGURE','IMG','HR','TABLE','TBODY','THEAD','TR','TD','TH']);
      const blocked = new Set(['SCRIPT','STYLE','NOSCRIPT','IFRAME','OBJECT','EMBED','SVG','BUTTON','FORM','INPUT','TEXTAREA','SELECT','VIDEO','AUDIO','CANVAS','HEADER','FOOTER','NAV','ASIDE']);
      const styleRules = [
        ['font-size', 'fontSize'], ['font-family','fontFamily'], ['font-weight','fontWeight'],
        ['font-style','fontStyle'], ['line-height','lineHeight'], ['letter-spacing','letterSpacing'],
        ['text-align','textAlign'], ['text-decoration','textDecorationLine'],
        ['color','color'], ['white-space','whiteSpace']
      ];
      const blockRules = [
        ['margin-top','marginTop'], ['margin-bottom','marginBottom'],
        ['padding-top','paddingTop'], ['padding-bottom','paddingBottom'],
        ['padding-left','paddingLeft'], ['padding-right','paddingRight']
      ];
      const safeStyle = (el, tag) => {
        const css = getComputedStyle(el);
        const styles = [];
        for (const [key, prop] of styleRules) {
          const value = css[prop];
          if (!value || /url\s*\(|expression\s*\(|javascript:|var\s*\(/i.test(value)) continue;
          if (key === 'font-family' && value.length > 180) continue;
          styles.push(`${key}:${value}`);
        }
        if (['DIV','SECTION','ARTICLE','P','H1','H2','H3','H4','H5','H6','FIGURE','LI','BLOCKQUOTE'].includes(tag)) {
          for (const [key, prop] of blockRules) {
            const value = css[prop];
            if (/^\d+(?:\.\d+)?px$/.test(value) && parseFloat(value) > 0 && parseFloat(value) < 300) styles.push(`${key}:${value}`);
          }
        }
        return styles.join(';');
      };
      const seenImages = new Set();
      const articleImages = [];
      let omittedImages = 0;
      let unresolvedImages = 0;
      let expectedImages = 0;
      let brokenImages = 0;
      let sourceText = '';
      let truncated = false;
      let duplicates = 0;
      let visited = 0;

      // HTML을 생으로 저장하지 않고, 텍스트/문단/이미지와 안전한 서식만 복사한다.
      // <br>, 빈 문단, inline span 서식을 보존하므로 원본의 줄바꿈과 여백이 유지된다.
      const serialize = (node, outParent) => {
        if (++visited > 100000) { truncated = true; return; }
        if (node.nodeType === Node.TEXT_NODE) {
          sourceText += node.nodeValue || '';
          outParent.appendChild(document.createTextNode(node.nodeValue || ''));
          return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        const tag = node.tagName;
        if (blocked.has(tag) || node.matches('[aria-hidden="true"]')) return;
        if (node.closest('footer,header,nav,aside,.footer,#footer,.site-footer,.footer-wrap')) return;
        if (tag === 'IMG' || tag === 'SOURCE') {
          if (tag === 'SOURCE') return;
          const url = findImage(node);
          if (!url) {
            omittedImages++;
            const raw = [node.getAttribute('src'),node.getAttribute('alt'),node.getAttribute('title'),node.closest('a')?.getAttribute('href')].join(' ');
            if (!/escrow|에스크로|kbes|안심결제|결제인증|favicon|avatar|profile|\/logo[\/_\.]/i.test(raw)) unresolvedImages++;
            return;
          }
          expectedImages++;
          if (!node.complete || !node.naturalWidth) brokenImages++;
          const key = urlKey(url);
          if (seenImages.has(key)) duplicates++;
          else { seenImages.add(key); articleImages.push(url); }
          const image = document.createElement('img');
          image.setAttribute('src', url);
          image.setAttribute('alt', trim(node.getAttribute('alt')).slice(0, 180));
          image.setAttribute('loading', 'lazy');
          image.setAttribute('referrerpolicy', 'no-referrer');
          const css = getComputedStyle(node);
          const sourceWidth = Math.max(node.getBoundingClientRect().width || 0, Number(node.getAttribute('width')) || 0);
          if (sourceWidth >= 150 && sourceWidth <= 2400) image.style.width = `${Math.round(sourceWidth)}px`;
          if (css.display === 'block') image.style.display = 'block';
          outParent.appendChild(image);
          return;
        }
        const to = allowed.has(tag) ? document.createElement(tag.toLowerCase()) : document.createElement('span');
        const styles = safeStyle(node, tag);
        if (styles) to.setAttribute('style', styles);
        outParent.appendChild(to);
        for (const child of node.childNodes) serialize(child, to);
      };
      let articleHtml = '';
      let body = '';
      let selected = 'none';
      let rootTextStyle = '';
      let serializedText = '';
      let serializedImages = 0;
      let expectedText = '';
      let savedImageUrls = [];
      if (root) {
        selected = `${root.tagName.toLowerCase()}${root.className && typeof root.className === 'string' ? '.' + root.className.trim().split(/\s+/).join('.') : ''}`.slice(0, 150);
        body = (root.innerText || '').replace(/\r/g, '');
        const wrapper = document.createElement('div');
        wrapper.className = 'review-original-content';
        rootTextStyle = safeStyle(root, root.tagName);
        if (rootTextStyle) wrapper.setAttribute('style', rootTextStyle);
        // 본문 root 자체의 블록 요소 여백은 제외하고 자식 문단 여백을 보존한다.
        for (const child of root.childNodes) serialize(child, wrapper);
        articleHtml = wrapper.outerHTML;
        serializedText = wrapper.textContent || '';
        savedImageUrls = [...wrapper.querySelectorAll('img[src]')].map(img => img.getAttribute('src'));
        serializedImages = savedImageUrls.length;
        // Independent source text count, before serialization, using the same explicit exclusions.
        const originalCopy = root.cloneNode(true);
        originalCopy.querySelectorAll([...blocked].map(tag => tag.toLowerCase()).join(',') + ',[aria-hidden="true"],.footer,#footer,.site-footer,.footer-wrap,source').forEach(el => el.remove());
        expectedText = originalCopy.textContent || '';
      }
      return {
        text: pageText, title,
        image: articleImages[0] || '',
        body, images: articleImages,
        articleHtml,
        contentBlocks: [],
        scrapeLog: { selected, count: articleImages.length, omittedImages, duplicates,
          textLength: body.length, htmlLength: articleHtml.length, expectedImages, serializedImages, unresolvedImages, brokenImages, truncated, textMatches: sourceText === serializedText && expectedText === serializedText, renderedText: serializedText, savedImageUrls }
      };
    };
    const valid = value => {
      const log = value?.scrapeLog;
      return Boolean(log && log.selected !== 'none' && !log.truncated && log.textMatches &&
        log.unresolvedImages === 0 && log.brokenImages === 0 && log.expectedImages === log.serializedImages &&
        (log.renderedText.trim() || log.serializedImages > 0));
    };
    let previous = await page.evaluate(capture);
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(850);
      const next = await page.evaluate(capture);
      if (valid(previous) && valid(next) && previous.body === next.body && previous.scrapeLog.renderedText === next.scrapeLog.renderedText &&
          previous.scrapeLog.serializedImages === next.scrapeLog.serializedImages && JSON.stringify(previous.scrapeLog.savedImageUrls) === JSON.stringify(next.scrapeLog.savedImageUrls)) {
        data = next;
        break;
      }
      previous = next;
    }
    if (!data) throw new Error(`상세 원문 불완전/변동: ${JSON.stringify({...previous.scrapeLog, renderedText: undefined, savedImageUrls: undefined})}`);
    // Verify the exact saved URLs, not just a lazy-loading placeholder or the list thumbnail.
    const badUrls = await page.evaluate(async urls => {
      const failed = [];
      for (let i = 0; i < urls.length; i += 4) {
        await Promise.all(urls.slice(i,i+4).map(url => new Promise(resolve => {
          const img = new Image();
          const finish = ok => { clearTimeout(timer); img.onload = img.onerror = null; if (!ok) failed.push(url); resolve(); };
          const timer = setTimeout(() => finish(false), 10000);
          img.onload = () => finish(img.naturalWidth > 0);
          img.onerror = () => finish(false);
          img.referrerPolicy = 'no-referrer';
          img.src = url;
        })));
      }
      return failed;
    }, [...new Set(data.scrapeLog.savedImageUrls)]);
    if (badUrls.length) throw new Error(`원문 사진 로드 실패 ${badUrls.length}장`);
    const { renderedText, savedImageUrls, ...log } = data.scrapeLog;
    console.log(`[본문 검증] id=${id} ${JSON.stringify(log)}`);
  } catch (error) {
    console.warn(`[상세 실패] ${id}: ${error.message}`);
    if (/HTTP (?:403|429)\b/.test(error.message)) throw error;
    return null;
  }

  const combinedText = `${data.text || ''}\n${item.text || ''}`;

  let date =
    item.listDate ||
    parseDate(data.text) ||
    parseDate(item.text);

  if (!date) {
    date = parseImageDate(item.image) || parseImageDate(data.image);
    if (date) {
      console.warn(`[날짜 보조] #${sourceOrder} id=${id} 날짜 텍스트가 없어 이미지 경로 날짜 ${isoDate(date)} 사용`);
    }
  }

  if (!date) {
    console.warn(`[건너뜀] #${sourceOrder} id=${id} 날짜를 상세/목록/이미지 경로 어디에서도 찾지 못함`);
    return null;
  }

  const cutoff = galleryStartDate();

  if (date < cutoff) {
    return { tooOld: true, date };
  }

  const model =
    labelValue(combinedText, '차량 모델명') ||
    clean(item.title).replace(/\s*출고\s*후기.*$/,'').trim();

  const validDetailTitle = normalizeReviewTitle(data.title);
  const validListTitle = normalizeReviewTitle(item.title);

  let title =
    validDetailTitle ||
    validListTitle ||
    normalizeReviewTitle(combinedText.split(/\n+/).find(line => /출고\s*후기/.test(line)) || '');

  title = normalizeReviewTitle(title);
  if (isInvalidTitle(title) || !title) {
    title = model ? `${model} 출고 후기입니다.` : '오토지니 출고 후기입니다.';
  }

  // 목록 카드 썸네일을 우선 사용하고, 없거나 비정상일 때 상세페이지 이미지를 사용한다.
  const listImage = normalizeImageCandidate(item.image || '');
  const image = !isJunkImageUrl(listImage) ? listImage : (data.image || '');
  if (!image || !(clean(data.body) || data.articleHtml || data.images?.length || data.contentBlocks?.length)) return null;

  return {
    id: String(id),
    title,
    brand: guessBrand(`${title} ${model}`),
    model,
    manager: labelValue(combinedText, '담당자'),
    color: labelValue(combinedText, '색상'),
    method: labelValue(combinedText, '진행 방식'),
    date: isoDate(date),
    image,
    body: data.body || '',
    images: data.images?.length ? data.images : (image ? [image] : []),
    contentBlocks: data.contentBlocks || [],
    articleHtml: data.articleHtml || '',
    detailVerified: { version: 3, textLength: data.scrapeLog.renderedText.length, imageCount: data.scrapeLog.serializedImages },
    url,
    sourceOrder
  };
}

// Verified per-review snapshots and persistent retry state. Existing published records are never
// overwritten with an incomplete candidate. Scheduled runs do not re-fetch archived IDs.
const raw = await fs.readFile(OUTPUT, 'utf8');
const payload = JSON.parse(raw);
const archived = Array.isArray(payload) ? payload : payload.reviews;
if (!Array.isArray(archived) || !archived.length) throw new Error('기존 후기 아카이브 오류: 저장 중단');
const ids = new Set();
for (const r of archived) {
  const id = String(r?.id ?? '');
  if (!/^\d+$/.test(id) || ids.has(id) || !r.title || !parseDate(r.date)) throw new Error('기존 후기 ID/날짜 오류: 저장 중단');
  ids.add(id);
}
const cutoff = galleryStartDate();
const oldReviews = archived.filter(r => parseDate(r.date) >= cutoff);
const oldById = new Map(oldReviews.map(r => [String(r.id), r]));
const metadata = Array.isArray(payload) ? {} : payload;
const excluded = new Set((metadata.excludedReviewIds || []).map(String));
const allowedMarket = market => market !== 'unknown' && (SITE_MARKET === 'both' || market === SITE_MARKET);
const pending = new Map((metadata.pendingNewReviews || []).filter(r => /^\d+$/.test(String(r.id)) && !ids.has(String(r.id))).map(r => [String(r.id), r]));
// full resumes a previously interrupted full run; after success, a new manual full starts over.
const resuming = MODE === 'full' && metadata.fullSync?.status === 'incomplete' && metadata.fullSync?.source !== 'shared-feed';
const verified = new Set(resuming ? (metadata.fullSync.verifiedIds || []).map(String) : []);
const fullStarted = resuming ? metadata.fullSync.startedAt : new Date().toISOString();
const normalizeItem = item => ({ ...item, id: String(item.id), listDate: item.listDate instanceof Date ? item.listDate : parseDate(item.listDate || item.text || '') });
const toPending = item => ({ ...item, listDate: item.listDate ? isoDate(item.listDate) : null });
function quality(r = {}) {
  const html = String(r.articleHtml || '');
  const text = html.replace(/<!--[^]*?-->/g,'').replace(/<[^>]*>/g,'').replace(/&(?:nbsp|#160|#x[aA]0|#8203|#x200[bB]);/gi,'').replace(/[\s\u200b\ufeff]/g,'');
  const images = [...html.matchAll(/<img\b[^>]*?\bsrc\s*=\s*["'](https?:\/\/[^"']+)["']/gi)].filter(m => !/escrow|에스크로|kbes|favicon|avatar|placeholder|\/logo[\/_\.]/i.test(m[1]));
  return { text: text.length, images: images.length };
}
function complete(r) {
  const q = quality(r);
  return Boolean(r?.detailVerified?.version === 3 && r.image && (q.text || q.images) && r.detailVerified.imageCount === q.images && r.articleHtml);
}
function wouldLose(old, next) {
  if (!old?.articleHtml) return false;
  const a = quality(old), b = quality(next);
  return b.images < a.images || b.text < a.text;
}
async function parseVerified(page, item) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await parseDetail(page, item);
      if (r?.tooOld || (r && !isInvalidTitle(r.title) && complete(r))) return r;
    } catch (error) {
      if (/HTTP (?:403|429)\b/.test(error.message)) throw error;
      console.warn(`[상세 재시도] ${item.id}: ${error.message}`);
    }
    if (attempt < 3) await sleep(attempt * 1500);
  }
  return null;
}
// Honor server-provided retry deadlines; remove the recognizable legacy local cooldown.
const activeAccess = activeAccessState(metadata);
if (activeAccess) {
  throw new Error(`원본 접근 제한 대기 중: ${activeAccess.retryNotBefore} (UTC) 이후 실행 가능. 기존 후기 및 수집 기록 유지.`);
}
const browser = await chromium.launch({headless: true});
const started = Date.now();
try {
  const context = await browser.newContext({locale:'ko-KR',viewport:{width:1440,height:1800}});
  const listPage = await context.newPage();
  const listResult = MODE === 'refresh' ? {items:[]} : await collectBoardOrder(listPage,resuming ? metadata.fullSync.listCheckpoint : null);
  const {items,checkpoint:listCheckpoint,error:listError,failedPage} = listResult;
  let sourceAccess = null;
  if (listError) {
    if (accessDenied(listError)) sourceAccess = accessState(listError);
    const issue = {stage:'list',page:failedPage,message:String(listError.message),recordedAt:new Date().toISOString()};
    for (const item of items.map(normalizeItem)) {
      if (!ids.has(item.id) && !excluded.has(item.id) && (!item.listDate || item.listDate >= cutoff)) pending.set(item.id,item);
    }
    const next = {...metadata,reviews:archived,count:archived.length,sourceAccess,lastCollectionIssue:issue,
      pendingNewReviews:[...pending.values()].map(normalizeItem).map(toPending)};
    if (MODE === 'full') next.fullSync = {...(resuming ? metadata.fullSync : {}),status:'incomplete',startedAt:fullStarted,verifiedIds:[...verified],listCheckpoint};
    await writeArchive(next);
    console.warn(`::warning::목록 ${failedPage}페이지 중단: ${listError.message}. 기존 후기 보존 / ${listCheckpoint.lastPage}페이지까지 기록 저장`);
    if (sourceAccess) console.warn(`::warning::${accessNotice(sourceAccess)}`);
  } else {
    if (MODE !== 'refresh' && !items.length) throw new Error('후기 목록이 비어 있음: 기존 데이터 유지');
    const listed = new Map(items.map(normalizeItem).map(i => [i.id, i]));
    const toItem = r => listed.get(String(r.id)) || normalizeItem({id:r.id,href:r.url,title:r.title,text:r.date,listDate:r.date,image:r.image,sourceOrder:r.sourceOrder});
    const within = item => !item.listDate || item.listDate >= cutoff;
    for (const item of listed.values()) if (!ids.has(item.id) && !excluded.has(item.id) && within(item)) pending.set(item.id,item);
    let targets;
    if (MODE === 'full') {
      // Even previously excluded IDs are reclassified in a full run. Include archived IDs no longer listed.
      const all = new Map([...(resuming ? metadata.fullSync.remainingItems || [] : []),...pending.values()].map(normalizeItem).filter(within).map(i => [i.id,i]));
      for (const item of listed.values()) if (within(item)) all.set(item.id,item);
      for (const old of oldReviews) all.set(String(old.id),toItem(old));
      targets = [...all.values()].filter(item => !verified.has(item.id));
    } else if (MODE === 'refresh') {
      targets = [oldById.has(TARGET_ID) ? toItem(oldById.get(TARGET_ID)) : {id:TARGET_ID,href:`${SOURCE}/?bmode=view&idx=${TARGET_ID}`,sourceOrder:0}];
    } else {
      targets = [...pending.values()].map(normalizeItem).filter(within);
      if (MODE === 'repair') targets.push(...oldReviews.filter(r => !complete(r)).map(toItem));
    }
    targets = [...new Map(targets.map(i => [String(i.id),i])).values()];
    console.log(`모드 ${MODE} / 기존 ${oldReviews.length} / 목록 ${items.length} / 상세 대상 ${targets.length} / 전체 이어받기 ${verified.size}`);
    const detailPage = targets.length ? await context.newPage() : null;
    const updates = new Map();
    const failed = [];
    let attempts = 0, errors = 0;
    const limit = MODE === 'full' ? Infinity : MAX_DETAIL_FETCHES_PER_RUN;
    const budget = MODE === 'full' ? 145 * 60_000 : 45 * 60_000;
    for (const item of targets) {
      if (attempts >= limit || Date.now() - started >= budget) break;
      const id = String(item.id), old = oldById.get(id);
      attempts++;
      let parsed;
      try { parsed = await parseVerified(detailPage,item); }
      catch (error) { failed.push(id); if (accessDenied(error)) sourceAccess=accessState(error); console.warn(`::warning::원본 접근 제한: ${error.message}. 다음 실행에서 재시도`); if(sourceAccess) console.warn(`::warning::${accessNotice(sourceAccess)}`); break; }
      if (parsed?.tooOld && !old) { pending.delete(id); verified.add(id); errors=0; continue; }
      if (!parsed || parsed.tooOld || wouldLose(old,parsed)) {
        failed.push(id);
        console.warn(`[미완료/기존 보호] ${id}`);
        if (++errors >= MAX_CONSECUTIVE_ERRORS) break;
        continue;
      }
      errors=0;
      const market = reviewMarket(parsed);
      if (!allowedMarket(market)) {
        if (market !== 'unknown' && !old) {
          excluded.add(id); pending.delete(id); verified.add(id);
          console.log(`[분류 제외 ${market}] ${id}`);
        } else { failed.push(id); console.warn(`[분류 미확정/기존 보호] ${id}`); }
        continue;
      }
      excluded.delete(id); pending.delete(id); verified.add(id);
      parsed.title = normalizeReviewTitle(parsed.title) || parsed.title;
      // Replace the entire detail as one validated snapshot, never combine a partial body with stale images.
      const merged = old ? {...old,...parsed,sourceOrder:old.sourceOrder ?? parsed.sourceOrder} : parsed;
      delete merged.pendingFullSync;
      updates.set(id,merged);
      console.log(`[${old?'원문 갱신':'신규 추가'} ${market}] ${id} ${parsed.title}`);
      await sleep(350);
    }
    const newReviews = [...updates.values()].filter(r => !oldById.has(String(r.id)));
    const result = [...newReviews,...oldReviews.map(r => updates.get(String(r.id)) || r)];
    if (updates.size) result.sort((a,b) => (parseDate(b.date)?.getTime() || 0) - (parseDate(a.date)?.getTime() || 0));
    if (!result.length) throw new Error('빈 후기 아카이브 저장 금지');
    if (MODE === 'refresh' && !updates.size && !sourceAccess) throw new Error(`지정 후기 ${TARGET_ID} 갱신 실패: 기존 파일 유지`);
    const remaining = [...new Set([...failed,...targets.slice(attempts).map(i => String(i.id))])];
    for (const id of [...pending.keys()]) if (ids.has(id) || excluded.has(id) || !within(normalizeItem(pending.get(id)))) pending.delete(id);
    const fullSync = MODE === 'full' ? {
      status: remaining.length ? 'incomplete' : 'complete', startedAt: fullStarted,
      ...(remaining.length ? {verifiedIds:[...verified],remainingIds:remaining,remainingItems:targets.filter(i => remaining.includes(String(i.id))).map(toPending),listCheckpoint} : {completedAt:new Date().toISOString(),verifiedCount:verified.size})
    } : metadata.fullSync;
    const issue = sourceAccess ? {stage:'detail',message:sourceAccess.reason,recordedAt:new Date().toISOString()} : null;
    const next = {...metadata,sourceAccess,lastCollectionIssue:issue,source:SOURCE,galleryStartDate: isoDate(cutoff), rollingMonths: ROLLING_MONTHS,order:'date-descending-archive-order-for-ties',count:result.length,reviews:result,
      excludedReviewIds:[...excluded].sort(),pendingNewReviews:[...pending.values()].map(normalizeItem).map(toPending),...(fullSync?{fullSync}:{})};
    const changed = JSON.stringify(archived) !== JSON.stringify(result);
    if (changed) next.generatedAt = new Date().toISOString();
    if (JSON.stringify(payload) !== JSON.stringify(next)) {
      await writeArchive(next);
    }
    console.log(`완료: 신규 ${newReviews.length} / 갱신 ${updates.size-newReviews.length} / 전체 ${result.length} / 미완료 ${remaining.length} / 신규 재시도 대기 ${pending.size}`);
    if (remaining.length) console.warn(`::warning::미완료 ID: ${remaining.join(', ')}. ${MODE==='full'?'full을 다시 실행하면 완료 ID를 제외하고 이어서 수집합니다.':'신규는 다음 예약 실행에서 재시도합니다.'}`);
    if (MODE === 'full') console.log(`전체 재수집 상태: ${fullSync.status}`);
  }
} finally { await browser.close(); }
