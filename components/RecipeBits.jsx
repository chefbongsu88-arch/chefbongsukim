// 레시피 페이지에서 함께 쓰는 작은 조각들
export const Rich = ({ c = [] }) => c.map((s, i) => {
  let el = s.text;
  if (s.i) el = <em key={'i' + i}>{el}</em>;
  if (s.b) el = <strong key={'b' + i}>{el}</strong>;
  if (s.href) el = <a key={'a' + i} href={s.href} target="_blank" rel="noopener">{el}</a>;
  return <span key={i}>{el}</span>;
});

export function SubNav() {
  return (
    <header className="nav scrolled" id="nav">
      <div className="nav-inner">
        <a className="brand" href="/">Bongsu Kim <small>김봉수</small></a>
        <nav className="sublinks">
          <a href="/recipes">지역 밥상</a>
          <a href="/private-dining">다이닝</a>
          <a href="/popups">팝업</a>
          <a href="/book">책</a>
          <a href="/#contact">연락</a>
        </nav>
      </div>
    </header>
  );
}

export const Meta = ({ r }) => (
  <p className="rc-meta">
    {[r.kind && r.kind !== '레시피' ? r.kind : '', r.region === '기타' ? '' : r.region, (r.seasons || []).join(' · '), r.date].filter(Boolean).map((x) => <span key={x}>{x}</span>)}
  </p>
);

export function RecipeCard({ r }) {
  return (
    <a className="rc-card" href={`/recipes/${r.slug}`}>
      {r.cover ? <div className="ph has"><img src={r.cover} alt={r.title} loading="lazy" /></div> : <div className="ph grain" data-shot={r.region || '지역 밥상'}></div>}
      <Meta r={r} />
      <h3>{r.title}</h3>
      {r.intro && <p>{r.intro}</p>}
    </a>
  );
}

const plainText = (c = []) => c.map((s) => s.text).join('');
function block(b, i) {
  switch (b.t) {
    case 'h2': return <h2 key={i}><Rich c={b.c} /></h2>;
    case 'h3': return <h3 key={i}><Rich c={b.c} /></h3>;
    case 'p': return <p key={i}><Rich c={b.c} /></p>;
    case 'quote': return <blockquote key={i}><Rich c={b.c} /></blockquote>;
    case 'ul': return <ul key={i} className="rc-ul">{b.items.map((it, j) => <li key={j}><Rich c={it} /></li>)}</ul>;
    case 'ol': return <ol key={i} className="rc-ol">{b.items.map((it, j) => <li key={j}><Rich c={it} /></li>)}</ol>;
    case 'table': {
      const [head, ...rest] = b.head ? b.rows : [null, ...b.rows];
      return (
        <div className="rc-table" key={i}><table>
          {head && <thead><tr>{head.map((c, j) => <th key={j}>{c}</th>)}</tr></thead>}
          <tbody>{rest.map((row, k) => <tr key={k}>{row.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
        </table></div>
      );
    }
    case 'gallery': return <div key={i} className="rc-gallery"><h2>현장 사진</h2><div className="rc-grid">{b.imgs.map((src) => <img key={src} src={src} alt="" loading="lazy" />)}</div></div>;
    case 'video': if (b.poster) return <figure key={i} className="rc-fig rc-reel"><video src={b.src} poster={b.poster} playsInline controls preload="none" />{b.cap && <figcaption>{b.cap}</figcaption>}</figure>;
      return <figure key={i} className="rc-fig"><video src={b.src} autoPlay muted loop playsInline controls preload="metadata" style={{ width: '100%', display: 'block' }} />{b.cap && <figcaption>{b.cap}</figcaption>}</figure>;
    case 'img': return <figure key={i} className="rc-fig"><img src={b.src} alt={b.cap || ''} loading="lazy" />{b.cap && <figcaption>{b.cap}</figcaption>}</figure>;
    default: return null;
  }
}

// '재료'로 시작하는 제목부터 다음 제목(h2) 전까지는 저장하기 좋은 레시피 카드 한 장으로 묶는다
export function Body({ blocks = [] }) {
  const out = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.t === 'h2' && /^재료/.test(plainText(b.c))) {
      const inner = [];
      let j = i + 1;
      while (j < blocks.length && blocks[j].t !== 'h2') { inner.push(block(blocks[j], j)); j++; }
      out.push(
        <section className="rc-card-box" key={'card' + i}>
          <p className="rc-card-label">RECIPE CARD</p>
          <h2><Rich c={b.c} /></h2>
          {inner}
        </section>
      );
      i = j - 1;
      continue;
    }
    out.push(block(b, i));
  }
  return out;
}
