import { ListPage, listMeta } from '../../components/Collection';
export const metadata = listMeta('book');
export default function Page() { return <ListPage k="book" />; }
