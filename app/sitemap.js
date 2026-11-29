import site from '../content/site.json';
import recipes from '../content/recipes.json';
export default function sitemap(){
  const base = site.domain || 'https://www.chefbongsukim.com';
  return [
    { url: base, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/recipes`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    ...recipes.map((r) => ({ url: `${base}/recipes/${r.slug}`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 })),
  ];
}
