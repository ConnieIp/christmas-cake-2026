import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const APP = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');

const shopsSrc = APP.slice(APP.indexOf('const SHOPS'), APP.indexOf('];', APP.indexOf('const SHOPS')) + 2).replace('const SHOPS: Shop[] =', 'const SHOPS =');
const NINA_HREF = APP.match(/NINA_HREF\s*=\s*'([^']+)'/)[1];
const PENINSULA_HREF = APP.match(/PENINSULA_HREF\s*=\s*'([^']+)'/)[1];
const SHOPS = new Function('NINA_HREF', 'PENINSULA_HREF', `${shopsSrc}; return SHOPS;`)(NINA_HREF, PENINSULA_HREF);

const OUT_DIR = path.join(ROOT, 'assets/scraped');
fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36';
const STOP = new Set(['the', 'a', 'an', 'and', 'of', 'cake', 'cakes', 'christmas', 'xmas', 'hong', 'kong', 'hk', '2026', 'with', 'in', 'on', 'for', 'by', 'set', 'collection']);

// Chinese app names -> official product titles (for stores that only expose English titles)
const ALIASES = {
  'rosewood|大麥焦糖樹幹蛋糕': ['Sapin Barley & Caramel Log Cake'],
  'rosewood|茉莉花茶戚風': ['Feuille d’Érable Jasmine Tea Chiffon Cake'],
  'rosewood|抹茶栗子撻': ['Feuille de Houx Matcha & Chestnut Tart'],
  'rosewood|細件版蛋糕': ['Sapin Barley & Caramel Log Cake (Small)'],
  'w|聖誕曲奇': ['Assorted Christmas Cookie'],
  'soulgood|開心果莓巴斯克焦香芝士聖誕樹': ['Pistachio Berry Basque Burnt Cheesecake Christmas Tree'],
};
// Direct image URLs where a static product page isn't scrapeable
const IMAGE_OVERRIDES = {
  'sarasa|2026 聖誕大蛋糕系列': 'https://img.gogoshop.cloud/25734276/AKCBoUBvfwa.png',
  'stregis|L’Envol Festive Yule Log Cake': 'https://stregishkshop.com/upload/img/202611/17/img_17948874083495.png',
  'peninsula|Dark Chocolate Panettone': 'https://www.peninsulaboutique.com/hk/pub/media/catalog/product/cache/bae745f557526bfce4563ec58bcbc182/s/e/se700050_-_product_shot_-_festive_2026_-_dark_chocolate_panettone_-_low.jpg',
};
// Product pages to fetch individually (Nina's landing page hides product images)
const PRODUCT_PAGE_HINTS = {
  'nina|Christmas Log 黑朱古力橙慕絲樹頭蛋糕': 'https://ninapatisserie.com/en/christmas-log-dark-chocolate-orange-mousse-cake',
  'nina|My Favourite Tree 抹茶紅豆麻糬慕絲蛋糕': 'https://ninapatisserie.com/en/my-favourite-tree-matcha-red-bean-mochi-mousse-cake',
  'nina|Ruby Noël 玫瑰紅莓慕絲蛋糕': 'https://ninapatisserie.com/en/ruby-noel-rose-raspberry-mousse-cake',
  'nina|Berry Christmas 士多啤梨拿破崙': 'https://ninapatisserie.com/en/berry-christmas-strawberry-napoleon-pc',
  'nina|Let it Snow 伯爵茶梨慕絲雪人': 'https://ninapatisserie.com/en/let-it-snow-chestnut-pear-mousse-cake-pc',
  'nina|Oh Christmas Tree! 抹茶紅豆麻糬撻': 'https://ninapatisserie.com/en/oh-christmas-tree-matcha-red-bean-mochi-tart-pc',
};
const SINGLE_CAKE_LOOSE = new Set(['peninsula', 'stregis', 'sarasa']);

const norm = (s) => (s || '').normalize('NFKC').toLowerCase().replace(/[\s\u3000\-–—_/·.,，、:'"“”‘’()（）\[\]!！?？|+&*#]+/g, '');
const tokens = (s) => (s || '').toLowerCase().normalize('NFKC').split(/[^a-z0-9\u00c0-\u024f]+/).filter((t) => t && !STOP.has(t));
function bigrams(s) {
  const t = [...s];
  const out = [];
  for (let i = 0; i < t.length - 1; i++) {
    if (/[\u4e00-\u9fff]/.test(t[i]) && /[\u4e00-\u9fff]/.test(t[i + 1])) out.push(t[i] + t[i + 1]);
  }
  return out;
}
function score(cake, cand) {
  const nc = norm(cake);
  const nk = norm(cand);
  if (!nk || !nc) return 0;
  let s = 0;
  if (nk.includes(nc) || (nc.includes(nk) && nk.length >= Math.max(3, nc.length * 0.6))) s = 0.98;
  const tc = tokens(cake);
  const tk = tokens(cand);
  if (tc.length && tk.length) {
    const inter = tc.filter((x) => tk.includes(x)).length;
    s = Math.max(s, (inter / Math.min(tc.length, tk.length)) * 0.95);
  }
  const bc = bigrams(nc);
  const bk = bigrams(nk);
  if (bc.length && bk.length) {
    const setB = new Set(bk);
    const inter = bc.filter((x) => setB.has(x)).length;
    s = Math.max(s, inter / Math.min(bc.length, bk.length));
  }
  return s;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function collectShopify(context, url) {
  const u = new URL(url);
  const m = u.pathname.match(/\/collections\/([^/]+)/);
  const endpoints = [];
  if (m) endpoints.push(`${u.origin}/collections/${m[1]}/products.json?limit=250`);
  endpoints.push(`${u.origin}/products.json?limit=250`);
  const products = [];
  for (const ep of endpoints) {
    try {
      const res = await context.request.get(ep, { headers: { 'User-Agent': UA }, timeout: 20000 });
      if (!res.ok()) continue;
      const data = await res.json();
      const items = Array.isArray(data?.products) ? data.products : [];
      if (!items.length) continue;
      for (const p of items) {
        const img = p.images?.[0]?.src || null;
        if (!img) continue;
        products.push({
          title: p.title || '',
          img,
          url: `${u.origin}/products/${p.handle}`,
          alts: [p.title, p.handle?.replace(/-/g, ' '), (p.body_html || '').replace(/<[^>]+>/g, ' ').slice(0, 300)],
          source: 'shopify-json',
        });
      }
      if (products.length) break;
    } catch {}
  }
  return products;
}

async function collectWoo(context, url) {
  const { origin } = new URL(url);
  try {
    const res = await context.request.get(`${origin}/wp-json/wc/store/products?per_page=100`, { headers: { 'User-Agent': UA }, timeout: 20000 });
    if (!res.ok()) return [];
    const items = await res.json();
    if (!Array.isArray(items)) return [];
    return items.map((p) => ({
      title: p.name || '',
      img: p.images?.[0]?.src || null,
      url: p.permalink,
      alts: [p.name, (p.description || '').replace(/<[^>]+>/g, ' ').slice(0, 300)],
      source: 'woo-json',
    })).filter((p) => p.img);
  } catch {
    return [];
  }
}

async function collectDom(page) {
  return page.evaluate(() => {
    const abs = (src) => { try { return new URL(src, location.href).href; } catch { return null; } };
    const out = [];
    const seen = new Set();
    document.querySelectorAll('img').forEach((img) => {
      const src = abs(img.currentSrc || img.src || img.getAttribute('data-src') || '');
      if (!src || seen.has(src) || src.startsWith('data:') || src.endsWith('.svg')) return;
      const w = img.naturalWidth || 0;
      const h = img.naturalHeight || 0;
      if (w < 200 || h < 200) return;
      seen.add(src);
      const a = img.closest('a');
      const card = img.closest('article, li, [class*="product"], [class*="card"], [class*="Product"]');
      out.push({
        img: src,
        alts: [img.alt || '', (a && a.getAttribute('title')) || '', (a && a.innerText) || '', card && card.innerText ? card.innerText.slice(0, 250) : ''],
        url: a ? a.href : null,
        w, h,
        source: 'dom',
      });
    });
    const ld = [];
    document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
      try {
        const j = JSON.parse(s.textContent);
        const walk = (n) => {
          if (!n || typeof n !== 'object') return;
          if (Array.isArray(n)) return n.forEach(walk);
          if (n['@type'] === 'Product' || n['@type'] === 'ProductGroup') {
            const img = Array.isArray(n.image) ? n.image[0] : n.image;
            if (img && typeof img === 'string') ld.push({ img: abs(img), alts: [n.name || ''], title: n.name || '', url: n.url || null, w: 0, h: 0, source: 'ld+json' });
          }
          Object.values(n).forEach(walk);
        };
        walk(j);
      } catch {}
    });
    const og = document.querySelector('meta[property="og:image"]')?.content;
    return { images: out, ld, og: og ? abs(og) : null };
  });
}

async function productPageImage(context, url) {
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(3000);
    return await page.evaluate(() => {
      const abs = (src) => { try { return new URL(src, location.href).href; } catch { return null; } };
      const og = document.querySelector('meta[property="og:image"]')?.content;
      const imgs = [...document.querySelectorAll('img')]
        .map((i) => ({ src: i.currentSrc || i.src, w: i.naturalWidth, h: i.naturalHeight }))
        .filter((i) => i.src && !i.src.startsWith('data:') && !i.src.endsWith('.svg') && i.w >= 300)
        .sort((a, b) => b.w * b.h - a.w * a.h);
      if (og) return abs(og);
      if (imgs[0]) return abs(imgs[0].src);
      const bgs = [...document.querySelectorAll('*')]
        .map((e) => getComputedStyle(e).backgroundImage)
        .filter((v) => v && v !== 'none' && v.includes('url('));
      for (const v of bgs) {
        const m = v.match(/url\(["']?(.*?)["']?\)/);
        if (m && m[1] && !m[1].endsWith('.svg')) return abs(m[1]);
      }
      return null;
    });
  } catch {
    return null;
  } finally {
    await page.close();
  }
}

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
function pickExt(url, ct) {
  let ext = EXT[ct];
  if (!ext) {
    const u = new URL(url);
    if (/\.(png|jpe?g|webp|gif)$/i.test(u.pathname)) ext = '.' + u.pathname.split('.').pop().toLowerCase().replace('jpeg', 'jpg');
    else ext = '.jpg';
  }
  return ext;
}

async function download(context, page, url, fileBase, referer) {
  let buf = null;
  let ct = '';
  try {
    const res = await context.request.get(url, {
      headers: { 'User-Agent': UA, Referer: referer, Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8' },
      timeout: 30000,
    });
    if (res.ok()) {
      ct = (res.headers()['content-type'] || '').split(';')[0].trim();
      buf = await res.body();
    }
  } catch {}
  if (!buf || buf.length < 5000 || !/^image\//.test(ct)) {
    try {
      const data = await page.evaluate(async (u) => {
        const r = await fetch(u, { cache: 'force-cache' });
        if (!r.ok) return null;
        const b = new Uint8Array(await r.arrayBuffer());
        let s = '';
        for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
        return { b64: btoa(s), type: r.headers.get('content-type') || '', size: b.length };
      }, url);
      if (data && data.size > 5000) {
        buf = Buffer.from(data.b64, 'base64');
        ct = (data.type || '').split(';')[0].trim();
      }
    } catch {}
  }
  if (!buf || buf.length < 5000) return null;
  const file = `${fileBase}${pickExt(url, ct)}`;
  fs.writeFileSync(path.join(OUT_DIR, file), buf);
  return file;
}

const results = { generated: new Date().toISOString(), images: {}, failures: [] };

const browser = await chromium.launch({
  executablePath: '/Users/connie/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell',
  args: ['--disable-blink-features=AutomationControlled'],
});
const context = await browser.newContext({
  userAgent: UA,
  viewport: { width: 1366, height: 900 },
  locale: 'zh-HK',
  extraHTTPHeaders: { 'Accept-Language': 'zh-HK,zh;q=0.9,en;q=0.8' },
});

for (const shop of SHOPS) {
  console.log(`\n=== [${shop.no}] ${shop.name} ===`);
  let products = [];
  let domData = { images: [], ld: [], og: null };
  const page = await context.newPage();
  try {
    products = [...(await collectShopify(context, shop.url)), ...(await collectWoo(context, shop.url))];
    if (products.length) console.log(`product json: ${products.length}`);
    await page.goto(shop.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(2500);
    await page.evaluate(async () => {
      for (let y = 0; y < Math.min(document.body.scrollHeight, 12000); y += window.innerHeight) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 250));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1500);
    domData = await collectDom(page);
    console.log(`dom images: ${domData.images.length}, ld+json: ${domData.ld.length}`);
  } catch (e) {
    results.failures.push({ shop: shop.id, step: 'open', error: e.message.split('\n')[0] });
    console.log('open failed:', e.message.split('\n')[0]);
  }

  const candidates = [...products, ...domData.ld, ...domData.images];
  const seen = new Set();
  const uniq = candidates.filter((c) => {
    if (!c.img) return false;
    const k = c.img.split('?')[0];
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  for (let i = 0; i < shop.cakes.length; i++) {
    const cake = shop.cakes[i];
    const key = `${shop.id}|${cake.name}`;
    const aliases = [cake.name, ...(ALIASES[key] || [])];
    const wantsSmall = aliases.some((a) => /small|細件/i.test(a));
    let best = null;
    let bestScore = 0;
    for (const c of uniq) {
      const titles = [c.title || '', ...(c.alts || [''])];
      let s = 0;
      for (const a of aliases) for (const t of titles) s = Math.max(s, score(a, t));
      if (/\(small\)/i.test(c.title || '') && !wantsSmall) s -= 0.35;
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    const loose = SINGLE_CAKE_LOOSE.has(shop.id) && shop.cakes.length === 1;
    let imgUrl = IMAGE_OVERRIDES[key] || null;
    let how = imgUrl ? 'override' : '';
    if (!imgUrl && PRODUCT_PAGE_HINTS[key]) {
      imgUrl = await productPageImage(context, PRODUCT_PAGE_HINTS[key]);
      how = 'product-page';
    }
    if (!imgUrl && best && bestScore >= 0.72) {
      imgUrl = best.img;
      how = `match ${bestScore.toFixed(2)}`;
    }
    if (!imgUrl && loose) {
      const og = domData.og ? uniq.find((c) => c.img === domData.og) : null;
      const pick = og || uniq.find((c) => c.source === 'ld+json') || products[0] || uniq.find((c) => c.source === 'dom');
      if (pick) {
        imgUrl = pick.img;
        how = 'loose';
      }
    }
    if (!imgUrl) {
      console.log(`NO MATCH: ${cake.name} (best ${bestScore.toFixed(2)})`);
      results.failures.push({ shop: shop.id, cake: cake.name, reason: 'no-match', best: bestScore });
      continue;
    }
    const slug = cake.name.replace(/[^a-zA-Z0-9\u4e00-\u9fff]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    const file = await download(context, page, imgUrl, `${shop.id}-${String(i + 1).padStart(2, '0')}-${slug}`, new URL(shop.url).origin + '/');
    if (!file) {
      console.log(`DOWNLOAD FAIL: ${cake.name} <- ${imgUrl.slice(0, 120)}`);
      results.failures.push({ shop: shop.id, cake: cake.name, reason: 'download', url: imgUrl });
      continue;
    }
    results.images[key] = file;
    console.log(`OK [${how}] ${cake.name} -> ${file}`);
    await sleep(300);
  }
  await page.close();
  await sleep(900);
}

await browser.close();

function optimizeAndGenerate() {
  for (const f of fs.readdirSync(OUT_DIR)) {
    const p = path.join(OUT_DIR, f);
    try {
      const dims = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', p], { encoding: 'utf8' });
      const w = Number(dims.match(/pixelWidth:\s*(\d+)/)?.[1] || 0);
      const h = Number(dims.match(/pixelHeight:\s*(\d+)/)?.[1] || 0);
      if (w <= 1400 && h <= 1400) continue;
      if (/\.jpe?g$/i.test(f)) {
        execFileSync('sips', ['-s', 'formatOptions', '82', '-Z', '1200', p]);
      } else {
        const outName = f.replace(/\.[a-z]+$/i, '.jpg');
        execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', '-Z', '1200', p, '--out', path.join(OUT_DIR, outName)]);
        fs.rmSync(p);
        for (const k of Object.keys(results.images)) if (results.images[k] === f) results.images[k] = outName;
      }
    } catch (e) {
      console.warn('optimize skipped:', f, e.message.split('\n')[0]);
    }
  }
  const entries = Object.entries(results.images).sort(([a], [b]) => a.localeCompare(b));
  let imports = '';
  let map = '';
  entries.forEach(([key, file], i) => {
    imports += `import img${i} from '../assets/scraped/${file}';\n`;
    map += `  ${JSON.stringify(key)}: img${i},\n`;
  });
  fs.writeFileSync(
    path.join(ROOT, 'src/cakeImages.ts'),
    `// Generated by scripts/scrape.mjs on ${results.generated}\n// Source: official shop product pages, images captured 2026-12-03.\n${imports}\nexport const CAKE_IMAGES: Record<string, string> = {\n${map}};\n`,
  );
}

optimizeAndGenerate();
fs.writeFileSync(path.join(ROOT, 'scripts/scrape-results.json'), JSON.stringify(results, null, 2));
console.log(`\nMatched ${Object.keys(results.images).length} / ${SHOPS.reduce((n, s) => n + s.cakes.length, 0)} cakes; failures: ${results.failures.length}`);
