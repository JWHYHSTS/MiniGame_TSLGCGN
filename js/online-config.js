/* Pháo đài Cơ Khí Online — public client configuration.
   SUPABASE_KEY is the PUBLISHABLE key: it is designed to be public and only grants what
   Row Level Security allows. Never put a secret / service_role key in this file. */
globalThis.Trig = globalThis.Trig || {};
Trig.ONLINE = Object.freeze({
  SUPABASE_URL: 'https://hzdsznrovquxpogdqchm.supabase.co',
  SUPABASE_KEY: 'sb_publishable_rLTcV49ZKw9wKKL1DfTMkQ_RlEltZIS',
  STUDENT_DOMAIN: 'student.phaodaicokhi.invalid',
  SITE_URL: 'https://minigame-tslgcgn-phao-dai-co-khi.vercel.app'
});
