// 프로젝트 카드 동작
// - 카드 접기/펼치기, 상세 섹션 탭, 트러블 슈팅 아코디언
// - JS가 없으면 모든 내용이 펼쳐진 채로 보입니다 (기본값).
// - 접힌 카드·다른 탭·닫힌 아코디언 안으로 가는 링크를 누르면, 먼저 그 위치를 열고 이동합니다.
(function () {
  const projects = document.querySelectorAll('.project');

  /* ---------- 상세 섹션 탭 ---------- */
  function selectTab(tabs, index, { focus = false } = {}) {
    tabs.forEach(({ tab, panel }, i) => {
      const active = i === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panel.hidden = !active;
    });
    if (focus) tabs[index].tab.focus();
  }

  document.querySelectorAll('.project-detail-inner').forEach((inner, pIndex) => {
    const blocks = [...inner.querySelectorAll(':scope > section.block[data-tab]')];
    if (blocks.length < 2) return;

    const list = document.createElement('div');
    list.className = 'detail-tabs';
    list.setAttribute('role', 'tablist');
    list.setAttribute('aria-label', '프로젝트 상세 섹션');

    const tabs = blocks.map((panel, i) => {
      if (!panel.id) panel.id = `p${pIndex}-panel-${i}`;
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'detail-tab';
      tab.id = `${panel.id}-tab`;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      const count = panel.querySelectorAll('.trouble').length;
      tab.innerHTML = panel.dataset.tab + (count ? ` <span class="tab-count">${count}</span>` : '');
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      list.appendChild(tab);
      return { tab, panel };
    });

    list.addEventListener('click', (event) => {
      const tab = event.target.closest('[role="tab"]');
      if (tab) selectTab(tabs, tabs.findIndex((t) => t.tab === tab));
    });
    // 좌우 화살표 / Home / End로 탭 이동
    list.addEventListener('keydown', (event) => {
      const current = tabs.findIndex((t) => t.tab === document.activeElement);
      if (current < 0) return;
      const keys = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 };
      if (!(event.key in keys)) return;
      event.preventDefault();
      selectTab(tabs, (keys[event.key] + tabs.length) % tabs.length, { focus: true });
    });

    inner.insertBefore(list, blocks[0]);
    inner.classList.add('tabs-ready');
    inner._tabs = tabs;
    selectTab(tabs, 0);

    // 트러블 슈팅 아코디언: 첫 항목만 열어 둠
    inner.querySelectorAll('details.trouble').forEach((d, i) => { d.open = i === 0; });
  });

  /* ---------- 카드 접기/펼치기 ---------- */
  function setExpanded(project, expanded, { instant = false } = {}) {
    const toggle = project.querySelector('.project-toggle');
    const detail = project.querySelector('.project-detail');
    if (!toggle || !detail) return;

    if (instant) {
      project.classList.add('no-transition');
      requestAnimationFrame(() => requestAnimationFrame(() => project.classList.remove('no-transition')));
    }
    project.classList.toggle('is-collapsed', !expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    detail.inert = !expanded; // 접힌 동안 키보드·스크린 리더에서 숨김
  }

  // 링크 대상까지 가는 길(카드 → 탭 → 아코디언)을 모두 엽니다.
  function revealTarget(hash) {
    if (!hash || hash === '#') return null;
    let target;
    try {
      target = document.querySelector(hash);
    } catch {
      return null;
    }
    if (!target) return null;

    const project = target.closest('.project.is-collapsed');
    if (project && target !== project) setExpanded(project, true, { instant: true });

    const panel = target.closest('[role="tabpanel"]');
    const inner = panel && panel.closest('.project-detail-inner');
    if (inner && inner._tabs) {
      selectTab(inner._tabs, inner._tabs.findIndex((t) => t.panel === panel));
    }

    const details = target.closest('details');
    if (details) details.open = true;
    return target;
  }

  projects.forEach((project) => {
    const toggle = project.querySelector('.project-toggle');
    if (!toggle) return;

    setExpanded(project, false, { instant: true });
    toggle.addEventListener('click', () => {
      setExpanded(project, project.classList.contains('is-collapsed'));
    });

    const collapse = project.querySelector('[data-collapse]');
    if (collapse) {
      collapse.addEventListener('click', () => {
        setExpanded(project, false, { instant: true });
        project.scrollIntoView({ block: 'start' });
        toggle.focus({ preventScroll: true });
      });
    }
  });

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link) revealTarget(link.getAttribute('href'));
  }, true);

  if (location.hash) {
    const target = revealTarget(location.hash);
    if (target) target.scrollIntoView({ block: 'start' });
  }

  /* ---------- 인쇄(PDF 저장): 모두 펼친 뒤 원래대로 ---------- */
  let printState = null;
  window.addEventListener('beforeprint', () => {
    printState = {
      collapsed: [...projects].map((p) => p.classList.contains('is-collapsed')),
      details: [...document.querySelectorAll('details')].map((d) => d.open),
    };
    projects.forEach((p) => setExpanded(p, true, { instant: true }));
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
  });
  window.addEventListener('afterprint', () => {
    if (!printState) return;
    projects.forEach((p, i) => setExpanded(p, !printState.collapsed[i], { instant: true }));
    document.querySelectorAll('details').forEach((d, i) => { d.open = printState.details[i]; });
  });
})();

// 이미지 크게 보기 (라이트박스)
// - data-zoom이 붙은 이미지를 누르거나 Enter/Space로 엽니다.
// - Esc, 닫기 버튼, 바깥 영역 클릭으로 닫히고, 닫으면 원래 이미지로 포커스가 돌아갑니다.
(function () {
  const dialog = document.getElementById('lightbox');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  const img = dialog.querySelector('img');
  const caption = dialog.querySelector('figcaption');
  let opener = null;

  function open(source) {
    opener = source;
    img.src = source.currentSrc || source.src;
    img.alt = source.alt;
    const fig = source.closest('figure');
    const text = fig && fig.querySelector('figcaption');
    caption.textContent = text ? text.textContent.trim() : source.alt;
    dialog.showModal();
  }

  document.querySelectorAll('img[data-zoom]').forEach((el) => {
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `${el.alt} 크게 보기`);
    el.addEventListener('click', () => open(el));
    el.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open(el);
      }
    });
  });

  dialog.querySelector('.lightbox-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target === img) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (opener) opener.focus();
  });
})();
