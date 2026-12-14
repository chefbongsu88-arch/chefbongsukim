/**
 * 책 레시피 QR 만들기 — content/book-recipes.json 의 주소마다
 * public/qr/<주소>.svg (인쇄용, 크기를 키워도 안 깨짐) 와 .png (2000px) 를 만든다.
 * QR에는 주소만 담긴다(정적 QR). 외부 서비스를 거치지 않으므로 사이트가 살아 있는 한 영구히 동작.
 */
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'site.json'), 'utf8'));
const domain = (site.domain || 'https://www.chefbongsukim.com').replace(/\/$/, '');
const list = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'book-recipes.json'), 'utf8'));
const dir = path.join(ROOT, 'public', 'qr');
fs.mkdirSync(dir, { recursive: true });
const opts = { errorCorrectionLevel: 'M', margin: 4, color: { dark: '#000000', light: '#FFFFFF' } };
for (const r of list) {
  const url = `${domain}/book/recipes/${r.slug}`;
  fs.writeFileSync(path.join(dir, `${r.slug}.svg`), await QRCode.toString(url, { ...opts, type: 'svg' }));
  await QRCode.toFile(path.join(dir, `${r.slug}.png`), url, { ...opts, width: 2000 });
}
console.log(`[qr] ${list.length}개 — ${domain}/book/recipes/…`);
