'use client';
import { useEffect, useRef, useState } from 'react';

/* 책 방명록 — 한 곳에 모이는 독자 글.
   - /book 방명록: recipes 목록을 받아 모든 글을 보여주고, 레시피에서 온 글엔 꼬리표를 단다.
   - 레시피 페이지: slug를 받아 그 레시피 꼬리표가 붙은 글만 보여주고, 쓴 글은 방명록에도 올라간다.
   셰프가 확인(승인)한 글만 보인다. */
export default function Comments({ slug, recipeTitle, recipes = [] }) {
  const isBook = !slug;
  const [items, setItems] = useState(null);
  const [state, setState] = useState('idle');
  const opened = useRef(Date.now());
  const titleOf = Object.fromEntries(recipes.map((r) => [r.slug, r.title]));

  useEffect(() => {
    fetch(`/api/comments?slug=${encodeURIComponent(isBook ? 'all' : slug)}`)
      .then((r) => r.json()).then((j) => setItems(j.items || [])).catch(() => setItems([]));
  }, [slug, isBook]);

  async function onSubmit(e) {
    e.preventDefault();
    const f = e.currentTarget;
    setState('sending');
    try {
      const r = await fetch('/api/comments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: isBook ? 'guestbook' : slug, name: f.cname.value, text: f.ctext.value, website: f.website.value, elapsed: Date.now() - opened.current }),
      });
      const j = await r.json();
      if (j.ok) { setState('sent'); f.reset(); return; }
      setState(j.error === 'slow' ? 'slow' : 'error');
    } catch { setState('error'); }
  }

  return (
    <section className="cm narrow" id="guestbook" aria-label="방명록">
      <p className="eyebrow em">Guestbook · 방명록</p>
      <h2 className="cm-title">{isBook ? '다녀간 이야기' : '따라 해 보셨나요?'}</h2>
      <p className="cm-lead">
        {isBook
          ? '책을 읽고 떠오른 이야기, 만들어 본 음식, 하고 싶은 말을 남겨주세요. 확인한 뒤 올라갑니다.'
          : <>만들어 본 이야기나 질문을 남겨주세요. 「{recipeTitle}」 꼬리표가 붙어 <a href="/book#guestbook">방명록</a>에도 함께 올라갑니다.</>}
      </p>

      {items && items.length > 0 && (
        <ul className="cm-list">
          {items.map((c, i) => (
            <li key={i}>
              <p className="cm-who">
                {c.name}<span>{c.date}</span>
                {isBook && c.slug !== 'guestbook' && titleOf[c.slug] && <a className="cm-tag" href={`/book/recipes/${c.slug}`}>#{titleOf[c.slug]}</a>}
              </p>
              <p className="cm-text">{c.text}</p>
              {c.reply && <p className="cm-reply"><b>봉수</b> {c.reply}</p>}
            </li>
          ))}
        </ul>
      )}
      {items && items.length === 0 && isBook && <p className="form-note cm-empty">첫 번째 글을 남겨주세요.</p>}

      <form className="cm-form" onSubmit={onSubmit}>
        <div className="f"><label htmlFor="c-name">이름 (별명도 좋아요)</label><input id="c-name" name="cname" type="text" maxLength={30} required /></div>
        <div className="f"><label htmlFor="c-text">{isBook ? '남길 말' : '이야기'}</label><textarea id="c-text" name="ctext" rows={4} maxLength={1000} minLength={2} required /></div>
        <div className="cm-hp" aria-hidden="true"><label>website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label></div>
        <button className="btn" type="submit" disabled={state === 'sending'}>{state === 'sending' ? '보내는 중…' : '남기기'}</button>
        {state === 'sent' && <p className="form-note">고맙습니다. 확인한 뒤 올라갑니다.</p>}
        {state === 'slow' && <p className="form-note">조금 뒤에 다시 남겨주세요.</p>}
        {state === 'error' && <p className="form-note">저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.</p>}
        <p className="form-note">이메일이나 연락처는 받지 않습니다. 개인정보는 적지 말아주세요.</p>
      </form>
    </section>
  );
}
