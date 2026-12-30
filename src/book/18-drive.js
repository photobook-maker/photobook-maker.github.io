  // ---------- Web版：Google ドライブ連携（ローカル版では何もしない） ----------
  // データはブラウザと本人のGoogle ドライブの間だけ。権限は drive.file（このツールで作ったファイルだけ）
  const GD = { tok: '', exp: 0, email: '', client: null, wait: null, root: '' };
  // drive.file：このアプリで作った・開いたファイルだけ／drive.appdata：ドライブの画面に出ない、このアプリ専用の隠し場所（共有パスワードの控え）
  const GSCOPE = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata';
  const GAPI = 'https://www.googleapis.com';
  // 接続の通行証（最長1時間）は、タブの間で共有する（新しいタブ・開き直しでも、期限内ならつながったまま）
  const gTokSave = () => { try{ if(GD.tok) localStorage.setItem('pbm-gtok', JSON.stringify({ tok: GD.tok, exp: GD.exp, email: GD.email })); else localStorage.removeItem('pbm-gtok'); sessionStorage.removeItem('pbm-gtok'); }catch(e){} };
  try{ GD.email = localStorage.getItem('pbm-gacct') || ''; const t = JSON.parse(localStorage.getItem('pbm-gtok') || sessionStorage.getItem('pbm-gtok') || 'null'); if(t && t.exp > Date.now() + 60000 && (!t.email || t.email === GD.email)){ GD.tok = t.tok; GD.exp = t.exp; } }catch(e){}
  const gValid = () => !!GD.tok && GD.exp > Date.now() + 30000;
  // 「つながずに使う」を選んだ人は、ローカル版と同じ動き（このブラウザ＋BOOKファイル）
  try{ localStorage.removeItem('pbm-gskip'); }catch(e){}   // 「つながずに使う」はやめた（前に選んだ人の記録も消す）
  const gSkipped = () => false;
  function WD(){ return WEB && (MOBILE || gValid() || !!GD.email || !gSkipped()); }
  function gInit(){
    if(!WEB || GD.client || !(window.google && google.accounts && google.accounts.oauth2)) return !!GD.client;
    if(!PBM_WEB.clientId || /YOUR_CLIENT_ID/.test(PBM_WEB.clientId)) return false;
    GD.client = google.accounts.oauth2.initTokenClient({ client_id: PBM_WEB.clientId, scope: GSCOPE,
      callback: async r => {
        const done = GD.wait; GD.wait = null;
        const wasNew = !GD.email;   // はじめてつなぐとき（1時間ごとの自動の更新は数えない）
        if(!r || !r.access_token){ if(wasNew) track('drive_connect', { drive_result: '失敗' }); done && done(false); return; }
        try{ localStorage.removeItem('pbm-gskip'); }catch(e){}
        GD.tok = r.access_token; GD.exp = Date.now() + (Number(r.expires_in) || 3600) * 1000 - 60000; gExpTimer();
        try{ localStorage.removeItem('pbm-gtok'); }catch(e){}   // どのアカウントか確かめるまでは、ほかのタブに渡さない
        try{ const a = await gJson(`${GAPI}/drive/v3/about?fields=user(emailAddress)`); if(a && a.user && a.user.emailAddress){ GD.email = a.user.emailAddress; try{ localStorage.setItem('pbm-gacct', GD.email); }catch(e){} gTokSave(); } }catch(e){}
        if(wasNew) track('drive_connect', { drive_result: '成功' });
        gSync(); done && done(true); gStylesPull();
      },
      error_callback: () => { const done = GD.wait; GD.wait = null; if(!GD.email) track('drive_connect', { drive_result: '中断' }); done && done(false); } });
    return true;
  }
  if(WEB){
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => { gInit(); gSync(); }; document.head.appendChild(s);
  }
  // 接続：期限内ならそのまま。切れていたら（押したときだけ）Googleの小さな窓で確認
  // つながりを切らさない：鍵（1時間）が切れる少し前に、画面を触ったタイミングで、だまって更新する
  // （Google の小さな窓が一瞬だけ開いて閉じます。ブラウザは、操作のない自動の窓を止めてしまうため）
  let gExpT = 0, gRenewing = false;
  function gExpTimer(){ clearTimeout(gExpT); if(GD.exp) gExpT = setTimeout(() => { gSync(); }, Math.max(1000, GD.exp - Date.now() - 30000 + 500)); }
  if(WEB){
    // 「押した」と数えられるのは click（指を離したとき）。pointerdown（触れた瞬間）で窓を開くと、スマホでは「ポップアップをブロック」になる
    document.addEventListener('click', e => {
      if(!GD.email || !GD.client || GD.wait || gRenewing || !GD.tok && !GD.exp) return;
      // ボタンや写真などを押したときは、押したものの動き（ファイルを選ぶ・別の窓を開くなど）を優先する。
      // ここで Google の窓を開くと、ブラウザが「1回の操作で開ける窓は1つ」として、押したものの動きを止めてしまうため
      if(e.target && e.target.closest && e.target.closest('button, a, input, select, label, summary, textarea, canvas, img, [role="button"], [tabindex], .strcard, .spread')) return;
      const left = GD.exp - Date.now();
      if(left > 30 * 60000) return;                       // まだ30分以上ある
      if(!(fileHandle && fileHandle.drive) && $('startModal').hidden) return;   // ドライブのBOOKを編集中か、最初の画面のときだけ
      gRenewing = true;
      gEnsure(true, false, true).then(ok => { if(ok) autoTick(); }).finally(() => { gRenewing = false; });
    }, true);
    // ほかのタブで接続し直したら、このタブもその通行証を使う（同じアカウントのときだけ）
    window.addEventListener('storage', e => {
      if(e.key !== 'pbm-gtok') return;
      let t = null; try{ t = JSON.parse(e.newValue || 'null'); }catch(_){}
      if(!t || !t.tok || t.exp <= Date.now() + 30000 || (GD.email && t.email && t.email !== GD.email) || t.tok === GD.tok) return;
      const was = gValid(); GD.tok = t.tok; GD.exp = t.exp; gExpTimer(); gSync();
      if(!was) autoTick();
    });
    gExpTimer();
  }
  function gEnsure(interactive, pick, force){
    if(gValid() && !pick && !force) return Promise.resolve(true);
    if(GD.wait) return new Promise(res => { const prev = GD.wait; GD.wait = ok => { prev(ok); res(ok); }; });   // 更新中なら、それを待つ
    if(!interactive || !gInit()) return Promise.resolve(false);
    return new Promise(res => {
      GD.wait = res;
      const o = { prompt: pick || !GD.email ? 'select_account' : '' };
      if(GD.email && !pick){ o.login_hint = GD.email; o.hint = GD.email; }
      try{ GD.client.requestAccessToken(o); }catch(e){ GD.wait = null; res(false); }
    });
  }
  // アカウントの切り替え（いまの連携は解除しない。戻すときも、選び直すだけ）
  async function gSwitch(){
    const keep = { tok: GD.tok, exp: GD.exp, email: GD.email };
    GD.tok = ''; GD.exp = 0; GD.root = ''; styFileId = ''; try{ localStorage.removeItem('pbm-gtok'); sessionStorage.removeItem('pbm-gtok'); }catch(e){}
    if(await gEnsure(true, true)){
      // 前のアカウントのBOOKを編集中なら、次の保存は新しいアカウントに新しいBOOKとして
      const moved = GD.email !== keep.email && fileHandle && fileHandle.drive;
      if(moved){ fileHandle = null; autoOn = false; syncAutoUI(); }
      status(`「${GD.email}」のGoogle ドライブに切り替えました。` + (moved ? '編集中のBOOKは、次に保存するとき、このアカウントに新しいBOOKとして保存されます。' : ''));
      return true;
    }
    Object.assign(GD, keep); if(GD.tok) gTokSave();
    gSync(); return false;
  }
  function gForget(){
    try{ if(GD.tok && google.accounts.oauth2.revoke) google.accounts.oauth2.revoke(GD.tok, () => {}); }catch(e){}
    GD.tok = ''; GD.exp = 0; GD.email = ''; GD.root = '';
    try{ localStorage.removeItem('pbm-gacct'); localStorage.removeItem('pbm-gav'); localStorage.removeItem('pbm-gtok'); sessionStorage.removeItem('pbm-gtok'); }catch(e){}
    gSync();
  }
  async function gFetch(url, opt = {}){
    if(!gValid()){ const e = new Error('auth'); e.auth = true; throw e; }
    const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + GD.tok }, opt.headers || {}) }));
    if(r.status === 401){ GD.tok = ''; gSync(); const e = new Error('auth'); e.auth = true; throw e; }
    if(!r.ok){ const e = new Error('drive ' + r.status); e.status = r.status; try{ const j = await r.clone().json(); const er = (j.error && j.error.errors && j.error.errors[0]) || {}; e.reason = er.reason || ''; if(e.reason) e.message += ' ' + e.reason; const what = er.location || er.message || (j.error && j.error.message) || ''; if(what) e.message += ' (' + String(what).slice(0, 80) + ')'; }catch(_){}
      try{ e.message += ' @' + (opt.method || 'GET') + ' ' + String(url).replace(/^https:\/\/www\.googleapis\.com/, '').split('?')[0].replace(/\/[A-Za-z0-9_-]{20,}/g, '/{id}'); }catch(_){} throw e; }
    return r;
  }
  const gJson = async (url, opt) => (await gFetch(url, opt)).json();
  const gq = q => encodeURIComponent(q);
  // ドライブにあるBOOKの名前（小文字）。つながっていなければ null
  async function gBookNames(){
    if(!(await gEnsure(true))) return null;
    const f = await gList(`'${await gRoot()}' in parents and appProperties has { key='pbm' and value='book' } and trashed=false`, 'files(name)');
    return new Set(f.map(x => (x.name || '').toLowerCase()));
  }
  async function gList(q, fields = 'files(id,name,modifiedTime,appProperties,parents)'){
    const out = []; let page = '';
    do{ const j = await gJson(`${GAPI}/drive/v3/files?q=${gq(q)}&fields=nextPageToken,${fields}&pageSize=100&orderBy=modifiedTime desc${page ? '&pageToken=' + page : ''}`); out.push(...(j.files || [])); page = j.nextPageToken || ''; }while(page);
    return out;
  }
  const gCreate = meta => gJson(`${GAPI}/drive/v3/files?fields=id,name`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(meta) });
  const gPatch = (id, meta) => gJson(`${GAPI}/drive/v3/files/${id}?fields=id,name`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(meta) });
  const gCopy = (id, meta) => gJson(`${GAPI}/drive/v3/files/${id}/copy?fields=id,name`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(meta) });
  const gGet = async id => (await gFetch(`${GAPI}/drive/v3/files/${id}?alt=media`)).blob();
  // マイスタイルを Google ドライブで共有（「PHOTO BOOK MAKER」フォルダの「マイスタイル（消さないでください）.json」）。どの端末でも同じマイスタイルに
  let styFileId = '', styBusy = false, styT = 0;
  const STY_NAME = 'マイスタイル（消さないでください）.json';   // ドライブで見て、何のファイルか分かる名前
  const STY_DESC = 'PHOTO BOOK MAKER のマイスタイル（よく使う装飾の組み合わせ）です。消すと、ほかの端末とマイスタイルを共有できなくなります。';   // ドライブの「説明」欄
  async function gStylesFile(){
    if(styFileId) return styFileId;
    const f = await gList(`appProperties has { key='pbm' and value='styles' } and trashed=false`, 'files(id,name,description,modifiedTime)');
    styFileId = f.length ? f[0].id : '';
    if(f.length && (f[0].name !== STY_NAME || f[0].description !== STY_DESC)) try{ await gPatch(styFileId, { name: STY_NAME, description: STY_DESC }); }catch(e){}   // 前の名前（mystyles.json）は、分かる名前と説明に直す
    return styFileId;
  }
  async function gStylesPush(){
    if(!gValid()) return;
    try{
      const at = Number(localStorage.getItem(STY_AT)) || Date.now(), id = await gStylesFile();
      const blob = new Blob([JSON.stringify({ app: 'mihiraki-mystyles', version: 1, at, styles: myStyles })], { type: 'application/json' });
      styFileId = (await gUpload(id ? {} : { name: STY_NAME, description: STY_DESC, parents: [await gRoot()], appProperties: { pbm: 'styles' } }, blob, id || undefined)).id;
    }catch(e){ styFileId = ''; }
  }
  async function gStylesPull(){
    if(!WEB || !gValid() || styBusy) return; styBusy = true;
    try{
      await stylesReady;   // このブラウザのマイスタイルを読み終えてから合わせる
      const id = await gStylesFile(), localAt = Number(localStorage.getItem(STY_AT)) || 0;
      let D = null; if(id){ try{ D = JSON.parse(await (await gGet(id)).text()); }catch(e){ D = null; } }
      const remote = D && Array.isArray(D.styles) ? D.styles.filter(x => x && (x.item || x.items)) : null, rAt = D ? Number(D.at) || 0 : 0;
      if(!remote){ if(myStyles.length) await gStylesPush(); try{ localStorage.setItem('pbm-sty-synced', '1'); }catch(e){} return; }
      const synced = (() => { try{ return localStorage.getItem('pbm-sty-synced') === '1'; }catch(e){ return false; } })();
      try{ localStorage.setItem('pbm-sty-synced', '1'); }catch(e){}
      if(!synced && myStyles.length && remote.length){
        // はじめてつないだとき：両方にあれば合わせる（同じものは1つに）
        const have = new Set(myStyles.map(x => JSON.stringify(x))); remote.forEach(x => { if(!have.has(JSON.stringify(x))) myStyles.push(x); });
        await styStore(myStyles); try{ localStorage.setItem(STY_AT, String(Date.now())); }catch(e){}
        renderStyles(); await gStylesPush();
      } else if(rAt > localAt){
        myStyles = remote; await styStore(myStyles); try{ localStorage.setItem(STY_AT, String(rAt)); }catch(e){}
        renderStyles();
      } else if(localAt > rAt) await gStylesPush();
    }catch(e){} finally{ styBusy = false; }
  }
  if(WEB) stylesHook = () => { clearTimeout(styT); styT = setTimeout(gStylesPush, 800); };
  // アップロード（大きな写真も途切れにくい「再開可能アップロード」）。id があれば中身を差し替え
  async function gUpload(meta, blob, id, signal){
    const r = await gFetch(`${GAPI}/upload/drive/v3/files${id ? '/' + id : ''}?uploadType=resumable&fields=id,name`, { method: id ? 'PATCH' : 'POST', signal,
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': blob.type || 'application/octet-stream' }, body: JSON.stringify(meta) });
    const loc = r.headers.get('Location'); if(!loc) throw new Error('upload');
    const u = await fetch(loc, { method: 'PUT', signal, headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob });
    if(!u.ok) throw new Error('upload ' + u.status);
    return u.json();
  }
  // 小さなファイル（プレビュー画像など）は、1回の通信で上げる
  async function gUploadSmall(meta, blob, signal){
    const bd = 'pbm' + Math.random().toString(36).slice(2), t = blob.type || 'application/octet-stream';
    const body = new Blob([`--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${bd}\r\nContent-Type: ${t}\r\n\r\n`, blob, `\r\n--${bd}--`]);
    return gJson(`${GAPI}/upload/drive/v3/files?uploadType=multipart&fields=id,name`, { method: 'POST', signal, headers: { 'Content-Type': `multipart/related; boundary=${bd}` }, body });
  }
  // マイドライブの「PHOTO BOOK MAKER」フォルダ（なければ作る）
  // 同時に呼ばれても、フォルダは1つだけ作る：調べ中・作成中なら、その結果をいっしょに待つ（アカウントが変われば調べ直す）
  let rootWait = null, rootFor = '';
  function gRoot(){
    if(rootWait && rootFor === GD.email) return rootWait;
    rootFor = GD.email;
    const p = rootWait = gRootFind().finally(() => { if(rootWait === p) rootWait = null; });
    return p;
  }
  async function gRootFind(){
    // 覚えているフォルダが、ドライブ側で削除されていないか確かめる（削除されていたら、新しく作る）
    if(GD.root){ try{ const r = await gJson(`${GAPI}/drive/v3/files/${encodeURIComponent(GD.root)}?fields=trashed`); if(r && !r.trashed) return GD.root; }catch(e){} GD.root = ''; }
    const f = await gList(`appProperties has { key='pbm' and value='root' } and trashed=false`, 'files(id,name)');
    GD.root = f.length ? f[0].id : (await gCreate({ name: 'PHOTO BOOK MAKER', mimeType: 'application/vnd.google-apps.folder', appProperties: { pbm: 'root' } })).id;
    return GD.root;
  }
  const gBooks = () => gList(`appProperties has { key='pbm' and value='book' } and trashed=false`);

