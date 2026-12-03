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

/* 7. 문의 폼 → Supabase 에 저장 (첨부 파일은 비공개 보관함에 업로드) */
function initContactForm() {
  const form = document.querySelector('#contact-form');
  if (!form) return;
  const msg = form.querySelector('.form-msg');
  const submitBtn = form.querySelector('.btn-submit');
  const MAX_FILES = 5;
  const MAX_SIZE = 30 * 1024 * 1024;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = (name) => (form[name].value || '').trim();
    const files = [...form.file.files];
    const types = [...form.querySelectorAll('.chips--toggle .chip.is-active')].map((c) => c.textContent.trim());

    if (!val('name') || !val('email') || !val('message')) { msg.textContent = '담당자명, 이메일, 문의 내용을 입력해 주세요.'; return; }
    if (!form.email.checkValidity()) { msg.textContent = '이메일 주소를 다시 확인해 주세요.'; return; }
    if (files.length > MAX_FILES) { msg.textContent = `참고 자료는 최대 ${MAX_FILES}개까지 올릴 수 있습니다.`; return; }
    if (files.some((f) => f.size > MAX_SIZE)) { msg.textContent = '파일당 30MB 이하로 올려 주세요.'; return; }
    if (!form.agree.checked) { msg.textContent = '개인정보 수집 및 이용에 동의해 주세요.'; return; }

    const db = window.hmSupabase && window.hmSupabase();
    if (!db) { msg.textContent = '지금은 문의를 보낼 수 없습니다. 전화(053-801-7171)나 이메일로 연락해 주세요.'; return; }

    submitBtn.disabled = true;
    msg.textContent = files.length ? '파일을 올리는 중입니다…' : '보내는 중입니다…';
    try {
      // 파일 이름에 한글이 있으면 저장 경로로 못 쓰므로, 경로는 영문으로 만들고 원래 이름은 따로 저장
      const folder = new Date().toISOString().slice(0, 10) + '/' + Math.random().toString(36).slice(2, 10);
      const uploaded = [];
      for (const [i, f] of files.entries()) {
        const ext = (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
        const path = `${folder}/${i + 1}.${ext}`;
        const { error } = await db.storage.from(window.HM_FILE_BUCKET).upload(path, f, { contentType: f.type || undefined });
        if (error) throw error;
        uploaded.push({ path, name: f.name, size: f.size, type: f.type });
      }
      const { error } = await db.from('inquiries').insert({
        types,
        company: val('company') || null,
        name: val('name'),
        email: val('email'),
        phone: val('phone') || null,
        message: val('message'),
        agreed: true,
        files: uploaded
      });
      if (error) throw error;
      msg.textContent = '문의가 접수되었습니다. 빠르게 연락드리겠습니다!';
      form.reset();
    } catch (err) {
      console.error(err);
      msg.textContent = '문의를 보내지 못했습니다. 잠시 후 다시 시도하거나 전화(053-801-7171)로 연락해 주세요.';
    } finally {
      submitBtn.disabled = false;
    }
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
