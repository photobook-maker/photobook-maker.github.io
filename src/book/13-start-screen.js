  // ---------- 起動時の「何を作りますか？」 ----------
  // picks the mode / size / page count / format for what is being made; everything stays changeable in the top bar afterwards
  const START = {
    spread: { name: '見開きコラージュ', booklet: false, crops: [['2:3', '2:3'], ['4:3', '4:3'], ['sq', '1:1'], ['a', 'A・B判'], ['none', 'トリミングしない']], crop: '2:3', pages: [4, 8, 16, 24, 36, 48, 60, 72, 96, 120], page: 24, fmt: 'jpg' },
    conv:   { name: '写真集', booklet: true, crop: 'a', fixedOut: 'a3', pages: CONV_PAGES, page: 28, fmt: 'pdf' },
    life:   { name: 'Photoback LIFE', booklet: true, crop: 'life', fixedOut: 'pb', pages: [16, 24, 36, 48, 60, 72, 96, 120], page: 24, fmt: 'jpg' },
    graph:  { name: 'Photoback GRAPH', booklet: true, crop: '2220', fixedOut: 'pb', pages: [48, 72, 96, 120], page: 48, fmt: 'jpg' }
  };
  let stK = null, stCrop = null, stPage = null, stFmt = null, stOut = null;
  // 解像度 choices: the same list as the top bar, shown as width × height for the chosen shape
  const stPx = H => !H ? '元の解像度' : stCrop === 'none' ? `縦 ${H}px` : `${Math.round(H * (RATIOS[stCrop] || 2/3))}×${H}px`;
  function stOuts(){
    $('stOuts').innerHTML = [...$('outH').options].map(o => `<button type="button" data-v="${o.value}">${stPx(+o.value)}</button>`).join('');
    stSel($('stOuts'), stOut);
  }
  const stSel = (box, val) => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(val) ? 'true' : 'false'));
  function stSummary(){
    const c = START[stK], n = stPage;
    const pg = !c.booklet ? `${n}ページ（${n/2}見開き・写真${n}枚）`
      : stK === 'conv' ? `表紙・裏表紙を含めて全${n}ページ（写真${n-2}枚＝中${n-4}枚＋表紙・裏表紙2枚、A3 ${n/4}枚）`
      : `中身${n}ページ＋表紙（写真${n-3}枚＝中${n-4}枚＋表紙1枚、扉・奥付つき）`;
    // the resolution the size brings with it (same table as the top bar)
    const fx = stK === 'conv' && stCrop !== 'a' ? '' : START[stK].fixedOut, px = stPx(+stOut) + (fx === 'a3' ? '（A3 用。B4・A4・B5 の紙でもきれいに刷れます）' : fx === 'pb' ? '（Photoback の指定サイズ）' : '');
    // 「保存形式」は上で選んだとおりなので、代わりに何ができあがるかを書く
    const out = fx === 'pb' ? '入稿：書き出しの「入稿用」で各ページを p01_tobira・p03… の名前で書き出し、Photoback の同じページへ'
      : stK === 'conv' ? (stFmt === 'pdf' ? (stCrop === '2:3' ? `できあがり：PDF 1つ（全${n}ページ）。スマホやタブレットでめくって見る写真集に` : `できあがり：PDF 1つ（全${n}ページ）。コンビニのマルチコピー機で「小冊子」を選んで刷るだけ`) : `できあがり：見開きごとの JPG 画像 ${n/2}枚（表紙・裏表紙の見開きを含む）`)
      : (stFmt === 'pdf' ? `できあがり：${n/2}見開きをまとめた PDF 1つ。タブレットでめくれば、ちいさな写真集に` : `できあがり：見開きごとの JPG 画像 ${n/2}枚。SNS にそのまま載せられます`);
    // 上のボタンをくり返さず、そこから分かること（並び・印刷のしかた・できあがりの大きさ）を書く
    const H = +stOut, W = H && stCrop !== 'none' ? Math.round(H * (RATIOS[stCrop] || 2/3)) : 0;
    const lines = !c.booklet ? [
        `並べ方：2枚の写真が向かい合って、見開き${n/2}組に。組み合わせしだいで物語が生まれます`,
        `大きさ：${!H ? '元の写真の大きさのまま。いちばん高画質です' : `見開き1枚 ${W ? `${W * 2}×${H}px` : `縦 ${H}px`}。${H >= 2400 ? '大きな画面や印刷にも負けません' : H >= 1600 ? 'スマホでもパソコンでもくっきり' : 'SNS にちょうどいい軽さ'}`}`]
      : stK === 'conv' && stCrop === '2:3' ? [
        `形：2:3。写真の形のまま、切れずに収まります（デジタルで見る用）`,
        `大きさ：1ページ ${stPx(H)}。${H >= 2400 ? '大きな画面にも負けません' : H >= 1600 ? 'スマホでもパソコンでもくっきり' : 'SNS にちょうどいい軽さ'}`]
      : stK === 'conv' ? [
        `印刷：A3 の紙 ${n/4}枚に両面で。重ねて二つ折りにすれば A4 の一冊に`,
        `画質：A3 で刷っても 300dpi のくっきり仕上げ。元の写真は縦 ${H}px くらいあると安心です`]
      : [
        `並び：表紙 → 扉 → 写真${n-4}ページ → 奥付（Photoback と同じ）`,
        `画質：Photoback の指定サイズ（1ページ ${stPx(H)}）で書き出し。元の写真は縦 ${H}px 以上あると安心です`];
    $('stSum').textContent = [...lines, out].join('\n');
    $('stWarn').textContent = '';
    { const cut = { a: ['A・B判', '少し短い形', '上下が少し'], life: ['Photoback LIFE', '少し短い形', '上下が少し'], '2220': ['Photoback GRAPH', '短い形', '上下が'], '4:3': ['4:3', '短い形', '上下が'], sq: ['1:1（正方形）', '正方形', '上下（横の写真は左右）が'] }[stCrop];
      if(cut){ const w = document.createElement('span'); w.className = 'stsumwarn'; w.textContent = (stCrop === 'sq' ? '⚠ 1:1 は正方形なので、写真のアスペクト比（2:3・4:3）とは形が違います。' : stCrop === '4:3' ? '⚠ 4:3 のページは、写真のアスペクト比（2:3）とは形が違います。' : `⚠ ${cut[0]} のページは、写真のアスペクト比（2:3・4:3）とは形が違います。`) + '\n写真の端が切れるので、編集中に写真をクリックして位置を調整してください。'; $('stWarn').append(w); } $('stWarn').hidden = !cut; }
    { const n2 = document.createElement('span'); n2.className = 'stsumnote'; n2.textContent = '※ この設定は、編集中もいつでも画面上部から変えられます。'; $('stSum').append(n2); }
  }
  // 見開きの設定の行を、コラージュの画面（box）へ移す。box がなければ、もとの STEP 2 に戻す
  let stRows = null;
  function spreadRows(box){
    stRows = stRows || [$('stFmtRow'), $('stPages').closest('.strow'), $('stCropRow'), $('stOutRow'), $('stSum')];
    const foot = $('stStep2').querySelector('.stfoot');
    stRows.forEach(n => box ? box.append(n) : foot.before(n));
  }
  function stShow2(k){
    stSetup(k);
    $('stStep1').hidden = true; $('stStep2').hidden = false; $('stGo').focus();
  }
  function stSetup(k){
    spreadRows(null); stK = k; const c = START[k]; stCrop = c.crop; stPage = c.page; stFmt = c.fmt; stOut = NATIVE_H[stCrop] || '0';
    $('stTitle2').textContent = c.name;
    const card = document.querySelector(`#startModal .stcard[data-k=${k}]`);
    $('stIc2').innerHTML = card.querySelector('.stic').innerHTML;
    $('stStep2').className = 'ststep ' + [...card.classList].find(x => /^c\d$/.test(x));
    $('stCropRow').hidden = !c.crops && stK !== 'conv';
    $('stFmtRow').hidden = c.fixedOut === 'pb';   // Photoback takes JPG, so no choice there
    $('stOutRow').hidden = !!c.fixedOut;   // コンビニ印刷: A3 size (prints cleanly smaller too) / Photoback: the size Photoback asks for
    $('stCrops').innerHTML = (c.crops || []).map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('');
    // 写真集：仕上がりサイズは A・B判で固定。選べないが、何が仕上がるかを見せるために表示だけ
    if(stK === 'conv') stConvCrops();
    $('stPages').innerHTML = c.pages.map(v => `<button type="button" data-v="${v}"><b>${v}ページ</b><small>${!c.booklet ? `（写真${v}枚）` : stK === 'conv' ? `写真${v - 2}枚（中${v - 4}＋表裏2）` : `写真${v - 3}枚（中${v - 4}＋表紙1）`}</small></button>`).join('');
    stSel($('stCrops'), stCrop); stSel($('stPages'), stPage); stSel($('stFmts'), stFmt); stOuts(); stSummary();
  }
  // 写真集：仕上がりサイズは A・B判（小冊子。印刷にも使える）か 2:3（写真の形のまま、デジタルで見る用）。PDF・JPG のどちらでも選べる
  function stConvCrops(){
    if(stK !== 'conv') return;
    const note = stCrop === '2:3' ? '写真の形のまま、デジタルで見る用' : stFmt === 'pdf' ? 'A3・B4・A4・B5 の紙で刷れます（A3 なら A4 の本に）' : '印刷にも使える形';
    $('stCrops').innerHTML = `<button type="button" data-v="a">A・B判${stFmt === 'pdf' ? '（小冊子）' : ''}</button><button type="button" data-v="2:3">2:3</button><span class="stfixnote">${note}</span>`;
    $('stOutRow').hidden = stCrop !== '2:3';   // 2:3 のときだけ、ページの解像度を選べる
  }
  // ---------- 起動時の背景：美濃の手漉き和紙 ----------
  // 画像は持たず、その場で描く。細い繊維がむらなく絡み、簀の目（横のうすい筋）と糸目（縦のうすい筋）がかすかに見える。明るさは端末の設定によらず、いつも明るい紙の色
  function makeWashi(){
    const S = 1024, k = .8, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    let seed = 20261116; const R = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    // つなぎ目が見えないよう、端にかかるものだけ反対側にも描く
    const wrap = (x0, y0, x1, y1, fn) => { for(const dx of [-S, 0, S]) for(const dy of [-S, 0, S]){ if(x1 + dx < 0 || x0 + dx > S || y1 + dy < 0 || y0 + dy > S) continue; g.save(); g.translate(dx, dy); fn(); g.restore(); } };
    g.fillStyle = '#E9E1D3'; g.fillRect(0, 0, S, S);
    // 厚みのむら
    for(let i = 0; i < 90; i++){ const x = R()*S, y = R()*S, r = 60 + R()*220, lite = R() < .55, a = .09 * k * (.4 + R()) * .55;
      wrap(x - r, y - r, x + r, y + r, () => { const gr = g.createRadialGradient(x, y, 0, x, y, r), col = lite ? '255,253,248' : '150,132,105';
        gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }); }
    // 繊維：向きを少しずつ変えながら進む、やわらかい線。両端は細く、まわりはにじむ
    const fiber = (len, w, a, wob) => { let x = R()*S, y = R()*S, t = R()*Math.PI*2; const n = Math.max(6, Math.round(len / 7)), st = len / n, pts = [[x, y]];
      const drift = (R() - .5) * wob * .5; let x0 = x, y0 = y, x1 = x, y1 = y;
      for(let i = 0; i < n; i++){ t += drift / n * 6 + (R() - .5) * wob; x += Math.cos(t) * st; y += Math.sin(t) * st; pts.push([x, y]); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      wrap(x0 - 4, y0 - 4, x1 + 4, y1 + 4, () => { g.lineCap = g.lineJoin = 'round';
        for(const [mw, ma] of [[4.2, .10], [2.2, .22], [1, 1]]){
          for(let i = 1; i < pts.length - 1; i++){ const u = i / (pts.length - 1), tp = Math.pow(Math.sin(Math.PI * u), .55);
            const m0 = [(pts[i-1][0] + pts[i][0]) / 2, (pts[i-1][1] + pts[i][1]) / 2], m1 = [(pts[i][0] + pts[i+1][0]) / 2, (pts[i][1] + pts[i+1][1]) / 2];
            g.beginPath(); g.moveTo(m0[0], m0[1]); g.quadraticCurveTo(pts[i][0], pts[i][1], m1[0], m1[1]);
            g.lineWidth = Math.max(.35, w * mw * tp); g.strokeStyle = `rgba(255,254,251,${a * ma * (.55 + .45 * tp)})`; g.stroke(); } } }); };
    for(let i = 0; i < 5200; i++) fiber(16 + R()*44, .32 + R()*.3, (.07 + R()*.13) * k * 2.2, .5);
    for(let i = 0; i < 900; i++) fiber(60 + R()*120, .4 + R()*.4, (.08 + R()*.14) * k * 2.4, .2);
    // 簀の目（横）と糸目（縦。弱め）
    for(let y = 0; y < S; y += S / 128){ const a = .024 * k * (.5 + R()); g.fillStyle = `rgba(120,102,76,${a})`; g.fillRect(0, y + (R()-.5)*.6, S, 2.2); g.fillStyle = `rgba(255,254,251,${a*1.2})`; g.fillRect(0, y + 3.4, S, 1.8); }
    for(let x = S / 16; x < S; x += S / 8){ const gr = g.createLinearGradient(x - 5, 0, x + 5, 0), a = .035 * k * .4;
      gr.addColorStop(0, 'rgba(120,102,76,0)'); gr.addColorStop(.5, `rgba(120,102,76,${a})`); gr.addColorStop(1, 'rgba(120,102,76,0)'); g.fillStyle = gr; g.fillRect(x - 5, 0, 10, S); }
    // 表面のこまかい凹凸
    const im = g.getImageData(0, 0, S, S), d = im.data;
    for(let i = 0; i < d.length; i += 4){ const v = (R() - .5) * 11; d[i] += v; d[i+1] += v; d[i+2] += v; }
    g.putImageData(im, 0, 0);
    return c.toDataURL('image/jpeg', .9);
  }
  // 最初は無地の紙の色で出し、描けたら和紙に差し替える（起動を待たせない）
  // 描くのは最初の1回だけ。2回目からは、この端末に覚えておいたものをすぐ使う
  { const KEY = 'pbm-washi-v1', put = u => { $('startModal').style.backgroundImage = `url(${u})`; };
    let u = null; try{ u = localStorage.getItem(KEY); }catch(e){}
    if(u) put(u); else setTimeout(() => { try{ const w = makeWashi(); put(w); try{ localStorage.setItem(KEY, w); }catch(e){} }catch(e){} }, 400); }
  // 開き直したときに、前に見ていた位置（いちばん下など）から始まらないように：ブラウザに位置を戻させない
  try{ history.scrollRestoration = 'manual'; }catch(e){}
  let stClose = function(){ $('startModal').hidden = true; };
  // 最初の画面で何を選んで始めたかを、アナリティクスに送る（選んだ種類・保存形式・ページ数・サイズ・解像度だけ。写真や個人の情報は送らない）
  function track(name, p){ try{ if(typeof window.gtag === 'function') window.gtag('event', name, p || {}); }catch(e){} }
  // いま、この人が持っているBOOKの数（ドライブならドライブのBOOK、パソコンならこのブラウザに残っているBOOK）
  // いまの冊数を、その人の属性として送る（人ごとに、いちばん新しい冊数だけが残る）
  let lastBc = '';
  function reportBookCount(n, where){
    const v = String(n), k = where + ':' + v; if(k === lastBc) return; lastBc = k;
    try{ if(typeof window.gtag !== 'function') return; window.gtag('set', 'user_properties', { book_count_now: v }); track('book_count_update', { book_count_now: v, book_place: where }); }catch(e){}
  }
  async function bookCountNow(drive){
    try{ if(drive){ if(!gValid()) return null; return (await gBooks()).length; } return (await worksAll()).filter(w => w.bookFile).length; }catch(e){ return null; }
  }
  function photoBucket(){ const n = sample ? 0 : slots.filter(Boolean).length; return n === 0 ? '0枚' : n <= 5 ? '1-5枚' : n <= 20 ? '6-20枚' : '21枚以上'; }
  function startLog(how){
    try{
      if(typeof window.gtag !== 'function') return;
      const CS = { '2:3':'2:3', life:'LIFE', '2220':'GRAPH', a:'A・B判', sq:'1:1', '4:3':'4:3', none:'トリミングなし' };
      const kind = KIND_NAME[workKind()] || '', fmt = ($('fmt').value || '').toUpperCase(), pg = pagesValue() + 'P', cr = CS[$('crop').value] || $('crop').value, oh = $('outH').value === '0' ? '元の解像度' : $('outH').value + 'px';
      window.gtag('event', 'start_work', { work_kind: kind, work_combo: [kind, fmt, pg, cr, oh].join(' / '), work_how: how });
    }catch(e){}
  }
  function stApply(){
    const c = START[stK];
    if(c.booklet !== booklet) setBooklet(c.booklet);
    $('crop').value = stCrop; $('crop').dispatchEvent(new Event('change'));
    $('pages').value = String(stPage); $('pages').dispatchEvent(new Event('change'));
    $('outH').value = String(stOut); $('outH').dispatchEvent(new Event('input')); $('outH').dispatchEvent(new Event('change'));
    $('fmt').value = stFmt; $('fmt').dispatchEvent(new Event('change'));
    startNewWork(); saveSettings(); status(''); startLog('new'); stClose();
  }
  // コラージュは別ファイル（js/collage.js）。届く前に押されたら、届いてから開く
  const clgReady = run => window.PBMCollage ? run() : addEventListener('load', () => window.PBMCollage && run(), { once: true });
  document.querySelectorAll('#startModal .stcard').forEach(b => b.addEventListener('click', () => { if(b.dataset.k === 'spread') clgReady(() => window.PBMCollage.open()); else stShow2(b.dataset.k); }));
  // コラージュの画面（別のスクリプト）に、書き出しの部品と「見開き」の始め方を渡す
  window.PBMHost = { refresh: () => renderRecent(),
    // コラージュのカードの × も、本と同じ窓と動き
    closeLists: () => { if(WEB){ $('driveModal').hidden = true; GD.showHid = false; } },
    ui: {
      drive: (f, done) => {
        if((f.appProperties || {}).hidden !== '1'){ askBookRemove(f, done); return; }
        askChoice2(f.name, { html: '<b>一覧に戻す</b><small>最初の画面の一覧に戻して、続きから編集できるようにします。</small><span class="sdgo sub">一覧に戻す</span>', go: async () => {
          try{ await gPatch(f.id, { appProperties: { hidden: null } }); }catch(e){ status('戻せませんでした。もう一度お試しください。'); return; }
          status(`「${f.name}」を一覧に戻しました。`); done(); } }, { html: '<b>全て削除する</b><small>写真ごと Google ドライブのゴミ箱に移します。30日のあいだは、ドライブのゴミ箱から戻せます。</small><span class="sdgo del">削除</span>', go: () => bookTrash(f, done) }, 'コラージュ');
      },
      local: (name, when, inDrive, gone) => {
        if(!inDrive){
          askYesNo('この作業を削除しますか？', `<p>「コラージュ」（一時保存・${when}）を、このブラウザから消します。<br>元に戻せません。</p>`, gone, '削除する', 'キャンセル');
          $('pagesModal').classList.add('warn'); return;
        }
        askChoice2(name, { html: '<b>この端末から消す</b><small>Google ドライブのコラージュはそのまま残ります。保存していない変更は消えます。</small><span class="sdgo sub">消す</span>', go: gone },
          { html: '<b>全て削除する</b><small>写真ごと Google ドライブのゴミ箱に移します。30日のあいだは、ドライブのゴミ箱から戻せます。</small><span class="sdgo del">削除</span>', go: async () => {
            if(!gValid() && !(await gEnsure(true))){ status('Google ドライブにつながらないため、削除できませんでした。'); return; }
            bookTrash({ id: inDrive, name, appProperties: { pbm: 'cbook' } }, gone); } }, 'コラージュ');
      } }, doubleTap: onDoubleTap, text: { draw: (g, t, W, H) => drawTextItem(g, t, 0, 0, W, H, 0), size: (g, t, H) => textLayout(g, t, H), ready: t => ensureFont(t), groups: FONT_GROUPS, rec: FONT_REC, swatches: SWATCHES }, makePdf, makeZip, saveBlob, freeName, canPickDir, pickDir: async () => (await ensureDir()) ? saveDir : null, spread: { show: box => { stSetup('spread'); spreadRows(box); }, start: () => stApply() }, account: () => GD.email || '',
    // コラージュの保存先（Google ドライブの「PHOTO BOOK MAKER」フォルダ。BOOK とは別の印を付けるので、BOOK の一覧には出ない）
    drive: { on: WEB, valid: () => gValid(), ensure: () => gEnsure(true),
      list: () => gList(`(appProperties has { key='pbm' and value='cbook' } or appProperties has { key='pbm' and value='collage' }) and trashed=false`),
      get: id => gGet(id),
      email: () => GD.email,
      // 上のバーの保存名を押したとき（本と同じ）：切れていればつなぎ直し、つながっていればフォルダを開く
      folder: async (name, id) => {
        if(!gValid()){ await gEnsure(true); return; }
        askYesNo('Google ドライブを開きますか？', `<p>${id ? `「${esc2(name)}」を保存している` : '「PHOTO BOOK MAKER」の'}フォルダを、新しいタブで開きます。</p>`, async () => {
          const url = x => `https://drive.google.com/drive/folders/${encodeURIComponent(x)}?authuser=${encodeURIComponent(GD.email)}`;
          if(id || GD.root){ window.open(url(id || GD.root), '_blank', 'noopener'); return; }
          const w = window.open('about:blank', '_blank');
          try{ const r = await gRoot(); if(w) w.location.href = url(r); }catch(e){ if(w) w.close(); }
        });
      },
      // フォルダの中の設定（collage.json）を読む
      open: async id => {
        const kids = await gList(`'${id}' in parents and trashed=false`, 'files(id,name,appProperties)');
        const j = kids.find(f => (f.appProperties || {}).pbm === 'cjson'); if(!j) throw new Error('json');
        const D = JSON.parse(await (await gGet(j.id)).text());
        // 写真の大きさ（上げるときに付けた印の後ろ）。この端末の控えが同じ写真かを確かめるのに使う
        const size = new Map(kids.map(f => [f.id, Number(String((f.appProperties || {}).key || '').split(':')[1]) || 0]));
        (D.photos || []).forEach(q => { q.size = size.get(q.gid) || 0; });
        return D;
      },
      // BOOK と同じように、1作品を1つのフォルダにする。写真は、まだ上げていないものだけを送る
      save: async (name, data, photos, id, onStep, thumb, onFolder, ctl = {}) => {
        let folder = '', made = false;
        if(id){ try{ const f = await gJson(`${GAPI}/drive/v3/files/${encodeURIComponent(id)}?fields=mimeType,trashed`); if(!f.trashed && f.mimeType === 'application/vnd.google-apps.folder') folder = id; }catch(e){ if(e.auth) throw e; } }   // 前の形（.pbmc）や消されたものは、新しいフォルダにする
        if(!folder){ folder = (await gCreate({ name, mimeType: 'application/vnd.google-apps.folder', parents: [await gRoot()], appProperties: { pbm: 'cdraft' } })).id; made = true; }
        onFolder(folder);
        const kids = await gList(`'${folder}' in parents and trashed=false`, 'files(id,name,appProperties)'), have = new Map(), gid = new Map();
        kids.forEach(f => { const a = f.appProperties || {}; if(a.pbm === 'cphoto') have.set(a.key, f.id); });
        const todo = [];
        photos.forEach(p => { const key = p.id + ':' + p.file.size; if(have.has(key)) gid.set(p.id, have.get(key)); else todo.push({ p, key }); });
        let n = 0; const fresh = [];
        try{
          for(const { p, key } of todo){
            if(ctl.stop) break;
            onStep(++n, todo.length);
            const up = (await gUpload({ name: p.name, parents: [folder], appProperties: { pbm: 'cphoto', key } }, p.file, '', ctl.signal)).id;
            gid.set(p.id, up); fresh.push(up);
          }
        }catch(e){ if(!ctl.stop) throw e; }
        if(ctl.stop){
          // 作りかけは残さない：新しいフォルダはまるごと、前からある作品は今回上げた写真だけをゴミ箱へ
          for(const fid of made ? [folder] : fresh){ try{ await gPatch(fid, { trashed: true }); }catch(e){} }
          const e = new Error('canceled'); e.canceled = true; throw e;
        }
        if(ctl.lock) ctl.lock();   // ここからの仕上げは数秒なので、止めない
        data.photos = data.photos.map(q => Object.assign({}, q, { gid: gid.get(q.id) }));
        const j = kids.find(f => (f.appProperties || {}).pbm === 'cjson');
        await gUpload(j ? {} : { name: 'collage.json', parents: [folder], appProperties: { pbm: 'cjson' } }, new Blob([JSON.stringify(data)], { type: 'application/json' }), j ? j.id : undefined);
        // 使わなくなった写真は、ドライブのゴミ箱へ（設定を書き終えてから）
        const keep = new Set(gid.values());
        for(const [, fid] of have) if(!keep.has(fid)) await gPatch(fid, { trashed: true });
        const t = kids.find(f => (f.appProperties || {}).pbm === 'cthumb');
        const tid = thumb ? (await gUpload(t ? {} : { name: 'thumb.jpg', parents: [folder], appProperties: { pbm: 'cthumb' } }, thumb, t ? t.id : undefined)).id : (t ? t.id : '');
        await gPatch(folder, { name, appProperties: { pbm: 'cbook', thumb: tid, pages: String(data.pages.length), ratio: data.ratio } });
        return folder;
      } } };
  $('stCrops').addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; stCrop = b.dataset.v; stOut = (stK === 'conv' && stCrop === '2:3' ? '2400' : NATIVE_H[stCrop]) || '0'; stConvCrops(); stSel($('stCrops'), stCrop); stOuts(); stSummary(); });
  $('stOuts').addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; stOut = b.dataset.v; stSel($('stOuts'), stOut); stSummary(); });
  $('stPages').addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; stPage = +b.dataset.v; stSel($('stPages'), stPage); stSummary(); });
  $('stFmts').addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return; stFmt = b.dataset.v; stSel($('stFmts'), stFmt); stConvCrops(); stSel($('stCrops'), stCrop); stOuts(); stSummary(); });
  $('stBack').addEventListener('click', () => { track('start_back', { work_kind: (START[stK] || {}).name || '' }); $('stStep2').hidden = true; $('stStep1').hidden = false; });
  $('stGo').addEventListener('click', stApply);
  // 使い方 inside the first question: how to use this start screen
  $('stHow').addEventListener('click', () => {
    const box = $('stHowBox'), open = box.hidden;
    box.hidden = !open; $('stHow').setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  $('stKeep').addEventListener('click', () => { startNewWork(); startLog('keep'); stClose(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && !e.pbmBack && !$('startModal').hidden) stClose(); });
