  // ---------- 書き出し先に Google フォト（JPG のときだけ） ----------
  // ツールが新しいアルバムを作って、書き出した JPG を入れる（Google の決まりで、もともとあるアルバムには入れられない）
  const GPAPI = 'https://photoslibrary.googleapis.com/v1';
  const GPSCOPE = 'https://www.googleapis.com/auth/photoslibrary.appendonly https://www.googleapis.com/auth/photoslibrary.readonly.appcreateddata';
  const GP = { tok: '', exp: 0, client: null, wait: null };
  // Google フォトのアルバムを開くリンクに、ツールでつないでいるアカウントを付ける
  // （ブラウザがいつも使っているアカウントが別だと、「写真にアクセスできません」→アカウント選び、と遠回りして待たされるため）
  const gpAcctUrl = url => { if(!url || !GD.email) return url; try{ const u = new URL(url); u.searchParams.set('authuser', GD.email); return u.toString(); }catch(e){ return url; } };
  const gpOn = () => WEB && !!PBM_WEB.clientId && !/YOUR_CLIENT_ID/.test(PBM_WEB.clientId);
  function gpToken(){   // 押したその場で呼ぶ（Google の小さな窓を開くため）
    if(GP.tok && GP.exp > Date.now() + 60000) return Promise.resolve(true);
    if(!(window.google && google.accounts && google.accounts.oauth2)) return Promise.resolve(false);
    if(!GP.client) GP.client = google.accounts.oauth2.initTokenClient({ client_id: PBM_WEB.clientId, scope: GPSCOPE,
      callback: r => { const d = GP.wait; GP.wait = null; if(r && r.access_token){ GP.tok = r.access_token; GP.exp = Date.now() + (Number(r.expires_in) || 3600) * 1000 - 60000; } d && d(!!(r && r.access_token)); },
      error_callback: () => { const d = GP.wait; GP.wait = null; d && d(false); } });
    return new Promise(res => { GP.wait = res; const o = { prompt: '' }; if(GD.email) o.login_hint = GD.email; GP.client.requestAccessToken(o); });
  }
  async function gpJson(path, body){
    const r = await fetch(GPAPI + path, body ? { method: 'POST', headers: { Authorization: 'Bearer ' + GP.tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { headers: { Authorization: 'Bearer ' + GP.tok } });
    if(!r.ok) throw new Error(`${path.split('?')[0]} ${r.status} ${(await r.text().catch(() => '')).slice(0, 160)}`);
    return r.json();
  }
  // 書き出し：書き出し先（Google フォトにつないでいるときだけ）・保存形式・ページの解像度を選んで書き出す
  //  保存形式と解像度は「作るものの設定」と同じもの（ここで変えると設定も変わる）。Google フォトのときは JPG だけで、BOOK の保存形式は変えない
  function gpAskDest(){
    let m = $('gpModal');
    if(!m){
      m = document.createElement('div'); m.className = 'modal'; m.id = 'gpModal'; m.hidden = true; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
      m.innerHTML = `<div class="sheet gpsheet"><h3>書き出し</h3>
        <div class="gpdest"><div class="gphd">書き出し先</div><label><input type="radio" name="gpd" value="local"><span>この端末</span></label>
        <label><input type="radio" name="gpd" value="photos"><span>${GPL}アルバム</span></label></div>
        <div class="gpalbum"><span id="gpTitleLbl">アルバム名</span><textarea id="gpTitle" rows="1" maxlength="500" autocomplete="off" spellcheck="false"></textarea></div>
        <div class="exrows"><div class="exrow"><label for="exFmt">保存形式</label><select id="exFmt"></select></div>
        <div class="exrow"><label for="exOut">ページの解像度</label><select id="exOut"></select></div>
        <div class="exrow" id="exIdxRow"><span>一覧を含める</span><button class="toggle" id="exIdx" type="button" role="switch" aria-checked="true" aria-label="一覧を含めるかどうか"><span class="knob"></span><span class="tl">ON</span></button></div></div>
        <div class="actions"><button type="button" class="qbtn keep" id="gpNo">キャンセル</button><button type="button" class="qbtn save" id="gpGo">書き出す</button></div></div>`;
      document.body.append(m);
      const fs = $('exFmt');
      const isPh = () => !m.querySelector('.gpdest').hidden && m.querySelector('input[name=gpd]:checked').value === 'photos';
      const sync = () => {
        const ph = isPh();
        $('gpTitleLbl').textContent = ph ? 'アルバム名' : 'ファイル名（ファイル名+連番で保存されます）';   // この端末ではファイル名、Google フォトではアルバム名（同じ欄を使う）
        fs.disabled = ph; fs.value = ph ? 'jpg' : m._fmt;
        const pdf = fs.value !== 'jpg'; $('exIdx').disabled = pdf; $('exIdxRow').classList.toggle('exdis', pdf);   // 一覧は JPG のときだけ（PDF には入らないので、グレーにして OFF の見た目）
        const on = m._idx && !pdf; $('exIdx').setAttribute('aria-checked', on ? 'true' : 'false'); $('exIdx').querySelector('.tl').textContent = on ? 'ON' : 'OFF';
      };
      $('exIdx').onclick = () => { m._idx = !m._idx; sync(); };
      m.addEventListener('change', e => { if(e.target === fs) m._fmt = fs.value; sync(); });
      const close = () => { m.hidden = true; };
      $('gpNo').onclick = close;
      m.addEventListener('keydown', e => { if(e.key === 'Escape') close(); });
      $('gpTitle').addEventListener('keydown', e => { if(e.key === 'Enter' && !e.isComposing) e.preventDefault(); });   // アルバム名は1行（折り返して見えるだけ）
      $('gpGo').onclick = () => {
        const ph = isPh();
        // 前回の選び方を覚える（書き出し先・一覧）。保存形式と解像度は、この書き出しだけ（設定は変えない）
        try{ if(gpOn()) localStorage.setItem('pbm-gpdest', ph ? 'photos' : 'local'); localStorage.setItem('pbm-exindex', m._idx ? '1' : '0'); }catch(e){}
        exIndexCur = m._idx;
        const title = $('gpTitle').value.replace(/\s*\n\s*/g, ' ').trim() || bookTitle();
        const ov = { fmt: ph ? 'jpg' : m._fmt, outH: +$('exOut').value, name: ph ? '' : fileSafe(title) };
        close();
        const run = () => {
          exOv = ov;
          confirmLow(allPairs().filter(pairReady), () => {
            if(!ph){ gpAlbumName(title); saveAllSpreads(); return; }
            gpAlbumName(title);
            gpToken().then(ok => { if(ok) gpStart(title); else { exOv = null; status('Google フォトにつながりませんでした。'); } });   // 押したその場で（Google の窓）
          }, () => { exOv = null; });
        };
        if(pvBlock(run, true)) return;   // 本物の写真がそろってから（そろうまでは設定のまま）
        run();
      };
      m._sync = sync;
    }
    exOv = null;   // 前の書き出しの選び方は持ち越さない（いつも「作るものの設定」から始める）
    m.querySelector('.gpdest').hidden = !gpOn();   // ファイル名（アルバム名）の欄は、ドライブにつないでいないときも出す
    let last = 'local'; try{ last = localStorage.getItem('pbm-gpdest') || 'local'; }catch(e){}
    m.querySelector(`input[value=${last}]`).checked = true;
    // 選択肢は設定と同じもの（解像度の書き方は仕上がりサイズで変わるので、開くたびに写す）
    $('exFmt').innerHTML = $('fmt').innerHTML; m._fmt = $('fmt').value;
    $('exOut').innerHTML = $('outH').innerHTML; $('exOut').value = $('outH').value;
    m._idx = exIndexCur;
    m._sync();
    $('gpTitle').value = gpAlbumName() || bookTitle();
    m.hidden = false; $('gpGo').focus();
  }
  // BOOK ごとに、前回入れたアルバム名を覚えておく（BOOK に一緒に保存するので、ドライブや BOOK ファイルを通して別の端末でも同じ名前から始まる）
  function gpAlbumName(set){
    if(set === undefined) return gpAlbumCur;
    if(set === gpAlbumCur) return;
    gpAlbumCur = set;   // 「変更あり」にはしない。次に BOOK を保存するときに一緒に保存される
  }
  function bookTitle(){ return (bookFile || '').replace(/\.pbmk$/i, '') || `PHOTO BOOK ${stamp()}`; }
  async function gpStart(title){
    // ツールが前に作った同じ名前のアルバムがあるときは、「追加」はしない（古いページと混ざるため）
    // 番号を付けた名前で新しく作るか、前のアルバムを開いて手で片付けるかを選ぶ（ツールから写真を消すことは Google の決まりでできない）
    const names = new Map();
    try{ gBusy('Google フォトに保存しています', '準備しています…', null);
      let tok = '';
      do{ const r = await gpJson('/albums?pageSize=50' + (tok ? '&pageToken=' + encodeURIComponent(tok) : '')); (r.albums || []).forEach(a => { if(!names.has(a.title)) names.set(a.title, a); }); tok = r.nextPageToken || ''; }while(tok);
    }catch(e){ console.warn(e); }
    gBusyOff();
    const empty = a => !(+a.mediaItemsCount > 0);
    let t = title;
    for(;;){
      const found = names.get(t);
      if(!found){ if(t !== title) gpAlbumName(t); saveAllSpreads({ title: t }); return; }
      if(empty(found)){ saveAllSpreads({ title: t, albumId: found.id, url: found.productUrl }); return; }   // 空のアルバムなら、そのまま入れる
      // 残りの枚数を確かめる（確かめられないときは 0 として進める）
      const left = async () => { try{ const a = await gpJson('/albums/' + encodeURIComponent(found.id)); return +a.mediaItemsCount || 0; }catch(e){ console.warn(e); return / 40[04] /.test(e && e.message || '') ? -1 : 0; } };   // -1：アルバムごと消された
      const r = await gpAskDup(t, found.productUrl, left, +found.mediaItemsCount || 0);
      if(!r){ exOv = null; return; }
      if(r.k === 'rename'){ t = r.name; continue; }   // 別の名前：その名前もあれば、もう一度聞く
      // 上書き：窓の中でアルバムを開き、空になったのを確かめてから入れる（gpAskDup）
      // Google フォトで空のアルバムごと消された（「空のアルバムを削除しますか？」で消した）ときは、同じ名前で作り直す
      saveAllSpreads(r.gone ? { title: t } : { title: t, albumId: found.id, url: found.productUrl }); return;
    }
  }
  // 同じ名前のアルバムがあるとき（Lightroom の「既に存在します」と同じ形）：名前はその場で直せる
  function gpAskDup(name, url, left, count){
    return new Promise(done => {
      let m = $('gpDup');
      if(!m){
        m = document.createElement('div'); m.className = 'modal'; m.id = 'gpDup'; m.hidden = true; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="sheet gpsheet"><h3>${GPL} 同一名のアルバムが存在します</h3><p class="gpname" id="gpDupCur"></p>
          <div class="gpcard" id="gpDupOverCard"><b>上書き</b><p id="gpDupNote"></p><div class="gprow"><button type="button" class="qbtn drop" id="gpDupOver">アルバムを開く</button></div></div>
          <div class="gpcard" id="gpDupAsCard"><b>別名で保存</b><textarea id="gpDupName" rows="2" maxlength="500" spellcheck="false"></textarea><div class="gprow"><button type="button" class="qbtn save" id="gpDupAs">別名で保存</button></div></div>
          <div class="actions"><button type="button" class="qbtn keep" id="gpDupNo">キャンセル</button></div></div>`;
        document.body.append(m);
        $('gpDupName').addEventListener('keydown', e => { if(e.key === 'Enter' && !e.isComposing) e.preventDefault(); });
      }
      const ta = $('gpDupName'), as = $('gpDupAs'), ov = $('gpDupOver'), note = $('gpDupNote'), asCard = $('gpDupAsCard'), clean = () => ta.value.replace(/\s*\n\s*/g, ' ').trim();
      $('gpDupCur').textContent = '「' + name + '」';
      ta.value = name; ta.readOnly = false; asCard.hidden = false; ov.disabled = false; ov.textContent = 'アルバムを開く'; ov.className = 'qbtn drop';
      note.innerHTML = (count ? `現在 <b>${count}枚</b> の写真があり、新しく保存する写真と重複します。<br>` : '前の写真が残っていると、新しく保存する写真と重複します。<br>') + GPL + ' アルバム内の写真を全て選択し、<br>⋮［ゴミ箱に移動］してください。';
      let opened = false;
      const sync = () => { const v = clean(); as.disabled = !v || v === name; };
      ta.oninput = sync; sync();
      const fin = r => { m.hidden = true; m.onkeydown = null; done(r); };
      $('gpDupNo').onclick = () => fin(null);
      // 上書き：その場でアルバムを開き、同じカードのボタンを［保存］に（窓はそのまま）
      ov.onclick = () => {
        if(opened){   // ［保存］：アルバムが空になったか確かめる。残っていれば、削除をお願いし直す
          ov.disabled = true; ov.textContent = '確認中…';
          left().then(n => {
            if(n <= 0) return fin({ k: 'over', gone: n < 0 });
            ov.disabled = false; ov.textContent = '保存';
            note.innerHTML = `まだ前の写真が <b>${n}枚</b> 残っています。<br>アルバム内の写真をすべて削除してから、［保存］を押してください。`;
          });
          return;
        }
        opened = true; if(url) window.open(gpAcctUrl(url), '_blank', 'noopener');
        ov.textContent = '保存'; ov.className = 'qbtn save';   // ［別名で保存］はそのまま残す（開いたあとで別名にしてもよい）
        note.textContent = '削除が完了したら、［保存］を押してください。';
      };
      as.onclick = () => { const v = clean(); if(v && v !== name) fin({ k: 'rename', name: v }); };
      m.onkeydown = e => { if(e.key === 'Escape') fin(null); };
      m.hidden = false; m.tabIndex = -1; m.focus({ preventScroll: true });
    });
  }
  // Google フォトに保存するときの［中止］。写真を送り終えてアルバムに収める前までなら止められる（アルバムもまだ作らないので、何も残らない）
  function gpCancelOn(){
    const cb = $('gBusyCancel'); cb.hidden = false; cb.disabled = false;
    cb.onclick = () => { exStop = true; gBusyOff(); toast('Google フォトへの保存を中止しました'); };
  }
  async function gpUpload(files, d){
    gBusy('Google フォトに保存しています', `Google フォトに送っています 1 / ${files.length}`, .5); gpCancelOn();
    try{
      let albumId = d.albumId, url = d.url;
      const items = [];
      for(let i = 0; i < files.length; i++){
        if(exStop) return;
        gBusy('', `Google フォトに送っています ${i + 1} / ${files.length}`, .5 + i / files.length * .48); gBusyImg(files[i].blob);
        let r;
        try{ r = await fetch(GPAPI + '/uploads', { method: 'POST', headers: { Authorization: 'Bearer ' + GP.tok, 'Content-Type': 'application/octet-stream', 'X-Goog-Upload-Content-Type': 'image/jpeg', 'X-Goog-Upload-Protocol': 'raw', 'X-Goog-Upload-File-Name': files[i].name }, body: files[i].blob }); }
        catch(e){ throw new Error('ブラウザから Google フォトに直接送れませんでした（' + (e && e.message || e) + '）'); }
        if(!r.ok) throw new Error('uploads ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 160));
        items.push({ description: '', simpleMediaItem: { uploadToken: await r.text(), fileName: files[i].name } });
      }
      if(exStop) return;
      // ここから先は止めない（アルバムに収めるのは数秒で終わる。途中で止めると、アルバムに一部だけ入ってしまう）
      $('gBusyCancel').hidden = true;
      gBusyImg(null); gBusy('', 'アルバムに収めています…', .99);
      if(!albumId){ const a = await gpJson('/albums', { album: { title: d.title } }); albumId = a.id; url = a.productUrl; }
      let ng = 0;
      for(let i = 0; i < items.length; i += 50){
        let r;
        try{ r = await gpJson('/mediaItems:batchCreate', { albumId, newMediaItems: items.slice(i, i + 50) }); }
        catch(e){
          if(!/ 40[04] /.test(e && e.message || '') || i) throw e;
          const a = await gpJson('/albums', { album: { title: d.title } }); albumId = a.id; url = a.productUrl;   // 途中でアルバムが消されていた
          r = await gpJson('/mediaItems:batchCreate', { albumId, newMediaItems: items.slice(i, i + 50) });
        }
        ng += (r.newMediaItemResults || []).filter(x => x.status && x.status.code).length;
      }
      gBusyOff();
      status(`${files.length - ng}枚を Google フォトのアルバム「${d.title}」に保存しました。` + (ng ? `${ng}枚は保存できませんでした。` : ''));
      if(url) askYesNo('Google フォトに保存しました', `<p>アルバム「${esc2(d.title)}」に ${files.length - ng}枚を入れました。</p>`, () => window.open(gpAcctUrl(url), '_blank', 'noopener'), 'Google フォトで開く', '閉じる');
    }catch(e){
      if(exStop) return;
      gBusyOff(); console.warn(e);
      status('Google フォトに保存できませんでした。' + (e && e.message ? '（' + e.message + '）' : ''));
      askYesNo('Google フォトに保存できませんでした', `<p style="word-break:break-all">${esc2(e && e.message || String(e))}</p>`, () => {}, '閉じる', '');
    }
  }
  // ---------- 写真を1枚ずつ書き出し: each photo as edited here (crop, zoom, rotation, tilt), one JPG per photo ----------
  // no gutter shadow or grid; cover text is included on the 写真集 cover; a one-photo spread comes out as the whole wide photo
  // does any 装飾 item reach this page (side 0 = left, 1 = right) of spread p?
  const measureCv = document.createElement('canvas').getContext('2d');
  function decoOnPage(p, side){
    if(sample || wide.has(p)) return false;
    const list = decoOf(p).filter(shown); if(!list.length) return false;
    const H = 1000, W = H * 2 * (cropOn() ? pageRatio(p) : 2/3), seam = .5;
    return list.some(t => {
      if(t.spill === false) return (t.x < seam ? 0 : 1) === side;   // stays on its own page
      const L = textLayout(measureCv, t, H), a = (t.rot || 0) * Math.PI / 180;
      const w = L.w * (t.sx || 100) / 100, h = L.h * (t.sy || 100) / 100;
      const hw = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2 / W;
      const l = t.x - hw, r = t.x + hw;
      return side === 0 ? l < seam && r > 0 : r > seam && l < 1;
    });
  }
  function singleList(){
    if(sample) return [];
    const out = [];
    allPairs().forEach(p => [p*2, p*2+1].forEach(i => {
      // 表紙の裏・裏表紙の裏 have no photo, but text / logos on them are written out too
      if(isLocked(i) && !((isInside(i) || isTobira(i)) && decoOnPage(p, i % 2))) return;
      if(!slots[i] && !decoOnPage(p, i % 2) && !blankSet.has(i)) return;   // no photo: only when its text / logos reach this page (or it is a blank page on purpose)
      if(i % 2 === 1 && wide.has(p)) return;          // hidden while its spread shows one wide photo
      out.push(i);
    }));
    return out;
  }
  async function renderSingle(i){
    const P = params(), p = i >> 1;
    if(booklet && backOff()) P.q = 1;   // Photoback 入稿用は常に画質 100%
    // 写真集の表紙・裏表紙に文字があるときは、文字ごと（その写真のページ部分を）切り出す
    if(hasDeco(p) || !slots[i]){   // 文字のあるページ・わざと空白にしたページは、見開きを作って片側を切り出す
      await coverFontsReady(p);
      const cv = document.createElement('canvas');
      exporting = pageExport = true; let g; try{ g = compose(p, cv, 0); } finally { exporting = pageExport = false; }
      if(wide.has(p)) return new Promise(res => cv.toBlob(res, 'image/jpeg', P.q));
      const x = i % 2 === 0 ? 0 : g.wa + g.gapPx, w = i % 2 === 0 ? g.wa : g.wb;
      const c = document.createElement('canvas'); c.width = w; c.height = g.H;
      c.getContext('2d').drawImage(cv, x, 0, w, g.H, 0, 0, w, g.H);
      return new Promise(res => c.toBlob(res, 'image/jpeg', P.q));
    }
    const it = slots[i], src = srcOf(it), r = cropRect(it);
    const H = P.outH || Math.round(r[3]), W = Math.max(1, Math.round(r[2] * H / r[3]));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    drawCropped(g, src, r, 0, 0, W, H);
    return new Promise(res => c.toBlob(res, 'image/jpeg', P.q));
  }
  const isInside = i => booklet && (i === 0 || i === bodyLen() - 1);
  const singleSpecial = i => booklet && (i >= bodyLen() || isInside(i) || isTobira(i));
  // 1枚ずつのファイル名：本の並び順の連番。表紙は 0、裏表紙は最後の番号（cover などの名前は付けない）
  function singleOrder(list){
    const front = booklet ? list.filter(i => i === slots.length - 1) : [], back = booklet ? list.filter(i => i === slots.length - 2) : [];
    return [...front, ...list.filter(i => !front.includes(i) && !back.includes(i)), ...back];
  }
  function singleName(st, i, n){
    // Photoback (扉・奥付つき): name each file by its Photoback page number, so it goes straight into that page
    if(tobiraLayout){
      const w = Math.max(2, String(bodyLen()).length), pn = k => 'p' + String(k).padStart(w, '0');
      if(i === slots.length - 1) return `${st}_${pn(0)}.jpg`;                 // 表紙
      if(i === slots.length - 2) return `${st}_${pn(bodyLen())}.jpg`;         // 裏表紙：最後の番号
      return `${st}_${isTobira(i) ? pn(i) + (i === 1 ? '_tobira' : '_okuzuke') : pn(i)}.jpg`;
    }
    return `${st}_${String(n).padStart(3, '0')}.jpg`;
  }
  async function saveSingles(){
    const list = singleList();
    if(!list.length) return;
    let toDir;
    try{ toDir = await ensureDir(); }catch(e){ status('保存しませんでした。フォルダを選んだあと「このサイトにファイルの編集を許可しますか？」で「許可する」を押すと保存できます。'); return; }
    const st = stamp(), files = [], t0 = new Date();
    const order = singleOrder(list), hasFront = booklet && order[0] === slots.length - 1;
    exStart(`写真を準備しています 1 / ${list.length}`); await exPaint();
    for(let n = 0; n < order.length; n++){
      const i = order[n];
      gBusy('', `写真を準備しています ${files.length + 1} / ${list.length}`, files.length / list.length);
      const blob = await renderSingle(i);
      if(exStop) return;   // ［中止］
      if(!blob){ gBusyOff(); status('書き出しに失敗しました。ページの解像度を下げてください。'); return; }
      gBusyImg(blob);
      files.push({ name: singleName(st, i, hasFront ? n : n + 1), blob: await withExif(blob, exifAt(t0, files.length)) });
    }
    gBusyOff();
    if(toDir){
      try{
        for(const f of files){
          const fh = await saveDir.getFileHandle(f.name, { create: true });
          const w = await fh.createWritable(); await w.write(f.blob); await w.close();
        }
        status(`${files.length}枚を1枚ずつ「${saveDir.name}」に保存しました。`);
        return;
      }catch(e){ console.warn(e); status(`フォルダに書き込めませんでした（${e && e.name || 'Error'}）。ZIP にまとめて保存します…`); await new Promise(r => setTimeout(r, 1200)); }
    }
    if(await shareImages(files)) return;
    status('ZIP にまとめています…');
    const zip = await makeZip(files), zname = `photos_${st}.zip`;
    try{
      const r = await saveBlob(zip, zname);
      if(r === 'blocked'){ status('この表示では直接保存できません。'); return; }
      status(`${files.length}枚を1つの ZIP（${zname}）にまとめて保存しました。`);
    }catch(e){
      if(e && e.code === 'declined') status('保存をキャンセルしました。');
      else if(e && e.code === 'rate_limited') status('保存の確認画面が開いています。閉じてから押してください。');
      else status('保存できませんでした。');
    }
  }
  // 1ページだけを、JPG 1枚で書き出す（表紙も各ページも。保存形式が PDF でも JPG。絵とファイル名は「1枚ずつ書き出し」と同じ）
  async function saveOnePage(i){
    if(!singleList().includes(i)) return;
    const p = i >> 1, what = slotLabel(i), order = singleOrder(singleList()), hasFront = booklet && order[0] === slots.length - 1, k = order.indexOf(i);
    const st = stamp(), t0 = new Date();
    exStop = false; exOn = true;
    const showT = setTimeout(() => { if(exOn && !exStop) exStart(what + 'を準備しています', null); }, 1000);   // 1秒たっても終わらないときだけ窓を出す
    const off = () => { clearTimeout(showT); gBusyOff(); };
    const raw = await renderSingle(i);
    if(exStop){ clearTimeout(showT); return; }   // ［中止］
    off();
    if(!raw){ status(what + 'の書き出しに失敗しました。ページの解像度を下げてください。'); return; }
    const blob = await withExif(raw, exifAt(t0, 0)), filename = singleName(st, i, hasFront ? k : k + 1);
    if(downloads){
      try{ await downloads.save({ filename, data: blob }); }
      catch(e){
        if(e && e.code === 'declined'){ status(what + 'の保存をキャンセルしました。'); return; }
        if(e && e.code === 'too_large'){ status('ファイルが大きすぎます。ページの解像度を下げてください。'); return; }
        if(e && e.code === 'rate_limited'){ status('保存の確認画面が開いています。閉じてから押してください。'); return; }
        showFallback(p, raw);
      }
    } else if(inArtifact){
      showFallback(p, raw);
    } else if(await shareImages([{ blob, name: filename }])){
      return;   // iPhone・iPad：「写真に保存」から写真アプリへ
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    status(what + 'を書き出しました。' + (!downloads && !inArtifact ? 'ダウンロードフォルダを確認してください。' : ''));
  }
  saveOnePage = exRun(saveOnePage, '1ページ');
  $('saveSingles').addEventListener('click', () => confirmLow(allPairs(), saveSingles));
  $('fmt').addEventListener('change', () => { updateGlobal(); syncSummary(); });

