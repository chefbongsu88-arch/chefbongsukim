// 질문으로 시작하는 글 — content/features.json에 적힌 글만 이 모양으로 보여줌. 내용은 Notion 원문 그대로.
import features from '../content/features.json';
import recipes from '../content/recipes.json';
import { Body, Rich } from './RecipeBits';

const plain = (c = []) => c.map((s) => s.text).join('');
export const storyOf = (slug) => features.stories[slug];

// 대표 사진은 사진 설명으로 찾고, 없으면 원래 대표 사진을 쓴다
const coverOf = (r, f) => r.body?.find((b) => b.t === 'img' && b.cap === f.coverCaption)?.src || r.cover;

// 한국어를 1분에 약 500자 읽는 것으로 계산
const minutes = (blocks) => Math.max(1, Math.round(blocks.reduce((n, b) => n + plain(b.c).length + (b.items || []).reduce((m, it) => m + plain(it).length, 0), 0) / 500));

// "생미역 200g, 물 1,000g." → 재료와 분량. 모두 그램으로 적혀 있을 때만 표로 바꾼다
function amounts(text) {
  const rows = text.trim().replace(/\.$/, '').split(/,\s+/).map((x) => x.match(/^(.+?)\s+([\d,.~]+g)$/));
  return rows.length > 1 && rows.every(Boolean) ? rows.map((m) => [m[1], m[2]]) : null;
}

const tidy = (c) => c.map((s) => (s.href && s.text === s.href && /instagram\.com/.test(s.href) ? { ...s, text: '보러 가기 ↗' } : s));

function StoryBody({ r, f, cover }) {
  const blocks = r.body.filter((b) => !(b.t === 'img' && (b.src === cover || b.src === r.cover))).map((b) => (b.c ? { ...b, c: tidy(b.c) } : b));
  const parts = [{ kind: 'intro', items: [] }];
  for (const b of blocks) {
    if (b.t === 'h2') {
      const t = plain(b.c);
      parts.push({ kind: /\d인분/.test(t) ? 'recipe' : /^이 집 방식/.test(t) ? 'point' : 'text', head: b, title: t, items: [] });
    } else parts[parts.length - 1].items.push(b);
  }
  return parts.map((p, i) => {
    if (p.kind === 'intro') {
      const [date, first, ...rest] = p.items;
      return (
        <div key={i} className="st-intro">
          {date?.c && <p className="st-date">{plain(date.c)}</p>}
          {first?.c && <p className="st-first"><Rich c={first.c} /></p>}
          <Body blocks={rest} />
        </div>
      );
    }
    if (p.kind === 'point') {
      return <aside key={i} className="st-point"><small>{p.title}</small>{p.items.map((b, j) => <p key={j}><Rich c={b.c} /></p>)}</aside>;
    }
    if (p.kind === 'recipe') {
      const table = p.items[0]?.t === 'p' ? amounts(plain(p.items[0].c)) : null;
      const end = p.items.findIndex((b) => b.t === 'ol') + 1 || p.items.length;
      return (
        <div key={i}>
          <section className="rc-card-box" id="recipe">
            <p className="rc-card-label">RECIPE CARD</p>
            <h2>{p.title}</h2>
            {table && <div className="rc-table"><table><tbody>{table.map(([n, g]) => <tr key={n}><td>{n}</td><td className="st-g">{g}</td></tr>)}</tbody></table></div>}
            <Body blocks={p.items.slice(table ? 1 : 0, end)} />
          </section>
          <div className="st-note"><Body blocks={p.items.slice(end)} /></div>
        </div>
      );
    }
    const items = [...p.items];
    if (r.cover && r.cover !== cover && p.title.startsWith(f.oldCoverAfter)) items.splice(1, 0, { t: 'img', src: r.cover, cap: '' });
    return <Body key={i} blocks={[p.head, ...items]} />;
  });
}

export function Story({ r, f }) {
  const cover = coverOf(r, f);
  const next = recipes.find((x) => x.slug === f.next);
  const hasRecipe = r.body.some((b) => b.t === 'h2' && /\d인분/.test(plain(b.c)));
  return (
    <>
      <article className="rc st">
        <header className="st-top">
          {cover && <div className="st-cover"><img src={cover} alt={r.title} fetchPriority="high" /></div>}
          <div className="st-head">
            <p className="st-dish">{f.dish.kr}</p>
            <h1>{f.hook.kr}</h1>
            <dl className="st-facts">
              <div><dt>읽는 시간</dt><dd>약 {minutes(r.body)}분</dd></div>
              <div><dt>배운 곳</dt><dd>{f.place}</dd></div>
              <div><dt>배울 것</dt><dd>{f.learn}</dd></div>
            </dl>
            {hasRecipe && <p className="st-jump"><a href="#recipe">레시피부터 보기 ↓</a></p>}
          </div>
        </header>
        <div className="rc-body narrow st-body"><StoryBody r={r} f={f} cover={cover} /></div>
        {r.youtube && <p className="center" style={{ marginTop: 40 }}><a className="more" href={r.youtube} target="_blank" rel="noopener">영상으로 보기 ↗</a></p>}
      </article>
      {next && (
        <aside className="st-next" aria-label="다음 이야기">
          <a href={`/recipes/${next.slug}`}>
            {next.cover && <img src={next.cover} alt="" loading="lazy" />}
            <span className="tx"><small>다음 이야기</small><b>{next.title}</b><i>{next.intro}</i></span>
          </a>
          <p className="center"><a className="more" href="/recipes">지역 밥상 모두 보기 →</a></p>
        </aside>
      )}
    </>
  );
}

// 첫 화면 '이번 주 한 편'
export function WeekStory() {
  const f = features.stories[features.week];
  const r = recipes.find((x) => x.slug === features.week);
  if (!f || !r) return null;
  const cover = coverOf(r, f);
  const L = ({ v }) => <><span className="t-kr">{v.kr}</span><span className="t-en">{v.en}</span></>;
  return (
    <section className="wk" aria-label="이번 주 한 편">
      <a href={`/recipes/${r.slug}`}>
        {cover && <img src={cover} alt={r.title} />}
        <span className="wk-tx">
          <small><L v={{ kr: '이번 주 한 편', en: 'This week' }} /> · <L v={f.dish} /></small>
          <b><L v={f.hook} /></b>
          <i><L v={f.tease} /></i>
          <em><L v={{ kr: '이어서 읽기 →', en: 'Read on →' }} /></em>
        </span>
      </a>
    </section>
  );
}
