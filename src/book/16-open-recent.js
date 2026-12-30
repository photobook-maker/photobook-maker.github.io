  // ---------- BOOKファイル（.pbmk）を開く ----------
  const isProjectFile = f => f && /\.pbm[kc]$/i.test(f.name || '');
  async function openProjectFile(file, handle){
    if(/\.pbmc$/i.test(file.name || '')){ clgReady(() => window.PBMCollage.file(file, handle)); return; }
    const go = async () => {
      status('BOOKファイルを開いています…');
      let Z, P;
      if(!file.size){ status('このBOOKファイルは中身が空です。保存の途中で止まってしまったファイルのようです。「続きから作る」に一時保存が残っていれば、そこから開いてもう一度保存してください。'); return; }
      try{ Z = await readZip(file); P = JSON.parse(new TextDecoder().decode(Z['project.json'])); if(!P || P.app !== 'PHOTO BOOK MAKER') throw 0; }
      catch(e){ status('BOOKファイルを開けませんでした。PHOTO BOOK MAKER で保存した .pbmk ファイルを選んでください。'); return; }
      const zp = uid => (P.photos && P.photos[uid]) || 'photos/' + uid;
      const { missing, fromBrowser, nf, forked } = await finishOpen(P, async uid => Z[zp(uid)] ? new Blob([Z[zp(uid)]]) : null,
        { name: file.name, handle, fileAt: P.savedAt || file.lastModified || 0, fonts: () => installProjectFonts(P, Z) });
      if(missing){
        status(`BOOKファイルを開きました。写真（${missing}枚）は、入っていたフォルダを選ぶと戻ります。`);
        askYesNo('写真の入ったフォルダを選びますか？', `<p>このBOOKファイルには、写真が入っていません。${fromBrowser ? `<br>このブラウザに残っていた${fromBrowser}枚は、自動で戻しました。` : ''}<br>残りの写真（${missing}枚）が入ったフォルダを選ぶと、同じ名前の写真を探して、元の場所に戻します。</p><p style="font-size:12px;color:var(--muted)">ブラウザは、パソコンの中の写真を勝手に開けない決まりなので、このひと手間だけお願いします。<br>写真が別々のフォルダにあるときは、まとめて入っている上のフォルダを選んでください（中のフォルダも探します）。<br>見つからない写真は、見開きの「⚠ 見つかりません」をクリックして1枚ずつ選べます。</p>`, () => $('dirRelink').click());
      } else status(`BOOKファイル「${file.name}」を開きました。続きから編集できます。` + (fromBrowser ? `写真は、このブラウザに残っていたものを使いました。` : '') + (nf ? `フォント${nf}件も読み込みました。` : '') + (forked ? 'このブラウザに残っていた、より新しい版は「続きから作る」にそのまま残しています。' : ''));
    };
    if(hasWork()) askYesNo('BOOKファイルを開きますか？', '<p>編集中のBOOKは、この画面から消えます。<br>（自動保存されているので、最初の画面の「続きから作る」から戻せます）</p>', go);
    else go();
  }
  // 開いたBOOKを画面に戻す（BOOKファイルとGoogle ドライブで共通）
  async function finishOpen(P, getBlob, o){
    window.scrollTo(0, 0);   // BOOKを開いたら、いちばん上（表紙）から
    // ブラウザに同じ作品のもっと新しい版があるときは、上書きせず別の作品として開く
    let forked = false, base = 0;
    try{ const w = await idbReq((await IDB()).transaction('works').objectStore('works').get(P.id)); if(w && w.savedAt > (P.savedAt || 0) + 1000 && sigOf(w.project) !== sigOf(P)){ P.id = newId(); forked = true; } else if(w) base = w.savedAt; }catch(e){}
    const nf = o.fonts ? await o.fonts() : 0;
    restoring = true;
    let missing = 0, fromBrowser = 0;
    // 写真が入っていなくても、このブラウザに一時保存されている同じ写真があれば、それを使う
    const fromIdb = async uid => { try{ const b = await idbReq((await IDB()).transaction('photos').objectStore('photos').get(uid)); if(b){ savedUids.add(uid); fromBrowser++; } return b || null; }catch(e){ return null; } };
    try{ missing = await restoreProject(P, async uid => { let b = null; try{ b = await getBlob(uid); }catch(e){ b = null; } return b || await fromIdb(uid); }); }
    finally{ restoring = false; }
    fileHandle = o.handle || null; autoOn = false; autoAt = ''; fileAt = o.fileAt || 0; fileAtAuto = false;
    if(!$('startModal').hidden) stClose();
    baseSavedAt = base; markDirty(); bookFile = o.name; if(fileHandle && fileHandle.drive) autoArm(); syncAutoUI(); { const P1 = buildProject(); fileSig = sigOf(P1); fileSnap = { project: P1, thumb: workThumb() }; }
    return { missing, fromBrowser, nf, forked };
  }
  // BOOKファイルを選ぶ：Chrome・Edge は「BOOKファイル（.pbmk）」と名前の付いた窓で、それ以外はふつうのファイル選択で
  async function pickBookFile(){
    if(window.showOpenFilePicker && !inArtifact){
      try{ const [h] = await showOpenFilePicker({ types: [{ description: 'PHOTO BOOK MAKER のファイル', accept: { 'application/x-photo-book-maker': ['.pbmk', '.pbmc'] } }], excludeAcceptAllOption: true }); if(h) openProjectFile(await h.getFile(), h); }
      catch(e){ if(!(e && e.name === 'AbortError')) $('workFile').click(); }
    } else $('workFile').click();
  }
  $('workOpen').addEventListener('click', () => WD() ? openDriveModal() : pickBookFile());
  $('workFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if(f) openProjectFile(f); });
  // 写真の選び直し：名前が同じものは元の場所へ、残りは見つからない場所に順番に
  $('fileRelink').addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; relinkFiles(fs, true); });
  $('dirRelink').addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; relinkFiles(fs, false); });
  async function relinkFiles(all, fillByOrder){
    const files = all.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|gif)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name, 'ja', { numeric: true }));
    if(!files.length){ status('写真が見つかりませんでした。'); return; }
    const want = lost.map((g, i) => g ? i : -1).filter(i => i >= 0);
    const byName = new Map(); want.forEach(i => { const n = lost[i].name; if(!byName.has(n)) byName.set(n, []); byName.get(n).push(i); });
    const rest = [], plan = [];
    files.forEach(f => { const a = byName.get(f.name); if(a && a.length) plan.push([a.shift(), f]); else rest.push(f); });
    const left = want.filter(i => !plan.some(([j]) => j === i));
    let byOrder = 0; if(fillByOrder) rest.forEach(f => { const i = left.shift(); if(i != null){ plan.push([i, f]); byOrder++; } });
    const named = plan.length - byOrder;
    await Promise.all(plan.map(async ([i, f]) => { try{ const it = await loadFile(f); applyGhost(i, it); release(i); slots[i] = it; renderSlot(i); }catch(err){} }));
    allPairs().forEach(p => renderPair(p)); renderAll();
    const still = lost.filter(Boolean).length;
    status((plan.length ? `写真を${plan.length}枚戻しました。` : '同じ名前の写真が見つかりませんでした。') + (still ? `まだ見つからない写真が${still}枚あります。「⚠ 見つかりません」をクリックして選べます。` : ''));
    // 写真をいくつかのフォルダから持ってきていたときは、続けて別のフォルダも選べる
    if(still && !fillByOrder) askYesNo('別のフォルダも選びますか？', `<p>${plan.length ? `${plan.length}枚を戻しました。` : 'このフォルダには、同じ名前の写真がありませんでした。'}<br>まだ見つからない写真が${still}枚あります。<br>ほかのフォルダから持ってきた写真なら、そのフォルダを選んでください。</p><p style="font-size:12px;color:var(--muted)">見つからない写真：${lost.filter(Boolean).slice(0, 5).map(g => g.name.replace(/[<>&]/g, '')).join('、')}${still > 5 ? ` ほか${still - 5}枚` : ''}</p>`, () => $('dirRelink').click());
  }

  // ---------- 最初の画面：続きから作る（最近の作業） ----------
  // ドライブに保存済み（変更なし）の控えは、本とコラージュを合わせて 1GB まで。超えた分は古いものから消す（ドライブから受け取り直せる）。
  // いちばん新しい1件は残す。保存していない作業と、開いている作業は対象にしない
  const COPY_MAX = 1e9;
  async function capCopies(){
    try{
      const d = await IDB(), st = () => d.transaction('photos').objectStore('photos');
      const [keys, blobs] = await Promise.all([idbReq(st().getAllKeys()), idbReq(st().getAll())]);
      const size = new Map(keys.map((k, i) => [k, blobs[i] && blobs[i].size || 0]));
      const list = (await worksAll()).filter(w => w.id !== workId && w.fileState === 'synced' && w.handle && w.handle.drive).map(w => {
        const used = new Set(); [w.project, w.fileSnap && w.fileSnap.project].forEach(pj => pj && (pj.slots || []).forEach(s => s && used.add(s.uid)));
        return { t: w.savedAt, size: [...used].reduce((a, u) => a + (size.get(u) || 0), 0), drop: () => deleteWork(w.id) };
      });
      if(window.PBMCollage) list.push(...await window.PBMCollage.copies());
      let sum = 0; const sorted = list.sort((a, b) => b.t - a.t);
      for(const [i, x] of sorted.entries()){ sum += x.size; if(i && sum > COPY_MAX) await x.drop(); }
    }catch(e){ console.warn(e); }
  }
  async function renderRecent(){
    await capCopies();
    let list = [];
    try{ list = await worksAll(); }catch(e){ list = []; }
    // Web版で Google ドライブにつないでいるとき：ドライブに保存済み（変更なし）のBOOKは上の段だけに。ここは「まだ保存していない作業」
    const driveMode = WEB && (gValid() || !!GD.email);
    // ドライブに保存済み（変更なし）は上の段だけに。パソコンに保存したBOOKと、まだ保存していない作業はこちら
    if(!driveMode) reportBookCount(list.filter(w => w.bookFile).length, 'この端末');
    if(driveMode) list = list.filter(w => !(w.fileState === 'synced' && w.handle && w.handle.drive));
    $('stRecentTitle').textContent = driveMode ? 'この端末' : '続きから作る';
    $('stRecentSub').textContent = driveMode ? '保存したBOOKと、まだ保存していない作業（最近の8件まで）' : 'このブラウザに一時保存（最近の8件まで）';
    $('stRecentNote').textContent = driveMode ? 'Google ドライブに保存すると、上の段に移ります。' + (MOBILE ? '' : `ここにないBOOKは「${DEVN}のファイルを開く」から開けます。`) : '一時保存なので、消えることがあります。大切なBOOKは「BOOKを保存」でファイルにしておくと安心です。';
    const box = $('stRecent'), row = $('stRecentList');
    const clg = window.PBMCollage ? await window.PBMCollage.recent() : [];   // コラージュも同じ段に並べる
    if(list.length) photosBytes().then(b => { $('stRecentSize').textContent = b ? `・写真 約${b >= 1e9 ? (b / 1e9).toFixed(1) + 'GB' : Math.max(1, Math.round(b / 1e6)) + 'MB'}` : ''; });
    // アーカイブから「一覧に戻す」したパソコンのBOOKファイル（目録だけ。押すとファイルをそのまま開く）
    const idx = (await arcAll()).filter(a => a.shown);
    box.hidden = !(list.length + idx.length + clg.length); row.innerHTML = '';
    if(WEB) renderDriveStart();
    syncLocArcLink();
    const z = n => String(n).padStart(2, '0');
    list.forEach(w => {
      const d = new Date(w.savedAt), card = document.createElement('div'); card.dataset.t = w.savedAt;
      card.className = 'strcard ' + (KIND_CLS[w.kind] || 'c1'); card.dataset.aid = 'w:' + w.id; if(w.handle && w.handle.drive && w.handle.folderId){ card.dataset.fid = w.handle.folderId; card.dataset.wid = w.id; card.dataset.at = w.savedAt; }
      const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      card.innerHTML = `<div class="strkind"><i class="strdot"></i>${esc(KIND_NAME[w.kind] || 'BOOK')}</div><button type="button" class="strthumb" aria-label="続きから編集する">${w.thumb ? `<img src="${w.thumb}" alt="">` : '<span class="strnoimg">写真なし</span>'}</button>`
        + `<div class="strmeta">${w.bookFile ? `<small class="strfname" title="${esc(w.bookFile)}">${srcIcon(!!(w.handle && w.handle.drive))}${esc(w.bookFile.replace(/\.pbmk$/i, '')).replace(/_/g, '_<wbr>')}</small>` : '<small class="strfile">一時保存</small>'}<small>${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}${w.bookFile ? ' 保存' : ''}</small><small>${w.pages}P・写真${w.photos}枚・${((w.project.settings || {}).fmt || 'jpg').toUpperCase()}</small>${w.fileState && w.bookFile ? `<small class="strfile${w.fileState === 'synced' ? ' ok' : ''}" title="${esc(w.bookFile || '')}">${w.fileState === 'synced' ? (WEB ? '✓ 保存済み' : '✓ BOOKに保存済み') : (w.handle && w.handle.drive ? 'Google ドライブに保存後、変更あり' : (WEB ? '保存後、変更あり' : 'BOOKに保存後、変更あり'))}</small>` : ''}</div>`
        + `<button type="button" class="stredit">✎ 続きから編集</button><button type="button" class="strdel" title="このBOOKを削除" aria-label="このBOOKを削除">×</button>`;
      const open = async () => {
        try{ await openWork(w.id); stClose(); }catch(e){ status('このBOOKを開けませんでした。'); }
      };
      card.querySelector('.strthumb').addEventListener('click', open);
      card.querySelector('.stredit').addEventListener('click', open);
      card.querySelector('.strdel').addEventListener('click', () => askLocalRemove(w, d));
      if(w.bookFile) card.title = w.bookFile.replace(/\.pbmk$/i, '');   // カードにカーソルを乗せると、BOOKの名前を全部出す（名前が長くて省略されていても読めるように）
      row.appendChild(card);
    });
    clg.forEach(c => row.insertBefore(c, [...row.children].find(o => +o.dataset.t < +c.dataset.t) || null));   // 新しい順
    idx.forEach(a => row.appendChild(locArcCard(a, renderRecent, true)));
    arcSortable(row, false, 'pbm-recentorder', true);
    // ドライブにつながっているとき：ドライブの作品の控えは、一覧が届くまで出さない（一瞬出て消えるのを防ぐ）
    if(WEB && gValid()){
      row.querySelectorAll('.strcard[data-cfid],.strcard[data-fid]').forEach(c => { c.hidden = true; c.dataset.wait = '1'; });
      if(!row.querySelector('.strcard:not([hidden])')) box.hidden = true;
    }
  }
  // 2択の窓（ドライブのカードの × と同じ形）：上の選択肢 a、下の選択肢 b（赤。null なら出さない）
  const nounOf = f => ['cbook', 'collage'].includes(((f && f.appProperties) || {}).pbm) ? 'コラージュ' : 'BOOK';
  const delTitle = noun => { const h = $('bookDelModal').querySelector('h3'); if(h) h.textContent = `この${noun}をどうしますか？`; };
  function askChoice2(name, a, b, noun){
    delTitle(noun || 'BOOK');
    const m = $('bookDelModal'), A = $('bookDelHide'), B = $('bookDelTrash'), keep = [A.innerHTML, B.innerHTML, B.hidden];
    $('bookDelName').textContent = `「${name}」`;
    A.innerHTML = a.html; B.hidden = !b; if(b) B.innerHTML = b.html;
    m.hidden = false; $('bookDelCancel').focus();
    const close = () => { m.hidden = true; [A.innerHTML, B.innerHTML, B.hidden] = keep; A.onclick = B.onclick = $('bookDelCancel').onclick = null; document.removeEventListener('keydown', esc1); };
    const esc1 = e => { if(e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc1);
    $('bookDelCancel').onclick = close;
    A.onclick = () => { close(); a.go(); };
    if(b) B.onclick = () => { close(); b.go(); };
  }
  const escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pbmkName = n => /\.pbmk$/i.test(n) ? n : n + '.pbmk';
  // アーカイブのカード：BOOKの保存場所の印（ドライブ＝ドライブのアイコン、パソコン＝パソコンの絵）
  function srcIcon(drive){ return drive ? '<img class="strsrc" src="https://www.gstatic.com/images/branding/productlogos/drive_2026/v2/web-64dp/logo_drive_2026_color_2x_web_64dp.png" alt="Google ドライブ" title="Google ドライブに保存">' : '<svg class="strsrc" viewBox="0 0 16 16" role="img" aria-label="パソコン"><title>パソコンに保存</title><path d="M3.2 3.8h9.6v6.9H3.2z"/><path d="M1.5 12.6h13"/></svg>'; }
  // パソコンのBOOKファイルを消す（Chrome・Edge のみ。元に戻せないので確認してから）
  function removeLocalFile(h, name, after){
    askYesNo('［PC］から削除します', `<p><b>「${escH(name)}」</b>を、［PC］から削除します。</p><p class="warnsub">ゴミ箱には入らず、すぐに完全に消えるので元に戻せません。</p>`, async () => {
      try{
        if(h.requestPermission && (await h.requestPermission({ mode: 'readwrite' })) !== 'granted') throw Object.assign(new Error('perm'), { name: 'NotAllowedError' });
        await h.remove();
      }catch(e){
        // ファイルがもうない（パソコンで動かした・消した）：消したいものはもうないので、一覧からも外して終わり
        if(e && e.name === 'NotFoundError'){ if(fileHandle === h){ fileHandle = null; autoOn = false; syncAutoUI(); } await after(); status(`「${name}」は、もうパソコンにありませんでした（移動したか削除済み）。一覧から外しました。`); return; }
        // 許可されなかった・ほかの理由で消せない：カードだけでも外せるようにする（ファイルはパソコンに残る）
        const why = e && e.name === 'NotAllowedError' ? 'ファイルの使用が許可されませんでした。' : `削除できませんでした（${escH(String(e && (e.name || e.message) || ''))}）。`;
        setTimeout(() => askYesNo('BOOKファイルを削除できませんでした', `<p>${why}<br>カードだけを一覧から外すこともできます（ファイルはパソコンに残ります）。</p>`, async () => { if(fileHandle === h){ fileHandle = null; autoOn = false; syncAutoUI(); } await after(); status(`「${name}」を一覧から外しました。`); }, '一覧から外す', '閉じる'), 0);
        return;
      }
      if(fileHandle === h){ fileHandle = null; autoOn = false; syncAutoUI(); }
      track('book_remove', { remove_action: '削除', remove_place: 'パソコン' }); await after(); status(`「${name}」を削除しました。`);
    }, 'このBOOKを削除', 'キャンセル');
    $('pagesModal').classList.add('warn');
  }

  // ---------- この端末のアーカイブ（パソコンのBOOKファイルの目録） ----------
  // 写真のコピーは持たず、サムネイル・名前・ページ数と「パソコンのどのファイルか」だけを覚える（Chrome・Edge）。BOOKファイルはパソコンのまま
  const ARC = (() => { let p = null; return () => p || (p = new Promise((res, rej) => {
    try{ const r = indexedDB.open('pbm-archive', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('books', { keyPath: 'id' });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }catch(e){ rej(e); } })); })();
  async function arcAll(){ try{ const d = await ARC(); return (await idbReq(d.transaction('books').objectStore('books').getAll())).sort((x, y) => y.at - x.at); }catch(e){ return []; } }
  async function arcPut(rec){ const d = await ARC(), tx = d.transaction('books', 'readwrite'); tx.objectStore('books').put(rec); await txDone(tx); }
  async function arcDel(id){ try{ const d = await ARC(), tx = d.transaction('books', 'readwrite'); tx.objectStore('books').delete(id); await txDone(tx); }catch(e){} }
  // 最初の画面の「アーカイブ（〇冊）」：ドライブの分とこの端末の分を合わせて1つ（パソコンのファイルを開くの左）
  //  ドライブにつないでいれば、ドライブの「アーカイブ」の窓に両方を並べる。つないでいなければ、この端末の分だけの窓
  let locArcN = 0, arcDriveN = 0;
  const arcDriveOn = () => { try{ return WEB && (gValid() || !!GD.email); }catch(e){ return false; } };   // 起動直後（ドライブの準備前）は、つないでいない扱い
  const arcHidden = async () => (await arcAll()).filter(a => !a.shown);   // アーカイブの窓に出す分（「一覧に戻す」したものは除く）
  async function syncLocArcLink(){ locArcN = (await arcHidden()).length; syncArcLinks(); }
  function syncArcLinks(){
    let b = $('stArcLink');
    if(!b){ b = document.createElement('button'); b.type = 'button'; b.className = 'stkeep ghidlink'; b.id = 'stArcLink'; $('stOpenFile').before(b);
      b.addEventListener('click', () => { if(arcDriveOn()){ GD.showHid = true; openDriveModal(); } else openLocArc(); }); }
    const n = locArcN + (arcDriveOn() ? arcDriveN : 0);
    b.hidden = !n; b.textContent = `アーカイブ（${n}冊）`;
  }
  // パソコンのBOOKファイルの目録カード。listed：「この端末」の一覧に出す（× でアーカイブ）／ なし：アーカイブの窓（一覧に戻す・× で外す）
  //  refresh：戻した・外した・消したあとに描き直す
  function locArcCard(a, refresh, listed){
    const d = new Date(a.savedAt || a.at), card = document.createElement('div'), name = pbmkName(a.bookFile || 'BOOK'), z = n => String(n).padStart(2, '0');
    card.className = 'strcard ' + (KIND_CLS[a.kind] || 'c1'); card.dataset.aid = 'l:' + a.id;
    card.innerHTML = `<div class="strkind"><i class="strdot"></i>${escH(KIND_NAME[a.kind] || 'BOOK')}</div><button type="button" class="strthumb" aria-label="続きから編集する">${a.thumb ? `<img src="${a.thumb}" alt="">` : '<span class="strnoimg">写真なし</span>'}</button>`
      + `<div class="strmeta"><small class="strfname" title="${escH(name)}">${srcIcon(false)}${escH(name.replace(/\.pbmk$/i, '')).replace(/_/g, '_<wbr>')}</small><small>${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())} 保存</small><small>${a.pages || '?'}P・写真${a.photos || 0}枚・${(a.fmt || 'jpg').toUpperCase()}</small></div>`
      + `<button type="button" class="stredit">✎ 続きから編集</button><button type="button" class="strdel" title="${listed ? 'アーカイブ・削除' : '一覧に戻す・削除'}" aria-label="${listed ? 'アーカイブ・削除' : '一覧に戻す・削除'}">×</button>`;
    const open = () => openArchived(a, name);
    card.title = name.replace(/\.pbmk$/i, '');   // カードにカーソルを乗せると、BOOKの名前を全部出す
    card.querySelector('.strthumb').addEventListener('click', open);
    card.querySelector('.stredit').addEventListener('click', open);
    const flip = async shown => { try{ await arcPut(Object.assign({}, a, { shown })); }catch(e){ status(shown ? '戻せませんでした。' : 'アーカイブできませんでした。'); return false; } await syncLocArcLink(); return true; };
    const backToList = async () => { if(!(await flip(true))) return; track('book_remove', { remove_action: '一覧に戻す', remove_place: 'パソコン' }); status(`「${name}」を一覧に戻しました。`); refresh(); renderRecent(); };
    const gone = async () => { await arcDel(a.id); await syncLocArcLink(); refresh(); };
    const del = a.handle && typeof a.handle.remove === 'function' ? { html: '<b>全て削除する</b><small>パソコンのBOOKファイルも削除します。元に戻せません。</small><span class="sdgo del">削除</span>', go: () => removeLocalFile(a.handle, name, gone) } : null;
    // 一覧のカード：アーカイブする／全て削除する。アーカイブの窓のカード：ドライブのアーカイブと同じく、× は削除だけ（確認の窓）
    card.querySelector('.strdel').addEventListener('click', () => {
      if(listed) askChoice2(name, { html: '<b>アーカイブする</b><small>一覧には出さず、しまっておきます。パソコンのBOOKファイルはそのまま残り、最初の画面の「アーカイブ」から、いつでも開けます。</small><span class="sdgo sub">アーカイブ</span>', go: async () => { if(await flip(false)){ status(`「${name}」をアーカイブしました。`); refresh(); } } }, del);
      // アーカイブの窓：「一覧に戻す」か、削除（BOOKファイルを消せないときは「アーカイブから外す」）を選ぶ
      else askChoice2(name, { html: '<b>一覧に戻す</b><small>最初の画面の一覧に戻して、続きから編集できるようにします。</small><span class="sdgo sub">一覧に戻す</span>', go: backToList }, del || { html: '<b>アーカイブから外す</b><small>パソコンのBOOKファイルは残ります（このブラウザからは削除できません）。</small><span class="sdgo del">外す</span>', go: async () => { await gone(); status(`「${name}」をアーカイブから外しました。`); } });
    });
    return card;
  }
  // アーカイブの窓：カードをつまんで並べ替える（並びはこの端末に覚える）。マウスは掴んで動かす／タッチは長押しして動かす
  const ARC_ORDER_KEY = 'pbm-arcorder';
  let arcEat = false;
  //  key：並びを覚える場所（段ごと）／ front：並びを覚えていないカードは先頭に（新しいものが先に出る段）
  function arcSortable(row, noSort, key = ARC_ORDER_KEY, front = false){
    const ids = () => [...row.querySelectorAll(':scope > .strcard[data-aid]')];
    const load = () => { let s = []; try{ s = JSON.parse(localStorage.getItem(key) || '[]'); if(!Array.isArray(s)) s = []; }catch(e){} return s; };
    let saved = load();
    if(!noSort && (saved.length || ids().some(c => c._f && c._f.appProperties && c._f.appProperties.ao != null))){
      const rank = c => { const ao = c._f && c._f.appProperties && c._f.appProperties.ao; if(ao != null && ao !== '' && isFinite(ao)) return +ao; const i = saved.indexOf(c.dataset.aid); return i < 0 ? (front ? -1 : 1e9) : i; };   // ドライブのBOOKは、ドライブに覚えた並び（全端末で同じ）
      ids().map((c, i) => [c, i]).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).forEach(([c]) => row.appendChild(c));
    }
    if(row._arcDrag) return; row._arcDrag = true;
    let st = null;
    const begin = () => { if(!st || st.on) return; st.on = true; row._arcOn = true;
      // つまんだカードは指についてくる影つきのコピーにして、元の場所は点線の枠で「ここに置く」を見せる
      const r = st.card.getBoundingClientRect(), g = st.card.cloneNode(true); delete g.dataset.aid; g.removeAttribute('title');
      g.classList.add('arcghost'); g.style.width = r.width + 'px'; g.style.height = r.height + 'px'; g.style.left = r.left + 'px'; g.style.top = r.top + 'px';
      g.style.transition = 'none'; document.body.appendChild(g); void g.offsetWidth; g.style.transition = '';
      st.ghost = g; st.ox = st.x - r.left; st.oy = st.y - r.top;
      if(navigator.vibrate) try{ navigator.vibrate(8); }catch(_){}
      st.card.classList.add('arcdrag'); document.body.classList.add('arcdragging'); try{ getSelection().removeAllRanges(); }catch(_){} };
    const end = () => {
      if(!st) return; clearTimeout(st.timer);
      if(st.on){
        document.body.classList.remove('arcdragging'); row._arcOn = false;
        // 置いた場所へすっと収まってから、コピーを消す
        const g = st.ghost, card = st.card;
        if(g){ const r = card.getBoundingClientRect(); g.style.transition = ''; g.classList.add('drop'); g.style.left = r.left + 'px'; g.style.top = r.top + 'px'; setTimeout(() => { g.remove(); card.classList.remove('arcdrag'); }, 170); }
        else card.classList.remove('arcdrag');
        arcEat = true; setTimeout(() => { arcEat = false; }, 0);
        const now = ids().map(c => c.dataset.aid);
        try{ const old = load(); localStorage.setItem(key, JSON.stringify(now.concat(old.filter(x => !now.includes(x))))); }catch(e){}
        // ドライブのBOOKは、並びをドライブにも覚える（PC・iPad で同じ並びに）。更新日時は変えない
        (async () => { const cs = ids(); for(let i = 0; i < cs.length; i++){ const f = cs[i]._f; if(!f) continue; const ap = f.appProperties || (f.appProperties = {}); if(ap.ao === String(i)) continue;
          try{ await gPatch(f.id, { appProperties: { ao: String(i) }, modifiedTime: f.modifiedTime }); ap.ao = String(i); }catch(e){ break; } } })();
      }
      st = null;
    };
    row.addEventListener('pointerdown', e => {
      if(e.button > 0 || st) return;
      const card = e.target.closest('.strcard[data-aid]'); if(!card || e.target.closest('.stedit,.stredit,.strback,.strdel')) return;
      st = { card, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' || row.scrollWidth > row.clientWidth + 2, on: false };   // 横にスクロールする段は、マウスも長押し（ふつうの横スクロールと分けるため）
      if(st.touch) st.timer = setTimeout(begin, 350);
    });
    document.addEventListener('pointermove', e => {
      if(!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y, far = Math.hypot(dx, dy);
      if(!st.on){
        if(st.touch){ if(far > 8){ clearTimeout(st.timer); st = null; } return; }   // 長押しの前に動いたら、ふつうのスクロール
        if(far < 6) return; begin();
      }
      e.preventDefault();
      if(st.ghost){ st.ghost.style.transition = 'transform .16s ease,box-shadow .16s ease'; st.ghost.style.left = (e.clientX - st.ox) + 'px'; st.ghost.style.top = (e.clientY - st.oy) + 'px'; }
      // 入れ替えるのは、ほかのカードの真ん中あたり（縁を15%ずつ除く）に入ったときだけ。入れ替えた直後は少し待つ（行ったり来たりしてチラつくのを防ぐ）
      const now = performance.now(); if(st.last && now - st.last < 140) return;
      const all = ids(), over = all.find(c => { if(c === st.card) return false; const r = c.getBoundingClientRect(), mx = r.width * .15, my = r.height * .15; return e.clientX > r.left + mx && e.clientX < r.right - mx && e.clientY > r.top + my && e.clientY < r.bottom - my; });
      if(!over) return;
      st.last = now;
      const before = new Map(all.map(c => [c, c.getBoundingClientRect()]));   // いま見えている位置（動いている途中でも、そこから続ける）
      all.forEach(c => { c.style.transition = 'none'; c.style.transform = ''; });
      if(all.indexOf(st.card) < all.indexOf(over)) over.after(st.card); else over.before(st.card);
      // ほかのカードは、すべるように場所を譲る
      all.forEach(c => { if(c === st.card) return; const a = before.get(c), b = c.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if(Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        c.style.transform = `translate(${dx}px,${dy}px)`; });
      void row.offsetWidth;
      all.forEach(c => { if(c === st.card) return; c.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)'; c.style.transform = ''; setTimeout(() => { c.style.transition = ''; }, 260); });
    }, true);
    document.addEventListener('touchmove', e => { if(st && st.on) e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerup', e => { if(st && e.pointerId === st.id) end(); }, true);
    document.addEventListener('pointercancel', e => { if(st && e.pointerId === st.id) end(); }, true);
    document.addEventListener('click', e => { if(arcEat){ e.preventDefault(); e.stopPropagation(); arcEat = false; } }, true);
    row.addEventListener('contextmenu', e => { if(st && st.on) e.preventDefault(); });
  }
  async function openLocArc(){
    const list = await arcHidden(), m = $('locArcModal'), row = $('locArcList');
    if(!list.length){ m.hidden = true; syncLocArcLink(); return; }
    row.innerHTML = '';
    list.forEach(a => row.appendChild(locArcCard(a, openLocArc)));
    arcSortable(row);
    m.hidden = false; $('locArcClose').focus();
  }
  // アーカイブから開く：パソコンのBOOKファイルをそのまま開く（開いたら「この端末」の一覧に戻るので、アーカイブからは外す）
  async function openArchived(a, name){
    const h = a.handle;
    try{
      if(h.queryPermission && (await h.queryPermission({ mode: 'read' })) !== 'granted' && (await h.requestPermission({ mode: 'read' })) !== 'granted') throw new Error('perm');
      const f = await h.getFile();
      $('locArcModal').hidden = true; if(WEB){ $('driveModal').hidden = true; GD.showHid = false; }
      await openProjectFile(f, h);
      await arcDel(a.id); syncLocArcLink();
    }catch(e){
      // 「見つからない」は、本当にファイルがないときだけ。許可されなかった・ほかの理由は、そう伝える（ファイルはパソコンにあるかもしれない）
      if(e && (e.message === 'perm' || e.name === 'NotAllowedError' || e.name === 'SecurityError')){ status('ファイルの使用が許可されなかったので、開きませんでした。もう一度押すと、許可を聞き直します。'); return; }
      if(!(e && e.name === 'NotFoundError')){ console.warn(e); status(`BOOKファイルを開けませんでした（${String(e && (e.name || e.message) || '')}）。`); return; }
      // ファイルがもうないカードは残しても使えないので、アーカイブ（一覧）から外す。場所を変えただけなら、選び直して開ける
      await arcDel(a.id); await syncLocArcLink();
      if(!$('locArcModal').hidden) openLocArc(); if(WEB && !$('driveModal').hidden) openDriveModal(); renderRecent();
      askYesNo('BOOKファイルが見つかりません', `<p><b>「${escH(name)}」</b>が見つかりませんでした。<br>移動したり、名前を変えたり、削除したりしたかもしれません。カードは一覧から外しました。</p><p class="warnsub" style="font-size:12px;color:var(--muted);margin-top:8px">場所や名前を変えただけなら、ファイルを選ぶと開けます。</p>`, async () => {
        $('locArcModal').hidden = true; if(WEB){ $('driveModal').hidden = true; GD.showHid = false; } pickBookFile();
      }, 'ファイルを選ぶ', '閉じる');
    }
  }
  $('locArcClose').addEventListener('click', () => { $('locArcModal').hidden = true; });

  // 「この端末」のカードの × ：一時保存だけなら、このブラウザから消すだけ。
  // BOOKに保存してあれば、ドライブのカードと同じ窓で選ぶ（ブラウザからだけ消すと、BOOKが一覧から見えないまま残るため）
  //  パソコンのBOOKファイル：アーカイブする（この端末の目録に残す）／BOOKファイルも削除
  //  ドライブのBOOK：この端末から消す／Google ドライブからも削除
  function askLocalRemove(w, d){
    const z = n => String(n).padStart(2, '0'), when = `${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}`;
    const gone = async () => { await deleteWork(w.id); renderRecent(); };
    if(!w.bookFile){
      askYesNo('この作業を削除しますか？', `<p>「${escH(KIND_NAME[w.kind] || 'BOOK')}」（一時保存・${when}）を、このブラウザから消します。<br>元に戻せません。</p>`, gone, '削除する', 'キャンセル');
      $('pagesModal').classList.add('warn'); return;
    }
    const h = w.handle || null, drive = !!(h && h.drive && h.folderId), pc = !!(h && !h.drive && typeof h.getFile === 'function');
    const name = drive ? w.bookFile.replace(/\.pbmk$/i, '') : pbmkName(w.bookFile);
    const lose = w.fileState === 'changed' ? '保存していない変更は消えます。' : '';
    if(drive){
      askChoice2(name,
        { html: `<b>この端末から消す</b><small>Google ドライブのBOOKはそのまま残ります。${lose}</small><span class="sdgo sub">消す</span>`, go: async () => { await gone(); status('この端末から消しました。Google ドライブのBOOKは残っています。'); } },
        { html: '<b>全て削除する</b><small>写真ごと Google ドライブのゴミ箱に移します。30日のあいだは、ドライブのゴミ箱から戻せます。</small><span class="sdgo del">削除</span>', go: async () => {
          if(!gValid() && !(await gEnsure(true))){ status('Google ドライブにつながらないため、削除できませんでした。'); return; }
          bookTrash({ id: h.folderId, name }, gone); } });
      return;
    }
    if(pc){
      askChoice2(name,
        { html: `<b>アーカイブする</b><small>一覧には出さず、しまっておきます。パソコンのBOOKファイルはそのまま残り、最初の画面の「アーカイブ」から、いつでも開けます。${lose}</small><span class="sdgo sub">アーカイブ</span>`, go: async () => {
          try{ await arcPut({ id: w.id, at: Date.now(), savedAt: w.fileAt || w.savedAt, kind: w.kind, pages: w.pages, photos: w.photos, fmt: (w.project.settings || {}).fmt || 'jpg', thumb: (w.fileSnap && w.fileSnap.thumb) || w.thumb, bookFile: w.bookFile, handle: h }); }
          catch(e){ status('アーカイブできませんでした。'); return; }
          track('book_remove', { remove_action: 'アーカイブ', remove_place: 'パソコン' }); await gone(); syncLocArcLink(); status(`「${name}」をアーカイブしました。BOOKファイルはパソコンに残っています（最初の画面の「アーカイブ」から開けます）。`); } },
        typeof h.remove === 'function' ? { html: '<b>全て削除する</b><small>パソコンのBOOKファイルも削除します。元に戻せません。</small><span class="sdgo del">削除</span>', go: () => removeLocalFile(h, name, gone) } : null);
      return;
    }
    // BOOKファイルの場所を覚えられないブラウザ：このブラウザから消すだけ
    askChoice2(name, { html: `<b>この端末から消す</b><small>パソコンのBOOKファイルはそのまま残ります。いらなければ、ファイルを直接削除してください。${lose}</small><span class="sdgo sub">消す</span>`, go: async () => { await gone(); status('この端末から消しました。パソコンのBOOKファイルは残っています。'); } }, null);
  }
  $('stOpenFile').addEventListener('click', pickBookFile);
  // 編集画面を閉じる：今のBOOKを一時保存してから、まっさらにして最初の画面へ（次に作るものは新しいBOOKになり、前のBOOKやBOOKファイルを上書きしない）
  let closeAfterSave = false;
  // BOOKファイルに保存していない・保存したあとに変えた
  const unsavedBook = () => hasWork() && (!bookFile || !fileSig || sigOf(buildProject()) !== fileSig);
  // ［× 編集画面を閉じる］に乗せたとき、BOOKに保存していないものがあれば知らせる
  { const ce = $('closeEditor');   // data-tipdyn：吹き出しを出すときに、そのつど文を決める（保存していなければ何も出さない）
    ce._tip = () => !(booted && unsavedBook()) ? '' : (!bookFile || !fileSig) ? 'まだBOOKに保存していません' : 'BOOKに保存したあとの変更があります';
    ce.setAttribute('data-tipdyn', ''); }
  // ブラウザやタブを閉じようとしたときも確認する（文言はブラウザが決めたものが出る）
  addEventListener('beforeunload', e => {
    if(!booted || !unsavedBook()) return;
    if(dirty){ clearTimeout(autoT); autoSave(); }
    e.preventDefault(); e.returnValue = '';
  });
