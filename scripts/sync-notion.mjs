/**
 * Notion → content JSON 동기화
 * NOTION_TOKEN 이 있으면 Notion 데이터베이스(Now / Dishes / Events / Journal)와
 * Site Settings 페이지를 읽어 content/lists.json 과 content/site.json 을 갱신합니다.
 * 토큰이 없거나 Notion이 응답하지 않으면 아무것도 바꾸지 않습니다 (저장된 JSON 그대로 빌드).
 *
 * 준비: notion.so/profile/integrations 에서 연결(액세스 토큰)을 만들고,
 *       "Bongsu Kim — Website" 페이지의 ··· → 연결 → 그 연결을 추가.
 */
import { Client } from '@notionhq/client';
import fs from 'node:fs';
import path from 'node:path';

const TOKEN = process.env.NOTION_TOKEN;
// database id (데이터 소스 id가 아님)
const DB = {
  now: '123b9c14-ba73-46d4-a244-8ecbf1e0c261',
  dishes: 'd3e9418b-c6ef-408b-96bf-32dd377c6002',
  events: '0ccf73cc-bdda-408e-ae4d-5035cb8e78a3',
  journal: '77204fec-1519-40e2-b69f-2af56b6756d1',
  recipes: '427875b2-28fb-8152-86f7-e9973b42c8bc', // Recipes — 지역 밥상 아카이브
  dining: '427875b2-28fb-81b1-9466-e6d0b201a6a6',  // Private Dining — 코스
  popups: '427875b2-28fb-8167-9824-eb75643073ad',  // Pop-ups — 해외 팝업 기록
  book: '427875b2-28fb-817b-917c-cf7bc9965183',    // Book — 「김봉수의 ⅓」 출간 전 기록
  bookRecipes: '436875b2-28fb-8164-88d6-dd1753849f03', // Book Recipes — 책 레시피 (QR)
};
const SETTINGS_PAGE = '3d7875b2-28fb-815d-97b8-eef4c06543c4';
const ROOT = path.resolve(process.cwd());
const CONTENT = path.join(ROOT, 'content');
const IMG_DIR = path.join(ROOT, 'public', 'notion');

if (!TOKEN) { console.log('[sync] NOTION_TOKEN 없음 — 저장된 content JSON을 그대로 사용합니다.'); process.exit(0); }
const notion = new Client({ auth: TOKEN, timeoutMs: 20000 });

const text = (p) => (p?.title || p?.rich_text || []).map((t) => t.plain_text).join('').trim();
const sel = (p) => p?.select?.name || '';
const chk = (p) => !!p?.checkbox;
const url = (p) => p?.url || '';
const dateStart = (p) => p?.date?.start || '';
const dateFmt = (d) => (d ? d.slice(0, 7).replace('-', '.') : '');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';

// 제목이 조금 달라도 같은 항목으로 찾기 (공통 단어가 가장 많은 항목; 없으면 null)
const tokens = (s) => (s || '').toLowerCase().replace(/[「」『』"'“”‘’(),.:—–\-·]/g, ' ').split(/\s+/).filter((w) => w.length >= 2);
function findPrev(list, kr, en) {
  const exact = list.find((x) => x.kr === kr); if (exact) return exact;
  const t = new Set([...tokens(kr), ...tokens(en)]);
  let best = null, bestScore = 0;
  for (const x of list) {
    const score = [...new Set([...tokens(x.kr), ...tokens(x.en)])].filter((w) => t.has(w)).length;
    if (score > bestScore) { best = x; bestScore = score; }
  }
  return bestScore >= 2 ? best : null;
}
// 날짜: 2020.06 / 기간이면 2020.06–07 / 1월 1일이면 연도만
function whenFmt(p) {
  const s = p?.date?.start || '', e = p?.date?.end || '';
  if (!s) return '';
  if (s.endsWith('-01-01') && !e) return s.slice(0, 4);
  const a = s.slice(0, 7).replace('-', '.');
  if (!e || e.slice(0, 7) === s.slice(0, 7)) return a;
  return s.slice(0, 4) === e.slice(0, 4) ? `${a}–${e.slice(5, 7)}` : `${a}–${e.slice(0, 7).replace('-', '.')}`;
}

// Notion이 잠시 응답하지 않아도 빌드가 실패하지 않도록: 최대 3회 재시도
async function retry(fn, label) {
  let last;
  for (let i = 1; i <= 3; i++) {
    try { return await fn(); }
    catch (e) { last = e; console.warn(`[sync] ${label} 실패 (${i}/3): ${e.code || e.message}`); await new Promise((r) => setTimeout(r, 2000 * i)); }
  }
  throw last;
}
async function queryAll(id, sorts) {
  const out = []; let cursor;
  do {
    const r = await retry(() => notion.databases.query({ database_id: id, start_cursor: cursor, sorts }), 'DB 조회');
    out.push(...r.results); cursor = r.has_more ? r.next_cursor : undefined;
  } while (cursor);
  return out;
}
async function saveFile(prop, name) {
  const f = prop?.files?.[0]; if (!f) return null;
  const src = f.file?.url || f.external?.url; if (!src) return null;
  return saveUrl(src, name);
}
// Notion 사진 주소는 1시간 뒤 만료되므로 빌드 때 public/notion/ 으로 내려받아 둔다.
// 아이폰 사진(.heic)은 대부분의 브라우저가 못 보여주므로 jpg로 바꿔 저장한다.
async function saveUrl(src, name) {
  // 사이트 저장소(public/media)에 이미 있는 사진은 내려받지 않고 그대로 쓴다.
  const own = src.match(/^https?:\/\/(?:www\.)?chefbongsukim\.com(\/media\/[^?#]+)/);
  if (own && fs.existsSync(path.join(process.cwd(), 'public', own[1]))) return own[1];
  try {
    fs.mkdirSync(IMG_DIR, { recursive: true });
    const res = await fetch(src, { signal: AbortSignal.timeout(30000) }); if (!res.ok) return null;
    let buf = Buffer.from(await res.arrayBuffer());
    const clean = src.split('?')[0];
    const isHeic = /\.(heic|heif)$/i.test(clean) || /image\/hei[cf]/i.test(res.headers.get('content-type') || '');
    let ext;
    if (isHeic) {
      const { default: convert } = await import('heic-convert');
      buf = Buffer.from(await convert({ buffer: buf, format: 'JPEG', quality: 0.82 }));
      ext = 'jpg';
    } else {
      ext = (clean.match(/\.(jpe?g|png|webp|gif|mp4|mov|webm)$/i) || [, 'jpg'])[1].toLowerCase();
    }
    fs.writeFileSync(path.join(IMG_DIR, `${name}.${ext}`), buf);
    return `/notion/${name}.${ext}`;
  } catch (e) { console.warn(`[sync] 이미지 내려받기 실패 (${name}):`, e.message); return null; }
}

// 레시피 본문: Notion 블록 → 사이트에서 그릴 수 있는 간단한 구조
// 규칙: 회색/노란 박스(callout)는 내부 메모라 올리지 않음. "원본 메모" 제목부터 아래는 올리지 않음.
const rich = (rt = []) => rt.map((t) => ({ text: t.plain_text, b: !!t.annotations?.bold, i: !!t.annotations?.italic, href: t.href || undefined })).filter((s) => s.text);
const plain = (rt = []) => rt.map((t) => t.plain_text).join('').trim();
async function listChildren(id) {
  const out = []; let cursor;
  do {
    const r = await retry(() => notion.blocks.children.list({ block_id: id, start_cursor: cursor, page_size: 100 }), '레시피 본문');
    out.push(...r.results); cursor = r.has_more ? r.next_cursor : undefined;
  } while (cursor);
  return out;
}
async function recipeBody(pageId, slugBase) {
  const blocks = await listChildren(pageId);
  const out = []; let imgN = 0; let raw = false; const gallery = [];
  for (const b of blocks) {
    const v = b[b.type] || {};
    if (b.type.startsWith('heading') && /원본\s*메모/.test(plain(v.rich_text))) { raw = true; continue; }
    // '원본 메모' 아래는 글은 올리지 않고, 현장 사진만 모아 '현장 사진'으로 보여준다
    if (raw) {
      if (b.type === 'image') {
        const src = v.file?.url || v.external?.url;
        const saved = src && await saveUrl(src, `${slugBase}-${++imgN}`);
        if (saved) gallery.push(saved);
      }
      continue;
    }
    switch (b.type) {
      case 'heading_1': case 'heading_2': out.push({ t: 'h2', c: rich(v.rich_text) }); break;
      case 'heading_3': out.push({ t: 'h3', c: rich(v.rich_text) }); break;
      case 'paragraph': if (plain(v.rich_text)) out.push({ t: 'p', c: rich(v.rich_text) }); break;
      case 'quote': out.push({ t: 'quote', c: rich(v.rich_text) }); break;
      case 'bulleted_list_item': case 'numbered_list_item': {
        const t = b.type === 'bulleted_list_item' ? 'ul' : 'ol';
        const last = out[out.length - 1];
        if (last && last.t === t) last.items.push(rich(v.rich_text)); else out.push({ t, items: [rich(v.rich_text)] });
        break;
      }
      case 'table': {
        const rows = (await listChildren(b.id)).filter((r) => r.type === 'table_row').map((r) => r.table_row.cells.map((c) => plain(c)));
        out.push({ t: 'table', head: !!v.has_column_header, rows });
        break;
      }
      case 'image': {
        const src = v.file?.url || v.external?.url; if (!src) break;
        const saved = await saveUrl(src, `${slugBase}-${++imgN}`);
        if (saved) out.push({ t: 'img', src: saved, cap: plain(v.caption) });
        break;
      }
      case 'video': {
        // Notion에 올린 영상 파일만 (유튜브 등 외부 링크는 건너뜀)
        // 단, 이 사이트의 /media/ 에 올려 둔 영상 주소는 쓴다. 같은 이름의 .jpg가 있으면 '눌러서 보는 릴스'로 보여준다
        const ownVideo = /^https?:\/\/(www\.)?chefbongsukim\.com\/media\//.test(v.external?.url || '') ? v.external.url : null;
        const src = v.file?.url || ownVideo; if (!src) break;
        const saved = await saveUrl(src, `${slugBase}-v${++imgN}`);
        const poster = saved?.startsWith('/media/') ? saved.replace(/\.\w+$/, '.jpg') : null;
        const hasPoster = poster && fs.existsSync(path.join(process.cwd(), 'public', poster));
        if (saved) out.push({ t: 'video', src: saved, cap: plain(v.caption), poster: hasPoster ? poster : undefined });
        break;
      }
      default: break; // callout, divider, 회의록 등은 건너뜀
    }
  }
  // 본문에 사진을 직접 넣은 글(블로그형)은 원본 메모 사진을 따로 모으지 않는다
  if (gallery.length && !out.some((x) => x.t === 'img')) out.push({ t: 'gallery', imgs: gallery });
  return out;
}

async function main() {
  const lists = JSON.parse(fs.readFileSync(path.join(CONTENT, 'lists.json'), 'utf8'));
  const site = JSON.parse(fs.readFileSync(path.join(CONTENT, 'site.json'), 'utf8'));

  // Now
  {
    const rows = await queryAll(DB.now, [{ property: 'Order', direction: 'ascending' }]);
    const items = rows.filter((r) => chk(r.properties['Active'])).map((r) => ({ kr: text(r.properties['What (KR)']), en: text(r.properties['What (EN)']), link: url(r.properties['Link']) || undefined }));
    if (items.length) lists.now = items;
  }
  // Dishes
  {
    const rows = await queryAll(DB.dishes, [{ property: 'Order', direction: 'ascending' }]);
    const items = [];
    for (const r of rows) {
      const p = r.properties; if (!chk(p['Show on site'])) continue;
      const kr = text(p['Name (KR)']);
      const prev = findPrev(lists.dishes, kr, text(p['Name (EN)']));
      items.push({ kr, en: text(p['Name (EN)']), origin: text(p['Origin']), image: (await saveFile(p['Photo'], 'dish-' + slug(kr))) || prev?.image || null, fit: prev?.fit, sample: prev?.sample, link: prev?.link, desc: { kr: text(p['One-liner (KR)']), en: text(p['One-liner (EN)']) } });
    }
    if (items.length) lists.dishes = items;
  }
  // Events (Upcoming → now section, Past → archive)
  {
    const rows = await queryAll(DB.events, [{ property: 'Date', direction: 'descending' }]);
    const up = [], past = [];
    for (const r of rows) {
      const p = r.properties; const st = sel(p['Status']); if (st === 'Draft') continue;
      const kr = text(p['Title (KR)']), en = text(p['Title (EN)']);
      if (st === 'Upcoming') { up.push({ kr, en, type: sel(p['Type']), when: whenFmt(p['Date']), date: dateStart(p['Date']).replace(/-/g, '.'), desc: { kr: text(p['Description (KR)']), en: text(p['Description (EN)']) } }); continue; }
      const notionType = sel(p['Type']);
      const prev = notionType === '기사' ? null : findPrev(lists.events, kr, en); // 기사는 예전 항목과 섞지 않음
      // 링크: Notion 'Description (KR)'에 주소(https://…)가 있으면 그 주소로 (유튜브 → "영상 보기", 그 외 → "기사 보기"), 없으면 기존 링크 유지
      const rtKR = p['Description (KR)']?.rich_text || [];
      const urlInDesc = [text(p['Description (KR)']), ...rtKR.map((x) => x.href || '')].join(' ').match(/https?:\/\/[^\s)]+/);
      let link = prev?.link;
      if (urlInDesc) {
        const href = urlInDesc[0];
        const isVideo = /youtube\.com|youtu\.be|vimeo\.com/.test(href);
        const isInsta = /instagram\.com/.test(href);
        const isOwn = /chefbongsukim\.com/.test(href); // 내 사이트 안 기록(팝업 상세 등)
        link = prev?.link?.href === href ? prev.link : isOwn
          ? { href: href.replace(/^https?:\/\/(www\.)?chefbongsukim\.com/, '') || '/', kr: '기록 보기 →', en: 'Read the story →' }
          : { href, kr: isVideo ? '영상 보기 ↗' : isInsta ? '인스타그램 보기 ↗' : '기사 보기 ↗', en: isVideo ? 'Watch ↗' : isInsta ? 'View on Instagram ↗' : 'Read the article ↗' };
      }
      // 유형 표기: 기존 표기(Netflix/TV…)가 있으면 유지, 없으면 Notion 유형을 영문 태그로
      const TYPE_EN = { '기사': 'Press', '대회': 'Competition', '콜라보': 'Project', '출연·강연': 'TV', '팝업': 'Pop-up', '케이터링': 'Catering', '워크숍': 'Workshop' };
      // 기사 유형은 설명(주소 제외)을 한 줄 요약으로 함께 표시
      const stripUrl = (t) => t.replace(/https?:\/\/[^\s)]+/g, '').replace(/\s+$/, '').trim();
      const desc = notionType === '기사' ? { kr: stripUrl(text(p['Description (KR)'])), en: stripUrl(text(p['Description (EN)'])) } : undefined;
      // 사진: Notion Cover가 있으면 그것, 없으면 기존 사진 유지
      past.push({ kr, en, type: prev?.type || TYPE_EN[notionType] || notionType, when: whenFmt(p['Date']), image: (await saveFile(p['Cover'], 'ev-' + slug(kr))) || prev?.image || null, link, desc });
    }
    lists.upcoming = up;
    if (past.length) lists.events = past;
  }
  // Journal
  {
    const rows = await queryAll(DB.journal, [{ property: 'Date', direction: 'descending' }]);
    const items = [];
    for (const r of rows) {
      const p = r.properties; if (sel(p['Status']) !== 'Published') continue;
      const blocks = await retry(() => notion.blocks.children.list({ block_id: r.id, page_size: 100 }), 'Journal 본문');
      // 링크·페이지 멘션은 주소를 함께 남김 (사이트에서 클릭 가능한 링크로 바뀜)
      const para = (b) => b.paragraph.rich_text.map((t) => {
        if (t.type === 'mention') return t.href || t.plain_text;
        if (t.href && t.href !== t.plain_text && !/^https?:\/\//.test(t.plain_text)) return `${t.plain_text} ${t.href}`;
        return t.plain_text;
      }).join('');
      const divider = blocks.results.findIndex((b) => b.type === 'divider');
      const before = blocks.results.slice(0, divider < 0 ? undefined : divider).filter((b) => b.type === 'paragraph').map(para).join('\n\n');
      const after = divider < 0 ? '' : blocks.results.slice(divider + 1).filter((b) => b.type === 'paragraph').map(para).join('\n\n');
      items.push({ added: r.created_time.slice(0, 10), date: dateFmt(dateStart(p['Date'])), kr: text(p['Title (KR)']), en: text(p['Title (EN)']), body: { kr: before, en: after || before } });
    }
    if (items.length) lists.journal = items;
  }
  // Site Settings page: "- 헤드라인 KR:" / "- KR:" 줄을 몇 개 필드에 반영
  {
    const blocks = await retry(() => notion.blocks.children.list({ block_id: SETTINGS_PAGE, page_size: 100 }), 'Site Settings');
    let section = '';
    const get = (b) => (b[b.type]?.rich_text || []).map((t) => t.plain_text).join('').trim();
    const kv = {}; const ig = [];
    for (const b of blocks.results) {
      if (b.type.startsWith('heading')) { section = get(b); continue; }
      const t = get(b); const m = t.match(/^(헤드라인 KR|헤드라인 EN|KR|EN|제목|부제)\s*:\s*(.*)$/);
      if (m) { kv[`${section}|${m[1]}`] = m[2]; }
      // "Instagram" 제목 아래에 있는 게시물 링크(본문 또는 링크 속성) 수집
      if (/instagram/i.test(section)) {
        // 한 줄에 링크 하나만: 보이는 글자의 링크를 우선, 없으면 숨은 링크(href)
        const rt = b[b.type]?.rich_text || [];
        const re = /https?:\/\/(www\.)?instagram\.com\/(p|reel)\/[A-Za-z0-9_-]+/;
        const m = t.match(re) || rt.map((x) => x.href || '').join(' ').match(re);
        if (m) { const clean = m[0].replace(/^https?:\/\/instagram\.com/, 'https://www.instagram.com') + '/'; if (!ig.includes(clean)) ig.push(clean); }
      }
    }
    site.instagramPosts = ig;
    if (kv['Hero|헤드라인 KR']) site.headline.kr = kv['Hero|헤드라인 KR'];
    if (kv['Hero|헤드라인 EN']) site.headline.en = kv['Hero|헤드라인 EN'];
    if (kv['About|KR']) site.about.bio.kr = kv['About|KR'];
    if (kv['About|EN']) site.about.bio.en = kv['About|EN'];
    // 책 제목: Site Settings의 "Book (책 제목)" 아래 '제목:' '부제:' 줄
    const bookKey = Object.keys(kv).find((k) => /^Book\s*\(/.test(k) && k.endsWith('|제목'));
    if (bookKey) {
      const sec = bookKey.split('|')[0];
      site.book = { title: kv[bookKey], subtitle: kv[`${sec}|부제`] || '' };
    }
  }

  // Recipes — '홈페이지 공개'에 체크한 것만, 기록일 최신순
  let recipes = null;
  try {
    const rows = await queryAll(DB.recipes, [{ property: '기록일', direction: 'descending' }]);
    recipes = [];
    for (const r of rows) {
      const p = r.properties; if (!chk(p['홈페이지 공개'])) continue;
      if (sel(p['공개 확인']) === '확인 전') continue; // 선생님 자료 등 확인이 끝나지 않은 글은 올리지 않음
      const id = r.id.replace(/-/g, '').slice(-12);
      const title = text(p['요리명']);
      const body = await recipeBody(r.id, 'rc-' + id);
      const cover = (await saveFile(p['대표 사진'], 'rc-' + id + '-cover')) || body.find((x) => x.t === 'img')?.src || body.find((x) => x.t === 'gallery')?.imgs[0] || null;
      recipes.push({
        slug: id, added: r.created_time.slice(0, 10), title, kind: sel(p['글 종류']) || '레시피', region: sel(p['지역']),
        seasons: (p['계절']?.multi_select || []).map((o) => o.name),
        ingredients: (p['주재료']?.multi_select || []).map((o) => o.name),
        intro: text(p['한 줄 소개']), learnedFrom: text(p['배운 곳·사람']),
        date: dateFmt(dateStart(p['기록일'])), youtube: url(p['유튜브 링크']) || undefined,
        cover, body,
      });
    }
  } catch (e) { console.warn('[sync] 레시피 동기화 실패 — 저장된 recipes.json 사용', e?.code || e?.message); }
  if (recipes) fs.writeFileSync(path.join(CONTENT, 'recipes.json'), JSON.stringify(recipes, null, 2));

  // 책 레시피(QR) — '홈페이지 공개'에 체크한 것만. 주소(slug)는 Notion '주소' 칸 그대로(인쇄된 QR과 연결되므로 자동 생성하지 않음)
  try {
    const rows = await queryAll(DB.bookRecipes, [{ property: '순서', direction: 'ascending' }]);
    const prevList = (() => { try { return JSON.parse(fs.readFileSync(path.join(CONTENT, 'book-recipes.json'), 'utf8')); } catch { return []; } })();
    const items = []; const seen = new Set();
    for (const r of rows) {
      const p = r.properties; if (!chk(p['홈페이지 공개'])) continue;
      const s = text(p['주소']).toLowerCase();
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) || seen.has(s)) { console.warn(`[sync] 책 레시피 주소가 비었거나 잘못됨/중복: "${s}" — 건너뜀`); continue; }
      seen.add(s);
      const id = r.id.replace(/-/g, '').slice(-12);
      const body = await recipeBody(r.id, 'br-' + id);
      const localPhoto = fs.existsSync(path.join('public', 'book-photos', s + '.jpg')) ? `/book-photos/${s}.jpg` : null; // Notion에 사진이 없으면 저장소 사진 사용
      const cover = (await saveFile(p['대표 사진'], 'br-' + id + '-cover')) || localPhoto || body.find((x) => x.t === 'img')?.src || null;
      items.push({ slug: s, title: text(p['요리명']), volume: sel(p['권']) || '1권', chapter: text(p['장']), intro: text(p['한 줄 소개']), printed: chk(p['QR 인쇄됨']), cover, body });
    }
    // 안전장치: 이미 인쇄된(QR 인쇄됨) 레시피가 이번에 빠졌으면 예전 내용을 그대로 남겨 QR이 죽지 않게 한다
    for (const old of prevList) {
      if (old.printed && !seen.has(old.slug)) { console.warn(`[sync] 인쇄된 레시피 "${old.slug}"가 Notion에서 빠짐 — 예전 내용 유지`); items.push(old); }
    }
    fs.writeFileSync(path.join(CONTENT, 'book-recipes.json'), JSON.stringify(items, null, 2));
    console.log('[sync] 책 레시피', items.length);
  } catch (e) { console.warn('[sync] 책 레시피 동기화 실패 — 저장된 book-recipes.json 사용', e?.code || e?.message); }

  // 프라이빗 다이닝 · 해외 팝업 · 책 — 같은 방식(Notion 페이지 본문을 그대로 옮김)
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
  const COLLECTIONS = [
    { key: 'dining', file: 'dining.json', sorts: [{ property: '순서', direction: 'ascending' }],
      show: (p) => chk(p['홈페이지 공개']),
      map: (p) => ({ title: text(p['코스명']), intro: text(p['한 줄 소개']), price: text(p['1인 가격']), guests: text(p['인원']),
        meta: [(p['계절']?.multi_select || []).map((o) => o.name).join(' · '), text(p['인원'])] }) },
    { key: 'popups', file: 'popups.json', sorts: [{ property: '날짜', direction: 'descending' }],
      show: (p) => chk(p['홈페이지 공개']),
      map: (p) => ({ title: text(p['제목']), intro: text(p['한 줄 소개']), partner: text(p['함께한 곳']), guests: text(p['손님 수']), instagram: url(p['인스타 링크']) || undefined,
        meta: [[text(p['도시']), sel(p['나라'])].filter((x) => x && x !== '기타').join(', '), whenFmt(p['날짜'])] }) },
    { key: 'book', file: 'book.json', sorts: [{ property: '공개일', direction: 'descending' }],
      // 출판사 승인 + 홈페이지 공개 + 공개일이 오늘이거나 지난 것만
      show: (p) => chk(p['홈페이지 공개']) && sel(p['출판사 확인']) === '승인' && (!dateStart(p['공개일']) || dateStart(p['공개일']).slice(0, 10) <= today),
      map: (p) => ({ title: text(p['제목']), intro: text(p['한 줄 소개']), kind: sel(p['유형']),
        meta: [sel(p['유형']), dateStart(p['공개일']).slice(0, 10).replace(/-/g, '.')] }) },
  ];
  const counts = {};
  for (const c of COLLECTIONS) {
    try {
      const rows = await queryAll(DB[c.key], c.sorts);
      const items = [];
      for (const r of rows) {
        const p = r.properties; if (!c.show(p)) continue;
        const id = r.id.replace(/-/g, '').slice(-12);
        const body = await recipeBody(r.id, `${c.key}-${id}`);
        const cover = (await saveFile(p['대표 사진'], `${c.key}-${id}-cover`)) || body.find((x) => x.t === 'img')?.src || body.find((x) => x.t === 'gallery')?.imgs[0] || null;
        const m = c.map(p);
        items.push({ slug: id, added: r.created_time.slice(0, 10), ...m, meta: m.meta.filter(Boolean), cover, body });
      }
      fs.writeFileSync(path.join(CONTENT, c.file), JSON.stringify(items, null, 2));
      counts[c.key] = items.length;
    } catch (e) { console.warn(`[sync] ${c.key} 동기화 실패 — 저장된 ${c.file} 사용`, e?.code || e?.message); counts[c.key] = '유지'; }
  }
  console.log('[sync] 다이닝/팝업/책', JSON.stringify(counts));

  fs.writeFileSync(path.join(CONTENT, 'lists.json'), JSON.stringify(lists, null, 2));
  fs.writeFileSync(path.join(CONTENT, 'site.json'), JSON.stringify(site, null, 2));
  console.log(`[sync] 완료 — now ${lists.now.length}, dishes ${lists.dishes.length}, upcoming ${lists.upcoming.length}, events ${lists.events.length}, journal ${lists.journal.length}, recipes ${recipes ? recipes.length : '유지'}, instagram ${(site.instagramPosts || []).length}`);
}

// 네이버 블로그 최신 글 — RSS(https://rss.blog.naver.com/아이디)를 읽어 content/naver.json 에 저장.
// 블로그 설정에서 '외부 보내기 허용'이 켜져 있어야 글이 나온다. 실패하면 저장된 파일을 그대로 쓴다.
const NAVER_ID = process.env.NAVER_BLOG_ID || 'young45681';
async function syncNaver() {
  const file = path.join(CONTENT, 'naver.json');
  try {
    const res = await fetch(`https://rss.blog.naver.com/${NAVER_ID}.xml`, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 chefbongsukim-sync' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const pick = (blk, tag) => { const m = blk.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`)); return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '').trim() : ''; };
    const clean = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 6).map(([, b]) => {
      const d = new Date(pick(b, 'pubDate'));
      const link = pick(b, 'link').split('?')[0];
      const desc = clean(pick(b, 'description'));
      return { title: clean(pick(b, 'title')), link, date: isNaN(d) ? '' : new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '.'), excerpt: desc.length > 90 ? desc.slice(0, 90) + '…' : desc, category: clean(pick(b, 'category')) };
    }).filter((x) => x.title && x.link);
    fs.writeFileSync(file, JSON.stringify({ id: NAVER_ID, url: `https://blog.naver.com/${NAVER_ID}`, items }, null, 2));
    console.log(`[sync] 네이버 블로그 ${items.length}개`);
  } catch (e) { console.warn('[sync] 네이버 블로그 RSS 실패 — 저장된 naver.json 사용', e?.message); }
}
await syncNaver();

try {
  await main();
} catch (e) {
  console.warn('[sync] Notion 동기화 실패 — 저장된 content JSON으로 빌드합니다.', e?.code || e?.message || e);
  process.exit(0);
}
