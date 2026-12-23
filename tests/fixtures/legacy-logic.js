// نسخة من المنطق كما كان في public/index.html و public/plan.js قبل إعادة التصميم. مرجع للاختبار فقط، لا تُعدَّل
(()=>{
const SN="الفاتحة البقرة آل_عمران النساء المائدة الأنعام الأعراف الأنفال التوبة يونس هود يوسف الرعد إبراهيم الحجر النحل الإسراء الكهف مريم طه الأنبياء الحج المؤمنون النور الفرقان الشعراء النمل القصص العنكبوت الروم لقمان السجدة الأحزاب سبأ فاطر يس الصافات ص الزمر غافر فصلت الشورى الزخرف الدخان الجاثية الأحقاف محمد الفتح الحجرات ق الذاريات الطور النجم القمر الرحمن الواقعة الحديد المجادلة الحشر الممتحنة الصف الجمعة المنافقون التغابن الطلاق التحريم الملك القلم الحاقة المعارج نوح الجن المزمل المدثر القيامة الإنسان المرسلات النبأ النازعات عبس التكوير الانفطار المطففين الانشقاق البروج الطارق الأعلى الغاشية الفجر البلد الشمس الليل الضحى الشرح التين العلق القدر البينة الزلزلة العاديات القارعة التكاثر العصر الهمزة الفيل قريش الماعون الكوثر الكافرون النصر المسد الإخلاص الفلق الناس".split(" ").map(s=>s.replace("_"," "));
const SA=[7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
const PARTS=[[1,"البقرة",1,2,2],[4,"آل عمران",1,3,3],[5,"النساء",1,4,4],[6,"المائدة",2,5,5],[7,"الأنعام",2,6,6],[8,"الأعراف",2,7,7],[10,"الأنفال والتوبة",2,8,9],[11,"يونس",3,10,10],[12,"هود",3,11,11],[13,"يوسف الرعد إبراهيم",3,12,14],[14,"الحجر النحل",3,15,16],[15,"الإسراء الكهف",3,17,18],[16,"مريم طه",4,19,20],[17,"الأنبياء الحج",4,21,22],[18,"المؤمنون النور",4,23,24],[19,"الفرقان الشعراء",4,25,26],[20,"النمل القصص",4,27,28],[21,"العنكبوت الروم لقمان السجدة",5,29,32],[22,"الأحزاب سبأ فاطر",5,33,35],[23,"يس الصافات ص",5,36,38],[24,"الزمر غافر فصلت",5,39,41],[25,"الشورى الزخرف الدخان الجاثية",5,42,45],[26,"الأحقاف إلى ق",6,46,50],[27,"الذاريات إلى الحديد",6,51,57],[28,"المجادلة إلى التحريم",6,58,66],[29,"الملك إلى المرسلات",6,67,77],[30,"النبأ إلى الناس",6,78,114]];
const TW=["","الأول","الثاني","الثالث","الرابع","الخامس","السادس"];
const LV=l=>PARTS.filter(p=>p[2]===7-l);/* المستوى 1 = أجزاء 26–30 ... المستوى 6 = 1،4،5 */
const LN=["","الأحقاف إلى الناس","العنكبوت إلى الجاثية","مريم إلى القصص","يونس إلى الكهف","المائدة إلى التوبة","البقرة إلى النساء"];
const LT=[1,2,3,4,5,6].map(l=>[100+l,LN[l],0]);
const pn=j=>{if(j>100)return "اختبار مستوى ("+LN[j-100]+")";const p=PARTS.find(x=>x[0]==j);return "الجزء "+j+(p?" ("+p[1]+")":"")};
const ATT=["حاضر","غائب","عن بعد"],AWAY=["غائب"];
// "عن بعد" يُعامل كالحضور (يُسجّل له إنجاز ويُحسب حاضراً). "مستأذن" قيمة قديمة تُعامل كـ "عن بعد"
const REM=a=>a==="عن بعد"||a==="مستأذن",attL=a=>a==="مستأذن"?"عن بعد":a;
const ATTX=ATT;
const GR=["ممتاز","جيد جداً","جيد","مقبول","يعاد"],GV={"ممتاز":5,"جيد جداً":4,"جيد":3,"مقبول":2,"يعاد":1};
/* الاختبار الرسمي: الدرجة من 100، النجاح من 60. j = رقم الجزء حسب تقسيم الحلقة (PARTS) أو 100+المستوى لاختبار المستوى.
   تُحوَّل الدرجة لسلّم التقييم (1–5) بخط متصل: 60 = 2 (مقبول) و100 = 5، وما تحت 60 بين 1 و2.
   فتقع 70 في «جيد» و80 في «جيد جداً» و90 فأعلى في «ممتاز» بعد التقريب، مع بقاء الفرق بين 92 و99 */
const EX_MAX=100,EX_PASS=60;
const exG=sc=>sc>=EX_PASS?2+(sc-EX_PASS)*3/(EX_MAX-EX_PASS):1+sc/EX_PASS;
const exL=e=>Array.isArray(e.ex)&&!AWAY.includes(e.att)?e.ex:[];
const exN=j=>j>100?"اختبار المستوى ("+LN[j-100]+")":"اختبار "+pn(j);
const exT=x=>exN(x.j)+": "+x.sc+"/"+EX_MAX+" "+(x.ok?"ناجح":"راسب");
const hasWork=e=>!!(e.surah||e.rFrom||(e.juzs&&e.juzs.length)||exL(e).length);
const ymd=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const addD=(s,n)=>{const d=new Date(s+"T12:00");d.setDate(d.getDate()+n);return ymd(d)};
const fmt=(s,o)=>new Date(s+"T12:00").toLocaleDateString("ar",o||{weekday:"long",day:"numeric",month:"long"});
const weekStart=s=>addD(s,-new Date(s+"T12:00").getDay());
const esc=v=>String(v);
const jr=j=>{const p=PARTS.find(x=>x[0]==j)||[0,"",0,1,114];return [p[3],p[4]]};
const lr=l=>{const ps=LV(l);return [Math.min(...ps.map(p=>p[3])),Math.max(...ps.map(p=>p[4]))]};
const MODE={hifz:"حفظ",juz:"مراجعة جزء",level:"مراجعة مستوى"};
const cnt=(a,x,b,y)=>{if(a===b)return y-x+1;let n=SA[a-1]-x+1+y;for(let i=Math.min(a,b)+1;i<Math.max(a,b);i++)n+=SA[i-1];return n};
const PS=[1,8,13,24,32,37,45,56,65,69,77,84,91,96,101,109,113,120,127,134,142,149,153,161,171,177,184,189,194,198,204,210,218,223,227,232,238,241,245,253,256,260,264,267,272,277,282,289,290,294,303,309,316,323,331,339,346,355,364,371,377,385,394,402,409,415,426,434,442,447,451,459,467,474,480,488,494,500,505,508,513,517,520,527,531,538,545,553,559,568,573,580,585,588,595,599,607,615,621,628,634,641,648,656,664,669,672,675,679,683,687,693,701,706,711,715,720,727,734,740,746,752,759,765,773,778,783,790,798,808,817,825,834,842,849,858,863,871,880,884,891,900,908,914,921,927,932,936,941,947,955,966,977,985,992,998,1006,1012,1022,1028,1036,1042,1050,1059,1075,1085,1092,1098,1104,1110,1114,1118,1125,1133,1142,1150,1161,1169,1177,1186,1194,1201,1206,1213,1222,1230,1236,1242,1249,1256,1262,1267,1272,1276,1283,1290,1297,1304,1308,1315,1322,1329,1335,1342,1347,1353,1358,1365,1371,1379,1385,1390,1398,1407,1418,1426,1435,1443,1453,1462,1471,1479,1486,1493,1502,1511,1519,1527,1536,1545,1555,1562,1571,1582,1591,1601,1611,1619,1627,1634,1640,1649,1660,1666,1675,1683,1692,1700,1708,1713,1721,1726,1736,1742,1750,1756,1761,1769,1775,1784,1793,1803,1818,1834,1854,1873,1893,1908,1916,1928,1936,1944,1956,1966,1974,1981,1989,1995,2004,2012,2020,2030,2037,2047,2057,2068,2079,2088,2096,2105,2116,2126,2134,2145,2156,2161,2168,2175,2186,2194,2202,2215,2224,2238,2251,2262,2276,2289,2302,2315,2327,2346,2361,2386,2400,2413,2425,2436,2447,2462,2474,2484,2494,2508,2519,2528,2541,2556,2565,2574,2585,2596,2601,2611,2619,2626,2634,2642,2651,2660,2668,2674,2691,2701,2716,2733,2748,2763,2778,2792,2802,2812,2819,2823,2828,2835,2845,2850,2853,2858,2867,2876,2888,2899,2911,2923,2933,2952,2972,2993,3016,3044,3069,3092,3116,3139,3160,3173,3182,3195,3204,3215,3223,3236,3248,3258,3266,3274,3281,3288,3296,3303,3312,3323,3330,3337,3347,3355,3364,3371,3379,3386,3393,3404,3415,3425,3434,3442,3451,3460,3470,3481,3489,3498,3504,3515,3524,3534,3540,3549,3556,3564,3569,3577,3584,3588,3596,3607,3614,3621,3629,3638,3646,3655,3664,3672,3679,3691,3699,3705,3718,3733,3746,3760,3776,3789,3813,3840,3865,3891,3915,3942,3971,3987,3997,4013,4032,4054,4064,4069,4080,4090,4099,4106,4115,4126,4133,4141,4150,4159,4167,4174,4183,4192,4200,4211,4219,4230,4239,4248,4257,4265,4273,4283,4288,4295,4304,4317,4324,4336,4348,4359,4373,4386,4399,4415,4433,4454,4474,4487,4496,4506,4516,4525,4531,4539,4546,4557,4565,4575,4584,4593,4599,4607,4612,4617,4624,4631,4646,4666,4682,4706,4727,4750,4767,4785,4811,4829,4853,4874,4896,4918,4942,4969,4996,5030,5056,5079,5087,5094,5100,5105,5111,5116,5126,5130,5136,5143,5151,5156,5162,5169,5178,5186,5193,5200,5209,5218,5223,5230,5237,5242,5254,5268,5287,5314,5332,5358,5386,5415,5430,5448,5461,5476,5495,5513,5543,5571,5597,5617,5642,5673,5703,5728,5759,5801,5830,5855,5883,5910,5932,5964,5994,6017,6044,6073,6099,6126,6138,6156,6177,6194,6208,6222,6237];
const SO=SA.reduce((o,n,i)=>(o.push(o[i]+n),o),[0]);
const CW=(()=>{const w=new Float64Array(6237);for(let p=0;p<604;p++)for(let i=PS[p];i<PS[p+1];i++)w[i]=w[i-1]+1/(PS[p+1]-PS[p]);return w})();
const seg=(s,x,y)=>CW[SO[s-1]+y]-CW[SO[s-1]+x-1];
const spg=(a,x,b,y)=>{if(a===b)return seg(a,x,y);let n=seg(a,x,SA[a-1])+seg(b,1,y);for(let i=Math.min(a,b)+1;i<Math.max(a,b);i++)n+=seg(i,1,SA[i-1]);return n};
const r1=v=>Math.round(v*10)/10;
const rng=e=>{const b=e.surah2||e.surah;return b===e.surah?`${SN[e.surah-1]} ${e.from}–${e.to}`:`${SN[e.surah-1]} ${e.from} – ${SN[b-1]} ${e.to}`};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const gvEx=e=>exL(e).map(x=>exG(x.sc));
const gvAll=e=>{const v=[e.gNew,e.gRev].filter(Boolean);return [...(v.length?v:[e.grade]).map(g=>GV[g]).filter(Boolean),...gvEx(e)]};
const gvNew=e=>GV[e.gNew||(!e.gRev&&e.surah?e.grade:"")];
const gvRev=e=>GV[e.gRev||(!e.gNew&&!e.surah?e.grade:"")];
function recCols(e){const away=AWAY.includes(e.att),none=(e.att==="حاضر"||REM(e.att))&&!hasWork(e);
  return [MODE[e.mode]||"حفظ",none?attL(e.att)+" - بدون إنجاز":attL(e.att),e.surah&&!away?rng(e):"",
    e.juzs&&!away?"اختبار تجريبي: "+e.juzs.map(pn).join("، "):(e.rFrom&&!away?(e.mode==="juz"&&e.juz?"سرد "+pn(e.juz)+": ":e.mode==="level"&&e.lvl?"سرد مستوى ("+LN[e.lvl]+"): ":"")+SN[e.rFrom-1]+" – "+SN[e.rTo-1]:""),
    e.gNew||(!e.gRev&&e.surah?e.grade||"":""),e.gRev||(!e.gNew&&!e.surah?e.grade||"":""),exL(e).map(exT).join("، "),e.note||""]}
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const avgTxt=a=>a.length?GR[5-Math.round(mean(a))]+" ("+mean(a).toFixed(1)+")":"";
/* المتوسط العام الموزون: متوسط كل عامل على حدة، ثم يُجمع بالأوزان. العامل الذي ليس له تقييمات يُستبعد وتُوزَّع نسبته على الباقي.
   الأوزان يضبطها المشرف من «إدارة الحلقات» وتُحفظ في meta/weights */
const WT0={ex:50,nw:25,rv:25},WK={ex:"اختبارات الأجزاء والمستويات",nw:"تقييم الحفظ اليومي",rv:"تقييم المراجعة اليومية"};
let WT={...WT0};
const gNew=()=>({nw:[],rv:[],ex:[]});
const gAdd=(G,e)=>{const n=gvNew(e),r=gvRev(e);if(n)G.nw.push(n);if(r)G.rv.push(r);G.ex.push(...gvEx(e));return G};
const gOf=rs=>rs.reduce((G,e)=>AWAY.includes(e.att)?G:gAdd(G,e),gNew());
const gN=G=>G.nw.length+G.rv.length+G.ex.length;
/* need=true: المتوسط العام التراكمي للطالب لا يُعطى حتى يُسجَّل له اختبار رسمي (ما دام للاختبارات وزن)،
   حتى لا يتقدّم في الترتيب بتقييمات يومية فقط. التقارير الدورية تبقى على تقييمات الفترة */
const wPend=G=>WT.ex>0&&!G.ex.length&&gN(G)>0;
const wAvg=(G,need)=>{if(need&&wPend(G))return 0;let t=0,w=0;for(const k in WT0)if(G[k].length&&WT[k]>0){t+=WT[k]*mean(G[k]);w+=WT[k]}return w?t/w:0};
const wTxt=(G,d=1,need)=>{const v=wAvg(G,need);if(!v&&need&&wPend(G))return "بانتظار اختبار";return v?GR[5-Math.round(v)]+" ("+v.toFixed(d)+")":""};
function summary(e){const t=(REM(e.att)?"عن بعد · ":"")+summary0(e);return e.note?t+" · ملاحظة: "+e.note:t}
function summary0(e){
  if(AWAY.includes(e.att))return attL(e.att);
  if(!hasWork(e))return "حضر بدون إنجاز";
  const p=exL(e).map(exT);
  if(e.rtype==="test"&&e.juzs&&e.juzs.length){p.push("اختبار تجريبي: "+e.juzs.map(pn).join("، ")+((e.gRev||e.grade)?" · "+(e.gRev||e.grade):""));return p.join(" · ")}if(e.mode==="hifz"&&e.surah)p.push(rng(e)+(e.gNew?" ("+e.gNew+")":""));
  if(e.mode==="juz"&&e.rFrom)p.push(pn(e.juz));
  if(e.mode==="level"&&e.rFrom)p.push("سرد مستوى ("+LN[e.lvl]+")");
  if(e.rFrom)p.push("مراجعة "+SN[e.rFrom-1]+(e.rTo!==e.rFrom?"–"+SN[e.rTo-1]:"")+(e.gRev?" ("+e.gRev+")":""));
  if(e.grade&&!e.gNew&&!e.gRev)p.push(e.grade);return p.join(" · ");
}
const sDir=s=>s.dir==="up"?"up":"down";
function cov(s,rs){const up=sDir(s)==="up",mx={};
  const add=(su,ay)=>{if(su>=1&&su<=114)mx[su]=Math.max(mx[su]||0,Math.min(ay,SA[su-1]))};
  (rs||[]).forEach(e=>{if(!e.surah||AWAY.includes(e.att))return;const a=e.surah,b=e.surah2||e.surah;
    if(a===b)add(a,e.to);else{add(a,SA[a-1]);add(b,e.to);for(let i=Math.min(a,b)+1;i<Math.max(a,b);i++)add(i,SA[i-1])}});
  const L=s.last||{};if(L.surah&&L.to)add(L.surah,L.to);
  const ks=Object.keys(mx).map(Number);if(!ks.length)return 0;
  const t=up?Math.max(...ks):Math.min(...ks);
  return r1((up?CW[SO[t-1]]:604-CW[SO[t]])+seg(t,1,mx[t]))}
function wkStats(rs){if(!rs.length)return null;const W={};
  rs.forEach(e=>{const k=weekStart(e.date),w=W[k]=W[k]||{k,pres:0,abs:0,hz:0,pg:0,ay:0,rev:0,G:gNew()};
    if(AWAY.includes(e.att)){w.abs++;return}
    if(e.att==="حاضر"||REM(e.att))w.pres++;
    if(e.surah){const b=e.surah2||e.surah;w.pg+=spg(e.surah,e.from,b,e.to);w.ay+=cnt(e.surah,e.from,b,e.to);w.hz++}
    if(e.rFrom||(e.juzs&&e.juzs.length))w.rev++;
    gAdd(w.G,e)});
  const a=weekStart(rs[rs.length-1].date),z=weekStart(rs[0].date),L=[];
  for(let k=a;k<=z;k=addD(k,7))L.push(W[k]||{k,pres:0,abs:0,hz:0,pg:0,ay:0,rev:0,G:gNew()});
  const sum=f=>L.reduce((x,w)=>x+w[f],0),pg=sum("pg"),ay=sum("ay"),hz=sum("hz"),pres=sum("pres"),abs=sum("abs"),n=L.length;
  const cur=weekStart(ymd(new Date())),n4=Math.max(1,Math.min(4,Math.round((new Date(cur)-new Date(a))/6048e5)+1));
  let pg4=0;for(let i=0;i<n4;i++)pg4+=(W[addD(cur,-7*i)]||{pg:0}).pg;
  const best=L.reduce((b,w)=>w.pg>b.pg?w:b,L[0]);
  return {L,n,act:L.filter(w=>w.pres).length,pg,avg:pg/n,avgAy:ay/n,per:hz?pg/hz:0,avg4:pg4/n4,n4,best:best.pg?best:null,rate:pres+abs?pres/(pres+abs):0}}
function exStats(rs){const at=[],last={},n={};
  [...rs].sort((a,b)=>a.date<b.date?-1:1).forEach(e=>exL(e).forEach(x=>{n[x.j]=(n[x.j]||0)+1;const a={...x,date:e.date,try:n[x.j]};at.push(a);last[x.j]=a}));
  const L=Object.values(last).sort((a,b)=>a.j-b.j),pass=L.filter(x=>x.ok),fail=L.filter(x=>!x.ok);
  return {at,pass,fail,avg:at.length?mean(at.map(x=>x.sc)):0}}
const PLAN=(()=>{const H={PARTS,AWAY,GR,teachers:()=>({})};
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
const today=ymd(new Date());
const D0={dir:"down",sS:114,sA:1,name:"",start:addD(today,1),goalN:5,goalU:"juz",deadline:addD(today,366),pace:5,paceU:"week",
  mem:[1,1,1,1,1,1,1],cls:[1,0,1,1,0,0,0],hol:[],bJ:7,bL:14,pre:0,note:""};
const PK=Object.keys(D0);
const pick=o=>{const x={};PK.forEach(k=>{if(o[k]!==undefined)x[k]=o[k]});return x};
let P={...D0};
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
return {planStatus,simulate:p=>{P={...D0,...p};return simulate(weekly())},needPace:p=>{P={...D0,...p};return needPace()}}})();

return {cov,summary,recCols,spg,cnt,wAvg,gOf,wkStats,exStats,...PLAN}})()
