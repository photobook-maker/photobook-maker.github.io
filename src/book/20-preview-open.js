  // ---------- 下見で先に開く：ドライブのBOOKは、小さな下見の画像で先に開き、本物の写真は裏で受け取って差し替える ----------
  // 本物が全部届くまでは、書き出し・共有リンク・パソコンへのBOOK保存はしない（下見の粗い画像が出ていかないように）
  var pvGen = 0, pvFail = 0, pvShareDue = false;
  const PV_MAX = 1000;   // 下見の画像の長い辺（px）
  function pvBusy(){ return slots.some(it => it && it.pv); }
  // 写真の読み込み（下見→本物の差し替え）が終わっていないときの窓。retry があれば、窓を出したまま待って、終わったらそのまま続ける
  //  tap：続ける前に一度押してもらう（保存先・フォルダを選ぶ窓やログインの窓は、押した直後でないとブラウザに止められるため）
  function pvBlock(retry, tap){
    if(!pvBusy()) return false;
    const cnt = () => new Set(slots.filter(it => it && it.pv).map(it => it.uid)).size;
    const failHtml = n => `<p>読み込めなかった写真が${n}枚あります。<br>BOOKを開き直してください。</p>`;
    if(pvFail || !retry){ askYesNo('写真を読み込み中', pvFail ? failHtml(cnt()) : `<p>しばらくお待ちください。<br>あと${cnt()}枚</p>`, () => {}, '閉じる', ''); $('pagesModal').classList.add('pvw'); return true; }
    let stop = false;
    askYesNo('写真を読み込み中', `<p>しばらくお待ちください。<br>あと<span class="pvn">${cnt()}</span>枚</p>`, () => { stop = true; }, 'やめる', ''); $('pagesModal').classList.add('pvw');   // 読み込み中の窓は、ほかの読み込み中の窓と同じく真ん中にそろえる
    const tick = () => {
      if(stop || $('pagesModal').hidden) return;
      if(pvFail){ stop = true; $('pagesMsg').innerHTML = failHtml(cnt()); $('pagesYes').textContent = '閉じる'; return; }
      if(pvBusy()){ const e = $('pagesMsg').querySelector('.pvn'); if(e) e.textContent = cnt(); setTimeout(tick, 300); return; }
      stop = true;
      const needTap = typeof tap === 'function' ? tap() : !!tap, y = $('pagesYes'), close = y.onclick;
      if(!needTap){ close && close(); retry(); return; }
      $('pagesMsg').innerHTML = '<p>読み込みが終わりました。</p>';
      y.textContent = '続ける'; y.className = 'qbtn save'; y.onclick = () => { close && close(); retry(); };
    };
    setTimeout(tick, 300);
    return true;
  }
  // 同時に n 件ずつ進める
  async function pool(list, n, fn){
    let k = 0;
    await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while(k < list.length){ const j = k++; await fn(list[j], j); } }));
  }
  // 下見の画像を作る（JPG・長い辺 PV_MAX px）
  async function pvMake(src){
    const [w, h] = dims(src), k = Math.min(1, PV_MAX / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .82)); c.width = c.height = 0;
    if(!b) throw new Error('preview');
    return b;
  }
  // 本物の写真が届いたら、同じ写真の場所を差し替える（調整はそのまま）
  async function pvSwap(uid, b, gen){
    for(const it of slots.filter(x => x && x.uid === uid && x.pv)){
      const f = new File([b], it.name || 'photo.jpg', { type: it.pv.type || b.type || 'image/jpeg' });
      const n = await loadFile(f);
      if(gen !== pvGen || !it.pv || it.uid !== uid || !slots.includes(it)){ if(n.url) URL.revokeObjectURL(n.url); continue; }
      if(it.url) URL.revokeObjectURL(it.url);
      it.src = n.src; it.url = n.url; it.file = n.file; it.pw = n.pw; it.ph = n.ph; it.bytes = n.bytes; it.baseThumb = n.baseThumb;
      delete it.pv;
      if(it.rot || it.tilt || it.flipH || it.flipV) makeView(it); else { it.view = null; it.thumb = null; it.base = null; }
    }
  }
  // 裏で本物の写真を受け取る（4枚ずつ同時・届かなければ少し待って2回までやり直す）
  async function pvFetchAll(ids){
    const gen = pvGen; pvFail = 0;
    const uids = [...new Set(slots.filter(it => it && it.pv).map(it => it.uid))];
    if(!uids.length) return;
    await pool(uids, 4, async uid => {
      if(gen !== pvGen || !ids[uid]) return;
      let b = null;
      for(let t = 0; t < 3 && !b; t++){
        if(t) await new Promise(r => setTimeout(r, 1500 * t));
        if(gen !== pvGen) return;
        try{ b = await gGet(ids[uid]); }catch(e){ b = null; }
      }
      if(gen !== pvGen) return;
      if(!b){ pvFail++; return; }
      try{ await pvSwap(uid, b, gen); }catch(e){ pvFail++; }
    });
    if(gen !== pvGen) return;
    flipCache.clear(); renderAll(); if(!cm.hidden) drawCrop();
    if(pvBusy()){ status('Google ドライブから読み込めなかった写真があります。BOOKを開き直してください。'); return; }
    dirty = true; clearTimeout(autoT); autoT = setTimeout(autoSave, 500);   // 本物の写真を、このブラウザにも一時保存
    if(pvShareDue){ pvShareDue = false; shareRefresh(); }
    pvHeal(fileHandle);   // プレビュー画像がない写真の分を、裏で作る
  }
  // ドライブのBOOKを開く
  async function openDriveBook(f){
    let canceled = false;
    const go = async () => {
      if(!(await gEnsure(true))){ status('Google ドライブにつながりませんでした。'); return; }
      status('Google ドライブから開いています…'); gBusy('Google ドライブから開いています', `「${f.name}」を読み込んでいます…`, null);
      // 読み込みの中止：写真を全部受け取り終えるまでは、編集画面に何も入れないので、いつ止めても元のまま
      canceled = false; const cb = $('gBusyCancel'); cb.hidden = false;
      cb.onclick = () => { canceled = true; gBusyOff(); askYesNo('中止しました', '<p>読み込みを中止しました。</p>', () => {}, '閉じる', ''); };
      try{ await go2(); } finally { if(!canceled) gBusyOff(); }
    };
    const go2 = async () => {
      let P;
      try{ P = JSON.parse(await (await gGet(f.appProperties.json)).text()); if(!P || P.app !== 'PHOTO BOOK MAKER') throw 0; }
      catch(e){ if(!canceled) status('このBOOKを開けませんでした。'); return; }
      if(canceled) return;
      const ids = (P.drive && P.drive.photos) || {};
      const pvs = Object.assign({}, (P.drive && P.drive.pv) || {});
      // preview フォルダやプレビュー画像がドライブ側で消されていたら（ゴミ箱も含む）、それは使わず、写真がそろったあとに作り直す
      if(Object.keys(pvs).length){
        try{
          const dir = P.drive.pvDir, live = dir ? new Set((await gList(`'${dir}' in parents and trashed=false`, 'files(id)')).map(x => x.id)) : null;
          for(const uid of Object.keys(pvs)) if(!live || !live.has(pvs[uid][0])) delete pvs[uid];
        }catch(e){}
        if(canceled) return;
      }
      const h = { drive: true, name: f.name, folderId: f.id, jsonId: f.appProperties.json, thumbId: f.appProperties.thumb || '', photoIds: Object.assign({}, ids), photoNames: {}, fontIds: {}, assetIds: Object.assign({}, (P.drive && P.drive.assets) || {}), pvIds: Object.assign({}, pvs), pvDir: (P.drive && P.drive.pvDir) || '' };
      // 装飾の画像を、別のファイルから元のまま戻す
      const A = (P.drive && P.drive.assets) || {};
      for(const arr of Object.values(P.decos || {})) for(const t of (Array.isArray(arr) ? arr : [])){
        if(!t || typeof t.img !== 'string' || !t.img.startsWith('asset:')) continue;
        if(canceled) return;
        const id = A[t.img.slice(6)]; t.img = '';
        if(id){ try{ const b = await gGet(id); t.img = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); }); }catch(e){} }
      }
      // 写真を先に全部受け取る（ここまでなら中止できる）。下見の画像があれば下見を、なければ本物を。4枚ずつ同時に
      const uids = Object.keys(ids), total = uids.length, blobs = {}; let done = 0, usePv = false;
      const pvOk = v => Array.isArray(v) && v[0] && v[1] > 0 && v[2] > 0;
      const got = (uid, b) => {
        blobs[uid] = b;
        status(`Google ドライブから写真を読み込んでいます…（${++done}/${total}）`); gBusy('', `写真 ${done} / ${total} 枚`, done / (total + 1));
        if(b && !b.pbmPv && /^image\//.test(b.type || 'image/')) gBusyImg(b);   // 本物を受け取ったときだけ、その写真を見せる（プレビュー画像は一瞬なので出さない）
      };
      // プレビュー画像は軽いので、全部を同時に
      const rest = uids.filter(uid => !pvOk(pvs[uid]));
      await Promise.all(uids.filter(uid => pvOk(pvs[uid])).map(async uid => {
        let b = null;
        try{ b = await gGet(pvs[uid][0]); if(!/^image\//.test(b.type || 'image/')) b = null; }catch(e){ b = null; }
        if(canceled) return;
        if(b){ b.pbmPv = { id: ids[uid], w: pvs[uid][1], h: pvs[uid][2] }; usePv = true; got(uid, b); }
        else { delete h.pvIds[uid]; rest.push(uid); }   // プレビュー画像が読めなければ、本物を受け取り、次の保存で作り直す
      }));
      if(canceled) return;
      // プレビュー画像がない写真は、本物を4枚ずつ
      await pool(rest, 4, async uid => {
        if(canceled) return;
        let b = null; try{ b = await gGet(ids[uid]); }catch(e){ b = null; }
        if(canceled) return;
        got(uid, b);
      });
      if(canceled) return;
      // ここからは編集画面に入れるので、中止はできない
      $('gBusyCancel').hidden = true; gBusy('', 'ページを広げています…', total ? total / (total + 1) : null);
      const r = await finishOpen(P, async uid => ids[uid] ? blobs[uid] || null : null, {
        name: f.name, handle: h, fileAt: Date.parse(f.modifiedTime) || P.savedAt || 0,
        fonts: async () => { let n = 0; for(const x of (P.drive && P.drive.fonts) || []){ h.fontIds[x.name] = x.id; if(myFonts.includes(x.name)) continue; try{ const data = await (await gGet(x.id)).arrayBuffer(); await registerFont(x.name, data); await fontDbDo('readwrite', st => st.put({ name: x.name, data })); n++; }catch(e){} } if(n) renderMyFonts(); return n; } });
      if(usePv) pvFetchAll(ids);   // 本物の写真は、開いたあとに裏で受け取る（そろったら、プレビュー画像がない写真の分を作る）
      else pvHeal(h);              // はじめから本物で開いたとき：プレビュー画像がない写真の分を、裏で作る
      status(r.missing ? `読み込めなかった写真が${r.missing}枚あります。` : '');   // 開けたことの知らせは出さない（読み込めない写真があるときだけ伝える）
    };
    if(hasWork()) askYesNo('このBOOKを開きますか？', '<p>編集中のBOOKは、この画面から消えます。<br>（自動保存されているので、最初の画面の「続きから作る」から戻せます）</p>', go);
    else go();
  }

