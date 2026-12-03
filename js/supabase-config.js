/* =========================================================
   Supabase 연결 정보
   Supabase 대시보드 > Project Settings > API 에서 복사해 넣으세요.
   - url : Project URL (https://xxxx.supabase.co)
   - key : Publishable key (sb_publishable_...) 또는 anon public key
   이 키는 공개돼도 괜찮은 키입니다. secret / service_role 키는 절대 넣지 마세요.
   ========================================================= */
window.HM_SUPABASE = {
  url: 'https://yxqqxxgsjjitnpdlcuxe.supabase.co',
  key: 'sb_publishable_WZpyMZ-kka-8WAzRiEbnaQ_975qjR9Q'
};

window.HM_FILE_BUCKET = 'inquiry-files';

/* 설정이 비어 있으면 null */
window.hmSupabase = function () {
  const cfg = window.HM_SUPABASE || {};
  if (!cfg.url || !cfg.key || !window.supabase) return null;
  if (!window.__hmClient) window.__hmClient = window.supabase.createClient(cfg.url, cfg.key);
  return window.__hmClient;
};
