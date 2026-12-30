
(function(){
  if(window.PBM_SHARE) return;   // 共有リンクを見ているときは、編集ツールは動かさない
  const $ = id => document.getElementById(id);
  const MAX_PAIRS = 62;               // up to 120 pages (+1 spread and the cover card in 写真集 mode)
  let PAIRS = 12;                     // current page count / 2, set from #pages
  const wide = new Set();             // spreads laid out as ONE photo across both pages (uses the left slot)
  // 写真集 (booklet) mode: the last two slots are the cover (left = back cover, right = front cover), shown as an extra card at the top.
  // 写真集 mode: the page count N is the whole booklet including the cover (A3 sheets = N/4). The four cover faces are the
  // front cover, its inside (blank), the inside of the back cover (blank) and the back cover, so there are N − 4 photo pages,
  // starting on a right-hand page. Body slots = [inside front cover, p.1 … p.(N−4), inside back cover]; slot i = page i and
  // the spreads are (inside cover | 1), (2 | 3), …, (N−4 | inside back cover). PDF = front cover, body, back cover = N pages.
  let booklet = false;
  // 扉・奥付 (写真集 mode option): the first page (right, after the inside cover) and the last page (left) are kept for a
  // title page and a colophon — no photo goes there, but text / logos can, and they are written out like any page
  let tobira = false;
  // only for Photoback LIFE / GRAPH. Their page count is the inside of the book (扉 … 奥付) without the cover, and the
  // pages are 扉 (1, right) · white (2) · photos 3 … N−2 · white (N−1) · 奥付 (N, left) — so N−4 photos plus the front cover.
  // Body slots = [inside front cover, 扉, white, p.3 … p.(N−2), white, 奥付, inside back cover] (N + 2 slots).
  // tobiraLayout = the layout the slots are in now; tobiraOn() = the layout the settings ask for (syncTobiraLayout moves between them)
  const tobiraOn = () => booklet && backOff();   // Photoback books always have 扉・奥付, so it is always on there (no switch)
  let tobiraLayout = false;
  const isTobira = i => booklet && tobiraLayout && (i === 1 || i === bodyLen() - 2);
  const isWhiteP = i => booklet && tobiraLayout && (i === 2 || i === bodyLen() - 3);
  const photoPages = n => n - 4;
  // the half of spread p that Photoback does not print: 'L' / 'R' / '' (the back cover, and the white pages 2 and N−1)
  const noPrintSide = p => (isCover(p) && backOff()) || isWhiteP(p*2) ? 'L' : isWhiteP(p*2+1) ? 'R' : '';
  const isCover = p => booklet && p === PAIRS;
  const bookTotal = () => bodyLen() + 2;
  const pagesValue = () => booklet ? (tobiraLayout ? bodyLen() - 2 : bodyLen() + 2) : bodyLen();   // what the page-count select shows
  const isEnd = p => booklet && (p === 0 || p === PAIRS - 1);
  // Photoback では裏表紙に印刷できないので、写真集モードで Photoback を選んだときは裏表紙も空けたままにする
  const backOff = () => booklet && ['life','2220'].includes(($('crop') || {}).value);
  const isLocked = i => booklet && (i === 0 || i === bodyLen() - 1 || isTobira(i) || isWhiteP(i) || (i === slots.length - 2 && backOff()));   // the blank insides of the cover (and the back cover for Photoback)
  const allPairs = () => { const a = [...Array(PAIRS).keys()]; return booklet ? [PAIRS, ...a] : a; };
  const bodyLen = () => booklet ? slots.length - 2 : slots.length;
  // 一覧のページ番号：ページごと（見開きの左右それぞれ）。表紙の裏・裏表紙の裏は番号なし
  const pageNo = i => {
    if(!booklet) return String(i + 1);
    if(i === slots.length - 1) return '表紙';
    if(i === slots.length - 2) return '裏表紙';
    if(i === 0 || i === bodyLen() - 1) return '';
    if(tobiraLayout && isTobira(i)) return i === 1 ? '扉' : '奥付';
    return String(i);
  };
  const pageSeam = p => (pairUI[p] && pairUI[p].seam) || .5;
  const pairLabel = p => isCover(p) ? '裏表紙・表紙' : !booklet ? `${p*2+1}-${p*2+2}` : p === 0 ? (tobiraLayout ? '扉' : '1') : p === PAIRS - 1 ? (tobiraLayout ? '奥付' : String(p*2)) : `${p*2}-${p*2+1}`;
  // 見開きの下の、左ページ・右ページそれぞれの番号（表紙の裏など、番号のない側は空）
  const sideLabels = p => isCover(p) ? ['裏表紙', '表紙'] : !booklet ? [String(p*2+1), String(p*2+2)] : p === 0 ? ['', tobiraLayout ? '扉' : '1'] : p === PAIRS - 1 ? [tobiraLayout ? '奥付' : String(p*2), ''] : [String(p*2), String(p*2+1)];
  const slotLabel = i => !booklet ? `${i+1}枚目` : i >= bodyLen() ? (i === slots.length - 1 ? '表紙' : '裏表紙') : i === 0 ? '表紙の裏' : i === bodyLen() - 1 ? '裏表紙の裏' : isTobira(i) ? (i === 1 ? '扉' : '奥付') : isWhiteP(i) ? '白紙（印刷なし）' : `${i}ページ`;
  const slots = Array.from({length:PAIRS*2}, () => null); // {src,url,name}
  // わざと空白にしたページ（写真なし。書き出しには必ず含める）
  const blankSet = new Set();
  const hasBlank = p => blankSet.has(p*2) || blankSet.has(p*2+1);
  const blankable = i => !sample && !slots[i] && !isLocked(i) && !isCover(i >> 1) && !wide.has(i >> 1) && i < bodyLen();
  function swapBlank(i, j){ const a = blankSet.has(i), b = blankSet.has(j); if(a) blankSet.add(j); else blankSet.delete(j); if(b) blankSet.add(i); else blankSet.delete(i); }
  // 装飾（文字・画像）: one list per spread. key 'c' = the 写真集 cover, otherwise the spread index
  const DECO_KEY = 'mihiraki-deco-v1';
  let decos = {};
  try{
    const raw = localStorage.getItem(DECO_KEY);
    if(raw){ const v = JSON.parse(raw); if(v && typeof v === 'object') decos = v; }
    else { const old = JSON.parse(localStorage.getItem('mihiraki-cover-text-v1') || '[]'); if(Array.isArray(old) && old.length) decos.c = old; }
    Object.keys(decos).forEach(k => { decos[k] = Array.isArray(decos[k]) ? decos[k].filter(t => t && typeof t.text === 'string') : []; if(!decos[k].length) delete decos[k]; });
  }catch(e){ decos = {}; }
  const dkey = p => isCover(p) ? 'c' : String(p);
  const decoOf = p => decos[dkey(p)] || [];
  const hasDeco = p => decoOf(p).some(t => t && !t.off && (t.kind === 'img' ? !!t.img : !!(t.text && t.text.trim())));
  let sample = true;
  let downloads = null;
  const inArtifact = !!(window.claude && window.claude.use);
  // Web版（Cloudflare などに置いて、Google ドライブと連携する版）。ローカル版では window.PBM_WEB がない
  const PBM_WEB = window.PBM_WEB || {}, WEB = !!window.PBM_WEB;
  // この端末の呼び名（「パソコンのファイルを開く」など。iPad・スマホではその名前で）
  const DEVN = (/iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) ? 'iPad' : /iPhone|Android.+Mobile/.test(navigator.userAgent) ? 'スマホ' : 'パソコン';
  document.querySelectorAll('.devn').forEach(e => { e.textContent = DEVN; });
  // Web版のスマホ・iPad は Google ドライブにつないで使う（ローカルのファイル保存は出さない）
  const MOBILE = WEB && DEVN !== 'パソコン';
  if(MOBILE){ const of = document.getElementById('stOpenFile'); if(of) of.hidden = true; const dl = document.getElementById('driveLocal'); if(dl) dl.textContent = 'ファイルから開く…'; }
  if(WEB){ const li = document.getElementById('stHowCont'); if(li) li.innerHTML = MOBILE
    ? '<b>保存先は Google ドライブ</b>BOOKは自分の Google ドライブに保存され、「Google ドライブ」に並びます。<br>パソコンでも iPad でもスマホでも、どの端末からでも続きから編集できます。'
    : '<b>保存先は「Google ドライブ」か「この端末」</b><span class="howopt"><em>Google ドライブ</em>BOOKを自分のドライブに保存します。パソコン・iPad・スマホ、どの端末からでも続きを編集できます。</span>'
    + '<span class="howopt"><em>この端末</em>このブラウザに自動で一時保存されます。BOOKファイル（.pbmk）としてパソコンに保存することもでき、左下の「パソコンのファイルを開く」から開けます。</span>'
    + '<span class="howopt howall">どちらも、作ったBOOKは上のカードに並びます。</span>'; }
  // iPhone・iPad では .pbmk が選べない（灰色になる）ことがあるので、種類をしぼらずに選べるようにする（中身は開くときに確かめる）
  if(/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)){ const wf = document.getElementById('workFile'); if(wf) wf.removeAttribute('accept'); }
  { const ic = document.querySelector('#stOpenFile svg'); if(ic && DEVN !== 'パソコン') ic.innerHTML = DEVN === 'iPad' ? '<rect x="3" y="1.8" width="10" height="12.4" rx="1.4"/><path d="M7 12.2h2"/>' : '<rect x="4.5" y="1.5" width="7" height="13" rx="1.4"/><path d="M7.2 12.4h1.6"/>'; }

  // ---------- build UI ----------
  const spreadsEl = $('spreads');
  const pairUI = [];
  let justDragged = false;
  for(let p=0;p<MAX_PAIRS;p++){
    const card = document.createElement('section');
    card.className = 'spread';
    card.setAttribute('aria-label', `見開き ${p+1}`);
    card.innerHTML = `
      <div class="stage"><canvas></canvas><span class="lowres" hidden></span><span class="lowres" hidden></span><span class="pvbadge" hidden></span><span class="pvbadge" hidden></span><button class="blkbtn" type="button" hidden></button><button class="blkbtn" type="button" hidden></button><button class="spine" type="button" title="見開きごと移動" aria-label="見開き${p+1}をつかんで移動"><span class="bars"></span></button></div>
      <div class="bar">
        <div class="bside l"><button class="num vopen pn" type="button" title="プレビュー">${p*2+1}</button></div><span class="pval l"></span><span class="pval r"></span>
        <div class="pairslots">
          <div class="slot" tabindex="0" role="button"></div>
          <button class="icon-btn swap" title="左右を入れ替え" aria-label="見開き${p+1}の左右を入れ替え">⇄</button>
          <div class="slot" tabindex="0" role="button"></div>
        </div>
        <div class="ctr"><button class="icon-btn lay" type="button" aria-pressed="false" title="単一ページレイアウト" aria-label="見開き${p+1}を1枚の写真で見開きにする"><svg viewBox="0 0 20 14" width="18" height="13" aria-hidden="true"><rect class="l2" x="1" y="1" width="8" height="12" rx="1"/><rect class="l2" x="11" y="1" width="8" height="12" rx="1"/><rect class="l1" x="1" y="1" width="18" height="12" rx="1"/></svg></button><button class="icon-btn txtbtn" type="button" title="文字・画像を重ねる" aria-label="装飾"><span class="aa" aria-hidden="true">aA</span></button><button class="icon-btn save" type="button" disabled title="画像で保存" aria-label="保存"><svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5h8l2 2v9H3z"/><path d="M5.5 2.5v3.2h4.5V2.5M5.5 13.5V9.5h5v4"/></svg></button></div>
        <div class="bside r"><button class="num vopen pn" type="button" title="プレビュー">${p*2+2}</button></div>
        <div class="meta" hidden></div>
        <div class="sname"></div>
      </div>
      <div class="fallback" hidden>
        <p class="hint">この表示では直接保存できません。画像を長押し（右クリック）して保存してください。</p>
        <img alt="書き出した見開き ${p+1}">
      </div>`;
    spreadsEl.appendChild(card);
    const [sL, sR] = card.querySelectorAll('.slot');
    const ui = {card, cv:card.querySelector('canvas'), slots:[sL,sR], meta:card.querySelector('.meta'),
      save:card.querySelector('.save'), vals:card.querySelectorAll('.bar .pval'), pns:card.querySelectorAll('.bside .pn'), sn:card.querySelector('.bar .sname'), fb:card.querySelector('.fallback'), fbImg:card.querySelector('.fallback img')};
    pairUI.push(ui);

    ui.cv.dataset.pair = p;
    card.querySelectorAll('.blkbtn').forEach((b, n) => {
      ['pointerdown', 'mousedown', 'touchstart'].forEach(ev => b.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
      b.addEventListener('click', e => { e.stopPropagation(); const i = p*2 + n; if(!blankable(i)) return;
        if(blankSet.has(i)) blankSet.delete(i); else blankSet.add(i);
        renderPair(p); status(blankSet.has(i) ? `${slotLabel(i)}を空白ページにしました。` : '空白ページの指定をやめました。'); });
    });
    card.querySelectorAll('.vopen').forEach(b => b.addEventListener('click', () => openViewer(p)));
    // 下の行の幅が変わったら（並べ方・画面の向き・サイドの開閉・文字の読み込みなど）、テンプレの値の置き場所を決め直す
    if(window.ResizeObserver){ let t = 0; new ResizeObserver(() => { cancelAnimationFrame(t); t = requestAnimationFrame(() => fitVals(p)); }).observe(card.querySelector('.bar')); }
    ui.cv.addEventListener('pointerdown', e => {
      if(e.pointerType === 'touch' || e.button !== 0) return;
      const r = ui.cv.getBoundingClientRect();
      startDrag(e, p*2 + (wide.has(p) || (e.clientX - r.left) / r.width < ui.seam ? 0 : 1), ui.cv);
    });
    // iPad・スマホ：写真を長押しすると持ち上がって、そのまま指で動かして並べ替え
    ui.cv.addEventListener('touchstart', e => {
      if(e.touches.length !== 1) return;
      const t = e.touches[0], r = ui.cv.getBoundingClientRect();
      startTouchDrag(t, p*2 + (wide.has(p) || (t.clientX - r.left) / r.width < ui.seam ? 0 : 1));
    }, { passive: true });
    card.querySelector('.spine').addEventListener('pointerdown', e => { if(e.button === 0 && !isEnd(p)) startPairDrag(e, p); });
    // 見開き表示（マウス）：写真の上にカーソルを乗せると「配置写真を調整」の小さな案内
    ui.cv.addEventListener('pointermove', e => {
      const tip = $('pgTip');
      if(viewMode !== 'page' || e.pointerType !== 'mouse' || document.body.classList.contains('moving')){ clearTimeout(pgTipT); pgTipT = 0; tip.classList.remove('show'); return; }
      const r = ui.cv.getBoundingClientRect(), idx = p*2 + (wide.has(p) || (e.clientX - r.left) / r.width < ui.seam ? 0 : 1);
      if(isLocked(idx) || sample || !slots[idx]){ clearTimeout(pgTipT); pgTipT = 0; tip.classList.remove('show'); return; }
      // 位置は固定：乗せている写真（ページ）の上の真ん中、写真のすぐ上
      const one = wide.has(p), cx = one ? r.left + r.width / 2 : idx % 2 === 0 ? r.left + r.width * ui.seam / 2 : r.left + r.width * (1 + ui.seam) / 2;
      tip.style.left = cx + 'px'; tip.style.top = Math.max(4, r.top - 30) + 'px';
      // 乗せてから1秒たってから出す（出ているあいだは、ページを移ると位置だけ移る）
      if(!tip.classList.contains('show') && !pgTipT) pgTipT = setTimeout(() => { pgTipT = 0; tip.classList.add('show'); }, 1000);
    });
    ui.cv.addEventListener('pointerleave', () => { clearTimeout(pgTipT); pgTipT = 0; $('pgTip').classList.remove('show'); });
    ui.cv.addEventListener('pointerdown', () => { clearTimeout(pgTipT); pgTipT = 0; $('pgTip').classList.remove('show'); });
    ui.cv.addEventListener('click', e => {
      if(justDragged){ justDragged = false; return; }
      const r = ui.cv.getBoundingClientRect();
      // iPad・スマホの見開き表示：見開きの左右の端（それぞれ幅の25%）をタップでページ送り（電子書籍と同じ）。真ん中寄りは今までどおりダブルタップで調整
      if(tapTouch && viewMode === 'page' && allPairs()[pagePos] === p){
        const f = (e.clientX - r.left) / r.width;
        if(f < .25 || f > .75){
          dTap = null; const d = f < .25 ? -1 : 1, to = pagePos + d;
          if(to >= 0 && to < allPairs().length){ pgTapFx(d); pageStep(d); }
          return;
        }
      }
      const idx = p*2 + (wide.has(p) || (e.clientX - r.left) / r.width < ui.seam ? 0 : 1);
      if(isLocked(idx)) return;
      const go = () => { if(!sample && slots[idx]) openCrop(idx); else openOne(idx); };
      if(tapTouch) dblTap(idx, e, go, !sample && slots[idx] ? 'ダブルタップで調整' : 'ダブルタップで写真を選ぶ'); else go();
    });
    [sL,sR].forEach((el, k) => {
      const idx = p*2+k;
      el.dataset.idx = idx;
      el.addEventListener('pointerdown', e => {
        if(e.pointerType === 'touch' || e.button !== 0 || e.target.closest('.clear,.trim')) return;
        startDrag(e, idx, el);
      });
      el.addEventListener('touchstart', e => { if(e.touches.length === 1 && !e.target.closest('.clear,.trim')) startTouchDrag(e.touches[0], idx); }, { passive: true });
      el.addEventListener('click', e => { if(justDragged){ justDragged = false; return; } if(tapTouch) dblTap(idx, e, () => openOne(idx), 'ダブルタップで写真を選ぶ'); else openOne(idx); });
      el.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openOne(idx); }});
      el.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('dragover'); });
      el.addEventListener('dragleave', () => el.classList.remove('dragover'));
      el.addEventListener('drop', e => {
        e.preventDefault(); e.stopPropagation(); el.classList.remove('dragover');
        const fs = e.dataTransfer.files;
        if(fs.length > 1) addMany(fs, idx); else if(fs[0]) setSlot(idx, fs[0]);
      });
    });
    card.querySelector('.swap').addEventListener('click', () => {
      [slots[p*2], slots[p*2+1]] = [slots[p*2+1], slots[p*2]]; swapBlank(p*2, p*2+1);
      renderSlot(p*2); renderSlot(p*2+1); renderPair(p);
    });
    card.addEventListener('dragover', e => { e.preventDefault(); card.classList.add('dragover'); });
    card.addEventListener('dragleave', e => { if(!card.contains(e.relatedTarget)) card.classList.remove('dragover'); });
    // dropped on the card: the page under the pointer gets it (left / right of the fold)
    card.addEventListener('drop', e => {
      e.preventDefault(); card.classList.remove('dragover');
      const fs = e.dataTransfer.files; if(!fs.length) return;
      const r = ui.cv.getBoundingClientRect();
      let idx = p*2 + (wide.has(p) || (e.clientX - r.left) / r.width < (ui.seam || .5) ? 0 : 1);
      if(isLocked(idx)) idx = idx ^ 1;
      if(isLocked(idx)) return;
      if(fs.length > 1) addMany(fs, idx); else setSlot(idx, fs[0]);
    });
    ui.save.addEventListener('click', () => confirmLow([p], () => savePairs([p])));
    ui.lay = card.querySelector('.lay');
    ui.txt = card.querySelector('.txtbtn'); ui.txt.addEventListener('click', () => openText(p));
    ui.lay.addEventListener('click', () => toggleWide(p));
  }

  // ---------- samples ----------
  // 24 muted sample tones
  const tones = Array.from({length:MAX_PAIRS*2}, (_,n) => { const hue = (n*47) % 360; return [`hsl(${hue} 14% 38%)`, `hsl(${hue} 18% 14%)`]; });
  function makeSample(n, label){
    const c = document.createElement('canvas'); c.width = 800; c.height = 1200;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0,0,800,1200);
    gr.addColorStop(0, tones[n][0]); gr.addColorStop(1, tones[n][1]);
    g.fillStyle = gr; g.fillRect(0,0,800,1200);
    g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'center';
    if(label){ g.font = '600 130px "Shippori Mincho", serif'; g.fillText(label, 400, 650); }
    else { g.font = '600 200px "Shippori Mincho", serif'; g.fillText(String(n+1), 400, 660); }
    g.font = '400 30px "IBM Plex Mono", monospace'; g.fillText('SAMPLE', 400, 740);
    return c;
  }
  function loadSamples(){ for(let i=0;i<slots.length;i++) slots[i] = isLocked(i) ? null : {src:makeSample(booklet ? Math.max(0, i - (tobiraLayout ? 3 : 1)) : i, i >= bodyLen() ? slotLabel(i) : ''), url:null, name:'', ox:.5, oy:.5, z:1}; sample = true; }
  function dropSamples(){ if(!sample) return; sample = false; track('photos_added'); for(let i=0;i<slots.length;i++){ slots[i] = null; renderSlot(i); } renderAll(); }

