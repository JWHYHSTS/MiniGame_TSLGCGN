// Regenerates supabase/migrations/*_seed_question_bank.sql from data/questions.json.
// The question bank itself is never modified; this only mirrors ids/skills/answers
// so the server can validate question ids and verify submitted answers.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),raw=fs.readFileSync(path.join(root,'data/questions.json'));
const ver=crypto.createHash('sha256').update(raw).digest('hex').slice(0,12),bank=JSON.parse(raw);
const esc=s=>"'"+String(s).replace(/'/g,"''")+"'";
const rows=bank.map(q=>'('+[esc(q.id),q.map,q.phase||Math.min(5,q.map),esc(q.type),esc(q.difficulty),esc(q.prompt),esc(JSON.stringify(q.answer))+'::jsonb',esc(ver)].join(',')+')');
const sql='-- Seed of public.question_bank from data/questions.json (bank_version = first 12 hex of SHA-256).\n-- Regenerate with: node tools/gen-bank-seed.cjs\ninsert into public.question_bank(id, map, skill, qtype, difficulty, prompt, answer, bank_version) values\n'+rows.join(',\n')+'\non conflict (id) do update set map=excluded.map, skill=excluded.skill, qtype=excluded.qtype, difficulty=excluded.difficulty, prompt=excluded.prompt, answer=excluded.answer, bank_version=excluded.bank_version;\n';
const out=path.join(root,'supabase/migrations/20261204120300_seed_question_bank.sql');fs.writeFileSync(out,sql);console.log('bank_version',ver,'rows',bank.length,'->',path.relative(root,out));
