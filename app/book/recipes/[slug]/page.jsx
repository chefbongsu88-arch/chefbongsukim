import list from '../../../../content/book-recipes.json';
import site from '../../../../content/site.json';
import { SubNav, Body } from '../../../../components/RecipeBits';
import Comments from '../../../../components/Comments';
import { notFound } from 'next/navigation';

export const dynamicParams = false;
export function generateStaticParams() { return list.map((r) => ({ slug: r.slug })); }

const bookTitle = () => site.book?.title || '삶이라는 요리에는 정해진 레시피가 없다';

export function generateMetadata({ params }) {
  const r = list.find((x) => x.slug === params.slug); if (!r) return {};
  const title = `${r.title} — 「${bookTitle()}」 레시피`;
  return { title, description: r.intro, alternates: { canonical: `/book/recipes/${r.slug}` },
    openGraph: { title, description: r.intro, type: 'article', images: r.cover ? [{ url: r.cover }] : undefined } };
}

export default function BookRecipe({ params }) {
  const r = list.find((x) => x.slug === params.slug);
  if (!r) notFound();
  const others = list.filter((x) => x.slug !== r.slug);
  const jsonLd = { '@context': 'https://schema.org', '@type': 'Recipe', name: r.title, description: r.intro,
    author: { '@type': 'Person', name: '김봉수 Bongsu Kim' }, recipeCuisine: 'Korean', image: r.cover ? [r.cover] : undefined };
  return (
    <>
      <SubNav />
      <main>
        <article className="rc wrap">
          <header className="center">
            <p className="eyebrow em"><a href="/book">「{bookTitle()}」 레시피</a></p>
            <span className="dash"></span>
            <h1 className="title-lg">{r.title}</h1>
            <p className="rc-meta">{[r.volume, r.chapter].filter(Boolean).map((x) => <span key={x}>{x}</span>)}</p>
            {r.intro && <p className="lead narrow">{r.intro}</p>}
            <p className="rc-from">책 {r.chapter ? `${r.chapter}에` : '속에'} 나오는 레시피입니다.</p>
          </header>
          {r.cover && <div className="rc-cover ph has"><img src={r.cover} alt={r.title} /></div>}
          <div className="rc-body narrow"><Body blocks={r.body.filter((b) => !(b.t === 'img' && b.src === r.cover))} /></div>
        </article>
        <div className="wrap"><Comments slug={r.slug} recipeTitle={r.title} /></div>
        {others.length > 0 && (
          <section className="wrap rc-list">
            <p className="eyebrow center">책 속의 다른 레시피</p>
            <div className="menu">{others.map((o) => (
              <a key={o.slug} className="rc-card" href={`/book/recipes/${o.slug}`}>
                {o.cover ? <div className="ph has"><img src={o.cover} alt={o.title} loading="lazy" /></div> : <div className="ph grain" data-shot={o.chapter}></div>}
                <p className="rc-meta"><span>{o.volume}</span><span>{o.chapter}</span></p>
                <h3>{o.title}</h3>{o.intro && <p>{o.intro}</p>}
              </a>))}</div>
          </section>
        )}
        <p className="center qr-dl">
          <span>인쇄용 QR</span>
          <a href={`/qr/${r.slug}.svg`} download>SVG</a>
          <a href={`/qr/${r.slug}.png`} download>PNG</a>
        </p>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </main>
      <footer><div className="sig">김봉수</div><p className="fine">© {new Date().getFullYear()} Bongsu Kim · chefbongsukim.com</p></footer>
    </>
  );
}
