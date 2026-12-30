  // ---------- 表示の切り替え ----------
  let viewMode = 'list', pagePos = 0;
  function syncPageMode(){
    const page = viewMode === 'page', list = allPairs();
    pagePos = Math.max(0, Math.min(list.length - 1, pagePos));
    spreadsEl.classList.toggle('pagemode', page);
    pairUI.forEach((ui, p) => { ui.card.classList.toggle('pgoff', page && p !== list[pagePos]); if(!page){ ui.card.style.marginTop = ''; const st = ui.card.querySelector('.stage'); if(st.style.height) st.style.height = ''; } });
    $('pageNav').hidden = !page;
    if(page){ $('pgLabel').textContent = `${pagePos + 1} / ${list.length}`; $('pgPrev').disabled = pagePos === 0; $('pgNext').disabled = pagePos >= list.length - 1; }
    else ['pgPrev', 'pgNext'].forEach(id => $(id).hidden = true);
    $('vmList').setAttribute('aria-pressed', page ? 'false' : 'true'); $('vmPage').setAttribute('aria-pressed', page ? 'true' : 'false');
  }
  // the spread last worked on (clicked, dropped on, opened in 調整 / 装飾): ページ opens there, and ページ一覧 scrolls back to it
  let lastPair = null;
  spreadsEl.addEventListener('pointerdown', e => { const c = e.target.closest('.spread'); const p = pairUI.findIndex(u => u.card === c); if(p >= 0) lastPair = p; }, true);
  spreadsEl.addEventListener('drop', e => { const c = e.target.closest('.spread'); const p = pairUI.findIndex(u => u.card === c); if(p >= 0) lastPair = p; }, true);
  // ‹ › sit right beside the shown spread (moved into its stage, placed from the canvas box)
  function placePageArrows(){
    const page = viewMode === 'page', ui = page && pairUI[allPairs()[pagePos]];
    ['pgPrev', 'pgNext'].forEach(id => $(id).hidden = !ui);
    if(!ui){ document.querySelectorAll('.pgpeek,.pgnum').forEach(c => c.hidden = true); return; }
    document.querySelectorAll('.pgpeek').forEach(c => { if(c.parentNode !== ui.card.querySelector('.stage')) c.remove(); });
    const st = ui.card.querySelector('.stage'), cv = ui.cv, a = $('pgPrev'), b = $('pgNext');
    if(a.parentNode !== st){ st.appendChild(a); st.appendChild(b); }
    const top = cv.offsetTop + cv.offsetHeight / 2 - 19;
    a.style.top = b.style.top = top + 'px';
    const over = PG_OVER(); a.classList.toggle('over', over); b.classList.toggle('over', over);
    if(over){ a.style.top = b.style.top = (cv.offsetTop + cv.offsetHeight / 2 - 16) + 'px'; a.style.left = (cv.offsetLeft + 6) + 'px'; b.style.left = (cv.offsetLeft + cv.offsetWidth - 38) + 'px'; }   // 写真の上に小さく重ねる
    else { a.style.left = '8px'; b.style.left = (st.clientWidth - 48) + 'px'; }   // 画面の端に（のぞかせた前後の見開きの上）
    placePeeks(st, cv, over);
    // ページ番号は写真の下の真ん中に（例：10 - 11）
    const bar = ui.card.querySelector('.bar');
    let pn = bar.querySelector('.pgnum'); if(!pn){ document.querySelectorAll('.pgnum').forEach(e => e.remove()); pn = document.createElement('div'); pn.className = 'pgnum'; bar.prepend(pn); }
    // 各ページの下に、それぞれのページ番号（写真の横の真ん中に）
    const side = c => { const e = ui.card.querySelector(`.bar .bside.${c} .pn`); return e ? e.textContent.trim() : ''; };
    const L = side('l'), R = side('r'), one = wide.has(allPairs()[pagePos]) && !!L !== !!R;
    pn.hidden = !L && !R; pn.textContent = '';
    const x0 = cv.getBoundingClientRect().left - pn.getBoundingClientRect().left, w = cv.offsetWidth;
    [[L, one ? .5 : .25], [R, one ? .5 : .75]].forEach(([t, f]) => { if(!t) return; const sp = document.createElement('span'); sp.textContent = t; sp.style.left = (x0 + w * f) + 'px'; pn.appendChild(sp); });
    // ボタンと重なるとき（スマホなど）は、ボタンの上の行に出す
    pn.classList.remove('stack');
    { const ctr = bar.querySelector('.ctr'), cr = ctr && ctr.getBoundingClientRect();
      if(cr && [...pn.children].some(sp => { const r = sp.getBoundingClientRect(); return r.right > cr.left - 6 && r.left < cr.right + 6; })){
        pn.classList.add('stack'); const x1 = cv.getBoundingClientRect().left - pn.getBoundingClientRect().left;
        [...pn.children].forEach((sp, k) => { const f = parseFloat(sp.style.left) - x0; sp.style.left = (x1 + f) + 'px'; }); } }
    // パソコン：下に余白が残るときは、そのぶん写真を縦に大きく（画面の下までぴったりに）
    if(!COARSE){
      const root = document.documentElement, cur = parseFloat(getComputedStyle(root).getPropertyValue('--pgExtra')) || 170;
      const left = window.innerHeight - ui.card.getBoundingClientRect().bottom - 14 + window.scrollY * 0;
      if(Math.abs(left) > 4 && pgFitN < 3){ pgFitN++; root.style.setProperty('--pgExtra', Math.max(60, cur - left) + 'px'); requestAnimationFrame(renderAll); }
      else pgFitN = 0;
    }
  }
  let pgFitN = 0, pgTipT = 0;
  // 前後の見開きを、左右の端から少しのぞかせる（写真の大きさは変えない。写真の外の余白に置く）
  function placePeeks(st, cv, over){
    const list = allPairs(), P = [list[pagePos - 1], list[pagePos + 1]];
    let el = st.querySelectorAll('.pgpeek');
    if(el.length < 2){ el.forEach(e => e.remove()); el = [0, 1].map(() => { const c = document.createElement('canvas'); c.className = 'pgpeek'; st.appendChild(c); return c; }); }
    const H = cv.offsetHeight, gapL = cv.offsetLeft, gapR = st.clientWidth - (cv.offsetLeft + cv.offsetWidth), GAP = 24;
    [0, 1].forEach(k => {
      const c = el[k], p = P[k], w = Math.floor((k ? gapR : gapL) - GAP);
      if(over || p == null || w < 16 || !H){ c.hidden = true; return; }
      const dpr = Math.min(2, window.devicePixelRatio || 1), off = document.createElement('canvas');
      try{ compose(p, off, Math.round(H * dpr * 1.6)); }catch(e){ c.hidden = true; return; }
      if(!off.width || !off.height){ c.hidden = true; return; }
      const sc = H / off.height, vw = Math.min(w, off.width * sc, 56);   // ‹ › のボタンの幅くらいだけ
      c.width = Math.round(vw * dpr); c.height = Math.round(H * dpr); c.style.width = vw + 'px'; c.style.height = H + 'px';
      c.style.top = cv.offsetTop + 'px'; c.style.left = k ? (st.clientWidth - vw) + 'px' : '0px';   // 画面の端に寄せて、‹ › と重ねる
      const g = c.getContext('2d'), sw = vw / sc;
      // 左は前の見開きの右端、右は次の見開きの左端を見せる
      g.drawImage(off, k ? 0 : off.width - sw, 0, sw, off.height, 0, 0, c.width, c.height);
      c.hidden = false;
    });
  }
  // スマホ（せまい画面）の見開き表示：‹ › は写真の上に重ねて、左右の余白をなくす。指で左右にスワイプしてもめくれる
  // 写真の横に ‹ › を置く余白がなければ（スマホの縦向きなど）、写真の上に重ねる
  // 端をタップしてめくったとき、最初の数回だけ ‹ › を薄く光らせて「ここでめくれる」と知らせる
  function pgTapFx(d){
    let n = 0; try{ n = +(localStorage.getItem('pbm-pgtap') || 0); }catch(e){}
    if(n >= 5) return; try{ localStorage.setItem('pbm-pgtap', n + 1); }catch(e){}
    const fx = document.createElement('div'); fx.className = 'pgtapfx ' + (d < 0 ? 'l' : 'r'); fx.textContent = d < 0 ? '‹' : '›';
    document.body.appendChild(fx); setTimeout(() => fx.remove(), 700);
  }
  function PG_OVER(){ const ui = pairUI[allPairs()[pagePos]]; if(!ui) return false; const st = ui.card.querySelector('.stage'); return (st.clientWidth - ui.cv.offsetWidth) / 2 < 50; }
  { let sx = null, sy = 0;
    spreadsEl.addEventListener('touchstart', e => { if(viewMode !== 'page' || e.touches.length !== 1 || !e.target.closest('.stage')){ sx = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    spreadsEl.addEventListener('touchend', e => {
      if(sx === null || viewMode !== 'page') return;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
      if(Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && !document.body.classList.contains('moving')){
        const n = allPairs().length, to = pagePos + (dx < 0 ? 1 : -1);
        if(to >= 0 && to < n) pageStep(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  }
  function setViewMode(m){
    if(m === viewMode) return;
    const list = allPairs();
    if(m === 'page'){ if(lastPair != null && list.includes(lastPair)) pagePos = list.indexOf(lastPair); }
    else lastPair = list[pagePos];
    viewMode = m; renderAll();
    if(m === 'list' && lastPair != null && pairUI[lastPair]) requestAnimationFrame(() => pairUI[lastPair].card.scrollIntoView({ block: 'center' }));
  }
  $('vmList').addEventListener('click', () => setViewMode('list'));
  $('vmPage').addEventListener('click', () => setViewMode('page'));
  // 上の「プレビュー」は、いつも最初の写真（表紙に写真があれば表紙）から
  $('vmZoom').addEventListener('click', () => openViewer());
  // 見開き表示で前後へ移るときは、写真が横にすべって入れ替わる（今の写真が出ていき、次の写真が入ってくる）
  let pgSlide = null;
  const pageStep = d => {
    const list = allPairs(), to = pagePos + d;
    if(to < 0 || to >= list.length) return;
    if(pgSlide) pgSlide();   // 前のすべりが途中なら、すぐ終わらせる
    const from = pairUI[list[pagePos]], fcv = from && from.cv;
    let ghost = null;
    if(fcv && fcv.width && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      ghost = document.createElement('canvas'); ghost.className = 'pgghost'; ghost.width = fcv.width; ghost.height = fcv.height;
      ghost.style.width = fcv.offsetWidth + 'px'; ghost.style.height = fcv.offsetHeight + 'px';
      try{ ghost.getContext('2d').drawImage(fcv, 0, 0); }catch(e){ ghost = null; }
    }
    pagePos = to; renderAll(); lastPair = allPairs()[pagePos];
    const ui = pairUI[allPairs()[pagePos]];
    if(!ghost || !ui || !ui.cv.animate) return;
    const st = ui.card.querySelector('.stage'), cv = ui.cv, W = st.clientWidth;
    ghost.style.left = (cv.offsetLeft + (cv.offsetWidth - parseFloat(ghost.style.width)) / 2) + 'px';
    ghost.style.top = (cv.offsetTop + (cv.offsetHeight - parseFloat(ghost.style.height)) / 2) + 'px';
    st.classList.add('pgslide'); st.appendChild(ghost);
    const opt = { duration: 340, easing: 'cubic-bezier(.22,.8,.24,1)' };
    const aIn = cv.animate([{ transform: `translateX(${d * W}px)` }, { transform: 'translateX(0)' }], opt);
    const aOut = ghost.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-d * W}px)` }], opt);
    const done = () => { if(pgSlide !== done) return; pgSlide = null; try{ aIn.cancel(); aOut.cancel(); }catch(e){} ghost.remove(); st.classList.remove('pgslide'); };
    pgSlide = done; aOut.onfinish = done;
  };
  $('pgPrev').addEventListener('click', () => pageStep(-1));
  $('pgNext').addEventListener('click', () => pageStep(1));
  document.addEventListener('keydown', e => {
    if(viewMode !== 'page' || e.altKey || e.ctrlKey || e.metaKey) return;
    // 開いている（画面に出ている）ポップアップがあるときは送らない
    if([...document.querySelectorAll('[aria-modal="true"], .modal')].some(el => !el.hidden && el.getClientRects().length)) return;
    if(!$('tour').hidden) return;
    if(/^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable)) return;
    if(e.key === 'ArrowLeft'){ e.preventDefault(); pageStep(-1); } else if(e.key === 'ArrowRight'){ e.preventDefault(); pageStep(1); }
  });
  // iPad・スマホは画面が小さいので、横は8枚まで（10枚は出さない）
  const COARSE = matchMedia('(pointer:coarse)').matches;
  const PHONE = COARSE && Math.min(screen.width, screen.height) < 600;   // スマホ（タブレットより小さい画面）
  // スマホ・タブレット：調整・装飾・プレビューなどの画面を開いているあいだは、うしろのページを動かさない
  // （いちばん上で指を下に引いても、ブラウザの枠が出てきて画面や写真が小さくなる、ということが起きないように）
  let mLockH = 0, mLockW = 0;
  function stableH(){ if(!COARSE || !mLockH) return window.innerHeight; if(window.innerWidth !== mLockW){ mLockW = window.innerWidth; mLockH = window.innerHeight; } return mLockH; }
  if(COARSE){
    const openSel = '.modal:not([hidden]), #viewer:not([hidden]), #setSheet:not([hidden]), #manual:not([hidden])';
    const sync = () => {
      const on = !!document.querySelector(openSel);
      if(on && !document.documentElement.classList.contains('mlock')){ mLockH = window.innerHeight; mLockW = window.innerWidth; if(window.scrollX) window.scrollTo(0, window.scrollY); }
      if(!on) mLockH = 0;
      document.documentElement.classList.toggle('mlock', on);
    };
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['hidden'], subtree: true, childList: true });
    sync();
    // 中で縦にスクロールできる所（調整の一覧など）以外では、指で引っぱってもページが動かないように
    const canScroll = (el, dy) => {
      for(; el && el !== document.body && el !== document.documentElement; el = el.parentElement){
        const cs = getComputedStyle(el);
        if(/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1){
          if(dy > 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
          return false;   // 端まで来ている：それ以上引っぱっても、うしろのページは動かさない
        }
        if(/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) return true;   // 横にスクロールする列
      }
      return false;
    };
    let ty = 0;
    document.addEventListener('touchstart', e => { if(e.touches.length === 1) ty = e.touches[0].clientY; }, { passive: true, capture: true });
    document.addEventListener('touchmove', e => {
      if(!document.documentElement.classList.contains('mlock') || e.touches.length !== 1) return;
      const t = e.target;
      if(t.closest && t.closest('input, select, textarea, [contenteditable="true"]')) return;
      const dy = e.touches[0].clientY - ty;
      if(!canScroll(t, dy) && e.cancelable) e.preventDefault();
    }, { passive: false, capture: true });
  }
  if(PHONE) $('cols5').hidden = true;
  // スマホ・タブレット、またはパソコンでも窓をせまくしたとき：右のメニューは、必要なときだけ写真の上に重ねて出す
  // （せまい窓で、メニューがいちばん下に回って見えなくなるのを防ぐ）
  const NARROW = matchMedia('(max-width:900px)');
  const compactOn = () => true;   // 上の設定は、パソコンも iPad と同じく「設定」ボタンにまとめる（押したときだけ開く）
  {
    // 右のメニューは、パソコンでも iPad と同じく「≡ メニュー」から開く（常に表示しない）
    const drawerOn = () => true;
    const aside = document.querySelector('.grid>aside'), inner = aside.querySelector('.sidein');
    const tab = document.createElement('button'); tab.type = 'button'; tab.className = 'sidetab'; tab.setAttribute('aria-label', 'メニューを開く');
    tab.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.2h11M2.5 8h11M2.5 11.8h11"/></svg>メニュー';   // 三本線：いろいろ入っている場所
    const scrim = document.createElement('div'); scrim.className = 'sidescrim'; scrim.hidden = true;
    const hd = document.createElement('div'); hd.className = 'sidehd';
    hd.innerHTML = '<span>メニュー</span><button type="button" aria-label="メニューを閉じる"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>';
    inner.prepend(hd); document.body.append(scrim); document.querySelector('.dropbar .viewrow').append(tab);   // 「≡ メニュー」は［一覧｜見開き｜プレビュー］と同じ行の右端に
    const sideOpen = on => { document.body.classList.toggle('sideopen', on); scrim.hidden = !on; aside.setAttribute('aria-hidden', on ? 'false' : 'true'); if(on) aside.scrollTop = 0; };
    tab.addEventListener('click', () => sideOpen(true));
    scrim.addEventListener('click', () => sideOpen(false));
    hd.querySelector('button').addEventListener('click', () => sideOpen(false));
    addEventListener('keydown', e => { if(e.key === 'Escape' && document.body.classList.contains('sideopen')) sideOpen(false); });
    // 書き出しや写真選びで別の画面が開くときは、メニューを閉じる
    aside.addEventListener('click', e => { if(e.target.closest('#saveAll,#saveSheet,#saveSingles,#clearAll')) setTimeout(() => sideOpen(false), 0); });
    $('fileMany').addEventListener('change', () => sideOpen(false));
    // 写真がないあいだ（はじめの画面）は出さない
    const showTab = () => { tab.hidden = !drawerOn() || !document.querySelector('.grid') || !document.querySelector('.grid').offsetParent; if(tab.hidden) sideOpen(false); };
    const applyDrawer = () => { document.body.classList.toggle('sidedrawer', drawerOn()); if(!drawerOn()) aside.removeAttribute('aria-hidden'); showTab(); };
    NARROW.addEventListener('change', applyDrawer);
    setInterval(showTab, 800); applyDrawer(); sideOpen(false); if(!drawerOn()) aside.removeAttribute('aria-hidden');
    // パソコン（広い画面）：［一覧｜見開き｜プレビュー］と「≡ メニュー」も、上の色のバーの中に入れる（下の段はなくす）
    //  並び：設定 ／ 表示の切り替え（間の真ん中）／ BOOKの名前・上書き・別名 ／ メニュー。せまい画面・タブレットは今までどおり下の段
    const HDRNAV = matchMedia('(pointer:fine) and (min-width:1100px)');
    const placeNav = () => {
      const vs = document.querySelector('.vseg'), vr = document.querySelector('.dropbar .viewrow'), wb = $('modeLine').querySelector('.workbtns'), on = HDRNAV.matches;
      document.body.classList.toggle('hdrnav', on);
      if(on){ if(vs.parentElement !== $('modeLine')) wb.before(vs); if(tab.parentElement !== $('modeLine')) wb.after(tab); }
      else { if(vs.parentElement !== vr) vr.prepend(vs); if(tab.parentElement !== vr) vr.append(tab); }
    };
    HDRNAV.addEventListener('change', placeNav); placeNav();
  }
  // 上の設定は「設定」ボタンにまとめて、押したときだけ開く（いまの設定はボタンに短く表示。パソコンも iPad と同じ）
  {
    const ml = $('modeLine'), sheet = document.createElement('div');
    sheet.id = 'setSheet'; sheet.className = 'setsheet'; sheet.hidden = true;
    sheet.innerHTML = '<div class="setsh-in" role="dialog" aria-modal="true" aria-label="作るものの設定"><div class="setsh-hd"><b>作るものの設定</b><button type="button" class="setsh-ok">完了</button></div><div class="setsh-body"></div><p class="setsh-note">設定は、作っている途中でもいつでも変えられます。</p></div>';
    document.body.appendChild(sheet);
    const body = sheet.querySelector('.setsh-body');
    // 設定の部品は、せまいときだけシートの中へ移し、広くなったら元の場所に戻す
    const mctls = [...ml.querySelectorAll(':scope > .mctl')].map(m => { const mark = document.createComment('mctl'); m.before(mark); return { m, mark }; });
    const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'setBtn'; btn.className = 'setbtn';
    btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h7M12.5 4.5h1M2.5 11.5h1M6.5 11.5h7"/><circle cx="11" cy="4.5" r="1.6"/><circle cx="5" cy="11.5" r="1.6"/></svg><span class="setsum"></span>';
    ml.insertBefore(btn, ml.firstChild);
    const applySheet = () => {
      const on = compactOn();
      mctls.forEach(({ m, mark }) => { if(on){ if(m.parentElement !== body) body.appendChild(m); } else if(m.parentElement !== ml){ mark.after(m); } });
      btn.hidden = !on; document.body.classList.toggle('setcompact', on);
      if(!on && !sheet.hidden){ sheet.hidden = true; document.body.classList.remove('setopen'); }
    };
    NARROW.addEventListener('change', applySheet); applySheet();
    const short = id => { const e = $(id); if(!e || !e.options || e.selectedIndex < 0) return ''; return e.options[e.selectedIndex].text.trim().split(/[\s　（(]/)[0]; };
    const sum = () => {
      const parts = [];
      if($('bookletOn').getAttribute('aria-checked') === 'true') parts.push('写真集');
      parts.push(short('crop'), short('pages'), ($('fmt').value || '').toUpperCase());
      btn.querySelector('.setsum').textContent = parts.filter(Boolean).join('・');
      btn.title = '作るものの設定を開く';   // 設定の中身はボタンに書いてあるので、説明には繰り返さない
    };
    // 枠の左端は、設定のボタンの左端にそろえる（入りきらないときは右を画面の端に合わせる）
    const place = () => { const b = document.getElementById('setBtn'), w = Math.min(560, innerWidth - 28), x = b ? Math.round(b.getBoundingClientRect().left) : 14; sheet.style.paddingLeft = Math.max(14, Math.min(x, innerWidth - 14 - w)) + 'px'; };
    const open = () => { sum(); place(); sheet.hidden = false; document.body.classList.add('setopen'); };
    addEventListener('resize', () => { if(!sheet.hidden) place(); });
    const close = () => { sheet.hidden = true; document.body.classList.remove('setopen'); sum(); };
    btn.addEventListener('click', open);
    sheet.querySelector('.setsh-ok').addEventListener('click', close);
    sheet.addEventListener('click', e => { if(e.target === sheet) close(); });
    document.addEventListener('keydown', e => { if(e.key === 'Escape' && !sheet.hidden) close(); });
    body.addEventListener('change', sum); body.addEventListener('click', () => setTimeout(sum, 0));
    setInterval(() => { if(sheet.hidden) sum(); }, 1500);   // BOOKを開いたときなど、ほかの所で設定が変わったとき
    sum();
    // 選択肢は、端末のプルダウンではなく、この枠の中に1つだけ出す（iPad で2重に出ないように。選べないものは出さない）
    const pop = document.createElement('div'); pop.className = 'selpop'; pop.hidden = true; pop.setAttribute('role', 'listbox');
    sheet.appendChild(pop);
    let popSel = null;
    const popClose = () => { pop.hidden = true; if(popSel) popSel.classList.remove('selopen'); popSel = null; };
    const popOpen = sel => {
      popSel = sel; sel.classList.add('selopen');
      const opts = [...sel.options].filter(o => !o.hidden && !o.disabled);
      pop.innerHTML = opts.map(o => `<button type="button" role="option" data-v="${o.value.replace(/"/g, '&quot;')}" aria-selected="${o.selected}"${o.selected ? ' class="on"' : ''}>${o.textContent.replace(/[<>&]/g, '')}</button>`).join('');
      const r = sel.getBoundingClientRect(), below = innerHeight - r.bottom - 12, above = r.top - 12;
      pop.style.left = r.left + 'px'; pop.style.width = r.width + 'px'; pop.hidden = false;
      const h = pop.scrollHeight, down = below >= Math.min(h, 240) || below >= above;
      pop.style.maxHeight = Math.max(160, down ? below : above) + 'px';
      pop.style.top = (down ? r.bottom + 4 : Math.max(12, r.top - 4 - Math.min(h, above))) + 'px';
      const on = pop.querySelector('.on'); if(on) on.scrollIntoView({ block: 'center' });
    };
    pop.addEventListener('click', e => {
      const b = e.target.closest('button'); if(!b || !popSel) return;
      const sel = popSel; popClose();
      if(sel.value !== b.dataset.v){ sel.value = b.dataset.v; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
      sum();
    });
    body.querySelectorAll('select').forEach(sel => {
      // 端末のプルダウンを出さずに、こちらの一覧を出す
      if(!COARSE) return;   // パソコンは、いつものプルダウンのまま
      sel.addEventListener('mousedown', e => e.preventDefault());
      sel.addEventListener('touchend', e => { e.preventDefault(); popSel === sel ? popClose() : popOpen(sel); }, { passive: false });
      sel.addEventListener('click', e => { e.preventDefault(); });
      sel.addEventListener('keydown', e => { if(e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); popOpen(sel); } });
    });
    sheet.addEventListener('pointerdown', e => { if(!pop.hidden && !pop.contains(e.target) && e.target !== popSel) popClose(); }, true);
    sheet.querySelector('.setsh-in').addEventListener('scroll', popClose);
    sheet.querySelector('.setsh-ok').addEventListener('click', popClose);
    sheet.addEventListener('click', e => { if(e.target === sheet) popClose(); });
    document.addEventListener('keydown', e => { if(e.key === 'Escape') popClose(); });
    sum();
  }
  function setCols(n){
    n = n === 5 ? 5 : n === 4 ? 4 : 2;
    if(n === 5 && PHONE) n = 4;
    spreadsEl.classList.toggle('cols4', n >= 4); spreadsEl.classList.toggle('cols5', n === 5);
    [2, 4, 5].forEach(k => $('cols' + k).setAttribute('aria-pressed', n === k ? 'true' : 'false'));
  }
  // ボタンの「◯枚」は、実際に横に並ぶページの数に合わせる（スマホの縦向きは 2枚／4枚）
  function colLabels(){
    const port = matchMedia('(orientation:portrait)').matches, L = !COARSE ? ['4枚', '8枚', '10枚'] : port ? ['2枚', '4枚', '8枚'] : ['4枚', '8枚', '10枚'];
    $('cols2').textContent = L[0]; $('cols4').textContent = L[1]; $('cols5').textContent = L[2];
  }
  colLabels(); addEventListener('resize', colLabels);
  const colsNow = () => spreadsEl.classList.contains('cols5') ? 5 : spreadsEl.classList.contains('cols4') ? 4 : 2;
  [['cols2',2],['cols4',4],['cols5',5]].forEach(([id,n]) => $(id).addEventListener('click', () => { setCols(n); renderAll(); saveSettings(); }));
  function valueFor(idx){
    if(idx >= bodyLen() || isLocked(idx)) return '';
    if(booklet) idx -= 1;   // photo order starts at page 1
    if(!tplOn()) return '';
    const r = tplRanges().find(r => idx >= r.start && idx < r.end);
    const t = r && TEMPLATES[r.k];
    return t ? (t.v[idx - r.start] || '') : '';
  }
  function renderVals(p){
    const ui = pairUI[p]; if(!ui || !ui.vals) return;
    [0,1].forEach(k => {
      const idx = p*2 + k, v = k === 1 && wide.has(p) ? '' : valueFor(idx), el = ui.vals[k];
      el.innerHTML = '';
      if(!v) return;
      const b = document.createElement('b'); b.textContent = v;
      const f = document.createElement('small'); f.textContent = FRAMING[v.replace(/^[^0-9.]+/, '')] || '';
      el.append(b, f);
    });
    fitVals(p);
  }
  // テンプレの値は、それぞれの写真（左ページ・右ページ）の真ん中に出す。
  // ボタンや番号に重なりそうなら、空いている所（番号とボタンのあいだ）にずらして収める。それでも入らないときだけ、説明→値の順に省く
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(() => pairUI.forEach((u, p) => fitVals(p)));
  // 見た目をそろえる：どれか1つでも説明を省いたら、ほかも省いた形にそろえる
  let unifyT = 0;
  function unifyVals(){ clearTimeout(unifyT); unifyT = setTimeout(() => {
    const all = pairUI.flatMap(u => u.vals ? [...u.vals] : []).filter(el => el.childNodes.length && el.offsetParent);
    const short = all.some(el => el.classList.contains('nosm'));
    all.forEach(el => el.classList.toggle('nosmall', short && !el.classList.contains('nosm')));
  }, 60); }
  function fitVals(p){
    const ui = pairUI[p]; if(!ui || !ui.vals) return;
    // 表紙の番号：入りきらないときは「裏／表」の1文字に
    if(ui.pns) ui.pns.forEach(b => { const full = b.dataset.full || (b.dataset.full = b.textContent); if(!b.dataset.s){ delete b.dataset.full; return; } b.textContent = full; const bs = b.parentElement; if(bs && b.scrollWidth > bs.clientWidth + 1 || (ui.card.offsetWidth && ui.card.offsetWidth < 300)) b.textContent = b.dataset.s; });
    const bar = ui.vals[0].parentElement, br = bar.getBoundingClientRect(); if(!br.width) return;
    const ctr = bar.querySelector('.ctr').getBoundingClientRect(), pns = ui.pns || [];
    const edge = (b, side) => { if(!b || b.hidden) return null; const r = b.getBoundingClientRect(); return r.width ? r : null; };
    ui.vals.forEach((el, k) => {
      el.classList.remove('nosm', 'novl'); el.style.left = '';
      if(!el.childNodes.length) return;
      const pn = edge(pns[k]);
      // 使える範囲（バーの中の座標）
      const g = br.width < 280 ? 3 : 6;
      const lo = k === 0 ? (pn ? pn.right - br.left + g : g) : ctr.right - br.left + g;
      const hi = k === 0 ? ctr.left - br.left - g : (pn ? pn.left - br.left - g : br.width - g);
      const want = br.width * (k === 0 ? .25 : .75);
      const place = () => { const w = el.offsetWidth; if(w > hi - lo) return false; const c = Math.max(lo + w / 2, Math.min(hi - w / 2, want)); el.style.left = c + 'px'; return true; };
      if(place()) return;
      el.classList.add('nosm'); if(place()) return;
      el.classList.add('novl');
    });
    unifyVals();
  }
  function shadowOn(){ return $('shadowOn').getAttribute('aria-checked') === 'true'; }
  function params(){
    return { shW:+$('shW').value, shA:+$('shA').value/100, shC:+$('shC').value,
             gap: shadowOn() ? +$('gap').value : 0, outH: exOv ? exOv.outH : +$('outH').value, q:+$('q').value/100 };
  }
  function srcOf(item){ return item.view || item.src; }
  function makeView(item){
    const rot = ((item.rot||0) % 4 + 4) % 4, tilt = (item.tilt||0) * Math.PI / 180;
    const fh = item.flipH ? -1 : 1, fv = item.flipV ? -1 : 1;
    if(!rot && !tilt && fh === 1 && fv === 1){ item.view = null; item.thumb = null; item.base = null; return; }
    const [w,h] = dims(item.src);
    const W = rot % 2 ? h : w, H = rot % 2 ? w : h;
    const c = Math.abs(Math.cos(tilt)), sn = Math.abs(Math.sin(tilt));
    // whole photo rotated as-is: canvas = bounding box, corners stay transparent
    const cw = Math.max(1, Math.ceil(W*c + H*sn)), ch = Math.max(1, Math.ceil(W*sn + H*c));
    item.base = [W, H, (cw - W)/2, (ch - H)/2];
    const v = item.view instanceof HTMLCanvasElement && item.view.width === cw && item.view.height === ch ? item.view : document.createElement('canvas');
    v.width = cw; v.height = ch;
    const g = v.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,cw,ch);
    g.translate(cw/2, ch/2); g.scale(fh, fv); g.rotate(rot*Math.PI/2 + tilt);   // mirror as seen after turning
    g.drawImage(item.src, -w/2, -h/2);
    item.view = v;
    const t = document.createElement('canvas'), ts = 180 / Math.max(cw, ch);
    t.width = Math.round(cw*ts); t.height = Math.round(ch*ts);
    const tg = t.getContext('2d'); tg.fillStyle = padColor(); tg.fillRect(0,0,t.width,t.height);
    tg.drawImage(v, 0, 0, t.width, t.height);
    item.thumb = t.toDataURL('image/jpeg', .8);
  }
  // size of the photo after 90° turns but before tilt, plus its offset inside the view canvas
  function baseOf(item){ if(item.base) return item.base; const [w,h] = dims(item.src); return [w,h,0,0]; }
  function dims(src){ return src instanceof HTMLImageElement ? [src.naturalWidth, src.naturalHeight] : [src.width, src.height]; }

  const RATIOS = { 'sq': 1, '2:3': 2/3, '4:3': 3/4, '16:9': 9/16, 'life': 1783/2551, '2220': 2220/3000, 'a': 2480/3508 };   // pages stand upright (縦写真), so 4:3 / 16:9 are 3:4 / 9:16
  // 写真集で 2:3 のときは、1600×2400px から（デジタルの写真集として、大きな画面でもくっきり）
  const nativeH = c => booklet && c === '2:3' ? '2400' : NATIVE_H[c];
  const NATIVE_H = { '2:3': '1600', 'life': '2551', '2220': '3000', 'a': '3508', 'sq': '1600', '4:3': '1600', '16:9': '1600', 'none': '0' }; // finished height that goes with each ratio
  function cropOn(){ return $('crop').value !== 'none'; }
  function ratio(){ return RATIOS[$('crop').value] || 2/3; }
  // 表紙だけ形がちがう判型（写真集モードの表紙の見開きに使う）
  // Photoback LIFE：表紙 1825×2551px、各ページ 1783×2551px ／ Photoback GRAPH：表紙 2344×3000px、各ページ 2220×3000px
  const COVER_RATIOS = { 'life': 1825/2551, '2220': 2344/3000 };
  function pageRatio(p){ return (booklet && isCover(p) && COVER_RATIOS[$('crop').value]) || ratio(); }
  // the frame shape a photo has to fill: one page, or both pages (+ the centre line) for a one-photo spread
  function itemRatio(item){
    const i = slots.indexOf(item), pr = i >= 0 ? pageRatio(i >> 1) : ratio();
    if(i >= 0 && i % 2 === 0 && wide.has(i >> 1)) return 2 * pr * (1 + (shadowOn() ? +$('gap').value : 0) / 100);
    return pr;
  }
  function needsCrop(item){
    if(!item || !cropOn()) return false;
    const [w,h] = baseOf(item);
    return Math.abs(w/h - itemRatio(item)) > 0.0005;
  }
  function isAdjusted(item){ return needsCrop(item) || Math.abs((item.z||1) - 1) > 0.001 || (item.rot||0) % 4 !== 0 || Math.abs(item.tilt||0) > 0.001 || !!item.flipH || !!item.flipV; }
  // 枠の四隅がすべて写真の上にあるか（回転・傾き・反転も考える）。外れていれば余白が見えている
  function hasGap(item){
    if(!item) return false;
    const [fx, fy, fw, fh] = cropRect(item), e = 0.75;
    const corners = [[fx, fy], [fx + fw, fy], [fx, fy + fh], [fx + fw, fy + fh]];
    const [w, h] = dims(item.src);
    if(!item.view){ return corners.some(([x, y]) => x < -e || y < -e || x > w + e || y > h + e); }
    const vw = item.view.width, vh = item.view.height, cx = vw / 2, cy = vh / 2;
    const rot = ((item.rot||0) % 4 + 4) % 4, a = rot * Math.PI / 2 + (item.tilt||0) * Math.PI / 180;
    const sx = item.flipH ? -1 : 1, sy = item.flipV ? -1 : 1, co = Math.cos(-a), si = Math.sin(-a);
    return corners.some(([x, y]) => { const dx = (x - cx) * sx, dy = (y - cy) * sy; const qx = dx*co - dy*si, qy = dx*si + dy*co; return Math.abs(qx) > w/2 + e || Math.abs(qy) > h/2 + e; });
  }
  // 枠の外にはみ出して切れる写真の量（傾きの前の、写真そのものの範囲で見る）
  function cutOf(item){
    if(!item) return '';
    const [W, H, px, py] = baseOf(item), [fx, fy, fw, fh] = cropRect(item);
    const t = Math.max(0, fy - py), b = Math.max(0, py + H - fy - fh), l = Math.max(0, fx - px), r = Math.max(0, px + W - fx - fw);
    const v = (t + b) / H, h = (l + r) / W, th = 0.005;
    if(v > th && h > th) return '上下・左右が見切れています';
    if(v > th) return '上下が見切れています';
    if(h > th) return '左右が見切れています';
    return '';
  }
  function cropRect(item){
    const [w,h,px,py] = baseOf(item);
    const R = needsCrop(item) ? itemRatio(item) : w/h;
    let bw = w, bh = h;
    if(w/h > R) bw = h*R; else bh = w/R;
    const z = item.z || 1;
    const cw = bw/z, chh = bh/z;
    return [(w-cw)*item.ox + px, (h-chh)*item.oy + py, cw, chh];
  }
  // 画素不足: how much a photo gets blown up to reach the finished height (warn from 1.2×; 元の解像度 never warns)
  const LOW_K = 1.2;
  function lowK(i){
    const it = slots[i]; if(!it || sample) return 0;
    if(isLocked(i) || (i % 2 === 1 && wide.has(i >> 1))) return 0;
    const outH = params().outH; if(!outH) return 0;
    const r = cropRect(it), k = outH / (r[3] * pxK(it));
    return k >= LOW_K ? k : 0;
  }
  const pxK = it => it && it.pv ? it.pv.s : 1;   // 下見の画像のときは、本物の画素数に直す
  const lowText = (i, k) => `${Math.round(cropRect(slots[i])[3] * pxK(slots[i]))}px → ${params().outH}px（${k.toFixed(1)}倍に拡大）`;
  function lowOf(pairs){ const out = []; pairs.forEach(p => [p*2, p*2+1].forEach(i => { const k = lowK(i); if(k) out.push({ i, k }); })); return out; }
  // before saving: list the photos that will come out soft, and go on only after a YES
  function confirmLow(pairs, go, onNo){
    if(pvBlock(() => confirmLow(pairs, go, onNo), true)) return;   // 本物の写真が届くまでは書き出さない（届いたら、押してもらって続ける：保存先のフォルダを選ぶため）
    const L = lowOf(pairs);
    if(!L.length){ go(); return; }
    const rows = L.slice(0, 12).map(({ i, k }) => `<li>${slotLabel(i)}（${(slots[i].name || '').replace(/[<>&]/g, '')}）：${lowText(i, k)}</li>`).join('');
    askYesNo(`画素が足りない写真が${L.length}枚あります`,
      `<p>ページの解像度（${params().outH}px）に対して画素が足りないため、引き伸ばして保存します。ぼやけて見えることがあります。</p><ul style="margin:6px 0 0;padding-left:1.2em;font-size:13px">${rows}${L.length > 12 ? `<li>ほか${L.length - 12}枚</li>` : ''}</ul><p style="margin-top:8px">このまま保存しますか？（きれいに出したいときは、画像サイズが大きいものと差し替えてください）</p>`, go, undefined, undefined, onNo);
  }
  function padColor(){ return $('pad').value; }
  // draw the crop frame [x0,y0,cw,ch] of src into dest box; parts of the frame outside the photo get the margin colour
  function drawCropped(g, src, r, dx, dy, dw, dh){
    const [w,h] = dims(src), [x0,y0,cw,ch] = r;
    const k = dw / cw;
    const sx = Math.max(0, x0), sy = Math.max(0, y0);
    const ex = Math.min(w, x0 + cw), ey = Math.min(h, y0 + ch);
    g.fillStyle = padColor(); g.fillRect(dx, dy, dw, dh);
    if(ex > sx && ey > sy) g.drawImage(src, sx, sy, ex-sx, ey-sy, dx + (sx-x0)*k, dy + (sy-y0)*k, (ex-sx)*k, (ey-sy)*k);
  }
  // lines are drawn as filled bars snapped to whole pixels, so none of them fade out when the canvas is shown smaller
  // 構図ガイド：6×6 / 3分割 / 黄金比 / 対角線 / 斜め45°
  const gridType = () => $('gridType').value || 'g6';
  function drawGuide(g, x, y, w, h, color, lw, type){
    const t = type || gridType();
    if(t === 'g6' || t === 'g3') return drawGrid(g, x, y, w, h, t === 'g6' ? 6 : 3, color, lw);
    if(w <= 0 || h <= 0) return;
    lw = Math.max(1, Math.round(lw || 1));
    g.save(); g.fillStyle = color; g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'butt';
    const vl = f => g.fillRect(Math.round(x + w*f - lw/2), Math.round(y), lw, Math.round(h));
    const hl = f => g.fillRect(Math.round(x), Math.round(y + h*f - lw/2), Math.round(w), lw);
    if(t === 'phi'){ const p = 0.381966; [p, 1 - p].forEach(f => { vl(f); hl(f); }); }
    else if(t === 'center'){ vl(.5); hl(.5); }
    else {
      g.beginPath(); g.rect(x, y, w, h); g.clip(); g.beginPath();
      if(t === 'diag'){ g.moveTo(x, y); g.lineTo(x + w, y + h); g.moveTo(x + w, y); g.lineTo(x, y + h); }
      else if(t === 'd45'){ const d = Math.min(w, h); [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([sx, sy, dx, dy]) => { g.moveTo(sx, sy); g.lineTo(sx + dx*d, sy + dy*d); }); }
      else if(t === 'tri' || t === 'tri2'){
        // 対角線1本と、残りの2つの角からその対角線へ下ろした垂線
        const A = t === 'tri' ? [x, y + h] : [x, y], B = t === 'tri' ? [x + w, y] : [x + w, y + h];
        const others = t === 'tri' ? [[x, y], [x + w, y + h]] : [[x + w, y], [x, y + h]];
        const dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx*dx + dy*dy;
        g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]);
        others.forEach(([px, py]) => { const k = ((px - A[0])*dx + (py - A[1])*dy) / L2; g.moveTo(px, py); g.lineTo(A[0] + k*dx, A[1] + k*dy); });
      } else if(/^sp[1-4]$/.test(t)){
        // 黄金螺旋：黄金長方形を正方形で切っていき、各正方形に四分円（ページの形に合わせて伸ばす）
        const PHI = (1 + Math.sqrt(5)) / 2, port = h > w, fu = t === 'sp2' || t === 'sp4', fv = t === 'sp3' || t === 'sp4';
        const map = (X, Y) => { let u = X / PHI, v = Y; if(port){ const q = u; u = v; v = q; } if(fu) u = 1 - u; if(fv) v = 1 - v; return [x + u*w, y + v*h]; };
        let rx = 0, ry = 0, rw = PHI, rh = 1; const pts = [], segs = [];
        for(let i = 0; i < 12; i++){
          const d = i % 4; let sx, sy, sz, cx, cy, a0;
          if(d === 0){ sz = rh; sx = rx; sy = ry; cx = sx + sz; cy = sy + sz; a0 = Math.PI; rx += sz; rw -= sz; segs.push([[sx + sz, sy], [sx + sz, sy + sz]]); }
          else if(d === 1){ sz = rw; sx = rx; sy = ry; cx = sx; cy = sy + sz; a0 = Math.PI*1.5; ry += sz; rh -= sz; segs.push([[sx, sy + sz], [sx + sz, sy + sz]]); }
          else if(d === 2){ sz = rh; sx = rx + rw - sz; sy = ry; cx = sx; cy = sy; a0 = 0; rw -= sz; segs.push([[sx, sy], [sx, sy + sz]]); }
          else { sz = rw; sx = rx; sy = ry + rh - sz; cx = sx + sz; cy = sy; a0 = Math.PI*.5; rh -= sz; segs.push([[sx, sy], [sx + sz, sy]]); }
          for(let k = 0; k <= 16; k++){ const a = a0 + Math.PI/2*k/16; pts.push(map(cx + sz*Math.cos(a), cy + sz*Math.sin(a))); }
        }
        pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py));
        segs.slice(0, 8).forEach(([p0, p1]) => { const a = map(...p0), b = map(...p1); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); });
      }
      g.stroke();
    }
    g.restore();
  }
  function drawGrid(g, x, y, w, h, count, color, lw){
    if(count < 2 || w <= 0 || h <= 0) return;
    lw = Math.max(1, Math.round(lw || 1));
    g.save();
    g.fillStyle = color;
    for(let i=1;i<count;i++){
      const gx = Math.round(x + w*i/count - lw/2);
      const gy = Math.round(y + h*i/count - lw/2);
      g.fillRect(gx, Math.round(y), lw, Math.round(h));
      g.fillRect(Math.round(x), gy, Math.round(w), lw);
    }
    g.restore();
  }
  // at least 1 screen pixel on a shown canvas; about 1/800 of the height in saved files
  // on screen the canvas is shown pixel-for-pixel (see fitCompose), so 1 device pixel is enough; saved files use about 1/2400 of the height
  function gridWidth(target){
    if(target.isConnected || target._display) return 1;
    return Math.max(1, Math.round(target.height / 2400));
  }
  function contentBox(el){
    const cs = getComputedStyle(el);
    return [el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
            el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)];
  }
  // draw at exactly the size it is shown (device pixels), so the browser never rescales it and thin lines stay crisp
  function fitCompose(p, cv, box){
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [bw, bh0] = contentBox(box);
    // 一覧：カードの高さは見開きの形で決まるので、横幅いっぱいに合わせる（高さで縛らない）
    const bh = box.closest && box.closest('.spreads:not(.pagemode)') ? 0 : bh0;
    let m = Math.max(100, Math.round(bw * dpr));
    let r = compose(p, cv, m);
    // fit both ways from the spread's real size (W×H); the old height-only retry failed when the box was wider than the spread
    const s = Math.min(1, bw * dpr / r.W, bh > 0 ? bh * dpr / r.H : Infinity);
    const m2 = Math.max(100, Math.floor(s * Math.max(r.W, r.H)));
    if(m2 !== m && (cv.width > bw * dpr + 0.5 || (bh > 0 && cv.height > bh * dpr + 0.5) || m2 < m)) r = compose(p, cv, m2);
    cv.style.width = (cv.width / dpr) + 'px'; cv.style.height = (cv.height / dpr) + 'px';
    // shown 1:1, so nearest-pixel display keeps 1px lines from blurring away at half-pixel positions
    cv.style.imageRendering = (window.devicePixelRatio || 1) <= 2 ? 'pixelated' : 'auto';
    return r;
  }
  function gridOn(){ return $('grid').checked; }
  // 写真集モード: files are print masters, so the gutter shadow and the grid are left out of every saved file (the screen still shows them)
  let exporting = false;
  let noGrid = false;   // 装飾の画面の下絵：一覧のグリッドは描かない（装飾の画面のグリッドだけを重ねる）
  const gridOut = () => gridOn() && !noGrid && !(booklet && exporting);
  // ノドの影：写真集の1ページずつのデータ（写真集のPDF・Photoback入稿・1枚ずつ）には入れない。見開きのJPGは画面のスイッチどおり
  let pageExport = false;
  const shadowOut = () => shadowOn() && !(booklet && exporting && pageExport);
  function compose(p, target, maxPreview){
    if(wide.has(p) && !(isCover(p) && backOff())) return composeWide(p, target, maxPreview);
    const P = params();
    const iA = isLocked(p*2) ? null : slots[p*2], iB = isLocked(p*2+1) ? null : slots[p*2+1];
    const A = iA && srcOf(iA), B = iB && srcOf(iB);
    const rA0 = A ? cropRect(iA) : null, rB0 = B ? cropRect(iB) : null;
    const rA = rA0 || rB0 || [0,0,800,1200], rB = rB0 || rA0 || [0,0,800,1200];
    const [aw,ah] = [rA[2], rA[3]];
    const [bw,bh] = [rB[2], rB[3]];
    let H = Math.min(A?ah:Infinity, B?bh:Infinity); if(!isFinite(H)) H = 1200;
    if(P.outH) H = P.outH;
    const pr = pageRatio(p);
    const wa = cropOn() ? Math.round(H*pr) : Math.round(aw*H/ah);
    const wb = cropOn() ? Math.round(H*pr) : Math.round(bw*H/bh);
    const gapPx = Math.round((wa+wb)*P.gap/100);
    const W = wa + gapPx + wb;
    const scale = maxPreview ? Math.min(1, maxPreview/Math.max(W,H)) : 1;
    const cw = Math.round(W*scale), ch = Math.round(H*scale);
    target.width = cw; target.height = ch;
    const g = target.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#000'; g.fillRect(0,0,cw,ch);
    const sa = wa*scale, sg = gapPx*scale, sb = wb*scale;
    if(A){
      drawCropped(g,A,rA,0,0,sa,ch);
      if(gridOut()) drawGuide(g,0,0,sa,ch,'#ff0000',gridWidth(target));
    } else placeholder(g,0,sa,ch,isCover(p) && backOff() ? '裏表紙（印刷なし）' : blankSet.has(p*2) && !sample ? '' : slotHint(p*2),!!B || blankSet.has(p*2) || blankSet.has(p*2+1) || isLocked(p*2) || (exporting && hasDeco(p)),pairUI[p] && target === pairUI[p].cv);
    if(B){
      drawCropped(g,B,rB,sa+sg,0,sb,ch);
      if(gridOut()) drawGuide(g,sa+sg,0,sb,ch,'#ff0000',gridWidth(target));
    } else placeholder(g,sa+sg,sb,ch,blankSet.has(p*2+1) && !sample ? '' : slotHint(p*2+1),!!A || blankSet.has(p*2+1) || blankSet.has(p*2) || isLocked(p*2+1) || (exporting && hasDeco(p)),pairUI[p] && target === pairUI[p].cv);
    const cx = sa + sg/2, half = (cw*P.shW/100)/2;
    if(pairUI[p] && target === pairUI[p].cv) pairUI[p].seam = cx / cw;
    // on the list card the insides of the cover are left out (nothing ever goes there): only the other page shows
    const onCard = pairUI[p] && target === pairUI[p].cv, hideL = onCard && isInside(p*2), hideR = onCard && isInside(p*2+1);
    if(onCard) target.classList.toggle('halfpage', hideL || hideR);
    if(shadowOut() && half > 0 && P.shA > 0 && !isCover(p) && !hideL && !hideR){
      const gr = g.createLinearGradient(cx-half,0,cx+half,0);
      const N = 24;
      for(let i=0;i<=N;i++){
        const t = i/N*2-1;
        gr.addColorStop(i/N, `rgba(0,0,0,${(P.shA*Math.pow(1-Math.abs(t),P.shC)).toFixed(4)})`);
      }
      g.fillStyle = gr; g.fillRect(cx-half,0,half*2,ch);
    }
    drawCoverTexts(g, cw, ch, p, (sa + sg/2) / cw);
    if(hideL) g.clearRect(0, 0, Math.ceil(sa + sg), ch);
    if(hideR) g.clearRect(Math.floor(sa), 0, cw, ch);
    return {W,H,wa,gapPx,wb};
  }
  // one photo across the whole spread; the gutter shadow and per-page grid stay as in a normal spread
  function composeWide(p, target, maxPreview){
    const P = params();
    const iA = slots[p*2], A = iA && srcOf(iA);
    const rA = A ? cropRect(iA) : null;
    let H = A ? rA[3] : 1200; if(P.outH) H = P.outH;
    let wa, wb, gapPx;
    if(cropOn() || !A){
      wa = wb = Math.round(H * pageRatio(p));
      gapPx = Math.round((wa+wb)*P.gap/100);
    } else {
      const total = Math.round(rA[2] * H / rA[3]);
      gapPx = Math.round(total * P.gap / (100 + P.gap));
      wa = Math.floor((total - gapPx) / 2); wb = total - gapPx - wa;
    }
    const W = wa + gapPx + wb;
    const scale = maxPreview ? Math.min(1, maxPreview/Math.max(W,H)) : 1;
    const cw = Math.round(W*scale), ch = Math.round(H*scale);
    target.width = cw; target.height = ch;
    const g = target.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const sa = wa*scale, sg = gapPx*scale, sb = wb*scale;
    const onCard = pairUI[p] && target === pairUI[p].cv;
    if(A){
      drawCropped(g,A,rA,0,0,cw,ch);
      if(gridOut()){ drawGuide(g,0,0,sa,ch,'#ff0000',gridWidth(target)); drawGuide(g,sa+sg,0,sb,ch,'#ff0000',gridWidth(target)); }
    } else placeholder(g,0,cw,ch,isCover(p) ? '裏表紙・表紙（見開き）' : `${p*2+1}-${p*2+2}枚目`,exporting && hasDeco(p),onCard);
    if(sg > 0){ g.fillStyle = '#000'; g.fillRect(sa,0,sg,ch); }
    const cx = sa + sg/2, half = (cw*P.shW/100)/2;
    if(onCard) pairUI[p].seam = cx / cw;
    if(shadowOut() && half > 0 && P.shA > 0 && !isCover(p)){
      const gr = g.createLinearGradient(cx-half,0,cx+half,0);
      const N = 24;
      for(let i=0;i<=N;i++){
        const t = i/N*2-1;
        gr.addColorStop(i/N, `rgba(0,0,0,${(P.shA*Math.pow(1-Math.abs(t),P.shC)).toFixed(4)})`);
      }
      g.fillStyle = gr; g.fillRect(cx-half,0,half*2,ch);
    }
    drawCoverTexts(g, cw, ch, p, (sa + sg/2) / cw);
    return {W,H,wa,gapPx,wb};
  }
  function toggleWide(p){
    const ui = pairUI[p];
    if(wide.has(p)){ wide.delete(p); status(`${pairLabel(p)} を2枚の見開きに戻しました。`); }
    else {
      if(!sample && !slots[p*2] && slots[p*2+1]){ slots[p*2] = slots[p*2+1]; slots[p*2+1] = null; renderSlot(p*2); renderSlot(p*2+1); }
      wide.add(p);
      status(!sample && slots[p*2+1]
        ? `${pairLabel(p)} を1枚の見開きにしました（${slotLabel(p*2+1)}の写真は残しています。2枚に戻すと表示されます）。`
        : `${pairLabel(p)} を1枚の見開きにしました。`);
    }
    if(typeof flipCache !== 'undefined') flipCache.clear();
    renderPair(p); updateGlobal();
  }
  function placeholder(g,x,w,h,n,blank,onCard){
    // a half-filled spread: the empty page is plain white/black in every output; only the card preview shows a faint hint
    const bc = blank ? $('blank').value : '#2a2b2e';
    g.fillStyle = bc; g.fillRect(x,0,w,h);
    if(blank && !onCard) return;
    g.fillStyle = bc === '#FFFFFF' ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.45)'; g.textAlign = 'center';
    g.font = `${Math.max(12,Math.round(w/10))}px "Zen Kaku Gothic New", sans-serif`;
    const ln = String(n).split('\n'), fs = Math.max(12,Math.round(w/10)) * (ln.length > 1 ? .55 : 1);
    if(ln.length > 1){ g.font = `${Math.round(fs)}px "Zen Kaku Gothic New", sans-serif`; while(fs > 9 && g.measureText(ln[1]).width > w * .9 && ln[1].length > 4) ln[1] = ln[1].slice(0, -2) + '…'; }
    ln.forEach((t, k) => g.fillText(t, x+w/2, h/2 + (k - (ln.length - 1) / 2) * fs * 1.5));
  }

  // a spread that actually shows a photo (a one-photo spread shows only its left slot)
  function hasPhoto(p){ return !!(wide.has(p) ? slots[p*2] : (slots[p*2] || slots[p*2+1])); }
  function pairReady(p){ return !sample && (hasPhoto(p) || hasDeco(p) || hasBlank(p)); }
  // keep a one-photo spread showing a photo: if its left slot empties while the right one still holds a photo, use that
  function normalizeWide(p){
    if(wide.has(p) && !slots[p*2] && slots[p*2+1]){ slots[p*2] = slots[p*2+1]; slots[p*2+1] = null; renderSlot(p*2); renderSlot(p*2+1); }
  }
  // draw previews at the size they are shown, so thin lines are not lost when the browser shrinks the canvas
  function previewSize(ui){
    const w = ui.card.querySelector('.stage').clientWidth || 450;
    return Math.max(300, Math.min(1400, Math.round(w * Math.min(2, window.devicePixelRatio || 1))));
  }
  let resizeT = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { pairUI.forEach(u => { u.pgCut = 0; }); renderAll(); if(typeof cropIdx !== 'undefined' && cropIdx >= 0) drawCrop(); }, 150); });
  function renderPair(p){
    markDirty();
    const ui = pairUI[p];
    const stg = ui.card.querySelector('.stage'), pgFit = COARSE && viewMode === 'page' && allPairs()[pagePos] === p;
    if(stg.style.height) stg.style.height = '';   // いったん画面いっぱいの高さで描いてから
    // スマホ・タブレットの横向きの見開き表示：見開きの上から画面の下まで（下のボタンの分を除いて）をすべて使い、写真をできるだけ大きく
    if(pgFit && matchMedia('(orientation:landscape)').matches){
      ui.card.style.marginTop = '';
      const bar = ui.card.querySelector('.bar'), top = stg.getBoundingClientRect().top + window.scrollY;
      stg.style.height = Math.max(240, Math.floor(window.innerHeight - top - (bar ? bar.offsetHeight : 48) - 4 - (ui.pgCut || 0))) + 'px';
    }
    const {W,H} = fitCompose(p, ui.cv, stg);
    // スマホ・タブレットの見開き表示：縦向きで写真の上下に余った空きは詰める（横向きは高さいっぱいを使う）
    if(pgFit){ const cs = getComputedStyle(stg), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), want = ui.cv.offsetHeight + pad; if(want < stg.clientHeight - 6) stg.style.height = Math.ceil(want) + 'px'; }
    // 見開き表示では、見開き（とページ番号）を画面の残りの高さの真ん中に置く（プレビューと同じように）
    ui.card.style.marginTop = '';
    if(pgFit){ const nav = $('pageNav'), navH = nav && !nav.hidden && nav.offsetParent ? nav.offsetHeight + 8 : 0;
      const top = spreadsEl.getBoundingClientRect().top + window.scrollY, avail = window.innerHeight - top - 8;
      const free = avail - ui.card.offsetHeight - navH; if(free > 8) ui.card.style.marginTop = Math.floor(free / 2) + 'px'; }
    ui.meta.textContent = `${W}×${H}`;
    ui.save.disabled = !pairReady(p);
    const cov = isCover(p); ui.card.classList.toggle('cover', cov); ui.txt.classList.toggle('on', hasDeco(p)); { const [l, r] = sideLabels(p); ui.sn.textContent = cov ? '表紙' : [l, r].filter(Boolean).join(' - '); ui.sn.dataset.side = cov || (l && r) ? '' : l ? 'l' : 'r'; /* 1ページだけのときは、そのページの下に */ delete ui.pns[0].dataset.full; delete ui.pns[1].dataset.full; ui.pns[0].textContent = l; ui.pns[1].textContent = r; ui.pns[0].hidden = !l; ui.pns[1].hidden = !r; ui.pns[0].dataset.s = l === '裏表紙' ? '裏' : ''; ui.pns[1].dataset.s = r === '表紙' ? '表' : ''; if(!ui.pns[0].dataset.s) delete ui.pns[0].dataset.s; if(!ui.pns[1].dataset.s) delete ui.pns[1].dataset.s; ui.pns.forEach(b => b.setAttribute('aria-label', pairLabel(p) + 'をプレビュー')); } requestAnimationFrame(() => fitVals(p));
    ui.lay.hidden = isEnd(p) || !!noPrintSide(p); ui.card.querySelector('.spine').hidden = isEnd(p);
    if(ui.lay){ const on = wide.has(p); ui.lay.setAttribute('aria-pressed', on ? 'true' : 'false'); ui.lay.title = on ? '見開きレイアウト' : '単一ページレイアウト'; }
    renderVals(p);
    if(viewMode === 'page' && allPairs()[pagePos] === p) placePageArrows();
    // 横向き：ページ番号が別の行に回ってボタンの行が高くなり、画面の下からはみ出したら、その分だけ詰めて描き直す（1回だけ）
    if(pgFit && matchMedia('(orientation:landscape)').matches){
      const over = Math.ceil(ui.card.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 2);
      if(over > 0 && !ui.pgCutting){ ui.pgCut = (ui.pgCut || 0) + over; ui.pgCutting = true; try{ renderPair(p); } finally { ui.pgCutting = false; } return; }
    }
    // 画素不足: a badge on the page that is short (bottom-left corner of that page on the card)
    { const bs = ui.card.querySelectorAll('.lowres'), cv = ui.cv;
      [p*2, p*2+1].forEach((i, n) => {
        const b = bs[n], k = lowK(i);
        b.hidden = !k; if(!k) return;
        b.textContent = '低解像度';
        b.title = `${slotLabel(i)}：${lowText(i, k)}\nページの解像度に対して画素が足りないため、引き伸ばして保存します。`;
        const half = wide.has(p) ? cv.offsetWidth : cv.offsetWidth / 2, m = colsNow() >= 4 ? 5 : 8;
        b.style.left = (cv.offsetLeft + (n && !wide.has(p) ? half : 0) + m) + 'px';
        b.style.top = (cv.offsetTop + cv.offsetHeight - m) + 'px';
        b.style.transform = 'translateY(-100%)';
        b.style.maxWidth = Math.max(40, half - 2 * m) + 'px';
      }); }
    // プレビュー画像のまま表示している写真：ページの中央下に「プレビュー」
    { const bs = ui.card.querySelectorAll('.pvbadge'), cv = ui.cv;
      [p*2, p*2+1].forEach((i, n) => {
        const b = bs[n], it = slots[i], on = !sample && !!(it && it.pv) && !(n && wide.has(p));
        b.hidden = !on; if(!on) return;
        b.textContent = 'プレビュー'; b.title = '本物の写真を読み込んでいます';
        const seam = wide.has(p) ? 1 : (ui.seam || .5), half = cv.offsetWidth * (n ? 1 - seam : seam);
        b.style.left = (cv.offsetLeft + (n ? cv.offsetWidth * seam : 0) + half / 2) + 'px';
        b.style.top = (cv.offsetTop + cv.offsetHeight - (colsNow() >= 4 ? 8 : 12)) + 'px';
      }); }
    // 写真のないページ：［空白にする］（わざと空白のページとして、書き出しに必ず含める）
    { const bb = ui.card.querySelectorAll('.blkbtn'), cv = ui.cv;
      [p*2, p*2+1].forEach((i, n) => {
        const b = bb[n], can = blankable(i), on = can && blankSet.has(i);
        if(!can && blankSet.has(i) && !sample && slots[i]) blankSet.delete(i);
        b.hidden = !can; if(!can) return;
        b.classList.toggle('on', on); b.textContent = on ? '空白ページ ✓' : '空白にする';
        b.title = on ? '空白の指定をやめる' : '空白のまま書き出します';
        const seam = (ui.seam || .5), half = cv.offsetWidth * (n ? 1 - seam : seam);
        b.style.left = (cv.offsetLeft + (n ? cv.offsetWidth * seam : 0) + half / 2) + 'px';
        b.style.top = (cv.offsetTop + cv.offsetHeight - (colsNow() >= 4 ? 8 : 12)) + 'px';
      }); }
    ui.cv.classList.toggle('filled', !sample && hasPhoto(p));
    ui.fb.hidden = true;
    updateGlobal();
  }
  let raf = 0;
  // the selects in the top bar have ONE fixed width each: wide enough for the longest text they can ever show
  // (page / resolution texts change with the mode, so the widest of every variant is measured, once)
  const fitCtx = document.createElement('canvas').getContext('2d');
  const SEL_LONGEST = {
    crop: () => [...$('crop').options].map(o => o.textContent),
    pages: () => ['120P　118枚（116+表裏2）', '120P　117枚（116+表紙1）', '120P（60見開き）'],
    outH: () => ['元の解像度（低い方に合わせる）', '2220×3000px（Photoback GRAPH）', '1888×2551px（Photoback LIFE）', '2596×3508px（A3 小冊子用）', '縦 3000px（Photoback GRAPH）'],
    fmt: () => [...$('fmt').options].map(o => o.textContent)
  };
  function fitSelects(){
    Object.keys(SEL_LONGEST).forEach(id => {
      const el = $(id), cs = getComputedStyle(el); fitCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const w = Math.max(...SEL_LONGEST[id]().map(t => fitCtx.measureText(t).width));
      el.style.width = Math.ceil(w + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 28) + 'px';
    });
  }
  fitSelects(); if(document.fonts && document.fonts.ready) document.fonts.ready.then(fitSelects);
  function renderAll(){ markDirty(); syncPageMode(); if(typeof flipCache !== 'undefined') flipCache.clear(); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { allPairs().forEach(renderPair); }); }
  // メニューのボタン：左にアイコン、文字は左右の余白をそろえて均等に割り付ける
  const MICON = {
    book: '<path d="M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6v13"/><path d="M12 6v13"/><path d="M21 6v13"/>',
    grid: '<path d="M4 4h6v6h-6z"/><path d="M14 4h6v6h-6z"/><path d="M4 14h6v6h-6z"/><path d="M14 14h6v6h-6z"/>',
    photo: '<path d="M15 8h.01"/><path d="M3 6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-12a3 3 0 0 1-3-3z"/><path d="M3 16l5-5c.928-.893 2.072-.893 3 0l5 5"/><path d="M14 14l1-1c.928-.893 2.072-.893 3 0l3 3"/>',
    link: '<path d="M9 15l6-6"/><path d="M11 6l.463-.536a5 5 0 0 1 7.071 7.072l-.534.464"/><path d="M13 18l-.397.534a5.068 5.068 0 0 1-7.127 0a4.972 4.972 0 0 1 0-7.071l.524-.463"/>'
  };
  const mbtn = (icon, title, sub) => `<i class="mi" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${MICON[icon]}</svg></i><span class="mt">${title}</span><span class="bd">${sub}</span>`;
  function updateGlobal(){
    const n = allPairs().filter(pairReady).length;
    $('saveAll').disabled = n === 0;
    if(WEB){ $('shareBook').hidden = $('hdShare').hidden = false; $('shareBook').disabled = n === 0; try{ shareSub(); }catch(e){} }
    { const nm = booklet ? '写真集' : '見開き一括';
      $('saveAll').innerHTML = mbtn('book', nm, n ? (isPdf() ? (booklet ? `PDF・${bookTotal()}P` : `PDF・${n}P`) : `JPG・${n}枚`) : (isPdf() ? 'PDF' : 'JPG')); }
    $('saveSheet').disabled = sample || !slots.some(Boolean);   // the overview needs at least one real photo
    $('saveAll').title = isPdf() ? (booklet && bookTotal() ? 'ページ順に1つのPDFに' : '見開き順に1つのPDFに') : '見開きを1枚ずつ';
    $('saveSheet').innerHTML = mbtn('grid', '一覧', slots.some(Boolean) && !sample ? 'JPG・1枚' : 'JPG');
    $('saveSheet').title = 'すべての見開きを1枚に並べた一覧';
    { const ns = singleList().length, pb = booklet && backOff(), nm = pb ? '入稿用' : '1枚ずつ';
      $('saveSingles').disabled = !ns; $('saveSingles').innerHTML = mbtn('photo', nm, ns ? `JPG・${ns}枚` : 'JPG');
      $('saveSingles').title = pb ? 'Photoback のページ番号つき' : '調整した写真を1枚ずつ';
      // Photoback: the files that go into Photoback come first
      const host = $('saveAll').parentNode;
      if(pb && $('saveSingles').nextElementSibling !== $('saveAll')) host.insertBefore($('saveSingles'), $('saveAll'));
      if(!pb && $('saveSheet').nextElementSibling !== $('saveSingles')) $('saveSheet').after($('saveSingles')); }
    const filled = sample ? 0 : slots.filter(Boolean).length;
    $('countNote').textContent = sample ? '' : `${filled} / ${booklet ? photoPages(pagesValue()) + (backOff() ? 1 : 2) : slots.length}枚${booklet ? '（表紙含む）' : ''}`;
    $('clearAll').hidden = filled === 0;
  }
  // the colour theme follows what is being made (same four colours as the 「何を作りますか？」 cards)
  function syncTheme(){
    const c = $('crop').value, t = !booklet ? 1 : c === 'life' ? 3 : c === '2220' ? 4 : 2;
    document.body.classList.remove('th1', 'th2', 'th3', 'th4'); document.body.classList.add('th' + t);
  }
  function syncSummary(){
    syncTheme();
    const CROP_SHORT = { '2:3':'2:3', 'life':'LIFE', '2220':'GRAPH', 'a':'A・B判', 'sq':'1:1', '4:3':'4:3', '16:9':'16:9', 'none':'トリミングなし' };
    $('setSummary').textContent = `${booklet ? '写真集・' : ''}${$('pages').value}P・${$('fmt').value === 'pdf' ? 'PDF' : 'JPG'}・${CROP_SHORT[$('crop').value] || $('crop').value}`;
  }
  // ページの解像度: the choices show one page as width × height for the chosen 仕上がりサイズ
  const OUT_NOTE = { '3508': ['a', 'A3 小冊子用'], '3000': ['2220', 'Photoback GRAPH'], '2551': ['life', 'Photoback LIFE'], '1080': ['', 'SNS向け'] };
  function syncOutHLabels(){
    [...$('outH').options].forEach(o => {
      const H = +o.value; if(!H) return;
      const nt = OUT_NOTE[o.value], note = nt ? `（${nt[1]}）` : '';   // the notes always stay as they are
      o.textContent = (cropOn() ? `${Math.round(H * ratio())}×${H}px` : `縦 ${H}px`) + note;
    });
  }
  function syncOutputs(){
    syncSummary(); syncOutHLabels();
    $('shWo').textContent = $('shW').value + ' %';
    $('shAo').textContent = $('shA').value + ' %';
    $('shCo').textContent = (+$('shC').value).toFixed(1);
    $('gapo').textContent = (+$('gap').value).toFixed(2) + ' %';
    $('qo').textContent = $('q').value;
  }
  // お知らせ：サイドバーの欄は使わない。失敗・写真の欠け・自動保存の停止・勝手に変わったこと・押しても何も起きない理由だけ、
  //          画面の下に重ねて浮かせ、数秒で自然に消す（押せばすぐ消える）。完了の報告や進み具合は出さない
  const NOTE_ERR = /できませんでした|つながりませんでした|開けませんでした|失敗|書き込めませんでした|大きすぎ|中身が空|保存できません|切り替えられませんでした|戻せませんでした/;
  const NOTE_WARN = /読み込めな|見つから|足りない|止まりました|接続が切れた|ページ数を.*ページにし|見開きは解除|空白にして編集できない|選ぶと戻ります|保存し直しました|数分かかる|閉じてから押して|写真を入れると|選んでください/;
  let noteT = 0;
  // 書き出しの進み具合の窓（ドライブ保存と同じ窓）。［中止］で止められる。終わったら「書き出しました」の小さな表示
  let exStop = false, exOn = false;
  const exPaint = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));   // 窓を先に描いてから重い処理へ
  function exStart(text, frac){
    exStop = false; exOn = true; gBusy('書き出しています', text, frac == null ? 0 : frac);
    const cb = $('gBusyCancel'); cb.hidden = false; cb.disabled = false; cb.onclick = () => { exStop = true; exOn = false; gBusyOff(); };
  }
  // 書き出しの関数を包む：終わったら「書き出し中」の印を必ず外す（あとで別の「保存しました」を書き出しと取り違えないように）
  const exRun = (fn, kind) => async (...a) => {
    const fm = (exOv ? exOv.fmt : $('fmt').value) || '', pb = photoBucket();
    try{ const r = await fn(...a); if(kind && !exStop) track('export_run', { export_kind: kind, export_fmt: String(fm).toUpperCase(), photo_bucket: pb }); return r; }
    finally { exOn = false; exOv = null; }
  };
  // 書き出しの窓で選んだ保存形式・解像度：その書き出しのあいだだけ使う（「作るものの設定」は変えない）
  var exOv = null;
  function status(t){
    const v = String(t == null ? '' : t).trim(); if(!v) return;
    if(exOn && /保存しました|書き出しました/.test(v)){ exOn = false; toast('書き出しました'); return; }
    if(exOn && NOTE_ERR.test(v)) exOn = false;
    const err = NOTE_ERR.test(v); if(!err && !NOTE_WARN.test(v)) return;
    const el = $('nToast');
    gpTxt(el, v); el.classList.toggle('err', err); el.hidden = false; notePlace(el);
    requestAnimationFrame(() => el.classList.add('on'));
    clearTimeout(noteT); noteT = setTimeout(noteOff, err ? 6000 : 4500);
  }
  // 置き場所：編集画面では、表示の切り替え（一覧・見開き・プレビュー）とメニューのあいだ。
  //  そこが狭いとき（スマホなど）は、その段のすぐ下の中央。編集画面でないときは、画面の下の中央
  function notePlace(el){
    if(document.body.classList.contains('hdrnav')){   // パソコン：上の色のバーのすぐ下の中央
      const S = el.style; S.left = S.top = S.bottom = S.width = S.maxWidth = ''; el.classList.remove('row'); el.classList.add('below');
      S.top = (document.querySelector('header').getBoundingClientRect().bottom + 8) + 'px'; return;
    }
    const db = $('dropbar'), vs = db && db.querySelector('.vseg'), mn = db && db.querySelector('.viewrow .sidetab');
    const S = el.style; S.left = S.top = S.bottom = S.width = S.maxWidth = ''; el.classList.remove('row', 'below');
    const R = vs && vs.getBoundingClientRect();
    if(!R || !R.width || db.offsetParent === null) return;
    const left = R.right + 14, right = (mn && mn.offsetParent !== null ? mn.getBoundingClientRect().left : db.getBoundingClientRect().right) - 14;
    if(right - left >= 220){ el.classList.add('row'); S.left = left + 'px'; S.maxWidth = (right - left) + 'px'; S.top = (R.top + R.height / 2) + 'px'; }
    else { el.classList.add('below'); S.top = (db.getBoundingClientRect().bottom + 8) + 'px'; }
  }
  function noteOff(){ const el = $('nToast'); clearTimeout(noteT); el.classList.remove('on'); setTimeout(() => { if(!el.classList.contains('on')) el.hidden = true; }, 400); }

