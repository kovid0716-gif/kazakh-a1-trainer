const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ABC='ABCDE';
const word=(n,a,b,c)=>{const x=n%100,y=n%10;return n+' '+(x>10&&x<15?c:y===1?a:y>1&&y<5?b:c)};

// res: n -> ok | bad | fixed;  err: n -> {c: wrong option};  ses: current run of questions
// Every subject keeps its own progress under its own key
const SUBS={
kz:{D:KZ,R:KR,key:'kz-a1-test-v1',tab:'Қазақ тілі А1',lang:'kk',h1:'Тест по казахскому, уровень А1',of:'по казахскому',
 lead:'400 вопросов с разбором. Отвечайте и сразу читайте разбор на русском. Неверные ответы попадают в работу над ошибками. Непонятно слово или правило — спросите чат-бота внизу экрана.',
 rules:'Правила',dict:'Словарь',rule:'правило',Rule:'Правило',rulesLead:'Короткие таблицы по каждой теме теста.',how:'Как решать',howTo:'Как решать такие вопросы',
 shuffle:'В исходном тесте правильный ответ часто стоит под одной и той же буквой много раз подряд. Выключите, если нужен исходный порядок.'},
hi:{D:HI,R:HR,key:'kz-a1-history-v1',tab:'История',lang:'ru',h1:'История: подготовка к экзамену',of:'по истории',
 lead:HI.length+' вопросов по шпаргалке: от Ботая до независимости. После каждого ответа — разбор. Неверные ответы попадают в работу над ошибками. Забыли дату или имя — спросите чат-бота внизу экрана.',
 rules:'Конспект',dict:'Даты',rule:'конспект',Rule:'Конспект',rulesLead:'Вся шпаргалка по темам. Прочитайте тему и сразу решите вопросы по ней.',how:'Что запомнить',howTo:'Что запомнить по теме',
 shuffle:'Если выключить, варианты всегда стоят в одном и том же порядке.'}};
let SUB,L,D,N,R,TOP,IDS,KEY,S,W=null;
function use(k){
 SUB=k;L=SUBS[k];D=L.D;R=L.R;KEY=L.key;N=new Map(D.map(d=>[d.n,d]));TOP=Object.keys(R);IDS=D.map(d=>d.n);W=null;
 S={res:{},err:{},shuffle:true,tr:false,ses:null,exam:null,exams:[],noTimer:false};
 try{const o=JSON.parse(localStorage.getItem(KEY));if(o&&typeof o==='object')S={...S,...o}}catch(e){}
}
use((()=>{try{return localStorage.getItem('kz-a1-subject')==='hi'?'hi':'kz'}catch(e){return'kz'}})());
function switchTo(k){
 if(k!==SUB){use(k);ui={};bot.n=0;IX=null;WB=null;try{localStorage.setItem('kz-a1-subject',k)}catch(e){}}
 go('home');
}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const keeps=(()=>{try{localStorage.setItem(KEY+'-t','1');const r=localStorage.getItem(KEY+'-t')==='1';localStorage.removeItem(KEY+'-t');return r}catch(e){return false}})();

const isRu=s=>!/[әғқңөұүһі]/i.test(s);
const ruOpts=d=>SUB==='hi'||!d.ot&&(d.r==='vocab'||d.r==='sent');
const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const errs=()=>Object.keys(S.err).map(Number).sort((a,b)=>a-b);
const count=k=>Object.values(S.res).filter(x=>x===k).length;
const app=$('#app');
let ui={},still=false;

function start(title,list,kind,i=0){S.ses={title,list,kind,i,got:{},perm:{}};save();ui={};still=true;go('quiz')}
function go(v){if(location.hash==='#'+v){render();scrollTo(0,0)}else location.hash=v}
const view=()=>location.hash.slice(1)||'home';
addEventListener('hashchange',()=>{ui={};render();scrollTo(0,0)});

function head(v){
 const n=errs().length;
 document.title=L.h1;
 $('.subs').innerHTML=Object.entries(SUBS).map(([k,x])=>`<button class="brand" data-sub="${k}" lang="${x.lang}" aria-pressed="${k===SUB}">${x.tab}</button>`).join('');
 $('nav').innerHTML=[['home','Главная'],['errors','Ошибки'+(n?` <span class="cnt">${n}</span>`:'')],['rules',L.rules],['dict',L.dict]]
  .map(([k,t])=>`<button data-go="${k}"${v===k?' aria-current="page"':''}>${t}</button>`).join('');
}
function render(){const v=view();head(v);({home,quiz,result,errors,rules,dict,exam}[v]||home)();botChips()}

function qText(d){
 if(!d.q)return`<p class="ins solo" lang="${L.lang}">${esc(d.i)}</p>`;
 let q=esc(d.q);
 if(d.u)q=q.replace(d.u,m=>`<u>${m}</u>`);
 return`<p class="ins" lang="kk">${esc(d.i)}</p><p class="ask" lang="${isRu(d.q)?'ru':'kk'}">${q}</p>`;
}
const li=a=>a.map(x=>`<li>${x}</li>`).join('');

function home(){
 const all=Object.keys(S.res).length,e=errs().length,next=D.find(d=>!S.res[d.n]);
 const s=S.ses,live=s&&Object.keys(s.got).length&&s.list.some(n=>!(n in s.got));
 const lab={ok:'верно',bad:'ошибка',fixed:'исправлено'};
 app.innerHTML=`<section class="sheet home"><div><h1>${L.h1}</h1>
 <p class="lead">${L.lead}</p>
 ${keeps?'':'<p class="note warn">Этот браузер не сохраняет прогресс. Пока вкладка открыта, всё работает, но после закрытия ответы и ошибки сотрутся. Чтобы они сохранялись, откройте файл в Chrome, Edge или Safari.</p>'}
 <div class="acts">${live?`<button class="btn main" data-a="resume">Продолжить: ${esc(s.title.toLowerCase())}</button>`:''}
 ${next?`<button class="btn${live?'':' main'}" data-a="order">${all?`Решать по порядку с вопроса ${next.n}`:'Начать с первого вопроса'}</button>`:`<button class="btn${live?'':' main'}" data-a="again">Пройти все вопросы ещё раз</button>`}
 <button class="btn" data-a="rand">20 случайных вопросов</button>
 <button class="btn" data-a="exam">${examOn()?'Продолжить экзамен':S.exam&&!S.exam.seen?'Экзамен закончился: посмотреть итог':'Пробный экзамен'}</button>
 <button class="btn" data-a="fix"${e?'':' disabled'}>Работа над ошибками${e?': '+word(e,'вопрос','вопроса','вопросов'):''}</button></div></div>
 <div><div class="map" role="group" aria-label="Карта вопросов. Стрелки переключают клетки">${D.map((d,i)=>{const r=S.res[d.n];return`<button class="${r||''}" data-n="${d.n}" tabindex="${i?-1:0}" title="Вопрос ${d.n}" aria-label="Вопрос ${d.n}${r?', '+lab[r]:''}"></button>`}).join('')}</div>
 <div class="legend"><span><i class="ok"></i>верно ${count('ok')}</span><span><i class="bad"></i>ошибка ${count('bad')}</span><span><i class="fixed"></i>исправлено ${count('fixed')}</span><span>решено ${all} из ${D.length}</span></div>
 <form class="jump"><label for="jn">Открыть вопрос №</label><input id="jn" type="number" min="1" max="${D.length}" inputmode="numeric" required><button class="btn">Открыть</button></form></div></section>
 <section class="sheet sec"><h2>По темам</h2><div class="topics">${TOP.map(k=>{const l=D.filter(d=>d.r===k),done=l.filter(d=>S.res[d.n]).length,b=l.filter(d=>S.err[d.n]).length;
  return`<button data-topic="${k}"><b>${R[k].name}</b>${b?`<span class="bad">${word(b,'ошибка','ошибки','ошибок')}</span>`:''}<span>${done} из ${l.length}</span></button>`}).join('')}</div></section>
 <section class="sheet sec"><h2>Настройки</h2><div class="sets">
 ${SUB==='hi'?'':`<label><input type="checkbox" data-set="tr"${S.tr?' checked':''}><span>Всегда показывать перевод вопроса<small>Если выключено, перевод открывается кнопкой в помощнике.</small></span></label>`}
 <label><input type="checkbox" data-set="shuffle"${S.shuffle?' checked':''}><span>Перемешивать варианты ответов<small>${L.shuffle}</small></span></label>
 <div><button class="link" data-a="reset">Стереть весь прогресс ${L.of}</button></div></div></section>${appBox()}`;
}

// Inside the Android app window.KzApp is the bridge to its updater
// After the first release: https://github.com/kovid0716-gif/kazakh-a1-trainer/releases/latest/download/kazakh-a1.apk
const APK='';
function appBox(){
 if(!window.KzApp&&!APK)return'';
 return`<section class="sheet sec">${window.KzApp
  ?`<h2>Приложение</h2><p class="lead2">Версия ${esc(KzApp.version())}. Новые вопросы загружаются сами, когда есть интернет.</p><button class="btn" data-a="update">Проверить обновления</button>`
  :`<h2>Приложение для Android</h2><p class="lead2">Работает без интернета и само загружает новые вопросы. Прогресс в приложении отдельный, ответы с сайта туда не переходят.</p><a class="btn" href="${APK}">Скачать приложение</a>`}</section>`;
}

function quiz(){
 const s=S.ses;
 if(!s){go('home');return}
 const n=s.list[s.i],d=N.get(n);
 if(!s.perm[n]){s.perm[n]=S.shuffle?mix([0,1,2,3,4]):[0,1,2,3,4];save()}
 const g=s.got[n],done=g!==undefined,ok=done&&g===d.a,cut=ui.cut||[],ru=ruOpts(d);
 const all=Object.entries(s.got),right=all.filter(([k,c])=>N.get(+k).a===c).length;
 const last=s.list.every(x=>x in s.got);
 const opts=s.perm[n].map((o,i)=>{
  const good=done&&o===d.a,bad=done&&o===g&&!ok,off=!done&&cut.includes(o);
  const mark=good?'<svg class="tick" viewBox="0 0 34 34" aria-hidden="true"><path pathLength="1" d="M5 19 C9 22 11 25 13 29 C17 18 22 10 30 4"/></svg>'
   :bad?'<svg class="tick x" viewBox="0 0 34 34" aria-hidden="true"><path pathLength="1" d="M7 7 C13 13 20 20 27 27"/><path pathLength="1" d="M27 6 C20 14 14 20 7 28"/></svg>':'';
  const pen=bad?'<svg class="pen" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M0 12 C18 8 30 13 48 10 S80 8 100 11"/></svg>':'';
  const tag=good?`<span class="tag">${ok?'ваш ответ, верно':'правильный ответ'}</span>`:bad?'<span class="tag">ваш ответ</span>':'';
  return`<li>${mark}<button class="opt${good?' good':''}${bad?' wrong':''}${off?' off':''}" data-o="${o}"${done||off?' disabled':''}><span class="l">${ABC[i]}</span><span class="v${ru?' r':''}" lang="${ru?'ru':'kk'}">${esc(d.o[o])}${pen}</span>${tag}${d.ot&&(done||ui.ot)?`<span class="tr">${esc(d.ot[o])}</span>`:''}</button></li>`;
 }).join('');
 app.innerHTML=`<div class="qhead"><span>${esc(s.title)}: ${s.i+1} из ${s.list.length}</span>${all.length?`<span>верно ${right} из ${all.length}</span>`:''}<button class="link sp" data-a="finish">${all.length?'Закончить и посмотреть итог':'Выйти'}</button></div>
 <div class="quiz"><article class="sheet page${still?' still':''}"><div class="num" aria-label="Вопрос номер ${n}">${n}</div>${qText(d)}
 ${d.t&&(done||S.tr||ui.tr)?`<p class="ru">${esc(d.t)}</p>`:''}
 <ul class="opts">${opts}</ul>
 <div id="why" aria-live="polite">${done?why(d,ok):''}</div>
 <div class="go">${s.i?'<button class="btn" data-a="prev">Назад</button>':''}${done?`<button class="btn main" data-a="next">${last?'Показать итог':'Следующий вопрос'}</button>`:'<button class="btn" data-a="skip">Пропустить</button>'}</div></article>
 ${helper(d,done)}</div>`;
 still=true;botChips();
}
function why(d,ok){
 return`<div class="why"><h3 class="${ok?'y':'n'}">${ok?'Верно':'Неверно. Правильный ответ: '+esc(d.o[d.a])}</h3>
 <h4>Разбор</h4><p>${esc(d.e)}</p>${d.note?`<div class="note"><b>Обратите внимание.</b> ${esc(d.note)}</div>`:''}
 <h4>${L.howTo}</h4><ol class="steps">${li(R[d.r].steps)}</ol><button class="link" data-a="rule">Открыть ${L.rule} «${R[d.r].name}»</button></div>`;
}
function helper(d,done){
 const b=(a,t,on,dis)=>`<button class="btn" data-a="${a}" aria-pressed="${!!on}"${dis?' disabled':''}>${t}</button>`,tr=ui.tr||S.tr;
 const rule='<button class="btn" data-a="rule">Открыть '+L.rule+'</button>',topic=`Тема: ${R[d.r].name.toLowerCase()}.`;
 if(done)return`<aside class="sheet help" aria-label="Помощник"><h2>Помощник</h2><div class="hb">${rule}</div><p class="tip">${topic} ${SUB==='hi'?'Разбор уже открыт':'Переводы и разбор уже открыты'} у вопроса. Enter — следующий вопрос.</p></aside>`;
 return`<aside class="sheet help" aria-label="Помощник"><h2>Помощник</h2><div class="hb">
 ${d.t?b('tr',tr?'Скрыть перевод вопроса':'Перевести вопрос',tr):''}
 ${d.ot?b('ot',ui.ot?'Скрыть перевод вариантов':'Перевести варианты',ui.ot):''}
 ${b('hint','Подсказка',ui.hint)}${b('cut','Убрать два неверных',ui.cut,ui.cut)}${b('how',L.how,ui.how)}${rule}</div>
 ${ui.hint?`<div class="hint"><b>Подсказка</b>${esc(d.h)}</div>`:''}
 ${ui.how?`<div class="hint"><b>${L.how}</b><ol class="steps">${li(R[d.r].steps)}</ol></div>`:''}
 <p class="tip">${topic} С клавиатуры: 1–5 — ответ, Enter — дальше.</p></aside>`;
}

function mark(n,o){
 if(o===N.get(n).a){S.res[n]=S.res[n]==='bad'||S.res[n]==='fixed'?'fixed':'ok';delete S.err[n]}
 else{S.res[n]='bad';S.err[n]={c:o}}
}
function answer(o){
 const s=S.ses,n=s.list[s.i],d=N.get(n);
 if(n in s.got)return;
 s.got[n]=o;
 mark(n,o);
 save();still=false;head('quiz');quiz();
 $('[data-a=next]').focus({preventScroll:true});
 const w=$('#why');
 if(w.getBoundingClientRect().top>innerHeight*.6)w.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
}
function move(k){
 const s=S.ses;
 if(k>0&&s.list.every(x=>x in s.got)){go('result');return}
 let i=s.i+k;
 if(i>=s.list.length)i=s.list.findIndex(x=>!(x in s.got));
 s.i=Math.max(0,i);ui={};still=true;save();quiz();scrollTo(0,0);
}

function errItem(n,c){
 const d=N.get(n),tr=i=>d.ot?' ('+esc(d.ot[i])+')':'';
 return`<article class="err">${qText(d)}${d.t?`<p class="ru">${esc(d.t)}</p>`:''}
 <p class="ln">${c===undefined?'Вы не ответили.':`Вы ответили: <s>${esc(d.o[c])}</s>${tr(c)}`}</p><p class="ln">Правильно: <span class="good">${esc(d.o[d.a])}</span>${tr(d.a)}</p>
 <p class="ex">${esc(d.e)}</p>${d.note?`<div class="note">${esc(d.note)}</div>`:''}</article>`;
}
function result(){
 const s=S.ses;
 if(!s){go('home');return}
 const got=Object.entries(s.got).map(([k,c])=>[+k,c]),bad=got.filter(([n,c])=>N.get(n).a!==c);
 app.innerHTML=`<section class="sheet sec"><h2>Верно ${got.length-bad.length} из ${got.length}</h2>
 <p class="lead2">${!got.length?'Вы ещё не ответили ни на один вопрос.':bad.length?'Ниже разобраны ошибки. Прочитайте их и решите эти вопросы ещё раз.':'Ошибок нет. Можно брать следующие вопросы.'}</p>
 <div class="bar">${bad.length?'<button class="btn main" data-a="fixnow">Исправить ошибки</button>':''}<button class="btn${bad.length?'':' main'}" data-a="rand">20 случайных вопросов</button>${s.list.some(n=>!(n in s.got))?'<button class="btn" data-a="resume">Вернуться к вопросам</button>':''}<button class="btn" data-go="home">На главную</button></div>${bad.map(([n,c])=>errItem(n,c)).join('')}</section>`;
}
function errors(){
 const e=errs();
 if(!e.length){app.innerHTML='<section class="sheet sec"><h2>Работа над ошибками</h2><p class="lead2">Сейчас ошибок нет. Когда вы ответите неверно, вопрос появится здесь вместе с разбором и уйдёт, как только вы решите его правильно.</p><div class="bar"><button class="btn main" data-a="rand">Решить 20 случайных вопросов</button></div></section>';return}
 const t={};
 e.forEach(n=>{const k=N.get(n).r;t[k]=(t[k]||0)+1});
 const [tk,tn]=Object.entries(t).sort((a,b)=>b[1]-a[1])[0];
 app.innerHTML=`<section class="sheet sec"><h2>Работа над ошибками</h2><p class="lead2">${word(e.length,'вопрос','вопроса','вопросов')} с ошибкой. Вопрос уйдёт отсюда, когда вы ответите на него верно.${tn>1?` Больше всего ошибок в теме «${R[tk].name}»: ${tn}.`:''}</p>
 <div class="bar"><button class="btn main" data-a="fix">Решить ошибки заново</button>${tn>1?`<button class="btn" data-rule="${tk}">Повторить ${L.rule} «${R[tk].name}»</button>`:''}</div>${e.map(n=>errItem(n,S.err[n].c)).join('')}</section>`;
}

const ruleBody=k=>`<h4>${L.how}</h4><ol class="steps">${li(R[k].steps)}</ol>${R[k].body}`;
function rules(){
 app.innerHTML=`<section class="sheet sec"><h2>${L.rules}</h2><p class="lead2">${L.rulesLead}</p><div class="rules">${TOP.map(k=>`<details class="rule"><summary>${R[k].name}</summary><div class="in2">${ruleBody(k)}<div class="bar"><button class="btn" data-topic="${k}">Решать вопросы по теме</button></div></div></details>`).join('')}</div></section>`;
}
function showRule(k){
 const m=$('#dlg');
 m.innerHTML=`<button class="btn x" data-a="close">Закрыть</button><h2>${R[k].name}</h2><div class="rule bare">${ruleBody(k)}</div>`;
 m.showModal();m.scrollTop=0;
}

// Dictionary is collected from the option translations, so it only holds words from the test
const norm=s=>s.toLowerCase().replace(/[ёәғқңөұүһі]/g,c=>({'ё':'е','ә':'а','ғ':'г','қ':'к','ң':'н','ө':'о','ұ':'у','ү':'у','һ':'х','і':'и'}[c]));
function words(){
 if(W)return W;
 const m=new Map(XW),add=(k,t)=>{
  k=k.toLowerCase().trim();t=t.trim();
  if(!m.has(k)&&k.length<30&&t.length<46&&!/[…?]/.test(k+t)&&!/^-/.test(k)&&!/ошибк|без окончания|основа слова|без связи|полная фраза|русское название/.test(t))m.set(k,t)};
 for(const d of D){
  const q=/^«([^»]+)» (?:сөзінің|тіркесінің|сөз тіркесінің)/.exec(d.i);
  if(q&&!isRu(q[1])&&!d.ot)add(q[1],d.o[d.a]);
  if(!d.ot||d.r==='time'||d.o[0].endsWith('септік'))continue;
  d.o.forEach((o,i)=>{
   const a=o.split(/\s?-\s?/),b=d.ot[i].split(' — ');
   if(d.r==='anto'&&a.length===2&&b.length===2){add(a[0],b[0]);add(a[1],b[1])}
   else add(o,d.ot[i]);
  });
 }
 return W=[...m].map(([k,t])=>({k,t,s:norm(k),f:norm(k+' '+t)})).sort((a,b)=>a.k.localeCompare(b.k,'kk'));
}
function dates(){
 app.innerHTML=`<section class="sheet sec"><h2>Даты</h2><p class="lead2">Все даты шпаргалки по порядку. Ищите по году, имени или событию.</p><input class="find" type="search" placeholder="Например: 1771 или Абылай" aria-label="Поиск по датам"><ul class="dict dates"></ul></section>`;
 list('');
}
function dict(){
 if(SUB==='hi')return dates();
 app.innerHTML=`<section class="sheet sec"><h2>Словарь теста</h2><p class="lead2">${word(words().length,'слово и выражение','слова и выражения','слов и выражений')} из вопросов. Ищите по-казахски или по-русски. Можно без казахских букв: «кун» найдёт «күн».</p><input class="find" type="search" placeholder="Например: кітап или весна" aria-label="Поиск по словарю"><ul class="dict"></ul></section>`;
 list('');
}
function list(q){
 if(SUB==='hi'){
  const s=norm(q.trim()),y=/^\d{4}$/.test(s)?+s:0,r=HD.filter(x=>!s||norm(x[0]+' '+x[1]).includes(s)||y&&x[2]<=y&&y<=x[3]);
  $('.dict').innerHTML=r.length?r.map(x=>`<li><b>${x[0]}</b><span>${x[1]}</span></li>`).join(''):'<li class="none">Такого в шпаргалке нет. Попробуйте фамилию или другой год.</li>';
  return;
 }
 const s=norm(q.trim()),r=words().filter(w=>!s||w.f.includes(s));
 if(s)r.sort((a,b)=>b.s.startsWith(s)-a.s.startsWith(s));
 $('.dict').innerHTML=r.length?r.map(w=>`<li><span class="kz" lang="kk">${esc(w.k)}</span><span>${esc(w.t)}</span></li>`).join(''):'<li class="none">Такого слова нет в тесте. Попробуйте ввести только начало слова.</li>';
}

const ORDER='Все вопросы по порядку',FIX='Работа над ошибками';
const A={
 update(){window.KzApp?.check()},
 order(){const n=D.find(d=>!S.res[d.n]);start(ORDER,IDS,'order',n?n.n-1:0)},
 again(){start(ORDER,IDS,'order')},
 rand(){start('Случайные вопросы',[...mix(IDS.filter(n=>!S.res[n])),...mix(IDS.filter(n=>S.res[n]))].slice(0,20),'rand')},
 fix(){const e=errs();if(e.length)start(FIX,mix(e),'err')},
 fixnow(){const g=S.ses.got;start(FIX,mix(Object.keys(g).map(Number).filter(n=>N.get(n).a!==g[n])),'err')},
 resume(){const s=S.ses;if(s.list[s.i] in s.got){const i=s.list.findIndex((x,j)=>j>s.i&&!(x in s.got));s.i=i<0?Math.max(0,s.list.findIndex(x=>!(x in s.got))):i;save()}go('quiz')},
 finish(){go(Object.keys(S.ses.got).length?'result':'home')},
 next(){move(1)},
 skip(){const s=S.ses;if(s.i+1>=s.list.length&&s.list.filter(x=>!(x in s.got)).length===1)go('result');else move(1)},
 prev(){move(-1)},
 tr(){if(S.tr||ui.tr){S.tr=false;ui.tr=false;save()}else ui.tr=true;quiz()},
 ot(){ui.ot=!ui.ot;quiz()},
 hint(){ui.hint=!ui.hint;quiz()},
 how(){ui.how=!ui.how;quiz()},
 cut(){const d=N.get(S.ses.list[S.ses.i]);ui.cut=mix([0,1,2,3,4].filter(x=>x!==d.a)).slice(0,2);quiz()},
 rule(){showRule(N.get(S.ses.list[S.ses.i]).r)},
 close(){$('#dlg').close()},
 reset(){if(confirm('Стереть все ответы и ошибки '+L.of+'? Вернуть их будет нельзя.')){S={...S,res:{},err:{},ses:null,exam:null,exams:[]};save();render()}}
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b){if(e.target.id==='dlg')e.target.close();return}
 const x=b.dataset;
 if(x.sub)switchTo(x.sub);
 else if(x.go)go(x.go);
 else if(x.o!==undefined)answer(+x.o);
 else if(x.topic){const l=IDS.filter(n=>N.get(n).r===x.topic);start(R[x.topic].name,l,'topic',Math.max(0,l.findIndex(n=>!S.res[n])))}
 else if(x.n)start(ORDER,IDS,'order',x.n-1);
 else if(x.rule)showRule(x.rule);
 else if(x.a){
  A[x.a]();
  if(['tr','ot','hint','how'].includes(x.a))$(`[data-a=${x.a}]`)?.focus({preventScroll:true});
 }
});
document.addEventListener('submit',e=>{if(!e.target.matches('.jump'))return;e.preventDefault();const n=+$('#jn').value;if(N.has(n))start(ORDER,IDS,'order',n-1)});
document.addEventListener('change',e=>{const k=e.target.dataset.set;if(k){S[k]=e.target.checked;save()}});
document.addEventListener('input',e=>{if(e.target.matches('.find'))list(e.target.value)});
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||$('#dlg').open)return;
 const m=e.target.closest?.('.map button');
 if(m){
  const k={ArrowRight:1,ArrowLeft:-1,ArrowDown:20,ArrowUp:-20}[e.key],t=k&&$(`.map [data-n="${+m.dataset.n+k}"]`);
  if(k)e.preventDefault();
  if(t){m.tabIndex=-1;t.tabIndex=0;t.focus()}
  return;
 }
 if(view()!=='quiz'||!S.ses||e.target.matches('input'))return;
 const s=S.ses,n=s.list[s.i];
 if(/^[1-5]$/.test(e.key)&&!(n in s.got)){const o=s.perm[n][e.key-1];if(!(ui.cut||[]).includes(o))answer(o)}
 else if(e.key==='Enter'&&n in s.got&&!e.target.closest('button')){e.preventDefault();move(1)}
});
