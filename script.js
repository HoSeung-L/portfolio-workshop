// 프로젝트 카드 접기/펼치기
// - JS가 없으면 모든 내용이 펼쳐진 채로 보입니다 (기본값).
// - 접힌 카드 안의 위치로 가는 링크(예: 첫 화면 질문 카드)를 누르면 해당 카드를 먼저 펼친 뒤 이동합니다.
(function () {
  const projects = document.querySelectorAll('.project');

  function setExpanded(project, expanded, { instant = false } = {}) {
    const toggle = project.querySelector('.project-toggle');
    const detail = project.querySelector('.project-detail');
    if (!toggle || !detail) return;

    if (instant) {
      project.classList.add('no-transition');
      // 다음 프레임에 전환 효과를 되돌립니다.
      requestAnimationFrame(() => requestAnimationFrame(() => project.classList.remove('no-transition')));
    }

    project.classList.toggle('is-collapsed', !expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    // 접혀 있는 동안에는 키보드 포커스와 스크린 리더에서 숨깁니다.
    detail.inert = !expanded;
  }

  // 링크 대상이 접힌 카드 안에 있으면 즉시 펼칩니다.
  function revealTarget(hash) {
    if (!hash || hash === '#') return null;
    let target;
    try {
      target = document.querySelector(hash);
    } catch {
      return null;
    }
    const project = target && target.closest('.project.is-collapsed');
    if (project && target !== project) setExpanded(project, true, { instant: true });
    return target;
  }

  projects.forEach((project) => {
    const toggle = project.querySelector('.project-toggle');
    if (!toggle) return;

    setExpanded(project, false, { instant: true });

    toggle.addEventListener('click', () => {
      setExpanded(project, project.classList.contains('is-collapsed'));
    });

    // 상세 맨 아래 "접기" 버튼: 접고 카드 머리로 돌아갑니다.
    const collapse = project.querySelector('[data-collapse]');
    if (collapse) {
      collapse.addEventListener('click', () => {
        setExpanded(project, false, { instant: true });
        project.scrollIntoView({ block: 'start' });
        toggle.focus({ preventScroll: true });
      });
    }
  });

  // 페이지 안 링크: 기본 이동 전에 대상 카드를 펼쳐 둡니다.
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link) revealTarget(link.getAttribute('href'));
  }, true);

  // 해시가 붙은 주소로 바로 들어온 경우
  if (location.hash) {
    const target = revealTarget(location.hash);
    if (target) target.scrollIntoView({ block: 'start' });
  }

  // 인쇄(PDF 저장) 시에는 모두 펼치고, 끝나면 원래 상태로 되돌립니다.
  let printState = [];
  window.addEventListener('beforeprint', () => {
    printState = [...projects].map((p) => p.classList.contains('is-collapsed'));
    projects.forEach((p) => setExpanded(p, true, { instant: true }));
  });
  window.addEventListener('afterprint', () => {
    projects.forEach((p, i) => setExpanded(p, !printState[i], { instant: true }));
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
  // 이미지 바깥(어두운 배경)을 누르면 닫기
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target === img) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (opener) opener.focus();
  });
})();
