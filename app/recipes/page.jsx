import recipes from '../../content/recipes.json';
import { SubNav, RecipeCard } from '../../components/RecipeBits';

export const metadata = {
  title: '지역 밥상 — 김봉수 셰프의 레시피 아카이브',
  description: '김봉수 셰프가 한국 곳곳을 다니며 배우고 기록한 지역 음식 레시피. 그 지역의 손맛을 그램 단위 레시피로 남깁니다.',
  alternates: { canonical: '/recipes' },
};

export default function Recipes() {
  const regions = [...new Set(recipes.map((r) => r.region).filter((x) => x && x !== '기타'))];
  return (
    <>
      <SubNav />
      <main>
        <section className="wrap center rc-intro">
          <p className="eyebrow em">Regional Table Archive</p>
          <span className="dash"></span>
          <h1 className="title-lg">지역 밥상</h1>
          <p className="lead narrow">한국 곳곳의 어머니와 선생님에게 배운 음식을 기록합니다. 사라지기 전에, 그 지역의 손맛을 그램 단위 레시피로 남깁니다.</p>
          {regions.length > 0 && <p className="tags">{regions.map((r) => <span key={r}>{r}</span>)}</p>}
        </section>
        <section className="wrap rc-list">
          {recipes.length
            ? <div className="menu">{recipes.map((r) => <RecipeCard key={r.slug} r={r} />)}</div>
            : <p className="center form-note">첫 기록을 정리하고 있습니다.</p>}
        </section>
      </main>
      <footer><div className="sig">김봉수</div><p className="fine">© {new Date().getFullYear()} Bongsu Kim · chefbongsukim.com</p></footer>
    </>
  );
}
