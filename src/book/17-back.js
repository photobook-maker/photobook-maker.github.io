  // ---------- ブラウザの「戻る」（iPhone の左端スワイプも）＝ツールの中の「戻る」 ----------
  // 開いている画面を閉じる → 編集画面ならスタート画面へ（作業は一時保存）→ スタート画面のときだけ、本当にツールから出る
  {
    const shown = el => el && !el.hidden && el.getClientRects().length > 0;
    const layerOpen = () => shown($('tour')) || shown(viewer) || shown($('manual')) || shown($('setSheet')) || document.body.classList.contains('sideopen')
      || [...document.querySelectorAll('.modal,[aria-modal="true"]')].some(el => el.id !== 'startModal' && !el.closest('#startModal .startsheet') && shown(el));
    const guard = () => { try{ history.pushState({ pbm: 1 }, ''); }catch(e){} };
    if(!(history.state && history.state.pbm)) guard();
    addEventListener('popstate', () => {
      if(layerOpen()){
        const ev = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }); ev.pbmBack = true;
        (document.activeElement && document.activeElement !== document.body ? document.activeElement : document).dispatchEvent(ev);
        guard(); return;
      }
      if(shown($('startModal'))){
        if(shown($('stStep2'))){ $('stBack').click(); guard(); return; }
        history.back(); return;   // スタート画面：ツールから出る
      }
      $('closeEditor').click(); guard();
    });
  }
  $('closeEditor').addEventListener('click', () => {
    // BOOKファイルに保存していない・保存後に変えたときは、閉じる前に保存をすすめる（Esc でやめる）
    if(!unsavedBook()){ closeEditor(); return; }
    const why = bookFile ? `「${bookFile.replace(/[<>&]/g, '')}」に、保存していない変更があります。` : 'このBOOKは、まだ保存していません。';
    // 編集に戻る／保存せず終了（このブラウザにも残さない）／一時保存（このブラウザに残して閉じる）／BOOK保存（保存して閉じる）：同じ形のボタン4つ（Esc・ブラウザの戻るは「編集に戻る」）
    const m = $('pagesModal'), sh = m.querySelector('.sheet'), act = m.querySelector('.actions'), yes = $('pagesYes'), no = $('pagesNo');
    $('pagesTitle').textContent = '編集を中断しますか？'; $('pagesMsg').innerHTML = why;
    const keep = [yes.textContent, no.textContent, yes.className, yes.getAttribute('style'), no.getAttribute('style'), act.getAttribute('style')];
    const drop = document.createElement('button'); drop.type = 'button'; drop.className = 'outline';
    const tmp = document.createElement('button'); tmp.type = 'button';
    [no, drop, tmp, yes].forEach(b => b.setAttribute('style', 'min-width:0;flex:1 1 0;margin:0'));
    const kc = [no.className, yes.className]; no.className = 'qbtn keep'; drop.className = 'qbtn drop'; tmp.className = 'qbtn tmp';
    act.setAttribute('style', ''); m.classList.add('qdlg');
    no.textContent = '編集に戻る'; drop.textContent = '保存せず終了'; tmp.textContent = '一時保存'; yes.textContent = 'BOOK保存'; yes.className = 'qbtn save';
    no.after(drop, tmp);
    const done = k => {
      m.hidden = true; m.classList.remove('qdlg'); drop.remove(); tmp.remove(); document.removeEventListener('keydown', esc); yes.onclick = no.onclick = null;
      [yes.textContent, no.textContent, yes.className] = keep; no.className = kc[0]; yes.setAttribute('style', keep[3]); no.setAttribute('style', keep[4]); act.setAttribute('style', keep[5]);
      if(k === 'tmp') closeEditor();
      else if(k === 'drop') closeEditor(true);
      else if(k === 'save'){ closeAfterSave = true; if(fileHandle && bookFile) doSave(false); else openSaveDialog(); }
    };
    const esc = e => { if(e.key === 'Escape') done('back'); };
    document.addEventListener('keydown', esc);
    yes.onclick = () => done('save'); no.onclick = () => done('back'); drop.onclick = () => done('drop'); tmp.onclick = () => done('tmp');
    m.hidden = false; no.focus();
  });
  // discard：保存せず終了。このブラウザの一時保存（続きから作る）からも消す。BOOKファイル（ドライブ等）はそのまま
  async function closeEditor(discard){
    window.scrollTo(0, 0);   // 次に開くBOOKは、いちばん上から
    discard = discard === true;
    if(discard){ clearTimeout(autoT); dirty = false; if(workId) await deleteWork(workId); }
    else if(hasWork()){ clearTimeout(autoT); dirty = true; await autoSave(); }
    restoring = true;
    try{
      for(let i = 0; i < slots.length; i++) release(i);
      wide.clear(); lost = [];
      loadSamples();
      startNewWork();
      allPairs().forEach((p) => { renderSlot(p * 2); renderSlot(p * 2 + 1); });
      renderAll(); updateGlobal();
    } finally { restoring = false; }
    dirty = false; clearTimeout(autoT);
    if(discard) pruneWorks(true);   // 使われなくなった写真のコピーも片づける
    status('');
    $('stStep2').hidden = true; $('stStep1').hidden = false;
    await renderRecent();
    $('startModal').hidden = false;
  }
  // BOOKファイルは、どこにドロップしても開く（カードや写真欄の外に落としても、ブラウザがファイルを開いて作業が消えないように）
  const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  let dragDepth = 0;
  document.addEventListener('dragover', e => { if(hasFiles(e)) e.preventDefault(); });
  document.addEventListener('dragenter', e => { if(hasFiles(e) && !$('startModal').hidden){ dragDepth++; $('startModal').classList.add('dropping'); } });
  document.addEventListener('dragleave', () => { if(--dragDepth <= 0){ dragDepth = 0; $('startModal').classList.remove('dropping'); } });
  document.addEventListener('drop', e => {
    dragDepth = 0; $('startModal').classList.remove('dropping');
    if(!hasFiles(e) || e.defaultPrevented) return;
    e.preventDefault();
    const f = [...e.dataTransfer.files].find(isProjectFile);
    // Chrome・Edge：ドロップしたファイルにも、あとで上書き保存できるように（ファイルの場所を受け取る）
    let hp = null;
    try{ const it = [...e.dataTransfer.items].find(x => x.kind === 'file' && x.getAsFile() && isProjectFile(x.getAsFile())); if(it && it.getAsFileSystemHandle && !inArtifact) hp = it.getAsFileSystemHandle(); }catch(err){}
    if(f) (hp ? hp.then(h => openProjectFile(f, h && h.kind === 'file' ? h : undefined), () => openProjectFile(f)) : openProjectFile(f));
    else if(!$('startModal').hidden) status('この画面には、BOOKファイル（.pbmk）をドロップできます。');
  });
