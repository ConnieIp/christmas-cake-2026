import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, MapPin } from 'lucide-react';
import wImg from '../assets/scraped/w-01-Yule-Log-Chocolatea.jpg';
import regentImg from '../assets/scraped/regent-01-The-Velvet-Grove.jpg';
import { CAKE_IMAGES } from './cakeImages';

type Cake = { name: string; price: string; desc: string; size?: string };
type Shop = { id: string; no: string; name: string; en: string; cat: '酒店' | '特色店'; url: string; pickup: string; note?: string; cakes: Cake[] };

const NINA_HREF = 'https://ninaboutique.com/en/christmas-at-nina-jingle-mingle-and-feast-with-nina-sweet-christmas';
const PENINSULA_HREF = 'https://www.peninsulaboutique.com/hk/en/christmas/festive-treats.html';
const NINA_PRODUCT = 'Christmas Desserts | Hong Kong Cake Shop | Nina Patisserie| Hong Kong Pastries Shop';
const PEN_PRODUCT = 'Festive Treats - Christmas';

const SHOPS: Shop[] = [
  { id: 'rosewood', no: '01', name: 'Rosewood · Butterfly Patisserie', en: '瑰麗酒店', cat: '酒店', url: 'https://www.rosewoodhkshop.com/collections/christmas-delights', pickup: '以官網取貨 / 送貨安排為準，落單前再確認',
    cakes: [
      { name: '大麥焦糖樹幹蛋糕', price: '$588', desc: '大麥雲呢拿慕絲＋煙燻雲呢拿燉蛋＋焦糖＋玄米脆脆', size: '21cm · 6–8人' },
      { name: '合桃千層酥 Feuille d’Hiver', price: '$888', desc: '葉形千層酥，楓葉造型', size: '葉形' },
      { name: '茉莉花茶戚風', price: '$498起', desc: '茉莉花茶清香戚風，唔太甜' },
      { name: '抹茶栗子撻', price: '$498', desc: '抹茶＋栗子，茶味同栗子香互相襯托' },
      { name: '細件版蛋糕', price: '$108', desc: '細件版蛋糕', size: '細件' },
    ] },
  { id: 'bakerism', no: '02', name: 'Bakerism', en: '特色店', cat: '特色店', url: 'https://www.thebakerism.com/pages/seasonalchoices', pickup: '以官網取貨安排為準，落單前先確認存貨', note: '部分款或已售罄，落單前先確認。',
    cakes: [
      { name: '黑糖奶茶焦糖布丁聖誕精靈忌廉蛋糕', price: '$820', desc: '黑糖奶茶＋焦糖布丁，聖誕精靈造型忌廉蛋糕', size: '1/12–3/1 限定' },
      { name: '栗子 Tiramisu Box', price: '$650', desc: '栗子 Tiramisu，上面有朱古力聖誕樹', size: '7/12–3/1 限定' },
      { name: '日本士多啤梨 焦糖布丁 抹茶忌廉蛋糕', price: '$580起', desc: '日本士多啤梨＋焦糖布丁＋抹茶忌廉，聖誕限定', size: '1/12–3/1 限定' },
    ] },
  { id: 'cakery', no: '03', name: 'The Cakery', en: '特色店 · 輕盈', cat: '特色店', url: 'https://thecakery.com/collections/embellished-christmas', pickup: '以官網取貨 / 送貨安排為準',
    cakes: [
      { name: 'Santa Strawberry Cotton Cake', price: '$601.2起', desc: '無乳製品，棉花蛋糕＋士多啤梨＋白鬍子聖誕老人', size: '6吋 $601.2起 / 8吋 $1,159.2 / 10吋 $1,528.2' },
      { name: 'Rudolph Earl Grey Mochi Cotton Cake', price: '$601.2起', desc: '無乳製品，伯爵茶麻糬棉花蛋糕，馴鹿造型' },
      { name: 'Black Forest Cotton Log Cake', price: '$601.2起', desc: '無添加糖，黑森林風味棉花樹幹蛋糕' },
      { name: 'Crimson Gold Bauble Pine', price: '$583起', desc: '聖誕樹形蛋糕，深紅＋金色波波造型', size: '4吋 $583起' },
      { name: 'The Embellished Wreath', price: '$338起', desc: '花環造型牛油忌廉蛋糕，森林綠色唧花（Foxy Brown / Thrilla Vanilla）', size: '4吋 $338 / 6吋 $655.2' },
      { name: 'Winter Rose Everlasting Bouquet', price: '$478起', desc: '迷你蛋糕唧滿深紅玫瑰牛油忌廉花束，灑上糖霜', size: '4吋 $478起 / 6吋 $781.2 / 8吋 $1,339.2' },
      { name: 'Red Bow Gingerbread', price: '$338起', desc: '薑餅人造型蛋糕＋紅蝴蝶結（純素：Apple Crumble / Biscoff / Strawberry Wild）', size: '4吋 $338 / 6吋 $655.2' },
      { name: 'White X’mas Diamond Pine', price: '$583起', desc: '純素白色朱古力樹形蛋糕，橫向唧花如鑽石', size: '4吋 $583 / 6吋 $1,388' },
      { name: 'Raspberry Vintage Cake', price: '$565.2起', desc: '白朱古力淋面復古唧花，紅桑子點綴（純素）', size: '4吋 $565.2起' },
      { name: 'X’mas Vintage Bow Burn Cake', price: '$619起', desc: '復古 Lambeth 唧花蛋糕，點火蝴蝶結表演蛋糕', size: '4吋 $619 / 6吋 $979.2' },
      { name: 'Festive Christmas Brownie', price: '$295', desc: '純素布朗尼大板，聖誕造型裝飾', size: '原板' },
      { name: 'Classic Festive Sheet Cake', price: '$2,149', desc: '無乳製品，大份 Sheet Cake', size: 'Sheet Cake' },
    ] },
  { id: 'stregis', no: '04', name: 'St. Regis · L’Envol', en: '瑞吉酒店', cat: '酒店', url: 'https://stregishkshop.com/en/lenvol-festive-yule-log-cake-2026', pickup: '取貨 1–31/12 每日 12:00–19:00 · L’Envol 3/F · 需提前 48 小時', note: '預訂 20/11–28/12。',
    cakes: [
      { name: 'L’Envol Festive Yule Log Cake', price: '$488', desc: '香檳紅果慕絲＋日本士多啤梨＋香檳 rosé＋抹茶餅底', size: '4–6人' },
    ] },
  { id: 'w', no: '05', name: 'W Hotel', en: 'W 酒店', cat: '酒店', url: 'https://www.whongkong-shop.com/en/festive-delights-2026', pickup: '取貨 KITCHEN 6/F · 以官網安排為準',
    cakes: [
      { name: 'Yule Log Chocolatea', price: '$488', desc: '朱古力海綿＋脆 praline＋伯爵茶牛奶＋70% 黑朱古力慕絲', size: '520g' },
      { name: 'Yule Log Maru', price: '$488', desc: '抹茶海綿＋雜莓 confit＋栗子慕絲', size: '520g' },
      { name: 'Tarte Arabica', price: '$488', desc: '咖啡 ganache＋praline＋慕絲＋namelaka', size: '520g' },
      { name: 'Giant Gingerman', price: '$388', desc: '巨型薑餅人', size: '巨型' },
      { name: 'Homemade Panettone', price: '$498', desc: '酒店自家製 Panettone' },
      { name: '聖誕曲奇', price: '$268', desc: '聖誕造型曲奇' },
    ] },
  { id: 'soulgood', no: '06', name: 'Soulgood', en: '特色店 · 芝士', cat: '特色店', url: 'https://www.soulgoodbakeryhk.com/en/pages/xmas-set', pickup: '滿 $1,600 免本地送貨 · 需提前 3 日預訂',
    cakes: [
      { name: 'Snowberry Matcha Basque Burnt Cheesecake', price: '$620起', desc: '抹茶巴斯克焦香芝士，雪莓點綴，聖誕限定', size: '$620–$1,320' },
      { name: 'Lotus Gingerbread Basque Burnt Cheesecake', price: '$620起', desc: 'Lotus 焦糖餅乾＋薑餅風味巴斯克焦香芝士', size: '$620–$1,360' },
      { name: '開心果莓巴斯克焦香芝士聖誕樹', price: '$880', desc: '六層樹，開心果巴斯克＋麻糬芯＋士多啤梨', size: '六層' },
      { name: 'Pink Berry Strawberry Cream Cake 聖誕樹', price: '$980', desc: '粉紅六層樹，戚風＋鮮忌廉＋麻糬＋士多啤梨', size: '六層' },
    ] },
  { id: 'cheesy', no: '07', name: 'Cheesy The Goat · 自私蛋糕', en: '特色店 · 芝士', cat: '特色店', url: 'https://cheesythegoat.com', pickup: '以官網取貨 / 送貨安排為準', note: '尺寸 4吋 / 5吋 / 6吋 / 8吋，包冰袋 / 不鏽鋼刀 / 蠟燭 / 火柴。',
    cakes: [
      { name: 'Apple Crumble Cheesecake', price: '官網價錢為準', desc: '聖誕限定 DUO，蘋果蓉芝士＋肉桂蘋果餡＋肉桂脆餅底＋DIY crumble / 焦糖醬', size: '4吋 / 5吋 / 6吋 / 8吋' },
      { name: 'Black Sesame Cheesecake', price: '官網價錢為準', desc: '聖誕限定 DUO，自家石磨日本黑芝麻，5 層', size: '4吋 / 5吋 / 6吋 / 8吋' },
    ] },
  { id: 'sarasa', no: '08', name: '更紗製菓 Sarasei', en: '特色店 · 日系', cat: '特色店', url: 'https://www.sarasei.com.hk/', pickup: '以官網 / IG 公布為準', note: '網上 Jotform 表未見品牌及價錢，勿當官方表，以官網 / IG 為準。',
    cakes: [
      { name: '2026 聖誕大蛋糕系列', price: '官網價錢為準', desc: '朱古力 / 士多啤梨系日式蛋糕，IG 已出 6 款宣傳圖', size: '1/12–15/12 早鳥 88 折' },
    ] },
  { id: 'nina', no: '09', name: '如心酒店 Nina · Nina Patisserie', en: '如心酒店', cat: '酒店', url: NINA_HREF, pickup: '以官網取貨 / 送貨安排為準 · 部分款標示荃灣限定', note: '全個蛋糕包免費朱古力牌（最多 8 中文字 / 25 英文字）。',
    cakes: [
      { name: 'Christmas Log 黑朱古力橙慕絲樹頭蛋糕', price: '$568', desc: '黑朱古力慕絲＋橙香，經典樹頭蛋糕' },
      { name: 'My Favourite Tree 抹茶紅豆麻糬慕絲蛋糕', price: '$568', desc: '聖誕樹形，抹茶慕絲＋麻糬＋紅豆' },
      { name: 'Ruby Noël 玫瑰紅莓慕絲蛋糕', price: '$438', desc: '聖誕老人造型，玫瑰＋紅莓' },
      { name: 'Berry Christmas 士多啤梨拿破崙', price: '$62', desc: '士多啤梨拿破崙', size: '單件' },
      { name: 'Let it Snow 伯爵茶梨慕絲雪人', price: '$62', desc: '伯爵茶梨慕絲雪人造型', size: '單件' },
      { name: 'Oh Christmas Tree! 抹茶紅豆麻糬撻', price: '$62', desc: '抹茶紅豆麻糬撻，聖誕樹造型', size: '單件' },
    ] },
  { id: 'fourseasons', no: '10', name: 'Four Seasons', en: '四季酒店', cat: '酒店', url: 'https://shopfourseasonshk.com/collections/christmas2026', pickup: 'Classic 取貨 1–31/12 · Cake Shop 11:00–20:00 · 提前 48 小時',
    cakes: [
      { name: 'Classic Chocolate Log Cake', price: '$280', desc: '經典朱古力樹幹蛋糕', size: '取貨 1–31/12 · Cake Shop 11:00–20:00 · 提前 48 小時' },
      { name: 'Bûche de Noël 雲呢拿焦糖', price: '$688', desc: 'Caprice 米芝蓮三星，雲呢拿焦糖風味', size: '取貨 14/15–29/12 不包星期一 · Caprice 6/F 14:00–18:00 · 提前 48 小時' },
      { name: 'Bûche de Noël 栗子朱古力血橙 Mont Blanc 款', price: '官網價錢為準', desc: '官網同系列有售，以官網價錢為準' },
    ] },
  { id: 'regent', no: '11', name: 'Regent', en: '麗晶酒店', cat: '酒店', url: 'https://regenthkshop.com', pickup: '取貨 1–30/12 每日 12:00–20:00 Lobby Lounge · 送貨 1–30/12 12:00–18:00 · 滿 $3,000 免送貨 · 需提前 2 日', note: '查詢時官網曾顯示售罄，落單前再確認。',
    cakes: [
      { name: 'The Velvet Grove', price: '$528', desc: '榛子 Bûche，榛子慕絲＋praline＋dacquoise＋73% 黑朱古力脆脆', size: '26cm · 6–8人' },
      { name: 'The Snowy Grove', price: '$528', desc: '檸檬栗子蜜糖 Bûche，蜜糖慕絲＋栗子蜜糖餅＋檸檬 confit' },
    ] },
  { id: 'peninsula', no: '12', name: 'The Peninsula', en: '半島酒店', cat: '酒店', url: PENINSULA_HREF, pickup: '送貨 3/11–24/12 · 取貨 3/11–27/12 · 需提前 3 個工作天', note: '2026 年官網已確認 Panettone，聖誕樹 / 樹頭蛋糕未見 2026 官方價目，勿用舊年資料。',
    cakes: [
      { name: 'Dark Chocolate Panettone', price: '$378', desc: '黑朱古力粒＋黑朱古力忌廉餡，天然酵母，意大利師傅手造' },
    ] },
];

const FILTERS = ['全部', '酒店', '特色店'] as const;
type Filter = typeof FILTERS[number];

const VOTE_API = 'https://abacus.jasoncameron.dev';
const VOTE_NS = 'connieip-christmas-cake-2026';
const VOTE_STORAGE_KEY = 'cc2026-my-votes';

const cakeVoteKey = (shopId: string, index: number) => `${shopId}-${index + 1}`;

export default function App() {
  const [filter, setFilter] = useState<Filter>('全部');
  const visibleShops = useMemo(() => filter === '全部' ? SHOPS : SHOPS.filter((s) => s.cat === filter), [filter]);
  const totalCakes = useMemo(() => SHOPS.reduce((n, s) => n + s.cakes.length, 0), []);
  const ninaCardImg = CAKE_IMAGES['nina|Christmas Log 黑朱古力橙慕絲樹頭蛋糕'];
  const penCardImg = CAKE_IMAGES['peninsula|Dark Chocolate Panettone'];

  const [votes, setVotes] = useState<Record<string, number>>({});
  const [myVotes, setMyVotes] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(VOTE_STORAGE_KEY);
      return new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      return new Set<string>();
    }
  });
  const [pendingVotes, setPendingVotes] = useState<Set<string>>(new Set());
  const [voteError, setVoteError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const keys = SHOPS.flatMap((s) => s.cakes.map((_, i) => cakeVoteKey(s.id, i)));
    (async () => {
      for (const key of keys) {
        if (cancelled) return;
        try {
          let res = await fetch(`${VOTE_API}/get/${VOTE_NS}/${encodeURIComponent(key)}`);
          if (res.status === 429) {
            await new Promise((r) => setTimeout(r, 2000));
            res = await fetch(`${VOTE_API}/get/${VOTE_NS}/${encodeURIComponent(key)}`);
          }
          const data = res.ok ? await res.json() : null;
          if (!cancelled) {
            setVotes((prev) => ({ ...prev, [key]: typeof data?.value === 'number' ? data.value : (prev[key] ?? 0) }));
          }
        } catch {
          if (!cancelled) setVotes((prev) => ({ ...prev, [key]: prev[key] ?? 0 }));
        }
        await new Promise((r) => setTimeout(r, 400));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const castVote = async (key: string) => {
    if (myVotes.has(key) || pendingVotes.has(key)) return;
    setPendingVotes((prev) => new Set(prev).add(key));
    try {
      const res = await fetch(`${VOTE_API}/hit/${VOTE_NS}/${encodeURIComponent(key)}`);
      if (!res.ok) throw new Error('vote failed');
      const data = await res.json();
      if (typeof data.value === 'number') setVotes((prev) => ({ ...prev, [key]: data.value }));
      setMyVotes((prev) => {
        const next = new Set(prev).add(key);
        try {
          localStorage.setItem(VOTE_STORAGE_KEY, JSON.stringify([...next]));
        } catch {}
        return next;
      });
      setVoteError(false);
    } catch {
      setVoteError(true);
    } finally {
      setPendingVotes((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  return (
    <div data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)', minHeight: '100vh', background: 'var(--bg)' }} className="overflow-x-clip">
      <header className="mx-auto w-full max-w-[1180px] px-4 pt-5 sm:px-6 sm:pt-8">
        <h1 className="font-serif-tc text-[clamp(2rem,7vw,4.2rem)] font-black leading-[1.02] tracking-tight">2026 香港聖誕蛋糕整理</h1>
        <p className="mt-3 max-w-[760px] text-[15px] leading-relaxed text-[var(--muted)] sm:text-[17px]">12 間 · 價錢 / 口味 / 取貨 / 官方訂購連結 · 圖片以官網為準</p>
        <p className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 text-[14px] leading-relaxed">本頁只作整理, 不作推介. 價錢及供應以官網當刻為準. 蛋糕圖片於 2026 年 12 月 3 日從各品牌官網擷取, 只供參考; 未能擷取官方圖片嘅款式會顯示「圖片以官網為準」, 一切以官網實物為準. 撳「投票」可參與匿名投票, 票數只供參考, 每部裝置限投一次.</p>
        <p className="mt-3 text-[13px] text-[var(--muted)]">一共 12 間 · {totalCakes} 款蛋糕 · 價錢以官網當刻為準</p>

        <section aria-label="官方連結" className="mt-5">
          <h2 className="text-[15px] font-black">官方連結</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <article className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-sm">
              {ninaCardImg ? (
                <img src={ninaCardImg} alt="Nina Christmas Log 官網圖" className="aspect-[16/8] w-full object-cover" />
              ) : (
                <div className="flex aspect-[16/8] w-full items-center justify-center bg-[#E8E8E8] px-6 text-center text-[13px] leading-relaxed text-[#666]">圖片以官網為準 · 點擊「官方訂購」查看 2026 實物圖</div>
              )}
              <div className="p-3">
                <a href={NINA_HREF} target="_blank" rel="noopener" className="block text-[14px] font-bold leading-snug [overflow-wrap:anywhere]">{NINA_PRODUCT}，$62起 <ArrowUpRight size={15} className="inline" /></a>
                <p className="mt-1 text-[12px] text-[var(--muted)]">如心酒店 Nina · 單件 $62 · 全個蛋糕 $438–$568</p>
                <a href={NINA_HREF} target="_blank" rel="noopener" className="mt-2 inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface2)] px-3 py-1.5 text-[12px] font-black">官方訂購 <ArrowUpRight size={14} /></a>
              </div>
            </article>
            <article className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-sm">
              {penCardImg ? (
                <img src={penCardImg} alt="The Peninsula Dark Chocolate Panettone 官網圖" className="aspect-[16/8] w-full object-cover" />
              ) : (
                <div className="flex aspect-[16/8] w-full items-center justify-center bg-[#E8E8E8] px-6 text-center text-[13px] leading-relaxed text-[#666]">圖片以官網為準 · 點擊「官方訂購」查看 2026 實物圖</div>
              )}
              <div className="p-3">
                <a href={PENINSULA_HREF} target="_blank" rel="noopener" className="block text-[14px] font-bold leading-snug [overflow-wrap:anywhere]">{PEN_PRODUCT}，$378 <ArrowUpRight size={15} className="inline" /></a>
                <p className="mt-1 text-[12px] text-[var(--muted)]">The Peninsula 半島酒店 · Dark Chocolate Panettone $378</p>
                <a href={PENINSULA_HREF} target="_blank" rel="noopener" className="mt-2 inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface2)] px-3 py-1.5 text-[12px] font-black">官方訂購 <ArrowUpRight size={14} /></a>
              </div>
            </article>
          </div>
        </section>
      </header>

      <div data-safe-area-sticky-top style={{ top: 'var(--safe-area-inset-top)' }} className="sticky z-30 mt-5 border-y border-[var(--line)] bg-[var(--bg)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1180px] gap-2 overflow-x-auto px-4 py-3 no-scrollbar sm:px-6">
          {FILTERS.map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={filter === f ? 'shrink-0 rounded-full bg-[var(--green)] px-4 py-2 text-[13px] font-bold text-white' : 'shrink-0 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-[13px] font-bold'}>{f}</button>
          ))}
        </div>
        <div className="mx-auto max-w-[1180px] px-4 pb-2 text-[12px] text-[var(--muted)] sm:px-6">而家睇緊：<b className="text-[var(--ink)]">{filter}</b> · {visibleShops.length} 間店 · {visibleShops.reduce((n, s) => n + s.cakes.length, 0)} 款蛋糕{voteError && <span className="ml-2 font-bold text-[var(--red)]">投票暫時未能連線，請再試</span>}</div>
      </div>

      <main className="mx-auto w-full max-w-[1180px] px-4 pb-10 sm:px-6">
        <div className="mt-7 space-y-8">
          {visibleShops.map((shop) => (
            <section key={shop.id} id={shop.id} className="overflow-hidden rounded-[28px] border border-[var(--line)] bg-[var(--surface)] shadow-sm">
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] font-black tracking-widest text-[var(--red)]">{shop.no}</span>
                  <span className="rounded-full bg-[var(--green)] px-2.5 py-1 text-[11px] font-bold text-white">{shop.cat}</span>
                </div>
                <h2 className="font-serif-tc mt-3 text-[clamp(1.5rem,5vw,2.1rem)] font-black leading-tight [overflow-wrap:anywhere]">{shop.name}</h2>
                <p className="mt-1 text-[13px] font-bold text-[var(--muted)]">{shop.en}</p>
                {shop.note && <p className="mt-3 rounded-xl bg-[var(--surface2)] p-3 text-[13px] leading-relaxed">{shop.note}</p>}
                <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-2.5 text-[12px] font-bold text-[var(--muted)]"><MapPin size={14} /> {shop.pickup}</p>
                <div className="mt-4"><a href={shop.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full bg-[var(--red)] px-4 py-2.5 text-[13px] font-black text-white">官方訂購 <ArrowUpRight size={16} /></a></div>
              </div>
              {shop.id === 'w' && (
                <figure className="border-t border-[var(--line)] px-5 pb-4 sm:px-6">
                  <img src={wImg} alt="W Hotel 2026 節日系列官網圖" className="mt-4 aspect-[16/8] w-full rounded-2xl object-cover" />
                  <figcaption className="mt-2 text-[12px] text-[var(--muted)]">W Hotel 2026 節日系列官網圖</figcaption>
                </figure>
              )}
              {shop.id === 'regent' && (
                <figure className="border-t border-[var(--line)] px-5 pb-4 sm:px-6">
                  <img src={regentImg} alt="Regent 2026 官網圖" className="mt-4 aspect-[16/8] w-full rounded-2xl object-cover" />
                  <figcaption className="mt-2 text-[12px] text-[var(--muted)]">Regent 2026 官網圖</figcaption>
                </figure>
              )}

              <div className="grid gap-3 border-t border-[var(--line)] bg-[var(--bg)]/60 p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
                {shop.cakes.map((cake, idx) => {
                  const img = CAKE_IMAGES[`${shop.id}|${cake.name}`] ?? null;
                  const vKey = cakeVoteKey(shop.id, idx);
                  const vCount = votes[vKey] ?? 0;
                  const voted = myVotes.has(vKey);
                  const pending = pendingVotes.has(vKey);
                  return (
                    <article key={cake.name} className="flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
                      {img ? (
                        <div className="relative">
                          <img src={img} alt={cake.name} className="aspect-[16/9] w-full object-cover" />
                          <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white">官網圖片</span>
                        </div>
                      ) : (
                        <div className="flex aspect-[16/9] w-full items-center justify-center bg-[#E8E8E8] px-6 text-center text-[13px] leading-relaxed text-[#666]">圖片以官網為準 · 點擊「官方訂購」查看 2026 實物圖</div>
                      )}
                      <div className="flex flex-1 flex-col p-3.5">
                        <h3 className="text-[15px] font-black leading-snug [overflow-wrap:anywhere]">{cake.name}</h3>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p className="text-[14px] font-black">{cake.price}</p>
                          <button
                            type="button"
                            onClick={() => castVote(vKey)}
                            disabled={voted || pending}
                            aria-label={`投票 ${cake.name}`}
                            className={voted ? 'shrink-0 rounded-full bg-[var(--green)] px-3 py-1.5 text-[11px] font-black text-white' : 'shrink-0 rounded-full border border-[var(--line)] bg-[var(--surface2)] px-3 py-1.5 text-[11px] font-black'}
                          >
                            {voted ? `已投 · ${vCount} 票` : pending ? '投票中…' : `投票${vCount > 0 ? ` · ${vCount} 票` : ''}`}
                          </button>
                        </div>
                        {cake.size && <p className="mt-1 text-[12px] font-bold text-[var(--green)]">{cake.size}</p>}
                        <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-[var(--muted)] [overflow-wrap:anywhere]">{cake.desc}</p>
                        <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-[var(--muted)]"><MapPin size={13} className="mt-0.5 shrink-0" />{shop.pickup}</p>
                        <a href={shop.url} target="_blank" rel="noopener" className="mt-3 inline-flex w-fit items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface2)] px-3 py-1.5 text-[12px] font-black">官方訂購 <ArrowUpRight size={14} /></a>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        {visibleShops.length === 0 && <div className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center"><p className="font-black">呢個篩選暫時冇資料</p><button onClick={() => setFilter('全部')} className="mt-3 rounded-full bg-[var(--green)] px-4 py-2 text-[13px] font-bold text-white">睇全部</button></div>}
      </main>

      <footer className="border-t border-[var(--line)] bg-[var(--surface)] px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-[1180px] text-[12px] leading-relaxed text-[var(--muted)]">
          <p className="font-black text-[var(--ink)]">整理說明</p>
          <p className="mt-1">本頁只作整理, 不作推介. 價錢及供應以官網當刻為準. 所有「官方訂購」連結都會喺新分頁開啟，前往各品牌官方網站。</p>
          <p className="mt-3">2026 香港聖誕蛋糕整理 · 12 間</p>
        </div>
      </footer>
    </div>
  );
}
