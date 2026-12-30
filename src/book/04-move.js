  // ---------- move between slots (pointer drag) ----------
  function swapSlots(i, j){
    if(i === j) return;
    [slots[i], slots[j]] = [slots[j], slots[i]];
    [lost[i], lost[j]] = [lost[j], lost[i]]; swapBlank(i, j);
    normalizeWide(i>>1); normalizeWide(j>>1);
    renderSlot(i); renderSlot(j);
    renderPair(i>>1); if((j>>1) !== (i>>1)) renderPair(j>>1);
  }
  function targetAt(x, y){
    const el = document.elementFromPoint(x, y);
    if(!el) return null;
    const slot = el.closest('.slot');
    if(slot && slot.dataset.idx != null) return {idx:+slot.dataset.idx, el:slot};
    const card = el.closest('.spread');
    if(card){
      const p = pairUI.findIndex(u => u.card === card);
      const r = pairUI[p].cv.getBoundingClientRect();
      const side = wide.has(p) || (x - r.left) / r.width < pairUI[p].seam ? 0 : 1;
      if(isLocked(p*2+side)) return null;
      return {idx:p*2+side, el:pairUI[p].slots[side], card};
    }
    return null;
  }
  // ドラッグ中、画面の上下の端に近づくと自動でスクロール（端に近いほど速く。止めていても続く）
  //  上の端は、上に貼りついているバー（表示の切り替えの段）の下。スクロールしたら、指・カーソルの下の行き先も選び直す
  function edgeScroll(onTick){
    let x = 0, y = 0, raf = 0, live = true;
    const topEdge = () => { const db = $('dropbar'), hd = document.querySelector('header'); return db && db.offsetParent !== null ? Math.max(0, db.getBoundingClientRect().bottom) : hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0; };
    const step = () => {
      raf = 0; if(!live) return;
      const zone = Math.min(90, innerHeight * .12), t = topEdge(), b = innerHeight;
      let f = 0;
      if(y < t + zone) f = -Math.min(1.4, (t + zone - y) / zone);
      else if(y > b - zone) f = Math.min(1.4, (y - (b - zone)) / zone);
      if(!f) return;
      const v = Math.sign(f) * Math.round(3 + 25 * f * f), y0 = scrollY;
      window.scrollBy(0, v);
      if(scrollY !== y0) onTick(x, y);
      raf = requestAnimationFrame(step);
    };
    return {
      at(nx, ny){ x = nx; y = ny; if(!raf && live) raf = requestAnimationFrame(step); },
      stop(){ live = false; cancelAnimationFrame(raf); raf = 0; }
    };
  }
  function startDrag(e, from, srcEl){
    if(sample || !slots[from]) return;
    const x0 = e.clientX, y0 = e.clientY;
    let ghost = null, cur = null;
    const clearTarget = () => { if(cur){ cur.el.classList.remove('target'); cur.card && cur.card.classList.remove('target'); } };
    const aim = (x, y) => {
      const t = targetAt(x, y);
      if(!t || !cur || t.idx !== cur.idx || t.card !== cur.card){
        clearTarget(); cur = t;
        if(cur){ cur.el.classList.add('target'); cur.card && cur.card.classList.add('target'); }
      }
    };
    const es = edgeScroll(aim);
    const move = ev => {
      if(!ghost){
        if(Math.hypot(ev.clientX-x0, ev.clientY-y0) < 6) return;
        ghost = document.createElement('img');
        ghost.className = 'ghost'; ghost.src = slots[from].thumb || slots[from].baseThumb || slots[from].url; ghost.alt = '';
        document.body.appendChild(ghost);
        document.body.classList.add('moving');
        pairUI[from>>1].slots[from&1].classList.add('dragging-src');
      }
      ev.preventDefault();
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
      aim(ev.clientX, ev.clientY); es.at(ev.clientX, ev.clientY);
    };
    const end = ev => {
      es.stop();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if(!ghost) return;
      ghost.remove(); document.body.classList.remove('moving');
      pairUI[from>>1].slots[from&1].classList.remove('dragging-src');
      clearTarget();
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 0);
      if(ev.type === 'pointerup' && cur) swapSlots(from, cur.idx);
    };
    window.addEventListener('pointermove', move, {passive:false});
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  // ダブルタップ（指）：ダブルクリックと同じことをする
  function onDoubleTap(el, fn){
    let t0 = 0, x0 = 0, y0 = 0;
    el.addEventListener('touchend', e => {
      if(e.changedTouches.length !== 1 || e.touches.length) { t0 = 0; return; }
      const t = e.changedTouches[0], now = Date.now();
      if(now - t0 < 320 && Math.hypot(t.clientX - x0, t.clientY - y0) < 30){ t0 = 0; e.preventDefault(); fn(e); return; }
      t0 = now; x0 = t.clientX; y0 = t.clientY;
    }, { passive: false });
  }
  // 指での並べ替え：長押し（0.35秒）で持ち上げる。すぐ動かしたときは、ふつうのスクロール
  // 持ち上げた写真のもとの場所（見開きの絵の片側）に、うすい白をかぶせる
  function srcVeil(from){
    const ui = pairUI[from >> 1], cv = ui && ui.cv, box = cv && cv.parentElement; if(!cv || !box || !cv.offsetWidth) return null;
    const p = from >> 1, w = cv.offsetWidth, h = cv.offsetHeight, sx = wide.has(p) ? 0 : (from & 1 ? ui.seam : 0), ex = wide.has(p) ? 1 : (from & 1 ? 1 : ui.seam);
    const v = document.createElement('div'); v.className = 'srcveil';
    if(getComputedStyle(box).position === 'static') box.style.position = 'relative';
    Object.assign(v.style, { left: (cv.offsetLeft + w * sx) + 'px', top: cv.offsetTop + 'px', width: (w * (ex - sx)) + 'px', height: h + 'px' });
    box.appendChild(v); return v;
  }
  function startTouchDrag(t0, from){
    if(sample || !slots[from] || isLocked(from)) return;
    const x0 = t0.clientX, y0 = t0.clientY, id = t0.identifier;
    let active = false, ghost = null, cur = null, timer = 0;
    const clearTarget = () => { if(cur){ cur.el.classList.remove('target'); cur.card && cur.card.classList.remove('target'); } };
    const touchOf = ev => [...ev.changedTouches].find(x => x.identifier === id);
    const aim = (x, y) => {
      const t = targetAt(x, y);
      if(!t || !cur || t.idx !== cur.idx || t.card !== cur.card){ clearTarget(); cur = t; if(cur){ cur.el.classList.add('target'); cur.card && cur.card.classList.add('target'); } }
    };
    const es = edgeScroll(aim);
    const place = (x, y) => {
      ghost.style.left = x + 'px'; ghost.style.top = y + 'px';
      aim(x, y); es.at(x, y);   // 画面の上下の端に来たら、自動でスクロール
    };
    const activate = () => {
      active = true;
      ghost = document.createElement('img'); ghost.className = 'ghost touch'; ghost.src = slots[from].thumb || slots[from].baseThumb || slots[from].url; ghost.alt = '';
      document.body.appendChild(ghost); document.body.classList.add('moving');
      pairUI[from>>1].slots[from&1].classList.add('dragging-src');
      veil = srcVeil(from);   // 持ち上げた写真のもとの場所は、うすく白くする
      place(x0, y0);
    };
    let veil = null;
    const move = ev => {
      const t = touchOf(ev); if(!t) return;
      if(!active){ if(Math.hypot(t.clientX - x0, t.clientY - y0) > 10){ cleanup(); } return; }
      ev.preventDefault(); place(t.clientX, t.clientY);
    };
    const end = ev => {
      const t = touchOf(ev); if(!t) return;
      const ok = active && ev.type === 'touchend' && cur;
      if(active){ ev.preventDefault(); justDragged = true; setTimeout(() => { justDragged = false; }, 350); }
      const to = cur && cur.idx; cleanup();
      if(ok) swapSlots(from, to);
    };
    const cleanup = () => {
      clearTimeout(timer); es.stop();
      window.removeEventListener('touchmove', move); window.removeEventListener('touchend', end); window.removeEventListener('touchcancel', end);
      if(ghost){ ghost.remove(); ghost = null; document.body.classList.remove('moving'); pairUI[from>>1].slots[from&1].classList.remove('dragging-src'); }
      if(veil){ veil.remove(); veil = null; }
      clearTarget();
    };
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end, { passive: false }); window.addEventListener('touchcancel', end);
    timer = setTimeout(activate, 350);
  }
  function swapPairs(a, b){
    if(a === b || isEnd(a) || isEnd(b)) return;
    for(let k=0;k<2;k++){ [slots[a*2+k], slots[b*2+k]] = [slots[b*2+k], slots[a*2+k]]; [lost[a*2+k], lost[b*2+k]] = [lost[b*2+k], lost[a*2+k]]; swapBlank(a*2+k, b*2+k); }
    const wa = wide.has(a), wb = wide.has(b);
    if(wb) wide.add(a); else wide.delete(a);
    if(wa) wide.add(b); else wide.delete(b);
    { const da = decos[String(a)], db = decos[String(b)]; if(db) decos[String(a)] = db; else delete decos[String(a)]; if(da) decos[String(b)] = da; else delete decos[String(b)]; saveDecos(); }
    for(let k=0;k<2;k++){ renderSlot(a*2+k); renderSlot(b*2+k); }
    renderPair(a); renderPair(b);
  }
  function startPairDrag(e, from){
    // タッチでは「長押し」してから動かす（フリックやスクロールで、思わぬ見開きの移動が起きないように）
    const touch = e.pointerType === 'touch';
    if(!touch){ e.preventDefault(); document.body.classList.add('moving'); }   // closed hand from the moment the handle is pressed
    const x0 = e.clientX, y0 = e.clientY, spine = pairUI[from].card.querySelector('.spine');
    let ghost = null, cur = -1, armed = !touch, timer = 0;
    const clear = () => { if(cur >= 0) pairUI[cur].card.classList.remove('target'); };
    const aim = (x, y) => {
      const el = document.elementFromPoint(x, y);
      const card = el && el.closest('.spread');
      const q = card ? pairUI.findIndex(u => u.card === card) : -1;
      if(q !== cur){ clear(); cur = q; if(cur >= 0 && cur !== from) pairUI[cur].card.classList.add('target'); }
    };
    const es = edgeScroll(aim);
    const lift = (x, y) => {
      ghost = document.createElement('img');
      ghost.className = 'ghost pair'; ghost.alt = '';
      ghost.src = pairUI[from].cv.toDataURL('image/jpeg', .7);
      document.body.appendChild(ghost);
      document.body.classList.add('moving');
      pairUI[from].card.classList.add('dragging-src');
      ghost.style.left = x + 'px'; ghost.style.top = y + 'px';
    };
    const noScroll = ev => { if(armed) ev.preventDefault(); };
    const move = ev => {
      if(!armed){ if(Math.hypot(ev.clientX-x0, ev.clientY-y0) > 10) end(ev); return; }   // 長押しの前に動いた＝スクロール
      if(!ghost){
        if(Math.hypot(ev.clientX-x0, ev.clientY-y0) < 6) return;
        lift(ev.clientX, ev.clientY);
      }
      ev.preventDefault();
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
      aim(ev.clientX, ev.clientY); es.at(ev.clientX, ev.clientY);   // 画面の上下の端に来たら、自動でスクロール（マウスも指も）
    };
    const end = ev => {
      clearTimeout(timer); es.stop();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('touchmove', noScroll);
      spine.classList.remove('held');
      document.body.classList.remove('moving');
      if(!ghost) return;
      ghost.remove();
      pairUI[from].card.classList.remove('dragging-src');
      clear();
      if(ev.type === 'pointerup' && cur >= 0) swapPairs(from, cur);
    };
    if(touch){
      timer = setTimeout(() => {
        armed = true; spine.classList.add('held');
        try{ navigator.vibrate && navigator.vibrate(12); }catch(_){}
        lift(x0, y0);   // 持ち上がったのが見えるように、指の位置にすぐ出す
      }, 350);
      window.addEventListener('touchmove', noScroll, {passive:false});
    }
    window.addEventListener('pointermove', move, {passive:false});
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

