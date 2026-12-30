  // ---------- spread viewer ----------
  const viewer = $('viewer'), vcv = $('vCv');
  // iPad・iPhone のブラウザは、ほかのタブやアプリに行っているあいだに、メモリを空けるため画面の絵（canvas）の中身を捨てることがある
  // （Google フォトのアルバムを開いて戻ったときなど、見開きが白くなる）。戻ってきたら描き直す（写真のデータはそのまま残っている）
  { let away = 0;
    const repaint = () => { renderAll(); if(!viewer.hidden) drawViewer(); };
    document.addEventListener('visibilitychange', () => {
      if(document.visibilityState === 'hidden'){ away = Date.now(); return; }
      if(away && Date.now() - away > 1000) repaint(); away = 0;
    });
    addEventListener('pageshow', e => { if(e.persisted) repaint(); });
  }
  let vList = [], vPos = 0;
  // プレビュー（拡大）の背景は「一覧書き出し仕様」の背景に合わせる
  function syncViewerBg(){ const bg = $('sheetBg').value; viewer.style.background = bg; viewer.classList.toggle('vlight', bg === '#FFFFFF'); }
  $('sheetBg').addEventListener('change', () => { if(!viewer.hidden){ syncViewerBg(); if(viewer.classList.contains('gridmode')) showGrid(); } });
  // プレビューは、できる端末（PC・Android・iPad）では全画面で表示する。iPhone は全画面の機能がないので今のまま
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  let vFs = false;
  function vFsEnter(){
    if(fsEl()) return;
    // ページ全体ではなく、プレビューの画面だけを全画面に（iPad で回転しても、いつも画面いっぱいになる）
    const d = viewer, rq = d.requestFullscreen || d.webkitRequestFullscreen;
    if(!rq) return;
    try{ vFs = true; const r = rq.call(d); if(r && r.catch) r.catch(() => { vFs = false; }); }catch(e){ vFs = false; }
  }
  function vFsExit(){
    if(!vFs) return; vFs = false;
    if(!fsEl()) return;
    const ex = document.exitFullscreen || document.webkitExitFullscreen;
    try{ const r = ex && ex.call(document); if(r && r.catch) r.catch(() => {}); }catch(e){}
  }
  // PC：Esc などで全画面が終わったら、プレビューも一緒に閉じる（Esc 1回で元の画面へ）
  // タッチの端末（iPad の下スワイプ、Android の戻る操作など）では、全画面が終わってもプレビューはそのまま
  // iPad の全画面は、上の時計・電池と左上の ✕ が残るので、そのぶんバーと見出しをずらす
  const IPAD = COARSE && navigator.maxTouchPoints > 1 && /iPad|Macintosh/.test(navigator.userAgent);
  const vFsChange = () => {
    viewer.classList.toggle('vfs', IPAD && fsEl() === viewer);
    viewer.classList.toggle('vfson', fsEl() === viewer);
    if(fsEl()){ vFsLost = false; return; }
    if(!vFs) return; vFs = false; if(!COARSE && !viewer.hidden) closeViewer(); else if(!viewer.hidden) vFsLost = true; };
  // iPad・スマホ：下へのスワイプなどで全画面が終わってしまったら、次のタップで全画面に戻す（［閉じる］は除く）
  let vFsLost = false;
  viewer.addEventListener('click', e => { if(!vFsLost || viewer.hidden || fsEl() || e.target.closest('#vClose')) return; vFsLost = false; vFsEnter(); }, true);
  // 全画面のあいだは、プレビューの上での指の動きをツール側で受け止める（iPad が「下へスワイプ＝全画面を終わる」と受け取りにくいように）。一覧の縦スクロールと、上のページ番号の横スライドは通す
  viewer.addEventListener('touchmove', e => { if(fsEl() !== viewer || e.target.closest('.vgrid, .vstrip')) return; if(e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('fullscreenchange', vFsChange);
  document.addEventListener('webkitfullscreenchange', vFsChange);
  function openViewer(startPair, grid){
    vList = allPairs().filter(p => sample || hasPhoto(p) || hasDeco(p) || hasBlank(p));
    syncViewerBg();
    if(!vList.length){ status('写真を入れるとプレビューできます。'); return; }
    vPos = Math.max(0, vList.indexOf(startPair ?? (vList.find(p => sample || hasPhoto(p)) ?? vList[0])));
    const strip = $('vStrip'); strip.innerHTML = '';
    vList.forEach((p, k) => {
      const b = document.createElement('button'); b.textContent = pairLabel(p);
      b.setAttribute('aria-label', `見開き ${p+1}`);
      b.addEventListener('click', () => { if(viewer.classList.contains('gridmode')){ setGrid(false); showSpread(k, true); } else showSpread(k); });
      strip.appendChild(b);
    });
    { const g = document.createElement('button'); g.className = 'vsgrid'; g.textContent = '一覧'; g.setAttribute('aria-label', '一覧で見る'); g.addEventListener('click', () => showGrid()); strip.appendChild(g); }
    viewer.hidden = false;
    vFsEnter();
    document.body.style.overflow = 'hidden';
    if(grid) showGrid(); else { setGrid(false); showSpread(vPos, true); }
    $('vClose').focus();
  }
  function setGrid(on){
    viewer.classList.toggle('gridmode', on);
    $('vGridBtn').textContent = on ? '見開き' : '一覧';   // the button always offers the other view
  }
  function showGrid(){
    setGrid(true);
    [...$('vStrip').children].forEach(b => b.setAttribute('aria-current', b.classList.contains('vsgrid') ? 'true' : 'false'));
    $('vTitle').innerHTML = `一覧<small>${vList.length}組</small>`;
    const box = $('vGrid'); box.innerHTML = '';
    // できるだけ1画面に収める：画面の広さと見開きの縦横比から、全部が入るいちばん大きい並べ方を選ぶ
    //（小さくなりすぎるときだけ、決まった大きさで縦にスクロール）
    const bg = $('sheetBg').value, light = bg === '#FFFFFF';
    box.classList.add('fit');
    const asp = (() => { const t = document.createElement('canvas'); compose(vList[0], t, 200); return t.width && t.height ? t.width / t.height : 1.5; })();
    const cs = getComputedStyle(box), W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), GX = 16, GY = 6, LH = 19, n = vList.length;
    let cols = 1, iw = 0;
    for(let c = 1; c <= n; c++){
      const r = Math.ceil(n / c), w = Math.min((W - GX * (c - 1)) / c, ((H - GY * (r - 1)) / r - LH) * asp);
      if(w > iw){ iw = w; cols = c; }
    }
    const MIN = 110;   // これより小さくなるときだけ縦スクロール（端末を問わず同じ）
    if(iw < MIN){ cols = Math.max(1, Math.floor((W + GX) / (MIN + GX))); iw = Math.min(MIN * 1.6, (W - GX * (cols - 1)) / cols); box.style.alignContent = 'start'; }
    else box.style.alignContent = '';
    iw = Math.floor(iw);
    box.style.gridTemplateColumns = `repeat(${cols}, ${iw}px)`;
    box.style.background = bg;
    box.classList.toggle('light', light);
    const res = Math.min(1600, Math.round(iw * Math.min(2, window.devicePixelRatio || 1)));
    vList.forEach((p, k) => {
      const b = document.createElement('button'); b.className = 'vitem'; b.type = 'button';
      b.setAttribute('aria-label', `見開き ${p+1} を大きく表示`);
      const c = document.createElement('canvas');
      compose(p, c, res);
      // ページ番号は、それぞれのページの真ん中に
      const lbl = document.createElement('span'); lbl.className = 'vpno';
      const sm = pageSeam(p);
      [[p*2, sm / 2], [p*2 + 1, sm + (1 - sm) / 2]].forEach(([i, x]) => { const t = pageNo(i); if(!t) return; const e = document.createElement('i'); e.textContent = t; e.style.left = (x * 100) + '%'; lbl.appendChild(e); });
      b.append(c, lbl);
      b.addEventListener('click', () => { setGrid(false); showSpread(k, true); });
      box.appendChild(b);
    });
    const cur = box.children[vPos]; if(cur) cur.focus({preventScroll:false});
  }
  $('vGridBtn').addEventListener('click', () => { if(viewer.classList.contains('gridmode')){ setGrid(false); showSpread(vPos, true); } else showGrid(); });
  function closeViewer(){ if(typeof vzReset === 'function') vzReset(false);
    // the spread shown last in the preview becomes the one 'last opened' (ページ follows it too)
    if(vList && vList[vPos] != null){ lastPair = vList[vPos]; if(viewMode === 'page'){ const k = allPairs().indexOf(lastPair); if(k >= 0){ pagePos = k; renderAll(); } } }
    vFsLost = false; vFsExit(); endFlip(); showSpread.last = undefined; viewer.hidden = true; document.body.style.overflow = ''; $('openViewer').focus(); }
  function drawViewer(){
    warmNeighbours();
    const p = vList[vPos];
    const st = $('vStage');
    fitCompose(p, vcv, st);
  }
  function showSpread(k, instant){
    if(k === vList.length && !viewer.classList.contains('gridmode')){ showGrid(); return; }   // 最後の見開きの次は一覧
    if(k < 0 || k >= vList.length) return;
    if(typeof vzReset === 'function' && vz.s > 1) vzReset(false);
    vPos = k;
    const p = vList[k];
    $('vTitle').innerHTML = `見開き<small>${k+1} / ${vList.length}</small>`;
    $('vPrev').disabled = k === 0; $('vNext').disabled = false;   // 最後の見開きからも［›］で一覧へ
    [...$('vStrip').children].forEach((b,i) => b.setAttribute('aria-current', i === k ? 'true' : 'false'));
    { const cb = $('vStrip').children[k]; if(cb && matchMedia('(pointer:coarse)').matches){ const st = $('vStrip'); st.scrollTo({ left: cb.offsetLeft - (st.clientWidth - cb.offsetWidth) / 2, behavior: 'smooth' }); } }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const prevK = showSpread.last ?? k, dir = Math.sign(k - prevK);
    showSpread.last = k;
    if(instant || reduce || !dir || !vcv.width){ endFlip(); drawViewer(); return; }
    pageFlip(dir, vList[prevK]);
  }

  // ---------- page turn ----------
  let flipEl = null, flipTimer = 0;
  let flipRaf = 0, flipNeedsDraw = false, flipReady = null;
  // the spreads next to the one on screen are prepared in advance, so a turn can start at once
  const flipCache = new Map(); let cacheT = 0;
  function boxKey(){ const [w,h] = contentBox($('vStage')); return Math.round(w) + 'x' + Math.round(h) + '@' + (window.devicePixelRatio || 1); }
  // put a ready-made canvas on screen without drawing the spread again
  function showReady(d){
    vcv.width = d.width; vcv.height = d.height;
    vcv.getContext('2d').drawImage(d, 0, 0);
    vcv.style.width = d.style.width; vcv.style.height = d.style.height;
    vcv.style.imageRendering = d.style.imageRendering;
  }
  function warmNeighbours(){
    clearTimeout(cacheT);
    cacheT = setTimeout(() => {
      if(viewer.hidden || !vcv.width) return;
      const want = boxKey();
      const keep = new Set();
      [vPos + 1, vPos - 1].forEach(k => {
        if(k < 0 || k >= vList.length) return;
        const p = vList[k]; keep.add(p);
        const c = flipCache.get(p);
        if(c && c._w === want) return;
        const d = document.createElement('canvas'); d._display = true;
        fitCompose(p, d, $('vStage')); d._w = want; flipCache.set(p, d);
      });
      [...flipCache.keys()].forEach(p => { if(!keep.has(p)) flipCache.delete(p); });
    }, 120);
  }
  function endFlip(){
    clearTimeout(flipTimer); cancelAnimationFrame(flipRaf);
    if(flipEl && !flipNeedsDraw) warmNeighbours();
    if(flipNeedsDraw){
      flipNeedsDraw = false;
      if(flipReady){ showReady(flipReady); flipReady = null; warmNeighbours(); }   // same pixels the page landed with
      else drawViewer();
    }
    if(flipEl){ flipEl.remove(); flipEl = null; }
    vcv.style.visibility = '';
  }
  function copyCanvas(c){ const d = document.createElement('canvas'); d.width = c.width; d.height = c.height; d.getContext('2d').drawImage(c, 0, 0); return d; }
  // a piece of a spread [x0,x1) (in canvas pixels) as its own canvas, shown at css size
  function piece(src, x0, x1, k){
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(x1 - x0)); c.height = src.height;
    c.getContext('2d').drawImage(src, x0, 0, c.width, src.height, 0, 0, c.width, src.height);
    c.style.cssText = `position:absolute;top:0;width:${c.width*k}px;height:${src.height*k}px;display:block`;
    return c;
  }
  // the turning page is cut into narrow strips hinged to each other, so it bends like paper while it turns
  const FLIP_MS = 980, FLIP_STRIPS = 12, LAND = .93;
  function slice(src, x0, x1, k, w){
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(x1 - x0)); c.height = src.height;
    c.getContext('2d').drawImage(src, Math.max(0, x0), 0, c.width, src.height, 0, 0, c.width, src.height);
    c.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:100%;display:block`;
    return c;
  }
  // lighter copy for the animation only (about 1.25 pixels per screen pixel)
  function copyScaled(c, cssW){
    const f = Math.min(1, (cssW * 1.25) / c.width);
    const d = document.createElement('canvas');
    d.width = Math.max(1, Math.round(c.width * f)); d.height = Math.max(1, Math.round(c.height * f));
    const g = d.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, d.width, d.height);
    return d;
  }
  // one smooth curve for the whole turn: gentle start, long glide, soft landing
  // like a hand: the corner is picked up gently, the page then swings over and settles softly
  function bezier(x1, y1, x2, y2){
    const cx = 3*x1, bx = 3*(x2-x1) - cx, ax = 1 - cx - bx, cy = 3*y1, by = 3*(y2-y1) - cy, ay = 1 - cy - by;
    const X = t => ((ax*t + bx)*t + cx)*t, Y = t => ((ay*t + by)*t + cy)*t, dX = t => (3*ax*t + 2*bx)*t + cx;
    return x => { let t = x; for(let i=0;i<6;i++){ const d = dX(t); if(Math.abs(d) < 1e-6) break; t -= (X(t) - x) / d; } return Y(Math.min(1, Math.max(0, t))); };
  }
  const turnEase = bezier(.5, .05, .22, 1);
  function sliceExact(src, x0, x1, kk, sw){
    const pad = 1 / kk, a = x0 - pad, b = x1 + pad;
    const c = document.createElement('canvas');
    const sx = Math.max(0, a), ex = Math.min(src.width, b);
    c.width = Math.max(1, Math.round((b - a))); c.height = src.height;
    c.getContext('2d').drawImage(src, sx, 0, ex - sx, src.height, (sx - a), 0, ex - sx, src.height);
    c.style.cssText = `position:absolute;left:0;top:0;width:${sw + 2}px;height:100%;display:block`;
    return c;
  }
  function pageFlip(dir, prevPair){
    endFlip();
    const cr = vcv.getBoundingClientRect(), pr = vcv.parentElement.getBoundingClientRect();
    const cssW = cr.width;
    const oldC = copyScaled(vcv, cssW);
    const oldSeam = (pairUI[prevPair] || {}).seam || .5;
    // quick, lighter render of the next spread for the animation; the sharp one is drawn after landing
    let newC = flipCache.get(vList[vPos]);
    if(newC && newC._w === boxKey()){ flipReady = newC; }
    else { newC = document.createElement('canvas'); compose(vList[vPos], newC, Math.round(cssW * 1.25)); flipReady = null; }
    flipNeedsDraw = true;
    const newSeam = (pairUI[vList[vPos]] || {}).seam || .5;
    // each copy has its own scale to screen pixels (the old one comes from the screen, the new one is pre-rendered)
    const kO = cssW / oldC.width, kN = cssW / newC.width;
    const W = cssW, H = cr.height;
    const so = oldC.width * oldSeam, sn = newC.width * newSeam;   // seam in each copy's own pixels
    const soC = so * kO, snC = sn * kN;                          // seam in screen pixels
    const wrap = document.createElement('div');
    wrap.className = 'flipwrap';
    // exact (sub-pixel) position of the canvas, so nothing shifts when the finished page is put back
    wrap.style.cssText = `left:${cr.left - pr.left - vcv.parentElement.clientLeft}px;top:${cr.top - pr.top - vcv.parentElement.clientTop}px;width:${W}px;height:${H}px`;
    const fwd = dir > 0;
    const baseL = fwd ? piece(oldC, 0, so, kO) : piece(newC, 0, sn, kN);
    const baseR = fwd ? piece(newC, sn, newC.width, kN) : piece(oldC, so, oldC.width, kO);
    baseL.style.left = '0px'; baseR.style.left = (fwd ? snC : soC) + 'px';
    [baseL, baseR].forEach(c => { c.style.height = H + 'px'; });
    const under = document.createElement('div'); under.className = 'undershade ' + (fwd ? 'l' : 'r');
    under.style.left = (fwd ? 0 : soC) + 'px'; under.style.width = (fwd ? soC : W - soC) + 'px';
    const cast = document.createElement('div'); cast.className = 'castshade ' + (fwd ? 'r' : 'l');
    cast.style.left = (fwd ? snC : 0) + 'px'; cast.style.width = (fwd ? W - snC : snC) + 'px';
    wrap.append(baseL, baseR, under, cast);
    const leafW = fwd ? W - soC : soC;
    // スマホ・タブレット（iPhone・iPad のブラウザ）は、細い短冊を重ねた3Dがすき間やちらつきになるので、1枚の紙としてめくる
    const n = COARSE ? 1 : FLIP_STRIPS;
    // whole-pixel strip widths: nested layers are snapped to pixels, so fractional widths add up to a visible shift
    const base = Math.floor(leafW / n), ws = Array(n).fill(base);
    ws[n-1] = leafW - base * (n - 1);
    const leaf = document.createElement('div');
    leaf.className = 'leaf';
    leaf.style.cssText = `left:${fwd ? soC : 0}px;width:${leafW}px;transform-origin:${fwd ? 'left' : 'right'} center`;
    wrap.appendChild(leaf);
    let parent = leaf, ci = 0; const strips = [], shFs = [], shBs = [];
    for(let i=0;i<n;i++){
      const sw = ws[i];
      const st = document.createElement('div');
      st.className = 'strip';
      st.style.width = sw + 'px';
      st.style.transformOrigin = (fwd ? 'left' : 'right') + ' center';
      st.style[fwd ? 'left' : 'right'] = (i === 0 ? 0 : ws[i-1]) + 'px';
      // this strip covers [ci, ci+sw] css px measured outward from the spine
      const oPx = sw / kO, nPx = sw / kN;
      const fx0 = fwd ? so + ci / kO : so - (ci + sw) / kO;
      const bx0 = fwd ? sn - (ci + sw) / kN : sn + ci / kN;
      ci += sw;
      const front = document.createElement('div'); front.className = 'face';
      const back = document.createElement('div'); back.className = 'face back';
      front.appendChild(sliceExact(oldC, fx0, fx0 + oPx, kO, sw));
      back.appendChild(sliceExact(newC, bx0, bx0 + nPx, kN, sw));
      const shF = document.createElement('div'), shB = document.createElement('div');
      shF.className = 'shade'; shB.className = 'shade';
      const t0 = i / n, t1 = (i + 1) / n, dirTo = fwd ? 'to right' : 'to left';
      const fa = t => (.06 + .34*(1-t)*(1-t)).toFixed(3), ba = t => (.08 + .4*t).toFixed(3);
      shF.style.background = `linear-gradient(${dirTo}, rgba(0,0,0,${fa(t0)}), rgba(0,0,0,${fa(t1)}))`;
      shB.style.background = `linear-gradient(${fwd ? 'to left' : 'to right'}, rgba(0,0,0,${ba(t0)}), rgba(0,0,0,${ba(t1)}))`;
      front.appendChild(shF); back.appendChild(shB);
      st.append(front, back);
      parent.appendChild(st); parent = st;
      strips.push(st); shFs.push(shF); shBs.push(shB);
    }
    vcv.parentElement.appendChild(wrap);
    flipEl = wrap;
    vcv.style.visibility = 'hidden';
    // when the finished spread is ready, put it on the (hidden) canvas now and dissolve into it at the very end
    const blend = !!flipReady;
    if(blend){ showReady(flipReady); flipReady = null; flipNeedsDraw = false; }
    const sg = fwd ? -1 : 1;
    // 見開きによって全体の大きさが少し違う（写真の比率・表紙など）。めくりながら次の見開きの大きさへ少しずつ合わせて、
    // めくり終わりに本の外側の影がカクッと動かないようにする（中心は同じなので、真ん中を基準に縮める・広げる）
    let sx = 1, sy = 1;
    { const st = getComputedStyle(vcv.parentElement), bw = pr.width - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) - vcv.parentElement.clientLeft * 2,
        bh = pr.height - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) - vcv.parentElement.clientTop * 2, a = newC.width / newC.height;
      if(bw > 0 && bh > 0 && a > 0){ const nw = Math.min(bw, bh * a), nh = nw / a; sx = nw / W; sy = nh / H; }
      if(!(sx > .5 && sx < 2 && sy > .5 && sy < 2) || (Math.abs(sx - 1) < .002 && Math.abs(sy - 1) < .002)){ sx = 1; sy = 1; } }
    if(sx !== 1 || sy !== 1) wrap.style.transformOrigin = '50% 50%';
    let start = 0;
    const frame = now => {
      if(!start) start = now;
      const p = Math.min(1, (now - start) / FLIP_MS);
      const e = p >= LAND ? 1 : turnEase(p / LAND);
      const air = Math.sin(Math.PI * e);                 // 0 on the page, 1 standing up
      leaf.style.transform = `rotateY(${sg * 180 * e}deg)`;
      if(sx !== 1 || sy !== 1){ const k = e * e * (3 - 2 * e); wrap.style.transform = `scale(${(1 + (sx - 1) * k).toFixed(5)},${(1 + (sy - 1) * k).toFixed(5)})`; }
      // the free edge leads while lifting and trails a little as it lands
      // at the start the free edge is lifted and curls up before the page really swings
      const pick = Math.sin(Math.PI * Math.min(1, p / .38)) * (1 - e);
      const lead = air * (1.15 - 1.3 * e) + .55 * pick;
      for(let i=1;i<n;i++) strips[i].style.transform = `rotateY(${sg * (3.4 + i * 1.15) * lead}deg)`;
      const fo = Math.min(1, e * 1.8).toFixed(3), bo = (1 - e).toFixed(3);
      for(let i=0;i<n;i++){ shFs[i].style.opacity = fo; shBs[i].style.opacity = bo; }
      // the page it is about to cover only darkens once the turning page is over it, then clears as it lands
      under.style.opacity = (e < .5 ? 0 : .45 * Math.sin(Math.PI * (e - .5) / .5)).toFixed(3);
      cast.style.opacity = (.55 * air * (e > .5 ? 1 : e * 2)).toFixed(3);
      if(e === 1){
        // the page has landed flat and stopped; now dissolve quietly into the finished canvas
        leaf.style.transform = `rotateY(${sg * 180}deg)`;
        for(let i=1;i<n;i++) strips[i].style.transform = 'none';
        if(blend){
          vcv.style.visibility = ''; wrap.style.boxShadow = 'none';   // 下の完成した絵の影と重ねない（影の濃さを一定に）
          const q = Math.min(1, (p - LAND) / (1 - LAND)), sm = q * q * (3 - 2 * q);
          wrap.style.opacity = (1 - sm).toFixed(3);
        }
      }
      if(p < 1) flipRaf = requestAnimationFrame(frame); else endFlip();
    };
    // let the layers settle for one frame, then start the clock on the next
    flipRaf = requestAnimationFrame(frame);
    flipTimer = setTimeout(endFlip, FLIP_MS + 400);
  }


  $('openViewer').addEventListener('click', () => openViewer());
  $('vClose').addEventListener('click', closeViewer);
  $('vPrev').addEventListener('click', () => showSpread(vPos - 1));
  // 一覧から最後の見開きへ戻る（［‹］・← キー・右へのスワイプ）
  function vGridBack(){ setGrid(false); showSpread(vList.length - 1, true); }
  $('vGridPrev').addEventListener('click', vGridBack);
  { let gx = null, gy = 0; const g = $('vGrid');
    g.addEventListener('pointerdown', e => { gx = e.clientX; gy = e.clientY; });
    g.addEventListener('pointerup', e => { if(gx === null) return; const dx = e.clientX - gx, dy = e.clientY - gy; gx = null; if(dx > 60 && Math.abs(dx) > Math.abs(dy) * 1.5){ e.preventDefault(); g._sw = true; setTimeout(() => { g._sw = false; }, 400); vGridBack(); } });
    document.addEventListener('click', e => { if(g._sw){ e.stopPropagation(); e.preventDefault(); } }, true);
    $('vStage').addEventListener('pointerup', e => { if(g._sw){ e.stopImmediatePropagation(); swipeX = null; } }, true);   // スワイプのあとの「押した」は無視
    g.addEventListener('pointercancel', () => { gx = null; }); }
  $('vNext').addEventListener('click', () => showSpread(vPos + 1));
  document.addEventListener('keydown', e => {
    if(viewer.hidden) return;
    if(e.key === 'Escape') closeViewer();
    else if(viewer.classList.contains('gridmode')){ if(e.key === 'ArrowLeft') vGridBack(); return; }   // 一覧で ← は最後の見開きへ
    else if(e.key === 'ArrowLeft') showSpread(vPos - 1);
    else if(e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); showSpread(vPos + 1); }
  });
  // ---------- プレビューの拡大（スマホ・タブレット：2本指でピンチ、2回タップで拡大／元に戻す） ----------
  let vTapT = 0;
  const vz = { s: 1, x: 0, y: 0 }, vpts = new Map(); let vpinch = null, vpan = null, vzUsed = false, vzHiT = 0, vLastTap = 0;
  const vzApply = () => { vcv.style.transform = vz.s === 1 ? '' : `translate(${vz.x}px,${vz.y}px) scale(${vz.s})`; vcv.style.transformOrigin = 'center center'; viewer.classList.toggle('vzoomed', vz.s > 1); };
  const vzClamp = () => {
    const w = vcv.offsetWidth, h = vcv.offsetHeight, st = $('vStage'), bw = st.clientWidth, bh = st.clientHeight;
    const mx = Math.max(0, (w * vz.s - bw) / 2 + 20), my = Math.max(0, (h * vz.s - bh) / 2 + 20);
    vz.x = Math.max(-mx, Math.min(mx, vz.x)); vz.y = Math.max(-my, Math.min(my, vz.y));
  };
  // 拡大したあとは、その大きさで描き直してくっきり見せる
  const vzSharpen = () => {
    clearTimeout(vzHiT);
    vzHiT = setTimeout(() => {
      if(viewer.hidden || vz.s <= 1.05) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1), cssW = vcv.offsetWidth, cssH = vcv.offsetHeight;
      const want = Math.min(4800, Math.round(Math.max(cssW, cssH) * vz.s * dpr));
      if(Math.max(vcv.width, vcv.height) >= want * 0.95) return;
      const d = document.createElement('canvas'); d._display = true; compose(vList[vPos], d, want);
      vcv.width = d.width; vcv.height = d.height; vcv.getContext('2d').drawImage(d, 0, 0);
      vcv.style.width = cssW + 'px'; vcv.style.height = cssH + 'px'; vcv.style.imageRendering = 'auto';
    }, 180);
  };
  function vzReset(redraw){ const was = vz.s > 1; vz.s = 1; vz.x = 0; vz.y = 0; vzApply(); clearTimeout(vzHiT); if(redraw && was && !viewer.hidden) drawViewer(); }
  const vzTo = (s, cx, cy) => {   // cx, cy: 画面上の指の位置を中心に拡大
    const r = $('vStage').getBoundingClientRect(), px = cx - (r.left + r.width / 2), py = cy - (r.top + r.height / 2);
    const k = s / vz.s; vz.x = px - (px - vz.x) * k; vz.y = py - (py - vz.y) * k; vz.s = s; vzClamp(); vzApply();
  };
  $('vStage').addEventListener('pointerdown', e => {
    if(e.pointerType !== 'touch' || e.target.closest('.varrow')) return;
    vpts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if(vpts.size === 2){ const [a, b] = [...vpts.values()]; vpinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: vz.s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, x: vz.x, y: vz.y }; vpan = null; vzUsed = true; }
    else if(vpts.size === 1 && vz.s > 1){ vpan = { x: e.clientX, y: e.clientY, ox: vz.x, oy: vz.y }; }
  });
  $('vStage').addEventListener('pointermove', e => {
    if(!vpts.has(e.pointerId)) return;
    vpts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if(vpinch && vpts.size >= 2){
      const [a, b] = [...vpts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const ns = Math.max(1, Math.min(5, vpinch.s * d / Math.max(1, vpinch.d)));
      const r = $('vStage').getBoundingClientRect(), px = vpinch.mx - (r.left + r.width / 2), py = vpinch.my - (r.top + r.height / 2), k = ns / vpinch.s;
      vz.s = ns; vz.x = px - (px - vpinch.x) * k + (mx - vpinch.mx); vz.y = py - (py - vpinch.y) * k + (my - vpinch.my); vzClamp(); vzApply();
    } else if(vpan){ vz.x = vpan.ox + e.clientX - vpan.x; vz.y = vpan.oy + e.clientY - vpan.y; vzClamp(); vzApply(); vzUsed = true; }
  });
  const vzEnd = e => {
    if(!vpts.has(e.pointerId)) return;
    vpts.delete(e.pointerId);
    if(vpts.size < 2 && vpinch){ vpinch = null; if(vz.s < 1.05) vzReset(true); else vzSharpen();
      if(vpts.size === 1 && vz.s > 1){ const [a] = [...vpts.values()]; vpan = { x: a.x, y: a.y, ox: vz.x, oy: vz.y }; } }
    if(vpts.size === 0){ vpan = null; setTimeout(() => { vzUsed = false; }, 0); }
  };
  $('vStage').addEventListener('pointerup', vzEnd); $('vStage').addEventListener('pointercancel', vzEnd);
  let swipeX = null;
  let vTap0 = null;
  $('vStage').addEventListener('pointerdown', e => { if(e.target.closest('.varrow')) return; vTap0 = vpts.size > 1 ? null : { x: e.clientX, y: e.clientY }; swipeX = (vz.s > 1 || vpts.size > 1) ? null : e.clientX; });
  $('vStage').addEventListener('pointerup', e => {
    if(e.pointerType === 'touch'){
      // 2回タップ：拡大 ⇄ 元の大きさ
      const now = Date.now(), still = vTap0 && Math.hypot(e.clientX - vTap0.x, e.clientY - vTap0.y) < 10 && !e.target.closest('.varrow') && !vpinch; vTap0 = null;
      if(still && now - vLastTap < 320){ vLastTap = 0; swipeX = null; clearTimeout(vTapT); if(vz.s > 1) vzReset(true); else { vzTo(2.5, e.clientX, e.clientY); vzSharpen(); } return; }
      if(vz.s > 1 || vzUsed){ if(still) vLastTap = now; swipeX = null; return; }
      if(swipeX !== null && still){
        // 1回だけのタップは、2回目が来ないのを待ってから見開きをめくる
        vLastTap = now; const x = e.clientX; swipeX = null; clearTimeout(vTapT);
        vTapT = setTimeout(() => { const r = $('vStage').getBoundingClientRect(); showSpread(vPos + (x >= r.left + r.width/2 ? 1 : -1)); }, 300);
        return;
      }
    }
    if(swipeX === null) return;
    const dx = e.clientX - swipeX; swipeX = null;
    if(Math.abs(dx) > 50) showSpread(vPos + (dx < 0 ? 1 : -1));
    else if(Math.abs(dx) < 8 && !e.target.closest('.varrow')){
      // a plain click: right half → next spread, left half → previous (like turning a page)
      const r = $('vStage').getBoundingClientRect();
      showSpread(vPos + (e.clientX >= r.left + r.width/2 ? 1 : -1));
    }
  });
  window.addEventListener('resize', () => { if(!viewer.hidden && !viewer.classList.contains('gridmode')){ endFlip(); drawViewer(); } });
  { let gt = 0; window.addEventListener('resize', () => { if(viewer.hidden || !viewer.classList.contains('gridmode')) return; clearTimeout(gt); gt = setTimeout(showGrid, 200); }); }   // 一覧は、画面の大きさが変わったら並べ直す

