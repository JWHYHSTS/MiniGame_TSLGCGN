/* Build the static site into dist/ for Vercel.
   - copies only what the browser needs (no tests, tools, docs, migrations)
   - copies the Supabase JS UMD bundle into dist/vendor/supabase.js (self-hosted: no CDN, strict CSP)
   On Vercel the bundle is required; locally a missing bundle only means "offline guest build". */
'use strict';
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'),OUT=path.join(ROOT,'dist');
const COPY=['index.html','dashboard.html','css','js','data','assets'];
fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT,{recursive:true});
for(const item of COPY){const src=path.join(ROOT,item);if(!fs.existsSync(src)){if(item==='dashboard.html')throw new Error('missing '+item);continue;}fs.cpSync(src,path.join(OUT,item),{recursive:true});}
let umd=null;
try{const pkg=path.dirname(require.resolve('@supabase/supabase-js/package.json',{paths:[ROOT]}));
  for(const c of ['dist/umd/supabase.js','dist/umd/supabase.min.js'])if(fs.existsSync(path.join(pkg,c))){umd=path.join(pkg,c);break;}}catch(_){umd=null;}
if(umd){fs.mkdirSync(path.join(OUT,'vendor'),{recursive:true});fs.copyFileSync(umd,path.join(OUT,'vendor','supabase.js'));
  const v=require(require.resolve('@supabase/supabase-js/package.json',{paths:[ROOT]})).version;console.log('[build] supabase-js',v,'→ dist/vendor/supabase.js');}
else if(process.env.VERCEL){console.error('[build] @supabase/supabase-js UMD bundle not found — refusing to deploy a build without the online layer.');process.exit(1);}
else console.warn('[build] supabase-js not installed: dist/ will run as an offline guest build.');
/* never ship a secret by accident */
const scan=d=>{for(const f of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,f.name);if(f.isDirectory()){if(f.name!=='vendor')scan(p);continue;}
  if(!/\.(js|html|json|css)$/.test(f.name))continue;const s=fs.readFileSync(p,'utf8');
  if(/sb_secret_|service_role"?\s*[:=]\s*["']ey|SUPABASE_SERVICE_ROLE_KEY\s*[:=]\s*["'][^"']/.test(s)){console.error('[build] possible secret in',p);process.exit(1);}}};
scan(OUT);
console.log('[build] dist ready');
