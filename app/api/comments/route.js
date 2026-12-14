import { NextResponse } from 'next/server';
import { Client } from '@notionhq/client';
import bookRecipes from '../../../content/book-recipes.json';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 책 방명록 — Notion "Reader Comments — 독자 댓글" 데이터베이스에 저장.
   /book 방명록에서 쓴 글은 '레시피 주소'가 guestbook, 레시피 페이지에서 쓴 글은 그 레시피 주소(꼬리표).
   방명록(slug=all)은 모든 글을, 레시피 페이지는 그 레시피 꼬리표가 붙은 글만 보여준다.
   '승인'에 체크한 글만 보인다. 이메일 등 개인정보는 받지 않는다. */
const DB = '436875b2-28fb-8184-888b-d25936b6d797';
const SLUGS = new Set([...bookRecipes.map((r) => r.slug), 'guestbook']);
const notion = () => (process.env.NOTION_TOKEN ? new Client({ auth: process.env.NOTION_TOKEN, timeoutMs: 15000 }) : null);
const txt = (p) => (p?.title || p?.rich_text || []).map((t) => t.plain_text).join('').trim();

// 같은 사람이 짧은 시간에 여러 번 올리는 것 막기 (서버 한 대 기준, 가벼운 장치)
const recent = new Map();
function tooFast(ip) {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  if (list.length >= 3) return true;
  list.push(now); recent.set(ip, list);
  return false;
}

export async function GET(req) {
  const slug = new URL(req.url).searchParams.get('slug') || '';
  if (slug !== 'all' && !SLUGS.has(slug)) return NextResponse.json({ ok: false, items: [] }, { status: 404 });
  const n = notion();
  if (!n) return NextResponse.json({ ok: true, items: [] });
  try {
    const r = await n.databases.query({
      database_id: DB,
      filter: slug === 'all'
        ? { property: '승인', checkbox: { equals: true } }
        : { and: [{ property: '레시피 주소', rich_text: { equals: slug } }, { property: '승인', checkbox: { equals: true } }] },
      sorts: [{ property: '작성일', direction: 'descending' }],
      page_size: 100,
    });
    const items = r.results.map((p) => ({
      slug: txt(p.properties['레시피 주소']) || 'guestbook', name: txt(p.properties['이름']), text: txt(p.properties['댓글']), reply: txt(p.properties['셰프 답글']),
      date: (p.properties['작성일']?.created_time || '').slice(0, 10).replace(/-/g, '.'),
    }));
    return NextResponse.json({ ok: true, items }, { headers: { 'Cache-Control': 's-maxage=60, stale-while-revalidate=300' } });
  } catch (e) {
    return NextResponse.json({ ok: false, items: [] }, { status: 502 });
  }
}

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ ok: false, error: 'bad' }, { status: 400 }); }
  const slug = String(b?.slug || ''), name = String(b?.name || '').trim(), text = String(b?.text || '').trim();
  // 스팸 막기: 사람에게 안 보이는 칸(website)이 채워졌거나, 화면을 연 지 3초 안에 보내면 조용히 무시
  if (b?.website || !(Number(b?.elapsed) > 3000)) return NextResponse.json({ ok: true });
  if (!SLUGS.has(slug)) return NextResponse.json({ ok: false, error: 'bad' }, { status: 400 });
  if (!name || name.length > 30 || text.length < 2 || text.length > 1000) return NextResponse.json({ ok: false, error: 'length' }, { status: 400 });
  if ((text.match(/https?:\/\//g) || []).length > 1) return NextResponse.json({ ok: false, error: 'links' }, { status: 400 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
  if (tooFast(ip)) return NextResponse.json({ ok: false, error: 'slow' }, { status: 429 });
  const n = notion();
  if (!n) return NextResponse.json({ ok: false, error: 'off' }, { status: 503 });
  try {
    await n.pages.create({
      parent: { database_id: DB },
      properties: {
        '이름': { title: [{ text: { content: name } }] },
        '댓글': { rich_text: [{ text: { content: text } }] },
        '레시피 주소': { rich_text: [{ text: { content: slug } }] },
        '승인': { checkbox: false },
      },
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: 'save' }, { status: 502 });
  }
}
