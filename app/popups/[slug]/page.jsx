import { DetailPage, detailMeta, SECTIONS } from '../../../components/Collection';
export const dynamicParams = false;
export function generateStaticParams() { return SECTIONS['popups'].items.map((it) => ({ slug: it.slug })); }
export function generateMetadata({ params }) { return detailMeta('popups', params.slug); }
export default function Page({ params }) { return <DetailPage k="popups" slug={params.slug} />; }
