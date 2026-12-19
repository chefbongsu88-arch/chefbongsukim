'use client';
import { useState } from 'react';

// 복사하기 쉬운 지침·프롬프트 상자
export default function CopyBlock({ label, text }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t);
      t.select(); document.execCommand('copy'); document.body.removeChild(t);
    }
    setDone(true); setTimeout(() => setDone(false), 1800);
  };
  return (
    <div className="cb">
      <div className="cb-head">
        <span>{label}</span>
        <button type="button" onClick={copy}>{done ? '복사됨 ✓' : '복사하기'}</button>
      </div>
      <pre>{text}</pre>
    </div>
  );
}
