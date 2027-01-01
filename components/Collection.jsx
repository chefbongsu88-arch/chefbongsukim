// 프라이빗 다이닝 · 해외 팝업 · 책 페이지가 함께 쓰는 틀
import dining from '../content/dining.json';
import popups from '../content/popups.json';
import book from '../content/book.json';
import bookRecipes from '../content/book-recipes.json';
import site from '../content/site.json';

// 책 제목은 Notion Site Settings의 "Book (책 제목)"에서 바뀜 (가제)
export const BOOK = { title: site.book?.title || '삶이라는 요리에는 정해진 레시피가 없다', subtitle: site.book?.subtitle || '' };
import { SubNav, Body } from './RecipeBits';
import Comments from './Comments';

export const SECTIONS = {
  dining: {
    items: dining, base: '/private-dining', eyebrow: 'Private Dining', title: '프라이빗 다이닝',
    lead: '한국 곳곳에서 배운 지역 밥상을 바탕으로, 계절과 손님에 맞춰 차리는 코스입니다. 서울을 기반으로 집, 작업실, 행사 공간 어디든 찾아갑니다.',
    empty: '계절 코스를 준비하고 있습니다. 원하는 날짜와 인원을 먼저 알려주세요.',
    seo: '김봉수 셰프의 프라이빗 다이닝 — 서울 기반, 지역 밥상을 바탕으로 한 계절 코스',
  },
  popups: {
    items: popups, base: '/popups', eyebrow: 'Pop-ups & Collaborations', title: '팝업 · 협업 기록',
    lead: '하노이에서, 자카르타에서, 부안에서, 그리고 다음 도시에서. 한국 음식을 처음 맛보는 사람들과 함께한 자리의 기록입니다. 해외 팝업과 협업 제안은 언제든 열려 있습니다.',
    empty: '기록을 정리하고 있습니다.',
    seo: '김봉수 셰프의 팝업과 협업 기록 — 하노이, 자카르타, 부안, 그리고 다음 도시',
  },
  book: {
    items: book, base: '/book', eyebrow: `Book${BOOK.subtitle ? ' · ' + BOOK.subtitle : ''}`, title: `「${BOOK.title}」`,
    lead: '인생을 셋으로 나눈다면, 이 책은 그 첫 번째 삼분의 일이다. 대구의 가맥집에서 시작해 세계의 주방을 지나온 이야기와, 책 속 레시피를 이곳에 모아 둡니다.',
    empty: '곧 첫 이야기가 공개됩니다.',
    seo: `김봉수 셰프의 책 「${BOOK.title}」 — 책 속 레시피와 출간 소식`,
  },
};

const Foot = () => <footer><div className="sig">김봉수</div><p className="fine">© {new Date().getFullYear()} Bongsu Kim · chefbongsukim.com</p></footer>;
const Meta = ({ meta = [] }) => meta.length ? <p className="rc-meta">{meta.map((m) => <span key={m}>{m}</span>)}</p> : null;

export function Card({ base, it }) {
  return (
    <a className="rc-card" href={`${base}/${it.slug}`}>
      {it.cover ? <div className="ph has"><img src={it.cover} alt={it.title} loading="lazy" /></div> : <div className="ph grain"></div>}
      <Meta meta={it.meta} />
      <h3>{it.title}</h3>
      {it.intro && <p>{it.intro}</p>}
      {it.price && <p className="rc-price">{it.price}</p>}
    </a>
  );
}

// 책 레시피(QR) — 권별로 묶어서
export function BookRecipeList() {
  const vols = [...new Set(bookRecipes.map((r) => r.volume || '1권'))];
  if (!bookRecipes.length) return null;
  return (
    <section className="wrap rc-list" id="recipes">
      <p className="eyebrow center em">책 속 레시피 · Recipes from the book</p>
      {vols.map((v) => (
        <div key={v}>
          {vols.length > 1 && <h2 className="center vol-title">{v}</h2>}
          <div className="menu">{bookRecipes.filter((r) => (r.volume || '1권') === v).map((r) => (
            <a key={r.slug} className="rc-card" href={`/book/recipes/${r.slug}`}>
              {r.cover ? <div className="ph has"><img src={r.cover} alt={r.title} loading="lazy" /></div> : <div className="ph grain" data-shot={r.chapter}></div>}
              <p className="rc-meta"><span>{r.volume}</span>{r.chapter && <span>{r.chapter}</span>}</p>
              <h3>{r.title}</h3>
              {r.intro && <p>{r.intro}</p>}
            </a>))}</div>
        </div>
      ))}
    </section>
  );
}

export function ListPage({ k }) {
  const s = SECTIONS[k];
  return (
    <>
      <SubNav />
      <main>
        <section className="wrap center rc-intro">
          <p className="eyebrow em">{s.eyebrow}</p>
          <span className="dash"></span>
          <h1 className="title-lg">{s.title}</h1>
          <p className="lead narrow">{s.lead}</p>
        </section>
        {k === 'book' && <BookRecipeList />}
        {k === 'book' && <p className="center" style={{ marginTop: 32 }}><a className="btn" href="/book/how-i-wrote">책을 쓰며 AI에게 맡긴 일</a></p>}
        <section className="wrap rc-list">
          {k === 'book' && s.items.length > 0 && <p className="eyebrow center" style={{ marginTop: 56 }}>출간 전 기록</p>}
          {s.items.length
            ? <div className="menu">{s.items.map((it) => <Card key={it.slug} base={s.base} it={it} />)}</div>
            : k !== 'book' && <p className="center form-note">{s.empty}</p>}
          {k === 'book' && <Comments recipes={bookRecipes.map(({ slug, title }) => ({ slug, title }))} />}
          {k !== 'book' && <p className="center" style={{ marginTop: 48 }}><a className="btn" href="/#contact">문의하기 · Inquire</a></p>}
        </section>
      </main>
      <Foot />
    </>
  );
}

export function DetailPage({ k, slug }) {
  const s = SECTIONS[k];
  const it = s.items.find((x) => x.slug === slug);
  const others = s.items.filter((x) => x.slug !== slug).slice(0, 3);
  return (
    <>
      <SubNav />
      <main>
        <article className="rc wrap">
          <header className="center">
            <p className="eyebrow em"><a href={s.base}>{s.title}</a></p>
            <span className="dash"></span>
            <h1 className="title-lg">{it.title}</h1>
            <Meta meta={it.meta} />
            {it.intro && <p className="lead narrow">{it.intro}</p>}
            {it.partner && <p className="rc-from">함께한 곳 · {it.partner}{it.guests ? ` · ${it.guests}` : ''}</p>}
            {k === 'dining' && (it.price || it.guests) && <p className="rc-from">{[it.price, it.guests].filter(Boolean).join(' · ')}</p>}
          </header>
          {it.cover && <div className="rc-cover ph has"><img src={it.cover} alt={it.title} /></div>}
          <div className="rc-body narrow"><Body blocks={it.body.filter((b) => !(b.t === 'img' && b.src === it.cover))} /></div>
          <p className="center" style={{ marginTop: 48, display: 'flex', gap: 18, justifyContent: 'center', flexWrap: 'wrap' }}>
            {it.instagram && <a className="more" href={it.instagram} target="_blank" rel="noopener">Instagram ↗</a>}
            {k !== 'book' && <a className="btn" href="/#contact">문의하기 · Inquire</a>}
          </p>
        </article>
        {others.length > 0 && (
          <section className="wrap rc-list">
            <div className="menu">{others.map((o) => <Card key={o.slug} base={s.base} it={o} />)}</div>
          </section>
        )}
      </main>
      <Foot />
    </>
  );
}

export const listMeta = (k) => ({ title: `${SECTIONS[k].title} — 김봉수 Bongsu Kim`, description: SECTIONS[k].seo, alternates: { canonical: SECTIONS[k].base } });
export const detailMeta = (k, slug) => {
  const it = SECTIONS[k].items.find((x) => x.slug === slug); if (!it) return {};
  return { title: `${it.title} — 김봉수 Bongsu Kim`, description: it.intro, alternates: { canonical: `${SECTIONS[k].base}/${slug}` },
    openGraph: { title: it.title, description: it.intro, images: it.cover ? [{ url: it.cover }] : undefined } };
};
