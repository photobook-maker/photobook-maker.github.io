  // ----- editor -----
  const tm = $('textModal'), tcv = $('tCv');
  let tSel = -1, tBase = null, tGeo = null, tDrag = null, tRenderT = 0;
  const tCur = () => coverTexts[tSel] || null;
  // 複数選択: the current item (tCur) plus these (Shift / Ctrl / ⌘ + click)
  let tExtra = new Set();
  const tSelAll = () => { const c = tCur(); [...tExtra].forEach(x => { if(x === c || !coverTexts.includes(x) || !hasBody(x)) tExtra.delete(x); }); return c ? [c, ...tExtra] : [...tExtra]; };
  // グループ: items sharing t.grp are picked and moved together (Alt / Option + click picks just one)
  const grpOf = t => (t && t.grp && coverTexts.filter(x => x.grp === t.grp)) || (t ? [t] : []);
  function tToggle(i, single){
    const t = coverTexts[i]; if(!t) return;
    const mates = single ? [] : grpOf(t).filter(x => x !== t);
    if(mates.length){
      const all = [t, ...mates], cur = tCur(), on = all.every(x => x === cur || tExtra.has(x));
      if(on){ all.forEach(x => tExtra.delete(x)); if(all.includes(cur)){ const nx = [...tExtra][0]; tSel = nx ? coverTexts.indexOf(nx) : -1; if(nx) tExtra.delete(nx); } }
      else { if(cur) tExtra.add(cur); mates.forEach(x => tExtra.add(x)); tExtra.delete(t); tSel = i; }
      tResnap(); tSync(); tDraw(); openFontGroup(); return;
    }
    const c = tCur();
    if(!c){ tSel = i; }
    else if(t === c){ const nx = [...tExtra][0]; if(nx){ tExtra.delete(nx); tSel = coverTexts.indexOf(nx); } }
    else if(tExtra.has(t)) tExtra.delete(t);
    else { tExtra.add(c); tSel = i; }
    tResnap(); tSync(); tDraw(); openFontGroup();
  }
  function newText(){
    const g = coverGeom || { W: 2, wa: 1, gapPx: 0, wb: 1 };
    return { text: 'PHOTO BOOK', font: 'Zen Kaku Gothic New', size: 7, color: '#FFFFFF', op: 1,
      x: (g.wa + g.gapPx + g.wb / 2) / g.W, y: .22, rot: 0, ls: 12, lh: 1.25, align: 'center',
      vert: false, spill: false, shadow: false, shC: '#000000', shA: 55, shB: 18, shS: 0, shX: 2.5, shY: 4.5, strokeOn: false, stroke: 3, stA: 100, stB: 0, stG: 0, stX: 0, stY: 0, stLJ: 'round', stShape: '', sc: '#000000' };
  }
  function tBuildBase(){
    const box = $('tStage'), narrowBox = matchMedia('(max-width:820px)').matches && !(COARSE && matchMedia('(orientation:landscape)').matches);
    box.style.height = '';   // いったん上限の高さで測り、（縦向きのせまい画面では）あとで写真の高さにぴったり合わせる。向きを変えたときに前の高さが残らないように、いつも外す
    const [bw, bh] = contentBox(box);
    if(bw < 20 || bh < 20) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const off = document.createElement('canvas');
    noCoverText = true; noGrid = true; let r; try{ r = compose(tPair, off, 1800); } finally { noCoverText = false; noGrid = false; }
    coverGeom = r;
    // narrow margins (just room for the page buttons above and the ‹ › at the sides) so the spread shows as large as it can
    // せまい画面では ‹ › を写真の上に小さく重ねるので、左右の余白はわずかに
    // 横向き（スマホ・タブレット）：「〇ページを調整」は ‹ › の上に縦書きで置くので、写真の上の余白はいらない
    // パソコン（広い画面）も、スマホ・タブレットの横向きと同じく、縦書きボタンを ‹ › の上に
    const tVert = COARSE ? matchMedia('(orientation:landscape)').matches : bw >= 640; $('tStage').classList.toggle('tvert', tVert); $('tStage').classList.toggle('tbig', tVert && !COARSE);
    const narrow = bw < 640, ar = off.width / off.height, PT = tVert ? 2 : 34, PB = tVert ? 2 : narrow ? 4 : 8,
      // 横向きは高さいっぱいの大きさを優先。横に余りがあればそこに ‹ › と縦書きボタンを置き、なければ写真の端に重ねる
      PX = tVert ? (COARSE ? 44 : 56) : narrow ? 10 : 58;   // 横向き：‹ › と縦書きの「〇ページを調整」は写真の外の左右に置く
    // パソコン：写真が高さいっぱいで左右に余りが出るときは、その分を右の調整欄に回す（330〜440px）
    if(!COARSE && !narrowBox){
      const lay = box.closest('.tsheet') || box.closest('.tlayout'), cur = parseFloat(getComputedStyle(lay).getPropertyValue('--tpw')) || 330;
      const bw0 = bw + (cur - 330), cw0 = Math.min(bw0 - 2*PX, (bh - PT - PB) * ar) + 2*PX, want = Math.round(Math.max(330, Math.min(440, 330 + (bw0 - cw0) - 24)));
      if(Math.abs(want - cur) > 2){ lay.style.setProperty('--tpw', want + 'px'); requestAnimationFrame(() => { tBuildBase(); tDraw(); }); return; }
    }
    let sw = Math.max(40, Math.min(bw - 2*PX, (bh - PT - PB) * ar)), sh = sw / ar;
    const cw = sw + 2*PX, ch = sh + PT + PB;
    tcv.style.width = cw + 'px'; tcv.style.height = ch + 'px';
    if(narrowBox){ const cs = getComputedStyle(box); box.style.height = Math.ceil(ch + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)) + 'px'; }
    tcv.width = Math.round(cw * dpr); tcv.height = Math.round(ch * dpr);
    tGeo = { dpr, ox: PX * dpr, oy: PT * dpr, sw: sw * dpr, sh: sh * dpr };
    tBase = off;
  }
  // box of an item on the editor canvas: centre, size, angle, plus the two handle positions
  function tBox(t){
    const g = tcv.getContext('2d'), { ox, oy, sw, sh, dpr } = tGeo;
    g.save(); const L = textLayout(g, t, sh); g.restore();
    const pad = 6 * dpr, a = (t.rot || 0) * Math.PI / 180, cx = ox + t.x * sw, cy = oy + t.y * sh;
    const w = L.w * (t.sx || 100) / 100 + pad * 2, h = L.h * (t.sy || 100) / 100 + pad * 2;
    const toCanvas = (lx, ly) => [cx + lx * Math.cos(a) - ly * Math.sin(a), cy + lx * Math.sin(a) + ly * Math.cos(a)];
    const corners = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx, sy]) => ({ sx, sy, p: toCanvas(sx * w/2, sy * h/2) }));
    // pointer → box-local coordinates (unrotated, origin at the centre)
    const toLocal = (px, py) => { const dx = px - cx, dy = py - cy; return [dx * Math.cos(-a) - dy * Math.sin(-a), dx * Math.sin(-a) + dy * Math.cos(-a)]; };
    return { cx, cy, w, h, a, toCanvas, toLocal, corners, scale: toCanvas(w/2, h/2), rotH: toCanvas(0, -h/2 - 24 * dpr), top: toCanvas(0, -h/2) };
  }
  // 写真の背景（写真の調整・装飾で共通）。明るいテーマかどうかで線や文字の色を変える
  function stageCol(){
    const c = (getComputedStyle(document.documentElement).getPropertyValue('--stage2') || '#E7E6E2').trim();
    const m = /^#([0-9a-f]{6})$/i.exec(c), n = m ? parseInt(m[1], 16) : 0xE7E6E2;
    const light = ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) > 140;
    $('tStage') && $('tStage').classList.toggle('light', light);
    return { c: m ? c : '#E7E6E2', light };
  }
  function tDraw(){
    if(!tBase || !tGeo) return;
    const g = tcv.getContext('2d'), { ox, oy, sw, sh, dpr } = tGeo, W = tcv.width, H = tcv.height, G = coverGeom;
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,W,H);
    const SC = stageCol(), LT = SC.light;
    g.fillStyle = SC.c; g.fillRect(0,0,W,H);
    g.imageSmoothingQuality = 'high'; g.drawImage(tBase, ox, oy, sw, sh);
    coverTexts.forEach(t => drawTextItem(g, t, ox, oy, sw, sh, (G.wa + G.gapPx / 2) / G.W));
    // whatever lies outside the cover is cut off in the PDF: show it dimmed
    g.fillStyle = LT ? SC.c + 'C4' : 'rgba(32,33,36,.74)';
    g.fillRect(0,0,W,oy); g.fillRect(0,oy+sh,W,H-oy-sh); g.fillRect(0,oy,ox,sh); g.fillRect(ox+sw,oy,W-ox-sw,sh);
    g.strokeStyle = LT ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.35)'; g.lineWidth = dpr; g.strokeRect(ox+.5, oy+.5, sw-1, sh-1);
    const sx = ox + (G.wa + G.gapPx / 2) / G.W * sw;
    g.save(); g.setLineDash([6*dpr, 5*dpr]); g.strokeStyle = LT ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.6)'; g.beginPath(); g.moveTo(sx, oy - 10*dpr); g.lineTo(sx, oy + sh + 10*dpr); g.stroke(); g.restore();
    g.fillStyle = LT ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.8)'; g.font = `${12*dpr}px "Zen Kaku Gothic New", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'bottom';
    const pn = i => isCover(tPair) ? slotLabel(i) : !booklet ? `${i+1}ページ` : slotLabel(i);
    // page names are buttons: they open 写真の調整 for that page's photo
    // 縦書きのとき：‹ › は写真のすぐ外に（ステージの端ではなく、写真の左右の余白の中）
    { const st = $('tStage'), tv = st.classList.contains('tvert'), L = tcv.offsetLeft, R = st.clientWidth - (tcv.offsetLeft + tcv.offsetWidth);
      $('tPrev').style.left = tv ? (L + 5) + 'px' : ''; $('tNext').style.right = tv ? (R + 5) + 'px' : ''; }
    { const bs = $('tStage').querySelectorAll('.tpbtn'), one = wide.has(tPair) && !(isCover(tPair) && backOff());
      const cvX = tcv.offsetLeft, cvY = tcv.offsetTop, cx0 = (ox + G.wa / 2 / G.W * sw) / dpr, cx1 = (ox + (G.wa + G.gapPx + G.wb / 2) / G.W * sw) / dpr;
      [[tPair*2, one ? (ox + sw / 2) / dpr : cx0], [tPair*2+1, cx1]].forEach(([i, x], n) => {
        const b = bs[n]; b.hidden = n === 1 && one; if(b.hidden) return;
        const ok = !!slots[i] && !isLocked(i);
        b.disabled = !ok; b.dataset.i = i;
        // 写真がせまいときは、ボタンの文字を短く（となりのボタンや「折り目」に重ならないように）
        const half = sw / dpr / (one ? 1 : 2), tail = ok ? (half < 140 ? ' ›' : 'の写真を調整 ›') : isLocked(i) ? '' : (half < 150 ? '' : '（写真なし）');
        b.textContent = (one ? '見開きの写真' : pn(i)) + tail;
        if($('tStage').classList.contains('tvert')){
          // ‹ › の真上に、縦書きで（左ページは ‹ の上、右ページは › の上）
          const nav = n === 0 || one ? $('tPrev') : $('tNext');
          // 縦書き：1文字ずつ縦に積む（数字はまとめて1つ。長音「ー」は縦向きの線に）
          const txt = (one ? '見開きの写真' : pn(i)) + (ok ? (one ? 'を調整' : 'の写真を調整') : isLocked(i) ? '' : '（なし）');
          b.replaceChildren(...(txt.match(/[0-9]+|./g) || []).map(ch => { const e = document.createElement('span'); e.className = 'vch'; e.textContent = ch === 'ー' ? '｜' : ch; return e; }));
          b.style.left = (nav.offsetLeft + nav.offsetWidth / 2) + 'px'; b.style.top = (nav.offsetTop - nav.offsetHeight / 2 - 8) + 'px';
        } else { b.style.left = (cvX + x) + 'px'; b.style.top = (cvY + oy / dpr - 6) + 'px'; }
      }); }
    if(!$('tStage').classList.contains('tvert') && !(wide.has(tPair) && !(isCover(tPair) && backOff())) && sw / dpr / 2 >= 210) g.fillText('折り目', sx, oy - 6*dpr);   // a one-photo spread has its button there instead
    // グリッド（装飾画面だけの ON / OFF と種類）：ページごとに
    if(tGridOn){ const ty = $('tGridType').value, wl = G.wa / G.W * sw, xr = ox + (G.wa + G.gapPx) / G.W * sw, wr = G.wb / G.W * sw;
      drawGuide(g, ox, oy, wl, sh, '#ff0000', dpr, ty); drawGuide(g, xr, oy, wr, sh, '#ff0000', dpr, ty); }
    // Photoback: the back cover is not printed, so it is shaded and nothing shows there
    // (likewise the white pages next to 扉 / 奥付)
    { const side = noPrintSide(tPair);
      if(side){
        const bw = (G.wa + G.gapPx / 2) / G.W * sw, x0 = side === 'L' ? ox : ox + bw, w0 = side === 'L' ? bw : sw - bw;
        g.fillStyle = 'rgba(32,33,36,.86)'; g.fillRect(x0, oy, w0, sh);
        g.fillStyle = 'rgba(255,255,255,.75)'; g.textBaseline = 'middle';
        g.fillText(isCover(tPair) ? 'Photoback では裏表紙は印刷されません' : 'このページは印刷されません', x0 + w0 / 2, oy + sh / 2);
      } }
    // a chosen group gets one frame around all of its members
    tUnits(tSelAll()).filter(u => u.length > 1 && u[0].grp).forEach(u => {
      const B = tSelBox(u), m = 8 * dpr;
      g.save(); g.setLineDash([]); g.lineWidth = 1.5 * dpr; g.strokeStyle = '#6FA8FF';
      g.strokeRect(B.cx - B.w / 2 - m, B.cy - B.h / 2 - m, B.w + 2 * m, B.h + 2 * m);
      g.fillStyle = '#6FA8FF'; g.font = `600 ${10 * dpr}px "Zen Kaku Gothic New", sans-serif`; g.textAlign = 'left'; g.textBaseline = 'bottom';
      g.fillText('グループ', B.cx - B.w / 2 - m, B.cy - B.h / 2 - m - 3 * dpr);
      g.restore();
    });
    tSelAll().slice(1).forEach(x => {
      const b = tBox(x);
      g.save(); g.translate(b.cx, b.cy); g.rotate(b.a);
      g.setLineDash([5*dpr, 4*dpr]); g.lineWidth = 1.5*dpr; g.strokeStyle = '#6FA8FF'; g.strokeRect(-b.w/2, -b.h/2, b.w, b.h);
      g.restore();
    });
    const t = tCur();
    if(t && hasBody(t)){
      const b = tBox(t);
      g.save(); g.translate(b.cx, b.cy); g.rotate(b.a);
      g.setLineDash([5*dpr, 4*dpr]); g.lineWidth = 1.5*dpr; g.strokeStyle = '#6FA8FF'; g.strokeRect(-b.w/2, -b.h/2, b.w, b.h);
      g.setLineDash([]); g.beginPath(); g.moveTo(0, -b.h/2); g.lineTo(0, -b.h/2 - 24*dpr + 6*dpr); g.stroke();
      g.restore();
      g.fillStyle = '#fff'; g.strokeStyle = '#2D6BD6'; g.lineWidth = 2*dpr;
      const hs = 9*dpr;
      b.corners.forEach(c => { g.save(); g.translate(c.p[0], c.p[1]); g.rotate(b.a); g.fillRect(-hs/2,-hs/2,hs,hs); g.strokeRect(-hs/2,-hs/2,hs,hs); g.restore(); });
      g.beginPath(); g.arc(b.rotH[0], b.rotH[1], 6*dpr, 0, Math.PI*2); g.fill(); g.stroke();
    }
  }
  // the list of texts: the chosen row opens below itself with its text box (one place to pick and to type)
  let tChipsKey = '', tTextOpen = true;
  const fitText = () => { const a = $('tText'); a.style.height = 'auto'; a.style.height = a.scrollHeight + 'px'; };
  // drag ≡ in the text list to change which text is in front
  let layerDragged = false;
  function layerDragStart(e, row){
    if(e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const box = $('tChips'), wrap = $('tTextWrap'), y0 = e.clientY;
    let moved = false;
    const move = ev => {
      if(!moved && Math.abs(ev.clientY - y0) < 4) return;
      if(!moved){ moved = true; wrap.hidden = true; row.classList.add('dragging'); document.body.classList.add('stydragging'); }
      const rows = [...box.querySelectorAll('.tchip')].filter(x => x !== row);
      let before = null;
      for(const x of rows){ const b = x.getBoundingClientRect(); if(ev.clientY < b.top + b.height / 2){ before = x; break; } }
      if(before) box.insertBefore(row, before); else box.appendChild(row);
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      row.classList.remove('dragging'); document.body.classList.remove('stydragging');
      if(!moved){ tChipsKey = ''; tChips(); return; }
      layerDragged = true; setTimeout(() => { layerDragged = false; }, 0);
      const sel = tCur();
      const order = [...box.querySelectorAll('.tchip')].map(x => +x.dataset.i).reverse();
      coverTexts = order.map(i => coverTexts[i]);
      tSel = sel ? coverTexts.indexOf(sel) : -1;
      tChipsKey = ''; tSync(); tChanged();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  function tChips(){
    const sel = tSelAll(), box = $('tChips'), key = coverTexts.length + ':' + tSel + ':' + tTextOpen + ':' + sel.map(x => coverTexts.indexOf(x)).join(',') + ':' + coverTexts.map(x => (x.grp || '') + (x.off ? '~' : '')).join(',');
    tAlignUI(sel);
    const rows = box.querySelectorAll('.tchip');
    if(key === tChipsKey && rows.length === coverTexts.length){
      // same rows: only refresh labels, so the text box keeps focus while typing
      rows.forEach(b => { const t = coverTexts[+b.dataset.i]; if(!t) return; const tx = b.querySelector('.tx'); tx.textContent = labelOf(t); if(!isImg(t)) tx.style.fontFamily = fontStack(t.font); });
      $('tEmpty').hidden = coverTexts.length > 0; $('tEditor').hidden = !tCur(); $('tDup').disabled = $('tDel').disabled = !tCur();
      return;
    }
    tChipsKey = key;
    const wrap = $('tTextWrap'); box.parentNode.appendChild(wrap); wrap.hidden = true;
    box.textContent = '';
    // layers: the top row is drawn in front (the last one in coverTexts)
    const gIds = [...new Set(coverTexts.map(x => x.grp).filter(Boolean))];
    coverTexts.map((t, i) => [t, i]).reverse().forEach(([t, i]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tchip'; b.dataset.i = i;
      const hd = document.createElement('span'); hd.className = 'layhd'; hd.textContent = '≡'; hd.title = 'ドラッグで重なり順を入れ替え';
      hd.addEventListener('pointerdown', e => layerDragStart(e, b));
      const tx = document.createElement('span'); tx.className = 'tx'; tx.textContent = labelOf(t);
      tx.style.fontFamily = fontStack(t.font); tx.style.fontWeight = t.bold ? '700' : ''; tx.style.fontStyle = t.italic ? 'italic' : '';
      const ck = document.createElement('span'); ck.className = 'ck'; ck.textContent = sel.includes(t) ? '✓' : ''; if(i !== tSel && sel.includes(t)) b.classList.add('multi');
      // 表示・非表示（目のマーク）
      const ey = document.createElement('span'); ey.className = 'leye' + (t.off ? ' off' : ''); ey.setAttribute('role', 'button'); ey.tabIndex = 0;
      ey.title = t.off ? '表示する' : '非表示にする（消さずに残します）'; ey.setAttribute('aria-label', ey.title);
      ey.innerHTML = t.off
        ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-2.6 3.4M6.3 6.3C3.9 8 2.5 12 2.5 12S6 19 12 19a9.6 9.6 0 0 0 4.6-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>'
        : '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>';
      const flip = e => { e.stopPropagation(); e.preventDefault(); t.off = !t.off; if(!t.off) delete t.off; tChipsKey = ''; tChips(); tChanged(); };
      ey.addEventListener('pointerdown', e => e.stopPropagation());
      ey.addEventListener('click', flip); ey.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' ') flip(e); });
      if(t.off) b.classList.add('hid');
      b.append(hd, tx, ey, ck);
      if(t.grp){ const gt = document.createElement('span'); gt.className = 'gtag'; gt.textContent = 'G' + (gIds.indexOf(t.grp) + 1); gt.title = 'グループ'; b.insertBefore(gt, ck); }
      if(isImg(t)){ const th = document.createElement('img'); th.className = 'thumb'; th.src = t.img; th.alt = ''; b.insertBefore(th, tx); }
      else { const ty = document.createElement('span'); ty.className = 'ltype'; ty.textContent = 'T'; ty.style.fontFamily = fontStack(t.font); ty.style.color = t.color || '#fff'; b.insertBefore(ty, tx); }
      b.setAttribute('aria-pressed', i === tSel ? 'true' : 'false');
      // clicking the chosen row again folds its text box away (and opens it again)
      b.addEventListener('click', e => { if(layerDragged){ layerDragged = false; return; } if(e.shiftKey || e.ctrlKey || e.metaKey || tMultiOn){ tToggle(i, e.altKey); return; } if(e.altKey){ tTextOpen = true; tSelect(i, true); return; } if(i === tSel && !tExtra.size){ tTextOpen = !tTextOpen; tChips(); if(tTextOpen) $('tText').focus(); return; } tTextOpen = true; tSelect(i); });
      box.appendChild(b);
      if(i === tSel && !isImg(t) && tTextOpen){ b.after(wrap); wrap.hidden = false; requestAnimationFrame(fitText); }
    });
    $('tEmpty').hidden = coverTexts.length > 0;
    $('tEditor').hidden = !tCur();
    $('tDup').disabled = $('tDel').disabled = !tCur();
  }
  function tFontsUI(){
    const box = $('tFonts'); if(box.childElementCount) return;
    const fontBtn = (f, jp, label, tip) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tfont'; b.dataset.f = f;
      b.innerHTML = `<span class="fs"></span><small></small>`;
      b.querySelector('.fs').style.fontFamily = fontStack(f);
      b.querySelector('.fs').textContent = jp ? '写真集 あア' : 'Photo Book';
      { const sm = b.querySelector('small'); String(label).split('\n').forEach((t, k) => { if(k) sm.appendChild(document.createElement('br')); sm.appendChild(document.createTextNode(t)); }); } if(tip) b.title = tip;
      b.addEventListener('click', () => { const t = tCur(); if(!t) return; t.font = f; tSync(); tChanged(); });
      return b;
    };
    // おすすめ（Photoback に近い書体）がいちばん上
    { const d = document.createElement('details'); d.className = 'fgrp'; d.open = true;
      const sm = document.createElement('summary');
      sm.innerHTML = '<span class="gn">おすすめ</span><span class="gc"></span><span class="chev" aria-hidden="true"></span>';
      sm.querySelector('.gc').textContent = FONT_REC.length;
      const grid = document.createElement('div'); grid.className = 'fgrid';
      FONT_REC.forEach(([pb, f, jp]) => grid.appendChild(fontBtn(f, jp, `${pb}\n${f}`, `${pb}に近い書体（${f}）`)));
      d.append(sm, grid); box.appendChild(d); }
    // 自分のフォント (loaded files) come first
    const my = document.createElement('details'); my.className = 'fgrp'; my.id = 'tMyFontGrp';
    my.innerHTML = '<summary><span class="gn">自分のフォント</span><span class="gc" id="tMyFontCount">0</span><span class="chev" aria-hidden="true"></span></summary>'
      + '<div class="fgrid" id="tMyFontGrid"><label class="tfont tfadd" id="tMyFontAdd" title="パソコンにあるフォントファイル（TTF / OTF / WOFF）を読み込みます"><span class="fs">＋</span><small>フォントを読み込む</small><input type="file" id="tMyFontFile" accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2" multiple hidden></label></div>'
      + '<p class="fnote">フリーの筆文字・手書きフォントなどを読み込めます。読み込んだフォントはこのブラウザに保存されます（使えるかどうかは各フォントの利用規約を確認してください）。</p>';
    box.appendChild(my);
    $('tMyFontFile').addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if(fs.length) addFontFiles(fs); });
    renderMyFonts();
    // each group is an accordion; the one holding the chosen font is opened (openFontGroup)
    FONT_GROUPS.forEach(([name, jp, list]) => {
      const d = document.createElement('details'); d.className = 'fgrp';
      const sm = document.createElement('summary');
      sm.innerHTML = '<span class="gn"></span><span class="gc"></span><span class="chev" aria-hidden="true"></span>';
      sm.querySelector('.gn').textContent = name; sm.querySelector('.gc').textContent = list.length;
      const grid = document.createElement('div'); grid.className = 'fgrid';
      d.append(sm, grid); box.appendChild(d);
      list.forEach(f => grid.appendChild(fontBtn(f, jp, f)));
    });
    const sw = $('tColors');
    SWATCHES.forEach(c => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tsw'; b.style.background = c; b.dataset.c = c; b.title = c;
      b.setAttribute('aria-label', '文字の色 ' + c);
      b.addEventListener('click', () => { const t = tCur(); if(!t) return; t.color = c; tSync(); tChanged(); });
      sw.insertBefore(b, $('tColor'));
    });
  }
  const tOut = { tSx: v => v + '%', tSy: v => v + '%', tSize: v => (+v).toFixed(1) + '%', tRot: v => (+v).toFixed(1) + '°', tLs: v => v + '%', tLh: v => (+v).toFixed(2), tOp: v => v + '%', tSt: v => (+v).toFixed(1), tShA: v => v + '%', tShB: v => v, tStA: v => v + '%', tStB: v => v, tStG: v => (+v).toFixed(1), tStX: v => (+v > 0 ? '+' : '') + (+v).toFixed(1), tStY: v => (+v > 0 ? '+' : '') + (+v).toFixed(1), tShX: v => (+v > 0 ? '+' : '') + (+v).toFixed(1), tShY: v => (+v > 0 ? '+' : '') + (+v).toFixed(1), tShS: v => (+v).toFixed(1), tIlW: v => (+v).toFixed(1), tMkR: v => v + '%', tMkC: v => String(v), tMkZ: v => v + '%', tMkX: v => String(v), tMkY: v => String(v), tCrT: v => v + '%', tCrB: v => v + '%', tCrL: v => v + '%', tCrR: v => v + '%', tShD: v => (+v).toFixed(1) };
  const tKey = { tSx: 'sx', tSy: 'sy', tSize: 'size', tRot: 'rot', tLs: 'ls', tLh: 'lh', tSt: 'stroke', tShA: 'shA', tShB: 'shB', tShS: 'shS', tShX: 'shX', tShY: 'shY', tStA: 'stA', tStB: 'stB', tStG: 'stG', tStX: 'stX', tStY: 'stY', tIlW: 'ilW', tMkR: 'mkR', tMkC: 'mkE', tMkZ: 'mkZ', tMkX: 'mkX', tMkY: 'mkY', tCrT: 'crT', tCrB: 'crB', tCrL: 'crL', tCrR: 'crR' };
  const T_DEF = { sx: 100, sy: 100, stroke: 3, shA: 55, shB: 18, shS: 0, shX: 2.5, shY: 4.5, stA: 100, stB: 0, stG: 0, stX: 0, stY: 0, ilW: 3, mkR: 14, mkE: 0, mkZ: 100, mkX: 0, mkY: 0, crT: 0, crB: 0, crL: 0, crR: 0 };
  // every slider in the text panel also gets a number box (type a value, or use ↑↓)
  const NUM_UNIT = { tMkR: '%', tMkZ: '%', tCrT: '%', tCrB: '%', tCrL: '%', tCrR: '%', tSx: '%', tSy: '%', tSize: '%', tRot: '°', tLs: '%', tOp: '%', tStA: '%', tShA: '%' };
  const numBoxes = [];
  document.querySelectorAll('.tpanel.ios .zoomrow input[type=range]').forEach(rg => {
    const out = $(rg.id + 'o'); if(!out) return;
    const wrap = document.createElement('span'); wrap.className = 'inum';
    const nb = document.createElement('input'); nb.type = 'number'; nb.min = rg.min; nb.max = rg.max; nb.step = rg.step; nb.setAttribute('aria-label', (rg.labels && rg.labels[0] ? rg.labels[0].textContent : '') + 'の数値');
    wrap.appendChild(nb);
    if(NUM_UNIT[rg.id]){ const u = document.createElement('i'); u.textContent = NUM_UNIT[rg.id]; wrap.appendChild(u); }
    out.hidden = true; out.after(wrap);
    const show = () => { if(document.activeElement !== nb) nb.value = (+rg.value).toString(); };
    rg.addEventListener('input', show);
    const apply = () => {
      if(nb.value === '' || isNaN(+nb.value)) return;
      const v = Math.min(+rg.max, Math.max(+rg.min, +nb.value));
      rg.value = v; rg.dispatchEvent(new Event('input', { bubbles: true }));
    };
    nb.addEventListener('input', apply);
    nb.addEventListener('change', () => { apply(); nb.value = (+rg.value).toString(); });
    nb.addEventListener('keydown', e => { if(e.key === 'Enter') nb.blur(); });
    numBoxes.push(show);
  });
  function tSync(){
    const t = tCur(); tChips(); if(!t) return;
    $('tEditor').classList.toggle('isimg', isImg(t));
    document.querySelectorAll('.tmask').forEach(b => b.setAttribute('aria-pressed', (t.mask || '') === b.dataset.m ? 'true' : 'false'));
    $('tMkRRow').style.display = t.mask === 'round' ? '' : 'none'; ['tMkCRow', 'tMkZRow', 'tMkXRow', 'tMkYRow'].forEach(id => $(id).style.display = t.mask === 'circle' ? '' : 'none');
    requestAnimationFrame(() => numBoxes.forEach(f => f()));
    if(document.activeElement !== $('tText')){ $('tText').value = t.text; requestAnimationFrame(fitText); }
    $('tFontName').textContent = t.font; $('tFontName').style.fontFamily = fontStack(t.font);
    document.querySelectorAll('#tFonts .tfont').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === t.font ? 'true' : 'false'));
    document.querySelectorAll('#tColors .tsw').forEach(b => b.setAttribute('aria-pressed', b.dataset.c.toLowerCase() === (t.color || '').toLowerCase() ? 'true' : 'false'));
    $('tColor').value = t.color; $('tSc').value = (t.scLink ? t.color : t.sc) || '#000000';
    { const shp = !!shapeOf(t);
      $('tIlBox').hidden = !shp || !strokeOn(t); const on = t.ilOn !== false;
      $('tIlOn').setAttribute('aria-checked', on ? 'true' : 'false'); $('tIlOn').querySelector('.tl').textContent = on ? 'ON' : 'OFF';
      $('tIlSub').hidden = !on;
      $('tIlLink').setAttribute('aria-pressed', t.ilLink ? 'true' : 'false'); $('tIlC').value = (t.ilLink ? t.color : t.ilC) || '#111214'; }
    $('tScLink').setAttribute('aria-pressed', t.scLink ? 'true' : 'false'); $('tShLink').setAttribute('aria-pressed', t.shLink ? 'true' : 'false');
    // older saves had a single 距離 (down-right): turn it into 左右/上下
    if(t.shX == null && t.shD != null){ t.shX = +(t.shD * .5).toFixed(1); t.shY = +(t.shD * .87).toFixed(1); }
    if(t.stX == null && t.stD != null){ t.stX = +(t.stD * .5).toFixed(1); t.stY = +(t.stD * .87).toFixed(1); }
    $('tFlipH').setAttribute('aria-pressed', t.flipH ? 'true' : 'false'); $('tFlipV').setAttribute('aria-pressed', t.flipV ? 'true' : 'false');
    $('tBold').setAttribute('aria-pressed', t.bold ? 'true' : 'false'); $('tItal').setAttribute('aria-pressed', t.italic ? 'true' : 'false');
    $('tFontName').style.fontWeight = t.bold ? '700' : ''; $('tFontName').style.fontStyle = t.italic ? 'italic' : '';
    { const sh = shapeOf(t), lj = ljOf(t); document.querySelectorAll('.tjoin').forEach(b => b.setAttribute('aria-pressed', (JOINS.includes(b.dataset.j) ? lj : sh) === b.dataset.j ? 'true' : 'false')); }
    for(const id in tKey){ const v = t[tKey[id]] == null || (tKey[id] === 'stroke' && !t.stroke) ? T_DEF[tKey[id]] : t[tKey[id]]; $(id).value = v; $(id + 'o').textContent = tOut[id](v); }
    $('tCrLkV').setAttribute('aria-pressed', t.crLkV ? 'true' : 'false'); $('tCrLkH').setAttribute('aria-pressed', t.crLkH ? 'true' : 'false');
    $('tShC').value = (t.shLink ? t.color : t.shC) || '#000000';
    const sw = (id, on) => { $(id).setAttribute('aria-checked', on ? 'true' : 'false'); $(id).querySelector('.tl').textContent = on ? 'ON' : 'OFF'; };
    // 縁取り・影: the switch turns it on/off; the row opens/closes its settings (only while on)
    const xp = (key, on) => { const b = $('t' + key + 'Xp'), open = on && tOpen[key]; b.disabled = !on; b.setAttribute('aria-expanded', open ? 'true' : 'false'); $('t' + key + 'Box').hidden = !open; };
    sw('tStOn', strokeOn(t)); xp('St', strokeOn(t));
    sw('tShOn', !!t.shadow); xp('Sh', !!t.shadow);
    $('tOp').value = Math.round((t.op == null ? 1 : t.op) * 100); $('tOpo').textContent = tOut.tOp($('tOp').value);
    $('tVert').setAttribute('aria-checked', t.vert ? 'true' : 'false');
    $('tSpill').setAttribute('aria-checked', t.spill !== false ? 'true' : 'false');
    // 横書き: 左・中央・右 / 縦書き: the same three buttons become 上・中央・下
    const VAL = { left: ['top', '上揃え'], center: ['center', '中央'], right: ['bottom', '下揃え'] }, HAL = { left: '左揃え', center: '中央', right: '右揃え' };
    document.querySelectorAll('.talign').forEach(b => { const a = b.dataset.a; b.textContent = t.vert ? VAL[a][1] : HAL[a]; b.setAttribute('aria-pressed', (t.vert ? (t.valign || 'top') === VAL[a][0] : (t.align || 'center') === a) ? 'true' : 'false'); b.disabled = false; });
  }
  // 文字パネルの各項目: open/closed is remembered in this browser
  const SEC_KEY = 'mihiraki-text-sections-v1';
  let secOpen = {};
  try{ secOpen = JSON.parse(localStorage.getItem(SEC_KEY) || '{}') || {}; }catch(e){}
  const SEC_DEF = { text: true, font: true, color: true, adjust: true, fx: true, pos: true };
  document.querySelectorAll('#tEditor .isec').forEach(d => {
    const k = d.dataset.k; d.open = secOpen[k] != null ? !!secOpen[k] : SEC_DEF[k] !== false;
    d.addEventListener('toggle', () => { secOpen[k] = d.open; try{ localStorage.setItem(SEC_KEY, JSON.stringify(secOpen)); }catch(e){} });
  });
  function openFontGroup(){
    const t = tCur(); if(!t) return;
    const b = document.querySelector(`#tFonts .tfont[data-f="${t.font}"]`);
    if(b){ const d = b.closest('details'); if(d && !d.open) d.open = true; }
  }
  function tSelect(i, single){ tSel = i; tExtra.clear(); if(!single) grpOf(coverTexts[i]).forEach(x => { if(x !== coverTexts[i]) tExtra.add(x); }); tResnap(); tSync(); tDraw(); openFontGroup(); }
  // ---------- 複数選択・グループ: every change made on the current item is carried over to the others ----------
  let tSnap = null, tSnapRef = null;
  function tResnap(){ const t = tCur(); tSnapRef = t; tSnap = t ? Object.fromEntries(Object.entries(t).filter(([k]) => k !== 'img')) : null; }
  const NO_COPY = new Set(['x','y','flipH','flipV','text','img','ar','name','kind','grp','rot','size']);
  const IMG_ONLY = new Set(['crT','crB','crL','crR','crLkV','crLkH','mask','mkR','mkE','mkZ','mkX','mkY']);
  const BOTH = k => k === 'op' || k === 'spill' || k === 'sx' || k === 'sy' || k === 'shadow' || /^sh[A-Z]/.test(k) || k === 'shLink';
  function tPropagate(){
    const t = tCur(), o = tSnap;
    if(!t || !o || tSnapRef !== t || !tGeo) return;
    const others = tSelAll().filter(x => x !== t); if(!others.length) return;
    // pivot: the middle of the whole set (by the items' centres), so the set grows / turns in place
    const all = [t, ...others], { sw, sh } = tGeo;
    const xs = all.map(x => x.x * sw), ys = all.map(x => x.y * sh);
    const px = (Math.min(...xs) + Math.max(...xs)) / 2, py = (Math.min(...ys) + Math.max(...ys)) / 2;
    // 大きさ: the others grow by the same ratio, and the distances between them grow with them
    const s0 = o.size || 0, s1 = t.size || 0;
    if(s0 > 0 && s1 !== s0){
      const k = s1 / s0;
      others.forEach(x => { x.size = Math.max(.5, Math.min(120, (x.size || s0) * k)); });
      all.forEach(x => { x.x = (px + (x.x * sw - px) * k) / sw; x.y = (py + (x.y * sh - py) * k) / sh; });
    }
    // 回転: the others turn by the same amount, around this one
    const d = (t.rot || 0) - (o.rot || 0);
    if(d){
      const a = d * Math.PI / 180, c = Math.cos(a), si = Math.sin(a);
      all.forEach(x => {
        const dx = x.x * sw - px, dy = x.y * sh - py;
        x.x = (px + dx * c - dy * si) / sw; x.y = (py + dx * si + dy * c) / sh;
        if(x === t) return;
        let r = (x.rot || 0) + d; r = ((r + 180) % 360 + 360) % 360 - 180; x.rot = Math.round(r * 2) / 2;
      });
    }
    // everything else (色・フォント・縁取り・影・不透明度…): copy what changed
    const keys = new Set([...Object.keys(t), ...Object.keys(o)]);
    keys.forEach(k => {
      if(NO_COPY.has(k)) return;
      const a = JSON.stringify(o[k]), b = JSON.stringify(t[k]);
      if(a === b) return;
      others.forEach(x => {
        const ok = IMG_ONLY.has(k) ? isImg(x) : (BOTH(k) || !isImg(x));
        if(!ok) return;
        if(t[k] === undefined) delete x[k]; else x[k] = JSON.parse(b);
      });
    });
    others.forEach(x => ensureFont(x).then(() => tDraw()).catch(() => {}));
  }
  function tChanged(skip){
    const t = tCur();
    if(skip !== true) tPropagate();
    tResnap();
    saveCoverTexts(); tDraw(); tChips();
    if(t) ensureFont(t).then(() => { tDraw(); });
    clearTimeout(tRenderT);
    tRenderT = setTimeout(() => { if(typeof flipCache !== 'undefined') flipCache.clear(); renderPair(tPair); }, 150);
  }
  async function openText(p){
    $('tStyBox').open = false;
    lastPair = p;
    if(p == null || !pairUI[p]) p = booklet ? PAIRS : 0;
    if(tPair !== p || coverTexts !== decos[dkey(p)]){ tPair = p; coverTexts = (decos[dkey(p)] || []).slice(); tSel = -1; tExtra.clear(); }
    $('textTitle').firstChild.textContent = `装飾（${pairLabel(p)}${isCover(p) ? '' : 'ページ'}）`;
    tNavSync();
    loadFontCss(); tFontsUI();
    tm.hidden = false; document.body.style.overflow = 'hidden';
    tBuildBase();
    if(coverTexts.length && !tCur()) tSel = coverTexts.length - 1;
    tResnap();
    tSync(); tDraw(); openFontGroup();
    await coverFontsReady(p); tDraw();
    tcv.focus();
  }
  function closeText(){
    tm.hidden = true; document.body.style.overflow = ''; tDrag = null;
    coverTexts = coverTexts.filter(hasBody); if(tSel >= coverTexts.length) tSel = coverTexts.length - 1;
    saveCoverTexts();
    const p = tPair, nm = pairLabel(p) + (isCover(p) ? '' : 'ページ');
    coverFontsReady(p).then(() => { if(typeof flipCache !== 'undefined') flipCache.clear(); renderPair(p); });
    status(coverTexts.length ? `${nm}に装飾（${coverTexts.length}件）を入れました。保存・PDF にもそのまま入ります。` : `${nm}の装飾はありません。`);
  }
  $('tDone').addEventListener('click', closeText);
  // リセット: every text / image on this spread, after a YES
  $('tResetAll').addEventListener('click', () => {
    if(!coverTexts.length){ return; }
    askYesNo('この見開きの装飾を全部消しますか？', `<p>${pairLabel(tPair)}${isCover(tPair) ? '' : 'ページ'}の装飾（${coverTexts.length}件）を全部消します。元に戻せません。</p>`, () => {
      coverTexts = []; tSel = -1; tExtra.clear(); tChipsKey = ''; tSync(); tChanged();
    });
  });
  // 前の見開き・次の見開き (card order; the cover first in 写真集 mode)
  function tNavSync(){ const L = allPairs(), k = L.indexOf(tPair); $('tPrev').disabled = k <= 0; $('tNext').disabled = k < 0 || k >= L.length - 1; }
  function tGo(d){ const L = allPairs(), q = L[L.indexOf(tPair) + d]; if(q == null) return; closeText(); openText(q); }
  $('tPrev').addEventListener('click', () => tGo(-1));
  $('tNext').addEventListener('click', () => tGo(1));
  $('tStage').querySelectorAll('.tpbtn').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.i, p = tPair; if(!slots[i]) return;
    closeText(); openCrop(i);   // 完了 there goes straight back to the card list
  }));
  tm.addEventListener('click', e => { if(e.target === tm) closeText(); });
  document.addEventListener('keydown', e => {
    if(tm.hidden || !$('pagesModal').hidden) return;
    if(e.key === 'Escape'){ closeText(); return; }
    const t = tCur(); if(!t || document.activeElement !== tcv) return;
    const st = e.shiftKey ? .01 : .002, mv = { ArrowLeft: [-st,0], ArrowRight: [st,0], ArrowUp: [0,-st], ArrowDown: [0,st] }[e.key];
    if(mv){ e.preventDefault(); tSelAll().forEach(x => { x.x += mv[0]; x.y += mv[1]; }); tChanged(); }
    else if(e.key === 'Delete' || e.key === 'Backspace'){ e.preventDefault(); $('tDel').click(); }
  });
  // 画面の向きを変えたとき：並びが変わり終わってから測り直す（すぐに測ると、写真が小さくなったりボタンがずれたりする）
  { let rt = 0; const re = () => { if(tm.hidden) return; tBuildBase(); tDraw(); };
    window.addEventListener('resize', () => { re(); clearTimeout(rt); rt = setTimeout(() => requestAnimationFrame(re), 250); });
    if(window.ResizeObserver) new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => requestAnimationFrame(re), 60); }).observe($('tStage')); }
  // ＋ 画像: a logo or any picture as a layer (kept small enough to remember in the browser)
  document.querySelectorAll('.tmask').forEach(b => b.addEventListener('click', () => { const t = tCur(); if(!t) return; t.mask = b.dataset.m; tSync(); tChanged(); }));
  $('tCrReset').addEventListener('click', () => { const t = tCur(); if(!t) return; t.crT = t.crB = t.crL = t.crR = 0; t.mask = ''; delete t.mkR; delete t.mkE; delete t.mkZ; delete t.mkX; delete t.mkY; tSync(); tChanged(); });
  $('tImgFile').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if(!f) return;
    try{
      const url = URL.createObjectURL(f), im = new Image();
      await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = url; });
      // 元のファイルをそのまま保存する（縮小・描き直しをしない＝劣化なし）。ブラウザが直接扱えない形式だけ、劣化のない PNG にする
      let data;
      if(/^image\/(jpeg|png|webp|gif|avif)$/i.test(f.type)) data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(f); });
      else { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); data = c.toDataURL('image/png'); }
      URL.revokeObjectURL(url);
      const c = { width: im.naturalWidth, height: im.naturalHeight };
      const g = coverGeom || { W: 2, wa: 1, gapPx: 0, wb: 1 };
      const t = { kind: 'img', img: data, ar: c.width / c.height, name: f.name.replace(/\.[^.]+$/, '').slice(0, 30), text: '',
        x: (g.wa + g.gapPx + g.wb / 2) / g.W, y: .5, size: 18, rot: 0, op: 1, spill: false, flipH: false, flipV: false,
        shadow: false, shC: '#000000', shA: 55, shB: 18, shS: 0, shX: 2.5, shY: 4.5 };
      coverTexts.push(t); tSelect(coverTexts.length - 1); tChanged();
      status('画像を追加しました。ドラッグで動かし、四隅で大きさ・回転を変えられます。');
    }catch(err){ status('この画像は読み込めませんでした。'); }
  });
  $('tAdd').addEventListener('click', () => {
    const t = newText(); const n = coverTexts.length;
    if(n){ t.y = Math.min(.9, .22 + n * .1); }
    coverTexts.push(t); tSelect(coverTexts.length - 1); tChanged();
    $('tText').focus(); $('tText').select();
  });
  $('tDup').addEventListener('click', () => { const sel = tSelAll(); if(!sel.length) return; const ids = new Map(), sfx = Date.now().toString(36); const cnt = g => sel.filter(x => x.grp === g).length; const cs = sel.map(t => { const c = { ...t, x: t.x + .02, y: t.y + .03 }; delete c.grp; if(t.grp && cnt(t.grp) > 1){ if(!ids.has(t.grp)) ids.set(t.grp, t.grp.split('_')[0] + '_' + sfx + ids.size); c.grp = ids.get(t.grp); } return c; }); coverTexts.push(...cs); tSel = coverTexts.length - cs.length; tExtra = new Set(cs.slice(1)); tSync(); tDraw(); tChanged(); });
  $('tDel').addEventListener('click', () => {
    if(!tCur() || !$('pagesModal').hidden) return;
    const gone = tSelAll(), esc = x => x.replace(/[<>&]/g, '');
    const what = gone.length === 1 ? `「${esc(labelOf(gone[0]))}」` : `選んでいる${gone.length}件`;
    askYesNo('削除しますか？', `<p>${what}を削除します。元に戻せません。</p>`, () => {
      coverTexts = coverTexts.filter(x => !gone.includes(x)); tExtra.clear(); tSel = Math.min(tSel, coverTexts.length - 1); tSync(); tChanged();
    });
  });
  $('tText').addEventListener('input', e => { const t = tCur(); if(!t) return; t.text = e.target.value; fitText(); tChanged(); });
  // 上下・左右 lock: the partner slider follows (each side capped so the two never eat the whole image)
  const CR_PAIR = { tCrT: ['tCrB', 'crLkV'], tCrB: ['tCrT', 'crLkV'], tCrL: ['tCrR', 'crLkH'], tCrR: ['tCrL', 'crLkH'] };
  const crSet = (id, v) => { const t = tCur(); t[tKey[id]] = v; $(id).value = v; $(id + 'o').textContent = tOut[id](v); const nb = $(id + 'o').nextElementSibling; if(nb && nb.classList.contains('inum') && document.activeElement !== nb.firstChild) nb.firstChild.value = String(v); };
  for(const id in tKey) $(id).addEventListener('input', e => {
    const t = tCur(); if(!t) return;
    const pr = CR_PAIR[id];
    if(pr && t[pr[1]]){ const v = Math.min(47.5, +e.target.value); crSet(id, v); crSet(pr[0], v); tChanged(); return; }
    t[tKey[id]] = +e.target.value; $(id + 'o').textContent = tOut[id](e.target.value); tChanged();
  });
  [['tCrLkV', 'crLkV', 'tCrT', 'tCrB'], ['tCrLkH', 'crLkH', 'tCrL', 'tCrR']].forEach(([bid, k, a, b]) => $(bid).addEventListener('click', () => {
    const t = tCur(); if(!t) return;
    t[k] = !t[k]; $(bid).setAttribute('aria-pressed', t[k] ? 'true' : 'false');
    if(t[k]){ const v = Math.min(47.5, Math.max(t[tKey[a]] || 0, t[tKey[b]] || 0)); crSet(a, v); crSet(b, v); }
    tChanged();
  }));
  $('tOp').addEventListener('input', e => { const t = tCur(); if(!t) return; t.op = +e.target.value / 100; $('tOpo').textContent = tOut.tOp(e.target.value); tChanged(); });
  $('tColor').addEventListener('input', e => { const t = tCur(); if(!t) return; t.color = e.target.value.toUpperCase(); tSync(); tChanged(); });
  // picking a colour with the picker ends 「文字と同じ」
  $('tSc').addEventListener('input', e => { const t = tCur(); if(!t) return; t.sc = e.target.value; t.scLink = false; tSync(); tChanged(); });
  $('tShC').addEventListener('input', e => { const t = tCur(); if(!t) return; t.shC = e.target.value; t.shLink = false; tSync(); tChanged(); });
  $('tIlOn').addEventListener('click', () => { const t = tCur(); if(!t) return; t.ilOn = t.ilOn === false; tSync(); tChanged(); });
  $('tIlLink').addEventListener('click', () => { const t = tCur(); if(!t) return; t.ilLink = !t.ilLink; tSync(); tChanged(); });
  $('tIlC').addEventListener('input', e => { const t = tCur(); if(!t) return; t.ilC = e.target.value; t.ilLink = false; tSync(); tChanged(); });
  $('tScLink').addEventListener('click', () => { const t = tCur(); if(!t) return; t.scLink = !t.scLink; tSync(); tChanged(); });
  $('tShLink').addEventListener('click', () => { const t = tCur(); if(!t) return; t.shLink = !t.shLink; tSync(); tChanged(); });
  const tOpen = { St: false, Sh: false };
  ['St','Sh'].forEach(k => $('t' + k + 'Xp').addEventListener('click', () => { tOpen[k] = !tOpen[k]; tSync(); }));
  $('tStOn').addEventListener('click', () => { const t = tCur(); if(!t) return; t.strokeOn = !strokeOn(t); if(t.strokeOn) tOpen.St = true; if(!t.stroke) t.stroke = 3; tSync(); tChanged(); });
  $('tSpill').addEventListener('click', () => { const t = tCur(); if(!t) return; t.spill = t.spill === false; tSync(); tChanged(); });
  $('tVert').addEventListener('click', () => { const t = tCur(); if(!t) return; t.vert = !t.vert; tSync(); tChanged(); });
  // 反転 with several chosen (or a group): mirror the whole set around its middle, like flipping one picture
  function tFlipSel(key){
    const sel = tSelAll(); if(!sel.length) return;
    if(sel.length === 1 || !tGeo){ sel[0][key] = !sel[0][key]; tSync(); tChanged(); return; }
    const B = tSelBox(sel), { ox, oy, sw, sh } = tGeo;
    const cx = (B.cx - ox) / sw, cy = (B.cy - oy) / sh;
    sel.forEach(t => {
      if(key === 'flipH') t.x = 2 * cx - t.x; else t.y = 2 * cy - t.y;
      t[key] = !t[key]; t.rot = -(t.rot || 0) || 0;
    });
    tSync(); tChanged(true);
  }
  function tSelBox(sel){
    const es = sel.map(tExt), l = Math.min(...es.map(e => e.cx - e.hw)), r = Math.max(...es.map(e => e.cx + e.hw)), t = Math.min(...es.map(e => e.cy - e.hh)), b = Math.max(...es.map(e => e.cy + e.hh));
    return { cx: (l + r) / 2, cy: (t + b) / 2, w: r - l, h: b - t };
  }
  $('tFlipH').addEventListener('click', () => tFlipSel('flipH'));
  $('tFlipV').addEventListener('click', () => tFlipSel('flipV'));
  $('tBold').addEventListener('click', () => { const t = tCur(); if(!t) return; t.bold = !t.bold; tSync(); tChanged(); });
  $('tItal').addEventListener('click', () => { const t = tCur(); if(!t) return; t.italic = !t.italic; tSync(); tChanged(); });
  // 文字に沿う chips pick the letter style; a 板・線 chip toggles the shape (press it again to go back to no shape)
  document.querySelectorAll('.tjoin').forEach(b => b.addEventListener('click', () => {
    const t = tCur(); if(!t) return; const j = b.dataset.j, sh = shapeOf(t), lj = ljOf(t);
    if(JOINS.includes(j)) t.stLJ = j; else { t.stShape = sh === j ? '' : j; t.stLJ = lj; }
    if(t.stShape === undefined) t.stShape = sh;
    delete t.stJ; tSync(); tChanged();
  }));
  // おまかせ: ready-made outline / shadow looks (everything stays adjustable afterwards)
  const FX_PRESETS = [
    ['なし', { strokeOn: false, shadow: false }],
    ['くっきり影', { strokeOn: false, shadow: true, shC: '#000000', shA: 75, shB: 0, shS: 0, shX: 3, shY: 3 }],
    ['ふんわり影', { strokeOn: false, shadow: true, shC: '#000000', shA: 55, shB: 30, shS: 0, shX: 0, shY: 4 }],
    ['光る', { strokeOn: false, shadow: true, shC: '#FFFFFF', shA: 90, shB: 45, shS: 2, shX: 0, shY: 0 }],
    ['ネオン', { strokeOn: true, sc: '#FF2D95', stroke: 2.5, stA: 100, stB: 25, stG: 0, stX: 0, stY: 0, stLJ: 'round', stShape: '', shadow: true, shC: '#FF2D95', shA: 85, shB: 60, shS: 0, shX: 0, shY: 0 }],
    ['袋文字', { strokeOn: true, sc: '#111214', stroke: 9, stA: 100, stB: 0, stG: 0, stX: 0, stY: 0, stLJ: 'round', stShape: '', shadow: false }],
    ['二重縁', { strokeOn: true, sc: '#FFFFFF', stroke: 2.5, stA: 100, stB: 0, stG: 4, stX: 0, stY: 0, stLJ: 'round', stShape: '', shadow: false }],
    ['ポップ立体', { strokeOn: true, sc: '#111214', stroke: 5, stA: 100, stB: 0, stG: 0, stX: 0, stY: 0, stLJ: 'round', stShape: '', shadow: true, shC: '#111214', shA: 100, shB: 0, shS: 5, shX: 6, shY: 7 }],
    ['縁＋影', { strokeOn: true, sc: '#111214', stroke: 4, stA: 100, stB: 0, stG: 0, stX: 0, stY: 0, stLJ: 'round', stShape: '', shadow: true, shC: '#000000', shA: 60, shB: 22, shS: 0, shX: 3, shY: 5 }],
  ];
  FX_PRESETS.forEach(([name, v]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ichip'; b.textContent = name;
    b.addEventListener('click', () => { const t = tCur(); if(!t) return; Object.assign(t, v); delete t.shD; delete t.stD; if(v.strokeOn) tOpen.St = true; if(v.shadow) tOpen.Sh = true; tSync(); tChanged(); });
    $('tFxPresets').appendChild(b);
  });
  $('tShOn').addEventListener('click', () => { const t = tCur(); if(!t) return; t.shadow = !t.shadow; if(t.shadow) tOpen.Sh = true; tSync(); tChanged(); });
  document.querySelectorAll('.talign').forEach(b => b.addEventListener('click', () => { const t = tCur(); if(!t) return; if(t.vert) t.valign = { left: 'top', center: 'center', right: 'bottom' }[b.dataset.a]; else t.align = b.dataset.a; tSync(); tChanged(); }));
  const G = () => coverGeom || { W: 2, wa: 1, gapPx: 0, wb: 1 };
  // 左右中央: the page the text sits on (by its centre) — or, when it is wider than one page and may cross the fold, the whole cover
  $('tPosH').addEventListener('click', () => {
    const t = tCur(); if(!t) return;
    const sel = tSelAll();
    if(sel.length > 1 && tGeo){
      // several chosen: centre them as one block, keeping how they sit against each other
      const g = G(), seamF = (g.wa + g.gapPx / 2) / g.W, backC = g.wa / 2 / g.W, frontC = (g.wa + g.gapPx + g.wb / 2) / g.W;
      const B = tSelBox(sel), cx = (B.cx - tGeo.ox) / tGeo.sw, wF = B.w / tGeo.sw, pageF = (cx < seamF ? g.wa : g.wb) / g.W;
      const to = sel.some(x => x.spill !== false) && wF > pageF ? seamF : cx < seamF ? backC : frontC;
      sel.forEach(x => x.x += to - cx); tChanged(); return;
    }
    const g = G(), seamF = (g.wa + g.gapPx / 2) / g.W, backC = g.wa / 2 / g.W, frontC = (g.wa + g.gapPx + g.wb / 2) / g.W;
    let wF = 0;
    if(tGeo){ const b = tBox(t); wF = (Math.abs(b.w * Math.cos(b.a)) + Math.abs(b.h * Math.sin(b.a))) / tGeo.sw; }
    const pageF = (t.x < seamF ? g.wa : g.wb) / g.W;
    if(t.spill !== false && wF > pageF) t.x = seamF;
    else t.x = t.x < seamF ? backC : frontC;
    tChanged();
  });
  $('tPosV').addEventListener('click', () => { const t = tCur(); if(!t) return; const sel = tSelAll(); if(sel.length > 1 && tGeo){ const cy = (tSelBox(sel).cy - tGeo.oy) / tGeo.sh; sel.forEach(x => x.y += .5 - cy); } else t.y = .5; tChanged(); });

  // ---------- 揃える: line up the selected items by their outer box (rotation included) ----------
  function tAlignUI(sel){
    const on = sel.length >= 2;
    $('tAlign').hidden = !on;
    if(!on) return;
    $('tDistRow').querySelectorAll('button').forEach(b => b.disabled = tUnits(sel).length < 3);
    const g0 = sel[0].grp, same = !!g0 && sel.every(x => x.grp === g0) && grpOf(sel[0]).length === sel.length;
    $('tGroup').disabled = same; $('tUngroup').disabled = !sel.some(x => x.grp);
    $('tAlignNote').textContent = `${sel.length}個を選択中（Shift か Ctrl / ⌘ を押しながらクリックで追加・解除）`;
  }
  $('tGroup').addEventListener('click', () => { const sel = tSelAll(); if(sel.length < 2) return; const id = 'g' + Date.now().toString(36); sel.forEach(x => x.grp = id); tChipsKey = ''; tSync(); tChanged(); });
  $('tUngroup').addEventListener('click', () => { tSelAll().forEach(x => delete x.grp); tChipsKey = ''; tSync(); tChanged(); });
  // what 揃える moves: each group in the selection is one unit, the rest one by one
  function tUnits(sel){
    const out = [], seen = new Map();
    sel.forEach(t => { if(t.grp){ if(!seen.has(t.grp)){ const u = []; seen.set(t.grp, u); out.push(u); } seen.get(t.grp).push(t); } else out.push([t]); });
    return out;
  }
  function tExt(t){
    const b = tBox(t), c = Math.abs(Math.cos(b.a)), s = Math.abs(Math.sin(b.a));
    return { t, cx: b.cx, cy: b.cy, hw: (b.w * c + b.h * s) / 2, hh: (b.w * s + b.h * c) / 2 };
  }
  function tAlign(mode){
    const sel = tSelAll(); if(sel.length < 2 || !tGeo) return;
    const { ox, oy, sw, sh } = tGeo;
    // one box per unit (a group's box covers all its members); moving a unit shifts every member alike
    const E = tUnits(sel).map(u => {
      const es = u.map(tExt), l = Math.min(...es.map(e => e.cx - e.hw)), r = Math.max(...es.map(e => e.cx + e.hw)), t = Math.min(...es.map(e => e.cy - e.hh)), b = Math.max(...es.map(e => e.cy + e.hh));
      return { u, cx: (l + r) / 2, cy: (t + b) / 2, hw: (r - l) / 2, hh: (b - t) / 2 };
    });
    if(E.length < 2) return;
    const L = Math.min(...E.map(e => e.cx - e.hw)), Rr = Math.max(...E.map(e => e.cx + e.hw));
    const T = Math.min(...E.map(e => e.cy - e.hh)), B = Math.max(...E.map(e => e.cy + e.hh));
    const setX = (e, cx) => { const d = (cx - e.cx) / sw; e.u.forEach(t => t.x += d); }, setY = (e, cy) => { const d = (cy - e.cy) / sh; e.u.forEach(t => t.y += d); };
    if(mode === 'l') E.forEach(e => setX(e, L + e.hw));
    else if(mode === 'r') E.forEach(e => setX(e, Rr - e.hw));
    else if(mode === 'cx') E.forEach(e => setX(e, (L + Rr) / 2));
    else if(mode === 't') E.forEach(e => setY(e, T + e.hh));
    else if(mode === 'b') E.forEach(e => setY(e, B - e.hh));
    else if(mode === 'cy') E.forEach(e => setY(e, (T + B) / 2));
    else if(mode === 'dx' && E.length >= 3){
      E.sort((a, b) => a.cx - b.cx);
      const gap = (Rr - L - E.reduce((n, e) => n + 2 * e.hw, 0)) / (E.length - 1);
      let x = L; E.forEach(e => { setX(e, x + e.hw); x += 2 * e.hw + gap; });
    }
    else if(mode === 'dy' && E.length >= 3){
      E.sort((a, b) => a.cy - b.cy);
      const gap = (B - T - E.reduce((n, e) => n + 2 * e.hh, 0)) / (E.length - 1);
      let y = T; E.forEach(e => { setY(e, y + e.hh); y += 2 * e.hh + gap; });
    }
    tSync(); tChanged();
  }
  $('tAlign').querySelectorAll('[data-al]').forEach(b => b.addEventListener('click', () => tAlign(b.dataset.al)));
  // drag on the preview: move the text, □ scales it, ○ rotates it
  const tPt = e => { const r = tcv.getBoundingClientRect(); return [(e.clientX - r.left) * tGeo.dpr, (e.clientY - r.top) * tGeo.dpr]; };
  function tHit(px, py){
    for(let i = coverTexts.length - 1; i >= 0; i--){
      const t = coverTexts[i]; if(!shown(t)) continue;
      const b = tBox(t), dx = px - b.cx, dy = py - b.cy;
      const lx = dx * Math.cos(-b.a) - dy * Math.sin(-b.a), ly = dx * Math.sin(-b.a) + dy * Math.cos(-b.a);
      if(Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return i;
    }
    return -1;
  }
  // what the pointer is over on the selected text: a corner □ scales, just outside a corner (or the ○) rotates, like in photo apps
  const ROT_CURSOR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12a7 7 0 1 1 3 5.7" stroke="#fff" stroke-width="4"/><path d="M5 12a7 7 0 1 1 3 5.7" stroke="#111" stroke-width="1.8"/><path d="M2 9l3 3.5L8.5 9.5" stroke="#fff" stroke-width="4"/><path d="M2 9l3 3.5L8.5 9.5" stroke="#111" stroke-width="1.8"/></g></svg>')}") 12 12, crosshair`;
  function tHandle(t, px, py){
    if(!t || !shown(t)) return null;
    const b = tBox(t), k = tGeo.dpr;
    if(Math.hypot(px - b.rotH[0], py - b.rotH[1]) <= 12 * k) return { mode: 'rot', b };
    for(const c of b.corners) if(Math.hypot(px - c.p[0], py - c.p[1]) <= 9 * k) return { mode: 'scale', b, c };
    const [lx, ly] = b.toLocal(px, py), inside = Math.abs(lx) <= b.w/2 && Math.abs(ly) <= b.h/2;
    if(!inside) for(const c of b.corners) if(Math.hypot(px - c.p[0], py - c.p[1]) <= 34 * k) return { mode: 'rot', b };
    return null;
  }
  tcv.addEventListener('pointerdown', e => {
    if(!tGeo) return;
    const [px, py] = tPt(e), t = tCur(), near = (q, r) => Math.hypot(px - q[0], py - q[1]) <= r * tGeo.dpr;
    tcv.focus();
    const mod = e.shiftKey || e.ctrlKey || e.metaKey || tMultiOn;
    if(t && shown(t) && !mod){
      const b = tBox(t);
      const h = tHandle(t, px, py);
      if(h && h.mode === 'rot'){ tDrag = { mode: 'rot', t, cx: b.cx, cy: b.cy, a0: Math.atan2(py - b.cy, px - b.cx), r0: t.rot || 0 }; tcv.setPointerCapture(e.pointerId); tcv.style.cursor = ROT_CURSOR; return; }
      if(h && h.mode === 'scale'){ tDrag = { mode: 'scale', t, cx: b.cx, cy: b.cy, d0: Math.hypot(px - b.cx, py - b.cy), s0: t.size }; tcv.setPointerCapture(e.pointerId); return; }
    }
    const i = tHit(px, py);
    if(i < 0){ if(!mod){ tSel = -1; tExtra.clear(); tSync(); tDraw(); } return; }
    const c = coverTexts[i], was = tSelAll().includes(c);
    // Shift / Ctrl / ⌘: add it to the selection (a click without moving on one already chosen takes it out again)
    if(mod){ if(!was) tToggle(i, e.altKey); }
    else if(e.altKey){ if(!was || tExtra.size) tSelect(i, true); }
    else if(!was) tSelect(i);
    else if(i !== tSel){ tExtra.add(tCur()); tExtra.delete(c); tSel = i; tResnap(); tSync(); tDraw(); }
    const group = tSelAll().map(x => ({ x, x0: x.x, y0: x.y }));
    tDrag = { mode: 'move', t: c, px, py, x0: c.x, y0: c.y, group, untoggle: mod && was ? i : -1, moved: false };
    tcv.setPointerCapture(e.pointerId);
  });
  tcv.addEventListener('pointermove', e => {
    if(!tGeo) return;
    const [px, py] = tPt(e);
    if(!tDrag){
      // cursor hints
      const t = tCur(); let cur = 'default';
      const h = tHandle(t, px, py);
      if(h) cur = h.mode === 'rot' ? ROT_CURSOR : (h.c.sx * h.c.sy > 0 ? 'nwse-resize' : 'nesw-resize');
      if(cur === 'default' && tHit(px, py) >= 0) cur = 'move';
      tcv.style.cursor = cur; return;
    }
    const d = tDrag, t = d.t;
    if(d.mode === 'move'){
      // Shift: only straight across or straight up/down (whichever way the pointer has gone further)
      let dx = px - d.px, dy = py - d.py;
      if(Math.hypot(dx, dy) > 3 * tGeo.dpr) d.moved = true;
      if(!d.moved) return;
      if(e.shiftKey){ if(Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0; }
      (d.group || [{ x: t, x0: d.x0, y0: d.y0 }]).forEach(m => { m.x.x = m.x0 + dx / tGeo.sw; m.x.y = m.y0 + dy / tGeo.sh; });
    }
    else if(d.mode === 'scale'){ const dd = Math.hypot(px - d.cx, py - d.cy); t.size = Math.max(.5, Math.min(120, d.s0 * dd / Math.max(1, d.d0))); }
    else {
      // turn by how far the pointer has swung around the centre since the press
      let a = d.r0 + (Math.atan2(py - d.cy, px - d.cx) - d.a0) * 180 / Math.PI;
      a = ((a + 180) % 360 + 360) % 360 - 180;
      if(e.shiftKey) a = Math.round(a / 15) * 15;
      else for(const s of [-180, -90, 0, 90, 180]) if(Math.abs(a - s) < 3) a = s;
      t.rot = Math.round(a * 2) / 2;
    }
    tSync(); tChanged();
  });
  const tEnd = () => { const d = tDrag; tDrag = null; if(d && d.mode === 'move' && !d.moved && d.untoggle >= 0) tToggle(d.untoggle); };
  tcv.addEventListener('pointerup', tEnd); tcv.addEventListener('pointercancel', tEnd);
  // 複数選択（キーボードのない iPad 向け。パソコンでも使える）
  let tMultiOn = false;
  $('tMulti').addEventListener('click', () => { tMultiOn = !tMultiOn; $('tMulti').setAttribute('aria-pressed', String(tMultiOn)); $('tMulti').classList.toggle('on', tMultiOn); });
  // パーツレイヤーの一覧を開く・閉じる（閉じても、何個あるかは見出しに出す）
  { const card = $('tLayTog').closest('.ilayer'), list = $('tChips');
    let laycl = false; try{ laycl = localStorage.getItem('pbm-laycl') === '1'; }catch(e){}
    const apply = () => { card.classList.toggle('laycl', laycl); $('tLayTog').setAttribute('aria-expanded', laycl ? 'false' : 'true'); $('tLayChev').setAttribute('aria-expanded', laycl ? 'false' : 'true'); };
    const cnt = () => { const n = list.children.length; $('tLayCnt').textContent = n ? `${n}` : ''; };
    const tog = () => { laycl = !laycl; apply(); try{ localStorage.setItem('pbm-laycl', laycl ? '1' : '0'); }catch(e){} };
    $('tLayTog').addEventListener('click', tog); $('tLayChev').addEventListener('click', tog);
    new MutationObserver(cnt).observe(list, { childList: true }); apply(); cnt(); }
  tcv.addEventListener('dblclick', () => { if(tCur()){ $('tText').focus(); $('tText').select(); } });
  onDoubleTap(tcv, () => { if(tCur()){ $('tText').focus(); $('tText').select(); } });
