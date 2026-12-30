  // ---------- 共有リンク：見開きを自分の Google ドライブに置いて、リンクを知っている人が本のようにめくって見られる ----------
  // 置き場所：「PHOTO BOOK MAKER / 共有 / （BOOK名）_日時」。見る側はログイン不要（API キーで読むだけ）。ツール側には何も残さない
  const SHARE_LONG = 2400, SHARE_Q = .85, SH_PW_MIN = 6;   // パスワードは6文字以上
  const shareKey = () => (window.PBM_WEB && PBM_WEB.apiKey) || '';
  const shareUrl = m => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?v=${encodeURIComponent(m)}`;   // 見る人に、作った人のドライブの場所は渡さない
  async function shareRoot(){
    const root = await gRoot();
    const f = await gList(`'${root}' in parents and appProperties has { key='pbm' and value='shares' } and trashed=false`, 'files(id,name)');
    return f.length ? f[0].id : (await gCreate({ name: '共有', parents: [root], mimeType: 'application/vnd.google-apps.folder', appProperties: { pbm: 'shares' },
      description: 'PHOTO BOOK MAKER の共有リンク用の写真です。フォルダを消したり共有をやめたりすると、そのリンクは見られなくなります。' })).id;
  }
  // 見る側と同じ読み方（ログインなし・API キー）で、本当に読めるか確かめる
  async function shareCanRead(id){ return (await shareProbe(id)).ok; }
  // 見る人の画面とまったく同じ読み方（ログインなし・APIキーだけ）で読めるか。読めないときは理由も返す
  //  json：設定ファイル（XHR） ／ img：写真（<img>。だめなら見る画面と同じく別の取り出し口も） ／ bin：パスワード付きの写真（XHR）
  function shareProbe(id, kind){
    const api = `${GAPI}/drive/v3/files/${encodeURIComponent(id)}?${kind === 'meta' ? 'fields=description' : 'alt=media'}&key=${encodeURIComponent(shareKey())}`;
    if(kind === 'img'){
      const list = [api + '&t=' + Date.now(), `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w400&t=${Date.now()}`, `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w400`];
      return new Promise(res => { let i = 0; const next = () => { if(i >= list.length) return res({ ok: false, st: 0, why: 'img' });
        const im = new Image(); let done = false; const t = setTimeout(() => { if(!done){ done = true; im.src = ''; next(); } }, 15000);
        im.onload = () => { if(done) return; done = true; clearTimeout(t); res({ ok: true }); };
        im.onerror = () => { if(done) return; done = true; clearTimeout(t); next(); };
        im.src = list[i++]; }; next(); });
    }
    return new Promise(res => {
      const x = new XMLHttpRequest(); x.open('GET', api + '&t=' + Date.now()); x.timeout = 20000; x.responseType = kind === 'bin' ? 'arraybuffer' : 'text';
      x.onload = () => { if(x.status === 200){ if(kind !== 'meta') return res({ ok: true }); try{ const m = JSON.parse(JSON.parse(x.responseText).description || ''); if(m && m.app === 'pbm-share') return res({ ok: true }); }catch(e){} return res({ ok: false, st: 200, why: 'desc' }); }
        let why = ''; try{ const t = kind === 'bin' ? new TextDecoder().decode(x.response) : x.responseText; const j = JSON.parse(t); why = ((j.error && j.error.errors && j.error.errors[0]) || {}).reason || (j.error && j.error.status) || ''; }catch(e){}
        res({ ok: false, st: x.status, why }); };
      x.onerror = () => res({ ok: false, st: 0, why: 'network' }); x.ontimeout = () => res({ ok: false, st: 0, why: 'timeout' });
      x.send();
    });
  }
  // 共有のパスワードの控え：ドライブの「アプリ専用の隠し場所」（appDataFolder）に、暗号化して1つだけ置く。
  // ドライブの画面には出ず、このアプリ以外からは読めない。画面にも出さず、［リンクをコピー］で一緒にコピーするためだけに使う
  const PWSTORE = 'k.bin';
  async function pwKey(){ return shareDeriveKey('pbm-keep|' + (GD.email || ''), new TextEncoder().encode('pbm-share-keep-v1'), 100000); }
  async function appData(fn, quiet){
    try{ return await fn(); }
    catch(e){
      // 隠し場所の許可がまだない（前にもらった鍵）：Google の窓で許可をもらって、もう一度
      if(!quiet && e && (e.status === 403 || e.status === 401) && /insufficient|scope|auth/i.test(e.message || '')){ if(await gEnsure(true, false, true)) return await fn(); }
      throw e;
    }
  }
  async function sharePwRead(){
    return appData(async () => {
      const r = await gJson(`${GAPI}/drive/v3/files?spaces=appDataFolder&q=${encodeURIComponent(`name='${PWSTORE}' and trashed=false`)}&fields=files(id)&pageSize=5`);
      const id = (r.files && r.files[0] && r.files[0].id) || ''; let map = {};
      if(id){
        try{
          const j = await gJson(`${GAPI}/drive/v3/files/${id}?alt=media`);
          const iv = Uint8Array.from(atob(j.iv), c => c.charCodeAt(0)), c = Uint8Array.from(atob(j.c), ch => ch.charCodeAt(0));
          map = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await pwKey(), c))) || {};
        }catch(e){ console.warn(e); map = {}; }
      }
      return { id, map };
    });
  }
  async function sharePwWrite(id, map){
    const e = await shareEnc(await pwKey(), new TextEncoder().encode(JSON.stringify(map)));
    const blob = new Blob([JSON.stringify({ v: 1, iv: e.iv, c: b64(e.c) })], { type: 'application/octet-stream' });
    if(id) await gUpload({}, blob, id); else await gUpload({ name: PWSTORE, parents: ['appDataFolder'] }, blob);
  }
  async function sharePwSave(folderId, pw){
    try{ await appData(async () => { const { id, map } = await sharePwRead(); if(pw) map[folderId] = pw; else delete map[folderId]; await sharePwWrite(id, map); }); }
    catch(e){ console.warn(e); }
  }
  // 片付け：もう無い共有の控えを消す。以前の「_パスワードの控え.json」（共有フォルダの中）があれば、中身を移してゴミ箱へ
  let pwTidied = false;
  async function sharePwTidy(items){
    if(pwTidied || !gValid()) return; pwTidied = true;
    try{
      await appData(async () => {
        const { id, map } = await sharePwRead(); let changed = false;
        try{
          const sroot = await shareRoot();
          const old = await gList(`'${sroot}' in parents and appProperties has { key='pbm' and value='sharepw' } and trashed=false`, 'files(id)');
          for(const f of old){ try{ Object.assign(map, Object.assign(await gJson(`${GAPI}/drive/v3/files/${f.id}?alt=media`) || {}, map)); changed = true; }catch(e){} await gPatch(f.id, { trashed: true }).catch(() => {}); }
        }catch(e){}
        const live = new Set((items || []).map(f => f.id));
        Object.keys(map).forEach(k => { if(!live.has(k)){ delete map[k]; changed = true; } });
        if(changed) await sharePwWrite(id, map);
      }, true);   // 片付けでは Google の窓を出さない
    }catch(e){ console.warn(e); pwTidied = false; }
  }
  // ボタンの下の小さな文字：つながっていないときは、押す前に分かるように
  function shareSub(){ const b = $('shareBook'), sub = b && b.querySelector('.bd'); if(!sub) return;
    // パソコンのBOOKを開いているとき：先にドライブに保存してから作ることを、ボタンに小さく添える
    { const pc = !!(bookFile && !(fileHandle && fileHandle.drive)), mt = b.querySelector('.mt');
      if(mt){ mt.innerHTML = 'Photo Bookリンク' + (pc ? '<small class="msub">ドライブに保存して作成</small>' : ''); }
      b.title = pc ? 'Photo Bookリンクは、Google ドライブに保存したBOOKから作ります。押すと、先にドライブに保存します' : ''; }
    $('hdShare').textContent = (gValid() || GD.email) ? '共有' : '共有（ドライブ連携で使えます）'; }
  // パスワード欄は半角英数字・記号だけ（日本語入力は受け付けない。全角英数は半角に直す）
  function pwAsciiOnly(i){
    i.setAttribute('inputmode', 'email'); i.setAttribute('lang', 'en'); i.style.imeMode = 'disabled';
    let comp = false;
    const fix = () => { const v = i.value, w = v.replace(/[\uFF01-\uFF5E]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[^\x21-\x7E]/g, ''); if(v !== w){ const p = i.selectionStart - (v.length - w.length); i.value = w; try{ i.setSelectionRange(Math.max(0, p), Math.max(0, p)); }catch(e){} } };
    i.addEventListener('compositionstart', () => { comp = true; });
    i.addEventListener('compositionend', () => { comp = false; fix(); });
    i.addEventListener('input', () => { if(!comp) fix(); });
  }
  // 共有の設定を選ぶ窓（パスワード・有効期限）
  // 作成の窓（ed なし）と、Photo Bookリンク設定の窓（ed あり）は同じ窓。設定では今の内容を入れて開き、公開の切り替え・リンク・削除も出す
  //  返り値：作成＝{ pw, exp, sheet, name }／設定＝{ act: 'save', opt } か { act: 'delete' }／閉じた＝null
  function shareAskOpt(ed){
    return new Promise(done => {
      let m = $('shareOpt');
      if(!m){
        m = document.createElement('div'); m.className = 'modal'; m.id = 'shareOpt'; m.hidden = true; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="sheet gpsheet"><div class="shhead"><h3 id="shTitle">写真集の共有リンクを作成</h3><button class="toggle tg" type="button" role="switch" id="shTg" hidden><span class="knob"></span><span class="tl">公開中</span></button></div>
          <p class="shlead">めくって見せる。変更は自動で反映。</p>
          <div class="shsec"><b>Photo Bookリンク名</b><input type="text" id="shName" maxlength="60" autocomplete="off" spellcheck="false" placeholder="PHOTO BOOK"></div>
          <div class="shsec" id="shLinkRow" hidden><b>URL</b><div class="shlink"><input class="shbox" id="shUrl" readonly><a class="icb" id="shOpen" target="_blank" rel="noopener" title="Photo Bookリンクを開く" aria-label="Photo Bookリンクを開く"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></svg></a><button type="button" class="icb" id="shCopy" title="Photo Bookリンク名・URL・パスワード・有効期限をコピー" aria-label="Photo Bookリンク名・URL・パスワード・有効期限をコピー"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></div></div>
          <div class="shsec"><b>リンク保護</b>
            <div class="shgrid">
              <label class="shck"><input type="checkbox" id="shPwOn"><span>パスワードが必要</span></label><input type="text" id="shPw" disabled placeholder="6文字以上（半角英数字・記号）" autocomplete="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore>
              <label class="shck"><input type="checkbox" id="shExpOn"><span>有効期限</span></label><input type="datetime-local" id="shExpD" step="60" disabled>
            </div><p class="sherr" id="shPwErr" hidden>パスワードは6文字以上にしてください。</p></div>
          <div class="shsec"><b>オプション</b><label class="shck"><input type="checkbox" id="shSheet"><span>一覧を含める</span></label></div>
          <div class="actions"><button type="button" class="shdel" id="shDel" hidden>共有リンク削除</button><button type="button" class="qbtn keep" id="shNo">キャンセル</button><button type="button" class="qbtn save" id="shGo">保存</button></div></div>`;
        document.body.append(m);
        bgClose(m, () => $('shNo').click());   // 窓の外を押したら［キャンセル］と同じ
        // パスワードは隠さずに見せる（ふつうの文字欄なので「パスワードを保存しますか？」も出ない）
        pwAsciiOnly($('shPw'));
        // 最後のページに、全部の見開きを並べた一覧を入れるか
        // リンク保護：チェックを入れた項目だけ、右の欄に入力できる
        $('shPwOn').onchange = () => { const on = $('shPwOn').checked, i = $('shPw'); i.disabled = !on; $('shPwErr').hidden = true; if(on) i.focus(); else i.value = ''; };
        $('shPw').addEventListener('input', () => { if($('shPw').value.length >= SH_PW_MIN) $('shPwErr').hidden = true; });
        $('shExpOn').onchange = () => { const on = $('shExpOn').checked, d = $('shExpD'); d.disabled = !on;
          if(on && !d.value){ const t = new Date(Date.now() + 30 * 864e5); d.value = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}T23:59`; }
          if(on) d.focus(); };
      }
      $('shPw').value = ''; $('shPw').disabled = true; $('shPwErr').hidden = true; $('shPwOn').checked = false; $('shExpOn').checked = false; $('shExpD').value = ''; $('shExpD').disabled = true;
      $('shName').value = [workTitle(), (bookFile || '').replace(/\.pbmk?$/i, '')].map(x => (x || '').trim()).filter(Boolean).join(' ');   // 名前の初期値：表紙などの文字＋BOOK名（自由に変えられる）
      $('shTitle').textContent = ed ? 'Photo Bookリンク設定' : '写真集の共有リンクを作成'; $('shTg').hidden = $('shLinkRow').hidden = $('shDel').hidden = !ed;
      const fin = r => { $('shPw').value = ''; m.hidden = true; m.onkeydown = null; done(r); };
      if(ed){
        const two = n => String(n).padStart(2, '0'), dt = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`; };
        $('shName').value = ed.title || '';
        if(ed.pw){ $('shPwOn').checked = true; $('shPw').disabled = false; $('shPw').value = ed.pw; }
        if(ed.exp){ $('shExpOn').checked = true; $('shExpD').disabled = false; $('shExpD').value = dt(ed.exp); }
        $('shSheet').checked = !!ed.sheet;
        $('shUrl').value = ed.url; $('shOpen').href = ed.url;
        // コピー：保存してある内容（Photo Bookリンク名・URL・パスワード・有効期限）。押したら印が ✓ に
        const cp = $('shCopy'); cp.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>'; cp.classList.remove('done'); cp.setAttribute('data-gtip', 'Photo Bookリンク名・URL・パスワード・有効期限をコピー');
        cp.onclick = async () => { if(await shareCopy(shareText(ed.title, ed.url, ed.pw, ed.exp), 'Photo Bookリンク名・URL・パスワード・有効期限をコピーしました。')){ cp.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; cp.classList.add('done'); cp.setAttribute('data-gtip', 'コピーしました'); } };
        // 公開の切り替え：押した瞬間に反映（［保存］は待たない）
        const tg = $('shTg'), look = v => { tg.setAttribute('aria-checked', v ? 'true' : 'false'); tg.querySelector('.tl').textContent = v ? '公開中' : '非公開'; };
        let on = shareOn(ed.f), busy = false; look(on);
        tg.onclick = async () => { if(busy) return; busy = true; const want = !on; look(want); tg.classList.add('busy');
          try{ await shareSet(ed.f, want); on = want; ed.f.permissions = want ? [{ type: 'anyone' }] : []; shareLiveCheck(true); }catch(e){ console.warn(e); look(on); status('切り替えられませんでした。'); } tg.classList.remove('busy'); busy = false; };
        $('shDel').onclick = () => fin({ act: 'delete' });
      }
      $('shNo').onclick = () => fin(null);
      $('shGo').onclick = () => {
        let exp = 0, pw = '';
        if($('shPwOn').checked){ pw = $('shPw').value; if(pw.length < SH_PW_MIN){ $('shPwErr').hidden = false; $('shPw').focus(); return; } }   // 短いパスワードは総当たりで破られやすい
        if($('shExpOn').checked){ const d = $('shExpD').value; if(!d){ $('shExpD').focus(); return; } exp = new Date(d.length <= 10 ? d + 'T23:59:59' : d).getTime(); if(!(exp > Date.now())){ $('shExpD').focus(); return; } }
        const opt = { pw, exp, sheet: $('shSheet').checked, name: $('shName').value.trim() };
        fin(ed ? { act: 'save', opt } : opt);
      };
      m.onkeydown = e => { if(e.key === 'Escape') fin(null); };
      m.hidden = false;   // Photo Bookリンク名は選択もフォーカスもしない（スマホ・タブレットでキーボードが勝手に出ないように）
    });
  }
  // パスワードから鍵を作る（見る側と同じ作り方）
  async function shareDeriveKey(pw, salt, iter){
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const b64 = u8 => { let s = ''; u8.forEach(c => { s += String.fromCharCode(c); }); return btoa(s); };
  async function shareDec(key, iv, data){ return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, data)); }
  // 共有の設定（v3）：写真は暗号化しない（Google の画像の配信経路から見せるため）。パスワード付きは、題名と写真の並び（どの写真がどこにあるか）を暗号化する
  //  full：share.json の中身（作った人が差し替えに使う。目印 k も入れる）／ desc：share.json の説明欄（見る人はここを読む。ダウンロードを使わない）
  async function shareManBuild(title, pages, exp, key, encBase){
    const head = { app: 'pbm-share', v: 3, at: Date.now() }; if(exp) head.exp = exp;
    const vp = pages.map(p => [p.id, p.w, p.h, +(+(p.seam || .5)).toFixed(4), p.flat ? 1 : 0]);
    const pack = async obj => { if(!key) return obj; const e = await shareEnc(key, new TextEncoder().encode(JSON.stringify(obj))); return { enc: Object.assign({}, encBase, { iv: e.iv, c: b64(e.c) }) }; };
    const full = Object.assign({}, head, await pack({ title, pages })), view = Object.assign({}, head, await pack({ title, p: vp }));
    return { full: new Blob([JSON.stringify(full)], { type: 'application/json' }), desc: JSON.stringify(view) };
  }
  async function shareEnc(key, data){ const iv = crypto.getRandomValues(new Uint8Array(12)); const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data)); return { iv: b64(iv), c }; }
  const shareLimited = e => /sharingRateLimitExceeded|userRateLimitExceeded|rateLimitExceeded/.test((e && (e.reason || e.message)) || '') || (e && e.status === 429);
  async function sharePubRetry(id){ for(let k = 0; ; k++){ try{ return await sharePublic(id); }catch(e){ if((e && e.auth) || shareLimited(e) || k >= 2) throw e; await new Promise(r => setTimeout(r, 2000 * (k + 1))); } } }
  const sharePublic = id => gJson(`${GAPI}/drive/v3/files/${id}/permissions?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'reader', type: 'anyone' }) });
  // ドライブのフォルダ名：「共有の名前_BOOK名_日時」
  function shareFolderName(name){
    const clean = x => (x || '').replace(/[\\/:*?"<>|]+/g, '_').trim();
    const book = clean((bookFile || '').replace(/\.pbmk?$/i, ''));
    const nm = clean(name).slice(0, 80), bk = book.slice(0, 80);
    // 名前にすでに BOOK名 が入っていれば、重ねて付けない。同じ名前のフォルダと重ならないよう、末尾に日時
    return ([nm, bk && !nm.includes(bk) ? bk : ''].filter(Boolean).join('_') || 'PHOTO BOOK') + '_' + stamp();
  }
  // appProperties は「キー＋値」で124バイトまで：収まるように切る
  function fitBytes(t, max){ const enc = new TextEncoder(); let s = String(t || ''); while(s && enc.encode(s).length > max) s = s.slice(0, -1); return s; }
  // この BOOK の共有か：ドライブの BOOK フォルダ → BOOK の印 → フォルダ名の末尾（_BOOK名）の順で見る
  function shareMine(f){
    const ap = f.appProperties || {}, bf = fileHandle && fileHandle.drive && fileHandle.folderId;
    if(bf && ap.bf) return ap.bf === String(bf);
    if(workId && ap.book === String(workId)) return true;
    const book = (bookFile || '').replace(/\.pbmk?$/i, '').replace(/[\\/:*?"<>|]+/g, '_').trim().slice(0, 80);
    const nm = (f.name || '').replace(/_\d{8}-\d{4,6}$/, '');
    return !!book && (nm.endsWith('_' + book) || nm.endsWith(' ' + book) || nm === book);
  }
  // ---------- 共有リンクの中身を、BOOK の保存に合わせて新しくする ----------
  // 見開きごとの目印：見た目を決めるもの（設定・写真と調整・文字やロゴ・空白の指定など）から作る。変わった見開きだけ作り直すため
  const shareSigBase = () => JSON.stringify([currentSettings(), pagesValue(), booklet, tobiraLayout]);
  function pairSig(p, base){
    const slot = i => { const it = slots[i]; if(!it) return null; const o = { u: uidOf(it) }; ADJ.forEach(k => { if(it[k] != null) o[k] = it[k]; }); return o; };
    return strHash(JSON.stringify([base || shareSigBase(), slot(p*2), slot(p*2+1), decoOf(p), wide.has(p), blankSet.has(p*2), blankSet.has(p*2+1), isLocked(p*2), isLocked(p*2+1), isCover(p), +pageSeam(p).toFixed(4)]));
  }
  const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  // 見開き1つを共有用の画像に（パスワード付きなら暗号化）
  async function shareRenderPair(p, key, k){
    const c = document.createElement('canvas');
    exporting = true; try{ compose(p, c, SHARE_LONG); } finally { exporting = false; }
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', SHARE_Q));
    if(!blob) throw new Error('render');
    const pg = { w: c.width, h: c.height, seam: +(((pairUI[p] || {}).seam) || .5).toFixed(4), k };
    let up = blob;
    if(key){ const e = await shareEnc(key, new Uint8Array(await blob.arrayBuffer())); pg.iv = e.iv; up = new Blob([e.c], { type: 'application/octet-stream' }); }
    return { pg, up, blob };
  }
  // 一覧の1枚（めくらずに見せるページ）
  async function shareRenderSheet(key, k){
    const sh = buildSheet(); if(!sh) return null;
    const LONG = 3600, f = Math.min(1, LONG / Math.max(sh.width, sh.height));
    let c = sh; if(f < 1){ c = document.createElement('canvas'); c.width = Math.round(sh.width * f); c.height = Math.round(sh.height * f); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(sh, 0, 0, c.width, c.height); }
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', SHARE_Q)); if(!blob) return null;
    const pg = { w: c.width, h: c.height, seam: 1, flat: 1, k };
    let up = blob;
    if(key){ const e = await shareEnc(key, new Uint8Array(await blob.arrayBuffer())); pg.iv = e.iv; up = new Blob([e.c], { type: 'application/octet-stream' }); }
    return { pg, up, blob };
  }
  // この BOOK の共有（1つの BOOK に1つ）。2つ以上あれば、いちばん新しいもの以外はゴミ箱へ
  async function shareOfBook(items){
    const mine = (items || await shareItems(true)).filter(shareMine).sort((a, b) => String(b.createdTime).localeCompare(String(a.createdTime)));
    for(const f of mine.slice(1)){ try{ await gPatch(f.id, { trashed: true }); if((f.appProperties || {}).pw === '1') sharePwSave(f.id, ''); }catch(e){} }
    return mine[0] || null;
  }
  // BOOK をドライブに保存したあと（上書き・3分毎の自動保存）：共有リンクの中身を、変わった見開きだけ差し替える。URL はそのまま、公開の許可も増やさない
  let shRefreshing = false, shRefreshAgain = false;
  async function shareRefresh(){
    if(pvBusy()){ pvShareDue = true; return; }   // 本物の写真がそろってから差し替える
    if(!WEB || !gValid() || sample) return;
    if(shRefreshing){ shRefreshAgain = true; return; }
    shRefreshing = true;
    try{
      const f = await shareOfBook(); if(!f) return;
      const ap = f.appProperties || {}; if(!ap.m) return;
      const exp = +(ap.exp || 0); if(exp && exp < Date.now()) return;
      const man = await gJson(`${GAPI}/drive/v3/files/${ap.m}?alt=media`); if(!man || man.app !== 'pbm-share') return;
      let key = null, encBase = null, title = man.title || '', mp = man.pages || [];
      if(man.enc){
        const pw = (await sharePwRead()).map[f.id]; if(!pw) return; key = await shareDeriveKey(pw, unb64(man.enc.salt), man.enc.iter); encBase = { salt: man.enc.salt, iter: man.enc.iter };
        try{
          if(man.v >= 3){ const o = JSON.parse(new TextDecoder().decode(await shareDec(key, man.enc.iv, unb64(man.enc.c)))); title = o.title || ''; mp = o.pages || []; }
          else { title = JSON.parse(new TextDecoder().decode(await shareDec(key, man.enc.tiv, unb64(man.enc.t)))).title || ''; }
        }catch(e){ return; }
      }
      const list = allPairs().filter(pairReady); if(!list.length) return;
      const base = shareSigBase(), sigs = list.map(p => pairSig(p, base));
      // 前の形（写真を暗号化していた共有）は、全部を新しい形で作り直す
      const v3 = man.v >= 3, old = v3 ? mp.filter(x => !x.flat) : [], oldSheet = v3 ? mp.find(x => x.flat) : null;
      const legacy = v3 ? [] : mp.map(x => x.id);
      const byK = new Map(); old.forEach(x => { if(x.k && !byK.has(x.k)) byK.set(x.k, x); });
      const used = new Set(), pages = new Array(list.length), todo = [];
      sigs.forEach((k, i) => { const o = byK.get(k); if(o && !used.has(o.id)){ used.add(o.id); pages[i] = o; } else todo.push(i); });
      // 変わった見開きは、新しいファイルとして上げ、古いものはゴミ箱へ（同じファイルを書き換えると、Google の配信の控えに古い写真が残るため）
      const spare = [...old.filter(x => !used.has(x.id)).map(x => x.id), ...legacy];
      let changed = !v3 || todo.length > 0 || old.length !== list.length || old.some((x, i) => !pages[i] || pages[i].id !== x.id);
      for(const i of todo){
        const r = await shareRenderPair(list[i], null, sigs[i]);
        const id = (await gUploadSmall({ name: `${String(i + 1).padStart(2, '0')}.jpg`, parents: [f.id] }, r.up)).id;
        pages[i] = Object.assign(r.pg, { id });
      }
      // 一覧を含める共有なら、一覧も（見開きか設定が変わったときだけ）作り直す
      let sheet = null;
      if(ap.sh === '1' || oldSheet){
        const sk = strHash(sigs.join(',') + base);
        if(oldSheet && oldSheet.k === sk) sheet = oldSheet;
        else {
          const r = await shareRenderSheet(null, sk);
          if(r){ const id = (await gUploadSmall({ name: `${String(list.length + 1).padStart(2, '0')}.jpg`, parents: [f.id] }, r.up)).id; if(oldSheet) spare.push(oldSheet.id); sheet = Object.assign(r.pg, { id }); changed = true; }
        }
      }
      if(!changed) return;
      const mb = await shareManBuild(title, sheet ? [...pages, sheet] : pages, man.exp, key, encBase);
      try{ await gUpload({ description: mb.desc }, mb.full, ap.m); }catch(e){ await gUpload({ description: '' }, mb.full, ap.m); }
      for(const id of spare){ try{ await gPatch(id, { trashed: true }); }catch(e){} }   // 新しい一覧に切り替えてから、古い画像をゴミ箱へ
    }catch(e){ console.warn('share refresh', e); }
    finally{ shRefreshing = false; if(shRefreshAgain){ shRefreshAgain = false; setTimeout(shareRefresh, 1000); } }
  }
  // ---------- Photo Bookリンク設定（作成の窓と同じ窓で、今の内容を見て・変えて・保存） ----------
  // keep：保存のあとに開き直すとき（「保存しています」の窓のまま読み直す）
  async function shareEdit(f, made, keep){
    shareLiveCheck(true);   // メニューの「公開中」を合わせる（作ったとき・設定を保存したとき）
    const ap = f.appProperties || {}; if(!ap.m){ gBusyOff(); return; }
    if(made) gBusy('', '仕上げています…', 1); else if(!keep) gBusy('Photo Bookリンクを開いています', '', null);
    let man = null, pw = '', title = ap.nm || '', mp = [], key = null;
    try{
      // 設定ファイルとパスワードの控えは、同時に読む
      const pwP = ap.pw === '1' ? sharePwRead().then(r => r.map[f.id] || '').catch(() => '') : null;
      man = await gJson(`${GAPI}/drive/v3/files/${ap.m}?alt=media`);
      if(pwP) pw = await pwP; else if(man && man.enc){ try{ pw = (await sharePwRead()).map[f.id] || ''; }catch(e){} }
      title = man.title || title; mp = man.pages || [];
      if(man.enc && pw){
        key = await shareDeriveKey(pw, unb64(man.enc.salt), man.enc.iter);
        if(man.v >= 3){ const o = JSON.parse(new TextDecoder().decode(await shareDec(key, man.enc.iv, unb64(man.enc.c)))); title = o.title || title; mp = o.pages || []; }
        else title = JSON.parse(new TextDecoder().decode(await shareDec(key, man.enc.tiv, unb64(man.enc.t)))).title || title;
      }
    }catch(e){ console.warn(e); }
    gBusyOff();
    if(!man){ askYesNo('共有リンクを開けませんでした', '<p>しばらく時間をおいて、もう一度お試しください。</p>', () => {}, '閉じる', ''); return; }
    const sheetNow = mp.some(x => x.flat) || ap.sh === '1';
    const r = await shareAskOpt({ f, title, pw, exp: +(ap.exp || man.exp || 0), sheet: sheetNow, url: shareUrl(ap.m) });
    if(!r) return;
    if(r.act === 'delete'){
      askYesNo('この共有リンクを削除しますか？', `<p>「${esc2(title)}」のリンクを送った相手は、写真集を見られなくなります。</p>`, async () => {
        try{ await gPatch(f.id, { trashed: true }); if(ap.pw === '1') sharePwSave(f.id, ''); shCache = null; shareLiveCheck(true); status('共有リンクを削除しました。'); }catch(e){ status('削除できませんでした。'); }
      }, '削除', 'キャンセル', () => shareEdit(f));
      $('pagesModal').classList.add('warn');
      return;
    }
    const o = r.opt, newTitle = (o.name || title || 'PHOTO BOOK').trim();
    // パスワードの控えがない前の共有は、中身を読み直せないので、パスワードと一覧はそのまま（題名・期限だけ）
    if(man.enc && !pw && (o.pw || !o.sheet !== !sheetNow)){ askYesNo('変えられない項目があります', '<p>この共有リンクは、パスワードの控えがないため、パスワードと一覧は変えられません。<br>変えたいときは、削除して作り直してください。</p>', () => {}, '閉じる', ''); return; }
    gBusy('Photo Bookリンク設定を保存しています', '', null);
    try{
      // 前の形（写真ごと暗号化）の共有は、まず新しい形に作り直す（見開きを全部作り直すので少し時間がかかる）
      if(man.v < 3 && (o.pw !== pw || !o.sheet !== !sheetNow)){ gBusy('', '見開きを作り直しています', null); while(shRefreshing) await new Promise(r => setTimeout(r, 300)); await shareRefresh(); return shareEditSaved(f, o, newTitle); }
      await shareEditApply(f, man, mp, key, pw, o, newTitle, sheetNow);
      toast('Photo Bookリンク設定を保存しました'); status('Photo Bookリンク設定を保存しました。リンクはそのままです。');
      return shareEdit(f, false, true);   // 保存したあとも、設定の窓は開いたまま（［キャンセル］か窓の外で閉じる）
    }catch(e){ console.warn(e); gBusyOff(); askYesNo('保存できませんでした', `<p>しばらく時間をおいて、もう一度お試しください。</p><p style="font-size:12px;color:var(--muted)">${esc2(e && (e.message || e) || '')}</p>`, () => {}, '閉じる', ''); }
  }
  // 前の形から作り直したあとに、もう一度読み直して設定を当てる
  async function shareEditSaved(f, o, newTitle){
    try{
      const items = await shareItems(), g = items.find(x => x.id === f.id) || f, ap = g.appProperties || {};
      let man = await gJson(`${GAPI}/drive/v3/files/${ap.m}?alt=media`), pw = '', key = null, mp = man.pages || [];
      if(!(man.v >= 3)) throw new Error('convert');
      if(man.enc){ pw = (await sharePwRead()).map[g.id] || ''; key = await shareDeriveKey(pw, unb64(man.enc.salt), man.enc.iter); mp = JSON.parse(new TextDecoder().decode(await shareDec(key, man.enc.iv, unb64(man.enc.c)))).pages || []; }
      await shareEditApply(g, man, mp, key, pw, o, newTitle, mp.some(x => x.flat));
      toast('Photo Bookリンク設定を保存しました'); return shareEdit(g, false, true);
    }catch(e){ console.warn(e); gBusyOff(); askYesNo('保存できませんでした', '<p>しばらく時間をおいて、もう一度お試しください。</p>', () => {}, '閉じる', ''); }
  }
  // 設定を当てる：題名・パスワード・期限・一覧を、設定ファイルとフォルダに書く（写真の画像はそのまま。URLも変わらない）
  async function shareEditApply(f, man, mp, key, pw, o, newTitle, sheetNow){
    let pages = mp.filter(x => !x.flat), sheet = mp.find(x => x.flat) || null, trashIds = [];
    if(o.sheet && !sheet){
      const list = allPairs().filter(pairReady), base = shareSigBase(), sigs = list.map(p => pairSig(p, base));
      const rs = await shareRenderSheet(null, strHash(sigs.join(',') + base));
      if(rs){ const id = (await gUploadSmall({ name: `${String(pages.length + 1).padStart(2, '0')}.jpg`, parents: [f.id] }, rs.up)).id; sheet = Object.assign(rs.pg, { id }); }
    } else if(!o.sheet && sheet){ trashIds.push(sheet.id); sheet = null; }
    // パスワード：同じなら同じ鍵、変えたら新しい鍵、外したら暗号化しない
    let k2 = null, encBase = null;
    if(o.pw){
      if(o.pw === pw && key && man.enc) { k2 = key; encBase = { salt: man.enc.salt, iter: man.enc.iter }; }
      else { const salt = crypto.getRandomValues(new Uint8Array(16)), iter = 210000; k2 = await shareDeriveKey(o.pw, salt, iter); encBase = { salt: b64(salt), iter }; }
    }
    const mb = await shareManBuild(newTitle, sheet ? [...pages, sheet] : pages, o.exp || 0, k2, encBase);
    try{ await gUpload({ description: mb.desc }, mb.full, (f.appProperties || {}).m); }catch(e){ await gUpload({ description: '' }, mb.full, (f.appProperties || {}).m); }
    await gPatch(f.id, { name: shareFolderName(newTitle), appProperties: { nm: fitBytes(newTitle, 100), exp: o.exp ? String(o.exp) : null, pw: o.pw ? '1' : null, sh: sheet ? '1' : null } });
    f.appProperties = Object.assign({}, f.appProperties, { nm: fitBytes(newTitle, 100), exp: o.exp ? String(o.exp) : undefined, pw: o.pw ? '1' : undefined, sh: sheet ? '1' : undefined });
    await sharePwSave(f.id, o.pw || '');
    for(const id of trashIds){ try{ await gPatch(id, { trashed: true }); }catch(e){} }
    shCache = null;
  }
  async function shareBook(){
    if(pvBlock(() => shareBook(), () => !gValid())) return;   // ドライブにつながっていれば、読み込みが終わったらそのまま進む
    const list = allPairs().filter(pairReady);
    if(!list.length) return;
    if(!shareKey()){ askYesNo('共有リンクを作れません', '<p>共有リンクの準備（API キー）が、まだ設定されていません。</p>', () => {}, '閉じる', ''); return; }
    if(!(await gEnsure(true))) return;
    // ドライブに保存していない BOOK は、先にドライブに保存してから作る（あとの編集が共有リンクに反映され、設定・削除もツールからできるように）
    if(!(fileHandle && fileHandle.drive && fileHandle.folderId)){
      askYesNo('先にドライブに保存します', '<p>Photo Bookリンクは、Google ドライブに保存したBOOKから作ります。<br>保存が終わると、そのまま作成画面に進みます。</p>', () => { shareAfterSave = true; $('workSave').click(); }, '保存する', 'キャンセル');
      return;
    }
    // 1つの BOOK に共有リンクは1つ：すでにあれば、作らずに「Photo Bookリンク設定」を開く
    gBusy('Photo Bookリンクを開いています', '', null);   // 押してすぐに反応を返す（ドライブに問い合わせているあいだ）
    { let ex = null; try{ ex = await shareOfBook(); }catch(e){} if(ex){ await shareEdit(ex); return; } }
    gBusyOff();
    const opt = await shareAskOpt(); if(!opt) return;
    if(opt.pw && !(window.crypto && crypto.subtle)){ askYesNo('パスワードを使えません', '<p>このブラウザでは、パスワード付きの共有を作れません。</p>', () => {}, '閉じる', ''); return; }
    const title = (opt.name || workTitle() || 'PHOTO BOOK').trim();
    let folder = '', stop = false;
    const chk = () => { if(stop){ const e = new Error('cancel'); e.cancel = true; throw e; } };
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const trash = id => gPatch(id, { trashed: true }).catch(() => {});
    try{
      gBusy('写真集の共有リンクを作っています', `見開きを準備しています 1 / ${list.length}`, 0);
      // 中止：押したらその場で窓を閉じ、作りかけはうしろでゴミ箱へ
      { const cb = $('gBusyCancel'); cb.hidden = false; cb.onclick = () => { stop = true; gBusyOff(); askYesNo('中止しました', '<p>共有リンクの作成を中止しました。<br>作りかけのデータは残りません。</p>', () => {}, '閉じる', ''); }; }
      const sroot = await shareRoot();
      let key = null, enc = null;
      if(opt.pw){ const salt = crypto.getRandomValues(new Uint8Array(16)), iter = 210000; key = await shareDeriveKey(opt.pw, salt, iter); enc = { salt: b64(salt), iter }; }
      await coverFontsReady();
      // 1) 見開きを作る（作り直しのときに使い回せるよう、手元に持っておく）。見開きごとの目印も付けておく（保存のたびに、変わったところだけ差し替えるため）
      const made = [], base = shareSigBase(), sigs = list.map(p => pairSig(p, base));
      for(let i = 0; i < list.length; i++){
        chk();
        gBusy('', `見開きを準備しています ${i + 1} / ${list.length}`, i / list.length * .45);
        const r = await shareRenderPair(list[i], null, sigs[i]);   // 写真は暗号化しない（パスワードは並びの一覧を守る）
        gBusyImg(r.blob);
        made.push({ pg: r.pg, up: r.up, nm: `${String(i + 1).padStart(2, '0')}.jpg` });
      }
      // 最後に一覧（全部の見開きを並べた1枚）。めくらずに1枚で見せるページ
      if(opt.sheet){
        chk(); gBusy('', '一覧を作っています', .45);
        const r = await shareRenderSheet(null, strHash(sigs.join(',') + base));
        if(r){ gBusyImg(r.blob); made.push({ pg: r.pg, up: r.up, nm: `${String(made.length + 1).padStart(2, '0')}.jpg` }); }
      }
      // 2) アップロードして公開 → 見る人と同じ条件で開けるか確かめる。
      //    しばらく待っても開けなければ、自動で作り直す（最大3回）。設定の誤りなど、作り直しても直らないときだけ止める
      const fatal = /keyInvalid|ipRefererBlocked|API_KEY|accessNotConfigured|PERMISSION_DENIED_BY_POLICY|dailyLimitExceeded/i;
      // 確かめるのは設定ファイルだけを、間をあけて数回（何度も問い合わせると、Googleに機械的なアクセスと見なされて止められるため）。作り直しはしない
      const TRIES = 1;
      let mfId = '', ok = false, lastWhy = '', fap = null;
      for(let round = 1; round <= TRIES && !ok; round++){
        chk();
        if(folder){ trash(folder); folder = ''; await sleep(5000); }
        if(!workId) workId = newId();
        const ap = { pbm: 'share', book: String(workId), nm: fitBytes(title, 100) };
        if(fileHandle && fileHandle.drive && fileHandle.folderId) ap.bf = String(fileHandle.folderId);   // ドライブに保存した BOOK なら、その BOOK のフォルダも印にする（開き直しても変わらない）
        if(opt.exp) ap.exp = String(opt.exp); if(opt.pw) ap.pw = '1'; if(opt.sheet) ap.sh = '1';   // 有効期限・パスワードの有無（共有中のリンクの表示と、期限切れの片付けに使う）
        folder = (await gCreate({ name: shareFolderName(title), parents: [sroot], mimeType: 'application/vnd.google-apps.folder', appProperties: ap })).id; fap = ap;
        await sharePubRetry(folder);
        // 4枚ずつ同時に、1回の通信で上げる（公開はフォルダだけ。中の写真は、フォルダの公開を引き継ぐ）。並びは元の順のまま
        const pages = new Array(made.length); let upDone = 0;
        gBusy('', `アップロードしています 0 / ${made.length}`, .45);
        await pool(made.map((m, i) => i), 4, async i => {
          chk();
          const { pg, up, nm } = made[i];
          const id = (await gUploadSmall({ name: nm, parents: [folder] }, up)).id;
          pages[i] = Object.assign({}, pg, { id });
          upDone++; if(!stop) gBusy('', `アップロードしています ${upDone} / ${made.length}`, .45 + upDone / made.length * .45);
        });
        chk();
        // 作った人が分かる情報（フォルダの場所など）は入れない。パスワード付きのときは、題名も暗号化する
        const mb = await shareManBuild(title, pages, opt.exp, key, enc), mmeta = { name: 'share.json', parents: [folder], appProperties: { pbm: 'sharejson' } };
        try{ mfId = (await gUploadSmall(Object.assign({ description: mb.desc }, mmeta), mb.full)).id; }
        catch(e){ console.warn('share desc', e); mfId = (await gUploadSmall(mmeta, mb.full)).id; }   // 説明欄に入らないときは、中身だけ（見る側はダウンロードで読む）
        try{ await gPatch(folder, { appProperties: { m: mfId } }); }catch(e){}
        // 確かめる（3秒後の1回だけ。開けなくてもリンクは渡す：見る側が、開けるまで待って読み直す）
        for(const w of [3000]){
          chk(); gBusy('', '仕上げています…', .95);
          await sleep(w); chk();
          const r = await shareProbe(mfId, 'meta');
          if(r.ok){ ok = true; break; }
          lastWhy = `${r.st || ''} ${r.why || ''}`.trim(); console.warn('share probe', lastWhy);
          if(fatal.test(r.why || '')){ const e = new Error('config'); e.why = r.why; throw e; }
        }
        ok = true;   // 確かめきれなくても、ファイルと公開はできているので、リンクを渡す（見る側は、読めないときに少し待ってから読み直す）
      }
      chk(); $('gBusyCancel').hidden = true;
      if(opt.pw) await sharePwSave(folder, opt.pw);
      // できたら、そのまま「Photo Bookリンク設定」の窓を開く（公開中・リンク・コピーがここにある）
      shCache = null;
      status(ok && !lastWhy ? '共有リンクを作成しました。' : '共有リンクを作成しました。開けるようになるまで、数分かかることがあります。');
      const fid = folder; folder = '';   // ここから先は作り終わったもの（窓でエラーになっても消さない）
      await shareEdit({ id: fid, appProperties: Object.assign({}, fap, { m: mfId }), permissions: [{ type: 'anyone' }] }, true);
    }catch(e){
      console.warn(e); gBusyOff();
      if(folder) trash(folder);   // 作りかけは残さない
      if(stop || (e && e.auth)) return;
      const why = shareLimited(e) ? 'Google ドライブの共有の回数制限にかかっています。しばらく時間をおいてから、お試しください。' : e && e.message === 'config' ? 'Photo Bookリンク設定に問題があり、見る人が開けない状態です。' : 'もう一度お試しください。';
      askYesNo('共有リンクを作れませんでした', `<p>${why}</p><p style="font-size:12px;color:var(--muted)">${esc2(e && (e.why || e.message) || String(e))}</p>`, () => {}, '閉じる', '');
    }
  }
  const fmtUntil = t => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };   // 期限は時刻まで
  const fmtDay = t => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
  async function shareCopy(url, msg, quiet){ let ok = false; try{ await navigator.clipboard.writeText(url); ok = true; }catch(e){ const t = document.createElement('textarea'); t.value = url; document.body.append(t); t.select(); try{ ok = document.execCommand('copy'); }catch(_){} t.remove(); } if(ok || !quiet) status(ok ? (msg || '共有リンクをコピーしました。') : 'コピーできませんでした。リンクを選んでコピーしてください。'); return ok; }
  // コピーする中身：パスワード付きなら「URL：…」「パスワード：…」の2行、なしなら URL だけ
  // コピーする中身：Photo Bookリンク名／URL／PASS：…／yyyy/mm/dd hh:mmまで（ないものの行は出さない）
  const shareText = (name, url, pw, exp) => { const two = n => String(n).padStart(2, '0'), d = exp ? new Date(exp) : null;
    return [(name || '').trim(), url, pw ? `PASS：${pw}` : '', d ? `${d.getFullYear()}/${two(d.getMonth() + 1)}/${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}まで` : ''].filter(Boolean).join('\n'); };
  // ---------- 共有中のリンク（一覧・オン／オフ・コピー・削除） ----------
  // 共有フォルダの場所は、この画面を開いているあいだ覚えておく（探すだけのときは確かめ直さない。作るときは shareRoot で確かめ直す）
  let shRootC = '';
  async function shareItems(fast){
    const sroot = fast && shRootC ? shRootC : (shRootC = await shareRoot());
    return gList(`'${sroot}' in parents and appProperties has { key='pbm' and value='share' } and trashed=false`, 'files(id,name,createdTime,appProperties,permissions(id,type))');
  }
  const shareOn = f => (f.permissions || []).some(x => x.type === 'anyone');
  // メニューの［Photo Bookリンク］に、公開中のときだけ「● 公開中」を出す（非公開・期限切れ・まだ作っていないときは何も出さない）
  //  調べるのは、ドライブのBOOKを開いたとき・つないだとき・作成／公開の切り替え／削除のあと。フォルダは作らずに見るだけ
  let shLiveKey = null, shLiveRun = 0;
  function shareLiveShow(on){ const b = $('shareBook'), bd = b && b.querySelector('.bd'); if(!bd) return; b.classList.toggle('live', on); bd.textContent = on ? '公開中' : ''; }
  function shareLiveCheck(force){
    const id = (WEB && gValid() && fileHandle && fileHandle.drive && fileHandle.folderId) || '';
    if(force) shLiveAt = 0;   // 最初の画面の「共有中」の印も、次に開いたとき新しく調べる
    if(!force && id === shLiveKey) return;
    shLiveKey = id; const run = ++shLiveRun;
    if(!id){ shareLiveShow(false); return; }
    (async () => {
      const root = await gRoot();
      const sr = await gList(`'${root}' in parents and appProperties has { key='pbm' and value='shares' } and trashed=false`, 'files(id)');
      if(!sr.length) return null;
      const items = await gList(`'${sr[0].id}' in parents and appProperties has { key='pbm' and value='share' } and trashed=false`, 'files(id,createdTime,appProperties,permissions(id,type))');
      return items.filter(shareMine).sort((a, b) => String(b.createdTime).localeCompare(String(a.createdTime)))[0] || null;
    })().then(f => {
      if(run !== shLiveRun) return;
      const exp = f ? +((f.appProperties || {}).exp || 0) : 0;
      shareLiveShow(!!f && shareOn(f) && !(exp && exp < Date.now()));
    }).catch(e => console.warn(e));
  }
  // 最初の画面のカードに「共有中」を出す：公開中（期限内）のリンクがあるBOOKのフォルダの印。共有フォルダは作らずに見るだけ（30秒は覚えておく）
  let shLiveSet = null, shLiveAt = 0;
  async function shareLiveIds(){
    if(shLiveSet && Date.now() - shLiveAt < 30000) return shLiveSet;
    const root = await gRoot();
    const sr = await gList(`'${root}' in parents and appProperties has { key='pbm' and value='shares' } and trashed=false`, 'files(id)');
    const s = new Set();
    if(sr.length){
      const items = await gList(`'${sr[0].id}' in parents and appProperties has { key='pbm' and value='share' } and trashed=false`, 'files(id,appProperties,permissions(id,type))');
      items.forEach(f => { const ap = f.appProperties || {}; if(ap.bf && shareOn(f) && !sharePast(f)) s.add(ap.bf); });
    }
    shLiveSet = s; shLiveAt = Date.now(); return s;
  }
  async function shareMarkCards(row){
    try{
      const s = await shareLiveIds();
      row.querySelectorAll(':scope > .strcard[data-aid]').forEach(c => {
        if(!c._f || !s.has(c._f.id) || c.querySelector('.strlive')) return;
        const m = c.querySelector('.strmeta'); if(m) m.insertAdjacentHTML('beforeend', '<small class="strlive">Bookリンク公開中</small>');
      });
    }catch(e){ console.warn(e); }
  }
  async function shareSet(f, on){
    const ap = f.appProperties || {};
    const pubOf = async id => { try{ return ((await gJson(`${GAPI}/drive/v3/files/${id}/permissions?fields=permissions(id,type)`)).permissions || []).filter(x => x.type === 'anyone'); }catch(e){ return []; } };
    // 公開・停止はフォルダ（箱）だけを切り替える。中の写真は、フォルダの設定を引き継ぐ
    if(on){ if(!(await pubOf(f.id)).length) await sharePublic(f.id); }
    else for(const x of await pubOf(f.id)) await gFetch(`${GAPI}/drive/v3/files/${f.id}/permissions/${x.id}`, { method: 'DELETE' });
    // 以前の版で写真1枚ずつにも公開を付けたもの：停止のときだけ、フォルダを止めたあとに写真側に残っている公開を消す
    //（フォルダから引き継いだ分はフォルダを止めると一緒に消えるので、先に止めてから、まだ残っているものだけを消す）
    if(!on && ap.pf === '1'){
      await new Promise(r => setTimeout(r, 1500));
      const kids = await gList(`'${f.id}' in parents and trashed=false`, 'files(id)');
      let k = 0;
      await Promise.all(Array.from({ length: Math.min(4, kids.length) }, async () => { while(k < kids.length){ const id = kids[k++].id;
        for(const x of await pubOf(id)) try{ await gFetch(`${GAPI}/drive/v3/files/${id}/permissions/${x.id}`, { method: 'DELETE' }); }catch(e){} } }));
    }
    f.permissions = on ? [{ id: 'anyoneWithLink', type: 'anyone' }] : [];
  }
  // 期限の切れた共有は、公開を止めてからゴミ箱へ（ツールを開いて、ドライブにつながったとき・共有中のリンクを開いたとき）
  const sharePast = f => { const exp = +((f.appProperties || {}).exp || 0); return !!exp && exp < Date.now(); };
  async function shareExpire(f){ try{ await gPatch(f.id, { trashed: true }); }catch(e){ console.warn(e); try{ if(shareOn(f)) await shareSet(f, false); }catch(_){} } }   // ゴミ箱に入れれば、だれも開けなくなる
  let shareSwept = false;
  async function shareSweep(){
    if(shareSwept || !WEB || !gValid() || !shareKey()) return; shareSwept = true;
    try{ for(const f of await shareItems()) if(sharePast(f)) await shareExpire(f); }catch(e){ console.warn(e); }
  }
  let shCache = null;
  async function shareManager(cached){
    if(!(await gEnsure(true))) return;
    let m = $('shareMgr');
    if(!m){
      m = document.createElement('div'); m.className = 'modal'; m.id = 'shareMgr'; m.hidden = true; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
      m.innerHTML = `<div class="sheet gpsheet"><h3>共有中のリンク</h3><div class="shlist" id="shList"></div><div class="actions"><button type="button" class="qbtn keep" id="shMgrClose">閉じる</button></div></div>`;
      document.body.append(m);
      $('shMgrClose').onclick = () => { m.hidden = true; };
      bgClose(m, () => $('shMgrClose').click());
      m.addEventListener('keydown', e => { if(e.key === 'Escape') m.hidden = true; });
    }
    const box = $('shList'); if(!(cached && shCache)) box.innerHTML = '<p class="shnote">読み込んでいます…</p>'; m.hidden = false;
    const draw = async () => {
      let items;
      if(cached && shCache){ items = shCache.slice(); cached = false; }
      else {
        try{ const all = await shareItems(); sharePwTidy(all); const one = await shareOfBook(all); items = one ? [one] : []; }catch(e){ box.innerHTML = '<p class="shnote">読み込めませんでした。</p>'; return; }
        { const old = items.filter(sharePast); if(old.length){ await Promise.all(old.map(shareExpire)); items = items.filter(f => !sharePast(f)); } }
        shCache = items.slice();
      }
      if(!items.length){ box.innerHTML = '<p class="shnote">このBOOKの共有リンクは、まだありません。</p>'; return; }
      box.innerHTML = '';
      items.sort((a, b) => (b.createdTime || '').localeCompare(a.createdTime || ''));
      items.forEach(f => {
        const ap = f.appProperties || {}, exp = +(ap.exp || 0), on = shareOn(f), past = exp && exp < Date.now();
        const nm = (f.appProperties || {}).nm || (f.name || '').replace(/_\d{8}-\d{4,6}$/, '');   // 一覧には共有の名前（フォルダ名ではなく）
        // 上の行：作成日時／下の行：期限・パスワード
        const sub1 = fmtUntil(f.createdTime), sub2 = [exp ? (past ? '期限切れ' : `${fmtUntil(exp)} まで`) : '期限なし', ap.pw === '1' ? 'パスワードあり' : ''].filter(Boolean).join('・');
        const row = document.createElement('div'); row.className = 'shitem' + (on ? '' : ' off');
        row.innerHTML = `<button class="toggle tg" type="button" role="switch" aria-checked="${on}" ${past && !on ? 'disabled' : ''}><span class="knob"></span><span class="tl">${on ? '公開中' : '非公開'}</span></button><div class="shmeta"><b>${esc2(nm)}</b><small>${esc2(sub1)}<br>${esc2(sub2)}</small></div><div class="shbtns">${ap.m ? `<a class="op" href="${esc2(shareUrl(ap.m))}" target="_blank" rel="noopener">開く</a><button type="button" class="cp">リンクをコピー</button>` : ''}<button type="button" class="del">削除</button></div>`;
        const cp = row.querySelector('.cp'); if(cp) cp.onclick = async () => {
          const url = shareUrl(ap.m), ex = +(ap.exp || 0); let pw = '';
          if(ap.pw === '1'){ try{ pw = (await sharePwRead()).map[f.id] || ''; }catch(e){} }
          // パスワード付きで控えがないもの（以前に作ったリンク）は、パスワードの行を「（控えなし）」にする
          const ok = await shareCopy(ap.pw === '1' && !pw ? shareText(nm, url, '（控えなし）', ex) : shareText(nm, url, pw, ex), 'Photo Bookリンク名・URL・パスワード・有効期限をコピーしました。');
          // コピーできたら「✓ コピー済み」に（ほかの行は元に戻す）
          if(ok) box.querySelectorAll('.cp').forEach(b => { const on = b === cp; b.classList.toggle('copied', on); b.textContent = on ? '✓ コピー済み' : 'リンクをコピー'; });
        };
        if(cp) cp.title = 'Photo Bookリンク名・URL・パスワード・有効期限をまとめてコピーします';
        // 押したらすぐ見た目を切り替え、ドライブ側はうしろで反映（失敗したら元に戻す）
        const tg = row.querySelector('.tg'), small = row.querySelector('.shmeta small');
        const look = v => { tg.setAttribute('aria-checked', v ? 'true' : 'false'); tg.querySelector('.tl').textContent = v ? '公開中' : '非公開'; row.classList.toggle('off', !v); };
        let busy = false;
        tg.onclick = async () => {
          if(busy) return; busy = true;
          const want = !shareOn(f); look(want); tg.classList.add('busy');
          try{ await shareSet(f, want); shareLiveCheck(true); }catch(e){ console.warn(e); look(!want); status('切り替えられませんでした。'); }
          tg.classList.remove('busy'); busy = false;
        };
        row.querySelector('.del').onclick = () => askYesNo('この共有リンクを削除しますか？', `<p>「${esc2(nm)}」のリンクを送った相手は、写真集を見られなくなります。</p>`, async () => {
          if(shCache) shCache = shCache.filter(x => x !== f);
          shareManager(true);   // 一覧からはすぐ消し、ドライブ側はうしろで
          try{ await gPatch(f.id, { trashed: true }); if(ap.pw === '1') sharePwSave(f.id, ''); shareLiveCheck(true); }catch(e){ status('削除できませんでした。'); shCache = null; if(!$('shareMgr').hidden) shareManager(); } }, '削除', 'キャンセル', () => shareManager(true));
        box.append(row);
      });
    };
    draw();
  }

  // BOOKをドライブに保存：BOOKごとのフォルダに book.json・サムネ・写真（元の名前のまま）。写真は1回だけ上げて、あとは中身の記録だけ
  // 保存・読み込み中の表示（frac が null のあいだは、流れるバー）
  function gBusy(title, text, frac){
    const m = $('gBusy'); if(title) gpTxt($('gBusyTitle'), title); gpTxt($('gBusyText'), text || '');
    const bar = $('gBusyBar'); bar.classList.toggle('wait', frac == null); bar.firstElementChild.style.width = frac == null ? '' : Math.round(Math.min(1, frac) * 100) + '%';
    m.hidden = false;
  }
  // 準備・アップロード中の見開きを、窓の中に1枚ずつ映す（できあがった JPG をそのまま小さく表示するだけなので、重くならない）
  let gbUrl = '';
  function gBusyImg(blob){
    const box = $('gBusyImgBox'), im = $('gBusyImg');
    if(!blob){ box.hidden = true; if(gbUrl){ URL.revokeObjectURL(gbUrl); gbUrl = ''; } im.removeAttribute('src'); return; }
    const u = URL.createObjectURL(blob), old = gbUrl; gbUrl = u;
    im.classList.remove('in'); im.onload = () => { im.classList.add('in'); if(old) URL.revokeObjectURL(old); }; im.src = u; box.hidden = false;
  }
  function gBusyOff(){ gBusyImg(null); $('gBusy').hidden = true; $('gBusyCancel').hidden = true; $('gBusyCancel').disabled = false; $('gBusyCancel').onclick = null; }
  // 文字列から短い目印（同じ画像を2回上げないため）
  function strHash(str){ let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for(let i = 0; i < str.length; i++){ const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0') + '-' + str.length.toString(36); }
  // プレビュー画像は、BOOKのフォルダの中の「preview」フォルダに、写真と同じ名前（.jpg）で置く
  function pvDirFn(h){
    let p = null;
    return () => p || (p = (async () => {
      if(h.pvDir){ try{ const r = await gJson(`${GAPI}/drive/v3/files/${encodeURIComponent(h.pvDir)}?fields=trashed,parents`); if(r && !r.trashed && (r.parents || []).includes(h.folderId)) return h.pvDir; }catch(e){} }
      const f = await gList(`'${h.folderId}' in parents and appProperties has { key='pbm' and value='pvdir' } and trashed=false`, 'files(id)');
      h.pvDir = f.length ? f[0].id : (await gCreate({ name: 'preview', parents: [h.folderId], mimeType: 'application/vnd.google-apps.folder', appProperties: { pbm: 'pvdir' } })).id;
      return h.pvDir;
    })());
  }
  function pvNameFn(h){
    const used = new Set(Object.values(h.pvIds || {}).map(v => String(v[3] || '').toLowerCase()).filter(Boolean));
    return it => {
      const nm = String(it.name || (it.file && it.file.name) || 'photo').replace(/[\\/:*?"<>|]/g, '_'), dot = nm.lastIndexOf('.'), stem = dot > 0 ? nm.slice(0, dot) : nm;
      let name = stem + '.jpg', k = 2; while(used.has(name.toLowerCase())) name = `${stem} (${k++}).jpg`;
      used.add(name.toLowerCase()); return name;
    };
  }
  // ドライブへの書き込みは1つずつ（保存とプレビュー画像の補充が重ならないように）
  let driveQ = Promise.resolve();
  function driveSerial(fn){ const r = driveQ.then(fn, fn); driveQ = r.catch(() => {}); return r; }
  // 開いたBOOKの写真がそろったら1回だけ：プレビュー画像がない写真の分を作り、book.json のプレビューの記録だけを書き換える（編集中の内容は保存しない）
  function pvHeal(h){
    if(!h || !h.drive || !h.folderId || !h.jsonId || fileHandle !== h || pvBusy()) return;
    const gen = pvGen, miss = [];
    slots.forEach(it => { if(it && it.uid && !it.pv && it.src && h.photoIds && h.photoIds[it.uid] && !(h.pvIds && h.pvIds[it.uid] && h.pvIds[it.uid][3]) && !miss.some(x => x.uid === it.uid)) miss.push(it); });
    if(!miss.length) return;
    return driveSerial(async () => {
      if(gen !== pvGen || fileHandle !== h || !gValid()) return;
      try{
        h.pvIds = h.pvIds || {};
        const pvDir = pvDirFn(h), pvName = pvNameFn(h), made = [];
        await pool(miss, 2, async it => {
          if(gen !== pvGen || (h.pvIds[it.uid] && h.pvIds[it.uid][3])) return;
          try{
            const name = pvName(it), [w, hh] = it.pw ? [it.pw, it.ph] : dims(it.src);
            const id = (await gUploadSmall({ name, parents: [await pvDir()], appProperties: { pbm: 'preview', uid: it.uid } }, await pvMake(it.src))).id;
            h.pvIds[it.uid] = [id, w, hh, name]; made.push(it.uid);
          }catch(e){}
        });
        if(!made.length) return;
        // いまドライブにある book.json を読み、プレビューの記録だけを足して戻す
        const P = JSON.parse(await (await gGet(h.jsonId)).text());
        if(!P || P.app !== 'PHOTO BOOK MAKER') return;
        P.drive = P.drive || {}; const pv = P.drive.pv = P.drive.pv || {};
        for(const uid of Object.keys(P.drive.photos || {})){ const v = h.pvIds[uid]; if(v && v[3]) pv[uid] = v; else if(pv[uid] && !pv[uid][3]) delete pv[uid]; }
        if(h.pvDir) P.drive.pvDir = h.pvDir;
        await gUpload({}, new Blob([JSON.stringify(P)], { type: 'application/json' }), h.jsonId);
      }catch(e){}
    });
  }
  async function driveSave(h, from, show){
    return driveSerial(async () => { try{ const r = await driveSave0(h, from, show); setTimeout(shareRefresh, 800); return r; } finally { if(show) gBusyOff(); } });   // 保存できたら、共有リンクの中身も新しく
  }
  async function driveSave0(h, from, show){
    if(!(await gEnsure(true))){ const e = new Error('auth'); e.auth = true; throw e; }
    if(!workId) workId = newId();
    if(show) gBusy('Google ドライブに保存しています', '準備しています…', null);
    // ドライブ側でBOOKのフォルダ名が変わっていたら、その名前に合わせる（上書きで戻さない）
    // ドライブ側でBOOKのフォルダが削除（ゴミ箱・完全に削除）されていたら、新しいBOOKとして保存し直す
    h.recreated = false;
    if(h.folderId){
      let r = null, gone = false;
      try{ r = await gJson(`${GAPI}/drive/v3/files/${encodeURIComponent(h.folderId)}?fields=name,trashed`); gone = !r || r.trashed; }catch(e){ gone = /404/.test(String(e && e.message)) || (e && e.status === 404); }
      if(gone){ h.folderId = ''; h.jsonId = ''; h.thumbId = ''; h.photoIds = {}; h.photoNames = {}; h.fontIds = {}; h.assetIds = {}; h.pvIds = {}; h.pvDir = ''; h.recreated = true; from = null; }
      else if(r && r.name && !h.renamed && r.name !== h.name){ h.name = r.name; if(fileHandle === h){ bookFile = r.name; syncAutoUI(); } }
    }
    await ensurePhotosReadable();
    const P = buildProject(); P.withPhotos = true; P.drive = { photos: {}, fonts: [] };
    let madeNow = false;   // この保存で作ったフォルダ（中止したらゴミ箱へ）
    if(!h.folderId){
      const root = await gRoot(); madeNow = true;
      h.folderId = (await gCreate({ name: h.name, mimeType: 'application/vnd.google-apps.folder', parents: [root], appProperties: { pbm: 'book' } })).id;
      h.photoIds = {}; h.photoNames = {}; h.fontIds = {}; h.pvIds = {}; h.pvDir = '';
    } else if(h.name && h.renamed){ await gPatch(h.folderId, { name: h.name }); h.renamed = false; }
    h.photoIds = h.photoIds || {}; h.photoNames = h.photoNames || {}; h.fontIds = h.fontIds || {}; h.pvIds = h.pvIds || {}; P.drive.pv = {};
    const srcPv = from && from.pvIds ? from.pvIds : {};
    const pvDir = pvDirFn(h), pvName = pvNameFn(h);
    // 別名で保存：元のBOOKの写真は、ドライブの中でコピーするだけ（上げ直さない）
    const src = from && from.photoIds ? from.photoIds : {};
    const used = new Set(Object.values(h.photoNames).map(n => n.toLowerCase()));
    const want = []; slots.forEach(it => { if(it && it.file && !want.some(x => x.uid === it.uid)) want.push({ uid: it.uid, it }); });
    let n = 0, stop = false; const need = want.filter(x => !h.photoIds[x.uid]).length, step = () => show && need && !stop && gBusy('', `写真 ${n} / ${need} 枚`, n / (need + 1));
    step();
    // 中止：写真を上げている間だけ（上げている途中のものも止める）。このあとの片付けと book.json の書き換えは数秒なので、止めない
    const ac = window.AbortController ? new AbortController() : null;
    const cb = $('gBusyCancel');
    if(show && need){ cb.hidden = false; cb.disabled = false; cb.onclick = () => { if(stop) return; stop = true; cb.disabled = true; try{ ac && ac.abort(); }catch(e){} gBusy('', '中止しています…', null); }; }
    // 下見の画像を、写真としてドライブに上げない（上げ始める前に確かめる）
    if(want.some(({ uid, it }) => it.pv && !h.photoIds[uid] && !src[uid])){ const e = new Error('preview'); e.preview = true; throw e; }
    // 写真は4枚ずつ同時に上げる。1枚でも失敗したら、新しく上げ始めるのをやめて、上げている途中のものを待ってから止める
    let failed = null;
    await pool(want, 4, async ({ uid, it }) => {
      if(failed || stop) return;
      try{
        if(!h.photoIds[uid]){
          const nm = (it.name || it.file.name || 'photo.jpg').replace(/[\\/:*?"<>|]/g, '_'), dot = nm.lastIndexOf('.'), stem = dot > 0 ? nm.slice(0, dot) : nm, ext = dot > 0 ? nm.slice(dot) : '.jpg';
          let name = stem + ext, k = 2; while(used.has(name.toLowerCase())) name = `${stem} (${k++})${ext}`;
          used.add(name.toLowerCase());
          const meta = { name, parents: [h.folderId], appProperties: { pbm: 'photo', uid } };
          h.photoIds[uid] = src[uid] ? (await gCopy(src[uid], meta)).id : (await gUpload(meta, it.file, '', ac && ac.signal)).id;
          h.photoNames[uid] = name; n++; status(`Google ドライブに写真を保存しています…（${n}/${need}）`); step();
        }
        // プレビュー画像（開くときに先に見せる小さな画像）。作れなくても保存は止めない
        // 前の版で作ったもの（名前の記録がない）は使わず、preview フォルダに作り直す
        if(h.pvIds[uid] && !h.pvIds[uid][3]) delete h.pvIds[uid];
        if(!h.pvIds[uid] && !stop){
          try{
            if((srcPv[uid] && srcPv[uid][3]) || !it.pv){
              const name = pvName(it), meta = { name, parents: [await pvDir()], appProperties: { pbm: 'preview', uid } };
              if(srcPv[uid] && srcPv[uid][3]) h.pvIds[uid] = [(await gCopy(srcPv[uid][0], meta)).id, srcPv[uid][1], srcPv[uid][2], name];
              else { const [w, hh] = it.pw ? [it.pw, it.ph] : dims(it.src); h.pvIds[uid] = [(await gUploadSmall(meta, await pvMake(it.src), ac && ac.signal)).id, w, hh, name]; }
            }
          }catch(e){}
        }
      }catch(e){ if(!failed) failed = e; }
    });
    if(show){ cb.hidden = true; cb.onclick = null; }
    if(stop){
      // 新しく作ったフォルダは、作りかけのBOOKが一覧に出ないようにゴミ箱へ
      if(madeNow && h.folderId){ try{ await gPatch(h.folderId, { trashed: true }); }catch(e){} h.folderId = ''; h.jsonId = ''; h.thumbId = ''; h.photoIds = {}; h.photoNames = {}; h.fontIds = {}; h.assetIds = {}; h.pvIds = {}; h.pvDir = ''; }
      const e = new Error('canceled'); e.canceled = true; throw e;
    }
    if(failed) throw failed;
    for(const { uid } of want){ P.drive.photos[uid] = h.photoIds[uid]; if(h.pvIds[uid]) P.drive.pv[uid] = h.pvIds[uid]; }
    if(h.pvDir) P.drive.pvDir = h.pvDir;
    // このBOOKで使わなくなった写真はゴミ箱へ（ドライブの容量を空ける）
    for(const uid of Object.keys(h.photoIds)) if(!want.some(x => x.uid === uid)){ try{ await gPatch(h.photoIds[uid], { trashed: true }); }catch(e){} delete h.photoIds[uid]; delete h.photoNames[uid]; }
    for(const uid of Object.keys(h.pvIds)) if(!want.some(x => x.uid === uid)){ try{ await gPatch(h.pvIds[uid][0], { trashed: true }); }catch(e){} delete h.pvIds[uid]; }
    for(const name of usedMyFonts()){
      if(!h.fontIds[name]){ const r = await fontDbDo('readonly', st => st.get(name)); if(r && r.data) h.fontIds[name] = (await gUpload({ name: 'font-' + name, parents: [h.folderId], appProperties: { pbm: 'font' } }, new Blob([r.data], { type: 'application/octet-stream' }))).id; }
      if(h.fontIds[name]) P.drive.fonts.push({ name, id: h.fontIds[name] });
    }
    // 装飾の画像：元のファイルのまま、写真と同じように別のファイルで保存（book.json を軽くし、劣化させない）
    h.assetIds = h.assetIds || {}; P.drive.assets = {};
    const srcA = from && from.assetIds ? from.assetIds : {}, usedA = new Set();
    for(const arr of Object.values(P.decos || {})) for(const t of (Array.isArray(arr) ? arr : [])){
      if(!t || typeof t.img !== 'string' || !t.img.startsWith('data:')) continue;
      const key = strHash(t.img);
      if(!h.assetIds[key]){
        const blob = await (await fetch(t.img)).blob(), ext = ((blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/[^a-z0-9]/gi, '') || 'png');
        const meta = { name: `装飾_${String(t.name || '画像').replace(/[\\/:*?"<>|]/g, '_')}.${ext}`, parents: [h.folderId], appProperties: { pbm: 'asset', key } };
        h.assetIds[key] = srcA[key] ? (await gCopy(srcA[key], meta)).id : (await gUpload(meta, blob)).id;
      }
      usedA.add(key); P.drive.assets[key] = h.assetIds[key]; t.img = 'asset:' + key;
    }
    for(const key of Object.keys(h.assetIds)) if(!usedA.has(key)){ try{ await gPatch(h.assetIds[key], { trashed: true }); }catch(e){} delete h.assetIds[key]; }
    if(show) gBusy('', need ? `写真 ${need} / ${need} 枚・BOOKを綴じています…` : '変更を保存しています…', need ? need / (need + 1) : null);
    const json = new Blob([JSON.stringify(P)], { type: 'application/json' });
    h.jsonId = (await gUpload(h.jsonId ? {} : { name: 'book.json', parents: [h.folderId], appProperties: { pbm: 'json' } }, json, h.jsonId)).id;
    const th = workThumb();
    if(th){ const tb = await (await fetch(th)).blob(); h.thumbId = (await gUpload(h.thumbId ? {} : { name: 'thumb.jpg', parents: [h.folderId], appProperties: { pbm: 'thumb' } }, tb, h.thumbId)).id; }
    // アーカイブの印（hidden）には触れない：アーカイブしたBOOKは、編集・保存しても「一覧に戻す」を押すまでアーカイブのまま
    await gPatch(h.folderId, { appProperties: { pbm: 'book', json: h.jsonId, thumb: h.thumbId || '', kind: P.kind, pages: String(P.pages), photos: String(slots.filter(Boolean).length), fmt: (P.settings && P.settings.fmt) || 'jpg' } });
    h.drive = true; delete h.isNew;
    return h;
  }
