/* Pháo đài Cơ Khí v4 — 4-level hint ladder and rule-based error feedback.
   Built only from each question's own data (roles, function, angle, original
   hint and explanation). The question bank itself is never modified.
   This is a rule system, not AI. */
(function(T){
  'use strict';
  const M=T.MathEngine,G=T.Triangle,e=s=>M.escape(String(s));
  const DEF={sin:'sin α = cạnh đối / cạnh huyền',cos:'cos α = cạnh kề / cạnh huyền',tan:'tan α = cạnh đối / cạnh kề',cot:'cot α = cạnh kề / cạnh đối'};
  const DEF_ALL='sin = đối/huyền · cos = kề/huyền · tan = đối/kề · cot = kề/đối';
  const sq=s=>String(s).replace(/sqrt\((\d+)\)/g,'√$1');
  function roles(q){const t=q.mathData.triangle;return t?{t,r:G.roles(t),v:t.targetAngleVertex,R:t.rightAngleVertex}:null;}
  function levels(q){const d=q.mathData,k=q.type,x=roles(q);let L1='',L2='',L3='';
    if(k==='identify-side'||k==='drag-side'){
      L1='Cạnh huyền là cạnh đối diện góc vuông (dài nhất). Với góc nhọn α: cạnh đối không chứa đỉnh của α; cạnh kề chứa đỉnh của α và không phải cạnh huyền.';
      L2=`Tam giác vuông tại ${x.R}; góc đang xét là góc ${x.v}. ${q.hint}`;
      L3=d.role==='hypotenuse'?`Bước 1: tìm đỉnh góc vuông ${x.R}. Bước 2: cạnh huyền là cạnh duy nhất KHÔNG có chữ ${x.R}.`:d.role==='opposite'?`Bước 1: cạnh huyền là ${x.r.hypotenuse}, loại cạnh này. Bước 2: trong hai cạnh còn lại, chọn cạnh KHÔNG có chữ ${x.v}.`:`Bước 1: cạnh huyền là ${x.r.hypotenuse}, loại cạnh này. Bước 2: trong hai cạnh còn lại, chọn cạnh CÓ chữ ${x.v}.`;
    }else if(k==='build-ratio'){
      L1=`Định nghĩa: ${DEF[d.fn]}.`;
      L2=`Góc đang xét là góc ${x.v}, tam giác vuông tại ${x.R}. ${q.hint}`;
      L3=`Bước 1: cạnh huyền là ${x.r.hypotenuse}. Bước 2: với góc ${x.v}, cạnh đối là ${x.r.opposite}, cạnh kề là ${x.r.adjacent}. Bước 3: ghép theo định nghĩa ${d.fn} — tử số là ${M.ROLES[M.RATIO[d.fn][0]]}, mẫu số là ${M.ROLES[M.RATIO[d.fn][1]]}.`;
    }else if(k==='calculate-ratio'){
      const sl=x.t.sideLengths,len=s=>Number(sl[s].toFixed(4));
      L1=`Định nghĩa: ${DEF[d.fn]}.${d.hideHyp?' Cạnh huyền chưa biết: dùng định lí Pythagore (huyền² = tổng bình phương hai cạnh góc vuông).':''}`;
      L2=`Góc đang xét là góc ${x.v}. ${q.hint}`;
      const [a,b]=M.RATIO[d.fn];L3=`${d.hideHyp?`Bước 1: ${x.r.hypotenuse}² = ${len(x.r.opposite)}² + ${len(x.r.adjacent)}². `:''}Bước ${d.hideHyp?2:1}: ${M.ROLES[a]} của góc ${x.v} là ${x.r[a]}${d.hideHyp&&a==='hypotenuse'?'':` = ${len(x.r[a])}`}; ${M.ROLES[b]} là ${x.r[b]}${d.hideHyp&&b==='hypotenuse'?'':` = ${len(x.r[b])}`}. Bước ${d.hideHyp?3:2}: lập phân số rồi rút gọn.`;
    }else if(k==='bound-ratio'){
      L1='Trong tam giác vuông, mỗi cạnh góc vuông luôn ngắn hơn cạnh huyền; mọi độ dài đều dương.';
      L2=q.hint;
      L3=d.group==='sincos'?'sin α và cos α có mẫu số là cạnh huyền (lớn nhất) → giá trị dương và nhỏ hơn 1.':'tan α và cot α là tỉ số của hai cạnh góc vuông → luôn dương, nhưng có thể lớn hơn hoặc nhỏ hơn 1.';
    }else if(k==='reciprocal'){
      L1=`Nhắc lại: ${DEF.tan}; ${DEF.cot}.`;L2=q.hint;L3='So sánh: tan α = đối/kề, cot α = kề/đối. Đảo ngược phân số nghĩa là lấy 1 chia cho phân số đó.';
    }else if(k==='special-angle'){
      L1=d.angle===45?'Tam giác vuông cân có hai cạnh góc vuông bằng nhau, cạnh huyền = cạnh góc vuông × √2.':'Tam giác nửa đều 30°–60°–90° có tỉ lệ cạnh 1 : √3 : 2 (cạnh đối góc 30° là 1, cạnh huyền là 2).';
      L2=`Cần tìm ${d.fn} ${d.angle}°. Nhớ: ${DEF[d.fn]}. ${q.hint}`;
      L3=d.angle===45?`Lấy hai cạnh góc vuông bằng 1, cạnh huyền √2. Áp dụng ${DEF[d.fn]} rồi trục căn ở mẫu nếu cần.`:`Với góc ${d.angle}°: cạnh đối = ${d.angle===30?'1':'√3'}, cạnh kề = ${d.angle===30?'√3':'1'}, cạnh huyền = 2. Áp dụng ${DEF[d.fn]}.`;
    }else if(k==='complementary'){
      L1='Nếu α + β = 90° thì sin α = cos β, cos α = sin β, tan α = cot β, cot α = tan β.';
      L2=`Góc đã cho là ${d.angle}°. ${q.hint}`;
      L3=`Bước 1: tính góc phụ 90° − ${d.angle}°. Bước 2: đổi ${d.fn} thành ${M.COMPLEMENT[d.fn]}.`;
    }
    return [{level:1,title:'Nhắc kiến thức',text:L1||DEF_ALL},{level:2,title:'Định hướng',text:L2||q.hint},{level:3,title:'Hướng dẫn từng bước',text:L3||q.hint},{level:4,title:'Lời giải',text:q.explanation}];
  }
  /* Only claims a specific mistake when it can be proven from the answer. */
  function diagnose(q,value){const d=q.mathData,k=q.type,x=roles(q);try{
      if((k==='identify-side'||k==='drag-side')&&typeof value==='string'){
        const role=Object.entries(x.r).find(([,s])=>s===value)?.[0];if(!role)return null;
        if(role==='hypotenuse')return `${e(value)} là cạnh huyền (đối diện góc vuông ${x.R}). Hãy xác định lại góc đang xét là góc ${x.v}.`;
        if(d.role==='hypotenuse')return `${e(value)} là một cạnh góc vuông vì có chứa đỉnh ${x.R}. Cạnh huyền đối diện góc vuông.`;
        return `${e(value)} là ${M.ROLES[role]} của góc ${x.v}. Em cần kiểm tra cạnh đối và cạnh kề.`;}
      if(k==='build-ratio'&&Array.isArray(value)){
        const ans=q.answer;if(value[0]===ans[1]&&value[1]===ans[0])return 'Tử số và mẫu số đang bị đổi chỗ. Hãy xem lại tử số và mẫu số.';
        const asRole=v=>d.named?Object.entries(x.r).find(([,s])=>s===v)?.[0]:v,pair=[asRole(value[0]),asRole(value[1])];
        const fn=Object.entries(M.RATIO).find(([,p])=>p[0]===pair[0]&&p[1]===pair[1])?.[0];
        if(fn&&fn!==d.fn)return `Tỉ số em lắp là ${fn} ${x.v}, chưa phải ${d.fn} ${x.v}. Nhắc lại: ${DEF[d.fn]}.`;
        if(pair[0]===pair[1])return 'Tử số và mẫu số phải là hai cạnh khác nhau.';
        return null;}
      if(k==='calculate-ratio'&&value&&'n' in value){
        const t=x.t,num=M.numeric(value),tgt=M.numeric(q.answer);if(M.near(num,1/tgt))return 'Giá trị em nhập là nghịch đảo của đáp án. Hãy xem lại tử số và mẫu số.';
        const other=Object.keys(t.vertices).find(n=>n!==x.v&&n!==x.R);if(other){const alt={...t,targetAngleVertex:other};const v2=M.numeric(G.ratio(alt,d.fn).value);if(M.near(num,v2))return `Đó là ${d.fn} của góc ${other}. Hãy xác định lại góc đang xét (góc ${x.v}).`;}
        for(const fn of M.FUNCTIONS)if(fn!==d.fn&&M.near(num,M.numeric(G.ratio(t,fn).value)))return `Đó là giá trị ${fn} ${x.v}. Nhắc lại: ${DEF[d.fn]}.`;
        return 'Thử lại sau khi kiểm tra phép tính.';}
      if(k==='special-angle'&&value&&'n' in value){const num=M.numeric(value);for(const a of [30,45,60])for(const fn of M.FUNCTIONS)if(M.near(num,M.numeric(M.TABLE[a][fn]))&&!(a===d.angle&&fn===d.fn)){if(fn===d.fn&&a!==d.angle)return `Giá trị này là ${fn} ${a}°. Hãy kiểm tra lại số đo góc ${d.angle}°.`;if(a===d.angle)return `Giá trị này là ${fn} ${a}°. Hãy kiểm tra lại tỉ số ${d.fn}.`;}return null;}
      if(k==='complementary'&&value){if(value.fn===d.fn)return `Khi đổi sang góc phụ, ${d.fn} phải đổi thành ${M.COMPLEMENT[d.fn]}.`;if(value.angle!==90-d.angle)return `Kiểm tra lại góc phụ: 90° − ${d.angle}° = ?`;return null;}
      if(k==='bound-ratio'){return d.group==='sincos'?'Hãy so sánh cạnh góc vuông với cạnh huyền.':'Tỉ số của hai độ dài dương thì mang dấu gì? Có nhất thiết nhỏ hơn 1 không?';}
      if(k==='reciprocal')return 'Hãy xem lại tử số và mẫu số của tan α và cot α.';
    }catch(_){return null;}return null;}
  /* Same correctness rule the journey has always used. */
  function check(q,value){return q.type==='calculate-ratio'||q.type==='special-angle'?M.equal(value,q.answer):JSON.stringify(value)===JSON.stringify(q.answer);}
  const ENCOURAGE=['Hãy thử lại — mỗi lần sửa là một bước tiến.','Em có thể sử dụng gợi ý để tiếp tục.','Bình tĩnh quan sát lại bản vẽ nhé.'];
  T.Hints={levels,diagnose,check,DEF,ENCOURAGE};
})(Trig);
