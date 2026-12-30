  // ---------- save ----------
  // 仕上がりサイズのリストで「A・B判（小冊子）」にマウスを乗せたときだけ、右横に「B4 や A4 の紙でも刷れます」の吹き出し
  { const sel = $('crop'), tip = $('cropTip'); let t = 0;
    // 選ぶときのリストは自前で出す（ブラウザ標準のリストでは、項目ごとのマウスオーバーが取れないため）
    const list = document.createElement('div'); list.className = 'cropmenu'; list.hidden = true; list.setAttribute('role', 'listbox'); document.body.appendChild(list);
    const showSide = el => { const r = el.getBoundingClientRect(); tip.classList.add('side'); tip.style.left = (r.right + 10) + 'px'; tip.style.top = (r.top - 4) + 'px'; tip.hidden = false; clearTimeout(t); };
    const hide = () => { clearTimeout(t); tip.hidden = true; };
    const closeList = () => { list.hidden = true; hide(); };
    const openList = () => {
      list.innerHTML = '';
      [...sel.options].filter(o => !o.hidden && !o.disabled).forEach(o => {
        const it = document.createElement('div'); it.className = 'cmitem' + (o.value === sel.value ? ' on' : ''); it.textContent = o.textContent; it.setAttribute('role', 'option');
        it.addEventListener('mouseenter', () => { if(o.value === 'a') showSide(it); else hide(); });
        it.addEventListener('click', () => { closeList(); if(sel.value !== o.value){ sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); } });
        list.appendChild(it);
      });
      const r = sel.getBoundingClientRect(); list.style.left = r.left + 'px'; list.style.top = (r.bottom + 4) + 'px'; list.style.minWidth = r.width + 'px'; list.hidden = false; hide();
    };
    sel.addEventListener('mousedown', e => { e.preventDefault(); sel.focus(); if(list.hidden) openList(); else closeList(); });
    document.addEventListener('mousedown', e => { if(!list.hidden && !list.contains(e.target) && e.target !== sel) closeList(); });
    document.addEventListener('keydown', e => { if(!list.hidden && e.key === 'Escape') closeList(); });
    addEventListener('resize', closeList);
    sel.addEventListener('change', closeList);
    addEventListener('scroll', () => { hide(); if(typeof closeList === 'function') closeList(); }, { passive: true });
  }
  function stamp(){
    const d = new Date(), z = n => String(n).padStart(2,'0');
    return `${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
  }
  // 書き出した JPG に日時を入れる（撮影日時＝書き出した日時、タイムゾーン付き）。Google フォトやパソコンで正しい日時・ページ順に並ぶよう、1枚ごとに1秒ずつ進める
  async function withExif(blob, when){
    if(!blob || blob.type !== 'image/jpeg') return blob;
    const z = n => String(n).padStart(2, '0'), d = when;
    const dt = `${d.getFullYear()}:${z(d.getMonth()+1)}:${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}\0`;
    const o = -d.getTimezoneOffset(), off = `${o < 0 ? '-' : '+'}${z(Math.floor(Math.abs(o) / 60))}:${z(Math.abs(o) % 60)}\0`;
    const T = new Uint8Array(180), v = new DataView(T.buffer), str = (at, t) => { for(let i = 0; i < t.length; i++) T[at + i] = t.charCodeAt(i); };
    str(0, 'II'); v.setUint16(2, 42, true); v.setUint32(4, 8, true);
    const ent = (at, tag, type, cnt, val) => { v.setUint16(at, tag, true); v.setUint16(at + 2, type, true); v.setUint32(at + 4, cnt, true); v.setUint32(at + 8, val, true); };
    v.setUint16(8, 2, true); ent(10, 0x0132, 2, 20, 104); ent(22, 0x8769, 4, 1, 38); v.setUint32(34, 0, true);
    v.setUint16(38, 5, true); ent(40, 0x9000, 7, 4, 0); str(48, '0232'); ent(52, 0x9003, 2, 20, 124); ent(64, 0x9004, 2, 20, 144); ent(76, 0x9010, 2, 7, 164); ent(88, 0x9011, 2, 7, 172); v.setUint32(100, 0, true);
    str(104, dt); str(124, dt); str(144, dt); str(164, off); str(172, off);
    const head = new Uint8Array(10); head.set([0xFF, 0xE1, 0, 0, 0x45, 0x78, 0x69, 0x66, 0, 0]); new DataView(head.buffer).setUint16(2, 2 + 6 + T.length);
    const b = new Uint8Array(await blob.arrayBuffer());
    if(b[0] !== 0xFF || b[1] !== 0xD8) return blob;
    return new Blob([b.subarray(0, 2), head, T, b.subarray(2)], { type: 'image/jpeg' });
  }
  const exifAt = (t0, i) => new Date(t0.getTime() + i * 1000);
  // 写真集モードの「写真集書き出し」と「Photoback 入稿用」は、画質スライダーにかかわらず 100%
  // 描けたかの確認：iPad などはメモリが足りないと、エラーを出さずに空っぽ（透明）の絵を返す。JPG にすると真っ黒になる
  // 見開きは必ず地の色で塗られるので、何か所か見て、どこも透明なら描けていない
  function canvasBlank(c){
    try{
      if(!c.width || !c.height) return true;
      const x = c.getContext('2d'), w = c.width, h = c.height;
      for(const [fx, fy] of [[.02,.02],[.5,.5],[.98,.98],[.25,.75],[.75,.25]]){
        if(x.getImageData(Math.floor((w - 1) * fx), Math.floor((h - 1) * fy), 1, 1).data[3] !== 0) return false;
      }
      return true;
    }catch(e){ return false; }
  }
  async function render(p, withSize, q){
    await coverFontsReady();
    for(let tryN = 0; tryN < 4; tryN++){
      if(tryN) await new Promise(r => setTimeout(r, 400 * tryN));   // 描けなかったら、メモリが空くのを少し待って描き直す
      const out = document.createElement('canvas');
      exporting = true; try{ compose(p, out, 0); } finally { exporting = false; }
      if(canvasBlank(out)){ out.width = out.height = 0; continue; }
      const blob = await new Promise(r => out.toBlob(r, 'image/jpeg', q != null ? q : params().q));
      const w = out.width, h = out.height; out.width = out.height = 0;   // 絵の場所はすぐ空ける（iPad のメモリ不足を起きにくく）
      if(!blob) continue;
      return withSize ? { blob, w, h } : blob;
    }
    return null;
  }
  const isPdf = () => (exOv ? exOv.fmt : $('fmt').value) === 'pdf';
  // minimal PDF: one JPG per page, page size = pixels at 300 dpi
  async function makePdf(pages){
    const enc = new TextEncoder(), parts = [], offs = [];
    let len = 0;
    const push = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
    const n = pages.length, kids = [];
    for(let i=0;i<n;i++) kids.push(`${3+i*3} 0 R`);
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    offs[1] = len; push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    offs[2] = len; push(`2 0 obj\n<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${n} >>\nendobj\n`);
    for(let i=0;i<n;i++){
      // a page is either an image at 300 dpi, or (pageW/pageH in pt) a fixed-size page with the image placed at x,y,dw,dh and an optional background fill
      const pg = pages[i], o = 3+i*3, f = v => (+v).toFixed(2);
      const pw = f(pg.pageW || pg.w*72/300), ph = f(pg.pageH || pg.h*72/300);
      let cs = '';
      if(pg.fill){ const [rr,gg,bb] = pg.fill; cs += `${f(rr/255)} ${f(gg/255)} ${f(bb/255)} rg 0 0 ${pw} ${ph} re f `; }
      if(pg.blob) cs += pg.pageW ? `q ${f(pg.dw)} 0 0 ${f(pg.dh)} ${f(pg.x)} ${f(pg.y)} cm /Im0 Do Q` : `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
      const res = pg.blob ? `/Resources << /XObject << /Im0 ${o+2} 0 R >> >> ` : '/Resources << >> ';
      offs[o] = len; push(`${o} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] ${res}/Contents ${o+1} 0 R >>\nendobj\n`);
      offs[o+1] = len; push(`${o+1} 0 obj\n<< /Length ${cs.length} >>\nstream\n${cs}\nendstream\nendobj\n`);
      if(pg.blob){
        const data = new Uint8Array(await pg.blob.arrayBuffer());
        offs[o+2] = len; push(`${o+2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${data.length} >>\nstream\n`);
        push(data); push('\nendstream\nendobj\n');
      } else { offs[o+2] = len; push(`${o+2} 0 obj\nnull\nendobj\n`); }
    }
    const total = 3 + n*3, xref = len;
    let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for(let i=1;i<total;i++) x += String(offs[i]).padStart(10,'0') + ' 00000 n \n';
    push(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  // ---------- 写真集 PDF: single A4 pages in reading order (front cover, body…, back cover) ----------
  // The copier's booklet mode does the imposition onto A3, so pages stay in plain reading order here.
  async function bookletPages(){
    await coverFontsReady();
    const n = bookTotal(), L = new Array(n + 1).fill(null);   // L[1..n]; the insides of the cover come out blank
    const q = 1;   // 写真集書き出しは常に画質 100%
    const put = async (p, leftNo, rightNo) => {
      // a cover with only text / logos (no photo) is still printed
      if(!hasPhoto(p) && !hasDeco(p) && !hasBlank(p)) return;   // 空白に指定したページも書き出す
      const cv = document.createElement('canvas');
      exporting = pageExport = true; let r; try{ r = compose(p, cv, 0); } finally { exporting = pageExport = false; }
      const half = async (x, w) => {
        const c = document.createElement('canvas'); c.width = w; c.height = r.H;
        c.getContext('2d').drawImage(cv, x, 0, w, r.H, 0, 0, w, r.H);
        const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', q));
        if(!blob) throw new Error('page');
        return { blob, w, h: r.H };
      };
      L[leftNo] = await half(0, r.wa);
      L[rightNo] = await half(r.wa + r.gapPx, r.wb);
    };
    await put(PAIRS, n, 1);                                   // cover: back (left) | front (right)
    for(let k=0;k<PAIRS;k++){
      if(exStop) return null;   // ［中止］
      gBusy('', `ページを準備しています ${k+1} / ${PAIRS}`, k / PAIRS * .95);
      await put(k, 2*k + 2, 2*k + 3);
    }
    return L;
  }
  async function saveBookletPdf(st, toDir){
    exStart('ページを準備しています'); await exPaint();
    let L;
    try{ L = await bookletPages(); }catch(e){ gBusyOff(); status('書き出しに失敗しました。ページの解像度を下げてください。'); return; }
    if(!L) return;
    const A4W = 595.28, A4H = 841.89, n = bookTotal();
    const hex = $('blank').value.replace('#',''), fill = [0,2,4].map(i => parseInt(hex.substr(i,2),16));
    const pages = [];
    // Aサイズ = A4 pages for the copier's 小冊子 printing; any other shape: each page is exactly the photo's shape (no margins)
    const a4 = $('crop').value === 'a';
    for(let i=1;i<=n;i++){
      const pg = L[i];
      if(!a4){
        if(!pg){ pages.push({ pageW: A4H * (cropOn() ? ratio() : 2/3), pageH: A4H, fill }); continue; }
        const pw = A4H * pg.w / pg.h;
        pages.push({ ...pg, pageW: pw, pageH: A4H, x: 0, y: 0, dw: pw, dh: A4H, fill: null });
        continue;
      }
      if(!pg){ pages.push({ pageW:A4W, pageH:A4H, fill }); continue; }
      // fit the page into A4; if the shape differs, keep it against the binding edge (odd = right-hand page → left edge)
      const s = Math.min(A4W / pg.w, A4H / pg.h), dw = pg.w * s, dh = pg.h * s;
      const x = i % 2 === 1 ? 0 : A4W - dw, y = (A4H - dh) / 2;
      pages.push({ ...pg, pageW:A4W, pageH:A4H, x, y, dw, dh, fill: (dw < A4W - 0.5 || dh < A4H - 0.5) ? [255,255,255] : null });
    }
    gBusy('', 'PDF にまとめています', .97); await exPaint();
    let name = exOv && exOv.name ? `${exOv.name}.pdf` : `photobook_${st}_${n}P.pdf`; const blob = await makePdf(pages);
    gBusyOff(); if(exStop) return;
    const done = where => status(a4 ? `写真集 PDF（A4・${n}ページ、A3に${n/4}枚。表紙の裏と裏表紙の裏は白紙）を${where}保存しました。マルチコピー機の「小冊子」で A3 に印刷してください。`
                                    : `写真集 PDF（${n}ページ、ページの形は画面のアスペクト比のまま）を${where}保存しました。`);
    if(toDir){
      try{
        if(exOv && exOv.name) name = (await freeName(saveDir, name)).name;
        const fh = await saveDir.getFileHandle(name, { create: true });
        const w = await fh.createWritable(); await w.write(blob); await w.close();
        done(`「${saveDir.name}」に`); return;
      }catch(e){ console.warn(e); status(`フォルダに書き込めませんでした（${e && e.name || 'Error'}）。ダウンロードで保存します…`); await new Promise(r => setTimeout(r, 1200)); }
    }
    if(!downloads && !inArtifact && await sharePdf(blob, name, () => done(''))) return;
    try{
      const r = await saveBlob(blob, name);
      if(r === 'blocked'){ status('この表示では直接保存できません。'); return; }
      done('');
    }catch(e){
      if(e && e.code === 'declined') status('保存をキャンセルしました。');
      else if(e && e.code === 'rate_limited') status('保存の確認画面が開いています。閉じてから押してください。');
      else status('PDF を保存できませんでした。');
    }
  }
  async function savePairs(list){
    list = list.filter(pairReady);
    if(!list.length) return;
    const st = stamp(), t0 = new Date();
    let done = 0;
    // 1つだけのときは、1秒たっても終わらないときだけ窓を出す（一瞬だけ出てチラつかないように）
    exStop = false; exOn = true;
    const showT = setTimeout(() => { if(exOn && !exStop) exStart(list.length > 1 ? `見開きを準備しています` : `見開き ${list[0] + 1} を準備しています`, null); }, list.length > 1 ? 0 : 1000);
    const off = () => { clearTimeout(showT); gBusyOff(); };
    for(const p of list){
      const img = await render(p, true);
      if(exStop){ clearTimeout(showT); return; }   // ［中止］
      if(!img){ off(); status(`見開き ${p+1} の書き出しに失敗しました。ページの解像度を下げてください。`); return; }
      if(list.length === 1) off();
      const pdf = isPdf();
      const blob = pdf ? await makePdf([img]) : await withExif(img.blob, exifAt(t0, done));
      const filename = `mihiraki_${st}_${isCover(p) ? '00' : String(p+1).padStart(2,'0')}.${pdf ? 'pdf' : 'jpg'}`;
      if(downloads){
        try{ await downloads.save({filename, data:blob}); done++; }
        catch(e){
          if(e && e.code === 'declined'){ status(`見開き ${p+1} の保存をキャンセルしました。`); return; }
          if(e && e.code === 'too_large'){ status('ファイルが大きすぎます。ページの解像度を下げてください。'); return; }
          if(e && e.code === 'rate_limited'){ status('保存の確認画面が開いています。閉じてから押してください。'); return; }
          showFallback(p, img.blob); done++;
        }
      } else if(inArtifact){
        showFallback(p, img.blob); done++;
      } else if(list.length === 1 && (pdf ? await sharePdf(blob, filename) : await shareImages([{ blob, name: filename }]))){
        return;   // iPhone・iPad：「写真に保存」から写真アプリへ
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = filename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        done++;
        await new Promise(r => setTimeout(r, 400));
      }
    }
    off();
    status(`${done}組を書き出しました。` + (!downloads && !inArtifact ? 'ダウンロードフォルダを確認してください。' : ''));
  }
  function buildSheet(){
    const list = allPairs().filter(pairReady);   // 空白に指定したページ・文字だけのページも作品の一部なので含める
    if(!list.length) return null;
    const cols = Math.min(+$('sheetCols').value, list.length), rows = Math.ceil(list.length / cols);
    const W = 4500, M = 135, G = 75, MY = 30, GY = 15, LBL = 69;
    const cellW = (W - M*2 - G*(cols-1)) / cols, cellH = cellW * 3/4;
    const H = Math.round(MY*2 + rows*(cellH + LBL) + (rows-1)*GY);
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const g = out.getContext('2d');
    const bg = $('sheetBg').value, dark = bg !== '#FFFFFF';
    g.fillStyle = bg; g.fillRect(0,0,W,H);
    const tmp = document.createElement('canvas');
    list.forEach((p, k) => {
      const c = k % cols, r = Math.floor(k / cols);
      const x = M + c*(cellW + G), y = MY + r*(cellH + LBL + GY);
      // size the spread to its cell first, then draw it once at exactly that size (no second shrink)
      let geo; exporting = true; try{ geo = compose(p, tmp, 64); } finally { exporting = false; }
      const s = Math.min(cellW / geo.W, cellH / geo.H);
      exporting = true; try{ compose(p, tmp, Math.max(1, Math.floor(Math.max(geo.W, geo.H) * s))); } finally { exporting = false; }
      const dw = tmp.width, dh = tmp.height, dx = Math.round(x + (cellW-dw)/2), dy = Math.round(y + (cellH-dh)/2);
      g.save(); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 27; g.shadowOffsetY = 9;
      g.fillStyle = '#000'; g.fillRect(dx, dy, dw, dh); g.restore();
      g.drawImage(tmp, dx, dy, dw, dh);
      g.fillStyle = dark ? '#C9C8C3' : '#3A3B3F';
      g.font = '500 45px "IBM Plex Mono", ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'top';
      // ページ番号は、それぞれのページの真ん中に
      const sm = pageSeam(p);
      [[p*2, sm / 2], [p*2 + 1, sm + (1 - sm) / 2]].forEach(([i, f]) => { const t = pageNo(i); if(t) g.fillText(t, dx + dw * f, y + cellH + 12); });
    });
    return out;
  }
  $('saveSheet').addEventListener('click', exRun(async () => {
    if(pvBlock(() => $('saveSheet').click(), true)) return;
    if(sample || !slots.some(Boolean)){ status('写真を入れると一覧を作れます。'); return; }
    // the same folder choice as 見開一括書き出し / 1枚ずつ書き出し (asked straight from the click)
    let toDir = false;
    try{ toDir = await ensureDir(); }catch(e){ status('保存しませんでした。'); return; }
    exStart('一覧を作っています', null); await exPaint();
    const out = buildSheet();
    if(!out){ gBusyOff(); status('写真を入れると一覧を作れます。'); return; }
    const blob = await new Promise(r => out.toBlob(r, 'image/jpeg', params().q));   // 画質スライダーに従う
    gBusyOff(); if(exStop) return;
    if(!blob){ status('一覧の書き出しに失敗しました。'); return; }
    // the overview is always a JPG, whatever 保存形式 says
    const filename = `index_${stamp()}.jpg`;
    const data = blob;
    const fb = () => { const im = $('sheetFbImg'); if(im.src.startsWith('blob:')) URL.revokeObjectURL(im.src); im.src = URL.createObjectURL(blob); $('sheetFb').hidden = false; };
    if(toDir){
      try{
        const fh = await saveDir.getFileHandle(filename, { create: true });
        const w = await fh.createWritable(); await w.write(data); await w.close();
        status(`一覧（${filename}）を「${saveDir.name}」に保存しました。`); return;
      }catch(e){ console.warn(e); status(`フォルダに書き込めませんでした（${e && e.name || 'Error'}）。ダウンロードで保存します…`); await new Promise(res => setTimeout(res, 1200)); }
    }
    if(downloads){
      try{ await downloads.save({filename, data}); status('一覧を保存しました。'); }
      catch(e){
        if(e && e.code === 'declined') status('一覧の保存をキャンセルしました。');
        else if(e && e.code === 'rate_limited') status('保存の確認画面が開いています。閉じてから押してください。');
        else { fb(); status('一覧を書き出しました。'); }
      }
    } else if(inArtifact){ fb(); status('一覧を書き出しました。'); }
    else if(await shareImages([{ blob: data, name: filename }])){ /* iPhone・iPad：「写真に保存」から写真アプリへ */ }
    else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      status('一覧を保存しました。ダウンロードフォルダを確認してください。');
    }
  }, '一覧'));
  function showFallback(p, blob){
    const ui = pairUI[p];
    if(ui.fbImg.src.startsWith('blob:')) URL.revokeObjectURL(ui.fbImg.src);
    ui.fbImg.src = URL.createObjectURL(blob);
    ui.fb.hidden = false;
  }
  // ---------- batch save: one folder chosen once, or one ZIP ----------
  let saveDir = null;
  const canPickDir = typeof window.showDirectoryPicker === 'function';
  // ask for the folder on every press (straight from the click, before any slow work); all spreads then go into it
  async function ensureDir(){
    if(!canPickDir) return false;
    try{
      saveDir = await window.showDirectoryPicker({ id: 'mihiraki', mode: 'readwrite' });
      return true;
    }catch(e){
      if(e && e.name === 'AbortError') throw e;   // the person closed the folder picker
      return false;                               // not allowed here (e.g. inside a frame): fall back to ZIP
    }
  }

  // iPad・スマホ：書き出したJPGを、共有画面から「写真」に保存（ZIPにしない）
  // iPhone・iPad：PDF は共有の画面から（「ファイルに保存」や、コンビニ印刷のアプリへそのまま送れる）
  async function sharePdf(blob, name, done){
    if(canPickDir || !navigator.canShare || !navigator.share) return false;
    let f; try{ f = new File([blob], name, { type: 'application/pdf' }); if(!navigator.canShare({ files: [f] })) return false; }catch(e){ return false; }
    status('PDF ができました。');
    askYesNo('PDF ができました', `<p>「保存先を選ぶ」を押すと、いつもの共有の画面が出ます。</p><p>・保存するとき：<b>「"ファイル"に保存」</b><br>・すぐ印刷するとき：<b>コンビニ印刷のアプリ</b>（ネットプリントなど）</p>`, async () => {
      try{ await navigator.share({ files: [f] }); if(done) done(); else status('PDF を共有しました。'); }
      catch(e){ status(e && e.name === 'AbortError' ? '共有をキャンセルしました。' : '共有できませんでした。'); }
    }, '保存先を選ぶ', '閉じる');
    return true;
  }
  async function shareImages(files){
    if(canPickDir || !navigator.canShare || !navigator.share) return false;
    let fl; try{ fl = files.map(f => new File([f.blob], f.name.split('/').pop(), { type: f.blob.type || 'image/jpeg' })); if(!navigator.canShare({ files: fl })) return false; }catch(e){ return false; }
    status(`${fl.length}枚の書き出しができました。`);
    askYesNo('書き出しができました', `<p>${fl.length}枚の JPG ができました。「保存先を選ぶ」を押すと、いつもの共有の画面が出ます。</p><p>・写真アプリに入れるとき：<b>「${fl.length > 1 ? fl.length + '枚の画像を保存' : '画像を保存'}」</b><br>・ファイルアプリに入れるとき：<b>「"ファイル"に保存」</b>（置き場所を選べます）</p>`, async () => {
      try{ await navigator.share({ files: fl }); status(`${fl.length}枚を共有しました。`); }
      catch(e){ status(e && e.name === 'AbortError' ? '保存をキャンセルしました。' : '保存できませんでした。'); }
    }, '保存先を選ぶ', '閉じる');
    return true;
  }
  // minimal ZIP (stored, no compression: JPG is already compressed)
  const CRC = (() => { const t = new Uint32Array(256); for(let n=0;n<256;n++){ let c = n; for(let k=0;k<8;k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8){ let c = 0xFFFFFFFF; for(let i=0;i<u8.length;i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  async function makeZip(files){
    const parts = [], central = []; let offset = 0;
    const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)), dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate());
    for(const f of files){
      const data = new Uint8Array(await f.blob.arrayBuffer()), name = new TextEncoder().encode(f.name), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(c.buffer, name);
      offset += 30 + name.length + data.length;
    }
    const csize = central.reduce((a, b) => a + b.byteLength, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, offset, true);
    return new Blob([...parts, ...central, e.buffer], { type: 'application/zip' });
  }
  // 書き出しの窓で入れたファイル名（使えない文字は _ に）。入れていないときは今までどおりの名前
  function fileSafe(t){ return String(t || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 100); }
  const exName = dflt => (exOv && exOv.name) || dflt;
  // フォルダに同じ名前があれば「（2）」などを付けて、上書きしない
  async function freeName(dir, name, also){
    const dot = name.lastIndexOf('.'), stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
    const has = async n => { try{ await dir.getFileHandle(n); return true; }catch(e){ return false; } };
    for(let i = 1; i < 100; i++){
      const sfx = i === 1 ? '' : `（${i}）`, n = stem + sfx + ext;
      if(!(await has(n)) && !(also && await has(also(sfx)))) return { name: n, sfx };
    }
    return { name, sfx: '' };
  }
  async function saveBlob(blob, filename){
    if(downloads){ await downloads.save({ filename, data: blob }); return 'saved'; }
    if(inArtifact) return 'blocked';
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    return 'saved';
  }
  async function saveAllSpreads(dest){
    const list = allPairs().filter(pairReady);
    if(!list.length) return;
    let toDir;
    if(!dest) try{ toDir = await ensureDir(); }catch(e){ status('保存しませんでした。フォルダを選んだあと「このサイトにファイルの編集を許可しますか？」で「許可する」を押すと保存できます。'); return; }
    const st = stamp(), files = [], t0 = new Date();
    const pdf = !dest && isPdf(), imgs = [];   // Google フォトには、PDF の BOOK でも JPG で入れる（BOOK の保存形式は変えない）
    if(pdf && booklet){ await saveBookletPdf(st, toDir); return; }
    const bSpan = dest ? .5 : .95;
    if(dest){ exStop = false; gBusy('Google フォトに保存しています', `見開きを準備しています 1 / ${list.length}`, 0); gpCancelOn(); } else exStart(`見開きを準備しています 1 / ${list.length}`);
    await exPaint();
    for(const p of list){
      if(exStop) return;   // ［中止］（前の見開きの仕上げ中に押されたとき）
      status(`見開き ${imgs.length + 1} / ${list.length} を書き出し中…`);
      gBusy('', `見開きを準備しています ${imgs.length + 1} / ${list.length}`, imgs.length / list.length * bSpan);
      const img = await render(p, true, booklet ? 1 : null);
      if(exStop) return;   // ［中止］
      if(!img){ gBusyOff(); status('書き出しに失敗しました（端末のメモリが足りない可能性があります）。ほかのタブを閉じてもう一度試すか、ページの解像度を下げてください。'); return; }
      gBusyImg(img.blob);
      imgs.push(img);
      if(!pdf) files.push({ name: `${exName('mihiraki_' + st)}_${isCover(p) ? '00' : String(p+1).padStart(2,'0')}.jpg`, blob: await withExif(img.blob, exifAt(t0, files.length)) });
    }
    // JPG のときは、見開きの最後に一覧（index）を足す（一覧書き出しと同じ設定：列数・背景色）
    if(!pdf && !exStop && exIndexCur){
      status('一覧を書き出し中…'); gBusy('', '一覧を作っています', bSpan);
      const sh = buildSheet(), sb = sh && await new Promise(r => sh.toBlob(r, 'image/jpeg', params().q));
      if(sb) gBusyImg(sb);
      if(sb) files.push({ name: `${exName('mihiraki_' + st)}_index.jpg`, blob: await withExif(sb, exifAt(t0, files.length)) });
    }
    if(dest && exStop) return;
    if(dest && !pdf){ await gpUpload(files, dest); return; }
    if(exStop) return;
    if(pdf){
      // one PDF holding every spread, one spread per page
      gBusy('', 'PDF にまとめています', .97); await exPaint();
      let name = `${exName('mihiraki_' + st)}.pdf`; const blob = await makePdf(imgs);
      gBusyOff(); if(exStop) return;
      if(toDir){
        try{
          if(exOv && exOv.name) name = (await freeName(saveDir, name)).name;
          const fh = await saveDir.getFileHandle(name, { create: true });
          const w = await fh.createWritable(); await w.write(blob); await w.close();
          status(`${imgs.length}見開きを1つの PDF（${name}）にして「${saveDir.name}」に保存しました。`);
          return;
        }catch(e){ console.warn(e); status(`フォルダに書き込めませんでした（${e && e.name || 'Error'}）。ダウンロードで保存します…`); await new Promise(r => setTimeout(r, 1200)); }
      }
      if(!downloads && !inArtifact && await sharePdf(blob, name)) return;
      try{
        const r = await saveBlob(blob, name);
        if(r === 'blocked'){ savePairs(list); return; }
        status(`${imgs.length}見開きを1つの PDF（${name}）にして保存しました。`);
      }catch(e){
        if(e && e.code === 'declined') status('保存をキャンセルしました。');
        else if(e && e.code === 'rate_limited') status('保存の確認画面が開いています。閉じてから押してください。');
        else status('PDF を保存できませんでした。');
      }
      return;
    }
    gBusyOff();
    if(toDir){
      try{
        // 名前を入れたときは、同じ名前のファイルがあれば全部に「（2）」などを付けて、上書きしない
        if(exOv && exOv.name && files.length){ const nm = exOv.name, f0 = files[0].name, { sfx } = await freeName(saveDir, f0, x => f0.replace(nm, nm + x));
          if(sfx) files.forEach(f => { f.name = f.name.replace(nm, nm + sfx); }); }
        for(const f of files){
          const fh = await saveDir.getFileHandle(f.name, { create: true });
          const w = await fh.createWritable(); await w.write(f.blob); await w.close();
        }
        status(`${files.length}枚を「${saveDir.name}」に保存しました。`);
        return;
      }catch(e){
        // writing into the folder failed (e.g. a synced/protected folder): say why, then hand over a ZIP instead
        console.warn(e);
        status(`フォルダに書き込めませんでした（${e && e.name || 'Error'}）。ZIP にまとめて保存します…`);
        await new Promise(r => setTimeout(r, 1200));
      }
    }
    if(await shareImages(files)) return;
    status('ZIP にまとめています…');
    const zip = await makeZip(files);
    try{
      const zn = `${exName('mihiraki_' + st)}.zip`, r = await saveBlob(zip, zn);
      if(r === 'blocked'){ savePairs(list); return; }
      status(`${files.length}枚を1つの ZIP（${zn}）にまとめて保存しました。`);
    }catch(e){
      if(e && e.code === 'declined') status('保存をキャンセルしました。');
      else if(e && e.code === 'rate_limited') status('保存の確認画面が開いています。閉じてから押してください。');
      else savePairs(list);
    }
  }
  $('saveAll').addEventListener('click', () => { if(allPairs().some(pairReady)) gpAskDest(); });
  saveAllSpreads = exRun(saveAllSpreads, '見開き一括'); savePairs = exRun(savePairs, '見開き1組'); saveSingles = exRun(saveSingles, booklet && backOff() ? '入稿用' : '1枚ずつ');

