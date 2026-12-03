/* =========================================================
   HM COOPERATIVE · 관리자 페이지 스크립트
   (문의 목록 / 문의 상세 / 로그인)
   ========================================================= */
const STATUS = {
  new: { label: '신규', cls: '' },
  checking: { label: '확인 중', cls: 'badge--checking' },
  done: { label: '답변 완료', cls: 'badge--done' }
};
const PAGE_SIZE = 8;
const db = window.hmSupabase();
const page = document.body.dataset.admin;

document.addEventListener('DOMContentLoaded', async () => {
  if (!db) {
    showNotice('Supabase 연결 정보가 없습니다. js/supabase-config.js 에 Project URL 과 Publishable key 를 넣어 주세요.', true);
    if (page !== 'login') document.querySelector('[data-rows]')?.replaceChildren(emptyRow('연결 정보를 넣으면 문의가 표시됩니다.'));
    return;
  }
  if (page === 'login') return initLogin();

  const { data: { session } } = await db.auth.getSession();
  if (!session) { location.replace('login.html'); return; }

  initShell();
  const { data: adm } = await db.from('admin_users').select('user_id').eq('user_id', session.user.id).maybeSingle();
  if (!adm) {
    showNotice(session.user.email + ' 계정은 관리자로 등록되어 있지 않습니다. supabase/setup.sql 맨 아래의 관리자 등록 SQL 을 실행해 주세요.', true);
    document.querySelector('[data-rows]')?.replaceChildren(emptyRow('관리자 계정으로 로그인해야 문의를 볼 수 있습니다.'));
    return;
  }
  if (page === 'list') initList();
  if (page === 'detail') initDetail();
});

/* ---------- 공통 ---------- */
function showNotice(text, isError) {
  const el = document.querySelector('[data-notice]');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('a-notice--error', !!isError);
  el.hidden = false;
}
function emptyRow(text) {
  const p = document.createElement('p');
  p.className = 'a-empty';
  p.textContent = text;
  return p;
}
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function icon(name, size) {
  const span = el('span', 'ico' + (size ? ' ico--' + size : ''));
  const img = el('img');
  img.src = '../images/admin/' + name + '.svg';
  img.alt = '';
  span.append(img);
  return span;
}
function badge(status) {
  const s = STATUS[status] || STATUS.new;
  return el('span', ('badge ' + s.cls).trim(), s.label);
}
const pad = (n) => String(n).padStart(3, '0');
const two = (n) => String(n).padStart(2, '0');
function fmtDate(iso, withTime) {
  const d = new Date(iso);
  const day = d.getFullYear() + '.' + two(d.getMonth() + 1) + '.' + two(d.getDate());
  return withTime ? day + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) : day;
}
function fmtSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1).replace(/\.0$/, '') + 'MB';
  return Math.max(1, Math.round(bytes / 1024)) + 'KB';
}
function extOf(name) { return (name.split('.').pop() || '').toLowerCase(); }
function isImage(f) { return /^image\//.test(f.type || '') || ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extOf(f.name)); }
function isPdf(f) { return f.type === 'application/pdf' || extOf(f.name) === 'pdf'; }

function initShell() {
  document.querySelector('[data-logout]')?.addEventListener('click', async () => {
    await db.auth.signOut();
    location.replace('login.html');
  });
  // 상세 화면의 검색창은 목록으로 이동해서 검색
  if (page === 'detail') {
    document.querySelector('[data-search]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = e.currentTarget.q.value.trim();
      location.href = 'index.html' + (q ? '?q=' + encodeURIComponent(q) : '');
    });
    loadNewCount();
  }
}
async function loadNewCount() {
  const { count } = await db.from('inquiries').select('id', { count: 'exact', head: true }).eq('status', 'new');
  setNewCount(count || 0);
}
function setNewCount(n) {
  const b = document.querySelector('[data-new-count]');
  if (!b) return;
  b.textContent = n;
  b.hidden = !n;
}
function loadError(error) {
  const msg = /permission|policy|row-level/i.test(error.message)
    ? '이 계정은 관리자로 등록되어 있지 않습니다. supabase/setup.sql 맨 아래의 관리자 등록 SQL 을 실행해 주세요.'
    : '문의를 불러오지 못했습니다: ' + error.message;
  showNotice(msg, true);
}

/* ---------- 로그인 ---------- */
async function initLogin() {
  const { data: { session } } = await db.auth.getSession();
  if (session) { location.replace('index.html'); return; }
  const form = document.querySelector('[data-login]');
  const msg = document.querySelector('[data-login-msg]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    const btn = form.querySelector('button');
    btn.disabled = true;
    const { error } = await db.auth.signInWithPassword({ email: form.email.value.trim(), password: form.password.value });
    btn.disabled = false;
    if (error) { msg.textContent = '이메일 또는 비밀번호가 맞지 않습니다.'; return; }
    location.replace('index.html');
  });
}

/* ---------- 문의 목록 ---------- */
async function initList() {
  const rowsBox = document.querySelector('[data-rows]');
  const pager = document.querySelector('[data-pager]');
  const searchForm = document.querySelector('[data-search]');
  const typeSel = document.querySelector('[data-type-filter]');
  const periodSel = document.querySelector('[data-period]');
  const params = new URLSearchParams(location.search);
  const state = { status: 'all', q: params.get('q') || '', type: '', period: 30, page: 1 };
  if (state.q) { searchForm.q.value = state.q; periodSel.value = '0'; state.period = 0; }

  const { data, error } = await db.from('inquiries')
    .select('id, created_at, types, company, name, email, phone, files, status')
    .order('created_at', { ascending: false });
  if (error) { loadError(error); rowsBox.replaceChildren(emptyRow('문의를 불러오지 못했습니다.')); return; }
  const all = data || [];

  function inPeriodAndSearch(r) {
    if (state.period && Date.now() - new Date(r.created_at) > state.period * 864e5) return false;
    if (state.type && !(r.types || []).includes(state.type)) return false;
    if (state.q) {
      const q = state.q.toLowerCase();
      if (![r.company, r.name, r.email].some((v) => (v || '').toLowerCase().includes(q))) return false;
    }
    return true;
  }

  function render() {
    // 통계 카드는 전체 기준
    const stat = { all: all.length, new: 0, checking: 0, done: 0 };
    all.forEach((r) => { stat[r.status] = (stat[r.status] || 0) + 1; });
    Object.keys(stat).forEach((k) => { document.querySelector(`[data-stat="${k}"]`).textContent = stat[k]; });
    setNewCount(stat.new);

    // 필터 칩 숫자는 기간·유형·검색 적용 기준
    const base = all.filter(inPeriodAndSearch);
    const cnt = { all: base.length, new: 0, checking: 0, done: 0 };
    base.forEach((r) => { cnt[r.status] = (cnt[r.status] || 0) + 1; });
    Object.keys(cnt).forEach((k) => { document.querySelector(`[data-count="${k}"]`).textContent = cnt[k]; });

    const list = state.status === 'all' ? base : base.filter((r) => r.status === state.status);
    const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    state.page = Math.min(state.page, pages);
    const slice = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

    rowsBox.replaceChildren(...(slice.length ? slice.map(rowFor) : [emptyRow(all.length ? '조건에 맞는 문의가 없습니다.' : '아직 접수된 문의가 없습니다.')]));
    renderPager(pages);
  }

  function rowFor(r) {
    const a = el('a', 'a-row');
    a.href = 'inquiry.html?id=' + r.id;
    const status = el('span', 'col-status');
    status.append(badge(r.status));
    const types = r.types || [];
    const typeText = types.length ? types[0] + (types.length > 1 ? ' 외 ' + (types.length - 1) : '') : '-';
    const files = (r.files || []).length;
    const fileCol = el('span', 'col-files' + (files ? '' : ' is-empty'));
    if (files) fileCol.append(icon('clip', 16), files + '개'); else fileCol.textContent = '없음';
    a.append(
      el('span', 'col-no', pad(r.id)),
      status,
      el('span', 'col-type', typeText),
      el('span', 'col-company', r.company || '-'),
      el('span', 'col-name', r.name || '-'),
      el('span', 'col-phone', r.phone || '-'),
      fileCol,
      el('span', 'col-date', fmtDate(r.created_at))
    );
    return a;
  }

  function renderPager(pages) {
    const btn = (label, target, opts = {}) => {
      const b = el('button', opts.active ? 'is-active' : '', label);
      b.type = 'button';
      b.disabled = !!opts.disabled;
      if (opts.aria) b.setAttribute('aria-label', opts.aria);
      if (opts.active) b.setAttribute('aria-current', 'page');
      b.addEventListener('click', () => { state.page = target; render(); });
      return b;
    };
    const start = Math.max(1, Math.min(state.page - 2, pages - 4));
    const nums = [];
    for (let i = start; i <= Math.min(pages, start + 4); i++) nums.push(btn(String(i), i, { active: i === state.page }));
    pager.replaceChildren(
      btn('‹', state.page - 1, { disabled: state.page === 1, aria: '이전 페이지' }),
      ...nums,
      btn('›', state.page + 1, { disabled: state.page === pages, aria: '다음 페이지' })
    );
  }

  document.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-status]').forEach((x) => x.classList.toggle('is-active', x === b));
    state.status = b.dataset.status; state.page = 1; render();
  }));
  typeSel.addEventListener('change', () => { state.type = typeSel.value; state.page = 1; render(); });
  periodSel.addEventListener('change', () => { state.period = Number(periodSel.value); state.page = 1; render(); });
  searchForm.addEventListener('submit', (e) => e.preventDefault());
  searchForm.q.addEventListener('input', () => { state.q = searchForm.q.value.trim(); state.page = 1; render(); });

  render();
}

/* ---------- 문의 상세 ---------- */
async function initDetail() {
  const id = Number(new URLSearchParams(location.search).get('id'));
  if (!id) { showNotice('문의 번호가 없습니다. 목록에서 다시 선택해 주세요.', true); return; }

  const { data: r, error } = await db.from('inquiries').select('*').eq('id', id).maybeSingle();
  if (error) { loadError(error); return; }
  if (!r) { showNotice('해당 문의를 찾을 수 없습니다.', true); return; }

  const $ = (k) => document.querySelector(`[data-field="${k}"]`);
  document.title = `문의 상세 #${pad(r.id)} | HM COOPERATIVE 관리자`;
  $('no').textContent = '#' + pad(r.id);
  $('received').textContent = fmtDate(r.created_at, true) + ' 접수 · 웹사이트 문의하기';
  $('types').replaceChildren(...((r.types || []).length ? r.types.map((t) => el('span', 'tag', t)) : [document.createTextNode('-')]));
  $('company').textContent = r.company || '-';
  $('name').textContent = r.name || '-';
  $('email').textContent = r.email || '-';
  $('phone').textContent = r.phone || '-';
  const agree = el('span', 'agree' + (r.agreed ? '' : ' is-no'));
  if (r.agreed) agree.append(icon('check', 18), '동의함'); else agree.textContent = '동의 안 함';
  $('agreed').replaceChildren(agree);
  $('message').textContent = r.message || '';

  // 상태
  const badgeEl = $('badge');
  const setBadge = (s) => { const b = badge(s); badgeEl.className = b.className; badgeEl.textContent = b.textContent; badgeEl.hidden = false; };
  setBadge(r.status);
  const statusSel = document.querySelector('[data-status-select]');
  statusSel.value = r.status;
  statusSel.addEventListener('change', async () => {
    const prev = r.status;
    const next = statusSel.value;
    const { error: e } = await db.from('inquiries').update({ status: next }).eq('id', r.id);
    if (e) { statusSel.value = prev; alert('상태를 바꾸지 못했습니다: ' + e.message); return; }
    r.status = next; setBadge(next); loadNewCount();
  });

  // 메일 답장
  const reply = document.querySelector('[data-reply]');
  if (r.email) {
    reply.href = 'mailto:' + r.email + '?subject=' + encodeURIComponent('[한국만화인협동조합] 문의 주신 내용에 대한 답변입니다');
  } else reply.hidden = true;

  // 메모 (입력을 멈추면 자동 저장)
  const memo = document.querySelector('[data-memo]');
  const memoState = document.querySelector('[data-memo-state]');
  memo.value = r.memo || '';
  let timer, saved = memo.value;
  const saveMemo = async () => {
    clearTimeout(timer);
    if (memo.value === saved) return;
    memoState.textContent = '저장 중…';
    const value = memo.value;
    const { error: e } = await db.from('inquiries').update({ memo: value || null }).eq('id', r.id);
    if (e) { memoState.textContent = '저장 실패: ' + e.message; return; }
    saved = value;
    memoState.textContent = '저장됨 ' + fmtDate(new Date().toISOString(), true).slice(11);
  };
  memo.addEventListener('input', () => { memoState.textContent = ''; clearTimeout(timer); timer = setTimeout(saveMemo, 1200); });
  memo.addEventListener('blur', saveMemo);

  // 삭제 (첨부 파일도 함께)
  const delBtn = document.querySelector('[data-delete]');
  delBtn.addEventListener('click', async () => {
    const who = [r.company, r.name].filter(Boolean).join(' · ');
    if (!confirm(`문의 #${pad(r.id)} (${who})를 삭제할까요?
첨부 파일도 함께 지워지며 되돌릴 수 없습니다.`)) return;
    delBtn.disabled = true;
    const { data: gone, error: e } = await db.from('inquiries').delete().eq('id', r.id).select('id');
    if (e || !gone || !gone.length) {
      delBtn.disabled = false;
      alert('삭제하지 못했습니다. ' + (e ? e.message : 'Supabase 에 삭제 권한(supabase/setup.sql)이 적용됐는지 확인해 주세요.'));
      return;
    }
    const paths = (r.files || []).map((f) => f.path);
    if (paths.length) {
      // 권한이 없으면 오류 없이 0개만 지워지므로 개수로 확인
      const { data: removed, error: fe } = await db.storage.from(window.HM_FILE_BUCKET).remove(paths);
      if (fe || (removed || []).length < paths.length) alert('문의는 삭제했지만 첨부 파일 일부를 지우지 못했습니다. Supabase Storage 에서 확인해 주세요.');
    }
    location.replace('index.html');
  });

  document.querySelector('[data-detail]').hidden = false;
  renderFiles(r.files || []);
}

async function signedUrl(path, downloadName) {
  const opts = downloadName ? { download: downloadName } : undefined;
  const { data, error } = await db.storage.from(window.HM_FILE_BUCKET).createSignedUrl(path, 60 * 10, opts);
  if (error) { alert('파일을 열 수 없습니다: ' + error.message); return null; }
  return data.signedUrl;
}
async function downloadFile(f) {
  const url = await signedUrl(f.path, f.name);
  if (!url) return;
  const a = el('a');
  a.href = url;
  a.download = f.name;
  document.body.append(a);
  a.click();
  a.remove();
}

function renderFiles(files) {
  const box = document.querySelector('[data-files]');
  const panel = document.querySelector('[data-preview-panel]');
  const preview = document.querySelector('[data-preview]');
  const title = document.querySelector('[data-preview-title]');
  const allBtn = document.querySelector('[data-download-all]');
  document.querySelector('[data-field="file-count"]').textContent = files.length;

  if (!files.length) {
    box.replaceChildren(el('p', 'memo-state', '첨부된 파일이 없습니다.'));
    allBtn.hidden = true;
    return;
  }

  let current = null;
  async function select(i) {
    current = files[i];
    box.querySelectorAll('.file').forEach((n, j) => n.classList.toggle('is-selected', j === i));
    title.textContent = '미리보기 · ' + current.name;
    panel.hidden = false;
    if (!isImage(current) && !isPdf(current)) {
      preview.replaceChildren(document.createTextNode('이 파일은 미리보기를 지원하지 않습니다. 다운로드해서 확인해 주세요.'));
      return;
    }
    preview.replaceChildren(document.createTextNode('불러오는 중…'));
    const url = await signedUrl(current.path);
    if (!url || current !== files[i]) return;
    const media = isImage(current) ? el('img') : el('iframe');
    media.src = url;
    if (isImage(current)) media.alt = current.name; else media.title = current.name;
    preview.replaceChildren(media);
  }

  box.replaceChildren(...files.map((f, i) => {
    const ext = extOf(f.name);
    const extCls = { pdf: 'pdf', jpg: 'jpg', jpeg: 'jpg', png: 'png' }[ext];
    const kind = isImage(f) ? '이미지' : isPdf(f) ? 'PDF 문서' : '파일';
    const item = el('div', 'file');
    const info = el('div', 'file__info');
    info.append(el('strong', '', f.name), el('span', '', [fmtSize(f.size), kind].filter(Boolean).join(' · ')));
    info.querySelector('strong').title = f.name;
    const view = el('button', 'icon-btn');
    view.type = 'button';
    view.setAttribute('aria-label', f.name + ' 미리보기');
    view.append(icon('eye', 18));
    view.addEventListener('click', () => select(i));
    const down = el('button', 'icon-btn');
    down.type = 'button';
    down.setAttribute('aria-label', f.name + ' 다운로드');
    down.append(icon('download', 18));
    down.addEventListener('click', () => downloadFile(f));
    item.append(el('span', 'file__ext' + (extCls ? ' file__ext--' + extCls : ''), (ext || 'FILE').toUpperCase().slice(0, 4)), info, view, down);
    return item;
  }));

  allBtn.addEventListener('click', async () => {
    for (const f of files) { await downloadFile(f); await new Promise((res) => setTimeout(res, 400)); }
  });
  document.querySelector('[data-preview-open]').addEventListener('click', async () => {
    if (!current) return;
    const w = window.open('', '_blank');
    const url = await signedUrl(current.path);
    if (url && w) { w.opener = null; w.location = url; } else if (w) w.close();
  });
  document.querySelector('[data-preview-download]').addEventListener('click', () => current && downloadFile(current));

  const first = files.findIndex((f) => isImage(f) || isPdf(f));
  select(first === -1 ? 0 : first);
}
