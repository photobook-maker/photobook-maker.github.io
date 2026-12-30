  // ---------- Web版の画面 ----------
  const esc2 = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function gSync(){
    if(!WEB) return;
    try{ shareSub(); if(gValid()) setTimeout(shareSweep, 4000); }catch(e){}
    styBkSync();
    const b = $('gConn'); b.hidden = false;
    b.innerHTML = `<img class="glogo" src="https://www.gstatic.com/images/branding/productlogos/drive_2026/v2/web-64dp/logo_drive_2026_color_2x_web_64dp.png" alt="" width="16" height="16">` + (gValid() ? '' : GD.email ? '<em>つなぐ</em>' : '<span>Google ドライブとつなぐ</span>');   // つないでいるときはロゴだけ（アカウントはマウスを乗せると出る）
    b.classList.toggle('off', !gValid());
    b.title = gValid() ? `ドライブのフォルダを開く\n（${GD.email}）` : 'ログインして、保存先のアカウントを選びます';
    mergeDriveName();
  }
  // ドライブのBOOKを編集中は、ロゴのボタンとファイル名を1つにまとめる（ファイル名を押すと、ロゴのボタンと同じ動き）
  function mergeDriveName(){
    const n = $('workName'), b = $('gConn'), merged = !!(fileHandle && fileHandle.drive && bookFile && !n.hidden);
    const pc = !!(bookFile && !(fileHandle && fileHandle.drive) && !n.hidden);   // パソコンのBOOKファイルを開いているときは、ドライブのボタンは出さない
    b.hidden = merged || pc;
    try{ shareSub(); shareLiveCheck(); }catch(e){}
    n.classList.toggle('wclick', merged); n.classList.toggle('woff', merged && !gValid());
    if(merged){
      n.setAttribute('role', 'button'); n.tabIndex = 0;
      n.title = (gValid() ? `ドライブのフォルダを開く\n（${GD.email}）` : 'Google ドライブとのつながりが切れています。押すとつなぎ直します');   // BOOKの名前と保存時刻は見えているので、繰り返さない
      const sm = n.querySelector('.wfn small'), re = n.querySelector('.wre');
      if(gValid()){ if(re) re.remove(); } else if(sm && !re) sm.insertAdjacentHTML('beforeend', '<em class="wre">・つなぎ直す</em>');
    } else { n.removeAttribute('role'); n.removeAttribute('tabindex'); }
  }
  if(WEB){
    $('shareBook').addEventListener('click', () => shareBook());
    $('workName').addEventListener('click', () => { if($('workName').classList.contains('wclick')) $('gConn').click(); });
    $('workName').addEventListener('keydown', e => { if((e.key === 'Enter' || e.key === ' ') && $('workName').classList.contains('wclick')){ e.preventDefault(); $('gConn').click(); } });
    $('gConn').addEventListener('click', async () => {
      if(gValid()){
        const book = !!(fileHandle && fileHandle.drive && fileHandle.folderId && bookFile);
        askYesNo('Google ドライブを開きますか？', `<p>${book ? `「${esc2(bookFile)}」を保存している` : '「PHOTO BOOK MAKER」の'}フォルダを、新しいタブで開きます。</p>`, async () => {
          const url = id => `https://drive.google.com/drive/folders/${encodeURIComponent(id)}?authuser=${encodeURIComponent(GD.email)}`;
          const id = book ? fileHandle.folderId : GD.root;
          if(id){ window.open(url(id), '_blank', 'noopener'); return; }
          const w = window.open('about:blank', '_blank');   // 押した直後に開かないと、ブラウザに止められるため先に開いておく
          try{ const r = await gRoot(); if(w) w.location.href = url(r); }catch(e){ if(w) w.close(); status('フォルダを開けませんでした。'); }
        }, '開く', 'キャンセル');
      }
      else if(await gEnsure(true)) status(`「${GD.email}」のGoogle ドライブと連携しました。`);
    });
    gSync();
  }
  // カードの × ：アーカイブする（データは残す）か、ゴミ箱に移すか
  function askBookRemove(f, done){
    delTitle(nounOf(f));
    const m = $('bookDelModal'); $('bookDelName').textContent = `「${f.name}」`; m.hidden = false; $('bookDelCancel').focus();
    const close = () => { m.hidden = true; $('bookDelHide').onclick = $('bookDelTrash').onclick = $('bookDelCancel').onclick = null; document.removeEventListener('keydown', esc); };
    const esc = e => { if(e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    $('bookDelCancel').onclick = close;
    $('bookDelHide').onclick = async () => { close();
      try{ await gPatch(f.id, { appProperties: { hidden: '1' } }); }catch(e){ status('アーカイブできませんでした。もう一度お試しください。'); return; }
      track('book_remove', { remove_action: 'アーカイブ', remove_place: 'ドライブ' });
      status(`「${f.name}」をアーカイブしました。データは Google ドライブに残っています（最初の画面の「アーカイブ」から戻せます）。`); done(); };
    $('bookDelTrash').onclick = () => { close(); bookTrash(f, done); };
  }
  // Google ドライブから削除（写真ごとゴミ箱へ）：取り消しにくい操作なので、警告の窓で確かめる
  // この BOOK の共有リンク（共有フォルダに付けた BOOK のフォルダの印、なければ BOOK の番号で探す。共有フォルダがなければ作らない）
  async function bookShares(f){
    const root = await gRoot();
    const sr = await gList(`'${root}' in parents and appProperties has { key='pbm' and value='shares' } and trashed=false`, 'files(id)');
    if(!sr.length) return [];
    const all = await gList(`'${sr[0].id}' in parents and appProperties has { key='pbm' and value='share' } and trashed=false`, 'files(id,name,appProperties)');
    const hit = all.filter(x => (x.appProperties || {}).bf === f.id);
    const rest = all.filter(x => !(x.appProperties || {}).bf && (x.appProperties || {}).book);
    if(rest.length && (f.appProperties || {}).json){
      try{ const id = (await gJson(`${GAPI}/drive/v3/files/${f.appProperties.json}?alt=media`)).id; if(id) hit.push(...rest.filter(x => x.appProperties.book === String(id))); }catch(e){}
    }
    return hit;
  }
  async function bookTrash(f, done){
    // 窓はすぐ出す。共有リンクの有無はドライブに聞いてから、わかった時点で一文を足す（待ってから窓を出すと、×を押してから間があく）
    const shP = bookShares(f).catch(e => { console.warn(e); return []; });
    askYesNo('Google ドライブから削除します', `<p><b>「${esc2(f.name)}」</b>を、写真ごと Google ドライブのゴミ箱に移します。この端末の一時保存も消します。<span class="shnote"></span></p><p class="warnsub">ゴミ箱からは30日のあいだ戻せます。30日たつと、自動で完全に消えます。</p>`, async () => {
      try{ await gPatch(f.id, { trashed: true }); }catch(e){ status('削除できませんでした。もう一度お試しください。'); return; }
      // この端末に残る控えも消す（残ると「この端末」の段に出てきて、もう一度消すことになる）
      try{
        if(window.PBMCollage) await window.PBMCollage.dropDrive(f.id);
        for(const w of await worksAll()) if(w.handle && w.handle.drive && w.handle.folderId === f.id) await deleteWork(w.id);
        await renderRecent();
      }catch(e){ console.warn(e); }
      track('book_remove', { remove_action: '削除', remove_place: 'ドライブ' });
      const sh = await shP;
      // この BOOK の共有リンクも一緒にゴミ箱へ（見る人は開けなくなる）
      for(const x of sh){ try{ await gPatch(x.id, { trashed: true }); if((x.appProperties || {}).pw === '1') sharePwSave(x.id, ''); }catch(e){ console.warn(e); } }
      if(sh.length) shCache = null;
      if(fileHandle && fileHandle.drive && fileHandle.folderId === f.id){ fileHandle = null; autoOn = false; syncAutoUI(); }
      status(`「${f.name}」を Google ドライブのゴミ箱に移しました。30日のあいだは、ドライブのゴミ箱から戻せます。`); done();
    }, `この${nounOf(f)}を削除`, 'キャンセル');
    $('pagesModal').classList.add('warn');
    shP.then(sh => { const n = $('pagesMsg').querySelector('.shnote'); if(sh.length && n && !$('pagesModal').hidden) n.innerHTML = '<br>BOOK共有のリンクも見られなくなります。'; });
  }
  function syncHidToggle(n){
    const b = $('driveShowHid'); b.hidden = !n || GD.showHid;   // 「アーカイブ」の窓では出さない
    b.textContent = `アーカイブ（${n}冊）`;
  }
  // 起動画面のドライブの段：５冊ずつ、左右の矢印で横に送る（画面は切り替えない）
  // BOOKのカードの横の列：マウスで掴んで左右にスライドできる（6px 以上動かしたらスライド。そのときは離したあとのクリックを無視）
  { let st = null, eatClick = false;
    document.addEventListener('pointerdown', e => {
      if(e.pointerType !== 'mouse' || e.button !== 0) return;
      const row = e.target.closest && e.target.closest('.strlist');
      if(!row || row.scrollWidth <= row.clientWidth + 2 || getComputedStyle(row).overflowX === 'visible') return;
      st = { row, x: e.clientX, left: row.scrollLeft, moved: false, id: e.pointerId };
    }, true);
    document.addEventListener('pointermove', e => {
      if(!st || e.pointerId !== st.id) return;
      if(st.row._arcOn) return;
      const dx = e.clientX - st.x;
      if(!st.moved){ if(Math.abs(dx) < 6) return; st.moved = true; st.row.classList.add('strdrag'); try{ getSelection().removeAllRanges(); }catch(_){} }
      st.row.scrollLeft = st.left - dx; e.preventDefault();
    }, true);
    const up = e => { if(!st || (e && e.pointerId !== st.id)) return; if(st.moved){ eatClick = true; st.row.classList.remove('strdrag'); setTimeout(() => { eatClick = false; }, 0); } st = null; };
    document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true);
    document.addEventListener('click', e => { if(eatClick){ e.preventDefault(); e.stopPropagation(); eatClick = false; } }, true);
    document.addEventListener('dragstart', e => { if(e.target.closest && e.target.closest('.strlist')) e.preventDefault(); }, true);   // 写真をつまんだときに、画像そのものを引きずらない
  }
  function setupCarousel(row){
    const box = row.parentElement; box.classList.add('gcar');
    let L = box.querySelector('.carL'), Rt = box.querySelector('.carR');
    if(!L){
      L = document.createElement('button'); L.type = 'button'; L.className = 'strmore carL'; L.innerHTML = '<span>‹</span>'; L.title = L.ariaLabel = '前へ';
      Rt = document.createElement('button'); Rt.type = 'button'; Rt.className = 'strmore carR'; Rt.innerHTML = '<span>›</span>'; Rt.title = Rt.ariaLabel = '次へ';
      const page = d => row.scrollBy({ left: d * Math.max(200, row.clientWidth - 52), behavior: 'smooth' });
      L.addEventListener('click', () => page(-1)); Rt.addEventListener('click', () => page(1));
      row.addEventListener('scroll', () => sync(), { passive: true });
      box.append(L, Rt);
    }
    const sync = () => {
      const top = row.offsetTop + row.offsetHeight / 2 - 20; L.style.top = Rt.style.top = top + 'px';
      L.hidden = row.scrollLeft < 4; Rt.hidden = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
    };
    row.scrollLeft = 0; requestAnimationFrame(sync);
    box._carSync = sync;
  }
  // 一覧が届くまで隠していた「この端末」のカードを出す（このあと、ドライブにもあるものは改めて隠す）
  function showWaiting(){
    const cards = document.querySelectorAll('#stRecentList .strcard[data-wait]'); if(!cards.length) return;
    cards.forEach(c => { delete c.dataset.wait; c.hidden = false; }); $('stRecent').hidden = false;
  }
  // ドライブのBOOKをカードで並べる（最初の画面と「BOOKを開く」で共通）
  async function driveCards(row, onOpen, limit){
    row.innerHTML = '<p class="strnote">読み込んでいます…</p>';
    let list = [];
    try{ list = await gBooks(); }catch(e){ row.innerHTML = '<p class="strnote">Google ドライブから読み込めませんでした。</p>'; if(row.id === 'stDriveList') showWaiting(); return 0; }
    const full = list; reportBookCount(full.length, 'ドライブ');
    // アーカイブしたBOOK（データはドライブに残っている）。「アーカイブ」の窓に出す
    const isHid = f => (f.appProperties || {}).hidden === '1';
    const clgAll = window.PBMCollage && ['stDriveList', 'driveList'].includes(row.id) ? await window.PBMCollage.drive() : [];
    const nHid = list.filter(isHid).length + clgAll.filter(c => isHid(c._f)).length; if(row.id === 'driveList') syncHidToggle(nHid + locArcN);
    const hidOnly = row.id === 'driveList' && GD.showHid;   // 「アーカイブ」の窓：アーカイブしたものだけ
    if(row.id === 'driveList'){ $('driveTitle').textContent = hidOnly ? 'アーカイブ' : 'Google ドライブから開く'; $('driveAcct').hidden = hidOnly; $('driveLocal').hidden = hidOnly; }   // アーカイブの窓は、BOOKと［閉じる］だけ
    list = list.filter(f => hidOnly ? isHid(f) : !isHid(f));
    // 並べ替えた並び（ドライブに覚えた番号）。まだ番号のないBOOKは先頭に
    if(!hidOnly){ const ao = f => { const v = (f.appProperties || {}).ao; return v != null && v !== '' && isFinite(v) ? +v : -1; }; list = list.map((f, i) => [f, i]).sort((x, y) => ao(x[0]) - ao(y[0]) || x[1] - y[1]).map(x => x[0]); }
    row.innerHTML = list.length ? '' : `<p class="strnote">${hidOnly ? 'アーカイブしたBOOKはありません。' : nHid ? 'ここに表示するBOOKはありません。' : 'まだGoogle ドライブに保存したBOOKはありません。'}</p>`;
    const z = n => String(n).padStart(2, '0');
    // 起動画面：横スクロールしないで並ぶ数だけ（入りきらない分は「すべて見る」）
    const carousel = limit === 'fit'; if(carousel){ const w = row.clientWidth || 860, cw = 150; /* どの画面でも同じ大きさ（狭い画面では横にスクロール） */ $('startModal').style.setProperty('--cw', cw + 'px'); limit = 0; }
    const all = list.length; if(limit && all > limit) list = list.slice(0, limit);
    // 「まだ保存していない作業」のカードも、ドライブ側の今の名前に合わせる
    if(row.id === 'stDriveList'){ const nm = {}; full.forEach(f => { nm[f.id] = f.name; }); document.querySelectorAll('#stRecentList .strcard[data-fid]').forEach(c => { const n = nm[c.dataset.fid], el = c.querySelector('.strfname'); if(n && el && el.textContent !== n){ el.innerHTML = srcIcon(true) + esc2(n).replace(/_/g, '_<wbr>'); el.title = n; c.removeAttribute('data-gtip'); c.title = n; } }); }
    // ドライブのBOOKを、この端末で変えたまま保存していないとき：カードは1枚にまとめる（「この端末」の段からは消して、ドライブのカードに印を付ける）
    const pend = {};
    if(row.id === 'stDriveList'){
      showWaiting();
      const ids = new Set(full.filter(f => !isHid(f)).map(f => f.id));   // アーカイブしたBOOKの、保存していない作業は出したままにする
      document.querySelectorAll('#stRecentList .strcard[data-fid]').forEach(c => { if(!ids.has(c.dataset.fid)) return; pend[c.dataset.fid] = { wid: c.dataset.wid, at: +c.dataset.at }; c.hidden = true; });
      if(![...document.querySelectorAll('#stRecentList .strcard')].some(c => !c.hidden)) $('stRecent').hidden = true;
    }
    list.forEach(f => {
      const a = f.appProperties || {}, d = new Date(f.modifiedTime), card = document.createElement('div');
      const hid = isHid(f);
      card.className = 'strcard ' + (KIND_CLS[a.kind] || 'c1') + (hid && !hidOnly ? ' strhid' : ''); card.dataset.aid = 'd:' + f.id; card._f = f;
      card.innerHTML = `<div class="strkind"><i class="strdot"></i>${esc2(KIND_NAME[a.kind] || 'BOOK')}</div><button type="button" class="strthumb" aria-label="続きから編集する"><span class="strnoimg">…</span></button>`
        + `<div class="strmeta"><small class="strfname" title="${esc2(f.name)}">${hidOnly ? srcIcon(true) : ''}${esc2(f.name).replace(/_/g, '_<wbr>')}</small><small>${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())} 保存</small><small>${a.pages || '?'}P・写真${a.photos || 0}枚・${(a.fmt || 'jpg').toUpperCase()}</small></div>`
        + `<button type="button" class="stredit">✎ 続きから編集</button>${hid ? '<button type="button" class="strdel" title="一覧に戻す・削除" aria-label="一覧に戻す・削除">×</button>' : '<button type="button" class="strdel" title="アーカイブ・削除" aria-label="アーカイブ・削除">×</button>'}`;
      // この端末の変更より後に、ほかの端末でドライブに保存されていたら、ドライブの方が新しい（印は付けず、ドライブの版を開く）
      const pw = pend[f.id] && pend[f.id].at > new Date(f.modifiedTime).getTime() ? pend[f.id] : null;
      if(pw){
        const pd = new Date(pw.at);
        card.classList.add('strpending');
        card.querySelector('.strmeta').insertAdjacentHTML('beforeend', `<small class="strfile">保存していない変更あり（${pd.getMonth() + 1}/${pd.getDate()} ${z(pd.getHours())}:${z(pd.getMinutes())}）</small>`);
      }
      // 保存していない変更があるときは、新しい方（この端末の版）を開く
      const openIt = pw ? async () => { try{ await openWork(pw.wid); stClose(); }catch(e){ onOpen(f); } } : () => onOpen(f);
      card.querySelector('.strthumb').addEventListener('click', openIt);
      card.title = f.name;   // カードにカーソルを乗せると、BOOKの名前を全部出す
      const refresh = () => { if(!$('driveModal').hidden) openDriveModal(); if(!$('startModal').hidden) renderDriveStart(); };
      // アーカイブの × ：「一覧に戻す」か「全て削除する」を選ぶ（削除は、このあと警告の窓で確かめる）
      if(hid) card.querySelector('.strdel').addEventListener('click', () => askChoice2(f.name, { html: '<b>一覧に戻す</b><small>最初の画面の一覧に戻して、続きから編集できるようにします。</small><span class="sdgo sub">一覧に戻す</span>', go: async () => {
        try{ await gPatch(f.id, { appProperties: { hidden: null } }); }catch(e){ status('戻せませんでした。もう一度お試しください。'); return; }
        track('book_remove', { remove_action: '一覧に戻す', remove_place: 'ドライブ' });
        status(`「${f.name}」を一覧に戻しました。`); refresh();
      } }, { html: '<b>全て削除する</b><small>写真ごと Google ドライブのゴミ箱に移します。30日のあいだは、ドライブのゴミ箱から戻せます。</small><span class="sdgo del">削除</span>', go: () => bookTrash(f, refresh) }));
      else card.querySelector('.strdel').addEventListener('click', () => askBookRemove(f, refresh));
      card.querySelector('.stredit').addEventListener('click', openIt);
      if(a.thumb) gGet(a.thumb).then(b => { card.querySelector('.strthumb').innerHTML = `<img src="${URL.createObjectURL(b)}" alt="">`; }).catch(() => {});
      row.appendChild(card);
    });
    if(clgAll.length){
      const clg = clgAll.filter(c => isHid(c._f) === (row.id === 'driveList' && !!GD.showHid));
      row.querySelectorAll('.strcard[data-clg]').forEach(c => c.remove());
      if(clg.length){ const note = row.querySelector('.strnote'); if(note) note.remove(); clg.forEach(c => row.appendChild(c)); }
      // この端末にも同じ作品があるときは、1枚にまとめる。保存していない変更があれば印を付けて、この端末の版を開く
      if(row.id === 'stDriveList') clgAll.forEach(c => {
        const loc = document.querySelector(`#stRecentList .strcard[data-cfid="${CSS.escape(c._f.id)}"]`); if(!loc) return;
        if(isHid(c._f) && !loc.dataset.synced) return;   // アーカイブした作品の、保存していない変更は出したままにする
        loc.hidden = true;
        if(loc.dataset.synced || +loc.dataset.t <= new Date(c._f.modifiedTime).getTime()) return;
        const d = new Date(+loc.dataset.t), z = n => String(n).padStart(2, '0');
        c.classList.add('strpending');
        c.querySelector('.strmeta').insertAdjacentHTML('beforeend', `<small class="strfile">保存していない変更あり（${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}）</small>`);
        c.querySelectorAll('.strthumb,.stredit').forEach(b => b.addEventListener('click', e => { e.stopImmediatePropagation(); loc._open(); }, true));
      });
      if(row.id === 'stDriveList' && ![...document.querySelectorAll('#stRecentList .strcard')].some(o => !o.hidden)) $('stRecent').hidden = true;
      // 本とコラージュを、保存した新しい順に。並べ替えたものは、その並びのまま
      const key = c => { const f = c._f, ao = f && f.appProperties && f.appProperties.ao; return ao != null && ao !== '' && isFinite(ao) ? [1, +ao] : [0, -new Date(f ? f.modifiedTime : 0)]; };
      [...row.querySelectorAll(':scope > .strcard')].sort((x, y) => { const a = key(x), b = key(y); return a[0] - b[0] || a[1] - b[1]; }).forEach(c => row.appendChild(c));
    }
    if(carousel) setupCarousel(row);
    if(!hidOnly) arcSortable(row, true);
    shareMarkCards(row);   // アーカイブの窓も同じ：アーカイブしても共有リンクは公開中のままなので
    if(row.id === 'stDriveList'){ arcDriveN = nHid; syncArcLinks(); }   // 最初の画面の「アーカイブ（〇冊）」は、この端末の分と合わせて1つ
    // 「アーカイブ」の窓：ドライブの分のあとに、この端末（パソコンのBOOKファイル）の分も並べる
    if(hidOnly){
      const loc = await arcHidden();
      if(loc.length){ const note = row.querySelector('.strnote'); if(note) note.remove(); loc.forEach(a => row.appendChild(locArcCard(a, () => openDriveModal()))); }
      arcSortable(row);
    }
    return all;
  }
  // 「〇〇 の「PHOTO BOOK MAKER」フォルダ」を、Google ドライブのそのフォルダへのリンクに
  async function gFolderLink(el){
    if(!el || !gValid()) return;
    try{ const id = await gRoot(); if(!id || !el.isConnected) return;
      // ドライブ側でフォルダ名を変えていても、実際の名前で表示する
      const fold = el.classList.contains('gfold'); let fname = 'PHOTO BOOK MAKER';
      try{ const r = await gJson(`${GAPI}/drive/v3/files/${encodeURIComponent(id)}?fields=name`); if(r && r.name){ fname = r.name; if(!fold) el.textContent = `${GD.email} の「${r.name}」フォルダ`; } }catch(e){}
      if(!el.isConnected) return;
      const a = document.createElement('a'); a.className = 'gwhere glink'; a.target = '_blank'; a.rel = 'noopener';
      a.href = `https://drive.google.com/drive/folders/${encodeURIComponent(id)}?authuser=${encodeURIComponent(GD.email)}`;
      a.title = 'ドライブのフォルダを開く'; const ext = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5 7.5 8.5M12 9.5v4H2.5V4h4"/></svg>';
      if(fold){ a.className = 'gpill gfoldbtn'; a.innerHTML = '<img class="gfi glogo" src="https://www.gstatic.com/images/branding/productlogos/drive_2026/v2/web-64dp/logo_drive_2026_color_2x_web_64dp.png" alt="" width="15" height="15">フォルダを開く' + ext; }   // Google ドライブのフォルダだと分かるように、ドライブのアイコン
      else a.innerHTML = el.innerHTML + ext;
      el.replaceWith(a);
    }catch(e){}
  }
  // Google ドライブの保存容量（全体）と、このツールで使っている分
  const gSize = n => { const G = 1024 ** 3, f = v => String(Number(v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2))); return n >= 1024 * G ? f(n / 1024 / G) + ' TB' : n >= G ? f(n / G) + ' GB' : Math.max(1, Math.round(n / 1024 ** 2)) + ' MB'; };   // Google と同じ数え方（15 GB など）
  // アカウントのアイコン：Google と同じ写真（なければ名前の頭文字）
  function gAvatar(){
    const av = $('stDriveAv'); if(!av || !GD.email) return;
    let u = null; try{ u = JSON.parse(localStorage.getItem('pbm-gav') || 'null'); }catch(e){}
    if(!u || u.e !== GD.email) u = { e: GD.email, n: '', p: '' };
    const ch = (u.n || GD.email).trim().charAt(0).toUpperCase();
    av.textContent = ch; av.classList.remove('img');
    if(u.p){ const im = new Image(); im.alt = ''; im.referrerPolicy = 'no-referrer'; im.onload = () => { av.textContent = ''; av.appendChild(im); av.classList.add('img'); }; im.src = u.p.replace(/=s\d+(-c)?$/, '=s64-c'); }
    $('stDriveAcctBtn').title = u.n ? `${u.n}（${GD.email}）` : GD.email;
  }
  async function gQuota(el){
    if(!el || !gValid()) return;
    try{
      const ab = (await gJson(`${GAPI}/drive/v3/about?fields=storageQuota(limit,usage),user(displayName,photoLink,emailAddress)`)) || {}, q = ab.storageQuota || {};
      if(ab.user && ab.user.emailAddress === GD.email){ const u = { e: GD.email, n: ab.user.displayName || '', p: ab.user.photoLink || '' }; try{ localStorage.setItem('pbm-gav', JSON.stringify(u)); }catch(e){} gAvatar(); }
      const used = Number(q.usage) || 0, limit = Number(q.limit) || 0;
      const pct = limit ? Math.min(100, used / limit * 100) : 0;
      const gs = n => gSize(n).replace(' ', '');
      el.innerHTML = `${limit ? `<i class="gqbar${pct >= 90 ? ' full' : ''}"><i style="width:${pct.toFixed(1)}%"></i></i>` : ''}<span class="gqtext">${limit ? `${gs(used)}/${gs(limit)}` : `${gs(used)} 使用`}</span>`;
      el.title = `Google アカウントの保存容量（ドライブ・Gmail・Google フォトで共有）：${limit ? `${gSize(limit)} 中 ${gSize(used)}（${Math.round(pct)}%）` : gSize(used)} を使用。`;
      el.hidden = false;
    }catch(e){}
  }
  // 「PHOTO BOOK MAKER」フォルダで使っている容量（このツールで保存した写真・設定・サムネイル）
  async function gMine(el){
    if(!el || !gValid()) return;
    try{
      let mine = 0;
      (await gList(`trashed=false and (appProperties has { key='pbm' and value='photo' } or appProperties has { key='pbm' and value='json' } or appProperties has { key='pbm' and value='thumb' } or appProperties has { key='pbm' and value='font' } or appProperties has { key='pbm' and value='asset' } or appProperties has { key='pbm' and value='preview' })`, 'files(quotaBytesUsed)')).forEach(f => { mine += Number(f.quotaBytesUsed) || 0; });
      if(!el.isConnected) return;
      el.textContent = `${gSize(mine).replace(' ', '')}使用中`; el.title = `このツールで保存した写真・設定などが使っている容量：${gSize(mine)}`; el.hidden = false;
    }catch(e){}
  }
  async function renderDriveStart(){
    if(!WEB) return;
    const box = $('stDrive'); box.hidden = false; if(!gValid()) $('stDriveQuota').hidden = true;
    const cloud = '<img class="glogo" src="https://www.gstatic.com/images/branding/productlogos/drive_2026/v2/web-64dp/logo_drive_2026_color_2x_web_64dp.png" alt="" width="16" height="16">';
    $('stDriveAcct').innerHTML = GD.email && gValid() ? `<span class="gwhere gfold">フォルダを開く</span>` : '';
    $('stDriveMine').hidden = true; $('stDriveQuota').hidden = !gValid() || $('stDriveQuota').hidden;
    $('stDriveAcctBox').hidden = !GD.email;
    if(GD.email){ $('stDriveEmail').textContent = GD.email; gAvatar(); $('stDriveMenuInfo').textContent = `${GD.email} の Google ドライブに保存しています。`; }
    if(!$('stDriveSwitch').dataset.on){ $('stDriveSwitch').dataset.on = '1';
      const menu = $('stDriveMenu'), btn = $('stDriveAcctBtn');
      const closeM = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
      btn.addEventListener('click', e => { e.stopPropagation(); const o = menu.hidden; menu.hidden = !o; btn.setAttribute('aria-expanded', String(o));
        if(o){   // 窓の下に見切れないよう、入りきらなければ上に開く（上にも足りなければ、下に開いて見える位置までスクロール）
          menu.classList.remove('up');
          const sh = btn.closest('.startsheet') || document.documentElement, sr = sh.getBoundingClientRect(), br = btn.getBoundingClientRect(), h = menu.offsetHeight + 12;
          const bottom = Math.min(sr.bottom, innerHeight), top = Math.max(sr.top, 0);
          if(br.bottom + h > bottom){ if(br.top - h >= top) menu.classList.add('up'); else menu.scrollIntoView({ block: 'nearest' }); }
        } });
      document.addEventListener('click', e => { if(!menu.hidden && !menu.contains(e.target)) closeM(); });
      menu.addEventListener('keydown', e => { if(e.key === 'Escape'){ closeM(); btn.focus(); } });
      $('stDriveSwitch').addEventListener('click', async () => { closeM(); if(await gSwitch()) renderRecent(); });
      $('stDriveOff').addEventListener('click', () => { closeM();
        askYesNo('Google ドライブとの接続を解除しますか？', `<p>ドライブに保存したBOOKは、そのまま残ります。<br>もう一度つなげば、また表示されます。</p>`, () => { const em = GD.email; gForget(); styFileId = ''; renderRecent(); status(`「${em}」の Google ドライブとの接続を解除しました。`); }, '解除する', 'キャンセル'); }); }
    const connect = async () => { if(await gEnsure(true)){ renderRecent(); status(`「${GD.email}」のGoogle ドライブと連携しました。`); } };
    // つながっていないとき：Google ドライブをおすすめ
    if(!gValid() && !GD.email){
      $('stDriveList').innerHTML = `<div class="ginvite"><p><b>${MOBILE ? 'Google ドライブとつないで使います' : 'Google ドライブとつなぐのがおすすめです'}</b>作ったBOOKを、あなたの Google ドライブに保存できます。<br>同じ Google アカウントなら、パソコン・iPad・スマホ、どの端末からでも編集できます。<br>もちろん、複数のアカウントを使い分けることもできます。<span class="gsafe"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"/></svg><span>写真は、端末からあなたの Google ドライブへ直接保存されるので、安心してお使いいただけます。</span></span></p><div class="gbtns"><button type="button" class="stopen" id="stDriveConn">${cloud}Google ドライブとつなぐ</button></div></div>`;
      $('stDriveConn').addEventListener('click', connect);
      return;
    }
    if(!gValid()){
      $('stDriveList').innerHTML = GD.email
        ? `<div class="greconn"><button type="button" class="stopen" id="stDriveConn">${cloud}Google ドライブに再接続</button><p>写真を守るため、時間があいたら自動でひと休みしますが、再接続すると保存したBOOKがまた表示されます。</p></div>`
        : `<button type="button" class="stopen" id="stDriveConn">${cloud}Google ドライブとつなぐ</button>`;
      $('stDriveConn').addEventListener('click', connect);
      return;
    }
    await driveCards($('stDriveList'), f => openDriveBook(f), 'fit');
    gFolderLink($('stDriveAcct').querySelector('.gwhere'));
    gQuota($('stDriveQuota'));
    gStylesPull();
    gMine($('stDriveMine'));
  }
  // 「BOOKを開く」（Web版）：ドライブのBOOK一覧。パソコンのBOOKファイルも開ける
  async function openDriveModal(){
    if(!(await gEnsure(true))){ status('Google ドライブにつながりませんでした。パソコンのファイルを開くこともできます。'); pickBookFile(); return; }
    $('driveAcct').innerHTML = GD.email ? `<span class="gwhere">${esc2(GD.email)} の「PHOTO BOOK MAKER」フォルダ</span>` : '';
    gFolderLink($('driveAcct').querySelector('.gwhere'));
    $('driveModal').hidden = false;
    await driveCards($('driveList'), f => { $('driveModal').hidden = true; openDriveBook(f); });
  }
  if(WEB){
    $('driveClose').addEventListener('click', () => { $('driveModal').hidden = true; GD.showHid = false; });
    // 窓の外（暗いところ）をクリックしても［閉じる］と同じ。窓の中で押して外で離したときは閉じない
    { const m = $('driveModal'); let downOut = false;
      m.addEventListener('pointerdown', e => { downOut = e.target === m; });
      m.addEventListener('click', e => { if(downOut && e.target === m) $('driveClose').click(); downOut = false; }); }
    $('driveShowHid').addEventListener('click', () => { GD.showHid = !GD.showHid; driveCards($('driveList'), f => { $('driveModal').hidden = true; GD.showHid = false; openDriveBook(f); }); });
    $('driveModal').addEventListener('keydown', e => { if(e.key === 'Escape') $('driveModal').hidden = true; });
    $('driveLocal').addEventListener('click', () => { $('driveModal').hidden = true; pickBookFile(); });
  }
  renderRecent();
  setTimeout(() => { booted = true; }, 0);
  $('startModal').hidden = false;

  if(inArtifact){ window.claude.use('downloads').then(d => { downloads = d; }).catch(() => {}); }
})();
