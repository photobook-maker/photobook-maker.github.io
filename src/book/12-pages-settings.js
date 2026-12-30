  // ---------- global drop / paste ----------
  const bar = $('dropbar');
  bar.addEventListener('dragover', e => { e.preventDefault(); bar.classList.add('dragover'); });
  bar.addEventListener('dragleave', e => { if(!bar.contains(e.relatedTarget)) bar.classList.remove('dragover'); });
  bar.addEventListener('drop', e => { e.preventDefault(); bar.classList.remove('dragover'); addMany(e.dataTransfer.files, 0); });
  document.addEventListener('paste', e => { const fs = e.clipboardData && e.clipboardData.files; if(fs && fs.length) addMany(fs, 0); });

  ['shW','shA','shC','gap','q','outH'].forEach(id => $(id).addEventListener('input', () => { syncOutputs(); renderAll(); }));

  // ---------- page count (4, 8, 16, 24, 36, 48, 60, 72, 96, 120) ----------
  // photos in the body that would fall off if the booklet/book had n pages
  // the first body slot after the last photo page
  const beyondIdx = n => booklet ? (tobiraLayout ? n - 1 : n - 3) : n;
  // Photoback GRAPH books come in 48 / 72 / 96 / 120 pages only: in 写真集 mode the page count offers just those
  const GRAPH_PAGES = [48, 72, 96, 120];
  const graphOnly = () => booklet && $('crop').value === '2220';
  // 選べるページ数：見開き = いつもの刻み、写真集 = 中のページ数がきりのいい数（全体は4の倍数）、Photoback LIFE = 16〜、GRAPH = 48/72/96/120
  const BASE_PAGES = [4, 8, 16, 24, 36, 48, 60, 72, 96, 120], CONV_PAGES = Array.from({ length: 29 }, (_, i) => 8 + i * 4);   // 写真集（Photoback 以外）：8〜120ページの4ページきざみ（中綴じは4の倍数）
  const convOn = () => booklet && !backOff();
  const allowedPages = () => !booklet ? BASE_PAGES : graphOnly() ? GRAPH_PAGES : convOn() ? CONV_PAGES : BASE_PAGES.filter(v => v >= 16);
  function fitGraphPages(){
    const n = +$('pages').value; bookTexts(pagesValue(), PAIRS);
    const A = allowedPages(); if(A.includes(n)) return;
    const to = A.find(v => v >= n) || A[A.length - 1];
    $('pages').value = String(to); applyPages(true); afterPages(); syncSummary();
    if(graphOnly()) status(`Photoback GRAPH は 48 / 72 / 96 / 120ページなので、ページ数を${n}→${to}ページにしました。`);
    else status(`ページ数を${n}→${to}ページにしました。`);
  }
  function photosBeyond(n){ return sample ? 0 : slots.slice(beyondIdx(n), bodyLen()).filter(Boolean).length; }
  // switch the slots between the plain 写真集 layout and the Photoback 扉・奥付 one; the photos keep their order
  // (and decorations move with their spreads — not at start-up, where the saved decorations already match the saved setting)
  function syncTobiraLayout(moveDecos = true){
    const to = tobiraOn(); if(to === tobiraLayout || !booklet) return false;
    const L0 = bodyLen(), n = tobiraLayout ? L0 - 2 : L0 + 2;
    const pos = t => { const a = []; for(let i = t ? 3 : 1; i <= (t ? n - 2 : n - 4); i++) a.push(i); return a; };
    const P0 = pos(tobiraLayout), P1 = pos(to), nb = to ? n + 2 : n - 2;
    const body = Array(nb).fill(null), cover = slots.slice(L0);
    P0.forEach((i, k) => { body[P1[k]] = slots[i] || null; });
    { const bl = new Set(); P0.forEach((i, k) => { if(blankSet.has(i)) bl.add(P1[k]); }); blankSet.clear(); bl.forEach(i => blankSet.add(i)); }
    const coverWide = wide.has(PAIRS); wide.clear();
    slots.length = 0; slots.push(...body, ...cover);
    PAIRS = nb / 2; if(coverWide) wide.add(PAIRS);
    if(moveDecos){
      const d = {};
      Object.keys(decos).forEach(k => { if(k === 'c'){ d.c = decos.c; return; } const j = Math.max(0, Math.min(PAIRS - 1, +k + (to ? 1 : -1))); d[j] = (d[j] || []).concat(decos[k]); });
      decos = d; saveDecos();
    }
    tobiraLayout = to;
    $('pages').value = String(n);
    applyPages(true); afterPages(); syncSummary(); updateGlobal();
    return true;
  }
  function applyPages(force){
    const n = Math.max(booklet ? 16 : 4, Math.min(120, +$('pages').value || 24));
    $('pages').value = String(n);
    const nb = booklet ? (tobiraLayout ? n + 2 : n - 2) : n, np = nb / 2;
    if(photosBeyond(n)){
      if(!force){ $('pages').value = String(pagesValue()); return false; }   // never throw photos away without a YES
      for(let i=beyondIdx(n);i<bodyLen();i++){ release(i); slots[i] = null; }
    }
    const cover = booklet ? slots.slice(-2) : [];
    const coverWide = booklet && wide.has(PAIRS);
    const body = slots.slice(0, bodyLen());
    body.length = nb; for(let i=0;i<nb;i++) if(body[i] === undefined) body[i] = null;
    if(booklet){ body[0] = null; body[nb-1] = null; }   // the insides of the cover stay blank
    [...blankSet].forEach(i => { if(i >= nb || (booklet && (i === 0 || i === nb - 1))) blankSet.delete(i); });
    slots.length = 0; slots.push(...body, ...cover.map(x => x || null));
    PAIRS = np;
    [...wide].forEach(q => { if(q >= np) wide.delete(q); });
    if(coverWide) wide.add(PAIRS);
    syncOutputs();
    if(sample) loadSamples();
    pairUI.forEach((ui, p) => { ui.card.hidden = p >= PAIRS + (booklet ? 1 : 0); ui.card.classList.toggle('cover', isCover(p)); });
    bookTexts(n, np);
    return true;
  }
  function bookTexts(n, np){
    $('pickMany').textContent = `写真を選ぶ（最大${booklet ? photoPages(n) + (backOff() ? 1 : 2) : n}枚）`;
    $('lead').firstChild.textContent = booklet && tobiraLayout
      ? `写真集モード（Photoback・扉と奥付つき）：中身${n}ページ＋表紙。写真は中身に${photoPages(n)}枚、表紙に1枚です（扉の次と奥付の前のページは白紙）。`
      : booklet
      ? `写真集モード：表紙・裏表紙を含めて全${n}ページ（A3 ${n/4}枚）、写真は${photoPages(n)}枚（1枚目は右ページから）の小冊子を作ります。書き出しの「写真集」の PDF をコンビニのマルチコピー機などで「小冊子」印刷できます。`
      : `写真を最大${n}枚。1-2、3-4…${n-1}-${n} の2枚ずつ${np}組で見開きにして、JPG・PDF で書き出します。比率が違う写真は、選んだ比率（A・B判 / Photoback LIFE / Photoback GRAPH / 1:1 / 2:3 / 4:3）に揃えます。`;
    $('lead').title = $('lead').textContent;   // the line is cut to fit; the whole text on hover
    [...$('pages').options].forEach(o => { const v = +o.value; o.textContent = booklet ? `${v}P　${photoPages(v) + (backOff() ? 1 : 2)}枚（${photoPages(v)}+${backOff() ? '表紙1' : '表裏2'}）` : `${v}P（${v/2}見開き）`; o.disabled = o.hidden = !allowedPages().includes(v); });
    $('tobiraRow').hidden = true;
  }
  // 写真集 mode on/off. On: the cover is added at the end of the slots and one empty body spread keeps the total a multiple of 4.
  function bookletOn(){ return booklet; }
  function syncBookletToggle(){
    const b = $('bookletOn');
    b.setAttribute('aria-checked', booklet ? 'true' : 'false');
    b.querySelector('.tl').textContent = booklet ? 'ON' : 'OFF';
    const t = $('tobiraOn'); t.setAttribute('aria-checked', tobira ? 'true' : 'false'); t.querySelector('.tl').textContent = tobira ? 'ON' : 'OFF';
    $('tobiraRow').hidden = true;
  }
  $('tobiraOn').addEventListener('click', () => {
    tobira = !tobira; syncBookletToggle();
    syncTobiraLayout(); saveSettings();
    const n = pagesValue();
    status(tobira ? `扉・奥付をつけました。Photoback と同じ並び（扉・白紙・写真${photoPages(n)}ページ・白紙・奥付）です。扉と奥付の文字やロゴは「装飾」で入れられます。`
                  : `扉・奥付を外しました。写真は${photoPages(n)}枚です。`);
  });
  function finishBookletOn(){
    if($('fmt').value !== 'pdf'){ $('fmt').value = 'pdf'; }
    // A3 booklet = A4 pages, so the A-series shape fills each page exactly
    if($('crop').value !== 'a'){ $('crop').value = 'a'; $('crop').dispatchEvent(new Event('change')); }
    status('');
  }
  // reshape the slot list between the two layouts; photos keep their order (in 写真集 mode everything moves one page to the right)
  function convertSlots(on){
    { const bl = [...blankSet]; blankSet.clear(); bl.forEach(i => { const j = on ? i + 1 : i - 1; if(j >= 0) blankSet.add(j); }); }   // 写真集モードでは1ページ右へずれる
    if(on){ slots.unshift(null); slots.push(null, null, null); }               // inside front cover … inside back cover, then the cover
    else { const c = slots.splice(-2); c.forEach(it => it && it.url && URL.revokeObjectURL(it.url)); slots.pop(); slots.shift(); }
    wide.clear();
  }
  function setBooklet(on){
    if(on === booklet) return;
    const hadWide = wide.size > 0;
    if(!on && tobiraLayout){ const t0 = tobira; tobira = false; syncTobiraLayout(); tobira = t0; }   // back to the plain layout first
    const n0 = +$('pages').value;
    // photos in use (the last filled photo position)
    const used = sample ? 0 : (() => { let m = 0; slots.forEach((it, i) => { if(it && i < bodyLen()) m = i + 1 - (booklet ? 1 : 0); }); return m; })();
    convertSlots(on); booklet = on;
    let target = n0;
    if(on){
      // the cover takes 4 of the pages: keep the count if the photos still fit, otherwise go up to the next size that holds them
      const sizes = allowedPages();
      target = n0 >= 16 && photoPages(n0) >= used ? n0 : (sizes.find(v => photoPages(v) >= used) || sizes[sizes.length - 1]);
    }
    $('pages').value = String(target);
    applyPages(true);
    if(on){
      finishBookletOn();
      if(target !== n0) status(`写真集モードにしました。表紙の4ページ分を足しても写真が収まるよう、ページ数を${n0}→${target}ページにしました（写真${photoPages(target)}枚）。`);
      if(hadWide) status('写真集モードにしました。ページが1つずつ右にずれるため、1枚写真の見開きは解除しました。');
    }
    else status('写真集モードを解除しました。' + (hadWide ? '1枚写真の見開きは解除しました。' : ''));
    syncBookletToggle();
    afterPages(); syncSummary();
    fitGraphPages();   // 見開き ⇔ 写真集で選べるページ数が違うので、ないページ数なら近い大きい方へ
  }
  $('bookletOn').addEventListener('click', () => {
    if(booklet && !sample && (slots[slots.length-2] || slots[slots.length-1])){
      const lost = [slots[slots.length-2], slots[slots.length-1]].filter(Boolean).length;
      askYesNo('写真集モードを解除します', `表紙・裏表紙の写真 <b>${lost}枚</b> が消えます。<br>本当にいいですか？`, () => setBooklet(false));
      return;
    }
    setBooklet(!booklet);
  });
  function afterPages(){
    for(let i=0;i<slots.length;i++) renderSlot(i);
    renderTplRows(); allPairs().forEach(renderVals);
    updateGlobal(); renderAll(); saveSettings();
  }
  $('pages').addEventListener('change', () => {
    const n = +$('pages').value, lost = photosBeyond(n);
    if(!lost){ applyPages(); afterPages(); return; }
    // ask first: shrinking would drop the photos after page n
    $('pages').value = String(pagesValue());
    const from = slotLabel(booklet ? n - 3 : n);
    askYesNo('ページ数を減らします', `${n}ページにすると、${from}以降の写真 <b>${lost}枚</b> が消えます。<br>本当にいいですか？`,
      () => { $('pages').value = String(n); applyPages(true); afterPages(); status(`${n}ページにしました（写真 ${lost}枚を削除）。`); });
  });
  // 「Google フォト」の文字にロゴを添える（この一連の画面で使う）
  const GPL = '<img class="glogo gpl" src="https://www.gstatic.com/images/branding/product/2x/photos_48dp.png" alt="">Google フォト';
  const GDL = '<img class="glogo gdl" src="https://www.gstatic.com/images/branding/productlogos/drive_2026/v2/web-64dp/logo_drive_2026_color_2x_web_64dp.png" alt="">Google ドライブ';
  // ［PC］はパソコンの絵（ドライブのロゴと同じ大きさ）：パソコンのBOOKファイルを削除する窓など
  const PCL = '<svg class="glogo gdl pcl" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 3.8h9.6v6.9H3.2z"/><path d="M1.5 12.6h13"/></svg>パソコン';
  function gpLogo(html){ return String(html).split('Google フォト').join(GPL).split('Google ドライブ').join(GDL).split('［PC］').join(PCL); }
  function gpTxt(el, t){ const v = String(t == null ? '' : t); if(v.includes('Google フォト') || v.includes('Google ドライブ') || v.includes('［PC］')) el.innerHTML = gpLogo(esc2(v)); else el.textContent = v; }
  // 窓の外（暗いところ）を押したら閉じる：見るだけ・選ぶだけの窓とお知らせだけ（文字を入れる窓・確認の窓・進み具合の窓では閉じない）
  // 窓の中で押して外で離したときは閉じない
  function bgClose(m, fn){
    let downOut = false;
    m.addEventListener('pointerdown', e => { downOut = e.target === m; });
    m.addEventListener('click', e => { const ok = downOut && e.target === m; downOut = false; if(ok) fn(); });
  }
  bgClose($('pagesModal'), () => { const m = $('pagesModal'); if(m._bg) m._bg(); });
  bgClose($('savedModal'), () => closeSaved());
  bgClose($('bookDelModal'), () => $('bookDelCancel').click());
  function askYesNo(title, html, onYes, yesLabel, noLabel, onNo){
    // ボタンはどの窓も同じ形：戻る側はベージュ、進む側は緑。取り消せない操作（削除など）だけ赤
    $('pagesNo').className = 'qbtn keep'; $('pagesYes').className = 'qbtn ' + (/削除|ゴミ箱|取り除|消す|上書き|解除/.test(yesLabel || '') ? 'drop' : /^(閉じる|キャンセル|やめる|戻る)$/.test(yesLabel || '') ? 'keep' : 'save');
    $('pagesYes').classList.remove('copied'); gpTxt($('pagesYes'), yesLabel || 'YES'); gpTxt($('pagesNo'), noLabel || 'NO');
    gpTxt($('pagesTitle'), title);
    $('pagesMsg').innerHTML = gpLogo(html);
    const notice = noLabel === '';   // お知らせだけ（ボタン1つ）
    $('pagesNo').hidden = notice;
    const m = $('pagesModal'); m.classList.remove('warn', 'pvw'); m.hidden = false; (notice ? $('pagesYes') : $('pagesNo')).focus();
    // お知らせ（ボタンが［閉じる］だけ）は、外を押しても閉じる。確認の窓は閉じない
    m._bg = notice && /^(閉じる|OK|ok)$/.test(yesLabel || '') ? () => close(false) : null;
    const close = (ok, no) => {
      m.hidden = true; m.classList.remove('warn'); m._bg = null; $('pagesNo').hidden = false; $('pagesYes').onclick = $('pagesNo').onclick = null; document.removeEventListener('keydown', esc);
      if(ok) onYes(); else if(no && onNo) onNo();
    };
    const esc = e => { if(e.key === 'Escape') close(false); };
    document.addEventListener('keydown', esc);
    $('pagesYes').onclick = () => close(true);
    $('pagesNo').onclick = () => close(false, true);
  }

  // 選択肢つきの確認（保存の画面と同じカードの形）。選んだもののキーを返す（キャンセル・閉じたら 'cancel'）
  function askPick(title, html, opts, cancelLabel){
    return new Promise(res => {
      const m = $('pagesModal'), sh = m.querySelector('.sheet'), mw = sh.style.maxWidth, yes = $('pagesYes'), no = $('pagesNo'), nl = no.textContent; m._bg = null;   // 選択肢つきの確認は、外を押しても閉じない
      sh.style.maxWidth = '460px'; $('pagesTitle').textContent = title;
      $('pagesMsg').innerHTML = html + '<div class="apick"></div>';
      const box = $('pagesMsg').querySelector('.apick');
      opts.forEach(o => { const b = document.createElement('button'); b.type = 'button'; b.className = 'bdopt sdopt apopt' + (o.main ? ' main' : '');
        b.innerHTML = `<b>${o.title}</b><small>${o.desc}</small><span class="sdgo${o.main ? '' : ' sub'}">${o.go}</span>`; b.addEventListener('click', () => done(o.k)); box.appendChild(b); });
      yes.hidden = true; no.textContent = cancelLabel || 'キャンセル';
      const done = k => { m.hidden = true; sh.style.maxWidth = mw; yes.hidden = false; no.textContent = nl; no.onclick = null; document.removeEventListener('keydown', esc); res(k); };
      const esc = e => { if(e.key === 'Escape') done('cancel'); };
      no.onclick = () => done('cancel'); document.addEventListener('keydown', esc);
      m.hidden = false; no.focus();
    });
  }

  // ---------- remember settings (this browser only) ----------
  const SETTINGS_KEY = 'mihiraki-settings-v1';
  const SET_IDS = ['pages','fmt','shW','shA','shC','gap','pad','blank','outH','q','sheetCols','sheetBg','crop'];
  const defaults = {};
  SET_IDS.forEach(id => defaults[id] = $(id).tagName === 'SELECT' ? [...$(id).options].find(o => o.defaultSelected)?.value ?? $(id).value : $(id).defaultValue);
  defaults.grid = false; defaults.cropGrid = true; defaults.tGrid = false; defaults.tGridType = 'g3'; defaults.cropGridType = 'g3'; defaults.gridType = 'g6'; defaults.shadow = true; defaults.tplOn = true; defaults.cols = 2; defaults.booklet = false; defaults.tobira = false; defaults.tpls = TPL_DEFAULT.slice();
  function currentSettings(){
    const o = {}; SET_IDS.forEach(id => o[id] = $(id).value);
    o.grid = $('grid').checked; o.cropGrid = cropGridOn; o.tGrid = tGridOn; o.tGridType = $('tGridType').value; o.cropGridType = $('cropGridType').value; o.gridType = gridType(); o.shadow = shadowOn(); o.tplOn = tplOn(); o.cols = colsNow(); o.booklet = booklet; o.tobira = tobira; o.tpls = tplSel.slice(); return o;
  }
  function applySettings(o){
    if(o.crop === 'b') o.crop = 'a';
    if(o.crop === '16:9'){ o.crop = '2:3'; o.outH = '2400'; }   // 16:9 was dropped   // Bサイズ was dropped: same 1:√2 shape as Aサイズ
    if(o.outH === '3035') o.outH = '3508';
    SET_IDS.forEach(id => { if(o[id] != null){ const el = $(id); el.value = o[id]; if(el.value !== String(o[id])) el.value = defaults[id]; } });
    if(o.grid != null){ $('grid').checked = !!o.grid; syncGridToggle(); }
    if(o.cropGrid != null){ cropGridOn = !!o.cropGrid; syncCropGrid(); }
    if(o.tGrid != null){ tGridOn = !!o.tGrid; syncTGrid(); }
    if(o.tGridType && [...$('tGridType').options].some(op => op.value === o.tGridType)) $('tGridType').value = o.tGridType;
    if(o.cropGridType && [...$('cropGridType').options].some(op => op.value === o.cropGridType)) $('cropGridType').value = o.cropGridType;
    if(o.gridType && [...$('gridType').options].some(op => op.value === o.gridType)) $('gridType').value = o.gridType;
    if(o.shadow != null) setShadow(!!o.shadow);
    if(o.tplOn != null) setTplOn(!!o.tplOn);
    if(o.cols != null) setCols(+o.cols);
    if(o.booklet != null && !!o.booklet !== booklet){
      // switch the slot layout to match without moving photos (used at start-up and when resetting)
      convertSlots(!!o.booklet); booklet = !!o.booklet;
      syncBookletToggle();
    }
    if(o.tobira != null){ tobira = !!o.tobira; syncBookletToggle(); }
    if(Array.isArray(o.tpls) && o.tpls.length){ tplSel = o.tpls.map(String).filter(k => k === '0' || TEMPLATES[k]); tplChosen = new Set(tplSel.map((_, i) => i).concat([0,1,2])); }
    renderTplRows();
  }
  function saveSettings(){
    markDirty();
    try{ localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings())); }catch(e){}
  }
  try{ const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null'); if(saved) applySettings(saved); }catch(e){}
  renderTplRows();
  SET_IDS.concat(['grid']).forEach(id => { $(id).addEventListener('change', saveSettings); $(id).addEventListener('input', saveSettings); });

  // every slider: double-click puts it back to its starting value (a small pop-up says so on hover)
  const tip = document.createElement('div'); tip.className = 'rtip'; tip.textContent = 'ダブルクリックでリセット'; tip.hidden = true; document.body.appendChild(tip);
  let tipT = 0;
  function tipShow(rg){
    clearTimeout(tipT);
    tipT = setTimeout(() => {
      const r = rg.getBoundingClientRect(), v = (+rg.value - +rg.min) / ((+rg.max - +rg.min) || 1);
      tip.hidden = false;
      const x = Math.min(window.innerWidth - tip.offsetWidth - 6, Math.max(6, r.left + v * r.width - tip.offsetWidth / 2));
      tip.style.left = x + 'px'; tip.style.top = Math.max(4, r.top - tip.offsetHeight - 6) + 'px';
    }, 350);
  }
  function tipHide(){ clearTimeout(tipT); tip.hidden = true; }
  const SLIDER_DEF = { tSx: 100, tSy: 100, tSize: 7, tRot: 0, tLs: 12, tLh: 1.25, tOp: 100, tSt: 3, tStG: 0, tStA: 100, tStB: 0, tStX: 0, tStY: 0, tShA: 55, tShB: 18, tShS: 0, tShX: 2.5, tShY: 4.5, tIlW: 3, tMkR: 14, tMkC: 0, tMkZ: 100, tMkX: 0, tMkY: 0, tCrT: 0, tCrB: 0, tCrL: 0, tCrR: 0 };
  document.querySelectorAll('input[type=range]').forEach(rg => {
    const def = SLIDER_DEF[rg.id] != null ? String(SLIDER_DEF[rg.id]) : rg.defaultValue;
    if(def === '') return;
    rg.addEventListener('mouseenter', () => tipShow(rg));
    rg.addEventListener('mouseleave', tipHide);
    rg.addEventListener('pointerdown', tipHide);
    const rgReset = () => {
      rg.value = def;
      rg.dispatchEvent(new Event('input', { bubbles: true }));
      rg.dispatchEvent(new Event('change', { bubbles: true }));
    };
    rg.addEventListener('dblclick', rgReset);
    onDoubleTap(rg, rgReset);   // iPad：スライダーをダブルタップで元に戻す
  });
  $('resetSettings').addEventListener('click', () => askYesNo('設定を初期値に戻しますか？', '<p>画面上部の設定・グリッド・ノドの影・詳細設定などが、最初の状態に戻ります。<br>入れた写真と装飾はそのまま残ります。</p>', () => {
    applySettings(defaults);
    if(!applyPages()) $('pages').value = String(pagesValue());
    try{ localStorage.removeItem(SETTINGS_KEY); }catch(e){}
    syncOutputs(); for(let i=0;i<slots.length;i++) renderSlot(i); allPairs().forEach(renderVals); renderAll();
    status('設定を初期値に戻しました。');
  }));

  loadSamples();
  applyPages(); syncTobiraLayout(false); fitGraphPages(); renderTplRows();
  for(let i=0;i<slots.length;i++) renderSlot(i);
  syncOutputs(); renderAll();
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if(sample){ loadSamples(); renderAll(); } });

