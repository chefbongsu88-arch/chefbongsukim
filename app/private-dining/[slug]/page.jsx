import { DetailPage, detailMeta, SECTIONS } from '../../../components/Collection';
export const dynamicParams = false;
export function generateStaticParams() { return SECTIONS['dining'].items.map((it) => ({ slug: it.slug })); }
export function generateMetadata({ params }) { return detailMeta('dining', params.slug); }
export default function Page({ params }) { return <DetailPage k="dining" slug={params.slug} />; }
