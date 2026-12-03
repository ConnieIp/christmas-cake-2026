import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const APP = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
const shopsSrc = APP.slice(APP.indexOf('const SHOPS'), APP.indexOf('];', APP.indexOf('const SHOPS')) + 2).replace('const SHOPS: Shop[] =', 'const SHOPS =');
const NINA_HREF = APP.match(/NINA_HREF\s*=\s*'([^']+)'/)[1];
const PENINSULA_HREF = APP.match(/PENINSULA_HREF\s*=\s*'([^']+)'/)[1];
const SHOPS = new Function('NINA_HREF', 'PENINSULA_HREF', `${shopsSrc}; return SHOPS;`)(NINA_HREF, PENINSULA_HREF);

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36';
const STOP = new Set(['the', 'a', 'an', 'and', 'of', 'cake', 'cakes', 'christmas', 'xmas', 'hong', 'kong', 'hk', '2026', 'with', 'in', 'on', 'for', 'by', 'set', 'collection']);
const ALIASES = {
  'rosewood|大麥焦糖樹幹蛋糕': ['Sapin Barley & Caramel Log Cake'],
  'rosewood|茉莉花茶戚風': ['Feuille d’Érable Jasmine Tea Chiffon Cake'],
  'rosewood|抹茶栗子撻': ['Feuille de Houx Matcha & Chestnut Tart'],
  'rosewood|細件版蛋糕': ['Sapin Barley & Caramel Log Cake (Small)'],
  'w|聖誕曲奇': ['Assorted Christmas Cookie'],
  'soulgood|開心果莓巴斯克焦香芝士聖誕樹': ['Pistachio Berry Basque Burnt Cheesecake Christmas Tree'],
};
const PRODUCT_PAGE_HINTS = {
  'nina|Christmas Log 黑朱古力橙慕絲樹頭蛋糕': 'https://ninapatisserie.com/en/christmas-log-dark-chocolate-orange-mousse-cake',
  'nina|My Favourite Tree 抹茶紅豆麻糬慕絲蛋糕': 'https://ninapatisserie.com/en/my-favourite-tree-matcha-red-bean-mochi-mousse-cake',
  'nina|Ruby Noël 玫瑰紅莓慕絲蛋糕': 'https://ninapatisserie.com/en/ruby-noel-rose-raspberry-mousse-cake',
  'nina|Berry Christmas 士多啤梨拿破崙': 'https://ninapatisserie.com/en/berry-christmas-strawberry-napoleon-pc',
  'nina|Let it Snow 伯爵茶梨慕絲雪人': 'https://ninapatisserie.com/en/let-it-snow-chestnut-pear-mousse-cake-pc',
  'nina|Oh Christmas Tree! 抹茶紅豆麻糬撻': 'https://ninapatisserie.com/en/oh-christmas-tree-matcha-red-bean-mochi-tart-pc',
};

const norm = (s) => (s || '').normalize('NFKC').toLowerCase().replace(/[\s\u3000\-–—_/·.,，、:'"“”‘’()（）\[\]!！?？|+&*#]+/g, '');
const tokens = (s) => (s || '').toLowerCase().normalize('NFKC').split(/[^a-z0-9\u00c0-\u024f]+/).filter((t) => t && !STOP.has(t));
function bigrams(s) {
  const t = [...s];
  const out = [];
  for (let i = 0; i < t.length - 1; i++) if (/[\u4e00-\u9fff]/.test(t[i]) && /[\u4e00-\u9fff]/.test(t[i + 1])) out.push(t[i] + t[i + 1]);
  return out;
}
function score(cake, cand) {
  const nc = norm(cake), nk = norm(cand);
  if (!nk || !nc) return 0;
  let s = 0;
  if (nk.includes(nc) || (nc.includes(nk) && nk.length >= Math.max(3, nc.length * 0.6))) s = 0.98;
  const tc = tokens(cake), tk = tokens(cand);
  if (tc.length && tk.length) s = Math.max(s, (tc.filter((x) => tk.includes(x)).length / Math.min(tc.length, tk.length)) * 0.95);
  const bc = bigrams(nc), bk = bigrams(nk);
  if (bc.length && bk.length) {
    const setB = new Set(bk);
    s = Math.max(s, bc.filter((x) => setB.has(x)).length / Math.min(bc.length, bk.length));
  }
  return s;
}

async function collectShopify(context, url) {
  const u = new URL(url);
  const m = u.pathname.match(/\/collections\/([^/]+)/);
  const eps = [];
  if (m) eps.push(`${u.origin}/collections/${m[1]}/products.json?limit=250`);
  eps.push(`${u.origin}/products.json?limit=250`);
  for (const ep of eps) {
    try {
      const res = await context.request.get(ep, { headers: { 'User-Agent': UA }, timeout: 20000 });
      if (!res.ok()) continue;
      const j = await res.json();
      const items = Array.isArray(j?.products) ? j.products : [];
      if (!items.length) continue;
      return items.map((p) => ({ title: p.title || '', alts: [p.title || ''], source: 'shopify-json' }));
    } catch {}
  }
  return [];
}
async function collectWoo(context, url) {
  const { origin } = new URL(url);
  try {
    const res = await context.request.get(`${origin}/wp-json/wc/store/products?per_page=100`, { headers: { 'User-Agent': UA }, timeout: 20000 });
    if (!res.ok()) return [];
    const items = await res.json();
    return Array.isArray(items) ? items.map((p) => ({ title: p.name || '', alts: [p.name || ''], source: 'woo-json' })) : [];
  } catch {
    return [];
  }
}
async function collectDom(page) {
  return page.evaluate(() => {
    const out = [];
    document.querySelectorAll('img').forEach((img) => {
      const w = img.naturalWidth || 0, h = img.naturalHeight || 0;
      if (w < 200 || h < 200) return;
      const src = img.currentSrc || img.src || '';
      if (!src || src.startsWith('data:') || src.endsWith('.svg')) return;
      const a = img.closest('a');
      const card = img.closest('article, li, [class*="product"], [class*="card"], [class*="Product"]');
      const alts = [img.alt || '', (a && a.getAttribute('title')) || '', (a && a.innerText) || '', card && card.innerText ? card.innerText.slice(0, 250) : ''].filter(Boolean);
      out.push({ title: alts[0] || '', alts, source: 'dom' });
    });
    return out;
  });
}
async function pageTitle(context, url) {
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(2000);
    return await page.title();
  } catch {
    return null;
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({
  executablePath: '/Users/connie/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell',
  args: ['--disable-blink-features=AutomationControlled'],
});
const context = await browser.newContext({ userAgent: UA, viewport: { width: 1366, height: 900 }, locale: 'zh-HK' });

const report = [];
for (const shop of SHOPS) {
  const page = await context.newPage();
  let candidates = [];
  try {
    candidates = [...(await collectShopify(context, shop.url)), ...(await collectWoo(context, shop.url))];
    await page.goto(shop.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(2500);
    await page.evaluate(async () => {
      for (let y = 0; y < Math.min(document.body.scrollHeight, 12000); y += window.innerHeight) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 200));
      }
    });
    await page.waitForTimeout(1200);
    candidates = [...candidates, ...(await collectDom(page))];
  } catch {}
  await page.close();

  for (const cake of shop.cakes) {
    const key = `${shop.id}|${cake.name}`;
    const aliases = [cake.name, ...(ALIASES[key] || [])];
    const wantsSmall = aliases.some((a) => /small|細件/i.test(a));
    let best = null, bestScore = 0;
    for (const c of candidates) {
      let s = 0;
      for (const a of aliases) for (const t of [c.title, ...(c.alts || [])]) s = Math.max(s, score(a, t));
      if (/\(small\)/i.test(c.title || '') && !wantsSmall) s -= 0.35;
      if (s > bestScore) { bestScore = s; best = c; }
    }
    let official = best?.title || best?.alts?.[0] || null;
    let officialTitle = null;
    if (PRODUCT_PAGE_HINTS[key]) {
      officialTitle = await pageTitle(context, PRODUCT_PAGE_HINTS[key]);
      official = officialTitle || official;
      bestScore = 1;
    }
    report.push({
      shop: shop.id,
      cake: cake.name,
      official: official ? official.replace(/\s*\|\s*.*$/, '').replace(/\s+/g, ' ').trim() : null,
      score: Math.round(bestScore * 100) / 100,
      source: best?.source || (PRODUCT_PAGE_HINTS[key] ? 'product-page-title' : null),
      exact: official ? norm(official).includes(norm(cake.name)) || norm(cake.name).includes(norm(official)) : false,
    });
  }
  await new Promise((r) => setTimeout(r, 500));
}
await browser.close();
fs.writeFileSync(path.join(ROOT, 'scripts/name-audit.json'), JSON.stringify(report, null, 2));
for (const r of report) {
  console.log(`${r.shop.padEnd(11)} | ${r.cake}\n            official: ${r.official || '—'}  [${r.score}]${r.exact ? ' (exact)' : ''}`);
}
