/* خطة الحفظ — يحفظ الطالب كل يوم (عدا أيام المراجعة/الراحة)، ويُسمّع ما حفظه منذ الحصة السابقة في كل حصة.
   الوحدة: صفحات مصحف المدينة (604). الهوامش: بعد كل جزء، وبعد كل مستوى (المستويات نفسها في التطبيق). */
(function(){
const H=window.__H;if(!H)return;
const {SN,SA,SO,CW,LN,lr,esc,fmt,addD,ymd,weekStart,mean,gvNew,gvAll,gOf,wAvg,wkStats,sDir,r1,toast,loadX}=H;
const $=s=>document.querySelector(s);
const WD=["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
/* الأجزاء كما في «مراجعة جزء» في التطبيق (PARTS): كل جزء سور كاملة، فيكتمل الجزء بإتمام آخر سورة منه */
const JZ=H.PARTS.map(p=>({n:p[0],a:p[3],b:p[4]}));
const N=6236,gid=(s,a)=>SO[s-1]+a;
const sa=g=>{let s=1;while(SO[s]<g)s++;return [s,g-SO[s-1]]};
const JPG=604/30;

/* ترتيب الحفظ: من الناس = السور من 114 إلى 1، وكل سورة من أولها؛ من البقرة = من 1 إلى 114 */
const SQ={};
function seqOf(dir){if(SQ[dir])return SQ[dir];
  const seq=new Int32Array(N),pos=new Int32Array(N+1),cum=new Float64Array(N+1);let k=0;
  for(let i=0;i<114;i++){const s=dir==="up"?i+1:114-i;for(let a=1;a<=SA[s-1];a++){const g=gid(s,a);seq[k]=g;pos[g]=k;cum[k+1]=cum[k]+(CW[g]-CW[g-1]);k++}}
  const lastOf=(g1,g2)=>{let m=0;for(let g=g1;g<=g2;g++)m=Math.max(m,pos[g]);return m};
  const juz=JZ.map(z=>lastOf(SO[z.a-1]+1,SO[z.b]));
  const lvl=[0,1,2,3,4,5,6].map(l=>{if(!l)return -1;const [a,b]=lr(l);return lastOf(SO[a-1]+1,SO[b])});
  return SQ[dir]={seq,pos,cum,juz,lvl}}

/* الإعدادات العامة تُحفظ في المتصفح (أيام الحصص والإجازات تخص الحلقة كلها) */
const KEY="halaqa-plan";
const today=ymd(new Date());
const D0={dir:"down",sS:114,sA:1,name:"",start:addD(today,1),goalN:5,goalU:"juz",deadline:addD(today,366),pace:5,paceU:"week",
  mem:[1,1,1,1,1,1,1],cls:[1,0,1,1,0,0,0],hol:[],bJ:7,bL:14,pre:0,note:""};
const PK=Object.keys(D0);
const pick=o=>{const x={};PK.forEach(k=>{if(o[k]!==undefined)x[k]=o[k]});return x};
let P={...D0};
try{const s=JSON.parse(localStorage.getItem(KEY)||"{}");for(const k of ["mem","cls","hol","bJ","bL"])if(s[k]!==undefined)P[k]=s[k]}catch(e){}
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify({mem:P.mem,cls:P.cls,hol:P.hol,bJ:P.bJ,bL:P.bL}))}catch(e){}};
let src="halaqa",an=null,rule=null,res=null,anErr="",selSid="",editSid=null,curRecs=null,toSid="",delSure=false;

const memCount=()=>P.mem.filter(Boolean).length;
const weekly=()=>P.paceU==="week"?+P.pace:+P.pace*memCount();
const goalPages=()=>P.goalU==="juz"?P.goalN*JPG:+P.goalN;

/* المحاكاة يوماً بيوم */
function simulate(wk){
  const S=seqOf(P.dir),cum=S.cum,mc=memCount();
  if(!(P.sA>=1&&P.sA<=SA[P.sS-1]))return {err:"رقم الآية خارج السورة ("+SN[P.sS-1]+": "+SA[P.sS-1]+" آية)"};
  if(!mc)return {err:"اختر يوماً واحداً على الأقل للحفظ"};
  if(!(wk>0))return {err:"اكتب مقدار الحفظ"};
  if(!(goalPages()>0))return {err:"اكتب الهدف"};
  const p0=S.pos[gid(P.sS,P.sA)],left=cum[N]-cum[p0];
  const gW=Math.min(cum[p0]+goalPages(),cum[N]);
  let gI=p0+1;while(gI<N&&cum[gI+1]<=gW)gI++;if(gI<N&&gW-cum[gI]>cum[gI+1]-gW)gI++;
  const daily=wk/mc,days=[],ev=[];
  let p=p0,acc=cum[p0],buf=P.pre|0,bufL=P.pre?"مراجعة قبل البدء":"",end=null;
  const dJ=S.juz.map(x=>x<p0),dL=S.lvl.map(x=>x<p0);
  for(let i=0;i<365*8&&!end;i++){
    const d=addD(P.start,i),w=new Date(d+"T12:00").getDay();
    const h=P.hol.find(x=>d>=x.a&&d<=x.b);
    if(h){days.push({d,w,t:"hol",n:h.n||"إجازة"});continue}
    if(buf>0){buf--;days.push({d,w,t:"buf",n:bufL});continue}
    if(!P.mem[w]){days.push({d,w,t:"rest"});continue}
    acc+=daily;const tg=Math.min(acc,cum[gI]);
    let q=p+1;while(q<gI&&cum[q+1]<=tg)q++;if(q<gI&&tg-cum[q]>cum[q+1]-tg)q++;
    /* إذا كانت نهاية سورة قريبة من مقدار اليوم فقف عندها */
    let best=-1;for(let k=Math.max(p+1,q-40);k<=Math.min(gI,q+40);k++){if((k===N||sa(S.seq[k])[1]===1)&&Math.abs(cum[k]-tg)<=daily*.2&&(best<0||Math.abs(cum[k]-tg)<Math.abs(cum[best]-tg)))best=k}
    if(best>p)q=best;
    /* لا يتجاوز اليوم نهاية جزء أو مستوى: يقف عندها ليبدأ هامش المراجعة */
    S.juz.forEach((x,j)=>{if(!dJ[j]&&x>=p&&x+1<q)q=x+1});S.lvl.forEach((x,l)=>{if(l&&!dL[l]&&x>=p&&x+1<q)q=x+1});
    days.push({d,w,t:"mem",f:p,to:q,pg:cum[q]-cum[p]});p=q;
    const jz=[],lv=[];
    S.juz.forEach((x,j)=>{if(!dJ[j]&&x<q){dJ[j]=true;jz.push(JZ[j].n)}});
    S.lvl.forEach((x,l)=>{if(l&&!dL[l]&&x<q){dL[l]=true;lv.push(l)}});
    jz.forEach(j=>ev.push({d,k:"juz",n:j}));lv.forEach(l=>ev.push({d,k:"lvl",n:l}));
    if(p>=gI){end=d;break}
    if(lv.length&&P.bL>0){buf=+P.bL;bufL="مراجعة المستوى ("+lv.map(l=>LN[l]).join("، ")+")"}
    else if(jz.length&&P.bJ>0){buf=+P.bJ;bufL="مراجعة الجزء "+jz.join(" و")}
  }
  return {days,ev,end,p0,gI,left,capped:goalPages()>left+.01,S}}

/* أقل وتيرة أسبوعية تُنهي الهدف قبل الموعد */
function needPace(){if(!P.deadline)return null;
  const ok=w=>{const r=simulate(w);return r.end&&r.end<=P.deadline};
  if(!ok(140))return Infinity;let lo=.1,hi=140;
  for(let i=0;i<28;i++){const m=(lo+hi)/2;ok(m)?hi=m:lo=m}
  let w=Math.ceil(hi*2)/2;while(!ok(w))w+=.5;return w}

const rt=(S,f,t)=>{if(t<=f)return "";const [s1,a1]=sa(S.seq[f]),[s2,a2]=sa(S.seq[t-1]);
  return s1===s2?SN[s1-1]+" "+(a1===a2?a1:a1+"–"+a2):SN[s1-1]+" "+a1+" – "+SN[s2-1]+" "+a2};
const nf=v=>{const x=r1(v);return String(x)};
const pgT=v=>{const x=r1(v);return x===1?"صفحة واحدة":x===2?"صفحتان":Number.isInteger(x)&&x>=3&&x<=10?x+" صفحات":x+" صفحة"};
const wkT=n=>n===1?"أسبوع":n===2?"أسبوعان":n<=10?n+" أسابيع":n+" أسبوعاً";
const dyT=n=>n===1?"يوم":n===2?"يومان":n<=10?n+" أيام":n+" يوماً";
const jzT=v=>{const x=r1(v);if(!Number.isInteger(x))return x+" جزء";return x===1?"جزء واحد":x===2?"جزآن":x<=10?x+" أجزاء":x+" جزءاً"};
const wkR=k=>{const z=addD(k,6),m=d=>fmt(d,{month:"long"}),n=d=>fmt(d,{day:"numeric"});return m(k)===m(z)?n(k)+"–"+n(z)+" "+m(z):n(k)+" "+m(k)+" – "+n(z)+" "+m(z)};
const dL=(d,o)=>fmt(d,o||{weekday:"long",day:"numeric",month:"long",year:"numeric"});

/* التسميع في الحصص، ثم الصفوف الأسبوعية */
function build(r){
  const S=r.S,sess=[];let pend=null;const flush=c=>{sess.push({d:c.d,w:c.w,f:pend&&pend.f,to:pend&&pend.to,pg:pend?pend.pg:0,rev:c.t==="buf"?c.n:""});pend=null};
  for(const x of r.days){
    if(x.t==="mem")pend=pend?{f:pend.f,to:x.to,pg:pend.pg+x.pg}:{f:x.f,to:x.to,pg:x.pg};
    if(P.cls[x.w]&&x.t!=="hol")flush(x)}
  if(pend){for(let i=1;i<21;i++){const d=addD(r.days[r.days.length-1].d,i),w=new Date(d+"T12:00").getDay();
    if(P.cls[w]&&!P.hol.find(h=>d>=h.a&&d<=h.b)){flush({d,w,t:"x"});break}}}
  const W={},row=d=>{const k=weekStart(d);return W[k]=W[k]||{k,f:-1,to:-1,pg:0,ss:{},buf:{},hol:new Set(),ev:[],mem:0}};
  r.days.forEach(x=>{const w=row(x.d);
    if(x.t==="mem"){if(w.f<0)w.f=x.f;w.to=x.to;w.pg+=x.pg;w.mem++}
    if(x.t==="buf")w.buf[x.n]=(w.buf[x.n]||0)+1;if(x.t==="hol")w.hol.add(x.n)});
  sess.forEach(s=>{row(s.d).ss[s.w]=s});
  r.ev.forEach(e=>row(e.d).ev.push(e));
  const rows=Object.values(W).sort((a,b)=>a.k<b.k?-1:1);
  rows.forEach(w=>{w.kind=w.mem?"":Object.keys(w.buf).length?"buf":w.hol.size?"hol":"";
    w.notes=[...w.ev.map(e=>"✓ أتمّ "+(e.k==="juz"?"الجزء "+e.n:"المستوى ("+LN[e.n]+")")),
      ...Object.entries(w.buf).map(([n,c])=>n+" ("+dyT(c)+")"),...[...w.hol].map(n=>n)]});
  return {sess,rows,S}}
const sessTxt=(S,s)=>!s?"":s.pg?rt(S,s.f,s.to)+" · "+nf(s.pg)+"\u00a0ص"+(s.rev?" + "+s.rev:""):s.rev?s.rev:"مراجعة";

/* ——— متابعة خطة معتمدة ——— */
const RC=new Map();
function runFor(pl){const key=JSON.stringify(pick(pl));if(RC.has(key))return RC.get(key);
  const save=P;P={...D0,...pick(pl)};let out=null;try{const r=simulate(weekly());if(!r.err)out={r,B:build(r)}}finally{P=save}
  if(RC.size>50)RC.clear();RC.set(key,out);return out}
/* أين يُفترض أن يكون الطالب (آخر حصة حتى التاريخ) مقارنة بأبعد موضع سجّله فعلاً */
function planStatus(s,rs,at){const pl=s&&s.plan;if(!pl||!pl.start)return null;
  if(at<pl.start)return {k:"wait",txt:"تبدأ "+fmt(pl.start,{day:"numeric",month:"short"})};
  const x=runFor(pl);if(!x)return null;const {r,B}=x,S=r.S;
  let exp=r.p0;for(const se of B.sess){if(se.d>at)break;if(se.pg)exp=se.to}
  let act=-1;(rs||[]).forEach(e=>{if(!e.surah||e.date>at||H.AWAY.includes(e.att))return;const b=e.surah2||e.surah,t=Math.min(e.to,SA[b-1]);if(!(t>=1))return;act=Math.max(act,S.pos[gid(b,t)]+1)});
  if(act<0)act=r.p0;
  const mc=Math.max(1,(pl.mem||[]).filter(Boolean).length),wk=pl.paceU==="day"?+pl.pace*mc:+pl.pace,daily=wk/mc;
  if(act>=r.gI)return {k:"done",txt:"أتمّ الخطة"};
  const d=S.cum[act]-S.cum[exp],dd=Math.max(1,Math.round(Math.abs(d)/daily));
  if(Math.abs(d)<=Math.max(.5,wk*.2))return {k:"on",txt:"على الخطة",d};
  return d>0?{k:"ahead",txt:"متقدم "+nf(d)+" ص (≈ "+dyT(dd)+")",d}:{k:"behind",txt:"متأخر "+nf(-d)+" ص (≈ "+dyT(dd)+")",d}}
window.__planStatus=planStatus;
/* للتسجيل اليومي: المطلوب في هذا اليوم، والحالة قبل تسميعه (أو بعده إن سُجّل) */
window.__planToday=(s,date,rec)=>{const pl=s&&s.plan;if(!pl||!pl.start)return null;const x=runFor(pl);if(!x)return null;
  const {r,B}=x,S=r.S,L=s.last||{},rs=[];
  if(L.surah&&L.to)rs.push({surah:L.surah,surah2:L.surah,to:L.to,date:"0000",att:"حاضر"});
  if(rec&&rec.surah)rs.push(rec);
  const st=planStatus(s,rs,rec?date:addD(date,-1));
  if(date<pl.start)return {st,txt:"تبدأ الخطة "+fmt(pl.start,{weekday:"long",day:"numeric",month:"long"})};
  const se=B.sess.find(x=>x.d===date),h=(pl.hol||[]).find(x=>date>=x.a&&date<=x.b);
  let exp=r.p0;for(const x of B.sess){if(x.d>date)break;if(x.pg)exp=x.to}
  let act=r.p0;rs.forEach(e=>{const b=e.surah2||e.surah,t=Math.min(e.to,SA[b-1]);if(t>=1)act=Math.max(act,S.pos[gid(b,t)]+1)});
  const txt=h?"إجازة: "+(h.n||"إجازة"):se?(se.pg?rt(S,se.f,se.to)+" · "+pgT(se.pg)+(se.rev?" + "+se.rev:""):se.rev||"مراجعة"):r.end&&date>r.end?"انتهت الخطة":"لا تسميع في الخطة هذا اليوم";
  return {st,txt,rev:!!(se&&se.rev&&!se.pg),end:exp>act&&exp>0?sa(S.seq[exp-1]):null,endTxt:exp>act?rt(S,act,exp):""}};
window.__openPlan=sid=>{open();src="halaqa";formFill();fromHalaqa(sid)};

/* ——— تحليل الطالب ——— */
function mkRule(a){
  const base=a.avg4>0?a.avg4:a.avgW,g=a.gNew||a.gAll;
  let m=1,bm=1,pre=0,why="";
  if(!g)why="لا يوجد تقييم للحفظ، فبقيت الوتيرة كما هي";
  else if(g>=4.5){m=1.1;why="رفع 10% لأن تقييم الحفظ ممتاز ("+g.toFixed(2)+")"}
  else if(g>=3.5)why="بدون تعديل لأن تقييم الحفظ جيد جداً ("+g.toFixed(2)+")";
  else if(g>=2.5){m=.8;bm=1.5;why="خفض 20% وهوامش مراجعة أطول بـ50% لأن تقييم الحفظ "+H.GR[5-Math.round(g)]+" ("+g.toFixed(2)+")"}
  else{m=.65;bm=1.5;pre=7;why="خفض 35% وهوامش أطول بـ50% وأسبوع مراجعة قبل البدء لأن تقييم الحفظ ضعيف ("+g.toFixed(2)+")"}
  const pace=base>0?Math.max(.5,Math.round(base*m*2)/2):0;
  return {base,m,bm,pre,why,pace,from:a.avg4>0?"متوسط آخر "+(a.n4||4)+" أسابيع":"متوسطه الأسبوعي العام"}}
function applyAn(a){an=a;rule=mkRule(a);
  P.name=a.name||"";P.dir=a.dir||"down";
  if(a.next){P.sS=a.next[0];P.sA=a.next[1]}
  if(rule.pace){P.pace=rule.pace;P.paceU="week"}
  P.bJ=Math.round(7*rule.bm);P.bL=Math.round(14*rule.bm);P.pre=rule.pre;
  P.note=rule.pace?rule.from+" "+nf(rule.base)+" صفحة، "+rule.why:"";
  if(a.src==="excel"){const m=H.students.find(x=>a.num&&String(x.num)===String(a.num))||H.students.find(x=>x.name===a.name);toSid=m?m.id:""}
  const rem=seqOf(P.dir),done=a.next?rem.cum[rem.pos[gid(a.next[0],a.next[1])]]:0;
  if(goalPages()>rem.cum[N]-done)P.goalN=P.goalU==="juz"?Math.max(1,Math.floor((rem.cum[N]-done)/JPG)):Math.floor(rem.cum[N]-done);
  formFill();calc()}
function nextAfter(dir,s,a){const S=seqOf(dir),k=S.pos[gid(s,a)]+1;return k>=N?null:sa(S.seq[k])}
async function fromHalaqa(id,fresh){
  const s=H.students.find(x=>x.id===id);if(!s)return;anErr="";an=null;rule=null;selSid=toSid=id;delSure=false;editSid=s.plan?id:null;rAn("جاري التحليل…");
  try{const q=await H.db.collection("recs").where("sid","==",id).get();
    const rs=q.docs.map(x=>x.data()).sort((a,b)=>a.date<b.date?1:-1),wk=wkStats(rs);curRecs={id,rs};
    if(s.plan&&!fresh){P={...P,...pick(s.plan)};formFill();calc();return}
    const gn=rs.map(gvNew).filter(Boolean),ga=rs.flatMap(gvAll),gw=wAvg(gOf(rs),true),dir=sDir(s),L=s.last||{};
    applyAn({src:"halaqa",name:s.name,num:s.num||"",dir,last:L.surah&&L.to?[L.surah,L.to]:null,next:L.surah&&L.to?nextAfter(dir,L.surah,L.to):null,
      avgW:wk?wk.avg:0,avg4:wk?wk.avg4:0,n4:wk?wk.n4:0,per:wk?wk.per:0,weeks:wk?wk.n:0,gNew:gn.length?mean(gn):0,gAll:ga.length?gw:0,att:wk?Math.round(wk.rate*100):null,rate:rs.length})}
  catch(x){anErr="تعذّر تحميل سجل الطالب";rAn()}}
const SNi=n=>SN.indexOf(String(n).trim())+1;
function parseRng(t){t=String(t||"").trim();let m=t.match(/^(.+?) (\d+) [–-] (.+?) (\d+)$/);if(m&&SNi(m[1])&&SNi(m[3]))return [SNi(m[1]),+m[2],SNi(m[3]),+m[4]];
  m=t.match(/^(.+?) (\d+)[–-](\d+)$/);if(m&&SNi(m[1]))return [SNi(m[1]),+m[2],SNi(m[1]),+m[3]];return null}
async function fromExcel(file){anErr="";an=null;rAn("جاري قراءة الملف…");
  try{await loadX()}catch(x){anErr="تعذّر تحميل مكتبة Excel";rAn();return}
  try{const X=window.XLSX,wb=X.read(await file.arrayBuffer(),{type:"array"});
    const sh=wb.Sheets["الملخص"];if(!sh)throw "";
    const m={};X.utils.sheet_to_json(sh,{header:1}).forEach(r=>{if(r&&typeof r[0]==="string"&&r.length>1)m[r[0].trim()]=r[1]});
    if(!m["الطالب"])throw "";
    const n=v=>typeof v==="number"?v:parseFloat(String(v??"").replace(/[^\d.]/g,""))||0,g=v=>{const x=String(v??"").match(/\(([\d.]+)\)/);return x?+x[1]:0};
    const rec=wb.Sheets["السجل"]?X.utils.sheet_to_json(wb.Sheets["السجل"],{header:1}):[],hc=(rec[0]||[]).indexOf("الحفظ");
    const rg=hc<0?[]:rec.slice(1).map(r=>parseRng(r[hc])).filter(Boolean);
    let up=0,dn=0;for(let i=1;i<rg.length;i++){if(rg[i][0]>rg[i-1][0])up++;if(rg[i][0]<rg[i-1][0])dn++}
    const dir=up>dn?"up":"down";let last=rg.length?[rg[rg.length-1][2],rg[rg.length-1][3]]:null;
    if(!last){const x=String(m["المرحلة"]||"").match(/وصل إلى (.+) (\d+)$/);if(x&&SNi(x[1]))last=[SNi(x[1]),+x[2]]}
    applyAn({src:"excel",name:String(m["الطالب"]),num:m["الرقم"]||"",dir,last,next:last?nextAfter(dir,last[0],Math.min(last[1],SA[last[0]-1])):null,
      avgW:n(m["متوسط الحفظ الأسبوعي (صفحة)"]),avg4:n(m["متوسط آخر 4 أسابيع (صفحة)"]),per:n(m["متوسط الحصة (صفحة)"]),weeks:n(m["عدد الأسابيع"]),
      gNew:g(m["تقييم الحفظ"]),gAll:g(m["المتوسط العام"]),att:m["نسبة الحضور %"]===""||m["نسبة الحضور %"]==null?null:n(m["نسبة الحضور %"]),rate:rg.length})}
  catch(x){anErr="هذا الملف ليس تقرير طالب فردي من حَلَقة (افتح «كل الطلاب» ← الطالب ← «تقرير Excel شامل لهذا الطالب»)";rAn()}}

/* ——— الواجهة ——— */
const chips=(k,lbl)=>`<div><div class="lbl">${lbl}</div><div class="chips pwd">${WD.map((n,i)=>`<button class="chip" data-p="${k}" data-v="${i}" aria-pressed="${!!P[k][i]}">${n}</button>`).join("")}</div></div>`;
const seg=(k,o)=>`<div class="seg">${o.map(([v,t])=>`<button data-seg="${k}" data-v="${v}" aria-pressed="${P[k]===v}">${t}</button>`).join("")}</div>`;
const surOpts=sel=>SN.map((n,i)=>`<option value="${i+1}"${i+1==sel?" selected":""}>${i+1}. ${n}</option>`).join("");
function grp(i,t,c){return `<section class="grp"><h3 class="gh"><span class="gn">${i}</span>${t}</h3>${c}</section>`}
function formHTML(){
  return `<div class="body pbody">`+
  grp(1,"الطالب",`<div class="seg s3" id="pSrc"><button data-src="halaqa">من حلقتي</button><button data-src="excel">من ملف Excel</button><button data-src="manual">إدخال يدوي</button></div>
    <div id="pSrcBox"></div><div id="pAn"></div>
    <div><div class="lbl">اسم الطالب (يظهر في الملف)</div><input data-f="name" style="text-align:start" placeholder="اختياري"></div>`)+
  grp(2,"نقطة البداية",`${seg("dir",[["down","يحفظ من الناس"],["up","يحفظ من البقرة"]])}
    <div class="rw"><span>من</span><select data-f="sS"></select><label><input data-f="sA" type="number" inputmode="numeric" min="1" aria-label="من آية"><span class="mini" id="pSAm"></span></label></div>
    <div><div class="lbl">تاريخ البدء</div><input data-f="start" type="date"></div>`)+
  grp(3,"الهدف والموعد",`<div class="row2"><label><input data-f="goalN" type="number" inputmode="decimal" min="0.5" step="0.5" aria-label="مقدار الهدف"><span class="mini">المقدار</span></label>${seg("goalU",[["juz","جزء"],["page","صفحة"]])}</div>
    <div><div class="lbl">آخر موعد لتحقيقه</div><input data-f="deadline" type="date"></div>`)+
  grp(4,"مقدار الحفظ",`<div class="row2"><label><input data-f="pace" type="number" inputmode="decimal" min="0.25" step="0.25" aria-label="مقدار الحفظ"><span class="mini">صفحة</span></label>${seg("paceU",[["week","أسبوعياً"],["day","يومياً"]])}</div>
    <p class="mini" id="pPaceM" style="text-align:start;margin:0;font-size:13px"></p>`)+
  grp(5,"الأيام",`${chips("mem","أيام الحفظ (الأيام غير المختارة للمراجعة أو الراحة)")}${chips("cls","أيام الحصص (يُسمّع فيها ما حفظه منذ الحصة السابقة)")}`)+
  grp(6,"الإجازات",`<div class="row2"><label><input id="hA" type="date"><span class="mini">من</span></label><label><input id="hB" type="date"><span class="mini">إلى</span></label></div>
    <div class="mvrow"><input id="hN" placeholder="الاسم، مثلاً: إجازة منتصف العام" style="text-align:start"><button class="chip" id="hAdd">إضافة</button></div><ul class="sl" id="hList" style="margin-top:4px"></ul>`)+
  grp(7,"هوامش المراجعة",`<div class="row2"><label><input data-f="bJ" type="number" inputmode="numeric" min="0" aria-label="أيام بعد كل جزء"><span class="mini">يوم بعد كل جزء</span></label><label><input data-f="bL" type="number" inputmode="numeric" min="0" aria-label="أيام بعد كل مستوى"><span class="mini">يوم بعد كل مستوى (5 أجزاء)</span></label></div>
    <div><label><input data-f="pre" type="number" inputmode="numeric" min="0" aria-label="أيام مراجعة قبل البدء"><span class="mini">يوم مراجعة قبل البدء</span></label></div>
    <p class="mini" style="text-align:start;margin:0;font-size:13px">لا يُضاف حفظ جديد في أيام الهامش، ويُسمّع الطالب فيها مراجعة ما أتمّه. المستويات كما في التطبيق: ${LN.slice(1).join(" · ")}.</p>`)+
  `<section class="grp" id="pRes" aria-live="polite"></section></div>`}
function formFill(){const b=$("#pBody");if(!b.firstChild)return;
  b.querySelectorAll("[data-f]").forEach(e=>{const k=e.dataset.f;if(k==="sS"){e.innerHTML=surOpts(P.sS);return}if(document.activeElement!==e)e.value=P[k]??""});
  b.querySelectorAll("[data-seg]").forEach(e=>e.setAttribute("aria-pressed",String(P[e.dataset.seg])===e.dataset.v));
  b.querySelectorAll("[data-p]").forEach(e=>e.setAttribute("aria-pressed",!!P[e.dataset.p][+e.dataset.v]));
  $("#pSAm").textContent="آياتها "+SA[P.sS-1];
  $("#hList").innerHTML=P.hol.map((h,i)=>`<li><span>${esc(h.n||"إجازة")}<small style="display:block;color:var(--mute);font-weight:400">${esc(fmt(h.a,{day:"numeric",month:"short",year:"numeric"}))}${h.b!==h.a?" – "+esc(fmt(h.b,{day:"numeric",month:"short",year:"numeric"})):""}</small></span><button class="del" data-hdel="${i}">حذف</button></li>`).join("");
  b.querySelectorAll("#pSrc button").forEach(e=>e.setAttribute("aria-pressed",e.dataset.src===src));
  rSrc();rAn()}
function rSrc(){const x=$("#pSrcBox");
  if(src==="halaqa")x.innerHTML=H.students.length?`<select id="pStu"><option value="">اختر طالباً من الحلقة المعروضة…</option>${H.students.map(s=>`<option value="${esc(s.id)}"${selSid===s.id?" selected":""}>${esc(s.name)}${s.num?" — رقم "+esc(s.num):""}${s.plan?" · لديه خطة":""}</option>`).join("")}</select>`:'<p class="note" style="padding:0;text-align:start">لا يوجد طلاب في الحلقة المعروضة</p>';
  else if(src==="excel")x.innerHTML=`<button class="ghost full" id="pXbtn" style="color:var(--pri)">${an&&an.src==="excel"?"اختيار ملف آخر":"اختر تقرير Excel الفردي للطالب"}</button><input type="file" id="pXf" accept=".xlsx,.xls" hidden><span class="mini" style="text-align:start">من «كل الطلاب» ← الطالب ← «تقرير Excel شامل لهذا الطالب»</span>`;
  else x.innerHTML='<span class="mini" style="text-align:start;font-size:13px">حدّد نقطة البداية والمقدار بنفسك في الخطوات التالية.</span>'}
function rAn(msg){const x=$("#pAn");if(!x)return;
  if(msg){x.innerHTML=`<p class="note" style="padding:4px 0;text-align:start">${msg}</p>`;return}
  if(anErr){x.innerHTML=`<p class="err">${esc(anErr)}</p>`;return}
  const ps=editSid&&src==="halaqa"&&H.students.find(s=>s.id===editSid);
  const banner=ps&&ps.plan?`<div class="find"><b>${an?"خطة جديدة من سجله — ستحلّ محل الخطة المعتمدة عند الحفظ":"خطة معتمدة"}</b>${an?"":` منذ ${esc(fmt(ymd(new Date(ps.plan.t||Date.now())),{day:"numeric",month:"long",year:"numeric"}))} · بدأت ${esc(fmt(ps.plan.start,{day:"numeric",month:"long"}))}`}${!an&&curRecs&&curRecs.id===ps.id?(st=>st?` · اليوم: <b class="${st.k==="behind"?"plate":"pok"}">${esc(st.txt)}</b>`:"")(planStatus(ps,curRecs.rs,today)):""}<br><span style="color:var(--mute)">${an?"أو ارجع للخطة المعتمدة بدون حفظ.":"عدّل القيم أدناه ثم اضغط «حفظ التعديلات» في الأسفل."}</span></div>
    <div class="row2 mt8">${an?`<button class="ghost" data-pa="back" style="color:var(--pri)">الرجوع للخطة المعتمدة</button>`:`<button class="ghost" data-pa="new" style="color:var(--pri)">خطة جديدة من سجله</button>`}<button class="ghost" data-pa="del">${delSure?"تأكيد حذف الخطة":"حذف الخطة"}</button></div>`:"";
  if(!an||src==="manual"){x.innerHTML=banner;return}
  const a=an,R=rule,g=v=>v?H.GR[5-Math.round(v)]+" ("+v.toFixed(2)+")":"—";
  x.innerHTML=`<dl class="kv pkv"><dt>موضعه</dt><dd>${a.last?"وصل إلى "+esc(SN[a.last[0]-1])+" "+a.last[1]+(a.dir==="up"?" (من البقرة)":" (من الناس)"):"لم يُسجّل موضع — حدّده في الخطوة 2"}</dd>
    <dt>متوسط الحفظ الأسبوعي</dt><dd>${a.avgW?nf(a.avgW)+" ص"+(a.weeks?" على "+wkT(a.weeks):""):"—"}</dd>
    <dt>آخر 4 أسابيع</dt><dd>${a.avg4?nf(a.avg4)+" ص أسبوعياً"+(a.avgW?(a.avg4>a.avgW*1.1?" ↑":a.avg4<a.avgW*.9?" ↓":""):""):"—"}</dd>
    <dt>متوسط الحصة</dt><dd>${a.per?nf(a.per)+" ص":"—"}</dd>
    <dt>تقييم الحفظ</dt><dd>${g(a.gNew)}${a.gAll?" · العام "+g(a.gAll):""}</dd>
    <dt>نسبة الحضور</dt><dd>${a.att==null?"—":a.att+"%"}</dd></dl>
    <div class="find">${R.pace?`<b>الوتيرة المقترحة: ${pgT(R.pace)} أسبوعياً</b> — من ${R.from} (${nf(R.base)} ص)، ${esc(R.why)}.`:`<b>لا توجد بيانات حفظ كافية</b> لاقتراح وتيرة؛ حدّد المقدار في الخطوة 4.`}${R.bm>1||R.pre?" طُبّق ذلك على الهوامش أدناه.":""} <span style="color:var(--mute)">كل القيم قابلة للتعديل.</span></div>`+(banner?`<div class="mt8">${banner}</div>`:"")}

let tm=null;const calc=()=>{clearTimeout(tm);tm=setTimeout(calcNow,120)};
function calcNow(){const x=$("#pRes");if(!x)return;
  const wk=weekly();$("#pPaceM").textContent=memCount()&&wk>0?"≈ "+nf(wk/memCount())+" صفحة يومياً في "+dyT(memCount())+" حفظ · "+nf(wk)+" صفحة أسبوعياً":"";
  const r=simulate(wk);if(r.err){res=null;x.innerHTML=`<h3 class="gh"><span class="gn">✓</span>الخطة</h3><p class="err">${esc(r.err)}</p>`;return}
  const B=build(r),need=needPace(),S=r.S;res={r,B,need,wk};
  const late=r.end&&P.deadline?Math.round((new Date(r.end)-new Date(P.deadline))/864e5):0;
  const total=r.S.cum[r.gI]-r.S.cum[r.p0],bufN=r.days.filter(d=>d.t==="buf").length;
  const cols=P.cls.map((v,i)=>v?i:-1).filter(i=>i>=0);
  x.innerHTML=`<h3 class="gh"><span class="gn">✓</span>الخطة</h3>
  <dl class="kv pkv"><dt>من</dt><dd>${esc(rt(S,r.p0,r.p0+1))} · ${esc(dL(P.start,{weekday:"long",day:"numeric",month:"long"}))}</dd>
  <dt>إلى</dt><dd>${esc(rt(S,r.gI-1,r.gI))} — ${pgT(total)} (≈ ${jzT(total/JPG)})${r.capped?" · هذا كل المتبقي":""}</dd>
  <dt>الإنجاز المتوقع</dt><dd>${r.end?`<b>${esc(dL(r.end))}</b> · بعد ${wkT(Math.ceil((new Date(r.end)-new Date(P.start))/6048e5))}`:"أكثر من 8 سنوات بهذا المقدار"}</dd>
  ${P.deadline&&r.end?`<dt>مقارنة بالموعد</dt><dd class="${late>0?"plate":"pok"}">${late>0?"بعد الموعد بـ "+(late>=14?wkT(Math.round(late/7)):dyT(late)):late<0?"قبل الموعد بـ "+(-late>=14?wkT(Math.round(-late/7)):dyT(-late)):"في الموعد تماماً"}</dd>`:""}
  ${need!==null?`<dt>اللازم للموعد</dt><dd>${need===Infinity?"غير ممكن قبل الموعد بهذه الأيام والهوامش":`${pgT(need)} أسبوعياً (≈ ${nf(need/memCount())} يومياً)${Math.abs(need-wk)>=.25?` <button class="chip" id="pNeed" style="min-height:34px;font-size:13px;margin-inline-start:6px">اعتمدها</button>`:""}`}</dd>`:""}
  <dt>المراجعة</dt><dd>${dyT(bufN)} هوامش مراجعة · يكتمل ${jzT(r.ev.filter(e=>e.k==="juz").length)}</dd></dl>
  <div class="scroll" style="max-height:52vh"><table class="ptab"><thead><tr><th>الأسبوع</th><th>الحفظ الجديد</th><th>ص</th>${cols.map(i=>`<th>تسميع ${WD[i]}</th>`).join("")}<th>ملاحظات</th></tr></thead>
  <tbody>${B.rows.map(w=>`<tr class="${w.kind}"><td>${esc(fmt(w.k,{day:"numeric",month:"short"}))}</td><td>${w.f>=0?esc(rt(S,w.f,w.to)):"—"}</td><td class="n">${w.pg?nf(w.pg):""}</td>${cols.map(i=>`<td>${esc(sessTxt(S,w.ss[i]))}</td>`).join("")}<td>${esc(w.notes.join(" · "))}</td></tr>`).join("")}</tbody></table></div>
  ${saveHTML()}
  <button class="go full mt14" id="pPdf">تصدير الخطة PDF</button>
  <p class="mini" style="margin-top:6px">تُفتح نافذة الطباعة: اختر «حفظ كـ PDF». الصفحة أفقية A4.</p>`}

function saveHTML(){if(!H.students.length)return "";const t=H.students.find(s=>s.id===toSid);
  const lab=!t?"اعتماد الخطة":t.plan?(t.id===editSid?"حفظ التعديلات":"استبدال خطته الحالية"):"اعتماد الخطة";
  return `<div class="psave mt14"><div class="lbl">ربط الخطة بطالب لمتابعتها في التقارير</div><div class="mvrow"><select id="pTo"><option value="">اختر الطالب…</option>${H.students.map(s=>`<option value="${esc(s.id)}"${s.id===toSid?" selected":""}>${esc(s.name)}${s.num?" — رقم "+esc(s.num):""}${s.plan?" · لديه خطة":""}</option>`).join("")}</select><button class="go" id="pSave" style="padding:0 18px;min-height:46px;font-size:15px"${t?"":" disabled"}>${lab}</button></div>${t&&t.plan&&t.id!==editSid?'<span class="mini" style="text-align:start;color:var(--bad)">لهذا الطالب خطة معتمدة وستُستبدل.</span>':""}</div>`}
async function savePlan(){const t=H.students.find(s=>s.id===toSid);if(!t||!res)return;
  const plan={...pick(P),name:P.name||t.name,t:Date.now(),end:res.r.end||""};
  try{await H.db.doc("students/"+t.id).update({plan,hid:t.hid});editSid=selSid=t.id;an=null;rule=null;src="halaqa";delSure=false;t.plan=plan;
    curRecs=curRecs&&curRecs.id===t.id?curRecs:null;toast("اعتُمدت الخطة لـ "+t.name);formFill();calc();
    if(!curRecs)H.db.collection("recs").where("sid","==",t.id).get().then(q=>{curRecs={id:t.id,rs:q.docs.map(x=>x.data())};rAn()}).catch(()=>{})}
  catch(x){toast("تعذّر الحفظ — هل هذه حلقتك؟")}}
async function delPlan(){const t=H.students.find(s=>s.id===editSid);if(!t)return;
  if(!delSure){delSure=true;rAn();return}
  try{await H.db.doc("students/"+t.id).update({plan:null,hid:t.hid});t.plan=null;editSid=null;delSure=false;an=null;toast("حُذفت خطة "+t.name);formFill();calc()}
  catch(x){toast("تعذّر الحذف")}}

/* ——— ملف PDF (عبر الطباعة لضمان تشكيل العربية) ——— */
function printPlan(){if(!res)return;const {r,B,wk}=res,S=r.S;
  const cols=P.cls.map((v,i)=>v?i:-1).filter(i=>i>=0),total=S.cum[r.gI]-S.cum[r.p0];
  const late=r.end&&P.deadline?Math.round((new Date(r.end)-new Date(P.deadline))/864e5):0;
  const t=(H.teachers()[H.hid]||{}).name,nm=P.name||(an&&an.name)||"",num=an&&an.num;
  const memDays=WD.filter((_,i)=>P.mem[i]),off=WD.filter((_,i)=>!P.mem[i]);
  const ms=r.ev.filter(e=>e.k==="juz");
  const cell=(l,v)=>`<div><small>${l}</small><b>${v}</b></div>`;
  $("#planPrint").innerHTML=`<div class="pp-h"><img src="/assets/logo-brown.png" alt="" class="pp-logo">
    <div class="pp-t"><small>خطة الحفظ</small><h1>${esc(nm||"خطة حفظ")}</h1><p>${[num?"رقم "+esc(num):"",t?"حلقة "+esc(t):"",(P.dir==="up"?"يحفظ من البقرة":"يحفظ من الناس")].filter(Boolean).join(" · ")}</p></div>
    <div class="pp-d">أُعدّت في ${esc(dL(today,{day:"numeric",month:"long",year:"numeric"}))}</div></div>
  <div class="pp-s">${cell("البداية",esc(rt(S,r.p0,r.p0+1))+"<br><span>"+esc(dL(P.start,{day:"numeric",month:"long",year:"numeric"}))+"</span>")}
    ${cell("الهدف",pgT(total)+" (≈ "+jzT(total/JPG)+")<br><span>حتى "+esc(rt(S,r.gI-1,r.gI))+"</span>")}
    ${cell("المقدار",nf(wk)+" صفحة أسبوعياً<br><span>≈ "+nf(wk/memDays.length)+" صفحة يومياً</span>")}
    ${cell("الأيام","الحفظ: "+(off.length?"كل الأيام عدا "+off.join(" و"):"كل الأيام")+"<br><span>الحصص: "+WD.filter((_,i)=>P.cls[i]).join("، ")+"</span>")}
    ${cell("الإنجاز المتوقع",(r.end?esc(dL(r.end,{day:"numeric",month:"long",year:"numeric"})):"—")+(P.deadline?`<br><span class="${late>0?"bad":""}">الموعد: ${esc(dL(P.deadline,{day:"numeric",month:"long",year:"numeric"}))}${late>0?" (متأخر)":""}</span>`:""))}
    ${cell("هوامش المراجعة",P.bJ||P.bL?[P.bJ?dyT(+P.bJ)+" بعد كل جزء":"",P.bL?dyT(+P.bL)+" بعد كل مستوى":""].filter(Boolean).join("<br><span>")+(P.bJ&&P.bL?"</span>":""):"بدون")}</div>
  ${P.note?`<p class="pp-n">بُني المقدار على سجل الطالب: ${esc(P.note)}.</p>`:""}
  <p class="pp-n">يحفظ الطالب مقدار كل يوم في البيت، ويُسمّع في كل حصة ما حفظه منذ الحصة السابقة. لا حفظ جديد في أيام هوامش المراجعة والإجازات.</p>
  ${ms.length?`<div class="pp-m"><b>محطات:</b> ${ms.map(e=>`<span>الجزء ${e.n} · ${esc(fmt(e.d,{day:"numeric",month:"short"}))}</span>`).join("")}</div>`:""}
  <table class="pp-tb"><colgroup><col style="width:3%"><col style="width:11%"><col style="width:15%"><col style="width:5.5%">${cols.map(()=>`<col>`).join("")}<col style="width:15%"></colgroup><thead><tr><th>#</th><th>الأسبوع</th><th>الحفظ الجديد</th><th>صفحات</th>${cols.map(i=>`<th>تسميع ${WD[i]}</th>`).join("")}<th>ملاحظات</th></tr></thead>
  <tbody>${B.rows.map((w,i)=>`<tr class="${w.kind}"><td class="c">${i+1}</td><td>${esc(wkR(w.k))}</td><td><b>${w.f>=0?esc(rt(S,w.f,w.to)):"—"}</b></td><td class="c">${w.pg?nf(w.pg):""}</td>${cols.map(i=>`<td>${esc(sessTxt(S,w.ss[i]))}</td>`).join("")}<td>${esc(w.notes.join(" · "))}</td></tr>`).join("")}</tbody></table>
  <div class="pp-f">حَلَقة — حلقات جامع العجلان لتحفيظ القرآن الكريم وعلومه</div>`;
  const old=document.title;document.title="خطة-حفظ-"+(nm||"طالب").replace(/[\\/:*?"<>|.]/g,"").trim();
  const done=()=>{document.title=old;removeEventListener("afterprint",done)};addEventListener("afterprint",done);
  const img=$("#planPrint img");const go=()=>setTimeout(()=>window.print(),50);img.complete?go():(img.onload=img.onerror=go)}

/* ——— الأحداث ——— */
function open(){const b=$("#pBody");if(!b.firstChild){b.innerHTML=formHTML();bind()}formFill();calc();$("#ovP").classList.add("show")}
function bind(){const b=$("#pBody");
  b.addEventListener("click",e=>{const t=e.target.closest("button,[data-src]");if(!t)return;
    if(t.dataset.src){src=t.dataset.src;anErr="";if(src!=="halaqa"){editSid=null;selSid=""}if(src==="manual"){an=null;rule=null;P.pre=0}formFill();calc();return}
    if(t.dataset.seg){P[t.dataset.seg]=t.dataset.v;
      if(t.dataset.seg==="paceU"){const mc=memCount()||7;P.pace=r1(t.dataset.v==="day"?weekly()/mc:+P.pace*mc)}
      formFill();calc();return}
    if(t.dataset.p){const k=t.dataset.p,i=+t.dataset.v;P[k]=[...P[k]];P[k][i]=P[k][i]?0:1;persist();formFill();calc();return}
    if(t.dataset.hdel){P.hol.splice(+t.dataset.hdel,1);persist();formFill();calc();return}
    if(t.id==="hAdd"){const a=$("#hA").value,z=$("#hB").value||a;if(!a){toast("اختر تاريخ البداية");return}
      P.hol.push({a:a<z?a:z,b:a<z?z:a,n:$("#hN").value.trim()||"إجازة"});P.hol.sort((x,y)=>x.a<y.a?-1:1);persist();$("#hA").value=$("#hB").value=$("#hN").value="";formFill();calc();return}
    if(t.id==="pXbtn"){$("#pXf").click();return}
    if(t.id==="pNeed"&&res&&res.need&&res.need!==Infinity){P.pace=P.paceU==="day"?r1(res.need/memCount()):res.need;formFill();calc();return}
    if(t.id==="pPdf")printPlan();
    if(t.id==="pSave")savePlan();
    if(t.dataset.pa==="del")delPlan();
    if(t.dataset.pa==="new"&&editSid){delSure=false;fromHalaqa(editSid,true)}
    if(t.dataset.pa==="back"&&editSid){fromHalaqa(editSid)}});
  b.addEventListener("change",e=>{const t=e.target;
    if(t.id==="pStu"){if(t.value)fromHalaqa(t.value);else{selSid="";editSid=null;an=null;rAn()}return}
    if(t.id==="pTo"){toSid=t.value;calc();return}
    if(t.id==="pXf"){const f=t.files[0];if(f)fromExcel(f);t.value="";return}
    if(t.dataset.f==="sS"){P.sS=+t.value;P.sA=1;formFill();calc()}});
  b.addEventListener("input",e=>{const t=e.target,k=t.dataset.f;if(!k||k==="sS")return;
    const nums=["sA","goalN","pace","bJ","bL","pre"];P[k]=nums.includes(k)?(t.value===""?"":+t.value):t.value;
    if(k==="dir"||k==="sA")$("#pSAm").textContent="آياتها "+SA[P.sS-1];
    if(k==="bJ"||k==="bL")persist();calc()})}
$("#planB").onclick=()=>{if(!H.db){toast("افتح الحلقة أولاً");return}open()};
})();
