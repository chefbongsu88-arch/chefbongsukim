import { DetailPage, detailMeta, SECTIONS } from '../../../components/Collection';
export const dynamicParams = false;
export function generateStaticParams() { return SECTIONS['book'].items.map((it) => ({ slug: it.slug })); }
export function generateMetadata({ params }) { return detailMeta('book', params.slug); }
export default function Page({ params }) { return <DetailPage k="book" slug={params.slug} />; }
