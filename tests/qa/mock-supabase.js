/* UI-QA ONLY: a fake Supabase client so pages can be rendered without a backend.
   Role is chosen with localStorage.mock_role = student|teacher|admin|pending|''. TEST DATA only. */
(function(){
  const role=()=>localStorage.getItem('mock_role')||'';
  const uid='00000000-0000-4000-8000-00000000000'+({student:1,teacher:2,admin:3,pending:4}[role()]||0);
  const P={student:{id:uid,role:'student',status:'active',username:'test_an',display_name:'TEST Nguyễn An',nickname:'Bánh Răng Đồng',self_class:'9A',leaderboard_opt_out:false},
    teacher:{id:uid,role:'teacher',status:'active',email:'gv.test@example.invalid',display_name:'TEST Cô Lan',school:'THCS TEST'},
    pending:{id:uid,role:'teacher',status:'pending',email:'gv2.test@example.invalid',display_name:'TEST Thầy Minh',school:'THCS TEST'},
    admin:{id:uid,role:'admin',status:'active',email:'admin.test@example.invalid',display_name:'TEST Quản trị'}};
  const now=Date.now(),iso=d=>new Date(now+d*3600e3).toISOString();
  const CLASSES=[{id:'c1',name:'TEST 9A',school_year:'2026-2027',status:'active',description:'',leaderboard_enabled:true,created_at:iso(-500),code:{code:'K7P2M9QX',enabled:true,expires_at:null},students:3,active_assignments:2},{id:'c2',name:'TEST 9B',school_year:'2026-2027',status:'active',leaderboard_enabled:false,created_at:iso(-400),code:{code:'R4T8W2ZA',enabled:false},students:0,active_assignments:0}];
  const RPC={
    my_assignments:[{id:'a1',title:'TEST Ôn góc đặc biệt',class:'TEST 9A',skills:[4],question_ids:['M4-Q001','M4-Q002','M4-Q003'],objective:'Nhớ bảng giá trị 30°, 45°, 60°',instructions:'Làm cẩn thận, dùng gợi ý khi cần.',goal_accuracy:.7,starts_at:iso(-48),due_at:iso(20),status:'active',result:{attempted:2,solved:2,total:3,first_try:1}},
      {id:'a2',title:'TEST Nhận diện cạnh',class:'TEST 9A',skills:[1,2],question_ids:['M1-Q001','M1-Q002'],goal_accuracy:.7,starts_at:iso(-90),due_at:iso(-10),status:'active',result:{attempted:2,solved:2,total:2,first_try:2,completed_at:iso(-12),on_time:true,goal_met:true}},
      {id:'a3',title:'TEST Góc phụ nhau',class:'TEST 9A',skills:[5],question_ids:['M5-Q001'],goal_accuracy:.8,starts_at:iso(-2),due_at:null,status:'active',result:null}],
    my_classes:{classes:[{id:'c1',name:'TEST 9A',school_year:'2026-2027',teacher:'TEST Cô Lan',leaderboard_enabled:true,joined_at:iso(-300)}],invitations:[{id:'i1',class:'TEST 9C',teacher:'TEST Thầy Minh',created_at:iso(-3)}]},
    class_leaderboard:{enabled:true,rows:[{nickname:'Kỹ sư Mây',points:58,first_try:12,corrected:4,assignments_done:2,me:false},{nickname:'Bánh Răng Đồng',points:41,first_try:9,corrected:2,assignments_done:2,me:true},{nickname:'Tesla Nhí',points:12,first_try:2,corrected:3,assignments_done:0,me:false}]},
    teacher_dashboard:{classes:CLASSES,totals:{students:3,items:124,first_try:81,assignments_active:2,results_completed:4,results_expected:6}},
    teacher_class_stats:{students:3,items:124,tries:160,solved:118,first_try:81,after_retry:37,hints:44,hint_items:30,skills:[1,2,3,4,5].map(s=>({skill:s,items:20+s*3,tries:30,solved:20,first_try:10+s*2,hints:5})),weekly:[{week:'2026-11-16',items:30,first_try:18},{week:'2026-11-23',items:44,first_try:30},{week:'2026-11-30',items:50,first_try:33}],
      hard:[{question_id:'M3-Q014',prompt:'Tính sin α khi biết cạnh đối 3, cạnh huyền 5',skill:3,items:9,wrong:11,students:3}],
      per_student:[{student_id:'s1',name:'TEST Nguyễn An',username:'test_an',items:50,tries:60,first_try:35,after_retry:12,hints:10,last_at:iso(-5),skills:{1:{items:10,first_try:9},3:{items:20,first_try:12},4:{items:20,first_try:14}}},{student_id:'s2',name:'TEST Trần Bình',username:'test_binh',items:44,tries:61,first_try:26,after_retry:15,hints:20,last_at:iso(-30),skills:{1:{items:14,first_try:8},2:{items:30,first_try:18}}},{student_id:'s3',name:'TEST Lê Chi',username:'test_chi',items:0,tries:0,first_try:0,after_retry:0,hints:0,last_at:null,skills:null}],
      assignments:[{id:'a1',title:'TEST Ôn góc đặc biệt',due_at:iso(20),status:'active',created_at:iso(-48),total:3,skills:[4],goal:.7,started:2,completed:1,on_time:1,goal_met:1},{id:'a2',title:'TEST Nhận diện cạnh',due_at:iso(-10),status:'closed',created_at:iso(-90),total:2,skills:[1,2],goal:.7,started:3,completed:3,on_time:2,goal_met:2}]},
    teacher_list_invitations:[{id:'i1',username:'test_dung',display_name:'TEST Phạm Dũng',status:'pending',created_at:iso(-3)},{id:'i2',username:'test_an',display_name:'TEST Nguyễn An',status:'accepted',created_at:iso(-300),responded_at:iso(-299)}],
    admin_overview:{accounts:9,students:6,teachers:2,pending_teachers:1,locked:0,classes:2,sessions:40,attempts:124,open_recovery:1,active_7d:3,daily:[{day:'2026-11-30',attempts:20},{day:'2026-12-01',attempts:35},{day:'2026-12-02',attempts:12},{day:'2026-12-03',attempts:41},{day:'2026-12-04',attempts:16}]},
    admin_list_users:{total:2,rows:[{id:'p1',role:'teacher',status:'pending',email:'gv2.test@example.invalid',display_name:'TEST Thầy Minh',school:'THCS TEST',created_at:iso(-20),classes:0,attempts:0},{id:'p2',role:'student',status:'active',username:'test_an',display_name:'TEST Nguyễn An',self_class:'9A',created_at:iso(-300),classes:0,attempts:50}]},
    admin_list_classes:CLASSES.map(c=>({...c,owner_name:'TEST Cô Lan',owner_email:'gv.test@example.invalid',assignments:2})),
    admin_list_audit:{total:1,rows:[{created_at:iso(-1),actor_name:'TEST Quản trị',action:'teacher.approve',target_type:'profile',target_id:'p9',before_state:{status:'pending'},after_state:{status:'active'},reason:'TEST'}]},
  };
  const TABLES={profiles:()=>P[role()]||null,game_progress:()=>null,
    notifications:()=>[{id:1,kind:'assignment_new',title:'Nhiệm vụ mới: TEST Góc phụ nhau',body:'Lớp TEST 9A',link:'#assignments',read_at:null,created_at:iso(-2)},{id:2,kind:'assignment_done',title:'Hoàn thành nhiệm vụ: TEST Nhận diện cạnh',link:'#assignments',read_at:iso(-11),created_at:iso(-12)}],
    recovery_requests:()=>[{id:'r1',username:'test_binh',contact_note:'TEST Trần Bình lớp 9A quên mật khẩu',status:'open',created_at:iso(-6)}]};
  function q(table){const st={single:false,head:false};const b={select:(c,o)=>{st.head=!!o?.head;return b;},eq:()=>b,is:()=>b,order:()=>b,limit:()=>b,update:()=>b,delete:()=>b,maybeSingle:()=>{st.single=true;return b;},single:()=>{st.single=true;return b;},
    then:(res,rej)=>{const all=TABLES[table]?TABLES[table]():null;const out=st.head?{count:Array.isArray(all)?all.filter(x=>!x.read_at).length:0,error:null}:{data:st.single?(Array.isArray(all)?all[0]:all):all,error:null};return Promise.resolve(out).then(res,rej);}};return b;}
  globalThis.supabase={createClient:()=>({
    auth:{getSession:async()=>({data:{session:role()?{user:{id:uid,email:'x'},access_token:'mock'}:null}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
      signInWithPassword:async()=>({error:{message:'Invalid login credentials'}}),signOut:async()=>{localStorage.removeItem('mock_role');return {}},signUp:async()=>({data:{session:null,user:{identities:[{}]}},error:null}),
      resetPasswordForEmail:async()=>({}),updateUser:async()=>({}),mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal1',nextLevel:'aal1'}}),listFactors:async()=>({data:{totp:[],all:[]}})}},
    from:q,rpc:async(n)=>({data:RPC[n]??null,error:null}),functions:{invoke:async()=>({data:null,error:{context:{json:async()=>({error:'username_taken'})}}})}})};
})();
