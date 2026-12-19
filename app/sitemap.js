import site from '../content/site.json';
import recipes from '../content/recipes.json';
import bookRecipes from '../content/book-recipes.json';
import { SECTIONS } from '../components/Collection';
export default function sitemap(){
  const base = site.domain || 'https://www.chefbongsukim.com';
  const now = new Date();
  const out = [
    { url: base, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/recipes`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    ...recipes.map((r) => ({ url: `${base}/recipes/${r.slug}`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 })),
  ];
  out.push({ url: `${base}/book/how-i-wrote`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 });
  for (const r of bookRecipes) out.push({ url: `${base}/book/recipes/${r.slug}`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 });
  for (const s of Object.values(SECTIONS)) {
    out.push({ url: `${base}${s.base}`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 });
    for (const it of s.items) out.push({ url: `${base}${s.base}/${it.slug}`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 });
  }
  return out;
}
