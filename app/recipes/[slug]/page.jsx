import recipes from '../../../content/recipes.json';
import { SubNav, Meta, Body, RecipeCard } from '../../../components/RecipeBits';
import { notFound } from 'next/navigation';

export const dynamicParams = false;
export function generateStaticParams() {
  return recipes.map((r) => ({ slug: r.slug }));
}

export function generateMetadata({ params }) {
  const r = recipes.find((x) => x.slug === params.slug);
  if (!r) return {};
  const title = `${r.title} — 김봉수 셰프의 지역 밥상`;
  return {
    title, description: r.intro,
    alternates: { canonical: `/recipes/${r.slug}` },
    openGraph: { title, description: r.intro, type: 'article', images: r.cover ? [{ url: r.cover }] : undefined },
  };
}

export default function Recipe({ params }) {
  const r = recipes.find((x) => x.slug === params.slug);
  if (!r) notFound();
  const others = recipes.filter((x) => x.slug !== r.slug).slice(0, 3);
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Recipe', name: r.title, description: r.intro,
    author: { '@type': 'Person', name: '김봉수 Bongsu Kim' },
    image: r.cover ? [r.cover] : undefined, recipeCuisine: 'Korean',
    keywords: [r.region, ...(r.ingredients || [])].filter(Boolean).join(', '),
  };
  return (
    <>
      <SubNav />
      <main>
        <article className="rc wrap">
          <header className="center">
            <p className="eyebrow em"><a href="/recipes">지역 밥상</a></p>
            <span className="dash"></span>
            <h1 className="title-lg">{r.title}</h1>
            <Meta r={r} />
            {r.intro && <p className="lead narrow">{r.intro}</p>}
            {r.learnedFrom && <p className="rc-from">배운 곳 · {r.learnedFrom}</p>}
          </header>
          {r.cover && <div className="rc-cover ph has"><img src={r.cover} alt={r.title} /></div>}
          <div className="rc-body narrow"><Body blocks={r.body.filter((b) => !(b.t === 'img' && b.src === r.cover))} /></div>
          {r.youtube && <p className="center" style={{ marginTop: 40 }}><a className="more" href={r.youtube} target="_blank" rel="noopener">영상으로 보기 ↗</a></p>}
        </article>
        {others.length > 0 && (
          <section className="wrap rc-list">
            <p className="eyebrow center">다른 지역 밥상</p>
            <div className="menu">{others.map((o) => <RecipeCard key={o.slug} r={o} />)}</div>
          </section>
        )}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </main>
      <footer><div className="sig">김봉수</div><p className="fine">© {new Date().getFullYear()} Bongsu Kim · chefbongsukim.com</p></footer>
    </>
  );
}
