  // ---------- 装飾（文字・画像。見開きごと） ----------
  // Positions are fractions of the whole cover spread (x across back+front, y down), sizes are % of its height,
  // so the same layout comes out on the card, in the viewer and in the PDF at any resolution.
  const FONT_GROUPS = [
    ["和文 ゴシック", true, ["Zen Kaku Gothic New", "Zen Kaku Gothic Antique", "Noto Sans JP", "M PLUS 1p", "M PLUS 2", "BIZ UDPGothic", "Sawarabi Gothic", "Murecho", "Kosugi", "IBM Plex Sans JP", "Dela Gothic One", "RocknRoll One", "DotGothic16"]],
    ["和文 明朝", true, ["Shippori Mincho", "Shippori Mincho B1", "Zen Old Mincho", "Hina Mincho", "Noto Serif JP", "BIZ UDPMincho", "Sawarabi Mincho", "Kaisei Opti", "Kaisei Tokumin", "Kaisei HarunoUmi", "Shippori Antique", "Shippori Antique B1", "Zen Antique", "Zen Antique Soft", "New Tegomin", "Aoboshi One"]],
    ["和文 筆文字", true, ["Yuji Syuku", "Yuji Mai", "Yuji Boku", "Zen Kurenaido"]],
    ["和文 手書き（ペン・鉛筆）", true, ["Klee One", "Yomogi", "Hachi Maru Pop", "Yusei Magic"]],
    ["和文 丸文字", true, ["Zen Maru Gothic", "M PLUS Rounded 1c", "Kosugi Maru", "Kiwi Maru", "Tsukimi Rounded", "Kaisei Decol"]],
    ["和文 デザイン", true, ["Reggae One", "Mochiy Pop One", "Mochiy Pop P One", "Potta One", "Rampart One", "Train One", "Stick", "Darumadrop One", "Chokokutai"]],
    ["欧文 セリフ（本文・クラシック）", false, ["Playfair Display", "Cormorant Garamond", "Cormorant", "EB Garamond", "Libre Caslon Text", "Libre Baskerville", "Crimson Pro", "Lora", "Spectral", "Cardo", "Newsreader", "Old Standard TT", "Ibarra Real Nova"]],
    ["欧文 セリフ（タイトル向き）", false, ["Bodoni Moda", "DM Serif Display", "Abril Fatface", "Cinzel", "Italiana", "Marcellus", "Gilda Display", "Prata", "Forum", "Bellefair", "Fraunces", "Instrument Serif", "Gloock", "Yeseva One", "Rozha One", "Playfair Display SC", "Cormorant SC", "Young Serif"]],
    ["欧文 サンセリフ", false, ["Montserrat", "Josefin Sans", "Raleway", "Jost", "Inter", "Work Sans", "DM Sans", "Manrope", "Outfit", "League Spartan", "Tenor Sans", "Questrial", "Didact Gothic", "Quicksand", "Comfortaa", "Poiret One", "Space Grotesk", "Syne", "Unbounded"]],
    ["欧文 細長・ディスプレイ", false, ["Bebas Neue", "Oswald", "Anton", "League Gothic", "Big Shoulders Display", "Six Caps", "Archivo Black", "Righteous", "Monoton", "Limelight", "Shrikhand"]],
    ["欧文 タイプライター", false, ["Special Elite", "Courier Prime", "Cutive Mono", "Space Mono", "IBM Plex Mono", "VT323"]],
    ["欧文 手書き（ペン・ブラシ）", false, ["Caveat", "Caveat Brush", "Reenie Beanie", "Nothing You Could Do", "Cedarville Cursive", "Homemade Apple", "La Belle Aurore", "Shadows Into Light", "Kalam", "Indie Flower", "Gochi Hand", "Covered By Your Grace", "Permanent Marker", "Rock Salt"]],
    ["欧文 筆記体", false, ["Great Vibes", "Dancing Script", "Allura", "Sacramento", "Pinyon Script", "Parisienne", "Pacifico", "Lobster", "Alex Brush", "Italianno", "Tangerine", "Allison", "Corinthia", "Mea Culpa", "Monsieur La Doulaise", "Herr Von Muellerhoff", "Mrs Saint Delafield", "Satisfy", "Kaushan Script", "Yellowtail", "Cookie", "Ballet", "WindSong", "Birthstone", "The Nautigal", "Petit Formal Script"]],
  ];
  // おすすめ：Photoback の書体に近いもの（Photoback での名前, 書体, 和文か）
  const FONT_REC = [["教科書体", "Klee One", true], ["明朝体", "Shippori Mincho", true], ["明朝体 OLD", "Zen Old Mincho", true], ["新ゴシック体", "Zen Kaku Gothic New", true], ["中ゴシック体", "Noto Sans JP", true],
    ["Frutiger", "Work Sans", false], ["Helvetica", "Inter", false], ["Garamond", "EB Garamond", false], ["Greg's Other Hand", "Gochi Hand", false], ["手書き風書体", "Yomogi", true]];
  const TEXT_KEY = 'mihiraki-cover-text-v1';
  const SWATCHES = ['#FFFFFF','#111214','#F4EDE0','#C9A86A','#B23B30','#2D4A73','#6B7F5E','#E8B4B8'];
  // coverTexts = the list of the spread being edited (tPair); it is written back into decos on every save
  let tPair = 0, coverTexts = [];
  let saveWarned = false;
  function saveDecos(){ markDirty(); try{ localStorage.setItem(DECO_KEY, JSON.stringify(decos)); }catch(e){ if(!saveWarned){ saveWarned = true; status('画像が大きいため、装飾の文字・画像をブラウザに記憶できませんでした（このまま使えます。ページを閉じると消えます）。'); } } }
  const saveCoverTexts = () => { const k = dkey(tPair); if(coverTexts.length) decos[k] = coverTexts; else delete decos[k]; saveDecos(); };
  // a layer is either text or an image (ロゴなど)
  const isImg = t => t && t.kind === 'img';
  const hasBody = t => !!t && (isImg(t) ? !!t.img : !!(t.text && t.text.trim()));
  const shown = t => hasBody(t) && !t.off;   // 非表示にしたパーツは描かない・書き出さない（消さずに残す）
  const labelOf = t => isImg(t) ? '画像：' + (t.name || 'ロゴ') : (t.text.split('\n')[0].trim() || '（空の文字）');
  const cropOf = t => { const v = k => Math.max(0, Math.min(.9, (t[k] || 0) / 100)); let c = { t: v('crT'), b: v('crB'), l: v('crL'), r: v('crR') }; if(c.t + c.b > .95){ const k = .95 / (c.t + c.b); c.t *= k; c.b *= k; } if(c.l + c.r > .95){ const k = .95 / (c.l + c.r); c.l *= k; c.r *= k; } return c; };
  const imgCache = new Map();
  function imgOf(t, onReady){
    let im = imgCache.get(t.img);
    if(!im){ im = new Image(); im.decoding = 'async'; imgCache.set(t.img, im); im.src = t.img; }
    if(im.complete && im.naturalWidth) return im;
    if(onReady) im.addEventListener('load', onReady, { once: true });
    return null;
  }
  let noCoverText = false, coverGeom = null, fontCss = null;
  // the font list is large, so its stylesheet is only fetched once someone uses cover text
  // one stylesheet per family, so a family Google cannot serve only drops itself (its button is hidden) instead of the whole list
  const fontBad = new Set();
  function loadFontCss(){
    if(fontCss) return fontCss;
    const jobs = FONT_GROUPS.flatMap(g => g[2]).map(f => new Promise(res => {
      const l = document.createElement('link'); l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=' + f.replace(/ /g,'+') + '&display=swap';
      l.onload = res;
      l.onerror = () => { fontBad.add(f); res(); };
      document.head.appendChild(l);
    }));
    const all = jobs.length;
    // when most of them fail it is the network, not the names: keep every button then
    Promise.all(jobs).then(() => {
      if(fontBad.size > all / 2){ fontBad.clear(); return; }
      fontBad.forEach(f => document.querySelectorAll(`#tFonts .tfont[data-f="${f}"]`).forEach(b => { b.hidden = true; }));
    });
    fontCss = Promise.race([Promise.all(jobs), new Promise(res => setTimeout(res, 5000))]);
    return fontCss;
  }
  const fontStack = f => `"${f}", "Zen Kaku Gothic New", sans-serif`;
  // 太字・斜体: fetch the real bold / italic face when the family has one; otherwise the browser draws a synthetic one
  const styleCss = new Map();
  const fontStyle = t => (t.italic ? 'italic ' : '') + (t.bold ? '700 ' : '');
  function loadStyleCss(t){
    if(!t.bold && !t.italic) return Promise.resolve();
    const key = t.font + '|' + (t.bold ? 'b' : '') + (t.italic ? 'i' : '');
    if(styleCss.has(key)) return styleCss.get(key);
    const spec = t.bold && t.italic ? ':ital,wght@1,700' : t.bold ? ':wght@700' : ':ital@1';
    const pr = new Promise(res => {
      const l = document.createElement('link'); l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=' + t.font.replace(/ /g,'+') + spec + '&display=swap';
      l.onload = l.onerror = () => res(); setTimeout(res, 4000);
      document.head.appendChild(l);
    });
    styleCss.set(key, pr); return pr;
  }
  async function ensureFont(t){
    if(isImg(t)){ if(!imgOf(t)){ const x = imgCache.get(t.img); await new Promise(res => { x.addEventListener('load', res, { once: true }); x.addEventListener('error', res, { once: true }); setTimeout(res, 4000); }); } return; }
    await loadFontCss(); if(!myFonts.includes(t.font)) await loadStyleCss(t);
    try{ await document.fonts.load(`${fontStyle(t)}40px "${t.font}"`, t.text || 'A'); }catch(e){}
  }
  // fonts / images of one spread (p) or of every spread
  async function coverFontsReady(p){
    const list = p == null ? Object.values(decos).flat() : decoOf(p);
    if(!list.length) return;
    await Promise.all(list.map(t => ensureFont(t).catch(() => {})));
  }
  const ROT_CH = new Set([...'ー－—―‐-〜～…‥（）()「」『』【】〔〕［］[]｛｝{}〈〉《》<>＝=→←⇒']);
  const SMALL_PUNCT = new Set([...'、。，．,.']), SMALL_KANA = new Set([...'ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ']);
  // measure a text item drawn at spread height sh; w/h is its box before rotation
  function textLayout(g, t, sh){
    if(isImg(t)){
      // the scale stays with the whole picture; トリミング only takes away from its edges
      const H = Math.max(1, t.size / 100 * sh), c = cropOf(t);
      return { fs: H, w: H * (t.ar || 1) * (1 - c.l - c.r), h: H * (1 - c.t - c.b), lines: [], widths: [], img: true };
    }
    const fs = Math.max(1, t.size / 100 * sh), ls = (t.ls || 0) / 100 * fs, lh = t.lh || 1.25;
    g.font = `${fontStyle(t)}${fs}px ${fontStack(t.font)}`;
    if('letterSpacing' in g) g.letterSpacing = '0px';
    const lines = String(t.text).split('\n');
    if(t.vert){
      const cols = lines.map(l => [...l]), maxN = Math.max(1, ...cols.map(c => c.length));
      const adv = fs + ls, colW = fs * lh;
      return { fs, ls, lines, cols, adv, colW, w: colW * (lines.length - 1) + fs, h: adv * maxN - ls };
    }
    const widths = lines.map(l => { if(!l) return 0; const [c] = [...l]; const n = [...l].length; return g.measureText(l).width + ls * (n - 1); });
    const lineH = fs * lh;
    return { fs, ls, lines, widths, lineH, w: Math.max(fs * .3, ...widths), h: lineH * (lines.length - 1) + fs };
  }
  // draw one item; ox/oy/sw/sh is where the spread sits on this canvas
  // 縁取り: switched on/off without losing its width (old saves had only a width, 0 = off)
  const strokeOn = t => t.strokeOn == null ? (t.stroke || 0) > 0 : !!t.strokeOn;
  // seamF: where the fold is (fraction of the spread width). With spill off, a text is cut at the fold and stays on its own page
  // 縁取り・影の値（古い保存の「距離」は右下方向のずれとして読み替える）
  // 縁の形: the letter-hugging style (文字に沿う) and a shape (板・線) are chosen separately and can be combined
  const JOINS = ['miter','round','bevel'];
  const shapeOf = t => t.stShape !== undefined ? (t.stShape || '') : (t.stJ && !JOINS.includes(t.stJ) ? t.stJ : '');
  const ljOf = t => t.stLJ || (JOINS.includes(t.stJ) ? t.stJ : 'round');
  function fxOf(t, fs){
    const pct = v => (v || 0) / 100 * fs;
    const shX = t.shX != null ? t.shX : (t.shD == null ? 5 : t.shD) * .5;
    const shY = t.shY != null ? t.shY : (t.shD == null ? 5 : t.shD) * .87;
    const stX = t.stX != null ? t.stX : (t.stD || 0) * .5;
    const stY = t.stY != null ? t.stY : (t.stD || 0) * .87;
    return {
      stW: (t.stroke || 3) / 100 * fs, gap: pct(t.stG), stBlur: pct(t.stB), stA: (t.stA == null ? 100 : t.stA) / 100,
      stDX: pct(stX), stDY: pct(stY), join: shapeOf(t) || ljOf(t), lj: ljOf(t),
      shDX: pct(shX), shDY: pct(shY), shBlur: (t.shB == null ? 18 : t.shB) / 100 * fs, shA: (t.shA == null ? 55 : t.shA) / 100, shS: pct(t.shS)
    };
  }
  function drawTextItem(g, t, ox, oy, sw, sh, seamF){
    if(!shown(t)) return;
    g.save();
    if(t.spill === false && seamF > 0){
      const sx = ox + seamF * sw, B = 1e6;
      g.beginPath();
      if(t.x < seamF) g.rect(-B, -B, sx + B, 2*B); else g.rect(sx, -B, 2*B, 2*B);
      g.clip();
    }
    const L = textLayout(g, t, sh), fs = L.fs, font = g.font, F = fxOf(t, fs);
    g.translate(ox + t.x * sw, oy + t.y * sh);
    g.rotate((t.rot || 0) * Math.PI / 180);
    const m0 = g.getTransform();            // before 反転, so shadow / outline offsets keep their direction
    if(t.flipH || t.flipV) g.scale(t.flipH ? -1 : 1, t.flipV ? -1 : 1);
    // 横幅・縦幅 (長体・平体)
    if((t.sx || 100) !== 100 || (t.sy || 100) !== 100) g.scale((t.sx || 100) / 100, (t.sy || 100) / 100);
    const op = Math.max(0, Math.min(1, t.op == null ? 1 : t.op));
    const rgba = (hex, a) => { const h = (hex || '#000000').replace('#',''); return `rgba(${[0,2,4].map(i => parseInt(h.substr(i,2),16)).join(',')},${a.toFixed(3)})`; };
    if(isImg(t)){
      // 画像: drawn centred, with the same 影 / 不透明度 / 回転 / 反転 as text
      const im = imgOf(t, () => { if(typeof tDraw === 'function') tDraw(); if(typeof flipCache !== 'undefined') flipCache.clear(); renderAll(); });
      if(im){
        g.globalAlpha = op; g.imageSmoothingQuality = 'high';
        if(t.shadow){
          const k = Math.hypot(m0.a, m0.b) || 1, sx = (t.shX == null ? 2.5 : t.shX) / 100 * L.h, sy = (t.shY == null ? 4.5 : t.shY) / 100 * L.h;
          g.shadowColor = rgba(t.shC, (t.shA == null ? 55 : t.shA) / 100); g.shadowBlur = (t.shB == null ? 18 : t.shB) / 100 * L.h * k;
          g.shadowOffsetX = (m0.a * sx + m0.c * sy); g.shadowOffsetY = (m0.b * sx + m0.d * sy);
        }
        const c = cropOf(t), nw = im.naturalWidth, nh = im.naturalHeight;
        const sx = c.l * nw, sy = c.t * nh, sw2 = nw * (1 - c.l - c.r), sh2 = nh * (1 - c.t - c.b);
        if(t.mask){
          // a rounded / round picture: cut it out on its own canvas so the 影 follows the new shape
          const kk = Math.hypot(g.getTransform().a, g.getTransform().b) || 1;
          const pw = Math.max(1, Math.round(L.w * kk)), ph = Math.max(1, Math.round(L.h * kk));
          const oc = document.createElement('canvas'); oc.width = pw; oc.height = ph;
          const ox2 = oc.getContext('2d'); ox2.imageSmoothingQuality = 'high';
          ox2.beginPath();
          // 角丸: 角の丸み as % of the short side
          // 円: 縦横比 -100 (横長 4:1) … 0 (真円) … 100 (縦長 1:4), the biggest such ellipse that fits the picture
          //       左右・上下の位置 slide the picture under the ellipse, as far as the spare room allows
          //       大きさ enlarges the picture inside the ellipse (the ellipse itself stays put)
          let dx = 0, dy = 0, iw = pw, ih = ph;
          if(t.mask === 'circle'){
            const r = Math.pow(2, -(t.mkE || 0) / 50), rx = Math.min(pw / 2, ph / 2 * r), ry = rx / r, z = Math.max(1, (t.mkZ || 100) / 100);
            iw = pw * z; ih = ph * z;
            ox2.ellipse(pw / 2, ph / 2, rx, ry, 0, 0, Math.PI * 2);
            dx = (iw / 2 - rx) * (t.mkX || 0) / 100; dy = (ih / 2 - ry) * (t.mkY || 0) / 100;
          }
          else if(ox2.roundRect) ox2.roundRect(0, 0, pw, ph, Math.min(pw, ph) * Math.min(.5, (t.mkR == null ? 14 : t.mkR) / 100)); else ox2.rect(0, 0, pw, ph);
          ox2.clip(); ox2.drawImage(im, sx, sy, sw2, sh2, (pw - iw) / 2 - dx, (ph - ih) / 2 - dy, iw, ih);
          g.drawImage(oc, -L.w / 2, -L.h / 2, L.w, L.h);
        } else g.drawImage(im, sx, sy, sw2, sh2, -L.w / 2, -L.h / 2, L.w, L.h);
      }
      g.restore(); return;
    }
    // walk every glyph (same placement for the shadow, the outline layer and the letters)
    const walk = (c, fn) => {
      c.font = font; c.textBaseline = 'middle'; if('letterSpacing' in c) c.letterSpacing = '0px';
      if(t.vert){
        c.textAlign = 'center';
        // 縦書きの揃え: shorter columns sit at the top, middle or bottom of the longest one
        const vk = t.valign === 'center' ? .5 : t.valign === 'bottom' ? 1 : 0;
        L.cols.forEach((col, i) => {
          const x = L.w / 2 - fs / 2 - i * L.colW, oy = vk ? (L.h - (col.length * L.adv - L.ls)) * vk : 0;
          col.forEach((ch, j) => {
            const y = -L.h / 2 + fs / 2 + j * L.adv + oy;
            if(ROT_CH.has(ch)){ c.save(); c.translate(x, y); c.rotate(Math.PI / 2); fn(ch, 0, 0); c.restore(); }
            else if(SMALL_PUNCT.has(ch)) fn(ch, x + fs * .32, y - fs * .32);
            else if(SMALL_KANA.has(ch)) fn(ch, x + fs * .1, y - fs * .1);
            else fn(ch, x, y);
          });
        });
      } else {
        // letterSpacing adds space after every glyph; draw glyph by glyph only when spacing is set, so the line stays truly centred
        const al = t.align || 'center';
        c.textAlign = 'left';
        L.lines.forEach((line, i) => {
          const y = -L.h / 2 + fs / 2 + i * L.lineH, lw = L.widths[i];
          let x = al === 'left' ? -L.w / 2 : al === 'right' ? L.w / 2 - lw : -lw / 2;
          if(!L.ls){ fn(line, x, y); return; }
          for(const ch of line){ fn(ch, x, y); x += c.measureText(ch).width + L.ls; }
        });
      }
    };
    const m = g.getTransform(), k = Math.hypot(m.a, m.b) || 1, OFF = 100000;
    const stroke = strokeOn(t);
    // the ink of the letters (not the em box), so a shape sits evenly around what you actually see
    const FILL_SHAPES = ['box','rbox','pill','circle','ellipse','diamond','hexagon','burst','ribbon','bubble','band','heart','star','cloud','flower','boom','tag','slant','brush','octagon','ticket','shield','arch','rosette','medal'];
    const LINE_SHAPES = ['boxL','rboxL','pillL','circleL','ellipseL','doubleL','underline','bracket','octagonL','ticketL','archL','rules','ornament','corners','dcircle','doval'];
    const isFillShape = FILL_SHAPES.includes(F.join), isLineShape = LINE_SHAPES.includes(F.join), isShape = isFillShape || isLineShape;
    let ink = null;
    if(stroke && isShape){
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      g.save();
      walk(g, (s, x, y) => {
        const mt = g.measureText(s), tr = g.getTransform(), base = m.inverse ? m.inverse().multiply(tr) : null;
        const pts = [[x - mt.actualBoundingBoxLeft, y - mt.actualBoundingBoxAscent], [x + mt.actualBoundingBoxRight, y - mt.actualBoundingBoxAscent],
                     [x + mt.actualBoundingBoxRight, y + mt.actualBoundingBoxDescent], [x - mt.actualBoundingBoxLeft, y + mt.actualBoundingBoxDescent]];
        pts.forEach(([px, py]) => {
          // glyphs drawn turned (縦書きの「ー」など) are mapped back into the text's own coordinates
          const qx = base ? base.a * px + base.c * py + base.e : px, qy = base ? base.b * px + base.d * py + base.f : py;
          x0 = Math.min(x0, qx); y0 = Math.min(y0, qy); x1 = Math.max(x1, qx); y1 = Math.max(y1, qy);
        });
      });
      g.restore();
      if(isFinite(x0)) ink = { x0, y0, x1, y1 };
    }
    // draw the chosen shape around the ink on context c. extra = how much bigger (the shadow's 広がり)
    // filled shapes: 太さ + 間隔 is the margin; line shapes: a line 太さ thick, 間隔 away from the letters
    const drawShape = (c, extra, isLayer) => {
      const b = ink || { x0: -L.w/2, y0: -L.h/2, x1: L.w/2, y1: L.h/2 };
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, hw = (b.x1 - b.x0) / 2, hh = (b.y1 - b.y0) / 2;
      const line = isLineShape, lw = F.stW + 2 * extra;
      // a little breathing room is always kept, so a frame never touches the letters
      const room = fs * .18;
      const e = room + (line ? F.gap + F.stW / 2 : F.gap + F.stW) + (line ? 0 : extra);
      const W = hw + e, H = hh + e;
      const rr = (x, y, w, h, r) => { c.beginPath(); if(c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };
      const poly = pts => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(cx + x, cy + y) : c.moveTo(cx + x, cy + y)); c.closePath(); };
      const ell = (rx, ry) => { c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); };
      const done = () => { if(line){ c.lineWidth = lw; c.stroke(); } else c.fill(); };
      switch(F.join){
        case 'box': case 'boxL': rr(cx - W, cy - H, 2*W, 2*H, 0); return done();
        case 'rbox': case 'rboxL': rr(cx - W, cy - H, 2*W, 2*H, Math.min(W, H) * .36); return done();
        case 'pill': case 'pillL': rr(cx - W, cy - H, 2*W, 2*H, Math.min(W, H)); return done();
        case 'circle': case 'circleL': { const R = Math.hypot(hw, hh) + e; ell(R, R); return done(); }
        case 'ellipse': case 'ellipseL': ell(hw * Math.SQRT2 + e, hh * Math.SQRT2 + e); return done();
        case 'diamond': { const a = W * 1.75, d = H * 2.4; poly([[0, -d], [a, 0], [0, d], [-a, 0]]); return done(); }
        case 'hexagon': { const s = H * .58; poly([[-W - s, 0], [-W, -H], [W, -H], [W + s, 0], [W, H], [-W, H]]); return done(); }
        case 'burst': {
          const R = Math.hypot(hw, hh) + e * 1.15, r = R * .86, n = 28, pts = [];
          for(let i = 0; i < n * 2; i++){ const a = Math.PI * i / n - Math.PI / 2, q = i % 2 ? r : R; pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
          poly(pts); return done();
        }
        case 'ribbon': { const n = H * .55, x = W + n; poly([[-x, -H], [x, -H], [x - n, 0], [x, H], [-x, H], [-x + n, 0]]); return done(); }
        case 'bubble': {
          const r = Math.min(W, H) * .4, tw = Math.min(W * .35, H * .8), th = H * .7;
          rr(cx - W, cy - H, 2*W, 2*H, r); c.fill();
          poly([[-W * .45, H - 1], [-W * .45 + tw, H - 1], [-W * .6, H + th]]); return c.fill();
        }
        case 'band': rr(cx - 1e5, cy - H, 2e5, 2*H, 0); return done();
        case 'doubleL': {
          rr(cx - W, cy - H, 2*W, 2*H, 0); c.lineWidth = lw * .45; c.stroke();
          const g2 = F.stW * 1.1; rr(cx - W - g2, cy - H - g2, 2*(W + g2), 2*(H + g2), 0); c.lineWidth = lw * .45; return c.stroke();
        }
        case 'underline': { const y = b.y1 + room * .6 + F.gap + F.stW / 2; c.beginPath(); c.moveTo(b.x0 - extra, y); c.lineTo(b.x1 + extra, y); c.lineCap = 'butt'; c.lineWidth = lw; return c.stroke(); }
        case 'bracket': {
          // 「 」 corners
          const L2 = Math.min(W, H) * .9; c.lineWidth = lw; c.lineJoin = 'miter'; c.lineCap = 'square';
          c.beginPath(); c.moveTo(cx - W, cy - H + L2); c.lineTo(cx - W, cy - H); c.lineTo(cx - W + L2, cy - H); c.stroke();
          c.beginPath(); c.moveTo(cx + W, cy + H - L2); c.lineTo(cx + W, cy + H); c.lineTo(cx + W - L2, cy + H); return c.stroke();
        }
        // ---- ポップ ----
        case 'heart': {
          const k = Math.max(W / 11.5, H / 6.5), pts = [];
          for(let i = 0; i < 96; i++){ const a = Math.PI * 2 * i / 96, s3 = Math.sin(a) ** 3;
            pts.push([16 * s3 * k, -(13 * Math.cos(a) - 5 * Math.cos(2*a) - 2 * Math.cos(3*a) - Math.cos(4*a)) * k + 1.2 * k]); }
          poly(pts); return done();
        }
        case 'star': {
          const R = Math.max(W * 1.3, H * 2.9), r = R * .52, pts = [];
          for(let i = 0; i < 10; i++){ const a = -Math.PI / 2 + Math.PI * i / 5, q = i % 2 ? r : R; pts.push([Math.cos(a) * q, Math.sin(a) * q + R * .12]); }
          poly(pts); return done();
        }
        case 'cloud': {
          const rx = W * 1.1, ry = Math.max(H * 1.5, W * .42), n = 12, br = ry * .5;
          c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          for(let i = 0; i < n; i++){ const a = Math.PI * 2 * i / n; const x = cx + Math.cos(a) * rx * .92, y = cy + Math.sin(a) * ry * .92; const rad = br * (i % 2 ? .82 : 1); c.moveTo(x + rad, y); c.arc(x, y, rad, 0, Math.PI * 2); }
          return c.fill('nonzero');
        }
        case 'flower': {
          const R = Math.hypot(W, H) * .98, n = 8, pr = R * .42;
          c.beginPath(); c.moveTo(cx + R * .8, cy); c.arc(cx, cy, R * .8, 0, Math.PI * 2);
          for(let i = 0; i < n; i++){ const a = Math.PI * 2 * i / n, x = cx + Math.cos(a) * R * .82, y = cy + Math.sin(a) * R * .82; c.moveTo(x + pr, y); c.arc(x, y, pr, 0, Math.PI * 2); }
          return c.fill('nonzero');
        }
        case 'boom': {
          const R = Math.hypot(W, H) * 1.18, n = 13, pts = [], rnd = [1, .78, 1.12, .84, 1.05, .74, 1.16, .8, .98, .76, 1.1, .86, 1.02];
          for(let i = 0; i < n * 2; i++){ const a = Math.PI * i / n - Math.PI / 2, q = i % 2 ? R * .76 : R * rnd[(i >> 1) % rnd.length] * 1.08; pts.push([Math.cos(a) * q * 1.08, Math.sin(a) * q * .9]); }
          poly(pts); return done();
        }
        case 'tag': {
          const p = H * .85;
          c.beginPath(); [[-W - p, 0], [-W, -H], [W, -H], [W, H], [-W, H]].forEach(([x, y], i) => i ? c.lineTo(cx + x, cy + y) : c.moveTo(cx + x, cy + y)); c.closePath();
          const hr = H * .17, hx = cx - W - p * .45; c.moveTo(hx + hr, cy); c.arc(hx, cy, hr, 0, Math.PI * 2);
          return c.fill('evenodd');
        }
        case 'slant': { const s = H * .6; poly([[-W - s, H], [-W + s, -H], [W + s, -H], [W - s, H]]); return done(); }
        case 'brush': {
          // a rough paint stroke: wavy long edges and torn ends
          const L2 = W + H * .9, pts = [], n = 22;
          for(let i = 0; i <= n; i++){ const x = -L2 + 2 * L2 * i / n; pts.push([x, -H - Math.sin(i * 1.7) * H * .08 - (i % 3 ? 0 : H * .05)]); }
          for(let j = 0; j < 6; j++) pts.push([L2 + (j % 2 ? H * .22 : 0) - j * H * .04, -H + 2 * H * (j + .5) / 6]);
          for(let i = n; i >= 0; i--){ const x = -L2 + 2 * L2 * i / n; pts.push([x, H + Math.sin(i * 1.3 + 1) * H * .09 + (i % 4 ? 0 : H * .05)]); }
          for(let j = 0; j < 6; j++) pts.push([-L2 - (j % 2 ? H * .25 : 0) + j * H * .03, H - 2 * H * (j + .5) / 6]);
          poly(pts); return done();
        }
        // ---- クラシック ----
        case 'octagon': case 'octagonL': { const k = Math.min(W, H) * .5; poly([[-W + k, -H], [W - k, -H], [W, -H + k], [W, H - k], [W - k, H], [-W + k, H], [-W, H - k], [-W, -H + k]]); return done(); }
        case 'ticket': case 'ticketL': {
          // corners scooped inwards (a classic label / ticket)
          const r = Math.min(W, H) * .62;
          c.beginPath();
          c.moveTo(cx - W + r, cy - H); c.lineTo(cx + W - r, cy - H); c.arc(cx + W, cy - H, r, Math.PI, Math.PI / 2, true);
          c.lineTo(cx + W, cy + H - r); c.arc(cx + W, cy + H, r, -Math.PI / 2, Math.PI, true);
          c.lineTo(cx - W + r, cy + H); c.arc(cx - W, cy + H, r, 0, -Math.PI / 2, true);
          c.lineTo(cx - W, cy - H + r); c.arc(cx - W, cy - H, r, Math.PI / 2, 0, true); c.closePath();
          return done();
        }
        case 'shield': { poly([[-W, -H], [W, -H], [W, H * .25], [W * .55, H * .95], [0, H * 1.45], [-W * .55, H * .95], [-W, H * .25]]); return done(); }
        case 'arch': case 'archL': {
          const ry = Math.min(W * .9, H * 1.4);
          c.beginPath(); c.moveTo(cx - W, cy + H); c.lineTo(cx - W, cy - H + ry * .2); c.ellipse(cx, cy - H + ry * .2, W, ry, 0, Math.PI, 0); c.lineTo(cx + W, cy + H); c.closePath();
          return done();
        }
        case 'rosette': {
          const R = Math.hypot(W, H) + e * .3, n = 22, sr = R * Math.sin(Math.PI / n) * 1.25;
          c.beginPath(); c.moveTo(cx + R, cy); c.arc(cx, cy, R, 0, Math.PI * 2);
          for(let i = 0; i < n; i++){ const a = Math.PI * 2 * i / n, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; c.moveTo(x + sr, y); c.arc(x, y, sr, 0, Math.PI * 2); }
          return c.fill('nonzero');
        }
        case 'medal': {
          // an oval plate with a thin inner ring cut out
          const rx = hw * Math.SQRT2 + e, ry = hh * Math.SQRT2 + e;
          ell(rx, ry); c.fill();
          if(isLayer){ const gc = c.globalCompositeOperation; c.globalCompositeOperation = 'destination-out'; ell(rx - lw * .9, ry - lw * .9); c.lineWidth = Math.max(1, lw * .28); c.stroke(); c.globalCompositeOperation = gc; }
          return;
        }
        case 'rules': {
          // classic title rules: a line above and below
          c.lineWidth = lw; c.lineCap = 'butt';
          c.beginPath(); c.moveTo(cx - W, cy - H); c.lineTo(cx + W, cy - H); c.moveTo(cx - W, cy + H); c.lineTo(cx + W, cy + H); return c.stroke();
        }
        case 'ornament': {
          // ── ◆ TEXT ◆ ──
          const len = Math.max(W * .55, H * 2.2), d = Math.max(lw * 1.8, H * .22), y = cy;
          c.lineWidth = Math.max(1, lw * .6); c.lineCap = 'butt';
          [-1, 1].forEach(sd => {
            const x0 = cx + sd * (W - e + F.gap + d * 1.6), x1 = x0 + sd * len;
            c.beginPath(); c.moveTo(x0 + sd * d, y); c.lineTo(x1, y); c.stroke();
            c.beginPath(); c.moveTo(x0, y - d); c.lineTo(x0 + d, y); c.lineTo(x0, y + d); c.lineTo(x0 - d, y); c.closePath(); c.fill();
          });
          return;
        }
        case 'corners': {
          const L2 = Math.min(W, H) * .8; c.lineWidth = lw; c.lineJoin = 'miter'; c.lineCap = 'square';
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { c.beginPath(); c.moveTo(cx + sx * W, cy + sy * (H - L2)); c.lineTo(cx + sx * W, cy + sy * H); c.lineTo(cx + sx * (W - L2), cy + sy * H); c.stroke(); });
          return;
        }
        case 'dcircle': {
          const R = Math.hypot(hw, hh) + e; c.lineWidth = lw * .5;
          ell(R, R); c.stroke(); ell(R + lw * 1.4, R + lw * 1.4); return c.stroke();
        }
        case 'doval': {
          const rx = hw * Math.SQRT2 + e, ry = hh * Math.SQRT2 + e; c.lineWidth = lw * .5;
          ell(rx, ry); c.stroke(); ell(rx + lw * 1.4, ry + lw * 1.4); return c.stroke();
        }
      }
    };
    // offsets are given in the text's own directions (so 左右/上下 follow a rotated title)
    const dev = (dx, dy) => [(m0.a * dx + m0.c * dy), (m0.b * dx + m0.d * dy)];
    // 1) 影: cast by the letters (and the outline when there is one), drawn far away so only the shadow lands here
    if(t.shadow){
      const [sx, sy] = dev(F.shDX, F.shDY);
      const grow = F.shS + (stroke ? F.gap + F.stW : 0);
      g.save();
      g.setTransform(m.a, m.b, m.c, m.d, m.e - OFF, m.f);
      g.globalAlpha = op;
      g.shadowColor = rgba(t.shLink ? t.color : t.shC, F.shA); g.shadowBlur = F.shBlur * k; g.shadowOffsetX = OFF + sx; g.shadowOffsetY = sy;
      g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineJoin = ['miter','round','bevel'].includes(F.join) ? F.join : 'round'; g.miterLimit = 3;
      if(stroke && isShape){
        drawShape(g, F.shS);
        g.lineWidth = 2 * F.shS; walk(g, (s, x, y) => { g.fillText(s, x, y); if(F.shS > 0) g.strokeText(s, x, y); });
      } else {
        g.lineWidth = 2 * grow;
        walk(g, (s, x, y) => { g.fillText(s, x, y); if(grow > 0) g.strokeText(s, x, y); });
      }
      g.restore();
    }
    // 2) 縁取り on its own layer: a ring 太さ wide that starts 間隔 away from the letters, shifted by 左右/上下, then 濃さ / ぼかし
    if(stroke){
      const pad = F.gap + F.stW + F.stBlur * 1.5 + Math.abs(F.stDX) + Math.abs(F.stDY) + fs * .3 + (isShape ? Math.max(L.w, L.h) * 1.4 + F.stW * 2 + F.gap * 2 : 0);
      const pts = [[-L.w/2 - pad, -L.h/2 - pad], [L.w/2 + pad, -L.h/2 - pad], [L.w/2 + pad, L.h/2 + pad], [-L.w/2 - pad, L.h/2 + pad]]
        .map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
      const cw = g.canvas.width, ch = g.canvas.height;
      let bx = Math.max(0, Math.floor(Math.min(...pts.map(p => p[0])))), by = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1]))));
      let ex = Math.min(cw, Math.ceil(Math.max(...pts.map(p => p[0])))), ey = Math.min(ch, Math.ceil(Math.max(...pts.map(p => p[1]))));
      if(F.join === 'band'){ bx = 0; by = 0; ex = cw; ey = ch; }   // 帯 runs across the whole cover
      if(ex > bx && ey > by){
        const layer = document.createElement('canvas'); layer.width = ex - bx; layer.height = ey - by;
        const lc = layer.getContext('2d');
        const [odx, ody] = dev(F.stDX, F.stDY);
        lc.setTransform(m.a, m.b, m.c, m.d, m.e - bx + odx, m.f - by + ody);
        lc.lineJoin = ['miter','round','bevel'].includes(F.join) ? F.join : 'round'; lc.miterLimit = 3;
        if(isShape){
          lc.fillStyle = lc.strokeStyle = rgba(t.scLink ? t.color : t.sc, 1);
          drawShape(lc, 0, true);
        } else {
          lc.strokeStyle = rgba(t.scLink ? t.color : t.sc, 1); lc.lineWidth = 2 * (F.gap + F.stW);
          walk(lc, (s, x, y) => lc.strokeText(s, x, y));
        }
        // 間隔: cut a gap around the letters (also inside a 板, so letters in the same colour stay readable)
        if(F.gap > 0 && !isLineShape){
          lc.globalCompositeOperation = 'destination-out';
          lc.lineWidth = 2 * F.gap; lc.fillStyle = '#000'; lc.strokeStyle = '#000';
          walk(lc, (s, x, y) => { lc.strokeText(s, x, y); lc.fillText(s, x, y); });
        }
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = op * F.stA;
        if(F.stBlur > 0){
          g.shadowColor = rgba(t.scLink ? t.color : t.sc, 1); g.shadowBlur = F.stBlur * k; g.shadowOffsetX = OFF; g.shadowOffsetY = 0;
          g.drawImage(layer, bx - OFF, by);
        } else g.drawImage(layer, bx, by);
        g.restore();
      }
    }
    // 2b) 板・線のときの文字の縁 (a plain outline hugging the letters, on top of the shape)
    if(stroke && isShape && t.ilOn !== false){
      g.save();
      g.globalAlpha = op; g.lineJoin = F.lj; g.miterLimit = 3;
      g.strokeStyle = rgba(t.ilLink ? t.color : (t.ilC || '#111214'), 1);
      g.lineWidth = 2 * (t.ilW == null ? 3 : t.ilW) / 100 * fs;
      walk(g, (s, x, y) => g.strokeText(s, x, y));
      g.restore();
    }
    // 3) the letters
    g.globalAlpha = op; g.fillStyle = t.color || '#FFFFFF';
    walk(g, (s, x, y) => g.fillText(s, x, y));
    g.restore();
  }
  function drawCoverTexts(g, cw, ch, p, seamF){
    if(noCoverText) return;
    const cut = noPrintSide(p);
    if(cut){ g.save(); g.beginPath(); if(cut === 'L') g.rect(seamF * cw, 0, cw, ch); else g.rect(0, 0, seamF * cw, ch); g.clip(); }
    decoOf(p).forEach(t => drawTextItem(g, t, 0, 0, cw, ch, seamF));
    if(cut) g.restore();
  }

  // ---------- 自分のフォント: TTF / OTF / WOFF files the person loads, kept in this browser (IndexedDB) ----------
  const myFonts = [];
  const fontDb = () => new Promise((res, rej) => {
    const q = indexedDB.open('mihiraki-fonts', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('fonts', { keyPath: 'name' });
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
  async function fontDbDo(mode, fn){
    try{
      const db = await fontDb();
      return await new Promise((res, rej) => { const tx = db.transaction('fonts', mode), r = fn(tx.objectStore('fonts')); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); });
    }catch(e){ return null; }
  }
  async function registerFont(name, data){
    const ff = new FontFace(name, data); await ff.load(); document.fonts.add(ff);
    if(!myFonts.includes(name)) myFonts.push(name);
  }
  function renderMyFonts(){
    const grid = $('tMyFontGrid'); if(!grid) return;
    grid.querySelectorAll('.tfont:not(.tfadd)').forEach(b => b.remove());
    const add = $('tMyFontAdd');
    myFonts.forEach(f => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tfont'; b.dataset.f = f;
      b.innerHTML = '<span class="fs"></span><small></small><span class="fdel" title="このフォントを削除" role="button" aria-label="このフォントを削除">✕</span>';
      b.querySelector('.fs').style.fontFamily = fontStack(f); b.querySelector('.fs').textContent = '写真集 あア Aa';
      b.querySelector('small').textContent = f;
      b.addEventListener('click', e => {
        if(e.target.classList.contains('fdel')){
          askYesNo('フォントを削除します', `「${f.replace(/[<>&]/g, '')}」をこのブラウザから削除しますか？<br>このフォントを使っている文字は、別のフォントで表示されます。`, async () => {
            await fontDbDo('readwrite', st => st.delete(f));
            myFonts.splice(myFonts.indexOf(f), 1); renderMyFonts(); tDraw(); renderAll();
          });
          return;
        }
        const t = tCur(); if(!t) return; t.font = f; tSync(); tChanged();
      });
      grid.insertBefore(b, add);
    });
    $('tMyFontCount').textContent = myFonts.length;
    const t = tCur(); if(t) document.querySelectorAll('#tFonts .tfont').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === t.font ? 'true' : 'false'));
  }
  async function addFontFiles(files){
    let ok = 0, ng = 0, last = '';
    for(const file of files){
      let name = file.name.replace(/\.(ttf|otf|woff2?|ttc)$/i, '').replace(/["'\\<>]/g, '').trim() || 'MyFont';
      if(FONT_GROUPS.some(g => g[2].includes(name))) name += ' (自分)';
      try{
        const data = await file.arrayBuffer();
        await registerFont(name, data);
        await fontDbDo('readwrite', st => st.put({ name, data }));
        ok++; last = name;
      }catch(e){ console.warn(e); ng++; }
    }
    renderMyFonts();
    if(last){ const t = tCur(); if(t){ t.font = last; tSync(); tChanged(); } $('tMyFontGrp').open = true; }
    status(ok ? `フォントを${ok}件読み込みました${ng ? `（${ng}件は読み込めませんでした）` : ''}。` : 'このファイルはフォントとして読み込めませんでした（TTF / OTF / WOFF を選んでください）。');
  }
  fontDbDo('readonly', st => st.getAll()).then(async recs => {
    for(const r of recs || []){ try{ await registerFont(r.name, r.data); }catch(e){} }
    renderMyFonts();
    if(myFonts.length && Object.values(decos).flat().some(t => myFonts.includes(t.font))){ if(typeof flipCache !== 'undefined') flipCache.clear(); renderAll(); }
  });

