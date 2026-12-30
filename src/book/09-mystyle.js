  // ---------- マイスタイル: favourite text looks (one text) and whole cover layouts, kept in this browser ----------
  const STY_KEY = 'mihiraki-text-styles-v1';
  let myStyles = [];
  try{ const v = JSON.parse(localStorage.getItem(STY_KEY) || '[]'); if(Array.isArray(v)) myStyles = v.filter(x => x && (x.item || x.items)); }catch(e){}
  const STY_AT = 'mihiraki-text-styles-at';   // マイスタイルを最後に変えた時刻（Google ドライブと、新しいほうに合わせる）
  let stylesHook = null;                        // Web版：変えたら Google ドライブにも保存する
  // マイスタイルは IndexedDB に保存する（画像入りでも入るように。localStorage は数MBまでしか入らない）
  const styDb = () => new Promise((res, rej) => { const r = indexedDB.open('pbm-styles', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function styStore(list){
    try{ const db = await styDb(); await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(list, 'styles'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); }); return true; }catch(e){ return false; }
  }
  const saveStyles = async () => {
    const ok = await styStore(myStyles); if(!ok) return false;
    try{ localStorage.setItem(STY_AT, String(Date.now())); localStorage.removeItem(STY_KEY); }catch(e){}
    if(stylesHook) stylesHook(); return true;
  };
  // 読み込み：IndexedDB にあればそれを。前の版（localStorage）のものは IndexedDB に移す
  const stylesReady = (async () => {
    try{
      const db = await styDb(), v = await new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get('styles'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      if(Array.isArray(v)){ myStyles = v.filter(x => x && (x.item || x.items)); renderStyles(); }
      else if(myStyles.length && await styStore(myStyles)){ try{ localStorage.removeItem(STY_KEY); }catch(e){} }
    }catch(e){}
  })();
  const STYLE_KEYS = ['spill','font','bold','italic','flipH','flipV','sx','sy','size','color','op','rot','ls','lh','align','valign','vert','shadow','shC','shA','shB','shD','shS','shX','shY','strokeOn','stroke','stA','stB','stD','stG','stX','stY','stJ','stLJ','stShape','sc','scLink','shLink','ilOn','ilC','ilLink','ilW'];
  const clone = o => JSON.parse(JSON.stringify(o));
  // 「ファイルで受け渡し」：ドライブにつないでいるときは、たたんでおく（ドライブで自動で共有されるので、ふだんは使わない）
  let styBkUser = null;
  function styBkSync(){ const el = $('tStyBk'); if(!el) return; const shut = styBkUser !== null ? !styBkUser : (() => { try{ return WEB && gValid(); }catch(e){ return false; } })(); el.classList.toggle('closed', shut); $('tStyBkTog').setAttribute('aria-expanded', String(!shut)); }
  $('tStyBkTog').addEventListener('click', () => { styBkUser = $('tStyBk').classList.contains('closed'); styBkSync(); });
  function styMsg(t){ $('tStyMsg').textContent = t; clearTimeout(styMsg.t); styMsg.t = setTimeout(() => { $('tStyMsg').textContent = ''; }, 4000); }
  // drag ≡ to reorder マイスタイル (the new order is saved)
  function styDragStart(e, row){
    if(e.button !== 0) return;
    e.preventDefault();
    // listen on window: moving the row in the list would drop a pointer capture
    const box = $('tStyList');
    row.classList.add('dragging'); document.body.classList.add('stydragging');
    const move = ev => {
      const rows = [...box.querySelectorAll('.styrow')].filter(x => x !== row);
      let before = null;
      for(const x of rows){ const b = x.getBoundingClientRect(); if(ev.clientY < b.top + b.height / 2){ before = x; break; } }
      if(before) box.insertBefore(row, before); else box.appendChild(row);
      // keep the list scrolling while dragging near its edges
      const bb = box.getBoundingClientRect();
      if(ev.clientY < bb.top + 20) box.scrollTop -= 8; else if(ev.clientY > bb.bottom - 20) box.scrollTop += 8;
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      row.classList.remove('dragging'); document.body.classList.remove('stydragging');
      const order = [...box.querySelectorAll('.styrow')].map(x => +x.dataset.k);
      if(order.some((v, i) => v !== i)){ myStyles = order.map(i => myStyles[i]); saveStyles(); styMsg('並び順を保存しました。'); }
      renderStyles();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  function renderStyles(){
    const box = $('tStyList'); box.textContent = '';
    $('tStyNone').hidden = myStyles.length > 0;
    myStyles.forEach((st, k) => {
      const row = document.createElement('div'); row.className = 'styrow'; row.dataset.k = k;
      const hd = document.createElement('span'); hd.className = 'styhd'; hd.title = 'ドラッグで並べ替え'; hd.setAttribute('aria-hidden', 'true'); hd.textContent = '≡';
      hd.addEventListener('pointerdown', e => styDragStart(e, row));
      const pv = document.createElement('div'); pv.className = 'stypv';
      const head = st.item || st.items[0] || {};
      const name = document.createElement('span'); name.className = 'styname'; name.textContent = st.name;
      name.style.fontFamily = fontStack(head.font || 'Zen Kaku Gothic New');
      name.style.color = head.color || '#fff';
      if(head.strokeOn || (head.strokeOn == null && head.stroke > 0)) name.style.webkitTextStroke = `1px ${head.sc || '#000'}`;
      const kind = document.createElement('small'); kind.textContent = st.items ? `ページ・${st.items.length}パーツ` : 'パーツ';
      pv.append(name, kind);
      // 名前の変更: double-click the name (or ✎), type, Enter
      const rename = () => {
        const inp = document.createElement('input'); inp.className = 'styrename'; inp.value = st.name; inp.maxLength = 40;
        name.replaceWith(inp); inp.focus(); inp.select();
        let done = false;
        const fin = ok => { if(done) return; done = true; const v = inp.value.trim(); if(ok && v && v !== st.name){ st.name = v; saveStyles(); styMsg(`名前を「${v}」に変えました。`); } renderStyles(); };
        inp.addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Enter'){ e.preventDefault(); fin(true); } else if(e.key === 'Escape'){ e.preventDefault(); fin(false); } });
        inp.addEventListener('blur', () => fin(true));
      };
      name.title = 'ダブルクリックで名前を変更'; name.addEventListener('dblclick', rename);
      const ed = document.createElement('button'); ed.type = 'button'; ed.className = 'styedit'; ed.textContent = '✎'; ed.title = '名前を変更'; ed.setAttribute('aria-label', '名前を変更'); ed.addEventListener('click', rename);
      pv.appendChild(ed);
      const btns = document.createElement('div'); btns.className = 'stybtns';
      const mk = (label, title, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn' + (cls ? ' ' + cls : ''); b.textContent = label; b.title = title; b.addEventListener('click', fn); btns.appendChild(b); };
      if(st.items){
        // 追加: keep what is on the spread and add the set on top (its groups get new ids) / 置換: swap everything for the set
        mk('追加', '今の装飾は残したまま、この一式を上に重ねて追加します', () => {
          const sfx = Date.now().toString(36), ids = new Map();
          const add = clone(st.items).map(t => { if(t.grp){ if(!ids.has(t.grp)) ids.set(t.grp, 'g' + sfx + ids.size); t.grp = ids.get(t.grp); } return t; });
          coverTexts.push(...add); tSel = coverTexts.length - add.length; tExtra = new Set(add.slice(1));
          tChipsKey = ''; tSync(); tChanged(); coverFontsReady(tPair).then(tDraw); styMsg(`「${st.name}」を追加しました。`);
        });
        mk('置換', 'この見開きの装飾を、この一式に置き換えます（今の装飾は消えます）', () => {
          coverTexts = clone(st.items); tSel = coverTexts.length ? 0 : -1; tExtra.clear();
          tChipsKey = ''; tSync(); tChanged(); coverFontsReady(tPair).then(tDraw); styMsg(`「${st.name}」に置き換えました。`);
        });
      } else {
        mk('追加', '保存した文字（内容・見た目・位置）を新しく追加します', () => {
          coverTexts.push(clone(st.item)); tSelect(coverTexts.length - 1); tChanged(); styMsg(`「${st.name}」を追加しました。`);
        });
        mk('適用', '選んでいる文字に見た目だけを当てはめます（文字の内容と位置はそのまま）', () => {
          const t = tCur(); if(!t){ styMsg('先に文字を選んでください。'); return; }
          STYLE_KEYS.forEach(key => { if(st.item[key] !== undefined) t[key] = clone(st.item[key]); });
          t.stShape = shapeOf(st.item); t.stLJ = ljOf(st.item); delete t.stJ;
          tSync(); tChanged(); styMsg(`「${st.name}」の見た目を当てはめました。`);
        });
      }
      mk('✕', 'このスタイルを削除', () => {
        const nm = document.createElement('b'); nm.textContent = `「${st.name}」`;
        askYesNo('マイスタイルを削除します', `${nm.outerHTML}を削除しますか？<br>削除すると元に戻せません。`, () => {
          const i = myStyles.indexOf(st); if(i >= 0){ myStyles.splice(i, 1); saveStyles(); renderStyles(); styMsg(`「${st.name}」を削除しました。`); }
        });
      }, 'stydel');
      row.append(hd, pv, btns); box.appendChild(row);
    });
  }
  $('tStySave').addEventListener('click', () => {
    const t = tCur(); if(!t || !hasBody(t)){ styMsg('保存する文字を選んでください。'); return; }
    const name = $('tStyName').value.trim() || labelOf(t).slice(0, 20) || 'スタイル';
    myStyles.unshift({ name, item: clone(t) });
    saveStyles().then(ok => { if(!ok){ myStyles.shift(); renderStyles(); styMsg('このブラウザでは保存できませんでした。'); return; } $('tStyName').value = ''; renderStyles(); styMsg(`「${name}」を保存しました。`); });
  });
  $('tSetSave').addEventListener('click', () => {
    const items = coverTexts.filter(hasBody);
    if(!items.length){ styMsg('保存する文字がありません。'); return; }
    const name = $('tStyName').value.trim() || `ページ一式 ${new Date().toLocaleDateString('ja-JP')}`;
    myStyles.unshift({ name, items: clone(items) });
    saveStyles().then(ok => { if(!ok){ myStyles.shift(); renderStyles(); styMsg('このブラウザでは保存できませんでした。'); return; } $('tStyName').value = ''; renderStyles(); styMsg(`「${name}」（${items.length}件）を保存しました。`); });
  });
  $('tStyExport').addEventListener('click', async () => {
    if(!myStyles.length){ styMsg('書き出すマイスタイルがありません。'); return; }
    const data = new Blob([JSON.stringify({ app: 'mihiraki-mystyles', version: 1, styles: myStyles }, null, 1)], { type: 'application/json' });
    try{
      const r = await saveBlob(data, `mystyles_${stamp()}.json`);
      styMsg(r === 'blocked' ? 'この表示ではファイルを保存できません。' : `マイスタイル${myStyles.length}件を書き出しました。`);
    }catch(e){ styMsg(e && e.code === 'declined' ? '書き出しをキャンセルしました。' : '書き出せませんでした。'); }
  });
  $('tStyImport').addEventListener('click', () => $('tStyFile').click());
  $('tStyFile').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if(!f) return;
    try{
      const o = JSON.parse(await f.text()), list = Array.isArray(o) ? o : o && o.styles;
      if(!Array.isArray(list)) throw new Error('format');
      const have = new Set(myStyles.map(x => JSON.stringify(x)));
      const add = list.filter(x => x && typeof x.name === 'string' && (x.item || Array.isArray(x.items)) && !have.has(JSON.stringify(x)));
      myStyles.push(...add); saveStyles(); renderStyles();
      add.forEach(x => (x.items || [x.item]).forEach(t => ensureFont(t).then(renderStyles)));
      styMsg(add.length ? `${add.length}件を読み込みました。` : '新しいマイスタイルはありませんでした（同じものは追加しません）。');
    }catch(err){ styMsg('読み込めませんでした。書き出したマイスタイルのファイルを選んでください。'); }
  });
  renderStyles();
  // マイスタイル: 装飾の画面を開くたびに閉じた状態から（必要なときだけ開く）
  $('tStyBox').open = false;

  if(Object.keys(decos).length) loadFontCss().then(() => coverFontsReady().then(() => { if(typeof flipCache !== 'undefined') flipCache.clear(); renderAll(); }));

