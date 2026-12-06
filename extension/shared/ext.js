// 확장앱 전용: 팝업·사이드패널·새 탭 화면 조정
(() => {
  const mode = document.documentElement.dataset.mode || 'tab';
  const api = typeof chrome !== 'undefined' ? chrome : null;
  const appUrl = hash => api.runtime.getURL('app.html') + (hash || location.hash || '');
  const openTab = hash => { api.tabs.create({ url: appUrl(hash) }); if (mode === 'popup') window.close(); };

  // 마지막으로 본 탭 기억(팝업은 열 때마다 새로 뜨므로)
  const TAB_KEY = 'gh-ext-tab';
  const show0 = showTab;
  showTab = t => { show0(t); try { localStorage.setItem(TAB_KEY, t); } catch (e) {} };
  if (!GH_START_HASH) { try { const t = localStorage.getItem(TAB_KEY); if (t && t !== S.tab && ['map', 'year', 'plan', 'mine'].includes(t)) showTab(t); } catch (e) {} }

  // 팝업·패널 위쪽 버튼: 새 탭에서 크게 보기, (크롬) 옆 패널에 띄우기
  if (mode !== 'tab' && api) {
    const row = document.createElement('div'); row.className = 'wrap extrow';
    const add = (label, title, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'extbtn'; b.textContent = label; b.title = title; b.addEventListener('click', fn); row.appendChild(b); };
    add('새 탭에서 크게 보기', '새 탭에서 크게 보기', () => openTab());
    if (mode === 'popup' && api.sidePanel && api.sidePanel.open && api.windows) {
      let wid = null; api.windows.getCurrent(w => { wid = w && w.id; });
      add('옆 패널에 띄우기', '브라우저 오른쪽 패널에 띄우기', () => {
        if (wid == null) return;
        api.sidePanel.open({ windowId: wid }).then(() => window.close()).catch(() => {});
      });
    }
    document.querySelector('.top').appendChild(row);
  }

  // 팝업에서는 파일 선택 창이 열리면 팝업이 닫히므로, 백업 불러오기는 새 탭에서
  document.addEventListener('click', e => {
    if (mode === 'popup' && e.target.closest('label[for=bkFile]')) { e.preventDefault(); openTab('#tab=mine'); }
  }, true);
})();
