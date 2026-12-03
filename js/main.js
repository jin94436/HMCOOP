/* =========================================================
   HM COOPERATIVE · 공통 스크립트
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  initHeader();
  initActiveNav();
  initHeroSlider();
  initTabs();
  initFilter();
  initChips();
  initContactForm();
  initReveal();
});

/* 1. 헤더: 스크롤 시 그림자 + 모바일 메뉴 */
function initHeader() {
  const header = document.querySelector('.header');
  const toggle = document.querySelector('.menu-toggle');
  const gnb = document.querySelector('.gnb');
  if (!header) return;

  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 10);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (toggle && gnb) {
    toggle.addEventListener('click', () => {
      const open = gnb.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open);
    });
  }
}

/* 2. 현재 페이지 메뉴 강조 (body의 data-page 와 메뉴의 data-nav 비교) */
function initActiveNav() {
  const current = document.body.dataset.page;
  document.querySelectorAll('.gnb__link').forEach((link) => {
    if (link.dataset.nav === current) link.classList.add('is-active');
  });
}

/* 3. 메인 히어로 슬라이더 (슬라이드가 2개 이상일 때만 자동 재생) */
function initHeroSlider() {
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const slides = [...hero.querySelectorAll('.hero__slide')];
  const dotsWrap = hero.querySelector('.hero__dots');
  if (slides.length < 2) { if (dotsWrap) dotsWrap.hidden = true; return; }

  let index = 0;
  let timer;
  const dots = slides.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `${i + 1}번 슬라이드`);
    b.addEventListener('click', () => { go(i); restart(); });
    dotsWrap.appendChild(b);
    return b;
  });

  function go(i) {
    index = (i + slides.length) % slides.length;
    slides.forEach((s, n) => s.classList.toggle('is-active', n === index));
    dots.forEach((d, n) => d.classList.toggle('is-active', n === index));
  }
  function restart() { clearInterval(timer); timer = setInterval(() => go(index + 1), 5000); }

  go(0);
  restart();
}

/* 4. 탭 (회사 소개 / 연혁) — about.html#history 로 바로 연혁 탭 열기 가능 */
function initTabs() {
  const tabs = document.querySelectorAll('[data-tab]');
  if (!tabs.length) return;

  const open = (name, push) => {
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on);
    });
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('is-active', p.id === name));
    if (push) history.replaceState(null, '', `#${name}`);
  };

  tabs.forEach((t) => t.addEventListener('click', () => open(t.dataset.tab, true)));
  const fromHash = location.hash.replace('#', '');
  open([...tabs].some((t) => t.dataset.tab === fromHash) ? fromHash : tabs[0].dataset.tab, false);
}

/* 5. 포트폴리오 분류 필터 */
function initFilter() {
  const filter = document.querySelector('.filter');
  if (!filter) return;
  const cards = document.querySelectorAll('.work-card[data-cat]');

  filter.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    filter.querySelectorAll('.chip').forEach((c) => c.classList.toggle('is-active', c === btn));
    const cat = btn.dataset.filter;
    cards.forEach((card) => {
      const show = cat === 'all' || card.dataset.cat.split(' ').includes(cat);
      card.classList.toggle('is-hidden', !show);
    });
  });
}

/* 6. 문의 유형 칩 (여러 개 선택 가능) */
function initChips() {
  document.querySelectorAll('.chips--toggle .chip').forEach((chip) => {
    chip.addEventListener('click', () => chip.classList.toggle('is-active'));
  });
}

/* 7. 문의 폼 (데모: 실제 전송 대신 안내 문구만 표시) */
function initContactForm() {
  const form = document.querySelector('#contact-form');
  if (!form) return;
  const msg = form.querySelector('.form-msg');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.agree.checked) {
      msg.textContent = '개인정보 수집 및 이용에 동의해 주세요.';
      return;
    }
    const types = [...form.querySelectorAll('.chip.is-active')].map((c) => c.textContent.trim());
    console.log('문의 내용', Object.fromEntries(new FormData(form)), types);
    msg.textContent = '문의가 접수되었습니다. 빠르게 연락드리겠습니다!';
    form.reset();
  });
}

/* 8. 스크롤 등장 애니메이션 */
function initReveal() {
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('is-visible')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
    });
  }, { threshold: 0.12 });
  items.forEach((el) => io.observe(el));
}
