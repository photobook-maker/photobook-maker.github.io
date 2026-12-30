  // ---------- loading ----------
  let pendingIdx = 0;
  // iPad・iPhone の「写真ライブラリ」の枠は、ファイル選択の部品がある場所から出る → 触った場所に部品を移してから開く
  let lastPt = null;
  document.addEventListener('pointerdown', e => { lastPt = { x: e.clientX, y: e.clientY }; }, true);
  function openOne(idx){
    pendingIdx = idx; const f = $('fileOne');
    if(lastPt){ f.style.setProperty('position', 'fixed', 'important'); f.style.left = lastPt.x + 'px'; f.style.top = lastPt.y + 'px'; }
    f.click();
  }
  // iPad・スマホ：ページの写真は「ダブルタップ」で開く（スクロール中のタップで、いちいち調整画面が開かないように）
  let tapTouch = false, dTap = null, dTipT = 0;
  document.addEventListener('pointerdown', e => { tapTouch = e.pointerType === 'touch'; }, true);
  function dblTap(idx, e, go, hint){
    const now = Date.now(), x = e.clientX, y = e.clientY, tip = $('dTapTip');
    if(dTap && dTap.idx === idx && now - dTap.t < 450 && Math.hypot(x - dTap.x, y - dTap.y) < 40){
      dTap = null; clearTimeout(dTipT); tip.classList.remove('show');
      const ok = +(localStorage.getItem('pbm-dtap') || 0); if(ok < 9) try{ localStorage.setItem('pbm-dtap', ok + 1); }catch(_){}
      go(); return;
    }
    dTap = { idx, t: now, x, y };
    // 1回だけのタップには小さな案内（ダブルタップを2回使うまで）
    if(+(localStorage.getItem('pbm-dtap') || 0) >= 2) return;
    tip.textContent = hint; tip.style.left = x + 'px'; tip.style.top = Math.max(4, y - 44) + 'px';
    clearTimeout(dTipT); tip.classList.add('show'); dTipT = setTimeout(() => tip.classList.remove('show'), 1400);
  }
  $('fileOne').addEventListener('change', e => { if(e.target.files[0]) setSlot(pendingIdx, e.target.files[0]); e.target.value=''; });
  // two-step delete: first press arms the button, second press within 4 s clears everything
  $('clearAll').addEventListener('click', () => {
    const n = slots.filter(Boolean).length;
    askYesNo('すべての写真を削除しますか？', `<p>入っている写真${n}枚を、すべての見開きから取り除きます。<br>元には戻せません。</p>`, () => {
      for(let i=0;i<slots.length;i++){ release(i); slots[i] = null; renderSlot(i); }
      wide.clear(); lost = [];
      renderAll();
      status('すべての写真を削除しました。');
    });
  });
  $('pickMany').addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){ e.preventDefault(); $('fileMany').click(); } });
  $('fileMany').addEventListener('change', e => { addMany(e.target.files, 0); e.target.value=''; });

  const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const IOS_MAX = 3600;
  function loadFile(file){
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth, h = img.naturalHeight;
        // small thumbnail for the slot, so 24 full-size photos are not shown as <img>
        const tc = document.createElement('canvas'), ts = 240 / Math.max(w, h);
        tc.width = Math.max(1, Math.round(w*ts)); tc.height = Math.max(1, Math.round(h*ts));
        tc.getContext('2d').drawImage(img, 0, 0, tc.width, tc.height);
        const thumb = tc.toDataURL('image/jpeg', .8);
        let src = img;
        // iPhone / iPad: keep memory low by shrinking very large photos on load
        if(IS_IOS && Math.max(w, h) > IOS_MAX){
          const k = IOS_MAX / Math.max(w, h), c = document.createElement('canvas');
          c.width = Math.round(w*k); c.height = Math.round(h*k);
          const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
          src = c; img.src = ''; URL.revokeObjectURL(url);
        }
        res({src, url: src === img ? url : null, file, baseThumb: thumb, name:file.name, bytes:file.size, pw:w, ph:h, ox:.5, oy:.5, z:1});
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(`${file.name} を読み込めませんでした。`)); };
      img.src = url;
    });
  }
  function release(i){ if(slots[i] && slots[i].url) URL.revokeObjectURL(slots[i].url); }

  async function setSlot(idx, file){
    if(isProjectFile(file)){ openProjectFile(file); return; }
    if(!/^image\//.test(file.type)){ status('画像ファイルを選んでください。'); return; }
    try{
      const item = await loadFile(file);
      dropSamples();
      applyGhost(idx, item);
      release(idx); slots[idx] = item;
      renderSlot(idx); renderPair(idx>>1);
    }catch(e){ status(e.message); }
  }
  async function addMany(files, startIdx){
    { const pf = [...files].find(isProjectFile); if(pf){ openProjectFile(pf); return; } }
    const list = [...files].filter(f => /^image\//.test(f.type))
      .sort((a,b)=>a.name.localeCompare(b.name,'ja',{numeric:true}));
    if(!list.length) return;
    dropSamples();
    // fill empty slots starting at startIdx, then wrap to the beginning
    const order = [];
    for(let i=0;i<slots.length;i++){ const j=(startIdx+i)%slots.length; if(!slots[j] && !blankSet.has(j) && !(j % 2 === 1 && wide.has(j >> 1)) && (j < bodyLen() || startIdx >= bodyLen()) && !isLocked(j)) order.push(j); }
    const take = list.slice(0, order.length);
    if(list.length > order.length) status(`空き枠が足りないため ${list.length-order.length} 枚は入れていません。`);
    const loaded = await Promise.allSettled(take.map(loadFile));
    loaded.forEach((r,k) => {
      if(r.status==='fulfilled'){ applyGhost(order[k], r.value); slots[order[k]] = r.value; renderSlot(order[k]); }
      else status(r.reason.message);
    });
    renderAll();
  }
  function clearSlot(idx){
    if(sample) return;
    release(idx); slots[idx] = null;
    normalizeWide(idx>>1);
    renderSlot(idx); renderPair(idx>>1);
  }

  // ---------- render ----------
  function renderSlot(i){
    const el = pairUI[i>>1].slots[i&1], s = slots[i];
    if(s && blankSet.has(i)) blankSet.delete(i);   // 写真を入れたら、空白の印は外す
    el.classList.toggle('lost', !s && !sample && !!lost[i]);
    el.innerHTML = '';
    el.setAttribute('aria-label', `${i+1}枚目の写真を選ぶ`);
    el.classList.toggle('filled', !!(s && !sample));
    if(s && !sample){
      const im = document.createElement('img'); im.src = s.thumb || s.baseThumb || s.url; im.alt = ''; im.draggable = false; el.title = s.name;
      el.appendChild(im);
      const x = document.createElement('button');
      x.className = 'clear'; x.type = 'button'; x.textContent = '×';
      x.title = `${i+1}枚目を消す`; x.setAttribute('aria-label', x.title);
      x.addEventListener('click', e => { e.stopPropagation(); clearSlot(i); });
      x.addEventListener('keydown', e => e.stopPropagation());
      el.appendChild(x);
      {
        const t = document.createElement('button');
        t.className = 'trim' + (isAdjusted(s) ? ' on' : ''); t.type = 'button'; t.textContent = '✂';
        t.title = `${i+1}枚目の拡大・位置を調整`; t.setAttribute('aria-label', t.title);
        t.addEventListener('click', e => { e.stopPropagation(); openCrop(i); });
        t.addEventListener('keydown', e => e.stopPropagation());
        el.appendChild(t);
      }
    } else {
      el.title = !sample && lost[i] ? `見つからない写真：${lost[i].name}（クリックして選び直す）` : ''; el.textContent = String(i+1);
      el.classList.toggle('lost', !sample && !!lost[i]);
    }
  }

  // shooting templates: one value per photo, 8 photos per template
  const TEMPLATES = {
    '1': { name: '階段', v: ['後0.5','右2','前4','左0.2','右5','前1.5','左2','右0.2'] },
    '2': { name: '池',   v: ['左0.2','右2','前1.5','後5','右1.5','前0.5','左1.5','前5'] },
    '3': { name: '木',   v: ['右0.5','左4','後5','前0.5','右2','左1.5','前5','後0.5'] },
    '4': { name: '距離', v: ['5','4','3','1.5','0.5','0.2'] },
  };
  // framing that goes with each distance
  const FRAMING = { '5': '顎上', '4': '鎖骨上', '3': '胸上', '2': '胸上', '1.5': '膝上', '0.5': '全身', '0.2': '風景' };
  // template rows are laid out in order: each takes as many photos as it has values (①〜③: 8, ④: 6, なし: 8)
  const TPL_DEFAULT = ['0','0','0'];
  let tplSel = TPL_DEFAULT.slice();
  let tplChosen = new Set([0,1,2]);   // rows whose choice was made by the person (the first three always are)
  const tplLen = k => TEMPLATES[k] ? TEMPLATES[k].v.length : 8;
  function tplRanges(){
    const out = []; let start = 0, i = 0;
    const N = booklet ? bodyLen() - 2 : bodyLen();
    while(start < N){
      if(tplSel[i] == null || !tplChosen.has(i)) tplSel[i] = tplSel[i-1] ?? '0';   // an added row follows the row above until changed
      const k = tplSel[i], L = tplLen(k);
      out.push({ k, start, end: Math.min(N, start + L) });
      start += L; i++;
    }
    tplSel.length = out.length;
    return out;
  }
  function renderTplRows(){
    const box = $('tplRows'); box.innerHTML = '';
    tplRanges().forEach((r, i) => {
      const row = document.createElement('div'); row.className = 'tplrow';
      const lab = document.createElement('label'); lab.htmlFor = 'tplSel' + i;
      lab.textContent = r.end - r.start === 1 ? `${r.end}枚目` : `${r.start+1}〜${r.end}枚目`;
      const sel = document.createElement('select'); sel.id = 'tplSel' + i;
      [['1','①'],['2','②'],['3','③'],['4','④'],['0','なし']].forEach(([v,t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); });
      sel.value = r.k;
      sel.addEventListener('change', () => {
        tplSel[i] = sel.value; tplChosen.add(i);
        renderTplRows(); allPairs().forEach(renderVals); saveSettings();
      });
      row.append(lab, sel); box.appendChild(row);
    });
  }
  function tplOn(){ return $('tplOn').getAttribute('aria-checked') === 'true'; }
  function setTplOn(on){
    const b = $('tplOn');
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    b.querySelector('.tl').textContent = on ? 'ON' : 'OFF';
    $('tplRows').classList.toggle('off', !on);
    document.body.classList.toggle('notpl', !on);   // テンプレートOFF：一覧のページ番号は各ページの真ん中の下に
  }
  $('tplOn').addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation();   // don't open/close the accordion
    setTplOn(!tplOn()); allPairs().forEach(renderVals); saveSettings();
  });
  // 横の表示: 4 / 8 / 10 pages a row (2 / 4 / 5 spreads); 10枚 uses the compact 8枚 card style too
  // 使い方の吹き出し：右の列からはみ出しても切れないように、ボタンの左側に画面基準で出す
  { const h = document.querySelector('.howto'), body = h.querySelector('.howbody');
    const place = () => { if(!h.open) return; const r = h.querySelector('summary').getBoundingClientRect(), bw = body.offsetWidth, bh = body.offsetHeight;
      body.style.left = Math.max(10, r.right - bw) + 'px'; body.style.top = Math.max(10, Math.min(r.bottom + 6, innerHeight - bh - 10)) + 'px'; };
    h.addEventListener('toggle', place); addEventListener('resize', place); }
  document.addEventListener('click', e => { const h = document.querySelector('.howto'); if(h && h.open && !h.contains(e.target)) h.open = false; });
  // the title bar stays at the top; the view-switch strip and the side column sit right under it
  { const hd = document.querySelector('header'), setH = () => document.documentElement.style.setProperty('--hdrH', hd.offsetHeight + 'px');
    setH(); if(window.ResizeObserver) new ResizeObserver(setH).observe(hd); else addEventListener('resize', setH);
    const db = $('dropbar'), setD = () => { document.documentElement.style.setProperty('--dropH', db.offsetHeight + 'px'); };
    addEventListener('load', setD); setTimeout(setD, 300);
    setD(); if(window.ResizeObserver) new ResizeObserver(setD).observe(db); else addEventListener('resize', setD); }
