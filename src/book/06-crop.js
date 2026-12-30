  // ---------- crop editor ----------
  const cm = $('cropModal'), ccv = $('cropCv'), cctx = ccv.getContext('2d');
  let cropIdx = -1, cropScale = 1, cropHold = null;
  function openCrop(i){
    if(cm.hidden) cropHold = null;
    lastPair = i >> 1;
    cropIdx = i;
    { const it = slots[i], fmtB = b => b >= 1048576 ? (b / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(b / 1024)) + 'KB';
      const [dw, dh] = it.pw ? [it.pw, it.ph] : dims(it.src);
      // パソコン：装飾画面と同じく、左上に「写真の調整（〇ページ）」、その横に小さく写真の情報
      const pg = i % 2 === 0 && wide.has(i >> 1) ? `${pairLabel(i >> 1)}（1枚で見開き）` : slotLabel(i), info = [it.name, `${dw}×${dh}px`, it.bytes ? fmtB(it.bytes) : ''].filter(Boolean).join(' ・ ');
      const L = $('cropLabel'); L.textContent = '';
      const b = document.createElement('b'); b.className = 'cmode'; b.textContent = `写真の調整（${pg}）`;
      const sp = document.createElement('span'); sp.className = 'cinfo'; const p0 = document.createElement('span'); p0.className = 'cpg'; p0.textContent = pg + ' ・ ';
      sp.append(p0, info);
      // パソコン：右上に、この枠の書き出しの大きさ（ページの解像度）
      const rs = document.createElement('span'); rs.className = 'cres';
      { const oh = params().outH; rs.textContent = oh ? `ページの解像度　${Math.round(oh * itemRatio(it))}×${oh}px` : ''; }
      L.append(b, sp, rs); }
      fitCropTitle();
    cm.hidden = false;
    const cov = hasDeco(i >> 1);
    $('cropTextOn').hidden = !cov;
    if(cov){
      const off = document.createElement('canvas');
      noCoverText = true; try{ cropGeo = compose(i >> 1, off, 400); } finally { noCoverText = false; }
      $('cropTextOn').setAttribute('aria-checked', cropShowText ? 'true' : 'false');
      $('cropTextOn').querySelector('.tl').textContent = cropShowText ? '装飾表示' : '装飾非表示';
      coverFontsReady(i >> 1).then(() => { if(cropIdx === i) drawCrop(); });
    }
    syncZoom();
    drawCrop();
    cropNavSync();
    $('cropDone').focus();
  }
  let cropShowText = true, cropGeo = null;
  $('cropTextOn').addEventListener('click', () => {
    cropShowText = !cropShowText;
    $('cropTextOn').setAttribute('aria-checked', cropShowText ? 'true' : 'false');
    $('cropTextOn').querySelector('.tl').textContent = cropShowText ? '装飾表示' : '装飾非表示';
    drawCrop();
  });
  let cropBackToDeco = -1;   // 装飾 screen to return to when 写真の調整 was opened from there
  $('cropToText').addEventListener('click', () => { const p = cropIdx >> 1; cropBackToDeco = -1; closeCrop(); openText(p); });
  $('cropSave').addEventListener('click', () => { const i = cropIdx; if(i >= 0) confirmLow([i >> 1], () => saveOnePage(i)); });   // いま調整しているページだけを JPG 1枚で
  function closeCrop(){ cm.hidden = true; const i = cropIdx; cropIdx = -1; const back = cropBackToDeco; cropBackToDeco = -1; if(back >= 0){ openText(i >= 0 ? i >> 1 : back); return; } if(i >= 0) pairUI[i>>1].cv.focus && pairUI[i>>1].cv.focus(); }
  let cropOrigin = [0,0];
  // fixed frame (the finished page) in the middle; the photo moves and grows behind it
  const CROP_PAD = 0;   // no dark margin around the frame: the photo area is as large as it can be
  // パソコン（広い画面）：調整のつまみを右の調整欄（装飾と同じカード）に移す。せまくなったら元の場所に戻す
  const CPC = matchMedia('(pointer:fine) and (min-width:901px)');
  let cpcMoved = null;
  function applyCropPC(){
    const on = CPC.matches;
    cm.classList.toggle('cpc', on);
    if(on && !cpcMoved){
      const zr = cm.querySelectorAll('.zoompair .zoomrow'), mv = [];
      const take = (el, addCls, rmCls) => { mv.push({ el, p: el.parentNode, n: el.nextSibling, cls: el.className }); if(rmCls) el.classList.remove(...rmCls); if(addCls) el.classList.add(...addCls); return el; };
      const panel = document.createElement('div'); panel.className = 'tpanel ios croppanel';
      const sec = (title, rows) => { const d = document.createElement('details'); d.className = 'isec'; d.open = true;
        d.innerHTML = `<summary class="ilabel"><span class="sn">${title}</span><span class="chev" aria-hidden="true"></span></summary>`;
        const c = document.createElement('div'); c.className = 'icard'; rows.forEach(r => c.appendChild(r)); d.appendChild(c); return d; };
      const row = (label, els) => { const r = document.createElement('div'); r.className = 'irow ipos'; r.innerHTML = `<span>${label}</span>`; els.forEach(e => r.appendChild(take(e, ['ichip'], ['icon-btn']))); return r; };
      panel.appendChild(sec('大きさ・位置', [take(zr[0], ['irow']), row('合わせる', [$('fitW'), $('fitH'), $('fitC')])]));
      panel.appendChild(sec('回転・傾き', [take(zr[1], ['irow']), row('回転', [$('rotL'), $('rotR')]), row('反転', [$('flipH'), $('flipV')])]));
      // iPad の横向きと同じ並び：調整のカードの下に［写真を解除］［装飾を編集］、その下に横幅いっぱいの［↺ この写真の調整をリセット］
      { const r = document.createElement('div'); r.className = 'cpcacts';
        const rb = $('cropReset'), tb = $('cropToText');
        [$('cropDelete'), $('cropTextRow'), $('cropSave'), rb].forEach(el => r.appendChild(take(el)));
        rb.dataset.t = rb.textContent; rb.textContent = '↺ この写真の調整をリセット'; tb.dataset.t = tb.textContent; tb.textContent = 'aA 装飾を編集';
        panel.appendChild(r); }
      cm.querySelector('.sheet').insertBefore(panel, cm.querySelector('.cropacts2'));
      cpcMoved = { panel, mv, hint: null };
    } else if(!on && cpcMoved){
      for(let k = cpcMoved.mv.length - 1; k >= 0; k--){ const m = cpcMoved.mv[k]; m.el.className = m.cls; m.p.insertBefore(m.el, m.n); }
      [$('cropReset'), $('cropToText')].forEach(b => { if(b.dataset.t){ b.textContent = b.dataset.t; delete b.dataset.t; } });
      cpcMoved.panel.remove(); cpcMoved = null;
      cm.style.removeProperty('--cpw'); $('cropPrev').style.left = ''; $('cropNext').style.right = '';
    }
    cm.classList.toggle('dk', !stageCol().light);
  }
  CPC.addEventListener('change', () => { applyCropPC(); if(!cm.hidden) drawCrop(); });
  // iPad の横向き：右の欄の下に空いた所へ、［リセット］［写真を解除］［装飾］（写真の調整）・［装飾を全削除］（装飾）を移す。
  // ［グリッド］［完了］は一番下のまま
  const PADL = matchMedia('(pointer:coarse) and (orientation:landscape) and (min-height:600px)');
  let padMoved = null;
  function applyPadLand(){
    const on = PADL.matches;
    if(on && !padMoved){
      const mv = [], take = el => { mv.push({ el, p: el.parentNode, n: el.nextSibling }); return el; };
      const cr = document.createElement('div'); cr.className = 'cpadacts';
      [$('cropReset'), $('cropDelete'), $('cropTextRow'), $('cropSave')].forEach(el => cr.appendChild(take(el)));
      cm.querySelector('.rotrow').after(cr);
      const tr = document.createElement('div'); tr.className = 'tpadacts';
      tr.appendChild(take($('tResetAll'))); $('textModal').querySelector('.tpanel').appendChild(tr);
      [[$('cropReset'), '↺ この写真の調整をリセット'], [$('cropToText'), 'aA 装飾を編集']].forEach(([b, t]) => { b.dataset.pt = b.textContent; b.textContent = t; });
      cm.classList.add('ipl'); padMoved = { mv, cr, tr };
    } else if(!on && padMoved){
      for(let k = padMoved.mv.length - 1; k >= 0; k--){ const m = padMoved.mv[k]; m.p.insertBefore(m.el, m.n); }
      [$('cropReset'), $('cropToText')].forEach(b => { if(b.dataset.pt != null){ b.textContent = b.dataset.pt; delete b.dataset.pt; } });
      padMoved.cr.remove(); padMoved.tr.remove(); cm.classList.remove('ipl'); padMoved = null;
    }
  }
  PADL.addEventListener('change', () => { applyPadLand(); if(!cm.hidden) drawCrop(); });
  // パソコン（広い画面）の装飾：iPad と同じく［↺ このページの装飾をリセット］は右の欄の一番下、［グリッド］［完了］は右の欄の下に
  const TPC = matchMedia('(pointer:fine) and (min-width:901px)');
  let tpcMoved = null;
  function applyDecoPC(){
    const on = TPC.matches;
    if(on && !tpcMoved){ const b = $('tResetAll'), r = { p: b.parentNode, n: b.nextSibling }; const w = document.createElement('div'); w.className = 'tpadacts tpcacts'; w.appendChild(b); $('textModal').querySelector('.tpanel').appendChild(w); $('textModal').classList.add('tpc'); tpcMoved = { r, w }; }
    else if(!on && tpcMoved){ tpcMoved.r.p.insertBefore($('tResetAll'), tpcMoved.r.n); tpcMoved.w.remove(); $('textModal').classList.remove('tpc'); tpcMoved = null; }
  }
  TPC.addEventListener('change', applyDecoPC); applyDecoPC();
  // タブレット：装飾と同じく「写真の調整（〇ページ）」の見出しを出す
  cm.classList.toggle('ctab', COARSE && !PHONE);
  applyPadLand();
  function drawCrop(){
    const it = slots[cropIdx]; if(!it) return;
    if(!cpcMoved !== !CPC.matches) applyCropPC();
    { const k = lowK(cropIdx), gap = hasGap(it), cut = cutOf(it), w = $('cropWarn'), msg = [];
      if(gap) msg.push(['', '⚠ 枠の中に写真のない部分があります（余白の色になります）']);
      if(cut) msg.push(['cutnote', `✂ ${cut}`]);
      if(k){ const r = cropRect(it), kk = pxK(it), oh = params().outH; msg.push(['', `低解像度（${Math.round(r[2] * kk)}×${Math.round(r[3] * kk)}px／必要 ${Math.round(oh * itemRatio(it))}×${oh}px）：粗くなるおそれ。大きい画像への差し替えをおすすめします`]); }
      w.style.visibility = msg.length ? 'visible' : 'hidden';
      if(msg.length){ w.replaceChildren(...msg.flatMap(([c, t], i) => { const sp = document.createElement('span'); sp.className = c; sp.textContent = t; return i ? ['　', sp] : [sp]; })); w.title = msg.map(m => m[1]).join('\n'); } else { w.innerHTML = '&nbsp;'; w.title = ''; } }
    const src = srcOf(it), [w,h] = dims(src);
    const [fx,fy,fw,fh] = cropRect(it);
    const outW = fw*(1+2*CROP_PAD), outH = fh*(1+2*CROP_PAD);
    let maxW = cm.querySelector('.cropstage').clientWidth || 600;
    // the photo area gets whatever height the window has left after the buttons, sliders and text
    const sheet = cm.querySelector('.sheet'), stg = cm.querySelector('.cropstage');
    const other = sheet.scrollHeight - stg.offsetHeight;
    let maxH = Math.max(140, stableH() - 32 - other - 2);
    // スマホ横向き：写真は左の列いっぱいの高さを使う
    const sideBy = COARSE && matchMedia('(orientation:landscape)').matches;
    if(sideBy){ const cs = getComputedStyle(sheet); maxH = Math.max(120, stableH() - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 4); }
    // スマホ・タブレット：開いているあいだは、写真の枠の高さを変えない（ブラウザの枠が出入りしても大きさがゆれないように）
    if(COARSE && !cm.hidden){ if(cropHold && cropHold.w === window.innerWidth) maxH = cropHold.h; else cropHold = { w: window.innerWidth, h: maxH }; }
    let NAVW = 0;
    if(cpcMoved){
      // 写真の左右に ‹ › を置く余白。写真が高さいっぱいで横に余るときは、右の調整欄を広げる（330〜440px）
      const cs2 = getComputedStyle(stg), sw0 = stg.clientWidth - parseFloat(cs2.paddingLeft) - parseFloat(cs2.paddingRight);
      maxH = stg.clientHeight - parseFloat(cs2.paddingTop) - parseFloat(cs2.paddingBottom); NAVW = 56;
      const cur = parseFloat(cm.style.getPropertyValue('--cpw')) || 330, w0 = sw0 + (cur - 330) - 2*NAVW;
      const want = Math.round(Math.max(330, Math.min(440, 330 + (w0 - outW * Math.min(w0 / outW, maxH / outH)) - 24)));
      if(Math.abs(want - cur) > 2){ cm.style.setProperty('--cpw', want + 'px'); requestAnimationFrame(drawCrop); return; }
      maxW = sw0 - 2*NAVW;
    }
    cropScale = Math.min(maxW / outW, maxH / outH);
    const dpr = window.devicePixelRatio || 1, cs = cropScale;
    const cw = Math.round(outW*cs), ch = Math.round(outH*cs);
    if(ccv.style.width !== cw + 'px') ccv.style.width = cw + 'px';
    if(ccv.style.height !== ch + 'px') ccv.style.height = ch + 'px';
    if(cpcMoved){ const L = ccv.offsetLeft, R = stg.clientWidth - (ccv.offsetLeft + ccv.offsetWidth); $('cropPrev').style.left = Math.max(4, L - 50) + 'px'; $('cropNext').style.right = Math.max(4, R - 50) + 'px'; }
    ccv.width = Math.round(cw*dpr); ccv.height = Math.round(ch*dpr);
    cctx.setTransform(dpr,0,0,dpr,0,0);
    cctx.imageSmoothingQuality = 'high';
    const x = fw*CROP_PAD*cs, y = fh*CROP_PAD*cs, rw = fw*cs, rh = fh*cs;
    cctx.fillStyle = '#1b1c1f'; cctx.fillRect(0,0,cw,ch);
    cctx.fillStyle = padColor(); cctx.fillRect(x,y,rw,rh);
    cctx.drawImage(src, x - fx*cs, y - fy*cs, w*cs, h*cs);
    // 装飾: show the spread's text / images over this page (switchable), placed as on the whole cover spread
    const cp = cropIdx >> 1;
    if(cropShowText && hasDeco(cp) && cropGeo){
      const G = cropGeo, isWide = wide.has(cp) && cropIdx % 2 === 0;
      const startF = isWide ? 0 : cropIdx % 2 === 0 ? 0 : (G.wa + G.gapPx) / G.W;
      const widthF = isWide ? 1 : (cropIdx % 2 === 0 ? G.wa : G.wb) / G.W;
      const SW = rw / widthF;
      decoOf(cp).forEach(t => drawTextItem(cctx, t, x - startF * SW, y, SW, rh, (G.wa + G.gapPx / 2) / G.W));
    }
    cctx.fillStyle = 'rgba(0,0,0,.6)';
    cctx.fillRect(0,0,cw,y); cctx.fillRect(0,y+rh,cw,ch-y-rh);
    cctx.fillRect(0,y,x,rh); cctx.fillRect(x+rw,y,cw-x-rw,rh);
    cctx.strokeStyle = 'rgba(0,0,0,.55)'; cctx.lineWidth = 4;
    cctx.strokeRect(x+2,y+2,rw-4,rh-4);
    cctx.strokeStyle = 'rgba(255,255,255,.95)'; cctx.lineWidth = 2;
    cctx.strokeRect(x+1,y+1,rw-2,rh-2);
    if(cropGridOn) drawGuide(cctx, x, y, rw, rh, '#ff0000', 1, $('cropGridType').value);
  }

  function syncZoom(){
    const it = slots[cropIdx];
    const z = it ? it.z || 1 : 1, t = it ? it.tilt || 0 : 0;
    $('zoom').value = Math.log2(z); $('zoomo').textContent = Math.round(z*100) + '%';
    $('tilt').value = t; $('tilto').textContent = (t > 0 ? '+' : '') + t.toFixed(1) + '°';
    $('flipH').setAttribute('aria-pressed', it && it.flipH ? 'true' : 'false');
    $('flipV').setAttribute('aria-pressed', it && it.flipV ? 'true' : 'false');
  }
  function flip(key){
    const it = slots[cropIdx]; if(!it) return;
    it[key] = !it[key];
    if(key === 'flipH') it.ox = 1 - it.ox; else it.oy = 1 - it.oy;   // keep the same part of the picture in the frame
    makeView(it); syncZoom(); cropChanged();
  }
  $('flipH').addEventListener('click', () => flip('flipH'));
  $('flipV').addEventListener('click', () => flip('flipV'));
  function rotate(d){
    const it = slots[cropIdx]; if(!it) return;
    it.rot = ((it.rot||0) + d + 4) % 4; it.ox = it.oy = .5;
    makeView(it); cropChanged();
  }
  $('rotL').addEventListener('click', () => rotate(-1));
  $('rotR').addEventListener('click', () => rotate(1));
  let tiltRaf = 0;
  $('tilt').addEventListener('input', e => {
    const it = slots[cropIdx]; if(!it) return;
    it.tilt = +e.target.value; syncZoom();
    cancelAnimationFrame(tiltRaf);
    tiltRaf = requestAnimationFrame(() => { makeView(it); cropChanged(); });
  });
  function setZoom(z){
    const it = slots[cropIdx]; if(!it) return;
    it.z = Math.min(4, Math.max(0.25, z));
    if(Math.abs(it.z - 1) < 0.02) it.z = 1;   // snap to 100%
    syncZoom(); cropChanged();
  }
  // 拡大・縮小: 25%〜400% on a log scale, so 100% sits in the middle
  $('zoom').addEventListener('input', e => setZoom(Math.round(Math.pow(2, +e.target.value) * 100) / 100));
  // zoom so the photo's width (or height) exactly matches the frame, then centre it
  function fit(axis){
    const it = slots[cropIdx]; if(!it) return;
    const [w,h] = baseOf(it), R = needsCrop(it) ? itemRatio(it) : w/h;
    let bw = w, bh = h;
    if(w/h > R) bw = h*R; else bh = w/R;
    it.ox = it.oy = .5;
    setZoom(axis === 'w' ? bw / w : bh / h);
  }
  $('fitW').addEventListener('click', () => fit('w'));
  $('fitH').addEventListener('click', () => fit('h'));
  // keep the size, just put the photo back in the middle of the frame
  $('fitC').addEventListener('click', () => { const it = slots[cropIdx]; if(it){ it.ox = it.oy = .5; cropChanged(); } });
  ccv.addEventListener('wheel', e => { e.preventDefault(); const it = slots[cropIdx]; if(it) setZoom((it.z||1) * Math.exp(-e.deltaY * 0.0015)); }, {passive:false});
  let cropRaf = 0;
  function cropChanged(){
    drawCrop();
    cancelAnimationFrame(cropRaf);
    const p = cropIdx>>1;
    const idx = cropIdx;
    cropRaf = requestAnimationFrame(() => { renderPair(p); renderSlot(idx); });
  }
  // 指1本（またはマウス）で位置を動かす。指2本でピンチして拡大・縮小
  const cpts = new Map(); let cpan = null, cpinch = null;
  const panFrom = (it, x, y) => { const [w,h] = baseOf(it), r = cropRect(it); return { sx: x, sy: y, ox0: it.ox, oy0: it.oy, freeX: w - r[2], freeY: h - r[3] }; };
  ccv.addEventListener('pointerdown', e => {
    const it = slots[cropIdx]; if(!it) return;
    e.preventDefault();
    try{ ccv.setPointerCapture(e.pointerId); }catch(err){}
    cpts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if(cpts.size >= 2){ const [a, b] = [...cpts.values()]; cpinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: it.z || 1 }; cpan = null; return; }
    cpan = panFrom(it, e.clientX, e.clientY);
  });
  ccv.addEventListener('pointermove', ev => {
    if(!cpts.has(ev.pointerId)) return;
    cpts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const it = slots[cropIdx]; if(!it) return;
    if(cpinch && cpts.size >= 2){ const [a, b] = [...cpts.values()]; setZoom(cpinch.z0 * Math.hypot(a.x - b.x, a.y - b.y) / cpinch.d0); return; }
    if(!cpan) return;
    // free < 0 when zoomed out: the photo is smaller than the frame and moves inside it
    if(Math.abs(cpan.freeX) > 0.5) it.ox = Math.min(1, Math.max(0, cpan.ox0 - (ev.clientX - cpan.sx) / cropScale / cpan.freeX));
    if(Math.abs(cpan.freeY) > 0.5) it.oy = Math.min(1, Math.max(0, cpan.oy0 - (ev.clientY - cpan.sy) / cropScale / cpan.freeY));
    cropChanged();
  });
  const cropUp = ev => {
    cpts.delete(ev.pointerId);
    if(cpts.size < 2) cpinch = null;
    const it = slots[cropIdx];
    if(!cpts.size) cpan = null;
    else if(cpts.size === 1 && it){ const q = [...cpts.values()][0]; cpan = panFrom(it, q.x, q.y); }   // ピンチのあと、残った指でそのまま動かせる
  };
  ccv.addEventListener('pointerup', cropUp);
  ccv.addEventListener('pointercancel', cropUp);
  $('cropReset').addEventListener('click', () => { const it = slots[cropIdx]; if(it){ it.ox = it.oy = .5; it.z = 1; it.rot = 0; it.tilt = 0; it.flipH = it.flipV = false; makeView(it); syncZoom(); cropChanged(); } });
  $('cropDone').addEventListener('click', closeCrop);
  // 調整画面から、その写真の見開きへ（調整はそのまま残る）
  const leaveCrop = () => { const i = cropIdx; if(i < 0) return -1; cropBackToDeco = -1; closeCrop(); return i >> 1; };
  $('cropToList').addEventListener('click', () => {
    const p = leaveCrop(); if(p < 0) return;
    lastPair = p;
    if(viewMode !== 'list') setViewMode('list');
    requestAnimationFrame(() => pairUI[p] && pairUI[p].card.scrollIntoView({ block: 'center' }));
  });
  $('cropToPage').addEventListener('click', () => {
    const p = leaveCrop(); if(p < 0) return;
    const list = allPairs(); lastPair = p;
    if(viewMode === 'page'){ pagePos = Math.max(0, list.indexOf(p)); renderAll(); } else setViewMode('page');
    scrollTo({ top: 0 });
  });
  $('cropToView').addEventListener('click', () => { const p = leaveCrop(); if(p >= 0) openViewer(p); });
  // 前の写真・次の写真: every photo in card order (cover first in 写真集 mode)
  function cropOrder(){
    const out = [];
    allPairs().forEach(p => [p*2, p*2+1].forEach(i => { if(slots[i] && !isLocked(i) && !(i % 2 === 1 && wide.has(p))) out.push(i); }));
    return out;
  }
  function cropNavSync(){ const o = cropOrder(), k = o.indexOf(cropIdx); $('cropPrev').disabled = k <= 0; $('cropNext').disabled = k < 0 || k >= o.length - 1; }
  function cropGo(d){ const o = cropOrder(), k = o.indexOf(cropIdx); const j = o[k + d]; if(j == null) return; const p0 = cropIdx >> 1; openCrop(j); if((j >> 1) !== p0) pairUI[p0] && renderPair(p0); }
  $('cropPrev').addEventListener('click', () => cropGo(-1));
  $('cropNext').addEventListener('click', () => cropGo(1));
  document.addEventListener('keydown', e => {
    if(cm.hidden || !$('pagesModal').hidden) return;
    const a = document.activeElement; if(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
    if(e.key === 'ArrowLeft'){ e.preventDefault(); cropGo(-1); } else if(e.key === 'ArrowRight'){ e.preventDefault(); cropGo(1); }
  });
  $('cropDelete').addEventListener('click', () => {
    const i = cropIdx; if(i < 0 || !slots[i]) return;
    const nm = (slots[i].name || '').replace(/[<>&]/g, '');
    askYesNo('この写真を消しますか？', `<p>${slotLabel(i)}${nm ? `（${nm}）` : ''}をこの見開きから外します。調整（拡大・回転など）も消えます。</p>`, () => { closeCrop(); clearSlot(i); });
  });
  cm.addEventListener('click', e => { if(e.target === cm) closeCrop(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && !cm.hidden && $('pagesModal').hidden) closeCrop(); });
  window.addEventListener('resize', () => { if(!cm.hidden) drawCrop(); });
  ['crop','grid','sheetCols','sheetBg'].forEach(id => $(id).addEventListener('change', syncSummary));
  function setShadow(on){
    const b = $('shadowOn');
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    b.querySelector('.tl').textContent = on ? 'ON' : 'OFF';
    $('shadowRows').classList.toggle('off', !on);
  }
  $('shadowOn').addEventListener('click', () => { setShadow(!shadowOn()); syncSummary(); renderAll(); saveSettings(); });
  function syncGridToggle(){
    const on = $('grid').checked, b = $('gridToggle');
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    b.querySelector('.tl').textContent = on ? 'ON' : 'OFF';
    b.closest('.gridbox').classList.toggle('off', !on);
  }
  // 写真の調整画面のグリッドは、一覧側とは別に ON / OFF（種類は共通）
  // 装飾画面のグリッド（これも別に ON / OFF と種類）
  let tGridOn = false;
  function syncTGrid(){ $('tGrid').setAttribute('aria-checked', tGridOn ? 'true' : 'false'); $('tGrid').querySelector('.tl').textContent = tGridOn ? 'ON' : 'OFF'; }
  $('tGridType').innerHTML = $('gridType').innerHTML; $('tGridType').value = 'g3';
  $('tGrid').addEventListener('click', () => { tGridOn = !tGridOn; syncTGrid(); tDraw(); saveSettings(); });
  $('tGridType').addEventListener('change', () => { if(!tGridOn){ tGridOn = true; syncTGrid(); } tDraw(); saveSettings(); });
  let cropGridOn = true;
  $('cropGridType').innerHTML = $('gridType').innerHTML; $('cropGridType').value = 'g3'; syncCropGrid();
  $('cropGridType').addEventListener('change', () => { if(!cropGridOn){ cropGridOn = true; syncCropGrid(); } if(!cm.hidden) drawCrop(); saveSettings(); });
  function syncCropGrid(){ $('cropGrid').setAttribute('aria-checked', cropGridOn ? 'true' : 'false'); $('cropGrid').querySelector('.tl').textContent = cropGridOn ? 'ON' : 'OFF'; }
  $('cropGrid').addEventListener('click', () => { cropGridOn = !cropGridOn; syncCropGrid(); if(!cm.hidden) drawCrop(); saveSettings(); });
  $('gridToggle').addEventListener('click', () => {
    $('grid').checked = !$('grid').checked;
    $('grid').dispatchEvent(new Event('change'));
  });
  $('grid').addEventListener('change', syncGridToggle);
  $('grid').addEventListener('change', () => { renderAll(); });
  $('gridType').addEventListener('change', () => { if(!$('grid').checked){ $('grid').checked = true; syncGridToggle(); } renderAll(); if(!cm.hidden) drawCrop(); saveSettings(); });
  $('blank').addEventListener('input', () => renderAll());
  $('pad').addEventListener('input', () => { slots.forEach((it,i) => { if(it && it.view && !sample){ makeView(it); renderSlot(i); } }); renderAll(); if(!cm.hidden) drawCrop(); });
  $('crop').addEventListener('change', () => {
    const nh = nativeH($('crop').value); if(nh){ $('outH').value = nh; syncOutputs(); }
    if(booklet && !syncTobiraLayout()){ bookTexts(pagesValue(), PAIRS); allPairs().forEach(renderVals); updateGlobal(); }   // 扉・奥付 only exist for Photoback
    for(let i=0;i<slots.length;i++) renderSlot(i); renderAll();
    if(backOff()) status('Photoback では裏表紙に印刷できないため、裏表紙は空白にして編集できないようにしました（入れていた写真・装飾は残してあり、ほかの比率に戻すとまた表示されます）。');
    fitGraphPages();
  });

