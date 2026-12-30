/* ---------- 共有リンクで開いたとき（?v=…）：編集ツールは出さず、本のようにめくって見るだけの画面 ----------
   いろいろな端末・アプリ内ブラウザ（LINE など）で確実に見られるよう、古い仕組みだけで書いている */
(function(){
  var q = {}; try{ location.search.replace(/^\?/, '').split('&').forEach(function(kv){ var a = kv.split('='); if(a[0]) q[decodeURIComponent(a[0])] = decodeURIComponent(a[1] || ''); }); }catch(e){}
  if(!q.v) return;
  window.PBM_SHARE = true;
  var KEY = (window.PBM_WEB && window.PBM_WEB.apiKey) || '', API = 'https://www.googleapis.com/drive/v3/files/';
  var de = document.documentElement; de.className += ' shv';
  var css = document.createElement('style');
  css.textContent = [
    'html.shv,html.shv body{margin:0;height:100%;background:#fff;overflow:hidden}',
    'html.shv body>*:not(#shv){display:none!important}',
    '#shv{position:fixed;left:0;top:0;right:0;bottom:0;background:#fff;color:#3b3631;font-family:"Zen Kaku Gothic New",-apple-system,"Hiragino Sans","Yu Gothic",sans-serif;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
    '#shv .hd{position:absolute;left:0;right:0;top:0;padding:calc(10px + env(safe-area-inset-top,0px)) 16px 0;text-align:center;font-size:13px;letter-spacing:.08em;color:rgba(59,54,49,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#shv .ft{position:absolute;left:0;right:0;bottom:0;padding:0 16px calc(12px + env(safe-area-inset-bottom,0px));text-align:center;font-size:12px;letter-spacing:.12em;color:rgba(59,54,49,.5)}',
    '#shv .st{position:absolute;left:env(safe-area-inset-left,0px);right:env(safe-area-inset-right,0px);top:env(safe-area-inset-top,0px);bottom:env(safe-area-inset-bottom,0px);-webkit-perspective:3600px;perspective:3600px}',
    '#shv .bk{position:absolute;-webkit-transform-style:preserve-3d;transform-style:preserve-3d;box-shadow:0 1px 3px rgba(0,0,0,.08),0 8px 28px rgba(0,0,0,.10)}',
    '#shv .hf{position:absolute;top:0;height:100%;background-repeat:no-repeat;background-color:#F2F1EE}',
    '#shv .lf{position:absolute;top:0;height:100%;-webkit-transform-style:preserve-3d;transform-style:preserve-3d;z-index:3}',
    '#shv .lf .fc{position:absolute;left:0;top:0;width:100%;height:100%;background-repeat:no-repeat;background-color:#F2F1EE;-webkit-backface-visibility:hidden;backface-visibility:hidden}',
    '#shv .lf .fc.bk2{-webkit-transform:rotateY(180deg);transform:rotateY(180deg)}',
    '#shv .lf .sh{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;opacity:0}',
    '#shv .nv{position:absolute;top:50%;width:46px;height:46px;margin-top:-23px;border:0;border-radius:50%;background:rgba(0,0,0,.06);color:#3b3631;padding:0;cursor:pointer;z-index:5;display:flex;align-items:center;justify-content:center}',
    '#shv .nv svg{width:20px;height:20px;display:block}',
    '#shv .nv.p{left:10px}#shv .nv.n{right:10px}#shv .nv[disabled]{opacity:0;pointer-events:none}',
    '#shv .ld{position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border:3px solid rgba(0,0,0,.08);border-top-color:rgba(0,0,0,.45);border-radius:50%;-webkit-animation:shvr 1s linear infinite;animation:shvr 1s linear infinite}',
    '@-webkit-keyframes shvr{to{-webkit-transform:rotate(360deg)}}@keyframes shvr{to{transform:rotate(360deg)}}',
    '#shv .ms{position:absolute;left:50%;top:50%;width:min(86vw,360px);-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%);text-align:center;font-size:14px;line-height:1.8}',
    '#shv .ms a,#shv .ms button{display:inline-block;margin:10px 6px 0;padding:10px 18px;border-radius:999px;border:1px solid rgba(0,0,0,.25);background:none;color:#3b3631;font:inherit;font-size:14px;text-decoration:none;cursor:pointer}',
    '#shv .ht{position:absolute;left:50%;bottom:calc(44px + env(safe-area-inset-bottom,0px));-webkit-transform:translateX(-50%);transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(0,0,0,.06);font-size:12px;white-space:nowrap;-webkit-transition:opacity .6s;transition:opacity .6s}',
    '@media (pointer:coarse){#shv .nv{background:rgba(0,0,0,.05)}}',
    '#shv{-webkit-transition:background-color .9s ease;transition:background-color .9s ease}#shv.pw{background:#F4F0EA}#shv.pw .nv,#shv.pw .ft{display:none}',
    '#shv .pwc{width:min(86vw,340px);box-sizing:border-box;background:#fff;border:1px solid #E6DFD5;border-radius:20px;padding:30px 26px 22px;color:#3b3631;box-shadow:0 10px 30px rgba(120,100,80,.10);opacity:0;-webkit-transform:translate(-50%,-46%);transform:translate(-50%,-46%);-webkit-transition:opacity 1s ease,-webkit-transform 1s cubic-bezier(.2,.7,.2,1);transition:opacity 1s ease,transform 1s cubic-bezier(.2,.7,.2,1)}',
    '#shv .pwc.in{opacity:1;-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%)}#shv .pwc.out{opacity:0;-webkit-transition-duration:.5s;transition-duration:.5s}',
    '#shv .pwc .ic{width:48px;height:48px;margin:0 auto 14px;border-radius:50%;background:#F5EDE3;color:#B89A7C;display:flex;align-items:center;justify-content:center}#shv .pwc .ic svg{width:22px;height:22px}',
    '#shv .pwc .t1{font-size:14px;font-weight:500;letter-spacing:.03em;margin-bottom:4px}#shv .pwc .t1 span{display:inline-block}#shv .pwc .t2{font-size:12.5px;color:#8a8279;margin-bottom:20px}',
    '#shv .pwc form{display:flex;gap:8px;align-items:center;margin:0}#shv .pwc input{flex:1;min-width:0;font:inherit;font-size:16px;height:44px;box-sizing:border-box;padding:0 16px;border-radius:999px;border:1px solid #DCD5CA;background:#FBF9F6;color:#3b3631;outline:none}#shv .pwc input:focus{border-color:#C4A88C;box-shadow:0 0 0 3px rgba(196,168,140,.2)}#shv .pwc input::placeholder{color:#b0a89d;-webkit-text-security:none}',
    '#shv .pwc button{font:inherit;font-size:13px;font-weight:500;height:44px;margin:0;padding:0 20px;border:0;line-height:44px;border-radius:999px;background:#C4A88C;color:#fff;cursor:pointer;white-space:nowrap}#shv .pwc button:hover{background:#B89A7C}#shv .pwc button[disabled]{opacity:.7;cursor:progress}',
    '#shv .pwc .er{margin-top:10px;font-size:12.5px;color:#C0705F;min-height:1.4em}',
    '#shv.ns,#shv.ns *{-webkit-touch-callout:none}'
  ].join('\n');
  document.head.appendChild(css);

  var root, stage, book, hd, ft, prevB, nextB, pages = [], man = null, pos = 0, busy = false, imgs = [], shvRefit = null;
  function el(t, c, p){ var e = document.createElement(t); if(c) e.className = c; if(p) p.appendChild(e); return e; }
  // 写真集が更新されたら（man.at）、古い画像を使い回さないよう、版の番号を付けて読む
  function ver(){ return man && man.at ? '&v=' + man.at : ''; }
  // 写真は、Google の画像の配信経路から先に読む（ダウンロードは止められやすいので最後の手段）
  function urls(id){ return ['https://lh3.googleusercontent.com/d/' + encodeURIComponent(id) + '=s2400', 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=s2400', API + encodeURIComponent(id) + '?alt=media&key=' + encodeURIComponent(KEY) + ver()]; }
  // 画像を読む：だめなら別の取り出し口へ、ひと回りしてもだめならもう一度
  var CK = null;   // パスワードから作った鍵（パスワード付きのとき）
  function u8(b64s){ var s = atob(b64s), a = new Uint8Array(s.length); for(var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  // パスワード付き：暗号化された写真を読んで、この端末の中で元に戻す
  function loadEnc(k){
    var P = pages[k], tries = 0;
    (function get(){
      var x = new XMLHttpRequest(); x.open('GET', API + encodeURIComponent(P.id) + '?alt=media&key=' + encodeURIComponent(KEY) + ver()); x.responseType = 'arraybuffer'; x.timeout = 30000;
      var bad = function(){ if(++tries < 3) return setTimeout(get, 3000 * tries); P.loading = false; var c = P.cbs; P.cbs = []; c.forEach(function(f){ f(false); }); };
      x.onload = function(){
        if(x.status !== 200) return bad();
        crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8(P.iv) }, CK, x.response).then(function(buf){
          P.src = URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' }));
          var im = new Image(); im.onload = function(){ P.ok = true; P.loading = false; imgs[k] = im; var c = P.cbs; P.cbs = []; c.forEach(function(f){ f(true); }); }; im.onerror = bad; im.src = P.src;
        }, bad);
      };
      x.onerror = x.ontimeout = bad; x.send();
    })();
  }
  function loadImg(k, cb){
    var P = pages[k]; if(!P) return;
    if(P.ok){ if(cb) cb(true); return; }
    (P.cbs = P.cbs || []).push(cb || function(){});
    if(P.loading) return; P.loading = true;
    if(P.iv){ loadEnc(k); return; }
    var list = urls(P.id), i = 0, round = 0;
    (function next(){
      if(i >= list.length){ if(++round < 1){ i = 0; return setTimeout(next, 1200); } P.loading = false; var c1 = P.cbs; P.cbs = []; c1.forEach(function(f){ f(false); }); return; }
      var im = new Image(), u = list[i++], done = false;
      var t = setTimeout(function(){ if(!done){ done = true; im.src = ''; next(); } }, 20000);
      im.onload = function(){ if(done) return; done = true; clearTimeout(t); P.src = u; P.ok = true; P.loading = false; imgs[k] = im; var c2 = P.cbs; P.cbs = []; c2.forEach(function(f){ f(true); }); };
      im.onerror = function(){ if(done) return; done = true; clearTimeout(t); next(); };
      im.src = u;
    })();
  }
  function warm(){ [pos + 1, pos - 1, pos + 2].forEach(function(k){ if(k >= 0 && k < pages.length) loadImg(k); });
    // 残りも、ゆっくり順に
    var k = 0; (function seq(){ while(k < pages.length && pages[k].ok) k++; if(k < pages.length) loadImg(k, function(){ k++; setTimeout(seq, 150); }); })(); }

  var W = 0, H = 0;
  // 写真をなるべく大きく：矢印とページ番号を「左右の空き」に置くか「下の空き」に置くか、写真が大きくなる方を自動で選ぶ（機器に関係なく）
  // 写真の上には何も重ねず、写真が詰まっている向きには余白を取らない
  function layout(){
    if(!pages.length) return;
    var P = pages[pos], ar = P.w / P.h, vw = stage.clientWidth, vh = stage.clientHeight;
    // iPad・iPhone のブラウザは、開いた直後や回転の直後に、まだブラウザの枠を含まない大きな高さを返すことがある。
    // 実際に見えている高さ（visualViewport）より大きくしない（下が切れないように）
    try{ var r0 = stage.getBoundingClientRect(), V = window.visualViewport, sc = V ? V.scale : 1;
      if(!V || sc < 1.05){ var ih = V ? V.height : window.innerHeight, iw = V ? V.width : window.innerWidth;
        vh = Math.max(40, Math.min(vh, Math.floor(ih - Math.max(0, r0.top)))); vw = Math.max(40, Math.min(vw, Math.floor(iw - Math.max(0, r0.left)))); } }catch(e){}
    var m = 6, NB = 46, S = NB + 16, B = NB + 14;
    var wSide = Math.min(vw - 2 * S, (vh - 2 * m) * ar), wLow = Math.min(vw - 2 * m, (vh - 2 * m - B) * ar), side = wSide >= wLow;
    W = Math.max(40, Math.floor(side ? wSide : wLow)); H = Math.floor(W / ar);
    var bl = Math.round((vw - W) / 2), bt = side ? Math.round((vh - H) / 2) : Math.max(m, Math.round((vh - B - H) / 2));
    book.style.width = W + 'px'; book.style.height = H + 'px'; book.style.left = bl + 'px'; book.style.top = bt + 'px';
    var r = stage.getBoundingClientRect(), put = function(el, cx, cy){ el.style.left = Math.round(cx - NB / 2) + 'px'; el.style.top = Math.round(cy - NB / 2) + 'px'; el.style.right = 'auto'; el.style.marginTop = '0'; };
    ft.style.right = 'auto'; ft.style.bottom = 'auto'; ft.style.padding = '0'; ft.style.whiteSpace = 'nowrap';
    if(side){
      var rx = r.left + bl + W + (vw - bl - W) / 2;
      put(prevB, r.left + bl / 2, r.top + vh / 2); put(nextB, rx, r.top + vh / 2);
      ft.style.left = rx + 'px'; ft.style.top = (r.top + bt + H) + 'px'; ft.style.transform = ft.style.webkitTransform = 'translate(-50%,-100%)';   // 右の空きの、写真の下端にそろえて
    } else {
      var cx = r.left + vw / 2, cy = r.top + bt + H + B / 2;
      put(prevB, cx - 74, cy); put(nextB, cx + 74, cy);
      ft.style.left = cx + 'px'; ft.style.top = cy + 'px'; ft.style.transform = ft.style.webkitTransform = 'translate(-50%,-50%)';   // ‹ 13 / 15 › の並び
    }
  }
  // 見開き k の、左（0）か右（1）半分を背景にする
  function face(e, k, side){
    var P = pages[k];
    if(!P || !P.ok){ e.style.backgroundImage = 'none'; return; }
    var s = P.seam || .5, x0 = side ? s : 0, w = side ? 1 - s : s;
    e.style.width = (W * w) + 'px';
    e.style.backgroundImage = 'url("' + P.src + '")';
    e.style.backgroundSize = W + 'px ' + H + 'px';
    e.style.backgroundPosition = (-W * x0) + 'px 0';
  }
  var L, Rh;
  var drawn1 = false;
  function draw(){
    layout();
    if(!drawn1){ drawn1 = true; if(shvRefit) shvRefit(); }   // 最初に出したあとも、少しのあいだ大きさを合わせ直す
    book.innerHTML = ''; L = el('div', 'hf', book); Rh = el('div', 'hf', book);
    var s = pages[pos].seam || .5; L.style.left = '0'; Rh.style.left = (W * s) + 'px';
    face(L, pos, 0); face(Rh, pos, 1);
    var spin = null;
    if(!pages[pos].ok){ spin = el('div', 'ld', stage); loadImg(pos, function(ok){ if(spin && spin.parentNode) spin.parentNode.removeChild(spin); if(ok) draw(); else fail(pos); }); }
    prevB.disabled = pos === 0; nextB.disabled = pos === pages.length - 1;
    ft.textContent = (pos + 1) + ' / ' + pages.length;
  }
  function fail(k){
    var m = el('div', 'ms', stage); m.innerHTML = 'この見開きを準備しています。<br>少し時間をおいて、再読み込みしてください。<br>';
    var b = el('button', '', m); b.textContent = '再読み込み'; b.onclick = function(){ m.parentNode.removeChild(m); pages[k].loading = false; draw(); };
  }
  var can3d = (function(){ try{ return window.CSS && CSS.supports && (CSS.supports('transform-style', 'preserve-3d') || CSS.supports('-webkit-transform-style', 'preserve-3d')); }catch(e){ return false; } })();
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function go(d){
    var k = pos + d; if(busy || k < 0 || k >= pages.length) return;
    if(!pages[k].ok){ loadImg(k, function(ok){ if(ok) go(d); else { pos = k; draw(); } }); return; }
    if(!can3d || reduce || !pages[pos].ok || pages[pos].flat || pages[k].flat){ pos = k; draw(); warm(); return; }   // 一覧のページは、めくらずに切り替える
    busy = true;
    var fwd = d > 0, s = pages[pos].seam || .5, sN = pages[k].seam || .5;
    // 下に見える半分：めくった先の側を、先に新しい見開きにしておく
    if(fwd){ face(Rh, k, 1); Rh.style.left = (W * sN) + 'px'; } else { face(L, k, 0); }
    var lf = el('div', 'lf', book), fr = el('div', 'fc', lf), bk = el('div', 'fc bk2', lf), sh = el('div', 'sh', fr), sh2 = el('div', 'sh', bk);
    lf.style.left = fwd ? (W * s) + 'px' : '0'; lf.style.width = (W * (fwd ? 1 - s : s)) + 'px';
    var org = fwd ? 'left center' : 'right center'; lf.style.webkitTransformOrigin = org; lf.style.transformOrigin = org;
    face(fr, pos, fwd ? 1 : 0); face(bk, k, fwd ? 0 : 1);
    fr.style.width = bk.style.width = '100%';
    sh.style.background = 'linear-gradient(' + (fwd ? 'to right' : 'to left') + ',rgba(0,0,0,.35),rgba(0,0,0,0) 60%)';
    sh2.style.background = 'linear-gradient(' + (fwd ? 'to left' : 'to right') + ',rgba(0,0,0,.35),rgba(0,0,0,0) 60%)';
    var ms = 900, ease = 'cubic-bezier(.45,.05,.25,1)';
    lf.style.webkitTransition = '-webkit-transform ' + ms + 'ms ' + ease; lf.style.transition = 'transform ' + ms + 'ms ' + ease;
    [sh, sh2].forEach(function(x){ x.style.webkitTransition = x.style.transition = 'opacity ' + (ms / 2) + 'ms'; });
    void lf.offsetWidth;
    var rot = 'rotateY(' + (fwd ? -180 : 180) + 'deg)';
    requestAnimationFrame(function(){ lf.style.webkitTransform = rot; lf.style.transform = rot; sh.style.opacity = '1'; setTimeout(function(){ sh2.style.opacity = '0'; }, ms / 2); sh2.style.opacity = '1'; });
    // めくり終わり：見開きを作り直さず（作り直すと、真ん中がちらつく）、めくった紙の下に隠れている半分だけを新しくしてから、紙を外す
    setTimeout(function(){
      if(fwd) face(L, k, 0); else { face(Rh, k, 1); Rh.style.left = (W * sN) + 'px'; }
      requestAnimationFrame(function(){ requestAnimationFrame(function(){
        if(lf.parentNode) lf.parentNode.removeChild(lf);
        pos = k; busy = false;
        prevB.disabled = pos === 0; nextB.disabled = pos === pages.length - 1; ft.textContent = (pos + 1) + ' / ' + pages.length;
        warm();
      }); });
    }, ms + 40);
  }
  // 見られないとき（期限切れ・停止・削除）：パスワード画面と同じ生成り色の背景に、白いカードでやさしく伝える
  function endCard(t1, t2, clock){
    root.classList.add('pw'); stage.innerHTML = ''; var m = el('div', 'ms pwc', stage);
    m.innerHTML = '<div class="ic" aria-hidden="true">' + (clock
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C10.3 5.2 7.8 4.5 4.5 4.5v13c3.3 0 5.8.7 7.5 2 1.7-1.3 4.2-2 7.5-2v-13c-3.3 0-5.8.7-7.5 2z"/><path d="M12 6.5v13"/></svg>')
      + '</div><div class="t1">' + t1 + '</div><div class="t2" style="margin-bottom:4px">' + t2 + '</div>';
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ m.classList.add('in'); }); });
  }
  function msg(html, retry){
    stage.innerHTML = ''; var m = el('div', 'ms', stage); m.innerHTML = html + '<br>';
    if(retry){ var b = el('button', '', m); b.textContent = '再読み込み'; b.onclick = function(){ start(); }; }
  }
  function build(){
    root = el('div'); root.id = 'shv'; root.className = 'ns'; document.body.appendChild(root);
    // 見る画面は、右クリック・長押しのメニューとドラッグを出さない
    document.addEventListener('contextmenu', function(e){ e.preventDefault(); }); document.addEventListener('dragstart', function(e){ e.preventDefault(); });
    hd = el('div', 'hd', root); stage = el('div', 'st', root); ft = el('div', 'ft', root);
    prevB = el('button', 'nv p', root); prevB.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 5l-7 7 7 7"/></svg>'; prevB.setAttribute('aria-label', '前の見開き');
    nextB = el('button', 'nv n', root); nextB.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 5l7 7-7 7"/></svg>'; nextB.setAttribute('aria-label', '次の見開き');
    prevB.onclick = function(e){ e.stopPropagation(); go(-1); }; nextB.onclick = function(e){ e.stopPropagation(); go(1); };
    document.addEventListener('keydown', function(e){ if(e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(1); } else if(e.key === 'ArrowLeft') go(-1); });
    // 画面の右側をタップで次、左側で前。横にスワイプでもめくれる（拡大中はめくらない）
    var sx = 0, sy = 0, st0 = 0;
    stage.addEventListener('touchstart', function(e){ var t = e.touches[0]; sx = t.clientX; sy = t.clientY; st0 = Date.now(); }, { passive: true });
    stage.addEventListener('touchend', function(e){ if(e.touches && e.touches.length) return; var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if(window.visualViewport && visualViewport.scale > 1.05) return;
      if(Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2){ go(dx < 0 ? 1 : -1); e.preventDefault(); } }, { passive: false });
    stage.addEventListener('click', function(e){ if(window.visualViewport && visualViewport.scale > 1.05) return; if(e.target.closest && e.target.closest('.ms')) return; var r = stage.getBoundingClientRect(); go(e.clientX - r.left > r.width / 2 ? 1 : -1); });
    window.addEventListener('resize', function(){ if(pages.length && !busy) draw(); });
    // 見えている広さが落ち着くまで（ブラウザの枠が出たり隠れたり、回転したり）、何度か合わせ直す
    var fitT = [], refit = function(){ fitT.forEach(clearTimeout); fitT = [60, 300, 800, 1600].map(function(ms){ return setTimeout(function(){ if(pages.length && !busy) draw(); }, ms); }); };
    if(window.visualViewport) visualViewport.addEventListener('resize', function(){ if(visualViewport.scale < 1.05) refit(); });
    // 回転したとき、iPad・iPhone は前の向きの幅のまま拡大して見せることがある。いったん拡大を戻してから合わせ直す（ピンチの拡大はそのあとも使える）
    var unzoom = function(){ var mv = document.querySelector('meta[name=viewport]'); if(!mv) return; var c0 = mv.getAttribute('content') || 'width=device-width, initial-scale=1';
      mv.setAttribute('content', c0.replace(/,\s*maximum-scale=[^,]*/g, '') + ', maximum-scale=1'); setTimeout(function(){ mv.setAttribute('content', c0); refit(); }, 450); };
    var turned = function(){ unzoom(); refit(); };
    window.addEventListener('orientationchange', turned);
    try{ var mq = window.matchMedia('(orientation: landscape)'); if(mq.addEventListener) mq.addEventListener('change', turned); else if(mq.addListener) mq.addListener(turned); }catch(e){}
    window.addEventListener('pageshow', refit); window.addEventListener('load', refit);
    shvRefit = refit;
  }
  function start(){
    stage.innerHTML = ''; el('div', 'ld', stage);
    var tries = 0, viaDesc = true;
    (function get(){
      if(!KEY){ msg('このリンクは、いま開けません。<br>少し時間をおいて、再読み込みしてください。', true); return; }
      // 設定は、まずファイルの説明欄から読む（ダウンロードを使わない）。説明欄にないとき（前の形の共有）だけ、中身をダウンロードする
      var x = new XMLHttpRequest(); x.open('GET', API + encodeURIComponent(q.v) + (viaDesc ? '?fields=description' : '?alt=media') + '&key=' + encodeURIComponent(KEY) + '&t=' + Date.now()); x.timeout = 20000;   // 設定ファイルはいつも最新を
      x.onload = function(){
        if(x.status === 200){ try{ man = JSON.parse(viaDesc ? (JSON.parse(x.responseText).description || '') : x.responseText); }catch(e){ man = null; } }
        if(viaDesc && x.status === 200 && !(man && man.app === 'pbm-share')){ viaDesc = false; man = null; return get(); }
        if(man && man.p && !man.pages) man.pages = man.p.map(function(a){ return { id: a[0], w: a[1], h: a[2], seam: a[3], flat: !!a[4] }; });
        if(!man || ((!man.pages || !man.pages.length) && !(man.enc && man.enc.c))){
          // 作られた直後は、公開が行き渡るまで少し読めないことがあるので、しばらく待ってから判断する
          if((x.status === 404 || x.status === 403) && !/rate|limit|quota/i.test(x.responseText || '')){ if(++tries < 3) return setTimeout(get, 5000 * tries); endCard('<span>この写真集は</span><span>見られなくなっています</span>', '公開が止められたか、削除されたようです。'); return; }
          if(++tries < 3) return setTimeout(get, 4000 * tries);
          msg('写真集を準備しています。<br>少し時間をおいて、再読み込みしてください。', true); return;
        }
        if(man.exp && Date.now() > man.exp){ endCard('<span>この写真集の公開は</span><span>終わりました</span>', '公開期間が過ぎたため、見られなくなりました。', true); return; }
        setPages(man.pages || []);
        if(man.enc) askPw(); else open1(man.title);
      };
      x.onerror = x.ontimeout = function(){ if(++tries < 3) return setTimeout(get, 4000 * tries); msg('写真集を準備しています。<br>少し時間をおいて、再読み込みしてください。', true); };
      x.send();
    })();
  }
  function setPages(list){ pages = list.map(function(p){ return { id: p.id, w: p.w || 4, h: p.h || 3, seam: p.flat ? 1 : (p.seam || .5), flat: !!p.flat, iv: p.iv || '' }; }); }
  function open1(title){
        document.title = (title || 'PHOTO BOOK') + ' | PHOTO BOOK';
        hd.hidden = true;   // 上の題名は出さない（写真だけを見せる）
        stage.innerHTML = ''; book = el('div', 'bk', stage); pos = 0;
        // 最初の見開きだけ、ゆっくり浮かび上がるように出す（めくるときは今まで通り）
        book.style.opacity = '0'; book.style.webkitTransform = book.style.transform = 'translateY(14px)';
        var shown = false, reveal = function(){ if(shown) return; shown = true;
          requestAnimationFrame(function(){ requestAnimationFrame(function(){
            book.style.webkitTransition = book.style.transition = 'opacity 1.4s ease, transform 1.4s cubic-bezier(.2,.7,.2,1)';
            book.style.opacity = '1'; book.style.webkitTransform = book.style.transform = 'none';
            setTimeout(function(){ book.style.webkitTransition = book.style.transition = ''; book.style.webkitTransform = book.style.transform = ''; }, 1500);
          }); }); };
        loadImg(0, function(){ draw(); warm(); reveal(); });
        draw();
        if(window.matchMedia && matchMedia('(pointer:coarse) and (orientation:portrait)').matches){
          var h = el('div', 'ht', root); h.textContent = '横にすると、大きく見られます';
          setTimeout(function(){ h.style.opacity = '0'; setTimeout(function(){ if(h.parentNode) h.parentNode.removeChild(h); }, 700); }, 3500);
        }
  }
  // パスワードを聞く
  function askPw(){
    if(!(window.crypto && crypto.subtle)){ msg('この写真集はパスワード付きです。<br>このブラウザでは開けないため、別のブラウザ（Safari・Chrome など）で開いてください。', false); return; }
    // やわらかい明るい画面で、カードをふわっと出す（開いたら暗い背景へゆっくり切り替えて、写真集を出す）
    root.classList.add('pw'); stage.innerHTML = ''; var m = el('div', 'ms pwc', stage);
    m.innerHTML = '<div class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><path d="M12 15v2"/></svg></div><div class="t1"><span>この写真集は</span><span>パスワードで守られています</span></div><div class="t2">受け取ったパスワードを入れてください</div>';
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ m.classList.add('in'); }); });
    var f = el('form', '', m), inp = el('input', '', f), bt = el('button', '', f), er = el('div', 'er', m); inp.placeholder = 'パスワード';
    // 「パスワードを保存しますか？」を出させない：ふつうの文字欄を ● で隠す（隠せないブラウザだけ password 欄）
    var mask = !!(window.CSS && CSS.supports && CSS.supports('-webkit-text-security', 'disc')); inp.type = mask ? 'text' : 'password';
    inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'off'); inp.spellcheck = false; inp.setAttribute('data-lpignore', 'true'); inp.setAttribute('data-1p-ignore', '');
    if(mask) inp.style.webkitTextSecurity = 'disc';
    // 半角英数字・記号だけ（日本語入力は受け付けない。全角英数は半角に直す）
    inp.setAttribute('inputmode', 'email'); inp.setAttribute('lang', 'en');
    (function(){ var comp = false; function fix(){ var v = inp.value, w = v.replace(/[\uFF01-\uFF5E]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/[^\x21-\x7E]/g, ''); if(v !== w) inp.value = w; }
      inp.addEventListener('compositionstart', function(){ comp = true; }); inp.addEventListener('compositionend', function(){ comp = false; fix(); }); inp.addEventListener('input', function(){ if(!comp) fix(); }); })();
    bt.type = 'submit'; bt.textContent = 'ひらく';
    f.onsubmit = function(e){
      e.preventDefault(); if(!inp.value) return; bt.disabled = true; bt.textContent = '確かめています'; er.textContent = '';
      var E = man.enc;
      crypto.subtle.importKey('raw', new TextEncoder().encode(inp.value), 'PBKDF2', false, ['deriveKey']).then(function(base){
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: u8(E.salt), iterations: E.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      }).then(function(k){
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8(E.c ? E.iv : E.tiv) }, k, u8(E.c || E.t)).then(function(buf){
          CK = k; var o = {}; try{ o = JSON.parse(new TextDecoder().decode(buf)) || {}; }catch(_){}
          // 新しい形：写真の並びも暗号化の中（パスワードがないと、どの写真がどこにあるか分からない）
          if(o.p) setPages(o.p.map(function(a){ return { id: a[0], w: a[1], h: a[2], seam: a[3], flat: !!a[4] }; })); else if(o.pages) setPages(o.pages);
          if(!pages.length){ endCard('<span>この写真集は</span><span>見られなくなっています</span>', '公開が止められたか、削除されたようです。'); return; }
          m.classList.add('out'); root.classList.remove('pw');   // 明るい画面から、暗い背景へゆっくり
          setTimeout(function(){ open1(o.title); }, 650);
        });
      }).catch(function(){ bt.disabled = false; bt.textContent = 'ひらく'; er.textContent = 'パスワードがちがいます'; inp.select(); });
    };
    setTimeout(function(){ try{ inp.focus(); }catch(e){} }, 50);
  }
  function boot(){ build(); start(); }
  if(document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
