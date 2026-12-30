/* コラージュ：写真を型に組んで、画像にする（本づくりとは別の画面） */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('clg'); if(!root || window.PBM_SHARE) return;   // 共有リンクを見ているときは動かさない
  const track = (n, p) => { try{ if(typeof window.gtag === 'function') window.gtag('event', n, p || {}); }catch(e){} };

  // 型：枠は、余白の内側を 0〜1 とした位置と大きさ [x, y, w, h]
  const grid = (c, r) => { const a = []; for(let j = 0; j < r; j++) for(let i = 0; i < c; i++) a.push([i/c, j/r, 1/c, 1/r]); return a; };
  const TPL = {
    v2:      { n: '2段', s: () => grid(1, 2) },
    v3:      { n: '3段', s: () => grid(1, 3) },
    v4:      { n: '4段', s: () => grid(1, 4) },
    v5:      { n: '5段', s: () => grid(1, 5) },
    h2:      { n: '2列', s: () => grid(2, 1) },
    h3:      { n: '3列', s: () => grid(3, 1) },
    h4:      { n: '4列', s: () => grid(4, 1) },
    h5:      { n: '5列', s: () => grid(5, 1) },
    split:   { n: '1枚を3分割', s: () => grid(3, 1), span: true },
    g4:      { n: '2×2', s: () => grid(2, 2) },
    air:     { n: '大きな余白', s: () => [[.13, .1, .74, .72]], fit: true },
    step:    { n: 'ずらし', s: () => [[0, 0, .64, .49], [.36, .51, .64, .49]] },
    over:    { n: '重ね', s: () => [[0, 0, 1, 1], [.52, .57, .42, .37]], over: true },
    big3:    { n: '大1＋小3', s: W => W ? [[0, 0, 1, .68], [0, .68, 1/3, .32], [1/3, .68, 1/3, .32], [2/3, .68, 1/3, .32]] : [[0, 0, .68, 1], [.68, 0, .32, 1/3], [.68, 1/3, .32, 1/3], [.68, 2/3, .32, 1/3]] },
    cover:   { n: '雑誌の表紙風', s: () => [[0, 0, 1, 1]], bare: true, deco: () => [
      textItem('TITLE', { font: 'Bodoni Moda', size: 11, x: .5, y: .11, color: '#ffffff', shadow: true, ls: 6 }),
      textItem('PHOTOGRAPHS', { font: 'Jost', size: 2.2, x: .5, y: .93, color: '#ffffff', shadow: true, ls: 40 })] },
    title:   { n: '大きな題名', s: () => [[0, .22, 1, .78]], deco: p => [
      textItem('題名', { font: 'Shippori Mincho', size: 8, x: .5, y: .12, color: inkOn(p.color), ls: 20 })] },
    contact: { n: 'コンタクトシート', s: W => W ? grid(3, 4) : grid(4, 3) },
    exif:    { n: '撮影情報', s: () => [[0, 0, 1, 1]], bare: true, info: true, margin: 1 },
    shot:    { n: '撮影情報：Shot on', s: () => [[0, 0, 1, 1]], bare: true, info: 'shot', margin: 2.5, band: .11 },
    center:  { n: '撮影情報：中央', s: () => [[0, 0, 1, 1]], bare: true, info: 'center', margin: 7, band: .09 },
    mini:    { n: '撮影情報：数値', s: () => [[0, 0, 1, 1]], bare: true, info: 'mini', margin: 2.5, band: .11 }
  };
  const RATIO = { '1:1': [2160, 2160], '4:5': [2160, 2700], '9:16': [2160, 3840], '16:9': [3840, 2160], '2:3': [4000, 6000], '3:2': [6000, 4000], 'A判縦': [2480, 3508], 'A判横': [3508, 2480], '5:4': [2700, 2160] };
  // 比率（大きい方：小さい方で呼ぶ。4:5 だけは Instagram の呼び名）と、向き（縦・横）は別々に選ぶ。中では「9:16」などの名前で持つ
  const FAMS = [['1:1', '正方形', null], ['4:5', '', { v: '4:5', h: '5:4' }], ['16:9', '', { v: '9:16', h: '16:9' }], ['3:2', '', { v: '2:3', h: '3:2' }], ['A判', '', { v: 'A判縦', h: 'A判横' }]];
  const famOf = k => FAMS.find(f => f[0] === k || (f[2] && (f[2].v === k || f[2].h === k))) || FAMS[0];
  const ratioKey = (fam, dir) => { const f = FAMS.find(x => x[0] === fam) || FAMS[0]; return f[2] ? f[2][dir] : f[0]; };
  const ratioText = k => !RATIO[k] ? String(k || '') : `${famOf(k)[0]} ${SHAPE[k]}`;
  const COLORS = [['#ffffff', '白'], ['#151515', '黒'], ['#efe8da', '生成り'], ['#d9d9d6', '薄い灰'], ['#2f3b46', '紺鼠']];
  const USE = { '1:1': 'Instagram・X', '4:5': 'Instagramの投稿', '9:16': 'ストーリー・リール', '16:9': 'YouTubeのサムネイル', '2:3': '写真と同じ形・印刷', '3:2': '写真と同じ形・印刷', 'A判縦': 'A4・A3などの印刷', 'A判横': 'A4・A3などの印刷', '5:4': '投稿・印刷' };
  const SHAPE = { '1:1': '正方形', '4:5': '縦', '9:16': '縦', '16:9': '横', '2:3': '縦', '3:2': '横', 'A判縦': '縦', 'A判横': '横', '5:4': '横' };
  const SHORT = { '1:1': 'Instagram・X', '4:5': 'Instagram', '9:16': 'ストーリー', '16:9': 'YouTube', '2:3': '印刷', '3:2': '印刷', 'A判縦': '印刷', 'A判横': '印刷', '5:4': '投稿' };   // 右の欄は幅が狭いので短く
  const ratioName = k => `${ratioText(k)}（${SHORT[k]}）`;
  const MAX_PAGES = 20, KEEP = 8, STYLE = ['m', 'link', 'gx', 'gy', 'lockGap', 'color', 'radius'];

  // 文字1つ（本づくりと同じ持ち方。位置は画面に対する割合、大きさは高さに対する％）
  const textItem = (text, o) => Object.assign({ text, font: 'Zen Kaku Gothic New', size: 4, x: .5, y: .5, color: '#111214', align: 'center', valign: 'center', vert: false, bold: false, italic: false, ls: 0, lh: 1.25, rot: 0, op: 1,
    shadow: false, shC: '#000000', shA: 55, shB: 18, shS: 0, shX: 2.5, shY: 4.5, strokeOn: false, stroke: 3, stA: 100, stB: 0, stG: 0, stX: 0, stY: 0, stLJ: 'round', stShape: '', sc: '#000000' }, o);
  const inkOn = c => { const n = parseInt(String(c).slice(1), 16); return ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) > 140 ? '#111214' : '#ffffff'; };
  // 型に付いてくる文字を入れ直す（自分で直した文字は残す）
  function decorate(p){
    p.texts = (p.texts || []).filter(t => !t.preset);
    const d = TPL[p.tpl].deco; if(d) d(p).forEach(t => { t.preset = true; p.texts.push(t); });
  }
  // 型ごとの、最初の余白
  const defM = t => TPL[t].bare ? TPL[t].margin || 0 : 5;
  const margins = v => ({ t: v, r: v, b: v, l: v });
  function changeTpl(p, v){
    const was = TPL[p.tpl]; p.tpl = v;
    if(TPL[v].bare || was.bare) p.m = margins(defM(v));
    decorate(p); reslot(p);
  }
  const newPage = (tpl, from) => {
    const p = { tpl, m: { t: 5, r: 5, b: 5, l: 5 }, link: true, gx: 2, gy: 2, lockGap: true, color: '#ffffff', radius: 0, slots: [] };
    if(from) STYLE.forEach(k => { p[k] = k === 'm' ? Object.assign({}, from.m) : from[k]; });
    if(TPL[tpl].bare && !(from && from.tpl === tpl)) p.m = margins(defM(tpl));
    p.texts = []; decorate(p);
    return p;
  };
  // 解像度：本づくりと同じ選び方（縦の大きさ）。std は比率ごとの標準、0 は元の写真に合わせる
  const OUTS = ['std', '0', '3508', '3000', '2551', '2400', '1600', '1080'];
  const outLabel = (v, ratio) => {
    const [Wd, H] = RATIO[ratio];
    if(v === 'std') return `標準（${Wd}×${H}px）`;
    if(v === '0') return '元の解像度';
    return `${Math.round(+v * Wd / H)}×${v}px`;
  };
  const freshWork = () => ({ title: '', ratio: '4:5', follow: true, fmt: 'jpg', outH: 'std', q: 93, pages: [newPage('v3')], cur: 0 });
  let W = freshWork(), S = W.pages[0], sel = 0, photos = [], seq = 0, undo = [], last = '';
  // 複数選択：sel のほかに選んだ枠。ページか型が変わったら、選び直し
  let picks = new Set(), picksOn = null;
  function picked(){
    const key = S.tpl + ':' + W.cur + ':' + W.pages.length;
    if(picksOn !== key){ picks.clear(); picksOn = key; }
    if(sel < 0) return [];
    if(TPL[S.tpl].span) return [0];
    return [sel, ...[...picks].filter(i => i !== sel && i < S.slots.length)];
  }
  const pickedPhotos = () => picked().map(i => slotOf(i)).filter(sl => sl && photo(sl.id));
  let workId = '', driveId = '', tx = -1;
  const use = i => { const n = Math.max(0, Math.min(W.pages.length - 1, i)); if(W.pages[n] !== S) tx = -1; W.cur = n; S = W.pages[W.cur]; sel = Math.min(sel, S.slots.length - 1); };

  const photo = id => photos.find(p => p.id === id);
  const BAND = .135;   // 帯の高さ（写真の幅に対して）
  function sizeOf(page){
    if(!TPL[page.tpl].info || !W.follow) return RATIO[W.ratio];
    const band = TPL[page.tpl].band || BAND, p = page.slots[0] && photo(page.slots[0].id), ar = p ? p.h / p.w : 2 / 3, Wd = ar > 1 ? 2160 : 3000, m = page.m;
    const cw = Wd * (1 - (m.l + m.r) / 100);
    return [Wd, Math.round(Wd * (m.t + m.b) / 100 + cw * (ar + band))];
  }
  const fracs = (tpl, tall) => TPL[tpl].s(tall);
  const tallNow = () => RATIO[W.ratio][1] > RATIO[W.ratio][0];
  const count = tpl => TPL[tpl].span ? 1 : fracs(tpl, tallNow()).length;
  const newSlot = (tpl, id) => ({ id: id || 0, zoom: 1, px: 0, py: 0, fit: !!TPL[tpl].fit });
  const usedIds = () => new Set(W.pages.flatMap(p => p.slots.map(s => s.id)).filter(Boolean));

  // 型を変えても、入れた写真の順番は残す（枠が増えたら、まだ使っていない写真を入れる）
  function reslot(page){
    const old = page.slots.filter(s => s.id), n = count(page.tpl);
    page.slots = [];
    const used = usedIds(); old.forEach(s => used.add(s.id));
    const rest = photos.map(p => p.id).filter(id => !used.has(id));
    for(let i = 0; i < n; i++) page.slots.push(old[i] ? Object.assign({}, old[i], { fit: !!TPL[page.tpl].fit, dx: 0, dy: 0, z: 0 }) : newSlot(page.tpl, rest.shift()));
  }
  // 空いている枠に、まだ使っていない写真を順番に入れる（開いている枚から先へ）
  function fillEmpty(){
    const used = usedIds(), rest = photos.filter(p => !used.has(p.id));
    const order = [...W.pages.slice(W.cur), ...W.pages.slice(0, W.cur)];
    order.forEach(pg => pg.slots.forEach(s => { if(!s.id && rest.length) s.id = rest.shift().id; }));
  }

  // ---------- 配置の計算と描画 ----------
  const cw0 = (base, m) => base * (1 - (m.l + m.r) / 100);
  // 撮影情報の帯：左に機種とレンズ、右にメーカー名と撮影の数値
  function paintCentered(g, page, x, y, w, i, editing){
    const kind = TPL[page.tpl].info, h = w * TPL[page.tpl].band, ink = inkOn(page.color), cx = x + w / 2, mid = y + h / 2;
    const font = (size, bold) => `${bold ? 700 : 400} ${size}px "Helvetica Neue", Arial, "Zen Kaku Gothic New", sans-serif`;
    // 文字の一部だけを太く・薄くして、1行を中央に置く
    const line = (parts, size, cy) => {
      parts = parts.filter(p => p[0]); if(!parts.length) return;
      const wid = () => parts.reduce((n, p) => { g.font = font(size, p[1]); return n + g.measureText(p[0]).width; }, 0);
      if(wid() > w * .94) size *= w * .94 / wid();
      let at = cx - wid() / 2;
      parts.forEach(([t, bold, a]) => { g.font = font(size, bold); g.globalAlpha = a || 1; g.fillText(t, at, cy); at += g.measureText(t).width; });
    };
    g.save(); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = ink;
    const maker = i.maker || '', full = i.camera || '', has = maker && full.toLowerCase().startsWith(maker.toLowerCase());
    // スマホは「Shot on Pixel 7」のように、メーカー名を省く
    const model = has && /^(google|apple)$/i.test(maker) ? full.slice(maker.length).trim() : full;
    const shot = [i.focal, i.f, i.shutter, i.iso].filter(Boolean);
    let l1, l2;
    if(kind === 'center'){
      l1 = has ? [[full.slice(0, maker.length), true], [full.slice(maker.length), false]] : [[full, true]];
      l2 = [[[i.f, i.shutter, i.iso, i.focal].filter(Boolean).join('・'), false, .5]];
    }else{
      l1 = model ? [['Shot on ', false, .55], [model, true], [kind === 'shot' && i.lens ? '  ' + i.lens : '', false]] : [];
      l2 = [[(kind === 'shot' ? [i.focal, i.f] : shot).filter(Boolean).join('  '), false, .5]];
    }
    const one = !l1.length || !l2.some(p => p[0]);
    const big = w * (kind === 'center' ? .034 : .025), small = w * (kind === 'center' ? .02 : .018);
    line(l1, big, one ? mid : mid - h * .14);
    line(l2, small, one ? mid : mid + h * .22);
    if(editing && !full && !shot.length){ line([[page.slots[0] && page.slots[0].id ? 'この写真には撮影情報がありません' : '写真を入れると、撮影情報が出ます', false, .5]], w * .021, mid); }
    g.restore();
  }
  function paintBand(g, page, x, y, w, info, editing){
    const h = w * BAND, ink = inkOn(page.color), pad = w * .033, mid = y + h / 2;
    const font = (size, bold) => `${bold ? 700 : 400} ${size}px "Helvetica Neue", Arial, "Zen Kaku Gothic New", sans-serif`;
    const i = info || {}, l1 = i.camera || '', l2 = i.lens || '', r1 = [i.f, i.shutter, i.iso].filter(Boolean).join('   '), r2 = '', mk = i.maker || '';
    const S1 = w * .03, S2 = w * .021, S3 = w * .036;
    const wid = (t, s, b) => { g.font = font(s, b); return g.measureText(t).width; };
    const lw = Math.max(wid(l1, S1, true), wid(l2, S2)), rw = Math.max(wid(r1, S1, true), wid(r2, S2)), mw = wid(mk, S3, true);
    const k = Math.min(1, (w - pad * 6) / Math.max(1, lw + rw + mw)), one = v => !v;
    g.save(); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = ink;
    const pair = (a, b, px) => {
      g.globalAlpha = 1; g.font = font(S1 * k, true); g.fillText(a, px, one(b) ? mid : mid - h * .14);
      g.globalAlpha = .5; g.font = font(S2 * k); g.fillText(b, px, one(a) ? mid : mid + h * .18);
      g.globalAlpha = 1;
    };
    pair(l1, l2, x + pad);
    const rx = x + w - pad - rw * k;
    if(r1 || r2){
      pair(r1, r2, rx);
      if(mk){ g.globalAlpha = .18; g.fillRect(rx - pad * .8, mid - h * .24, Math.max(1, w * .0012), h * .48); g.globalAlpha = 1; }
    }
    if(mk){ g.textAlign = 'right'; g.font = font(S3 * k, true); g.fillText(mk, (r1 || r2) ? rx - pad * 1.6 : x + w - pad, mid); }
    if(editing && !l1 && !r1 && !r2){ g.textAlign = 'center'; g.globalAlpha = .5; g.font = font(S2); g.fillText(page.slots[0] && page.slots[0].id ? 'この写真には撮影情報がありません' : '写真を入れると、撮影情報が出ます', x + w / 2, mid); }
    g.restore();
  }
  function geometry(page, Wd, H){
    const info = TPL[page.tpl].info, base = info && W.follow ? Wd : Math.min(Wd, H), m = page.m;   // 横長の紙でも、帯の文字が大きくなりすぎないように
    const cx = base * m.l / 100, cy = base * m.t / 100;
    const cw = Wd - cx - base * m.r / 100, ch = H - cy - base * m.b / 100 - (info ? cw0(base, m) * (TPL[page.tpl].band || BAND) : 0);
    const gx = base * page.gx / 100, gy = base * page.gy / 100, T = TPL[page.tpl];
    const rects = fracs(page.tpl, H > Wd).map((f, i) => {
      // 写真の間を1つ分足した長さを割り振る。同じ割合の枠は、端でも中でも同じ大きさになる
      const ax = T.over && i === 1 ? 0 : gx, ay = T.over && i === 1 ? 0 : gy;
      const x0 = cx + (cw + ax) * f[0], y0 = cy + (ch + ay) * f[1], x1 = x0 + (cw + ax) * f[2] - ax, y1 = y0 + (ch + ay) * f[3] - ay;
      const s = !T.span && !T.info && page.slots[i];
      return { x: x0 + (s && s.dx || 0) * Wd, y: y0 + (s && s.dy || 0) * H, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
    });
    return { rects, content: { x: cx, y: cy, w: cw, h: ch }, base, gap: Math.max(gx, gy) };
  }
  // 枠を描く順（あとのものが手前）。掴んで動かした枠は、手前に出る
  const zOrder = (page, n) => [...Array(n).keys()].sort((a, b) => ((page.slots[a] || {}).z || 0) - ((page.slots[b] || {}).z || 0) || a - b);
  const slotIn = (page, i) => page.slots[TPL[page.tpl].span ? 0 : i];
  const slotOf = i => slotIn(S, i);
  // 写真を枠のどこに、どの大きさで置くか
  function place(sl, p, r){
    const s = (sl.fit ? Math.min : Math.max)(r.w / p.w, r.h / p.h) * sl.zoom;
    const w = p.w * s, h = p.h * s, ox = Math.max(0, w - r.w), oy = Math.max(0, h - r.h);
    return { x: r.x + (r.w - w) / 2 + sl.px * ox / 2, y: r.y + (r.h - h) / 2 + sl.py * oy / 2, w, h, ox, oy, s };
  }
  function roundPath(g, r, rad){
    rad = Math.min(rad, r.w / 2, r.h / 2);
    g.beginPath(); g.moveTo(r.x + rad, r.y);
    g.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, rad); g.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, rad);
    g.arcTo(r.x, r.y + r.h, r.x, r.y, rad); g.arcTo(r.x, r.y, r.x + r.w, r.y, rad); g.closePath();
  }
  // 写真を入れる前の枠は、本づくりの見本と同じ見た目（落ち着いた色のグラデーション・番号・SAMPLE）。書き出しには入らない
  function paintSample(g, r, n){
    const hue = (n * 47) % 360, gr = g.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    gr.addColorStop(0, `hsl(${hue} 14% 38%)`); gr.addColorStop(1, `hsl(${hue} 18% 14%)`);
    g.fillStyle = gr; g.fillRect(r.x, r.y, r.w, r.h);
    const s = Math.min(r.w, r.h), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `600 ${Math.round(s * .26)}px "Shippori Mincho", serif`; g.fillText(String(n + 1), cx, cy + s * .03);
    g.font = `400 ${Math.max(5, Math.round(s * .05))}px "IBM Plex Mono", monospace`; g.fillText('SAMPLE', cx, cy + s * .15);
  }
  // この枚の最初の枠が、全体で何番目か
  function sampleStart(page){
    let n = 0;
    for(const pg of W.pages){ if(pg === page) break; n += TPL[pg.tpl].span ? 1 : geometry(pg, 100, 100).rects.length; }
    return n;
  }
  // 撮影日・カメラ名は写真ごと：その写真の右下に、その写真の情報を出す
  function paintCaption(g, sl, p, q, r, base){
    const i = p.info || {}, text = [sl.date && i.date, sl.cam && i.camera].filter(Boolean).join('   '); if(!text) return;
    const x0 = Math.max(q.x, r.x), y0 = Math.max(q.y, r.y), x1 = Math.min(q.x + q.w, r.x + r.w), y1 = Math.min(q.y + q.h, r.y + r.h);
    let size = base * .022;
    g.save();
    const font = () => { g.font = `500 ${size}px "Helvetica Neue", Arial, "Zen Kaku Gothic New", sans-serif`; };
    font(); const max = (x1 - x0) * .9, wide = g.measureText(text).width; if(wide > max){ size *= max / wide; font(); }
    g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillStyle = '#ffffff';
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = size * .35; g.shadowOffsetY = size * .06;
    g.fillText(text, x1 - size * .8, y1 - size * .6);
    g.restore();
  }
  function paint(cv, page, Wd, H, src, editing){
    cv.width = Wd; cv.height = H;
    const g = cv.getContext('2d'), G = geometry(page, Wd, H), T = TPL[page.tpl], rad = G.base * page.radius / 100;
    g.imageSmoothingQuality = 'high';
    g.fillStyle = page.color; g.fillRect(0, 0, Wd, H);
    const first = editing ? sampleStart(page) : 0;
    zOrder(page, G.rects.length).forEach(i => {
      const r = G.rects[i], sl = slotIn(page, i), p = sl && photo(sl.id), img = p && src(p);
      if(T.over && i === 1){ const b = Math.max(G.gap, G.base * .012); g.fillStyle = page.color; roundPath(g, { x: r.x - b, y: r.y - b, w: r.w + b * 2, h: r.h + b * 2 }, rad ? rad + b : 0); g.fill(); }
      g.save(); roundPath(g, r, rad); g.clip();
      if(img){ const q = place(sl, p, T.span ? G.content : r); g.drawImage(img, q.x, q.y, q.w, q.h); }
      else if(editing) paintSample(g, T.span ? G.content : r, T.span ? first : first + i);
      g.restore();
      if(img && !T.span) paintCaption(g, sl, p, place(sl, p, r), r, G.base);
    });
    if(T.span){ const sl = page.slots[0], p = sl && photo(sl.id); if(p && src(p)) paintCaption(g, sl, p, place(sl, p, G.content), G.content, G.base); }
    if(T.info){ const sl = page.slots[0], p = sl && photo(sl.id); const bw = cw0(G.base, page.m); (T.info === true ? paintBand : paintCentered)(g, page, G.content.x + (G.content.w - bw) / 2, G.content.y + G.content.h, bw, (p && p.info) || {}, editing); }
    (page.texts || []).forEach(t => window.PBMHost.text.draw(g, t, Wd, H));
    return G;
  }

  // ---------- 画面の更新 ----------
  let view = null, raf = 0, mode = 'grid', vi = 0;
  const editing = () => !root.hidden && !$('clgEdit').hidden;
  function draw(){ cancelAnimationFrame(raf); raf = requestAnimationFrame(drawNow); }
  // 一覧の小さな画面に描く（幅は、置かれた大きさに合わせる）
  function paintCard(i){
    const c = $('clgGrid').querySelectorAll('canvas')[i]; if(!c || !W.pages[i]) return;
    const [RW, RH] = sizeOf(W.pages[i]), d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(80, c.clientWidth || 240) * d;
    c.style.aspectRatio = RW + ' / ' + RH;
    paint(c, W.pages[i], Math.round(w), Math.round(w * RH / RW), p => p.prev, true);
  }
  function gridView(){
    const box = $('clgGrid'), cols = +$('clgCols').value; box.textContent = '';
    box.style.gridTemplateColumns = cols ? `repeat(${cols}, minmax(0, 1fr))` : '';
    if(!photos.length){ const b = document.createElement('button'); b.type = 'button'; b.className = 'clgstart'; b.textContent = '＋ 写真を選ぶ'; b.addEventListener('click', () => $('clgFile').click()); box.append(b); }
    W.pages.forEach((pg, i) => {
      const f = document.createElement('figure'); f.className = 'clgsheet'; f.dataset.i = i;
      const c = document.createElement('canvas'); c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', `${i + 1}枚目を開く`);
      const open1 = () => { if(justCarried) return; sel = 0; use(i); setMode('one'); };
      c.dataset.i = i;
      c.addEventListener('pointerdown', e => {
        const t = slotAt(e.clientX, e.clientY); if(!t || !photo(slotIn(W.pages[t.pi], t.i).id) || TPL[W.pages[t.pi].tpl].span) return;
        lift(e, (ev, touch) => carryPhoto(t.pi, t.i, t.r, ev, touch));
      });
      const sp = document.createElement('button'); sp.type = 'button'; sp.className = 'spine'; sp.innerHTML = '<span class="bars" aria-hidden="true"></span>'; sp.title = 'ドラッグで並べ替え'; sp.setAttribute('aria-label', `${i + 1}枚目を並べ替える`);
      sp.addEventListener('pointerdown', e => pageDrag(e, i, f, () => box.querySelectorAll('canvas')));
      if(W.pages.length > 1) f.append(sp);
      c.addEventListener('click', open1); c.addEventListener('keydown', e => { if(e.key === 'Enter') open1(); });
      const cap = document.createElement('figcaption'), n = document.createElement('span'); n.textContent = i + 1; cap.append(n);
      const act = (label, fn, off) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.disabled = off; b.addEventListener('click', fn); cap.append(b); };
      act('複製', () => { use(i); addPage(true); }, W.pages.length >= MAX_PAGES);
      act('削除', () => { use(i); delPage(); }, W.pages.length < 2);
      f.classList.toggle('now', i === W.cur);
      f.addEventListener('pointerdown', () => { if(i === W.cur) return; sel = 0; use(i); box.querySelectorAll('.clgsheet').forEach(x => x.classList.toggle('now', x === f)); photoColors(); controls(); });
      f.append(c, cap); box.append(f);
    });
    if(W.pages.length < MAX_PAGES){ const b = document.createElement('button'); b.type = 'button'; b.className = 'clgmorepage'; b.textContent = '＋ 枚'; b.addEventListener('click', () => { use(W.pages.length - 1); addPage(false); }); box.append(b); }
    W.pages.forEach((pg, i) => paintCard(i));
  }
  function setMode(m){
    mode = m; $('clgBody').classList.toggle('isgrid', m === 'grid'); $('clgEdit').classList.toggle('isgrid', m === 'grid');
    press($('clgViews'), m); refresh();
  }
  // ---------- プレビュー ----------
  function viewer(i){
    vi = Math.max(0, Math.min(W.pages.length - 1, i)); $('clgViewer').hidden = false;
    const [RW, RH] = sizeOf(W.pages[vi]), k = Math.min((window.innerWidth - 120) / RW, (window.innerHeight - 90) / RH), d = Math.min(2, window.devicePixelRatio || 1);
    const c = $('clgVc'), w = Math.max(80, Math.round(RW * k)), h = Math.round(w * RH / RW);
    c.style.width = w + 'px'; c.style.height = h + 'px';
    paint(c, W.pages[vi], Math.round(w * d), Math.round(h * d), p => p.prev, false);
    $('clgVnum').textContent = `${vi + 1} / ${W.pages.length}`; $('clgVp').disabled = vi === 0; $('clgVn').disabled = vi === W.pages.length - 1;
  }
  const closeViewer = () => { $('clgViewer').hidden = true; };
  const menu = on => { $('clgMenu').hidden = !on; $('clgMenuBtn').setAttribute('aria-expanded', on ? 'true' : 'false'); };
  // ---------- 作るものの設定 ----------
  function askSet(){
    $('clgSetRatio').value = W.ratio;
    $('clgSetCount').textContent = ''; for(let n = 1; n <= MAX_PAGES; n++) $('clgSetCount').add(new Option(n + '枚', n)); $('clgSetCount').value = W.pages.length;
    $('clgSetOut').textContent = ''; OUTS.forEach(v => $('clgSetOut').add(new Option(outLabel(v, W.ratio), v))); $('clgSetOut').value = W.outH;
    $('clgSetFmt').value = W.fmt; $('clgSetModal').hidden = false;
  }
  function setRatio(v){ W.ratio = v; W.pages.forEach(reslot); sel = 0; commit(); refresh(); }
  function setCount(n){
    if(n === W.pages.length) return;
    if(n < W.pages.length){
      if(W.pages.slice(n).some(p => p.slots.some(s => s.id)) && !window.confirm(`後ろの${W.pages.length - n}枚を削除します。「元に戻す」で戻せます。削除しますか？`)){ $('clgSetCount').value = W.pages.length; return; }
      W.pages.length = n; use(Math.min(W.cur, n - 1));
    } else while(W.pages.length < n){ const pg = newPage(S.tpl, S); W.pages.push(pg); reslot(pg); }
    sel = 0; commit(); refresh();
  }
  function drawNow(){
    if(!editing()) return;
    if(mode === 'grid'){ W.pages.forEach((pg, i) => paintCard(i)); return; }
    const box = $('clgStage'), [RW, RH] = sizeOf(S);
    const bw = Math.max(100, box.clientWidth - 28), bh = Math.max(100, box.clientHeight - 28);
    const k = Math.min(bw / RW, bh / RH), cw = Math.round(RW * k), ch = Math.round(RH * k), d = Math.min(2, window.devicePixelRatio || 1);
    const cv = $('clgCanvas'); cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    const G = paint(cv, S, Math.round(cw * d), Math.round(ch * d), p => p.prev, true);
    view = { G, d };
    const r = G.rects[sel], mark = $('clgMark'), t = curText(), tm = $('clgTxMark');
    tm.hidden = !t;
    if(t){ const b = textBox(t, cv.height); Object.assign(tm.style, { left: cv.offsetLeft + (t.x * cv.width - b.w / 2) / d + 'px', top: cv.offsetTop + (t.y * cv.height - b.h / 2) / d + 'px', width: b.w / d + 'px', height: b.h / d + 'px', transform: `rotate(${t.rot || 0}deg)` }); }
    mark.hidden = !r || !!t; if(r) Object.assign(mark.style, { left: cv.offsetLeft + r.x / d + 'px', top: cv.offsetTop + r.y / d + 'px', width: r.w / d + 'px', height: r.h / d + 'px' });
    const mv = $('clgMove');   // ≡ は写真の入れ替え用（枠は、ふちを掴んで動かす）
    const many = picked().length > 1, more = $('clgMore'); more.textContent = '';
    picked().slice(1).forEach(i => { const q = G.rects[i]; if(!q) return; const d0 = document.createElement('div'); d0.className = 'clgmark'; Object.assign(d0.style, { left: cv.offsetLeft + q.x / d + 'px', top: cv.offsetTop + q.y / d + 'px', width: q.w / d + 'px', height: q.h / d + 'px' }); more.append(d0); });
    handles();
    thumbNow(W.cur);
  }
  // ≡（写真の入れ替え）と ×（枠から外す）は、マウスを合わせた枠に出る。指で使う端末では、選んだ枠に出す
  const canHover = window.matchMedia('(hover: hover)').matches;
  let hov = -1;
  const handleAt = () => canHover ? hov : sel;
  function handles(){
    const mv = $('clgMove'), off = $('clgOff'); if(!view) return;
    const { G, d } = view, cv = $('clgCanvas'), k = handleAt(), r = G.rects[k], cw = cv.offsetWidth, ch = cv.offsetHeight;
    const has = !!r && !curText() && picked().length < 2 && !!photo((slotOf(k) || {}).id);
    off.hidden = !has; mv.hidden = !has || !!TPL[S.tpl].span || !!TPL[S.tpl].info || G.rects.length < 2;
    if(!mv.hidden) Object.assign(mv.style, { left: cv.offsetLeft + Math.max(22, Math.min(cw - 22, (r.x + r.w / 2) / d)) + 'px', top: cv.offsetTop + Math.max(2, Math.min(ch - 32, r.y / d + 8)) + 'px' });
    if(has) Object.assign(off.style, { left: cv.offsetLeft + Math.max(14, Math.min(cw - 14, (r.x + r.w) / d - 18)) + 'px', top: cv.offsetTop + Math.max(2, Math.min(ch - 32, r.y / d + 7)) + 'px' });
  }
  if(window.ResizeObserver) new ResizeObserver(() => { if(mode === 'one' && editing()) draw(); }).observe(document.getElementById('clgStage'));
  // 下の一覧の小さな見本
  function thumbNow(i){
    const c = $('clgPages').querySelectorAll('canvas')[i]; if(!c || !W.pages[i]) return;
    const [RW, RH] = sizeOf(W.pages[i]), h = 96, w = Math.round(h * RW / RH);
    paint(c, W.pages[i], w, h, p => p.prev, true);
  }
  function strip(){
    const box = $('clgPages'); box.textContent = '';
    W.pages.forEach((pg, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'clgpage'; b.title = `${i + 1}枚目`;
      b.setAttribute('aria-pressed', i === W.cur ? 'true' : 'false');
      const c = document.createElement('canvas'), n = document.createElement('span'); n.textContent = i + 1; b.append(c, n);
      b.addEventListener('click', () => { if(justCarried || i === W.cur) return; sel = 0; use(i); refresh(); });
      c.dataset.i = i; b.addEventListener('pointerdown', e => pageDrag(e, i, b, () => box.querySelectorAll('canvas')));
      b.dataset.i = i; box.append(b);
    });
    W.pages.forEach((pg, i) => thumbNow(i));
    $('clgPageCount').textContent = `${W.cur + 1} / ${W.pages.length}枚`;
    $('clgPrevP').disabled = W.cur === 0; $('clgNextP').disabled = W.cur === W.pages.length - 1;
    $('clgDelP').disabled = W.pages.length < 2;
    $('clgAddP').disabled = $('clgDupP').disabled = W.pages.length >= MAX_PAGES;
    $('clgAll').hidden = W.pages.length < 2;
  }
  function movePage(from, to){
    if(to < 0 || to >= W.pages.length || from === to) return;
    const [p] = W.pages.splice(from, 1); W.pages.splice(to, 0, p); use(to); commit(); refresh();
  }
  function addPage(copy){
    if(W.pages.length >= MAX_PAGES) return;
    let pg;
    if(copy) pg = JSON.parse(JSON.stringify(S));
    else { pg = newPage(S.tpl, S); W.pages.splice(W.cur + 1, 0, pg); reslot(pg); W.pages.splice(W.cur + 1, 1); }
    W.pages.splice(W.cur + 1, 0, pg); sel = 0; use(W.cur + 1); commit(); refresh();
  }
  function delPage(){
    if(W.pages.length < 2) return;
    W.pages.splice(W.cur, 1); use(W.cur); commit(); refresh(); say('1枚削除しました。「元に戻す」で戻せます。');
  }
  function applyAll(){
    W.pages.forEach(p => { if(p !== S) STYLE.forEach(k => { p[k] = k === 'm' ? Object.assign({}, S.m) : S[k]; }); });
    commit(); refresh(); say('余白・色・角の丸みを、すべての枚数にそろえました。');
  }
  function tray(){
    const box = $('clgTray'); box.textContent = '';
    const used = usedIds();
    photos.forEach(p => {
      const b = document.createElement('div'); b.className = 'clgthumb' + (used.has(p.id) ? ' used' : ''); b.tabIndex = 0; b.title = p.name;
      const im = document.createElement('img'); im.src = p.thumb; im.alt = p.name; im.draggable = false;
      const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.title = 'この写真を外す';
      x.addEventListener('click', e => { e.stopPropagation(); photos = photos.filter(q => q !== p); W.pages.forEach(pg => pg.slots.forEach(s => { if(s.id === p.id) s.id = 0; })); undo = []; commit(); refresh(); });
      b.append(im, x);
      // クリックでは入れない（選んでいる枠が次々に上書きされるので）。入れるのは、ドラッグか、空の枠を押して選ぶ
      b.addEventListener('click', e => { if(!justCarried && !e.target.closest('button')) say('写真は、枠へドラッグして入れます。空の枠は、押すと選べます。'); });
      b.addEventListener('pointerdown', e => { if(e.target.closest('button')) return; lift(e, (ev, touch) => carry({ img: p.thumb, touch, dim: b, find: (x, y) => slotAt(x, y), drop: t => { use(t.pi); sel = t.i; put(t.i, p.id); } }, ev)); });
      b.addEventListener('keydown', e => { if(e.key === 'Enter' && e.target === b && !(slotOf(sel) && photo(slotOf(sel).id))) put(sel, p.id); });
      box.append(b);
    });
    // どの枠にも入れていない写真を、まとめて外すボタン（「追加」の横）
    const spare = photos.filter(p => !used.has(p.id)).length;
    $('clgDropUnused').hidden = !spare; $('clgDropUnused').title = `どの枠にも入れていない写真 ${spare}枚を、この欄からまとめて外します`;
  }
  function dropUnused(){
    const used = usedIds(), spare = photos.filter(p => !used.has(p.id)); if(!spare.length) return;
    if(!window.confirm(`どの枠にも入れていない写真 ${spare.length}枚を、左の欄から削除します。元の写真ファイルは消えません。削除しますか？`)) return;
    photos = photos.filter(p => used.has(p.id)); undo = []; commit(); refresh(); say(`${spare.length}枚を削除しました。`);
  }
  function put(i, id){
    if(i < 0){ i = S.slots.findIndex(s => !photo(s.id)); if(i < 0){ say('入れ替える枠を、先に選んでください。'); return; } }
    const sl = slotOf(i); if(!sl) return;
    const group = picked(), many = group.length > 1 && group.includes(i);
    (many ? group : [i]).forEach(k => Object.assign(slotOf(k), { id, zoom: 1, px: 0, py: 0 }));
    commit(); refresh();
  }
  // 空の枠を押したとき：左の欄の写真か、パソコンから選ぶ
  let pickAt = -1;
  function pickFor(i){
    if(!photos.length){ pickAt = i; $('clgFile').click(); return; }
    pickAt = i; const used = usedIds(), box = $('clgChooseList'); box.textContent = '';
    photos.forEach(p => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'clgchoice' + (used.has(p.id) ? ' used' : ''); b.title = p.name;
      const im = document.createElement('img'); im.src = p.thumb; im.alt = p.name; b.append(im);
      b.addEventListener('click', () => { $('clgChooseModal').hidden = true; pickAt = -1; put(i, p.id); });
      box.append(b);
    });
    $('clgChooseModal').hidden = false; (box.querySelector('.clgchoice:not(.used)') || box.firstElementChild).focus();
  }
  // 枠を空に戻す。写真は左の欄に残る
  function unput(){
    const list = pickedPhotos(); if(!list.length) return;
    list.forEach(sl => Object.assign(sl, { id: 0, zoom: 1, px: 0, py: 0 })); commit(); refresh();
  }
  const press = (box, v) => box.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v) ? 'true' : 'false'));
  function controls(){
    const info = !!TPL[S.tpl].info; $('clgTpl').value = info ? 'exif' : S.tpl; $('clgInfoRow').hidden = !info; if(info) $('clgInfo').value = S.tpl; $('clgFmt').value = W.fmt;
    ['t', 'r', 'b', 'l'].forEach(k => { $('clgM' + k).value = S.m[k]; });
    $('clgMall').value = S.m.t; $('clgLink').checked = S.link; $('clgMone').hidden = !S.link; $('clgMfour').hidden = S.link;
    $('clgGx').value = S.gx; $('clgGy').value = S.gy; $('clgRad').value = S.radius;
    press($('clgSw'), S.color); $('clgPick').value = S.color; $('clgHex').value = S.color;
    const sl = slotOf(sel), has = !!(sl && photo(sl.id));
    const chosen = pickedPhotos(), n = picked().length;
    $('clgSel').hidden = !chosen.length; if(chosen.length){ const f0 = has ? sl : chosen[0]; $('clgZoom').value = f0.zoom; $('clgFit').checked = chosen.every(c => c.fit); $('clgFit').indeterminate = !$('clgFit').checked && chosen.some(c => c.fit); }
    $('clgReset').disabled = !picked().some(k => { const s = slotOf(k); return s && (s.dx || s.dy || s.px || s.py || s.zoom !== 1); });
    [['clgTxDate', 'date'], ['clgTxCam', 'cam']].forEach(([id, key]) => { $(id).setAttribute('aria-pressed', chosen.length && chosen.every(c => c[key]) ? 'true' : 'false'); });
    $('clgSelLab').textContent = n > 1 ? `選んだ${chosen.length}枚の写真の拡大` : '選んだ写真の拡大';
    $('clgPickAll').hidden = !!TPL[S.tpl].span || S.slots.length < 2;
    $('clgPickAll').textContent = n === S.slots.length && n > 1 ? '選択を1つに戻す' : 'すべての枠を選ぶ';
    // 右の欄の比率と向き。撮影情報の型だけ「写真の形」も選べる
    { const f = famOf(W.ratio), isInfo = !!TPL[S.tpl].info, follow = isInfo && W.follow, list = $('clgRatioSel');
      const has0 = list.options.length && list.options[0].value === 'photo';
      if(isInfo && !has0) list.add(new Option('写真の形', 'photo'), 0); else if(!isInfo && has0) list.remove(0);
      list.value = follow ? 'photo' : f[0];
      press($('clgDirSel'), follow || !f[2] ? '' : (f[2].h === W.ratio ? 'h' : 'v')); $('clgDirSel').querySelectorAll('button').forEach(b => { b.disabled = follow || !f[2]; }); }
    // 重なり順：枠が2つ以上あって、動かして重ねられる型のとき
    const T = TPL[S.tpl], order = zOrder(S, S.slots.length), at = order.indexOf(sel);
    $('clgOrder').hidden = !!T.span || !!T.info || S.slots.length < 2 || at < 0 || picked().length >= S.slots.length;
    $('clgOrderBtns').querySelectorAll('button').forEach(b => { const on = new Set(picked()), top = b.dataset.v === 'front' || b.dataset.v === 'up'; b.disabled = (top ? order.slice(-on.size) : order.slice(0, on.size)).every(k => on.has(k)); });
    $('clgUndo').disabled = !undo.length;
    textControls();
  }
  // 写真の中の色を、余白の色の候補にする
  function photoColors(){
    const box = $('clgFrom'); box.textContent = '';
    const seen = [];
    S.slots.forEach(s => { const p = photo(s.id); if(p) p.colors.forEach(c => { if(seen.length < 8 && !seen.includes(c)) seen.push(c); }); });
    seen.forEach(c => box.append(swatch(c, '写真の色 ' + c)));
    $('clgFromRow').hidden = !seen.length;
  }
  function swatch(c, name){
    const b = document.createElement('button'); b.type = 'button'; b.className = 'clgsw'; b.dataset.v = c; b.title = name; b.setAttribute('aria-label', name); b.style.background = c;
    b.addEventListener('click', () => { S.color = c; commit(); controls(); draw(); });
    return b;
  }
  function refresh(){ tray(); photoColors(); controls(); pill(); connSync(); if(mode === 'grid'){ $('clgQ').value = W.q; gridView(); } else { strip(); draw(); } $('clgQ').value = W.q; $('clgQv').textContent = ' ' + W.q; }

  // ---------- 元に戻す ----------
  const snap = () => JSON.stringify(Object.assign({}, W, { cur: 0, title: '' }));
  function commit(){
    const now = snap();
    if(now !== last){ if(last){ undo.push(last); if(undo.length > 60) undo.shift(); } last = now; $('clgUndo').disabled = !undo.length; }
    keepSoon();
  }
  function back1(){
    const s = undo.pop(); if(!s) return;
    const cur = W.cur, title = W.title; W = JSON.parse(s); W.title = title; last = s;
    W.pages.forEach(p => p.slots.forEach(q => { if(q.id && !photo(q.id)) q.id = 0; }));
    use(cur); sel = Math.max(0, sel); refresh(); keepSoon();
  }

  // ---------- 写真を読み込む ----------
  const isImg = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|gif)$/i.test(f.name);
  function shrink(src, w, h, max){
    const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c;
  }
  function colorsOf(c){
    const t = shrink(c, c.width, c.height, 24), d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data;
    const bins = new Map();
    for(let i = 0; i < d.length; i += 4){ const k = (d[i] >> 6) + ',' + (d[i+1] >> 6) + ',' + (d[i+2] >> 6); const b = bins.get(k) || [0, 0, 0, 0]; b[0] += d[i]; b[1] += d[i+1]; b[2] += d[i+2]; b[3]++; bins.set(k, b); }
    return [...bins.values()].sort((a, b) => b[3] - a[3]).slice(0, 3).map(b => '#' + [0, 1, 2].map(j => Math.round(b[j] / b[3]).toString(16).padStart(2, '0')).join(''));
  }
  async function exif(file){
    const out = { date: '', camera: '', maker: '', lens: '', f: '', shutter: '', iso: '', time: '', focal: '' };
    try{
      const v = new DataView(await file.slice(0, 262144).arrayBuffer());
      if(v.getUint16(0) !== 0xFFD8) return out;
      let o = 2;
      while(o + 4 < v.byteLength && !(v.getUint16(o) === 0xFFE1 && v.getUint32(o + 4) === 0x45786966)){ if((v.getUint16(o) & 0xFF00) !== 0xFF00) return out; o += 2 + v.getUint16(o + 2); }
      const t = o + 10, le = v.getUint16(t) === 0x4949, u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
      const ifd = at => { const m = new Map(); const n = u16(t + at); for(let i = 0; i < n; i++){ const e = t + at + 2 + i * 12; m.set(u16(e), e); } return m; };
      const str = e => { if(!e) return ''; const n = u32(e + 4), p = n > 4 ? t + u32(e + 8) : e + 8; return new TextDecoder().decode(new Uint8Array(v.buffer, p, n)).replace(/\0[\s\S]*$/, '').trim(); };
      const a = ifd(u32(t + 4)), b = a.get(0x8769) ? ifd(u32(a.get(0x8769) + 8)) : new Map();
      const d = str(b.get(0x9003)) || str(a.get(0x0132)), m = d.match(/^(\d{4}):(\d\d):(\d\d)/);
      if(m && m[1] !== '0000'){ out.date = `${m[1]}.${m[2]}.${m[3]}`; out.time = (d.match(/ (\d\d:\d\d:\d\d)/) || [])[1] || ''; }
      const rat = e => { if(!e) return 0; const p = u32(e + 8), den = u32(t + p + 4); return den ? u32(t + p) / den : 0; };
      const fn = rat(b.get(0x829D)), ex = rat(b.get(0x829A)), iso = b.get(0x8827) ? u16(b.get(0x8827) + 8) : 0;
      if(fn) out.f = 'f/' + fn.toFixed(1);
      if(ex) out.shutter = ex < .4 ? `1/${Math.round(1 / ex)}s` : `${+ex.toFixed(1)}s`;
      if(iso) out.iso = 'ISO' + iso;
      out.lens = str(b.get(0xA434));
      const fl = rat(b.get(0x920A)); if(fl) out.focal = Math.round(fl) + 'mm';
      const mk = str(a.get(0x010F)).split(/[ ,]/)[0];
      out.maker = /^nikon$/i.test(mk) ? 'Nikon' : /^leica$/i.test(mk) ? 'Leica' : mk;
      const make = str(a.get(0x010F)), model = str(a.get(0x0110));
      out.camera = model && make && !model.toLowerCase().startsWith(make.split(' ')[0].toLowerCase()) ? make.split(' ')[0] + ' ' + model : model;
    }catch(e){}
    return out;
  }
  async function loadPhoto(file, name, id){
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const prev = shrink(bmp, bmp.width, bmp.height, 1600);
    const p = { id, file, name, w: bmp.width, h: bmp.height, prev, thumb: shrink(prev, prev.width, prev.height, 160).toDataURL('image/jpeg', .8), colors: colorsOf(prev), info: await exif(file) };
    bmp.close(); return p;
  }
  async function addFiles(list, at){
    const files = [...list].filter(isImg).sort((a, b) => a.name.localeCompare(b.name, 'ja', { numeric: true }));
    if(!files.length) return;
    let bad = 0, first = null;
    for(const [n, f] of files.entries()){
      say(`写真を読み込んでいます ${n + 1} / ${files.length}`);
      try{ const p = await loadPhoto(f, f.name, ++seq); photos.push(p); first = first || p; }catch(e){ bad++; }
    }
    if(at != null && first){ const sl = slotOf(at); if(sl) Object.assign(sl, { id: first.id, zoom: 1, px: 0, py: 0 }); }
    fillEmpty();
    say(bad ? `${bad}枚は、このブラウザでは読み込めない形式でした。` : '');
    commit(); refresh();
  }

  // ---------- 作品をまとめる・開く（.pbmc：中身は、設定と元の写真を入れた ZIP） ----------
  const meta = () => ({ app: 'pbm-collage', version: 1, id: workId, title: W.title, ratio: W.ratio, follow: W.follow, fmt: W.fmt, outH: W.outH, q: W.q, cur: W.cur, pages: W.pages,
    photos: photos.map(p => ({ id: p.id, name: p.name, type: p.file.type || '' })) });
  const clamp = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
  // 読み込んだ中身は、知っている形だけを受け付ける
  function cleanWork(D){
    if(!D || D.app !== 'pbm-collage' || !Array.isArray(D.pages) || !D.pages.length) throw new Error('format');
    const w = freshWork();
    w.title = String(D.title || '').slice(0, 80); w.ratio = RATIO[D.ratio] ? D.ratio : '4:5'; w.follow = D.follow !== false; w.fmt = D.fmt === 'pdf' ? 'pdf' : 'jpg'; w.outH = OUTS.includes(D.outH) ? D.outH : 'std'; w.q = clamp(D.q, 60, 100, 93);
    w.pages = D.pages.slice(0, MAX_PAGES).map(q => {
      const p = newPage(TPL[q && q.tpl] ? q.tpl : 'v3'), m = (q && q.m) || {};
      p.m = { t: clamp(m.t, 0, 30, 5), r: clamp(m.r, 0, 30, 5), b: clamp(m.b, 0, 30, 5), l: clamp(m.l, 0, 30, 5) };
      p.link = !!q.link; p.lockGap = !!q.lockGap; p.gx = clamp(q.gx, 0, 8, 2); p.gy = clamp(q.gy, 0, 8, 2); p.radius = clamp(q.radius, 0, 6, 0);
      p.color = /^#[0-9a-f]{6}$/i.test(q.color) ? q.color : '#ffffff';
      p.slots = (Array.isArray(q.slots) ? q.slots : []).slice(0, 12).map(s => ({ id: Number(s && s.id) || 0, zoom: clamp(s && s.zoom, 1, 3, 1), px: clamp(s && s.px, -1, 1, 0), py: clamp(s && s.py, -1, 1, 0), fit: !!(s && s.fit), date: !!(s && s.date), cam: !!(s && s.cam), dx: clamp(s && s.dx, -1, 1, 0), dy: clamp(s && s.dy, -1, 1, 0), z: clamp(s && s.z, 0, 1e6, 0) }));
      const fonts = new Set(window.PBMHost.text.groups.flatMap(x => x[2])), hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
      p.texts = (Array.isArray(q.texts) ? q.texts : []).slice(0, 30).map(t => textItem(String((t && t.text) || '').slice(0, 500), Object.assign({
        font: fonts.has(t && t.font) ? t.font : 'Zen Kaku Gothic New', size: clamp(t && t.size, .5, 40, 4), x: clamp(t && t.x, 0, 1, .5), y: clamp(t && t.y, 0, 1, .5),
        color: hex(t && t.color, '#111214'), sc: hex(t && t.sc, '#000000'), ls: clamp(t && t.ls, -20, 200, 0), lh: clamp(t && t.lh, .8, 3, 1.25), rot: clamp(t && t.rot, -180, 180, 0),
        align: ['left', 'center', 'right'].includes(t && t.align) ? t.align : 'center', valign: ['top', 'center', 'bottom'].includes(t && t.valign) ? t.valign : 'center',
        vert: !!(t && t.vert), bold: !!(t && t.bold), shadow: !!(t && t.shadow), strokeOn: !!(t && t.strokeOn) }, t && t.preset ? { preset: true } : {})));
      return p;
    });
    w.cur = clamp(D.cur, 0, w.pages.length - 1, 0) | 0;
    return w;
  }
  async function packFile(){
    const host = window.PBMHost, list = [{ name: 'collage.json', blob: new Blob([JSON.stringify(meta())]) }];
    photos.forEach(p => list.push({ name: 'photos/' + p.id, blob: p.file }));
    return new Blob([await host.makeZip(list)], { type: 'application/x-pbm-collage' });
  }
  // 圧縮していない ZIP を読む
  async function readZip(blob){
    const tail = new DataView(await blob.slice(Math.max(0, blob.size - 65557)).arrayBuffer());
    let e = tail.byteLength - 22; while(e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
    if(e < 0) throw new Error('zip');
    const n = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), off = tail.getUint32(e + 16, true);
    const cd = new DataView(await blob.slice(off, off + size).arrayBuffer()), out = new Map();
    let q = 0;
    for(let i = 0; i < n; i++){
      if(cd.getUint32(q, true) !== 0x02014b50 || cd.getUint16(q + 10, true) !== 0) throw new Error('zip');
      const len = cd.getUint32(q + 24, true), nl = cd.getUint16(q + 28, true), xl = cd.getUint16(q + 30, true), cl = cd.getUint16(q + 32, true), at = cd.getUint32(q + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(cd.buffer, q + 46, nl));
      const lh = new DataView(await blob.slice(at, at + 30).arrayBuffer()), start = at + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
      out.set(name, blob.slice(start, start + len));
      q += 46 + nl + xl + cl;
    }
    return out;
  }
  // 設定と写真から、編集画面を開く
  async function load(D, getBlob){
    const w = cleanWork(D), got = [];
    const list = (Array.isArray(D.photos) ? D.photos : []).slice(0, 300);
    // 1枚ずつ順番に待つと遅いので、受け取りは6枚まで同時に。画像を開くのはメモリを使うので、パソコンは4枚・スマホは2枚まで
    let next = 0, ready = 0, stop = false, opening = 0; const waiting = [];
    const most = matchMedia('(pointer: coarse)').matches ? 2 : Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) >> 1));
    // 読み込めた写真から、左の欄に並べていく（終わるまでは見るだけ。最後の refresh で作り直す）
    const cells = list.map(() => { const c = document.createElement('span'); c.className = 'clgwait'; return c; });
    $('clgTray').replaceChildren(...cells);
    const showCell = k => { const img = document.createElement('img'); img.src = got[k].thumb; img.alt = ''; cells[k].append(img); };
    const openPhoto = async fn => {
      while(opening >= most) await new Promise(r => waiting.push(r));
      opening++;
      try{ return await fn(); }finally{ opening--; const r = waiting.shift(); if(r) r(); }
    };
    const count1 = () => say(`写真を読み込んでいます ${ready} / ${list.length}`);
    const worker = async () => {
      while(!stop && next < list.length){
        const k = next++, q = list[k];
        let b; try{ b = await getBlob(q.id); }catch(e){ stop = true; throw e; }   // 受け取れない写真があれば、開くのをやめる
        if(b) try{ got[k] = await openPhoto(() => loadPhoto(new Blob([b], { type: String(q.type || '') }), String(q.name || 'photo'), Number(q.id))); showCell(k); }catch(e){}
        ready++; if(!stop) count1();
      }
    };
    if(list.length) count1();
    await Promise.all(Array.from({ length: Math.min(6, list.length) }, worker));
    W = w; photos = got.filter(Boolean); seq = photos.reduce((a, p) => Math.max(a, p.id), 0);
    W.pages.forEach(p => { p.slots.forEach(s => { if(s.id && !photo(s.id)) s.id = 0; }); const n = TPL[p.tpl].span ? 1 : fracs(p.tpl, tallNow()).length; while(p.slots.length < n) p.slots.push(newSlot(p.tpl)); p.slots.length = n; });
    sel = 0; use(0); undo = []; last = snap();   // 開くときは、いつも1枚目から
    showEdit(); say('');
  }
  async function openFile(file, handle){
    say2('開いています…'); saved = null;
    try{
      const z = await readZip(file), D = JSON.parse(await z.get('collage.json').text());
      workId = String(D.id || '') || newId(); driveId = '';
      $('clgSetup').hidden = true; $('clgEdit').hidden = false;
      await load(D, id => z.get('photos/' + id)); say2('');
      if(file.name) saved = savedAs('pc', file.name, file.lastModified, handle);
      barSync(); keepSoon();
    }catch(e){ open(); say2('開けませんでした。PHOTO BOOK MAKER で保存したコラージュ（.pbmc）を選んでください。'); }
  }

  // ---------- このブラウザへの自動保存（続きから作る） ----------
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('pbm-collage', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('works', { keyPath: 'id' }); r.result.createObjectStore('photos'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const done = t => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = t.onabort = () => rej(t.error); });
  let keepT = 0, keeping = Promise.resolve(), keepFailed = false;
  // 保存先（本と同じで、上のバーに名前と日時を出し、「上書き」「別名」を使う）。sig は、保存した中身の目印（見ている枚は含めない）
  let saved = null;   // { kind: 'drive' | 'pc', name, at, handle, sig }
  const sigNow = () => JSON.stringify({ ...meta(), cur: 0 });
  const bare = n => String(n || '').replace(/\.pbmc$/i, '');
  const savedAs = (kind, name, at, handle) => ({ kind, name: bare(name), at: +new Date(at), handle, sig: sigNow() });
  const ICON_SAVE = '<path d="M8 2v8m-3.2-3.2L8 10l3.2-3.2M3 12.5h10"/>';
  const ICON_AS = '<path d="M3 2.5h7l2 2v4"/><path d="M3 2.5v11h5.5"/><path d="M5.5 2.5v3h4v-3"/><path d="M12.2 10v5M9.7 12.5h5"/>';
  function barSync(){
    const chip = $('clgFileName'), over = $('clgOver'), as = $('clgKeep'), g = drive();
    chip.hidden = !saved;
    if(saved){
      chip.innerHTML = saved.kind === 'drive' ? '<img class="glogo" src="https://www.gstatic.com/images/branding/productlogos/drive_2026/v2/web-64dp/logo_drive_2026_color_2x_web_64dp.png" alt="" width="16" height="16">' : '<svg class="wpcico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 3.8h9.6v6.9H3.2z"/><path d="M1.5 12.6h13"/></svg>';
      const n = document.createElement('span'), b = document.createElement('b'), t = document.createElement('small'); n.className = 'wfn';
      b.textContent = saved.name; t.textContent = `${when(saved.at)}に保存`; n.append(b, t); chip.append(n); chip.title = saved.name;
    }
    const link = !!(saved && saved.kind === 'drive' && g && g.on);
    chip.classList.toggle('wclick', link); chip.classList.toggle('woff', link && !g.valid());
    if(link){
      chip.setAttribute('role', 'button'); chip.tabIndex = 0;
      chip.title = g.valid() ? `ドライブのフォルダを開く\n（${g.email()}）` : 'Google ドライブとのつながりが切れています。押すとつなぎ直します';
      if(!g.valid()){ const e = document.createElement('em'); e.className = 'wre'; e.textContent = '・つなぎ直す'; chip.querySelector('small').append(e); }
    } else { chip.removeAttribute('role'); chip.removeAttribute('tabindex'); }
    over.hidden = !(saved && (saved.kind === 'drive' ? g && g.on : saved.handle));
    const chg = !over.hidden && saved.sig !== sigNow(); over.classList.toggle('chg', chg); over.title = chg ? '保存したあとの変更があります' : '';
    const label = saved ? '別名' : 'コラージュを保存';
    if(as.textContent !== label){ as.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${saved ? ICON_AS : ICON_SAVE}</svg>${label}`; as.title = saved ? '別名で保存' : ''; }
  }
  async function openFolder(){
    if(!$('clgFileName').classList.contains('wclick')) return;
    await drive().folder(saved.name, saved.old ? '' : driveId); barSync(); connSync();
  }
  function overwrite(){ if(busy || !saved) return; if(saved.kind === 'drive') saveWork('drive'); else saveWork('pc', saved.handle); }
  function keepSoon(){ clearTimeout(keepT); keepT = setTimeout(keepNow, 700); }
  function keepNow(){
    clearTimeout(keepT); keepT = 0; barSync();
    if(!workId || !photos.length) return keeping;
    const same = !!saved && saved.sig === sigNow();
    const rec = { id: workId, driveId, savedAt: Date.now(), data: meta(), synced: !!driveId && same && saved.kind === 'drive', file: saved && { kind: saved.kind, name: saved.name, at: saved.at, handle: saved.handle, old: saved.old, same } };
    const c = document.createElement('canvas'), [RW, RH] = sizeOf(W.pages[0]);
    paint(c, W.pages[0], Math.round(160 * RW / RH), 160, p => p.prev, true); rec.thumb = c.toDataURL('image/jpeg', .8);
    const list = photos.slice(), id = workId;
    keeping = keeping.then(async () => {
      const d = await db();
      const have = new Set(await req(d.transaction('photos').objectStore('photos').getAllKeys()));
      const t = d.transaction(['works', 'photos'], 'readwrite'), ps = t.objectStore('photos');
      list.forEach(p => { if(!have.has(id + ':' + p.id)) ps.put(p.file, id + ':' + p.id); });
      const ids = new Set(list.map(p => id + ':' + p.id)); have.forEach(k => { if(String(k).startsWith(id + ':') && !ids.has(k)) ps.delete(k); });
      t.objectStore('works').put(rec);
      await done(t);
      const all = (await req(d.transaction('works').objectStore('works').getAll())).sort((a, b) => b.savedAt - a.savedAt);
      for(const old of all.slice(KEEP)) await forget(old.id);
      keepFailed = false;
    }).catch(() => { keepFailed = true; say('このブラウザに一時保存できませんでした。「保存」でファイルにしておいてください。'); });
    return keeping;
  }
  async function forget(id){
    const d = await db(), keys = await req(d.transaction('photos').objectStore('photos').getAllKeys());
    const t = d.transaction(['works', 'photos'], 'readwrite');
    keys.forEach(k => { if(String(k).startsWith(id + ':')) t.objectStore('photos').delete(k); });
    t.objectStore('works').delete(id); await done(t);
  }
  // 本づくりの「続きから作る」と同じカード
  function card(img, name, sub, onOpen, onRemove){
    const c = document.createElement('div'); c.className = 'strcard c1';
    c.innerHTML = '<div class="strkind"><i class="strdot"></i>コラージュ</div><button type="button" class="strthumb" aria-label="続きから編集する"></button><div class="strmeta"><small class="strfname"></small><small></small></div><button type="button" class="stredit">✎ 続きから編集</button>';
    const th = c.querySelector('.strthumb'), [n, t] = c.querySelectorAll('.strmeta small');
    const i = document.createElement(img ? 'img' : 'span'); if(img){ i.src = img; i.alt = ''; } else { i.className = 'strnoimg'; i.textContent = 'コラージュ'; } th.append(i);
    n.textContent = name; t.textContent = sub; c.title = name;
    th.addEventListener('click', onOpen); c.querySelector('.stredit').addEventListener('click', onOpen);
    if(onRemove){ const x = document.createElement('button'); x.type = 'button'; x.className = 'strdel'; x.textContent = '×'; x.title = 'このコラージュを削除'; x.setAttribute('aria-label', x.title); x.addEventListener('click', onRemove); c.append(x); }
    return c;
  }
  const when = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}`; };
  const topSync = () => { if(window.PBMHost) window.PBMHost.refresh(); };
  // 最初の画面に並べるカード（このブラウザに一時保存した分）
  async function recentCards(){
    let all = [];
    try{ await keeping; all = (await req((await db()).transaction('works').objectStore('works').getAll())).sort((a, b) => b.savedAt - a.savedAt); }catch(e){}
    return all.map(r => {
      const c = card(r.thumb, r.data.title || '名前なし', `${when(r.savedAt)}・${r.data.pages.length}枚・${ratioText(r.data.ratio)}`, () => openRecent(r), () => {
        window.PBMHost.ui.local(r.data.title || '名前なし', when(r.savedAt), r.driveId, async () => { await forget(r.id); topSync(); });
      });
      c.dataset.aid = 'c:' + r.id; c.dataset.t = r.savedAt;
      if(r.driveId){ c.dataset.cfid = r.driveId; c.dataset.synced = r.synced ? '1' : ''; c._open = () => openRecent(r); }
      return c;
    });
  }
  async function openRecent(r){
    say2('開いています…');
    try{
      workId = r.id; driveId = r.driveId || '';
      const d = await db();
      enter();
      await load(r.data, id => req(d.transaction('photos').objectStore('photos').get(r.id + ':' + id))); say2('');
      saved = r.file ? { ...r.file, sig: r.file.same ? sigNow() : '' } : null; barSync();
    }catch(e){ workId = ''; open(); say2('開けませんでした。'); }
  }

  // ---------- Google ドライブ ----------
  const drive = () => window.PBMHost && window.PBMHost.drive;
  async function driveList(){
    const g = drive();
    if(!g || !g.on || !g.valid()) return [];
    try{
      return (await g.list()).map(f => {
        const title = f.name.replace(/\.pbmc$/i, ''), a = f.appProperties || {}, c = card('', title, when(f.modifiedTime) + ' 保存' + (a.pages ? `・${a.pages}枚・${ratioText(a.ratio)}` : ''), () => openDrive(f), () => {
          window.PBMHost.ui.drive({ ...f, name: title }, () => { topSync(); if(a.hidden === '1') window.PBMHost.closeLists(); });
        });
        c._f = f; c.dataset.aid = 'd:' + f.id; c.dataset.clg = '1';
        if(a.thumb) g.get(a.thumb).then(b => { const i = document.createElement('img'); i.alt = ''; i.src = URL.createObjectURL(b); i.onload = () => URL.revokeObjectURL(i.src); c.querySelector('.strthumb').replaceChildren(i); }).catch(() => {});
        return c;
      });
    }catch(e){ return []; }
  }
  async function openDrive(f){
    say2('ドライブから開いています…'); window.PBMHost.closeLists();
    try{
      enter();
      if((f.appProperties || {}).pbm !== 'cbook'){   // 前の形（.pbmc の1ファイル）
        const blob = await drive().get(f.id);
        await openFile(blob); driveId = f.id; saved = { ...savedAs('drive', f.name, f.modifiedTime), old: true }; barSync(); keepSoon(); return;
      }
      const D = await drive().open(f.id), at = new Map((D.photos || []).map(q => [q.id, q.gid]));
      workId = String(D.id || '') || newId(); driveId = f.id;
      $('clgSetup').hidden = true; $('clgEdit').hidden = false;
      // この端末に同じ写真の控えがあれば、ドライブから受け取り直さない（大きさが同じものだけ）
      const bytes = new Map((D.photos || []).map(q => [q.id, q.size])), mine = workId, local = await db().catch(() => null);
      await load(D, async id => {
        if(local && bytes.get(id)){
          const b = await req(local.transaction('photos').objectStore('photos').get(mine + ':' + id)).catch(() => null);
          if(b && b.size === bytes.get(id)) return b;
        }
        return at.get(id) ? drive().get(at.get(id)) : null;
      }); say2(''); saved = savedAs('drive', f.name, f.modifiedTime); barSync(); keepSoon();
    }catch(e){ workId = ''; driveId = ''; open(); say2('ドライブから開けませんでした。もう一度お試しください。'); }
  }
  const safeName = t => String(t || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 80);
  const workName = () => safeName(W.title) || `collage_${stamp()}`;
  // ---------- 保存と書き出しの窓 ----------
  const dialogOpen = () => !$('clgSaveModal').hidden || !$('clgOutModal').hidden || !$('clgSetModal').hidden || !$('clgChooseModal').hidden;
  const closeDialogs = () => { $('clgSaveModal').hidden = $('clgOutModal').hidden = $('clgSetModal').hidden = $('clgChooseModal').hidden = true; };
  function askSave(){
    if(busy) return;
    if(!photos.length){ say('先に写真を入れてください。'); return; }
    const g = drive(); $('clgSaveDrive').hidden = !(g && g.on);
    $('clgSaveName').value = W.title || workName(); $('clgSaveTitle').textContent = saved ? '別名で保存' : 'コラージュを保存'; $('clgSaveModal').hidden = false; $('clgSaveName').select();
  }
  let undoRename = null;
  function saveFrom(dest){
    const before = { id: driveId, title: W.title };
    W.title = safeName($('clgSaveName').value);
    if(dest === 'drive') undoRename = before;
    if(dest === 'drive' && saved && saved.kind === 'drive' && workName() !== saved.name) driveId = '';   // 別名：元の作品は残して、新しく作る
    saveWork(dest);
  }
  function outNote(){
    // 決まった大きさで書き出すと、引き伸ばすことになる写真があるときは知らせる
    const pages = W.pages.length > 1 && $('clgRange').value === 'one' ? [W.pages[W.cur]] : W.pages;
    const soft = W.outH !== '0' && pages.some(p => { const [Wd, H] = sizeOf(p); return stretchOf(p, Wd, H) * (W.outH === 'std' ? 1 : +W.outH / H) > 1.2; });
    $('clgOutSoft').textContent = soft ? '画素が足りず、引き伸ばして書き出す写真があります（少しぼやけて見えることがあります）。引き伸ばしたくないときは「元の解像度」を選んでください。' : '';
    if(W.pages.length > 1 && $('clgRange').value === 'each'){ $('clgOutNote').textContent = '1枚につき1つのファイルで書き出します。ブラウザに「複数のダウンロード」を聞かれたら、許可してください。'; return; }
    const many = W.pages.length > 1 && $('clgRange').value === 'all';
    $('clgOutNote').textContent = many ? (W.fmt === 'pdf' ? '全部の枚数を、1つの PDF にまとめます。' : window.PBMHost.canPickDir ? '全部の枚数を、番号を付けて書き出します。' : '全部の枚数を、1つの ZIP にまとめます。') : '';
  }
  function askOut(range){
    menu(false); if(busy) return;
    if(!photos.length){ say('先に写真を入れてください。'); return; }
    $('clgRangeRow').hidden = W.pages.length < 2; $('clgRange').value = typeof range === 'string' ? range : 'all'; $('clgRange').options[0].textContent = `全部（${W.pages.length}枚をまとめる）`;
    $('clgOutName').value = workName(); $('clgFmt').value = W.fmt;
    $('clgOutWhere').textContent = window.PBMHost.canPickDir ? '保存先：「書き出す」を押すと、フォルダを選ぶ窓が出ます。' : '保存先：このブラウザの「ダウンロード」の場所に保存します。';
    $('clgOut').textContent = ''; OUTS.forEach(v => $('clgOut').add(new Option(outLabel(v, W.ratio), v))); $('clgOut').value = W.outH; $('clgOut').options[0].textContent = `標準（${sizeOf(W.pages[0]).join('×')}px）`; outNote(); $('clgOutModal').hidden = false; $('clgOutName').select();
  }
  function connSync(){ const g = drive(); $('clgConn').hidden = !(g && g.on && !g.valid()); }
  function pill(){ $('clgPillText').textContent = `コラージュ・${TPL[S.tpl].info && W.follow ? '写真の形' : ratioText(W.ratio)}・${W.pages.length}枚・${W.fmt.toUpperCase()}`; }
  const stamp = () => { const t = new Date(), z = n => String(n).padStart(2, '0'); return `${t.getFullYear()}${z(t.getMonth() + 1)}${z(t.getDate())}_${z(t.getHours())}${z(t.getMinutes())}${z(t.getSeconds())}`; };
  async function saveWork(dest, handle){
    const host = window.PBMHost; if(busy || !host) return;
    closeDialogs();
    if(!photos.length){ say('先に写真を入れてください。'); return; }
    let auth = null, picked = null;
    if(handle){
      let ok = false; try{ ok = await handle.requestPermission({ mode: 'readwrite' }) === 'granted'; }catch(e){}
      if(!ok){ say('保存をやめました。'); return; }
      picked = handle;
    } else if(dest === 'pc' && window.showSaveFilePicker){
      try{ picked = await window.showSaveFilePicker({ id: 'pbm-collage', suggestedName: workName() + '.pbmc', types: [{ description: 'PHOTO BOOK MAKER コラージュ', accept: { 'application/x-pbm-collage': ['.pbmc'] } }] }); }
      catch(e){ if(e && e.name === 'AbortError'){ say('保存をやめました。'); return; } }
    }
    if(dest === 'drive') auth = drive().ensure();   // Google の小さな窓は、押した直後でないと開けない
    busy = true; say('保存しています…');
    const where2 = dest === 'drive' ? 'Google ドライブに保存しています' : 'パソコンに保存しています';
    busyShow(where2, '準備しています…');
    let was = null;
    try{
      if(dest === 'drive' && !(await auth)){ say('Google ドライブにつながりませんでした。'); return; }
      const blob = dest === 'drive' ? null : await packFile(), name = workName() + '.pbmc';
      if(dest === 'drive'){
        const tc = document.createElement('canvas'), [TW, TH] = sizeOf(W.pages[0]);
        paint(tc, W.pages[0], Math.round(320 * TW / TH), 320, p => p.prev, true);
        const thumb = await new Promise(r => tc.toBlob(r, 'image/jpeg', .8));
        const ac = window.AbortController ? new AbortController() : null, ctl = { stop: false, signal: ac && ac.signal, lock: () => busyCancel(null) };
        busyCancel(() => { ctl.stop = true; if(ac) ac.abort(); });
        was = driveId;
        driveId = await drive().save(workName(), meta(), photos.slice(), driveId, (n, t) => { say(`写真を保存しています ${n} / ${t}`); if(!ctl.stop) busyShow(where2, `写真を保存しています ${n} / ${t}`, n - 1, t); }, thumb, f => { driveId = f; keepSoon(); }, ctl);
        saved = savedAs('drive', workName(), Date.now());
        say('Google ドライブに保存しました。');
      }else{
        if(picked){ const w = await picked.createWritable(); await w.write(blob); await w.close(); saved = savedAs('pc', picked.name, Date.now(), picked); say(`パソコンに保存しました（${picked.name}）`); }
        else { const res = await host.saveBlob(blob, name); if(res !== 'blocked') saved = savedAs('pc', name, Date.now()); say(res === 'blocked' ? 'この画面では保存できません。' : `パソコンに保存しました（${name}）`); }
      }
      keepSoon();
      track('save_collage', { save_dest: dest === 'drive' ? 'ドライブ' : 'パソコン' });
    }catch(e){
      if(e && e.canceled){
        // 別名で保存を中止したときは、元の作品の名前とつながりに戻す
        driveId = undoRename ? undoRename.id : was; if(undoRename) W.title = undoRename.title; keepSoon(); say('保存を中止しました。');
      }else say(e && e.auth ? 'Google ドライブの接続が切れました。もう一度「保存」を押してください。' : '保存できませんでした。もう一度お試しください。');
    }
    finally{ busy = false; undoRename = null; busyHide(); }
  }

  // ---------- 書き出し ----------
  const say = t => { $('clgMsg').textContent = t; };
  const say2 = t => { $('clgSetupMsg').textContent = t; };
  let busy = false;
  // 保存中・書き出し中の表示。done / all があれば、進み具合を出す
  function busyShow(title, text, done, all){
    const bar = $('clgBusyBar'); $('clgBusyTitle').textContent = title; $('clgBusyText').textContent = text;
    bar.classList.toggle('wait', !all); bar.firstElementChild.style.width = all ? Math.round(done / all * 100) + '%' : '';
    if($('clgBusy').hidden){ $('clgBusy').hidden = false; $('clgBusy').focus(); }
  }
  // ［中止］を出す（押せる間だけ）。fn が null なら隠す
  function busyCancel(fn){ const b = $('clgBusyCancel'); b.hidden = !fn; b.disabled = false; b.onclick = fn ? () => { b.disabled = true; $('clgBusyText').textContent = '中止しています…'; fn(); } : null; }
  const busyHide = () => { busyCancel(null); $('clgBusy').hidden = true; };
  window.addEventListener('beforeunload', e => { if(busy){ e.preventDefault(); e.returnValue = ''; } });   // 途中で閉じようとしたら確認する
  // 「標準」の大きさで書き出すとき、いちばん引き伸ばされる写真の倍率
  function stretchOf(page, Wd, H){
    const G = geometry(page, Wd, H); let up = 0;
    G.rects.forEach((r, i) => { const sl = slotIn(page, i), p = sl && photo(sl.id); if(p) up = Math.max(up, place(sl, p, TPL[page.tpl].span ? G.content : r).s); });
    return up;
  }
  // 書き出す大きさ。「標準」と数字は、表示どおり。「元の解像度」は、元の写真より大きく引き伸ばさない（小さくしすぎないよう、短い辺は 1080 まで）
  function exportSize(page){
    const [Wd, H] = sizeOf(page);
    if(W.outH === 'std') return [Wd, H];
    if(W.outH !== '0') return [Math.round(+W.outH * Wd / H), +W.outH];
    const up = stretchOf(page, Wd, H), fit = up ? 1 / up : 1, most = 8000 / Math.max(Wd, H);
    const k = Math.min(most, Math.max(fit, 1080 / Math.min(Wd, H)));
    return [Math.round(Wd * k), Math.round(H * k)];
  }
  // 解像度の選び方の一覧（設定画面は押しボタン、書き出しの窓は選択欄）
  function sumUp(){
    const t = document.querySelector('#clgTpls [aria-pressed=true]');
    $('clgSum').textContent = `${t ? t.textContent : ''}・${(TPL[pick] || {}).info && pickFollow ? '写真の形に合わせて仕上げ' : `${ratioText(pickRatio)}（${USE[pickRatio]}）`}・${pickCount}枚・${outLabel(pickOut, pickRatio)}・${pickFmt.toUpperCase()}`;
  }
  function outChips(){
    const box = $('clgOuts'); box.textContent = '';
    OUTS.forEach(v => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = outLabel(v, pickRatio); b.addEventListener('click', () => { pickOut = v; press(box, v); }); box.append(b); });
    press(box, pickOut);
  }
  async function renderPage(page){
    const full = new Map();
    await fontsReady(page.texts || []);
    try{
      for(const s of page.slots){ const p = photo(s.id); if(p && !full.has(p.id)) full.set(p.id, await createImageBitmap(p.file, { imageOrientation: 'from-image' })); }
      let [Wd, H] = exportSize(page), blob = null;
      const cv = document.createElement('canvas');
      for(let n = 0; n < 3 && !blob; n++){   // 端末が大きな画像を作れないときは、少し小さくしてやり直す
        paint(cv, page, Wd, H, p => full.get(p.id), false);
        const d = cv.getContext('2d').getImageData(0, 0, 1, 1).data;
        if(d[3]) blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', W.q / 100));
        if(!blob){ Wd = Math.round(Wd * .7); H = Math.round(H * .7); }
      }
      cv.width = cv.height = 0;
      if(!blob) throw new Error('no blob');
      return { blob, w: Wd, h: H };
    } finally { full.forEach(b => b.close()); }
  }
  async function exportPages(all, typed, each){
    const host = window.PBMHost; if(busy || !host) return;
    closeDialogs();
    const pages = all ? W.pages : [S];
    if(!pages.some(pg => pg.slots.some(s => photo(s.id)))){ say('先に写真を入れてください。'); return; }
    if(pages.some(pg => pg.slots.some(s => !photo(s.id))) && !window.confirm('空いている枠があります。このまま書き出しますか？')) return;
    let dir = null;
    try{ dir = await host.pickDir(); }catch(e){ say('書き出しをやめました。'); return; }
    busy = true; $('clgSave').disabled = true;
    // 選んだフォルダに書く（同じ名前があれば、上書きせず「（2）」を付ける）。選べない端末はダウンロード
    const put1 = async (blob, file) => {
      if(!dir) return host.saveBlob(blob, file);
      const n = (await host.freeName(dir, file)).name, w = await (await dir.getFileHandle(n, { create: true })).createWritable();
      await w.write(blob); await w.close(); return 'saved';
    };
    const where = () => dir ? `「${dir.name || '選んだフォルダ'}」に` : '';
    try{
      const imgs = [];
      let stopped = false; busyCancel(() => { stopped = true; });
      for(const [i, pg] of pages.entries()){
        if(stopped) break;
        say(`書き出しています… ${i + 1} / ${pages.length}`); busyShow('書き出しています', `${i + 1} / ${pages.length}枚`, i, pages.length);
        await new Promise(r => setTimeout(r, 30));   // 窓を描いて、［中止］を押せるようにしてから重い処理へ
        if(!stopped) imgs.push(await renderPage(pg));
      }
      if(stopped){ say('書き出しを中止しました。'); return; }
      busyCancel(null);
      const name = safeName(typed) || workName(), num = i => String(i + 1).padStart(2, '0');
      let out, file;
      if(each && imgs.length > 1){   // 1枚ずつ：1枚につき1ファイル
        for(const [i, g] of imgs.entries()){
          const o = W.fmt === 'pdf' ? await host.makePdf([g]) : g.blob;
          if(await put1(o, `${name}_${num(i)}.${W.fmt}`) === 'blocked'){ say('この画面では保存できません。'); return; }
          if(!dir) await new Promise(r => setTimeout(r, 350));
        }
        say(`${imgs.length}枚を、${where()}1枚ずつ書き出しました。`); return;
      }
      if(W.fmt === 'pdf'){ out = await host.makePdf(imgs); file = name + '.pdf'; }
      else if(imgs.length === 1){ out = imgs[0].blob; file = name + (all || W.pages.length < 2 ? '' : '_' + num(W.cur)) + '.jpg'; }
      else if(dir){   // フォルダに書けるときは、ZIP にせず、そのまま並べる
        for(const [i, g] of imgs.entries()) await put1(g.blob, `${name}_${num(i)}.jpg`);
        say(`${imgs.length}枚を${where()}書き出しました。`); return;
      }
      else { out = await host.makeZip(imgs.map((g, i) => ({ name: `${name}_${num(i)}.jpg`, blob: g.blob }))); file = name + '.zip'; }
      const res = await put1(out, file);
      say(res === 'blocked' ? 'この画面では保存できません。' : imgs.length > 1 ? `${imgs.length}枚を${where()}書き出しました（${file}）` : `${where()}書き出しました（${imgs[0].w}×${imgs[0].h}）`);
      track('export_run', { export_kind: 'コラージュ', export_fmt: W.fmt.toUpperCase(), photo_bucket: photos.length <= 5 ? '1-5枚' : photos.length <= 20 ? '6-20枚' : '21枚以上' });
    }catch(e){ say('書き出せませんでした。ほかのタブを閉じて、もう一度お試しください。'); }
    finally{ busy = false; busyHide(); $('clgSave').disabled = false; }
  }

  // ---------- 型の見本 ----------
  function icon(key){
    const Wd = 40, H = 50, ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', `0 0 ${Wd} ${H}`); s.setAttribute('aria-hidden', 'true');
    const add = (x, y, w, h, cls) => { const r = document.createElementNS(ns, 'rect'); r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', Math.max(1, w)); r.setAttribute('height', Math.max(1, h)); if(cls) r.setAttribute('class', cls); s.append(r); };
    add(0, 0, Wd, H, 'bg');
    if(key === 'spread'){ add(3, 14, 16.5, 22); add(20.5, 14, 16.5, 22); return s; }
    if(key === 'exif'){ add(3, 3, 34, 33); add(6, 39.5, 14, 2.5, 'ink'); add(6, 43.5, 9, 1.5); add(24, 39.5, 10, 2.5, 'ink'); add(24, 43.5, 10, 1.5); return s; }
    if(key === 'shot'){ add(3, 3, 34, 33); add(9, 39.5, 22, 2.5, 'ink'); add(15, 43.5, 10, 1.5); return s; }
    if(key === 'center'){ add(6, 5, 28, 28); add(8, 37, 24, 3.5, 'ink'); add(5, 43, 30, 1.5); return s; }
    if(key === 'mini'){ add(3, 3, 34, 33); add(13, 39.5, 14, 2.5, 'ink'); add(10, 43.5, 20, 1.5); return s; }
    TPL[key].s(true).forEach((f, i) => { const g = key === 'over' && i === 1 ? 0 : .8; add(3 + f[0] * 34 + g, 3 + f[1] * 44 + g, f[2] * 34 - g * 2, f[3] * 44 - g * 2, key === 'over' && i === 1 ? 'top' : ''); });
    if(key === 'cover'){ add(10, 8, 20, 6, 'ink w'); add(13, 41, 14, 2, 'ink w'); }
    if(key === 'title'){ add(10, 6, 20, 5, 'ink'); }
    return s;
  }

  // ---------- 開く・閉じる ----------
  let pick = 'spread', pickRatio = '4:5', pickFmt = 'jpg', pickCount = 1, pickOut = 'std', pickFollow = true;
  // 一覧のカードから、編集画面を直接開く（最初の画面は閉じる。コラージュを閉じたら、また出す）
  function enter(){ washi(); root.hidden = false; $('clgSetup').hidden = true; $('clgEdit').hidden = false; }
  function washi(){ const bg = document.getElementById('startModal').style.backgroundImage; $('clgSetup').parentElement.style.setProperty('--washi', bg || 'none'); }
  function open(){
    root.hidden = false; $('clgSetup').hidden = false; $('clgEdit').hidden = true; say2('');
    press($('clgTpls'), pick); syncRatio(); press($('clgFmts'), pickFmt); press($('clgCounts'), pickCount); outChips(); sumUp();
    syncPick();
    washi(); $('clgGo').focus();
  }
  function close(){ root.hidden = true; topSync(); }
  function showEdit(){ barSync(); $('clgEdit').style.setProperty('--clgl', lw + 'px'); $('clgEdit').style.setProperty('--clgn', lw < 300 ? 2 : lw < 440 ? 3 : 4); closeDialogs(); menu(false); closeViewer(); $('clgSetup').hidden = true; $('clgEdit').hidden = false; setMode('one'); }   // 開くと、1枚表示
  // 選んだ型に合わせて、出す欄を切り替える
  function syncPick(){
    const spread = pick === 'spread', info = !spread && !!TPL[pick].info;
    $('clgSpread').hidden = !spread; $('clgOpts').hidden = $('clgRatioRow').hidden = $('clgDirRow').hidden = spread;
    // 撮影情報だけは「写真の形」（写真を切らない）も選べる
    const follow = info && pickFollow;
    $('clgRatioPhoto').hidden = !info;
    press($('clgRatios'), follow ? 'photo' : famOf(pickRatio)[0]);
    $('clgDirRow').classList.toggle('off', follow || pickRatio === '1:1');   // 正方形に向きはない
    $('clgDirs').querySelectorAll('button').forEach(b => { b.disabled = follow || pickRatio === '1:1'; });
    // ほかの本を選んだあとは、行が本づくりの画面に戻っているので、そのつど移し直す
    if(spread) window.PBMHost.spread.show($('clgSpread'));
  }
  function go(){
    if(pick === 'spread'){ close(); window.PBMHost.spread.start(); return; }
    W = freshWork(); W.follow = pickFollow; W.ratio = pickRatio; W.fmt = pickFmt; W.outH = pickOut; photos = []; seq = 0; workId = newId(); driveId = ''; saved = null;
    W.pages = []; for(let i = 0; i < pickCount; i++){ const p = newPage(pick); p.slots = Array.from({ length: count(pick) }, () => newSlot(pick)); W.pages.push(p); }
    sel = 0; use(0); undo = []; last = snap(); say(''); showEdit();
    track('start_work', { work_kind: 'コラージュ', work_combo: ['コラージュ', TPL[pick].n, pickRatio, pickFmt.toUpperCase()].join(' / '), work_how: 'new' });
  }
  async function leave(){
    if(busy) return;
    say('保存しています…'); await keepNow();
    if(keepFailed && !window.confirm('このブラウザに一時保存できていません。戻ると、今の内容は消えます。戻りますか？')) return;
    W = freshWork(); use(0); photos = []; undo = []; last = ''; workId = ''; driveId = ''; saved = null; say(''); menu(false); closeViewer(); closeDialogs(); close();   // 本づくりと同じで、最初の画面に戻る
  }

  // 一覧を作る
  const INFO = { exif: '左右に分ける', shot: 'Shot on ＋ レンズ名', center: '機種名を大きく', mini: 'Shot on ＋ 数値' };
  const listed = Object.entries(TPL).filter(([k]) => k === 'exif' || (!INFO[k] && k !== 'title'));   // 「大きな題名」は一覧に出さない（前に作った作品は、そのまま開ける）
  [['spread', '見開き'], ...listed.map(([k, t]) => [k, t.n])].forEach(([k, n]) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.v = k; b.className = 'clgtpl';
    const l = document.createElement('span'); l.textContent = n; b.append(icon(k), l);
    b.addEventListener('click', () => { pick = k; press($('clgTpls'), k); syncPick(); });
    $('clgTpls').append(b);
  });
  // 比率のボタン（大きさの呼び名）と、向きのボタン。下の小さい用途は、向きに合わせて変わる
  let pickDir = 'v';
  function syncRatio(){
    if(famOf(pickRatio)[2]) pickDir = famOf(pickRatio)[2].h === pickRatio ? 'h' : 'v';
    press($('clgRatios'), famOf(pickRatio)[0]); press($('clgDirs'), famOf(pickRatio)[2] ? pickDir : '');
    $('clgRatios').querySelectorAll('button').forEach(b => { if(b.dataset.v !== 'photo') b.querySelector('small').textContent = USE[ratioKey(b.dataset.v, pickDir)]; });
  }
  const chooseRatio = k => { pickRatio = k; syncRatio(); syncPick(); outChips(); };
  FAMS.forEach(([fam, note]) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.v = fam; b.className = 'clgratio';
    const t = document.createElement('b'), u = document.createElement('small'); t.textContent = note ? `${fam}　${note}` : fam; b.append(t, u);
    b.addEventListener('click', () => { if(pick !== 'spread' && TPL[pick].info) pickFollow = false; chooseRatio(ratioKey(fam, pickDir)); }); $('clgRatios').append(b);
  });
  {
    const b = document.createElement('button'); b.type = 'button'; b.id = 'clgRatioPhoto'; b.dataset.v = 'photo'; b.className = 'clgratio'; b.hidden = true;
    const t = document.createElement('b'), u = document.createElement('small'); t.textContent = '写真の形'; u.textContent = '写真を切らない'; b.append(t, u);
    b.addEventListener('click', () => { pickFollow = true; syncRatio(); syncPick(); outChips(); }); $('clgRatios').prepend(b);
  }
  $('clgDirs').addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; pickDir = b.dataset.v; chooseRatio(ratioKey(famOf(pickRatio)[0], pickDir)); });
  FAMS.forEach(([, , d]) => (d ? [d.v, d.h] : ['1:1']).forEach(k => $('clgSetRatio').add(new Option(ratioName(k), k))));
  [1, 3, 5, 10].forEach(n => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.v = n; b.textContent = n + '枚';
    b.addEventListener('click', () => { pickCount = n; press($('clgCounts'), n); }); $('clgCounts').append(b);
  });
  listed.forEach(([k, t]) => $('clgTpl').add(new Option(t.n, k)));
  Object.entries(INFO).forEach(([k, n]) => $('clgInfo').add(new Option(n, k)));
  $('clgInfo').addEventListener('change', e => pickTpl(e.target.value));
  COLORS.forEach(([c, n]) => $('clgSw').append(swatch(c, n)));
  $('clgFmts').addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; pickFmt = b.dataset.v; press($('clgFmts'), pickFmt); });
  $('clgGo').addEventListener('click', go);
  $('clgSetup').addEventListener('click', () => { if(!$('clgOpts').hidden) sumUp(); });
  $('clgClose').addEventListener('click', close);
  $('clgBack').addEventListener('click', leave);
  $('clgKeep').addEventListener('click', askSave);
  $('clgOver').addEventListener('click', overwrite);
  $('clgFileName').addEventListener('click', openFolder);
  $('clgFileName').addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openFolder(); } });
  $('clgSavePc').addEventListener('click', () => saveFrom('pc'));
  $('clgSaveDrive').addEventListener('click', () => saveFrom('drive'));
  $('clgSaveNo').addEventListener('click', closeDialogs);
  $('clgSaveName').addEventListener('keydown', e => { if(e.key === 'Enter' && !e.isComposing){ e.preventDefault(); const g = drive(); saveFrom(driveId && g && g.on ? 'drive' : 'pc'); } });
  $('clgSave').addEventListener('click', () => askOut('all'));
  $('clgSaveEach').addEventListener('click', () => askOut('each'));
  $('clgSaveOne').addEventListener('click', () => askOut('one'));
  $('clgMenuBtn').addEventListener('click', () => menu($('clgMenu').hidden));
  $('clgMenuClose').addEventListener('click', () => menu(false));
  $('clgPick2').addEventListener('click', () => { menu(false); $('clgFile').click(); });
  $('clgPreview').addEventListener('click', () => { menu(false); viewer(W.cur); });
  $('clgViews').addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; menu(false); if(b.dataset.v === 'view') viewer(W.cur); else setMode(b.dataset.v); });
  $('clgVx').addEventListener('click', closeViewer);
  $('clgVp').addEventListener('click', () => viewer(vi - 1));
  $('clgVn').addEventListener('click', () => viewer(vi + 1));
  $('clgCols').addEventListener('change', e => { try{ localStorage.setItem('pbm-clg-cols', e.target.value); }catch(err){} if(mode !== 'grid') setMode('grid'); else gridView(); });
  try{ $('clgCols').value = localStorage.getItem('pbm-clg-cols') || '0'; }catch(e){}
  $('clgQ').addEventListener('input', e => { W.q = +e.target.value; $('clgQv').textContent = ' ' + W.q; keepSoon(); });
  $('clgPill').addEventListener('click', askSet);
  $('clgSetNo').addEventListener('click', closeDialogs);
  $('clgSetRatio').addEventListener('change', e => { if(TPL[S.tpl].info) W.follow = false; setRatio(e.target.value); askSet(); });
  FAMS.forEach(([fam, note]) => $('clgRatioSel').add(new Option(note ? `${fam}　${note}` : fam, fam)));
  // 比率を変えても向きは保つ
  const sideDir = () => { const f = famOf(W.ratio); return f[2] && f[2].h === W.ratio ? 'h' : 'v'; };
  $('clgRatioSel').addEventListener('change', e => {
    if(e.target.value === 'photo'){ W.follow = true; commit(); refresh(); controls(); return; }
    if(TPL[S.tpl].info) W.follow = false;
    setRatio(ratioKey(e.target.value, sideDir())); controls(); });
  $('clgDirSel').addEventListener('click', e => { const b = e.target.closest('button'); if(!b || b.disabled) return; setRatio(ratioKey(famOf(W.ratio)[0], b.dataset.v)); controls(); });
  $('clgSetCount').addEventListener('change', e => setCount(+e.target.value));
  $('clgSetOut').addEventListener('change', e => { W.outH = e.target.value; keepSoon(); });
  $('clgSetFmt').addEventListener('change', e => { W.fmt = e.target.value; commit(); pill(); });
  $('clgOutNo').addEventListener('click', closeDialogs);
  $('clgOutGo').addEventListener('click', () => exportPages(W.pages.length > 1 && $('clgRange').value !== 'one', $('clgOutName').value, $('clgRange').value === 'each'));
  $('clgRange').addEventListener('change', outNote);
  $('clgOut').addEventListener('change', e => { W.outH = e.target.value; outNote(); keepSoon(); });
  $('clgConn').addEventListener('click', async () => { const ok = await drive().ensure(); connSync(); say(ok ? `Google ドライブにつながりました（${window.PBMHost.account()}）` : 'Google ドライブにつながりませんでした。'); });
  $('clgUndo').addEventListener('click', back1);
  $('clgAdd').addEventListener('click', () => { pickAt = -1; $('clgFile').click(); });
  $('clgFile').addEventListener('change', e => { const at = pickAt >= 0 ? pickAt : null; pickAt = -1; addFiles(e.target.files, at).then(() => { e.target.value = ''; }); });
  $('clgChooseFile').addEventListener('click', () => { $('clgChooseModal').hidden = true; $('clgFile').click(); });
  $('clgChooseNo').addEventListener('click', () => { $('clgChooseModal').hidden = true; pickAt = -1; });
  $('clgChooseModal').addEventListener('click', e => { if(e.target === $('clgChooseModal')){ $('clgChooseModal').hidden = true; pickAt = -1; } });
  const pickTpl = v => { changeTpl(S, v); sel = 0; tx = -1; commit(); refresh(); fontsReady(S.texts).then(draw); say(TPL[S.tpl].info && W.follow ? '写真の形に合わせて書き出します。比率は、右の欄で選べます。' : ''); };
  $('clgTpl').addEventListener('change', e => pickTpl(e.target.value));
  $('clgFmt').addEventListener('change', e => { W.fmt = e.target.value; outNote(); commit(); });
  $('clgAddP').addEventListener('click', () => addPage(false));
  $('clgDupP').addEventListener('click', () => addPage(true));
  $('clgDelP').addEventListener('click', delPage);
  $('clgPrevP').addEventListener('click', () => movePage(W.cur, W.cur - 1));
  $('clgNextP').addEventListener('click', () => movePage(W.cur, W.cur + 1));
  $('clgAll').addEventListener('click', applyAll);
  const slide = (id, fn) => { $(id).addEventListener('input', e => { fn(e.target); draw(); }); $(id).addEventListener('change', () => { commit(); photoColors(); controls(); }); };
  slide('clgMall', t => { const v = +t.value; S.m = { t: v, r: v, b: v, l: v }; });
  ['t', 'r', 'b', 'l'].forEach(k => slide('clgM' + k, t => { S.m[k] = +t.value; }));
  slide('clgGx', t => { S.gx = +t.value; if(S.lockGap){ S.gy = S.gx; $('clgGy').value = S.gy; } });
  slide('clgGy', t => { S.gy = +t.value; S.lockGap = false; });
  slide('clgRad', t => { S.radius = +t.value; });
  slide('clgPick', t => { S.color = t.value; });
  const txDef = () => textItem('', {});
  const def5 = () => defM(S.tpl);
  const DEF = { clgMall: def5, clgMt: def5, clgMb: def5, clgMl: def5, clgMr: def5,
    clgGx: () => 2, clgGy: () => 2, clgRad: () => 0, clgZoom: () => 1, clgQ: () => 93,
    clgTxSize: () => txDef().size, clgTxLs: () => txDef().ls, clgTxLh: () => txDef().lh, clgTxRot: () => txDef().rot };
  Object.entries(DEF).forEach(([id, def]) => {
    const rg = $(id), reset = () => { rg.value = def(); rg.dispatchEvent(new Event('input', { bubbles: true })); rg.dispatchEvent(new Event('change', { bubbles: true })); };
    rg.title = 'ダブルクリックで元に戻す';
    rg.addEventListener('dblclick', reset); window.PBMHost.doubleTap(rg, reset);
  });
  slide('clgZoom', t => { pickedPhotos().forEach(sl => { sl.zoom = +t.value; }); });
  $('clgLink').addEventListener('change', e => { S.link = e.target.checked; if(S.link) S.m = { t: S.m.t, r: S.m.t, b: S.m.t, l: S.m.t }; commit(); controls(); draw(); });
  $('clgHex').addEventListener('change', e => { const v = e.target.value.trim().replace(/^#?/, '#').toLowerCase(); if(/^#[0-9a-f]{6}$/.test(v)){ S.color = v; commit(); } controls(); draw(); });
  // 重なり順を入れ替える。z は「下から何番目か」に振り直す
  $('clgOrderBtns').addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return;
    let order = zOrder(S, S.slots.length); const on = new Set(picked()), v = b.dataset.v;
    if(v === 'front' || v === 'back'){
      const g = order.filter(i => on.has(i)), rest = order.filter(i => !on.has(i)); order = v === 'front' ? rest.concat(g) : g.concat(rest);
    }else{
      const step = v === 'up' ? 1 : -1;
      for(let n = 0; n < order.length; n++){ const at = step > 0 ? order.length - 1 - n : n, to = at + step; if(on.has(order[at]) && to >= 0 && to < order.length && !on.has(order[to])) [order[at], order[to]] = [order[to], order[at]]; }
    }
    order.forEach((i, z) => { S.slots[i].z = z; });
    commit(); controls(); draw();
  });
  $('clgFit').addEventListener('change', e => { const list = pickedPhotos(); if(!list.length) return; list.forEach(sl => Object.assign(sl, { fit: e.target.checked, px: 0, py: 0, zoom: 1 })); commit(); controls(); draw(); });
  $('clgPickAll').addEventListener('click', () => { const n = S.slots.length; if(picked().length === n) picks.clear(); else { if(sel < 0) sel = 0; S.slots.forEach((_, i) => picks.add(i)); } controls(); draw(); });

  // ---------- 持ち上げて運ぶ（本づくりと同じ動き：小さな写真が付いてくる・元の場所は薄く・行き先に枠） ----------
  let justCarried = false;
  const box = (cls, r) => { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); root.append(d); return d; };
  // 画面の上の、ある1枠の位置
  function slotScreen(canvas, page, i){
    const b = canvas.getBoundingClientRect(), k = b.width / canvas.width, r = geometry(page, canvas.width, canvas.height).rects[i];
    return { x: b.left + r.x * k, y: b.top + r.y * k, w: r.w * k, h: r.h * k };
  }
  const canvases = () => mode === 'grid' ? [...$('clgGrid').querySelectorAll('canvas')].map((c, i) => [c, i]) : [[$('clgCanvas'), W.cur]];
  function slotAt(x, y){
    for(const [c, pi] of canvases()){
      const b = c.getBoundingClientRect(); if(x < b.left || x > b.right || y < b.top || y > b.bottom) continue;
      const page = W.pages[pi];
      for(const i of zOrder(page, page.slots.length).reverse()){ const r = slotScreen(c, page, i); if(x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { pi, i, r }; }
      if(TPL[page.tpl].span) return { pi, i: 0, r: slotScreen(c, page, 0) };
    }
    return null;
  }
  // src：{ img, pair, touch, from: 元の要素の位置, dim: 薄くする要素, find(x,y): 行き先, drop(行き先) }
  function carry(src, ev){
    const g = document.createElement('img'); g.className = 'ghost' + (src.pair ? ' pair' : '') + (src.touch ? ' touch' : ''); g.src = src.img; g.alt = ''; root.append(g);
    const veil = src.from ? box('srcveil clgveil', src.from) : null;
    if(src.dim) src.dim.classList.add('dragging-src');
    document.body.classList.add('moving');
    let cur = null, mark = null, last = { x: ev.clientX, y: ev.clientY };
    const aim = (x, y) => {
      last = { x, y }; g.style.left = x + 'px'; g.style.top = y + 'px';
      const sc = $('clgGrid'); if(mode === 'grid'){ const b = sc.getBoundingClientRect(); if(y < b.top + 50) sc.scrollTop -= 14; else if(y > b.bottom - 50) sc.scrollTop += 14; }
      cur = src.find(x, y); if(mark){ mark.remove(); mark = null; } if(cur) mark = box('clgtarget', cur.r);
    };
    const move = e => { e.preventDefault(); aim(e.clientX, e.clientY); };
    const touchMove = e => e.preventDefault();
    const end = e => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); window.removeEventListener('touchmove', touchMove);
      g.remove(); if(veil) veil.remove(); if(mark) mark.remove(); if(src.dim) src.dim.classList.remove('dragging-src'); document.body.classList.remove('moving');
      justCarried = true; setTimeout(() => { justCarried = false; }, 350);
      if(e.type === 'pointerup' && cur) src.drop(cur); else if(src.cancel) src.cancel();
    };
    window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    window.addEventListener('touchmove', touchMove, { passive: false });
    aim(last.x, last.y);
  }
  // 押してから運び始めるまで：マウスは少し動かしたら。指は長押し（0.35秒）
  function lift(e, start){
    if(e.button !== 0) return;
    const touch = e.pointerType === 'touch', x = e.clientX, y = e.clientY; let timer = 0, lx = x, ly = y;
    const off = () => { clearTimeout(timer); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', off); window.removeEventListener('pointercancel', off); };
    const mv = ev => {
      lx = ev.clientX; ly = ev.clientY; const d = Math.hypot(lx - x, ly - y);
      if(touch){ if(d > 10) off(); } else if(d >= 6){ off(); start(ev, false); }
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', off); window.addEventListener('pointercancel', off);
    if(touch) timer = setTimeout(() => { off(); start({ clientX: lx, clientY: ly }, true); }, 350);
  }
  function swapSlots(a, ai, b, bi){
    if(a === b && ai === bi) return;
    const x = W.pages[a].slots[ai], y = W.pages[b].slots[bi];
    const keep = { id: x.id, fit: x.fit };
    Object.assign(x, { id: y.id, fit: y.fit, zoom: 1, px: 0, py: 0 }); Object.assign(y, keep, { zoom: 1, px: 0, py: 0 });
    if(b === W.cur) sel = bi; commit(); refresh();
  }
  // 写真を持ち上げて、別の枠へ（元の枠は薄くする）
  function carryPhoto(pi, i, from, ev, touch){
    const p = photo(slotIn(W.pages[pi], i).id); if(!p) return;
    carry({ img: p.thumb, touch, from,
      find: (x, y) => { const t = slotAt(x, y); return t && !(t.pi === pi && t.i === i) && !TPL[W.pages[t.pi].tpl].span ? t : null; },
      drop: t => swapSlots(pi, i, t.pi, t.i) }, ev);
  }
  // 1枚ごとの並べ替え（本の見開きの「≡」と同じ）
  function pageDrag(e, i, el, sheets){
    lift(e, (ev, touch) => carry({ img: el.querySelector('canvas').toDataURL('image/jpeg', .7), pair: true, touch, dim: el,
      find: (x, y) => { for(const c of sheets()){ const b = c.getBoundingClientRect(), j = +c.dataset.i; if(j !== i && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return { j, r: { x: b.left, y: b.top, w: b.width, h: b.height } }; } return null; },
      drop: t => movePage(i, t.j) }, ev));
  }

  // ---------- 仕上がりの上の操作：文字を動かす／枠の中で写真を動かす／枠の外へ運んで入れ替える ----------
  const cv = $('clgCanvas');
  const spot = e => { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) * view.d, y: (e.clientY - b.top) * view.d }; };
  const at = e => { if(!view) return -1; const { x, y } = spot(e); for(const i of zOrder(S, view.G.rects.length).reverse()){ const r = view.G.rects[i]; if(x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i; } return -1; };
  // 文字の大きさ（傾きと長体・平体も含めた、中心からの幅と高さ）
  const textBox = (t, H) => { const L = window.PBMHost.text.size(cv.getContext('2d'), t, H); return { w: L.w * (t.sx || 100) / 100, h: L.h * (t.sy || 100) / 100 }; };
  function textAt(e){
    if(!view) return -1; const { x, y } = spot(e), Wd = cv.width, H = cv.height, list = S.texts || [];
    for(let i = list.length - 1; i >= 0; i--){
      const t = list[i], b = textBox(t, H), a = -(t.rot || 0) * Math.PI / 180, dx = x - t.x * Wd, dy = y - t.y * H;
      const u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a), pad = 8 * view.d;
      if(Math.abs(u) <= b.w / 2 + pad && Math.abs(v) <= b.h / 2 + pad) return i;
    }
    return -1;
  }
  let drag = null;
  // 枠を掴んで動かす。枠の中心が紙の外へ出ないところまで。元の位置の近くでは、ぴたりと戻る
  function startMove(i, e){
    const sl = slotOf(i), r = view.G.rects[i]; if(!sl || TPL[S.tpl].span || TPL[S.tpl].info) return null;
    const dx = sl.dx || 0, dy = sl.dy || 0;
    const group = picked().includes(i) ? picked().map(k => { const s = slotOf(k), q = view.G.rects[k], ox = s.dx || 0, oy = s.dy || 0; return { sl: s, dx: ox, dy: oy, z: s.z || 0, cx: (q.x + q.w / 2) / cv.width - ox, cy: (q.y + q.h / 2) / cv.height - oy }; }) : [];
    return { move: true, sl, x: e.clientX, y: e.clientY, dx, dy, group, cx: (r.x + r.w / 2) / cv.width - dx, cy: (r.y + r.h / 2) / cv.height - dy };
  }
  // 枠の外（紙の余白・まわりの灰色）を押したら、選択を外す
  function deselect(){ sel = -1; picks.clear(); tx = -1; controls(); draw(); }
  $('clgStage').addEventListener('pointerdown', e => { if(e.button === 0 && e.target === $('clgStage')) deselect(); });
  // ×・≡ を押したら、その枠を選んでから働く
  const takeHandle = () => { const k = handleAt(); if(k >= 0 && k !== sel){ picks.clear(); sel = k; controls(); draw(); } };
  $('clgOff').addEventListener('click', () => { takeHandle(); unput(); });
  $('clgDropUnused').addEventListener('click', dropUnused);
  $('clgStage').addEventListener('pointermove', e => {
    if(e.pointerType === 'touch' || e.buttons || e.target === $('clgMove') || e.target === $('clgOff')) return;
    const k = e.target === $('clgCanvas') ? at(e) : -1; if(k !== hov){ hov = k; handles(); }
  });
  $('clgStage').addEventListener('pointerleave', () => { if(hov !== -1){ hov = -1; handles(); } });
  $('clgUnput').addEventListener('click', unput);
  // ≡ を掴んで、ほかの枠へ落とすと写真が入れ替わる（指でも、すぐ掴める）
  $('clgMove').addEventListener('pointerdown', e => {
    if(e.button !== 0 || !view) return;
    takeHandle(); const i = sel; e.preventDefault();
    lift({ button: 0, pointerType: 'mouse', clientX: e.clientX, clientY: e.clientY }, ev => carryPhoto(W.cur, i, slotScreen(cv, S, i), ev, e.pointerType === 'touch'));
  });
  // 枠のふち（内外 10px、指は 18px）にいるか。ふちを掴むと、枠を動かせる
  const edgeAt = e => {
    if(!view || TPL[S.tpl].span || TPL[S.tpl].info) return -1; const { x, y } = spot(e);
    const inside = i => { const r = view.G.rects[i]; return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; };
    const top = zOrder(S, view.G.rects.length).reverse();
    for(const i of [...top.filter(inside), ...top.filter(i => !inside(i))]){
      const r = view.G.rects[i], k = Math.min((e.pointerType === 'touch' ? 18 : 10) * view.d, Math.min(r.w, r.h) / 4);
      if(x < r.x - k || x > r.x + r.w + k || y < r.y - k || y > r.y + r.h + k) continue;
      return x < r.x + k || x > r.x + r.w - k || y < r.y + k || y > r.y + r.h - k ? i : -1;
    }
    return -1;
  };
  const unmove = () => { picked().forEach(k => { const sl = slotOf(k); if(sl) Object.assign(sl, { dx: 0, dy: 0, z: 0 }); }); commit(); draw(); controls(); };
  // 位置・大きさ（拡大と、枠の中の位置）を、はじめの状態へ
  $('clgReset').addEventListener('click', () => { picked().forEach(k => { const sl = slotOf(k); if(sl) Object.assign(sl, { dx: 0, dy: 0, z: 0, zoom: 1, px: 0, py: 0 }); }); commit(); controls(); draw(); });
  let tapAt = 0;   // 枠のふちを2度押すと、元の位置へ（ポインターは仕上がり側が受けるので、dblclick は使えない）
  cv.addEventListener('pointerdown', e => {
    if(e.button !== 0) return;
    const ti = textAt(e);
    if(ti >= 0){
      tx = ti; const t = S.texts[ti];
      drag = { text: t, x: e.clientX, y: e.clientY, tx: t.x, ty: t.y };
      try{ cv.setPointerCapture(e.pointerId); }catch(err){} controls(); draw(); return;
    }
    tx = -1;
    // Ctrl / Shift を押しながら：選ぶ枠を足す・外す
    if((e.ctrlKey || e.metaKey || e.shiftKey) && !TPL[S.tpl].span){
      const k = at(e); if(k < 0) return;
      const now = new Set(picked());
      if(!now.has(k)){ now.add(k); sel = k; }
      else if(now.size > 1){ now.delete(k); if(sel === k) sel = [...now][0]; }
      picks = now; controls(); draw(); return;
    }
    const edge = edgeAt(e), hit = edge >= 0 ? edge : at(e), group = picked(), keep = group.length > 1 && group.includes(hit);
    if(keep) picks = new Set(group); else picks.clear();
    if(edge >= 0){ sel = edge; controls(); draw(); drag = startMove(edge, e); if(drag){ drag.handle = true; try{ cv.setPointerCapture(e.pointerId); }catch(err){} } return; }
    const i = at(e); if(i < 0){ deselect(); return; }
    sel = TPL[S.tpl].span ? 0 : i; controls(); draw();
    const sl = slotOf(i), p = sl && photo(sl.id);
    if(!p){   // 空の枠：掴んで動かせる。動かさずに離したら、写真を選ぶ
      drag = startMove(i, e); if(drag){ drag.reduce = keep; drag.empty = true; drag.i = i; try{ cv.setPointerCapture(e.pointerId); }catch(err){} } else pickFor(i);
      return;
    }
    const q = place(sl, p, TPL[S.tpl].span ? view.G.content : view.G.rects[i]);
    const d = drag = { i, sl, x: e.clientX, y: e.clientY, px: sl.px, py: sl.py, q, touch: e.pointerType === 'touch', reduce: keep };
    // 複数選んでいれば、選んだ写真の位置も一緒に動かす
    if(keep) d.group = picked().map(k => ({ sl: slotOf(k), r: view.G.rects[k] })).filter(o => o.sl && photo(o.sl.id)).map(o => ({ sl: o.sl, px: o.sl.px, py: o.sl.py, q: place(o.sl, photo(o.sl.id), o.r) }));
    try{ cv.setPointerCapture(e.pointerId); }catch(err){}
    // 指は、長押しで持ち上げる（すぐ動かしたら、枠の中の位置合わせ）
    if(d.touch && !TPL[S.tpl].span && !keep) d.timer = setTimeout(() => { if(drag !== d || d.moved) return; drag = null; carryPhoto(W.cur, i, slotScreen(cv, S, i), { clientX: d.x, clientY: d.y }, true); }, 350);
  });
  const edgeTip = on => {
    const t = $('clgEdgeTip'); t.hidden = !on; if(!on) return;
    const b = $('clgStage').getBoundingClientRect();
    t.style.left = Math.max(90, Math.min(b.width - 90, on.clientX - b.left)) + $('clgStage').scrollLeft + 'px';
    t.style.top = on.clientY - b.top + $('clgStage').scrollTop + (on.clientY - b.top < 46 ? 18 : -36) + 'px';
  };
  cv.addEventListener('pointerleave', () => { if(!drag) edgeTip(null); });
  cv.addEventListener('pointerdown', e => edgeTip(drag && drag.handle ? e : null));
  cv.addEventListener('pointermove', e => edgeTip((drag ? drag.handle : e.pointerType !== 'touch' && !e.buttons && textAt(e) < 0 && edgeAt(e) >= 0) ? e : null));
  cv.addEventListener('pointerup', () => edgeTip(null)); cv.addEventListener('pointercancel', () => edgeTip(null));
  cv.addEventListener('pointermove', e => {
    if(!drag){ if(view && !e.buttons) cv.style.cursor = textAt(e) >= 0 || edgeAt(e) >= 0 ? 'move' : ''; return; }
    const b = cv.getBoundingClientRect();
    if(drag.text){
      const lim = v => Math.max(0, Math.min(1, v));
      drag.text.x = lim(drag.tx + (e.clientX - drag.x) / b.width); drag.text.y = lim(drag.ty + (e.clientY - drag.y) / b.height); draw(); return;
    }
    if(Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6){ drag.moved = true; clearTimeout(drag.timer); }
    if(drag.move){
      if(!drag.moved) return;
      const lim = (v, c) => { v = Math.max(-c, Math.min(1 - c, v)); return Math.abs(v) < .012 ? 0 : v; };
      const list = drag.group && drag.group.length > 1 ? drag.group : [{ sl: drag.sl, dx: drag.dx, dy: drag.dy, cx: drag.cx, cy: drag.cy, z: 0 }];
      if(!drag.front){ drag.front = true; const top = 1 + Math.max(0, ...S.slots.map(s => s.z || 0)); [...list].sort((a, c) => a.z - c.z).forEach((o, n) => { o.sl.z = top + n; }); }
      // 枠どうしの並びを崩さないように、どれかが紙の端に着いたら、そろって止まる
      let mx = lim(drag.dx + (e.clientX - drag.x) / b.width, drag.cx) - drag.dx, my = lim(drag.dy + (e.clientY - drag.y) / b.height, drag.cy) - drag.dy;
      list.forEach(o => { mx = Math.max(-o.cx - o.dx, Math.min(1 - o.cx - o.dx, mx)); my = Math.max(-o.cy - o.dy, Math.min(1 - o.cy - o.dy, my)); });
      list.forEach(o => { o.sl.dx = o.dx + mx; o.sl.dy = o.dy + my; });
      cv.style.cursor = 'move'; draw(); return;
    }
    if(!drag.touch && !drag.group && !TPL[S.tpl].span && at(e) !== drag.i){   // 枠の外へ出たら、持ち上げる
      const d = drag; drag = null; d.sl.px = d.px; d.sl.py = d.py; draw();
      carryPhoto(W.cur, d.i, slotScreen(cv, S, d.i), e, false); return;
    }
    const lim = v => Math.max(-1, Math.min(1, v));
    cv.style.cursor = 'grabbing';
    (drag.group || [drag]).forEach(o => {
      if(o.q.ox > 0) o.sl.px = lim(o.px + 2 * (e.clientX - drag.x) * view.d / o.q.ox);
      if(o.q.oy > 0) o.sl.py = lim(o.py + 2 * (e.clientY - drag.y) * view.d / o.q.oy);
    });
    draw();
  });
  const drop = e => {
    if(!drag) return;
    if(drag.handle && !drag.moved && e.type === 'pointerup'){ const now = Date.now(); drag = null; if(now - tapAt < 400){ tapAt = 0; unmove(); } else tapAt = now; return; }
    if(drag.reduce && !drag.moved && e.type === 'pointerup') picks.clear();   // 動かさずに離したら、その1つだけを選ぶ
    if(drag.empty && !drag.moved && e.type === 'pointerup'){ const k = drag.i; drag = null; controls(); pickFor(k); return; }
    clearTimeout(drag.timer); if(drag.text && (drag.text.x !== drag.tx || drag.text.y !== drag.ty)) delete drag.text.preset;
    drag = null; cv.style.cursor = ''; commit(); controls();
  };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);

  // ---------- 文字 ----------
  const host = () => window.PBMHost.text;
  const curText = () => tx >= 0 && S.texts ? S.texts[tx] : null;
  const fontsReady = list => Promise.all(list.map(t => host().ready(t).catch(() => {})));
  function addText(value, small){
    if((S.texts || (S.texts = [])).length >= 30) return;
    // 最初は、下の余白に置く（余白が狭ければ、下の方に）
    const [Wd, H] = sizeOf(S), room = Math.min(Wd, H) * S.m.b / 100 / H, wide = room >= .025;
    const t = textItem(value, { size: wide ? Math.round(Math.min(small ? 2.4 : 3.2, room * 55) * 10) / 10 : (small ? 2.6 : 4), x: .5, y: wide ? 1 - room / 2 : .93, color: inkOn(S.color), shadow: !wide });
    if(!wide) t.color = '#ffffff';
    // ほかの文字と重ならない場所を探す（同じ高さの左右、なければ上へ）
    search: for(let up = 0; up < 6; up++) for(const x of [.5, .2, .8]){
      const y = t.y - up * .05;
      if(!S.texts.some(o => Math.abs(o.x - x) < .28 && Math.abs(o.y - y) < .04)){ t.x = x; t.y = y; break search; }
    }
    S.texts.push(t); tx = S.texts.length - 1;
    if(mode !== 'one') setMode('one'); else { controls(); draw(); }
    commit(); fontsReady([t]).then(draw);
    if(!small){ $('clgTxText').focus(); $('clgTxText').select(); }
  }
  function delText(){ if(!curText()) return; S.texts.splice(tx, 1); tx = -1; commit(); controls(); draw(); }
  function textControls(){
    const list = S.texts || []; if(tx >= list.length) tx = -1;
    const box = $('clgTxList'); box.textContent = '';
    list.forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t.text.split('\n')[0].trim() || '（空の文字）'; b.setAttribute('aria-pressed', i === tx ? 'true' : 'false'); b.addEventListener('click', () => { tx = i; if(mode !== 'one') setMode('one'); else { controls(); draw(); } }); box.append(b); });
    const t = curText(); $('clgTxEdit').hidden = !t; if(!t) return;
    if(document.activeElement !== $('clgTxText')) $('clgTxText').value = t.text;
    $('clgTxFont').value = t.font; $('clgTxSize').value = t.size; $('clgTxColor').value = t.color;
    press($('clgTxSw'), t.color); press($('clgTxAlign'), t.align);
    $('clgTxVert').checked = !!t.vert; $('clgTxBold').checked = !!t.bold; $('clgTxShadow').checked = !!t.shadow; $('clgTxStroke').checked = !!t.strokeOn; $('clgTxStC').value = t.sc || '#000000';
    $('clgTxLs').value = t.ls; $('clgTxLh').value = t.lh; $('clgTxRot').value = t.rot;
  }
  function editText(fn, done){ const t = curText(); if(!t) return; fn(t); delete t.preset; draw(); if(done){ commit(); controls(); } }
  {
    const g = host().groups, sel2 = $('clgTxFont');
    const add = (label, list) => { const o = document.createElement('optgroup'); o.label = label; list.forEach(([n, f]) => o.append(new Option(n, f))); sel2.append(o); };
    add('おすすめ', host().rec.map(r => [r[0], r[1]]));
    g.forEach(x => add(x[0], x[2].filter(f => !host().rec.some(r => r[1] === f)).map(f => [f, f])));
    host().swatches.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.className = 'clgsw'; b.dataset.v = c; b.title = c; b.setAttribute('aria-label', '文字の色 ' + c); b.style.background = c; b.addEventListener('click', () => editText(t => { t.color = c; }, true)); $('clgTxSw').append(b); });
    const ev = (id, type, fn, done) => $(id).addEventListener(type, e => editText(t => fn(t, e.target), done));
    const range = (id, key) => { ev(id, 'input', (t, el) => { t[key] = +el.value; }); $(id).addEventListener('change', () => { commit(); controls(); }); };
    range('clgTxSize', 'size'); range('clgTxLs', 'ls'); range('clgTxLh', 'lh'); range('clgTxRot', 'rot');
    ev('clgTxText', 'input', (t, el) => { t.text = el.value; }); $('clgTxText').addEventListener('change', () => { const t = curText(); if(t) fontsReady([t]).then(draw); commit(); controls(); });
    ev('clgTxFont', 'change', (t, el) => { t.font = el.value; fontsReady([t]).then(draw); }, true);
    ev('clgTxColor', 'input', (t, el) => { t.color = el.value; }); $('clgTxColor').addEventListener('change', () => { commit(); controls(); });
    ev('clgTxStC', 'input', (t, el) => { t.sc = el.value; t.strokeOn = true; }); $('clgTxStC').addEventListener('change', () => { commit(); controls(); });
    ev('clgTxVert', 'change', (t, el) => { t.vert = el.checked; }, true);
    ev('clgTxBold', 'change', (t, el) => { t.bold = el.checked; fontsReady([t]).then(draw); }, true);
    ev('clgTxShadow', 'change', (t, el) => { t.shadow = el.checked; }, true);
    ev('clgTxStroke', 'change', (t, el) => { t.strokeOn = el.checked; }, true);
    $('clgTxAlign').addEventListener('click', e => { const b = e.target.closest('button'); if(b) editText(t => { t.align = b.dataset.v; t.valign = b.dataset.v === 'left' ? 'top' : b.dataset.v === 'right' ? 'bottom' : 'center'; }, true); });
    $('clgTxAdd').addEventListener('click', () => addText('文字を入力', false));
    $('clgTxDel').addEventListener('click', delText);
    // 撮影日・カメラ名は、選んでいる写真（なければ、この1枚の最初の写真）の情報から
    // 撮影日・カメラ名：選んだ写真ごとに出し入れする（複数選んでいれば、まとめて）
    const caption = (key, field, name) => {
      const list = pickedPhotos(); if(!list.length){ say('先に、写真の入った枠を選んでください。'); return; }
      const on = !list.every(sl => sl[key]); list.forEach(sl => { sl[key] = on; });
      const lack = on ? list.filter(sl => !(photo(sl.id).info || {})[field]).length : 0;
      say(lack ? (list.length === 1 ? `この写真には、${name}の情報がありません。` : `${lack}枚の写真には、${name}の情報がありません。`) : '');
      commit(); controls(); draw();
    };
    $('clgTxDate').addEventListener('click', () => caption('date', 'date', '撮影日'));
    $('clgTxCam').addEventListener('click', () => caption('cam', 'camera', 'カメラ名'));
  }
  window.addEventListener('keydown', e => {
    if(busy || root.hidden || mode !== 'one' || !curText() || dialogOpen() || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return;
    if(e.key === 'Delete' || e.key === 'Backspace'){ e.preventDefault(); delText(); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if(d){ e.preventDefault(); const k = e.shiftKey ? .02 : .002; editText(t => { t.x = Math.max(0, Math.min(1, t.x + d[0] * k)); t.y = Math.max(0, Math.min(1, t.y + d[1] * k)); }); keepSoon(); commit(); }
  }, true);

  // ---------- 写真の欄の幅（境目をドラッグ。広げると写真も大きく、列も増える） ----------
  function leftW(w){
    w = Math.round(Math.max(130, Math.min(Math.min(520, window.innerWidth - 600), w)));
    $('clgEdit').style.setProperty('--clgl', w + 'px'); $('clgEdit').style.setProperty('--clgn', w < 300 ? 2 : w < 440 ? 3 : 4);
    try{ localStorage.setItem('pbm-clg-left', w); }catch(e){}
    draw(); return w;
  }
  let lw = 150; try{ lw = +localStorage.getItem('pbm-clg-left') || 150; }catch(e){}
  { const sp = $('clgSplit'); let from = null;
    sp.addEventListener('pointerdown', e => { from = { x: e.clientX, w: $('clgLeft').offsetWidth }; sp.classList.add('on'); try{ sp.setPointerCapture(e.pointerId); }catch(err){} e.preventDefault(); });
    sp.addEventListener('pointermove', e => { if(from) lw = leftW(from.w + e.clientX - from.x); });
    const end = () => { from = null; sp.classList.remove('on'); };
    sp.addEventListener('pointerup', end); sp.addEventListener('pointercancel', end);
    sp.addEventListener('dblclick', () => { lw = leftW(150); });
    window.addEventListener('keydown', e => { if(document.activeElement !== sp || root.hidden) return; if(e.key === 'ArrowLeft') lw = leftW($('clgLeft').offsetWidth - 20); if(e.key === 'ArrowRight') lw = leftW($('clgLeft').offsetWidth + 20); }, true);
  }
  // この画面を開いている間は、ファイルのドロップやキー操作を、後ろの本づくりの画面に渡さない
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(n => window.addEventListener(n, e => {
    if(root.hidden) return;
    e.stopImmediatePropagation(); if(n === 'dragleave') return; e.preventDefault();
    if(n !== 'drop') return;
    const work = [...e.dataTransfer.files].find(f => /\.pbmc$/i.test(f.name));
    if(work){ if($('clgEdit').hidden) openFile(work); return; }
    if($('clgEdit').hidden) return;
    const page = e.dataTransfer.getData('text/pbm-page');
    if(page !== ''){ const t = e.target.closest && e.target.closest('.clgpage,.clgsheet'); if(t) movePage(+page, +t.dataset.i); return; }
    const sheet = e.target.closest && e.target.closest('.clgsheet'); if(sheet){ sel = 0; use(+sheet.dataset.i); }
    const i = e.target === cv ? at(e) : -1, own = e.dataTransfer.getData('text/pbm-clg');
    if(own){ if(i >= 0) put(i, +own); }
    else addFiles(e.dataTransfer.files, i >= 0 ? i : null);
  }, true));
  window.addEventListener('keydown', e => {
    if(root.hidden) return;
    e.stopImmediatePropagation();
    if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !$('clgEdit').hidden && !dialogOpen()){ e.preventDefault(); back1(); }
    if(!$('clgViewer').hidden){ if(e.key === 'Escape') closeViewer(); if(e.key === 'ArrowLeft') viewer(vi - 1); if(e.key === 'ArrowRight') viewer(vi + 1); return; }
    // Delete：選んだ枠の写真を外す（文字を選んでいるときは、文字の削除が先に受ける）
    const el = e.target || {};
    if((e.key === 'Delete' || e.key === 'Backspace') && !busy && !e.defaultPrevented && mode === 'one' && !$('clgEdit').hidden && !dialogOpen() && !curText() && !(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || '') && el.type !== 'checkbox' && el.type !== 'range')){ e.preventDefault(); unput(); return; }
    if(e.key === 'Escape'){ if(dialogOpen()) closeDialogs(); else if(!$('clgMenu').hidden) menu(false); else if(!$('clgSetup').hidden) close(); }
  }, true);
  window.addEventListener('paste', e => { if(!root.hidden) e.stopImmediatePropagation(); }, true);
  // 自動保存が終わる前に閉じようとしたら、ひと声かける
  window.addEventListener('beforeunload', e => { if(photos.length && (keepT || keepFailed)){ keepNow(); e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden' && keepT) keepNow(); });
  window.addEventListener('resize', () => { draw(); if(!root.hidden && !$('clgViewer').hidden) viewer(vi); });

  // ドライブから削除した作品の、この端末の控えを消す
  async function dropDrive(folderId){
    if(driveId === folderId){ clearTimeout(keepT); keepT = 0; driveId = ''; saved = null; }
    await keeping;
    const all = await req((await db()).transaction('works').objectStore('works').getAll());
    for(const r of all) if(r.driveId === folderId) await forget(r.id);
  }
  // 容量の上限で消してよい控え（ドライブに保存済み・変更なし）
  async function copies(){
    await keeping;
    const d = await db(), st = () => d.transaction('photos').objectStore('photos');
    const [keys, blobs] = await Promise.all([req(st().getAllKeys()), req(st().getAll())]);
    const works = await req(d.transaction('works').objectStore('works').getAll());
    return works.filter(r => r.synced && r.id !== workId).map(r => ({ t: r.savedAt, size: keys.reduce((a, k, i) => a + (String(k).startsWith(r.id + ':') ? blobs[i] && blobs[i].size || 0 : 0), 0), drop: () => forget(r.id) }));
  }
  window.PBMCollage = { copies, open, file: (f, h) => { enter(); openFile(f, h); }, recent: recentCards, drive: driveList, dropDrive };
  topSync();   // 最初の画面の一覧を、コラージュも入れて描き直す
})();
