import recipes from '../../../content/recipes.json';
import { SubNav, Meta, Body } from '../../../components/RecipeBits';
import { Story, storyOf } from '../../../components/Story';
import { notFound } from 'next/navigation';

export const dynamicParams = false;
export function generateStaticParams() {
  return recipes.map((r) => ({ slug: r.slug }));
}

export function generateMetadata({ params }) {
  const r = recipes.find((x) => x.slug === params.slug);
  if (!r) return {};
  const f = storyOf(r.slug);
  const title = f ? `${f.hook.kr} — ${f.dish.kr} · 김봉수` : `${r.title} — 김봉수 셰프의 지역 밥상`;
  return {
    title, description: r.intro,
    alternates: { canonical: `/recipes/${r.slug}` },
    openGraph: { title, description: r.intro, type: 'article', images: r.cover ? [{ url: r.cover }] : undefined },
  };
}

export default function Recipe({ params }) {
  const r = recipes.find((x) => x.slug === params.slug);
  if (!r) notFound();
  const f = storyOf(r.slug);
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
        {f ? <Story r={r} f={f} /> : <article className="rc wrap">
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
          <p className="rc-end" aria-hidden="true"><span>끝</span></p>
        </article>}
        {!f && others.length > 0 && (
          <aside className="rc-more" aria-label="다른 지역 밥상">
            <div className="rc-more-in">
              <p className="rc-more-top">여기부터는 다른 글</p>
              <h2>다른 지역 밥상</h2>
              <ul>{others.map((o) => (
                <li key={o.slug}><a href={`/recipes/${o.slug}`}>
                  {o.cover ? <img src={o.cover} alt="" loading="lazy" /> : <span className="ph grain" />}
                  <span className="tx"><small>{[o.region === '기타' ? '' : o.region, o.date].filter(Boolean).join(' · ')}</small><b>{o.title}</b></span>
                </a></li>
              ))}</ul>
              <p className="rc-more-all"><a className="more" href="/recipes">지역 밥상 모두 보기 →</a></p>
            </div>
          </aside>
        )}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </main>
      <footer><div className="sig">김봉수</div><p className="fine">© {new Date().getFullYear()} Bongsu Kim · chefbongsukim.com</p></footer>
    </>
  );
}
