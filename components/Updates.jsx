// 첫 화면 '최근 업데이트' — 사이트 곳곳에 새로 올라온 글 중 최신 3개를 날짜와 함께 보여줌
// 날짜(added) = Notion에 그 페이지를 처음 만든 날. 10일 안이면 NEW 표시.
import lists from '../content/lists.json';
import recipes from '../content/recipes.json';
import popups from '../content/popups.json';
import book from '../content/book.json';
import dining from '../content/dining.json';

// Notion이 아니라 코드로 만든 페이지는 여기에 직접 한 줄 추가
const PAGES = [
  { added: '2026-12-20', href: '/book/how-i-wrote', kind: { kr: '책', en: 'Book' }, title: { kr: '책을 쓰며 AI에게 맡긴 일', en: 'What I handed to AI while writing my book' } },
];

const NEW_DAYS = 10;

function collect() {
  const all = [
    ...PAGES,
    ...recipes.map((r) => ({ added: r.added, href: `/recipes/${r.slug}`, kind: { kr: '지역 밥상', en: 'Regional Table' }, title: { kr: r.title, en: r.title } })),
    ...book.map((b) => ({ added: b.added, href: `/book/${b.slug}`, kind: { kr: '책', en: 'Book' }, title: { kr: b.title, en: b.title } })),
    ...popups.map((b) => ({ added: b.added, href: `/popups/${b.slug}`, kind: { kr: '팝업', en: 'Pop-up' }, title: { kr: b.title, en: b.title } })),
    ...dining.map((b) => ({ added: b.added, href: `/private-dining/${b.slug}`, kind: { kr: '다이닝', en: 'Dining' }, title: { kr: b.title, en: b.title } })),
    ...(lists.journal || []).map((j) => ({ added: j.added, href: '#journal', kind: { kr: '기록', en: 'Journal' }, title: { kr: j.kr, en: j.en || j.kr } })),
  ];
  return all.filter((x) => x.added && x.title.kr).sort((a, b) => b.added.localeCompare(a.added)).slice(0, 3);
}

export default function Updates() {
  const items = collect();
  if (!items.length) return null;
  const today = new Date(Date.now() + 9 * 3600e3);
  const isNew = (d) => (today - new Date(d + 'T00:00:00+09:00')) / 864e5 <= NEW_DAYS;
  return (
    <section className="updates wrap" aria-label="최근 업데이트">
      <p className="eyebrow"><span className="t-kr">최근 업데이트</span><span className="t-en">Latest</span></p>
      <ul>
        {items.map((x) => (
          <li key={x.href + x.added}>
            <a href={x.href}>
              <span className="u-meta">{x.added.replace(/-/g, '.')} · <span className="t-kr">{x.kind.kr}</span><span className="t-en">{x.kind.en}</span>{isNew(x.added) && <em className="u-new">NEW</em>}</span>
              <span className="u-title"><span className="t-kr">{x.title.kr}</span><span className="t-en">{x.title.en}</span></span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
