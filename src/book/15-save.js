  // ---------- 作業の保存・読み込み（BOOKファイル .pbmk と、ブラウザ内の自動保存） ----------
  // 作業 = 設定・写真の並び・写真ごとの調整・装飾。写真は uid で結び、BOOKファイルには photos/<uid> として入れる（入れない保存もできる）
  const KIND_NAME = { spread: '見開きコラージュ', conv: '写真集', life: 'Photoback LIFE', graph: 'Photoback GRAPH' };
  const KIND_CLS = { spread: 'c1', conv: 'c2', life: 'c3', graph: 'c4' };
  const workKind = () => !booklet ? 'spread' : $('crop').value === 'life' ? 'life' : $('crop').value === '2220' ? 'graph' : 'conv';
  const ADJ = ['ox', 'oy', 'z', 'rot', 'tilt', 'flipH', 'flipV'];
  const newId = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  var workId = null, puid = 0, booted = false, gpAlbumCur = '', exIndexCur = (() => { try{ return localStorage.getItem('pbm-exindex') !== '0'; }catch(e){ return true; } })();   // exIndexCur：JPG で書き出すとき最後に一覧を入れるか（前回の選び方）／gpAlbumCur：この BOOK の Google フォトのアルバム名（BOOK に一緒に保存して、別の端末でも同じ名前から始める）
  // 同じ写真ファイルは、どの作品でも同じ uid（ブラウザの中に1回だけ保存して、容量がふくらまないように）
  const fileKey = f => { const k = `${f.name}|${f.size}|${f.lastModified}`; let h = 5381; for(let i = 0; i < k.length; i++) h = ((h << 5) + h + k.charCodeAt(i)) | 0; return 'f' + (h >>> 0).toString(36) + f.size.toString(36); };
  const uidOf = it => it.uid || (it.uid = it.file ? fileKey(it.file) : 'p' + Date.now().toString(36) + (puid++).toString(36) + Math.random().toString(36).slice(2, 6));
  const hasWork = () => !sample && (slots.some(Boolean) || Object.keys(decos).length > 0);
  function workTitle(){
    const all = [].concat(decos.c || [], ...Object.keys(decos).filter(k => k !== 'c').map(k => decos[k]));
    const t = all.find(d => d && d.kind !== 'img' && d.text && d.text.trim());
    return t ? t.text.trim().split('\n')[0].slice(0, 30) : '';
  }
  function workThumb(){
    try{ const p = allPairs().find(pairReady); if(p == null) return ''; const c = document.createElement('canvas'), g0 = noGrid; noGrid = true; try{ compose(p, c, 420); } finally { noGrid = g0; } return c.toDataURL('image/jpeg', .72); }catch(e){ return ''; }
  }
  function buildProject(){
    return { app: 'PHOTO BOOK MAKER', v: 1, id: workId, savedAt: Date.now(), kind: workKind(), title: workTitle(), pages: pagesValue(),
      settings: currentSettings(), tobiraLayout, ...(gpAlbumCur ? { gpAlbum: gpAlbumCur } : {}), slotsLen: slots.length, wide: [...wide], ...(blankSet.size ? { blank: [...blankSet].sort((a, b) => a - b) } : {}), decos: JSON.parse(JSON.stringify(decos)),
      slots: slots.map(it => { if(!it) return null; const o = { uid: uidOf(it), name: it.name || '', type: (it.pv && it.pv.type) || (it.file && it.file.type) || 'image/jpeg', bytes: it.bytes || 0 }; ADJ.forEach(k => { if(it[k] != null) o[k] = it[k]; }); return o; }) };
  }
  const usedMyFonts = () => [...new Set(Object.values(decos).flat().map(t => t && t.font).filter(f => f && myFonts.includes(f)))];
  // BOOKファイルに入っているフォントを、このブラウザの「自分のフォント」に足す（同じ名前があればそれを使う）
  async function installProjectFonts(P, Z){
    let n = 0;
    for(const f of P.fonts || []){
      const u8 = Z[f.path]; if(!u8 || myFonts.includes(f.name)) continue;
      try{ const data = u8.slice().buffer; await registerFont(f.name, data); await fontDbDo('readwrite', st => st.put({ name: f.name, data })); n++; }catch(e){}
    }
    if(n) renderMyFonts();
    return n;
  }
  async function projectBlob(withPhotos){
    if(!workId) workId = newId();
    const P = buildProject(); P.withPhotos = !!withPhotos;
    const files = [{ name: 'project.json', blob: new Blob([JSON.stringify(P)], { type: 'application/json' }) }];
    // 自分で読み込んだフォントのうち、装飾に使っているものは写真のあり・なしに関係なく入れる（別のパソコン・別の人でも同じ見た目に）
    P.fonts = [];
    for(const name of usedMyFonts()){
      const r = await fontDbDo('readonly', st => st.get(name));
      if(r && r.data){ const path = 'fonts/' + P.fonts.length; P.fonts.push({ name, path }); files.push({ name: path, blob: new Blob([r.data]) }); }
    }
    // 写真は元のファイル名のまま入れる（同じ名前が重なったときだけ「名前 (2).jpg」）
    if(withPhotos){
      if(pvBusy()){ const e = new Error('preview'); e.preview = true; throw e; }   // 下見の画像をBOOKファイルに入れない
      P.photos = {}; const used = new Set();
      await ensurePhotosReadable();
      slots.forEach(it => {
        if(!it || !it.file || P.photos[it.uid]) return;
        const nm = (it.name || it.file.name || 'photo.jpg').replace(/[\\/:*?"<>|]/g, '_'), dot = nm.lastIndexOf('.'), stem = dot > 0 ? nm.slice(0, dot) : nm, ext = dot > 0 ? nm.slice(dot) : '.jpg';
        let path = 'photos/' + stem + ext, k = 2; while(used.has(path.toLowerCase())) path = `photos/${stem} (${k++})${ext}`;
        used.add(path.toLowerCase()); P.photos[it.uid] = path; files.push({ name: path, blob: it.file });
      });
    }
    files[0].blob = new Blob([JSON.stringify(P)], { type: 'application/json' });
    return makeZip(files);
  }
  // 元の写真を書き出し直した・動かしたなどで読めなくなっていたら、このブラウザに一時保存しておいた写真を使う
  async function ensurePhotosReadable(){
    const bad = [];
    for(const it of slots){
      if(!it || !it.file) continue;
      try{ await it.file.slice(0, 16).arrayBuffer(); }
      catch(e){
        let b = null; try{ b = await idbReq((await IDB()).transaction('photos').objectStore('photos').get(it.uid)); if(b) await b.slice(0, 16).arrayBuffer(); }catch(e2){ b = null; }
        if(b) it.file = b instanceof File ? b : new File([b], it.name || 'photo.jpg', { type: b.type || 'image/jpeg' }); else bad.push(it.name || '写真');
      }
    }
    if(bad.length){ const err = new Error('unreadable'); err.photos = bad; throw err; }
  }
  // 自分で書き出した ZIP（無圧縮）を読む
  async function readZip(blob){
    const buf = new Uint8Array(await blob.arrayBuffer()), dv = new DataView(buf.buffer);
    let e = buf.length - 22; while(e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if(e < 0) throw new Error('notzip');
    const n = dv.getUint16(e + 10, true); let o = dv.getUint32(e + 16, true); const out = {};
    for(let k = 0; k < n; k++){
      if(dv.getUint32(o, true) !== 0x02014b50) throw new Error('notzip');
      const comp = dv.getUint16(o + 10, true), size = dv.getUint32(o + 20, true), nl = dv.getUint16(o + 28, true), xl = dv.getUint16(o + 30, true), cl = dv.getUint16(o + 32, true), lo = dv.getUint32(o + 42, true);
      const name = new TextDecoder().decode(buf.subarray(o + 46, o + 46 + nl));
      const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      if(comp !== 0) throw new Error('compressed');
      out[name] = buf.subarray(start, start + size);
      o += 46 + nl + xl + cl;
    }
    return out;
  }

  // 写真なしで開いたとき：見つからない写真の名前と調整を、その場所に覚えておく（クリックか「写真を選び直す」で戻る）
  var lost = [];
  function slotHint(i){ return !sample && lost && lost[i] ? `⚠ 見つかりません\n${lost[i].name}` : slotLabel(i); }
  // 写真集をAサイズのPDFで作るとき：写真を新しく入れたら、切らずに全部見せる入れ方から始める（あとで調整画面で変えられる）
  //  1ページの枠は縦幅に合わせる（縦位置の写真なら両脇に細い余白）、1枚で見開きの枠は横幅に合わせる（上下に細い余白）
  function pdfFit(idx, item){
    if(!booklet || workKind() !== 'conv' || $('crop').value !== 'a' || $('fmt').value !== 'pdf') return;   // 写真集・Aサイズ・PDF のときだけ
    const p = idx >> 1, wideF = idx % 2 === 0 && wide.has(p), pr = pageRatio(p);
    const R = wideF ? 2 * pr * (1 + (shadowOn() ? +$('gap').value : 0) / 100) : pr;
    const [w, h] = baseOf(item); let bw = w, bh = h;
    if(w / h > R) bw = h * R; else bh = w / R;
    item.z = Math.min(4, Math.max(0.25, wideF ? bw / w : bh / h)); item.ox = item.oy = .5;
    if(Math.abs(item.z - 1) < 0.02) item.z = 1;
  }
  function applyGhost(idx, item){
    const g = lost[idx]; if(!g){ pdfFit(idx, item); return; }
    ADJ.forEach(k => { if(g[k] != null) item[k] = g[k]; });
    if(item.rot || item.tilt || item.flipH || item.flipV) makeView(item);
    delete lost[idx];
  }

  // 保存した作業を、そのときの形（写真集モード・仕上がりサイズ・ページ数・扉奥付）ごと元に戻す
  async function restoreProject(P, getBlob){
    gpAlbumCur = typeof P.gpAlbum === 'string' ? P.gpAlbum : '';
    pvGen++;   // 前に開いたBOOKの、裏での写真の受け取りは打ち切る
    for(let i = 0; i < slots.length; i++){ release(i); slots[i] = null; }
    sample = false; wide.clear(); lost = []; blankSet.clear();
    applySettings(Object.assign({}, P.settings || {}));
    syncTobiraLayout(false);
    if(P.pages) $('pages').value = String(P.pages);
    applyPages(true);
    for(let i = 0; i < slots.length; i++) slots[i] = null;
    const list = (P.slots || []).slice(0, slots.length);
    const items = await Promise.all(list.map(async s => {
      if(!s) return null;
      let b = null; try{ b = getBlob ? await getBlob(s.uid) : null; }catch(e){ b = null; }
      if(!b) return { lost: s };
      try{
        const f = b instanceof File ? b : new File([b], s.name || 'photo.jpg', { type: b.type || s.type || 'image/jpeg' });
        const it = await loadFile(f); it.uid = s.uid;
        // 下見（小さな画像）で開いたとき：本物が届くまでの目印。大きさ・容量・形式は本物のものを使う
        if(b.pbmPv){ it.pv = { id: b.pbmPv.id, s: b.pbmPv.w / (it.pw || b.pbmPv.w), type: s.type || 'image/jpeg' }; it.pw = b.pbmPv.w; it.ph = b.pbmPv.h; it.bytes = s.bytes || it.bytes; }
        ADJ.forEach(k => { if(s[k] != null) it[k] = s[k]; });
        if(it.rot || it.tilt || it.flipH || it.flipV) makeView(it);
        return it;
      }catch(e){ return { lost: s }; }
    }));
    items.forEach((it, i) => { if(!it) return; if(it.lost) lost[i] = it.lost; else slots[i] = it; });
    (P.wide || []).forEach(p => { if(p >= 0 && p * 2 < slots.length) wide.add(p); });
    (P.blank || []).forEach(i => { if(i >= 0 && i < slots.length && !slots[i] && !lost[i]) blankSet.add(i); });
    decos = P.decos && typeof P.decos === 'object' ? P.decos : {}; saveDecos();
    workId = P.id || newId();
    afterPages(); syncOutputs(); updateGlobal(); renderAll(); saveSettings();
    if(Object.keys(decos).length) loadFontCss().then(() => coverFontsReady().then(() => { flipCache.clear(); renderAll(); }));
    return lost.filter(Boolean).length;
  }
  // BOOKファイルと同じ内容になったことを、一時保存にも記録する
  const sigOf = P => { const k = JSON.stringify(Object.assign({}, P, { savedAt: 0, id: 0, withPhotos: 0, fonts: 0, gpAlbum: 0 })); let h = 5381; for(let i = 0; i < k.length; i++) h = ((h << 5) + h + k.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + k.length.toString(36); };

  // スマホの縦：いちばん上のひとことは1行に収める（入りきらないときだけ文字を小さく）
  // 写真の調整の見出し（ページ・ファイル名・px・サイズ）は、文字を小さくしてでも全部を1行で出す
  function fitCropTitle(){
    const h = document.getElementById('cropTitle'); if(!h) return;
    h.style.fontSize = '';
    requestAnimationFrame(() => {
      if(!h.clientWidth) return;
      let f = parseFloat(getComputedStyle(h).fontSize);
      while(h.scrollWidth > h.clientWidth + 1 && f > 9){ f -= .5; h.style.fontSize = f + 'px'; }
    });
  }
  addEventListener('resize', () => { if(typeof fitCropTitle === 'function') fitCropTitle(); });
  function fitStartTitle(){
    const el = document.getElementById('startTitle'); if(!el) return;
    el.style.fontSize = '';
    if(!matchMedia('(max-width:560px)').matches) return;
    requestAnimationFrame(() => {
      const box = el.parentElement, w = box.clientWidth - 44; if(w <= 0) return;
      let f = parseFloat(getComputedStyle(el).fontSize);
      while(el.scrollWidth > w && f > 11){ f -= 0.5; el.style.fontSize = f + 'px'; }
    });
  }
  addEventListener('resize', () => fitStartTitle());
  function syncedToFile(){ fileChanged = false; const P = buildProject(); fileSig = sigOf(P); fileSnap = { project: P, thumb: workThumb() }; dirty = true; clearTimeout(autoT); autoT = setTimeout(autoSave, 300); }
  function startNewWork(){ gpAlbumCur = ''; workId = null; baseSavedAt = 0; fileSig = null; bookFile = ''; fileSnap = null; fileHandle = null; autoOn = false; autoAt = ''; fileAt = 0; fileChanged = false; syncAutoUI(); lost = []; if(Object.keys(decos).length){ decos = {}; saveDecos(); renderAll(); } }

  // ---------- 自動保存（ブラウザの中：IndexedDB） ----------
  const IDB = (() => { let p = null; return () => p || (p = new Promise((res, rej) => {
    try{ const r = indexedDB.open('photo-book-maker', 1);
      r.onupgradeneeded = () => { const d = r.result; if(!d.objectStoreNames.contains('works')) d.createObjectStore('works', { keyPath: 'id' }); if(!d.objectStoreNames.contains('photos')) d.createObjectStore('photos'); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }catch(e){ rej(e); } })); })();
  const idbReq = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const txDone = tx => new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
  async function worksAll(){ const d = await IDB(); const a = await idbReq(d.transaction('works').objectStore('works').getAll()); return a.sort((x, y) => y.savedAt - x.savedAt); }
  const MAX_WORKS = 8;
  var autoT = 0, dirty = false, fileHandle = null, autoOn = false, autoAt = '', fileAt = 0, fileAtAuto = false, fileChanged = false, restoring = false, baseSavedAt = 0, fileSig = null, bookFile = '', fileSnap = null;   // fileSnap: BOOKファイルに保存したときの中身（別名で保存したとき、元のBOOKをその内容で残す）   // fileSig: BOOKファイルに入れた内容の指紋（一時保存と同じ内容かを見分ける）
  const savedUids = new Set();
  function markDirty(){ if(sample || restoring || !booted) return; dirty = true; clearTimeout(autoT); autoT = setTimeout(autoSave, 2500); }
  async function autoSave(){
    if(!dirty || !hasWork()) return; dirty = false;
    try{
      if(!workId) workId = newId();
      // 別のタブなどで、このBOOKがあとから保存されていたら上書きしない（先祖返りを防ぐ）→ 別のBOOKとして残す
      const d = await IDB();
      const cur = await idbReq(d.transaction('works').objectStore('works').get(workId));
      if(cur && cur.savedAt > baseSavedAt + 500){ workId = newId(); fileSig = null; bookFile = ''; fileAt = 0; fileSnap = null; fileHandle = null; autoOn = false; syncAutoUI(); }
      const P = buildProject(), thumb = workThumb(), fileState = fileSig ? (sigOf(P) === fileSig ? 'synced' : 'changed') : null;
      if(fileChanged !== (fileState === 'changed')){ fileChanged = fileState === 'changed'; syncAutoUI(); }
      // 写真は中身ごとコピーして保存する（元の写真を書き出し直したり動かしたりしても、このブラウザの中の写真は読めるように）
      const fresh = [];
      for(const it of slots){
        if(!it || !it.file || it.pv || savedUids.has(it.uid) || fresh.some(x => x.uid === it.uid)) continue;   // 下見の画像は保存しない（本物が届いてから）
        try{ const f = it.file; fresh.push({ uid: it.uid, copy: new File([await f.arrayBuffer()], f.name || it.name || 'photo.jpg', { type: f.type || 'image/jpeg', lastModified: f.lastModified || Date.now() }) }); }catch(e){}
      }
      const tx = d.transaction(['works', 'photos'], 'readwrite'), ps = tx.objectStore('photos');
      fresh.forEach(x => { ps.put(x.copy, x.uid); savedUids.add(x.uid); });
      const rec = { id: workId, savedAt: P.savedAt, kind: P.kind, title: P.title, pages: P.pages, photos: slots.filter(Boolean).length, thumb, project: P, fileState, fileSig, bookFile, fileSnap, autoOn, fileAt, fileAtAuto };
      // BOOKファイルの場所（Chrome・Edge）も一緒に覚えておく。覚えられないブラウザでは、なしで保存
      try{ tx.objectStore('works').put(Object.assign({ handle: fileHandle || null }, rec)); }catch(err){ tx.objectStore('works').put(rec); }
      await txDone(tx); baseSavedAt = P.savedAt;
      // 以後は、そのコピーを使う（BOOKを保存するときも、元の写真が変わっていても大丈夫）
      fresh.forEach(x => slots.forEach(it => { if(it && it.uid === x.uid && !it.pv) it.file = x.copy; }));
      pruneWorks();
    }catch(e){ savedUids.clear(); }
  }
  // 古い作業から消して、どの作業にも使われていない写真も片づける
  async function pruneWorks(keepAll){
    try{
      const all = await worksAll(), d = await IDB();
      const drop = keepAll ? [] : all.slice(MAX_WORKS), keep = all.slice(0, keepAll ? all.length : MAX_WORKS);
      const used = new Set(); keep.forEach(w => [w.project, w.fileSnap && w.fileSnap.project].forEach(pj => pj && (pj.slots || []).forEach(s => s && used.add(s.uid))));
      slots.forEach(it => it && it.uid && used.add(it.uid));
      const tx = d.transaction(['works', 'photos'], 'readwrite');
      drop.forEach(w => tx.objectStore('works').delete(w.id));
      const keys = await idbReq(tx.objectStore('photos').getAllKeys());
      keys.forEach(k => { if(!used.has(k)){ tx.objectStore('photos').delete(k); savedUids.delete(k); } });
      await txDone(tx);
    }catch(e){}
  }
  async function photosBytes(){
    try{ const d = await IDB(), all = await idbReq(d.transaction('photos').objectStore('photos').getAll()); return all.reduce((a, b) => a + (b && b.size || 0), 0); }catch(e){ return 0; }
  }
  async function deleteWork(id){
    try{ const d = await IDB(), tx = d.transaction('works', 'readwrite'); tx.objectStore('works').delete(id); await txDone(tx); }catch(e){}
    if(id === workId) workId = null;
    await pruneWorks(true);
  }
  async function openWork(id){
    const d = await IDB(), w = await idbReq(d.transaction('works').objectStore('works').get(id));
    if(!w) throw new Error('nowork');
    restoring = true;
    try{
      const missing = await restoreProject(w.project, async uid => { const b = await idbReq((await IDB()).transaction('photos').objectStore('photos').get(uid)); if(b) savedUids.add(uid); return b; });
      window.scrollTo(0, 0);   // 続きから開いたら、いちばん上（表紙）から
      workId = w.id; baseSavedAt = w.savedAt; fileSig = w.fileSig || null; bookFile = w.bookFile || ''; fileSnap = w.fileSnap || null; fileHandle = w.handle || null; autoOn = false; autoAt = ''; fileAt = w.fileAt || 0; fileAtAuto = !!w.fileAtAuto; fileChanged = w.fileState === 'changed';
      if(fileHandle && fileHandle.drive) autoArm();
      else if(fileHandle && autoPref() && fileHandle.queryPermission){ try{ autoOn = (await fileHandle.queryPermission({ mode: 'readwrite' })) === 'granted'; }catch(e){} }
      syncAutoUI();
      status(missing ? `「${KIND_NAME[w.kind]}」を開きました。見つからない写真が${missing}枚あります。` : `「${KIND_NAME[w.kind]}」を開きました。続きから編集できます。`);
    } finally { restoring = false; }
  }
  addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden' && dirty){ clearTimeout(autoT); autoSave(); } });

  // 保存したことを、画面の左下に数秒だけ知らせる
  let toastT = 0;
  document.addEventListener('click', e => { if(e.target.closest && e.target.closest('#nToast')) noteOff(); });   // お知らせは押せばすぐ消える
  function toast(msg){
    const el = $('saveToast'), d = new Date(), z = n => String(n).padStart(2, '0');
    el.textContent = `✓ ${msg}　${z(d.getHours())}:${z(d.getMinutes())}`; el.hidden = false; el.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => { el.classList.remove('on'); setTimeout(() => { el.hidden = true; }, 400); }, 2600);
  }

  // ---------- BOOKファイル（.pbmk）を保存 ----------
  const fileName = () => {
    const d = new Date(), z = n => String(n).padStart(2, '0');
    const base = (workTitle() || KIND_NAME[workKind()]).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 30);
    return `${base}_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}.pbmk`;
  };
  function syncSaveMeta(){
    const n = slots.filter(Boolean).length, bytes = slots.reduce((a, it) => a + (it && it.file ? it.file.size : 0), 0);
    const nf = usedMyFonts().length, mb = bytes / 1e6;
    $('saveSize').textContent = `写真${n}枚${nf ? `・自分のフォント${nf}件` : ''}・約${mb >= 10 ? Math.round(mb) : Math.max(.1, mb).toFixed(1)}MB`;
  }
  function openSaveDialog(){
    if(!hasWork()){ status('写真を入れると、BOOKを保存できます。'); return; }
    // 保存先を選んで保存（Google ドライブ／パソコン）。BOOKがあるときは「別名で保存」
    const cur = fileHandle && bookFile ? (fileHandle.drive ? 'drive' : 'pc') : '';
    saveAsMode = !!cur;
    $('saveTitle').textContent = cur ? '別名で保存' : 'BOOKを保存';
    const stem = (bookFile || fileName()).replace(/\.pbmk$/i, '');
    $('saveName').value = cur === 'drive' ? stem + 'のコピー' : stem;
    $('saveLead').hidden = !cur; $('saveLead').textContent = cur ? `元の「${bookFile}」は、そのまま残ります。` : '';
    $('saveToDrive').hidden = !WEB; $('saveToPc').hidden = MOBILE || shareAfterSave;   // Photo Bookリンクの前の保存は、ドライブだけ
    $('saveToDrive').querySelector('.sdnow').hidden = cur !== 'drive'; $('saveToPc').querySelector('.sdnow').hidden = cur !== 'pc';
    syncSaveMeta();
    $('saveModal').hidden = false;
    (cur === 'pc' || !WEB ? $('saveToPc') : (MOBILE || WD() ? $('saveToDrive') : $('saveToPc'))).focus();
  }
  // BOOKがあるときの［別名］：「別名で保存」と「名前を変更」のメニュー。まだ保存していないときは、そのまま保存の窓
  $('workSave').addEventListener('click', e => { if(fileHandle && bookFile){ e.stopPropagation(); toggleWorkMenu(); } else openSaveDialog(); });
  function toggleWorkMenu(){
    let m = $('workMenu');
    if(m && !m.hidden){ m.hidden = true; return; }
    if(!m){
      m = document.createElement('div'); m.id = 'workMenu'; m.className = 'workmenu'; m.setAttribute('role', 'menu'); m.hidden = true;
      m.innerHTML = '<button type="button" role="menuitem" data-a="as"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5h7l2 2v4"/><path d="M3 2.5v11h5.5"/><path d="M5.5 2.5v3h4v-3"/><path d="M12.2 10v5M9.7 12.5h5"/></svg>別名で保存</button><button type="button" role="menuitem" data-a="ren"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 13.5l.7-3L10.8 3a1.4 1.4 0 0 1 2 2l-7.6 7.6z"/><path d="M9.5 4.3l2.2 2.2"/></svg>名前を変更</button>';
      document.body.appendChild(m);
      m.addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; m.hidden = true; if(b.dataset.a === 'as') openSaveDialog(); else renameBook(); });
      document.addEventListener('click', e => { if(!m.hidden && !m.contains(e.target)) m.hidden = true; });
      document.addEventListener('keydown', e => { if(e.key === 'Escape' && !m.hidden){ m.hidden = true; $('workSave').focus(); } });
      addEventListener('resize', () => { m.hidden = true; });
    }
    m.hidden = false;
    const br = $('workSave').getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, br.right - w)) + 'px';
    m.style.top = (br.bottom + 6 + h > innerHeight - 8 && br.top - 6 - h > 8 ? br.top - 6 - h : br.bottom + 6) + 'px';
  }
  // BOOKの名前を変える：ドライブのBOOKはフォルダ名を、パソコンのBOOKファイルはファイル名を（変えられる環境のみ）
  function renameBook(){
    if(!fileHandle || !bookFile) return;
    const drive = !!fileHandle.drive, stem = bookFile.replace(/\.pbmk$/i, '');
    if(!drive && typeof fileHandle.move !== 'function'){ status('パソコンのBOOKファイルは、この環境では名前を変えられません。「別名で保存」で、新しい名前のBOOKを作れます。'); return; }
    askYesNo('名前を変更', `<p>BOOKの名前を入れてください。</p><input id="renInput" class="renin" type="text" maxlength="60" spellcheck="false" autocomplete="off" value="${esc2(stem)}">`, async () => {
      const n = ($('renInput').value || '').trim().replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60);
      if(!n || n === stem) return;
      try{
        if(drive){
          if(!(await gEnsure(true))) return;
          const taken = await gBookNames().catch(() => null);
          if(taken && taken.has(n.toLowerCase()) && n.toLowerCase() !== stem.toLowerCase()){ status(`「${n}」と同じ名前のBOOKが、ドライブにあります。`); return; }
          if(fileHandle.folderId){
            const cur = await gJson(`${GAPI}/drive/v3/files/${encodeURIComponent(fileHandle.folderId)}?fields=modifiedTime`);
            await gPatch(fileHandle.folderId, { name: n, modifiedTime: cur.modifiedTime });   // 保存した日時は変えない
          } else fileHandle.renamed = true;
          fileHandle.name = n; bookFile = n;
        } else { await fileHandle.move(n + '.pbmk'); bookFile = fileHandle.name || n + '.pbmk'; }
      }catch(e){ console.warn(e); status('名前を変更できませんでした。もう一度お試しください。'); return; }
      markDirty(); syncAutoUI(); status(`BOOKの名前を「${n}」に変更しました。`);
    }, '変更する', 'キャンセル');
    const inp = $('renInput'); inp.focus(); inp.select();
    inp.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.isComposing){ e.preventDefault(); $('pagesYes').click(); } });
  }
  const closeSave = () => { $('saveModal').hidden = true; };
  const cancelSave = () => { closeAfterSave = false; shareAfterSave = false; closeSave(); };
  $('saveNo').addEventListener('click', cancelSave);
  $('saveModal').addEventListener('keydown', e => { if(e.key === 'Escape') cancelSave(); });
  let saveAsMode = false;
  $('saveYes').addEventListener('click', () => doSave(saveAsMode));
  // Photo Bookリンクを作る前の保存：ドライブに保存できたら、そのまま作成画面へ
  let shareAfterSave = false;
  $('saveToDrive').addEventListener('click', async () => {
    await doSave(saveAsMode, false, true);
    if(shareAfterSave && $('saveModal').hidden){ shareAfterSave = false; if(fileHandle && fileHandle.drive && fileHandle.folderId) shareBook(); }   // 名前の付け直しで窓が開き直したときは、次の保存まで待つ
  });
  $('saveToPc').addEventListener('click', () => doSave(saveAsMode, true));
  // 上書き保存：ポップアップなしで、すぐBOOKファイルへ
  $('workOver').addEventListener('click', () => { if(!hasWork() || !fileHandle) return; doSave(false); });
  $('saveAsBtn').addEventListener('click', () => doSave(true));
  $('saveLocal').addEventListener('click', () => doSave(true, true));
  $('saveName').addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); const cur = fileHandle && bookFile ? (fileHandle.drive ? 'drive' : 'pc') : ''; (cur === 'pc' || !WEB || (!MOBILE && !WD()) ? $('saveToPc') : $('saveToDrive')).click(); } });
  // 書き込みの許可（ブラウザを開き直したあとは、もう一度たずねられることがある）
  async function canWrite(h){ if(h && h.drive) return gEnsure(true); try{ if(!h.queryPermission) return true; if((await h.queryPermission({ mode: 'readwrite' })) === 'granted') return true; return (await h.requestPermission({ mode: 'readwrite' })) === 'granted'; }catch(e){ return false; } }
  async function writeTo(h, blob){ const w = await h.createWritable(); await w.write(blob); await w.close(); }
  async function doSave(forceAs, local, toDrive, typedIn){
    const withPhotos = true;
    // 保存の画面から：入力したBOOKの名前を、どちらの保存先でも使う
    const typed = typedIn != null ? typedIn : (local || toDrive) && !$('saveModal').hidden ? ($('saveName').value || '').trim().replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60) : '';
    closeSave();
    // パソコンのBOOKファイルには、本物の写真がそろってから。そろったら、押してもらって続ける（保存先を選ぶ窓を出すため）
    if(pvBusy() && (local || !WD())){ const cas = closeAfterSave; closeAfterSave = false; pvBlock(() => { closeAfterSave = cas; doSave(forceAs, local, toDrive, typed); }, true); return; }   // パソコンのBOOKファイルには、本物の写真がそろってから
    const name = typed && local ? typed + '.pbmk' : bookFile && !(WEB && fileHandle && fileHandle.drive && local) ? bookFile.replace(/\.pbmk?$/i, '') + '.pbmk' : fileName();   // 同じBOOKは同じファイル名で（上書き保存）
    let handle = null;
    // BOOKファイル（Web版はGoogle ドライブのBOOK）があるときは、そこにそのまま上書き
    if(!forceAs && !local && !toDrive && fileHandle && bookFile && await canWrite(fileHandle)) handle = fileHandle;
    // Web版：Google ドライブに新しいBOOKとして
    else if(toDrive || (WD() && !local)){
      handle = { drive: true, isNew: true, name: typed || (bookFile || fileName()).replace(/\.pbmk$/i, '') };
      // ドライブに同じ名前のBOOKがあるときは、どうするか選んでもらう（元のBOOKは上書きしない）
      const taken = await gBookNames().catch(() => null);
      if(taken && taken.has(handle.name.toLowerCase())){
        // 同じ名前では保存しない：名前を変えるか、番号を付けた名前で保存する
        let k = 2; const stem = handle.name; while(taken.has(`${stem} (${k})`.toLowerCase())) k++;
        const alt = `${stem} (${k})`;
        const pick = await askPick('同じ名前のBOOKがあります',
          `<span class="apname">${esc2(handle.name)}</span>ドライブにすでにあるので、同じ名前では保存できません。`,
          [{ k: 'num', title: '番号を付けて保存', desc: esc2(alt), go: '保存', main: true },
           { k: 'rename', title: '名前を変える', desc: '保存の画面で入れ直します', go: '変える' }]);
        if(pick === 'rename'){ closeAfterSave = false; openSaveDialog(); $('saveName').value = handle.name; $('saveName').focus(); $('saveName').select(); return; }
        if(pick !== 'num'){ closeAfterSave = false; status('保存しませんでした。'); return; }
        handle.name = alt;
      }
    }
    // Chrome・Edge：保存先を選んでもらう（このファイルにあとで上書き・自動保存できる）。選べない環境ではダウンロード
    else if(window.showSaveFilePicker && !inArtifact){
      try{ handle = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'PHOTO BOOK MAKER BOOKファイル', accept: { 'application/x-photo-book-maker': ['.pbmk'] } }] }); }
      catch(e){ if(e && e.name === 'AbortError'){ closeAfterSave = false; status('保存しませんでした。'); return; } handle = null; }
    }
    status('BOOKを保存しています…');
    // 別の名前で保存したら、別のBOOKにする：元のBOOKのカードは、元のファイルに保存したときの中身で残す
    let newName = handle ? handle.name : name, recreated = false; const prevName = bookFile, prevId = workId, prevSnap = fileSnap, prevHandle = fileHandle;
    const baseOf = n => n.replace(/\.pbmk?$/i, '').toLowerCase();
    const saveAs = !!(prevName && prevId && baseOf(newName) !== baseOf(prevName));
    if(saveAs){ workId = newId(); baseSavedAt = 0; }
    try{
      if(handle && handle.drive){
        await driveSave(handle, saveAs && prevHandle && prevHandle.drive ? prevHandle : null, true);
        if(handle.name) newName = handle.name;   // ドライブ側で名前が変わっていたら、その名前で
        recreated = !!handle.recreated;          // ドライブ側で削除されていたら、新しいBOOKとして保存し直した
      }
      else {
        const blob = await projectBlob(withPhotos);
        if(handle) await writeTo(handle, blob);
        else { const r = await saveBlob(blob, name); if(r === 'blocked'){ closeAfterSave = false; status('この表示ではBOOKファイルを保存できません。'); return; } }
      }
      // パソコンのBOOKをドライブに移したとき：パソコンのBOOKファイルは「アーカイブ」に入れる（一覧はドライブのカードだけにして、ファイルは見失わないように）
      const toDriveFromPc = !!(handle && handle.drive && prevHandle && !prevHandle.drive && typeof prevHandle.getFile === 'function' && prevName);
      if(toDriveFromPc){
        try{ const PP = prevSnap ? prevSnap.project : buildProject();
          await arcPut({ id: newId(), at: Date.now(), savedAt: fileAt || Date.now(), kind: PP.kind, pages: PP.pages, photos: (PP.slots || []).filter(Boolean).length, fmt: (PP.settings || {}).fmt || 'jpg', thumb: (prevSnap && prevSnap.thumb) || workThumb(), bookFile: prevName, handle: prevHandle });
          syncLocArcLink(); }catch(e){ console.warn(e); }
      }
      const newHandle = !!handle && handle !== fileHandle; fileHandle = handle; bookFile = newName; autoAt = ''; fileAt = Date.now(); fileAtAuto = false; autoArm(); syncedToFile(); syncAutoUI();
      if(saveAs && prevSnap && !toDriveFromPc){
        try{
          const PP = prevSnap.project, tx = (await IDB()).transaction('works', 'readwrite');
          { const rec = { id: prevId, savedAt: PP.savedAt, kind: PP.kind, title: PP.title, pages: PP.pages, photos: (PP.slots || []).filter(Boolean).length, thumb: prevSnap.thumb, project: Object.assign({}, PP, { id: prevId }), fileState: 'synced', fileSig: sigOf(PP), bookFile: prevName, fileSnap: prevSnap };
            // 元のBOOKのファイルの場所も残す（なくすと、元のカードから上書き・アーカイブ・削除ができなくなる）
            try{ tx.objectStore('works').put(Object.assign({ handle: prevHandle || null }, rec)); }catch(err){ tx.objectStore('works').put(rec); } }
          await txDone(tx);
        }catch(e){}
      }
      { const isD = !!(handle && handle.drive), sk = handle && !newHandle ? '上書き' : '新規', pbk = photoBucket();
        bookCountNow(isD).then(n => { track('save_book', { save_dest: isD ? 'Googleドライブ' : 'パソコン', save_kind: sk, photo_bucket: pbk, book_count: n == null ? '不明' : String(n) }); if(n != null) reportBookCount(n, isD ? 'ドライブ' : 'この端末'); }); }
      if(recreated){ status(`「${newName}」は Google ドライブで削除されていたので、新しいBOOKとして保存し直しました。`); toast('新しいBOOKとして保存しました'); }
      else status(`${handle && !newHandle ? '上書き保存しました' : 'BOOKを保存しました'}（${newName}）。` + (saveAs ? (handle && handle.drive ? `元の「${prevName}」も、${prevHandle && prevHandle.drive ? 'Google ドライブ' : 'パソコン'}にそのまま残っています。` : (WEB ? `元の「${prevName}」も、そのまま残っています。` : `元の「${prevName}」は、「続きから作る」に別のBOOKとして残しています。`)) : '') + (toDriveFromPc ? 'パソコンのBOOKファイルは「アーカイブ」に入れました。' : ''));
      if(closeAfterSave){ closeAfterSave = false; toast('BOOKファイルに保存しました'); await new Promise(r => setTimeout(r, 400)); closeEditor(); }
      else if(handle) showSaved(!newHandle);
      else toast('BOOKファイルに保存しました');
    }catch(e){
      closeAfterSave = false; if(saveAs){ workId = prevId; }
      if(e && e.canceled){ gBusyOff(); status('保存を中止しました。'); askYesNo('中止しました', '<p>保存を中止しました。</p>', () => {}, '閉じる', ''); return; }
      console.error('BOOK save failed', e);
      const why = e && e.preview ? '写真の読み込みが終わってから、もう一度保存してください。' : e && e.auth ? 'Google ドライブとの接続が切れていました。<br>右上の「Google ドライブ」からつなぎ直して、もう一度保存してください。' : e && e.status ? `Google ドライブに保存できませんでした（${e.status}）。<br>通信の状態と、ドライブの空き容量を確かめて、もう一度お試しください。` : e && e.photos ? `元の写真が読めなくなっています（${e.photos.slice(0, 3).join('、')}${e.photos.length > 3 ? ` ほか${e.photos.length - 3}枚` : ''}）。<br>写真を書き出し直したり、動かしたり、名前を変えたりすると、読めなくなります。<br>その写真を入れ直してから、もう一度保存してください。`
        : `保存の途中で止まってしまいました（${String(e && (e.name || e.message) || '').replace(/[<>&]/g, '')}）。<br>保存先の空き容量を確かめて、もう一度お試しください。`;
      status('BOOKを保存できませんでした。');
      askYesNo('BOOKを保存できませんでした', `<p>${why}</p><p style="font-size:12px;color:var(--muted)">いまの作業は「続きから作る」に一時保存されています。${handle ? '<br>途中まで作られたファイル（中身が空）は、消してしまってかまいません。' : ''}</p>`, () => {}, 'OK', '');
    }
  }
  // BOOKファイルへの自動上書き（3分ごと、変更があったときだけ）
  // 右上の「自動で上書き保存」：BOOKファイルがあるときだけ出す
  // 保存した時刻：今日なら「5:04」、それより前なら「11/7 5:04」
  function whenText(t){ const d = new Date(t), n = new Date(), hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; return d.toDateString() === n.toDateString() ? `${hm} ` : `${d.getMonth() + 1}/${d.getDate()} ${hm} `; }
  // 自動保存：一度保存した（または開いた）BOOKは、そのあと変更があれば3分ごとに自動で保存する。詳細設定でオフにできる
  const autoPref = () => { try{ return localStorage.getItem('pbm-autosave') !== '0'; }catch(e){ return true; } };
  const autoArm = () => { autoOn = !!(autoPref() && fileHandle && bookFile && (fileHandle.drive || !WEB)); };
  function syncAutoPref(){ const on = autoPref(), b = $('autoPref'); b.setAttribute('aria-checked', on); b.querySelector('.tl').textContent = on ? 'ON' : 'OFF'; }
  $('autoPref').addEventListener('click', async () => {
    const on = !autoPref(); try{ localStorage.setItem('pbm-autosave', on ? '1' : '0'); }catch(e){} syncAutoPref();
    if(on && fileHandle && bookFile){
      if(!fileHandle.drive && !(await canWrite(fileHandle))){ autoOn = false; status('このファイルには自動で保存できませんでした。「上書き」を押すと、そこから自動で保存します。'); return; }
      autoArm(); status(`「${bookFile}」に、変更があれば3分ごとに自動で保存します。`); dirty = true; clearTimeout(autoT); autoT = setTimeout(autoSave, 300);
    } else { autoOn = false; status(on ? 'BOOKを保存すると、そのあとは変更を3分ごとに自動で保存します。' : '自動で保存するのをやめました。BOOKを保存するときは「上書き」を押してください。'); }
    syncAutoUI();
  });
  syncAutoPref();
  function syncAutoUI(){
    const on = !!(fileHandle && bookFile);   // Web版で上書きできるのはドライブのBOOKだけ
    $('workName').hidden = !bookFile; $('workName').innerHTML = bookFile ? `${fileHandle && fileHandle.drive ? '<img class="glogo" src="https://www.gstatic.com/images/branding/productlogos/drive_2026/v2/web-64dp/logo_drive_2026_color_2x_web_64dp.png" alt="" width="16" height="16">' : '<svg class="wpcico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 3.8h9.6v6.9H3.2z"/><path d="M1.5 12.6h13"/></svg>'}<span class="wfn"><b>${bookFile.replace(/[<>&]/g, '')}</b>${fileAt ? `<small>${whenText(fileAt)}に${fileAtAuto ? '自動' : ''}保存</small>` : ''}</span>` : ''; $('workName').title = bookFile && fileChanged ? '保存したあとの変更があります' : bookFile && !(fileHandle && fileHandle.drive) ? 'パソコンのBOOKファイル' : ''; $('workName').classList.toggle('chg', !!(bookFile && fileChanged));
    $('workName').classList.toggle('wpc', !!(bookFile && !(fileHandle && fileHandle.drive)));   // パソコンのBOOKファイル：パソコンの絵で、ドライブのBOOKと見分ける
    // 変更があるときは、文字ではなく「上書き」ボタンの色で知らせる
    const chg = !!(on && fileChanged); $('workOver').classList.toggle('chg', chg); $('workOver').title = chg ? '保存したあとの変更があります' : '';   // 「上書き」は見れば分かるので、変更があるときだけ知らせる
    $('workOver').hidden = !on; $('workSaveLbl').textContent = on ? '別名' : matchMedia('(pointer:coarse) and (max-width:600px)').matches ? '保存' : 'BOOKを保存';
    $('workSave').setAttribute('aria-label', on ? '別名で保存' : 'BOOKを保存');
    $('workSave').querySelector('svg').innerHTML = on ? '<path d="M3 2.5h7l2 2v4"/><path d="M3 2.5v11h5.5"/><path d="M5.5 2.5v3h4v-3"/><path d="M12.2 10v5M9.7 12.5h5"/>' : '<path d="M8 2v8m-3.2-3.2L8 10l3.2-3.2M3 12.5h10"/>';   // 別名：保存＋（新しく作る）
    $('workSave').title = on ? '別名で保存・名前を変更' : '';
    $('autoTime').textContent = '';
    $('autoTime').hidden = !$('autoTime').textContent;
    if(WEB) mergeDriveName();
  }
  // 保存したあとのポップアップ：どこに何を保存したかと、自動保存の案内
  function showSaved(over){
    const n = slots.filter(Boolean).length;
    $('savedTitle').textContent = over ? '変更内容を保存しました。' : 'BOOKを保存しました。';
    $('savedInfo').textContent = `${fileHandle && fileHandle.drive ? 'Google ドライブ ' : ''}「${bookFile}」　${pagesValue()}ページ・写真${n}枚`;
    $('savedAuto').textContent = autoOn ? 'これからは、変更があると3分ごとに自動で保存します。' : autoPref() ? '' : '自動保存はオフです（詳細設定で変えられます）。変更したら「上書き」を押してください。';
    $('savedAuto').hidden = !$('savedAuto').textContent;
    syncAutoUI(); $('savedModal').hidden = false; $('savedOk').focus();
  }
  const closeSaved = () => { $('savedModal').hidden = true; };
  $('savedOk').addEventListener('click', closeSaved);
  $('savedModal').addEventListener('keydown', e => { if(e.key === 'Escape' || e.key === 'Enter') closeSaved(); });
  // 3分毎の自動保存。Googleとつなぎ直したときにも、待っていた分をすぐ保存する
  let autoTicking = false;
  async function autoTick(){
    if(autoTicking) return; autoTicking = true;
    try{ await autoTickBody(); } finally { autoTicking = false; }
  }
  setInterval(autoTick, 180000);
  async function autoTickBody(){
    if(!autoOn || !fileHandle || !hasWork() || (fileSig && sigOf(buildProject()) === fileSig)) return;
    // Web版：Googleとの接続が切れていたら、つなぎ直すまで待つ（自動保存はONのまま）
    if(fileHandle.drive && !gValid()){ gSync(); status('Google ドライブとの接続が切れたので、自動保存を待っています。右上の「つなぐ」を押すと再開します。'); return; }
    try{
      if(fileHandle.drive) await driveSave(fileHandle);
      else {
        if(fileHandle.queryPermission && (await fileHandle.queryPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('perm');
        await writeTo(fileHandle, await projectBlob(true));
      }
      syncedToFile();
      fileAt = Date.now(); fileAtAuto = true; syncAutoUI();
    }catch(e){ autoOn = false; syncAutoUI(); status('BOOKへの自動保存が止まりました。「上書き」を押すと、そこからまた自動で保存します。'); }
  }

