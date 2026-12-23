// Chat bot. It is not a language model: it looks for the answer in the 400 questions, their explanations,
// the rules and the dictionary, and builds word forms, numbers and time by rule. History has its own replyH in bot_hist.js. Works offline, needs no key.
const bot={n:0,open:false};
const cur=()=>view()==='quiz'&&S.ses?N.get(S.ses.list[S.ses.i]):null;
const answered=d=>!!S.ses&&d.n in S.ses.got;

/* ---------- word forms ---------- */
function sound(w){
 const s=w.toLowerCase().replace(/ь$/,''),v=[...s].filter(c=>/[аоұыяёәөүіеэ]/.test(c)).at(-1)||(/и[^у]*$/.test(s)&&!/[қғ]|^ми$/.test(s)?'и':'у'),z=s.at(-1);
 return{soft:/[әөүіеэи]/.test(v)||/[нр]к$/.test(s),vow:/[аоұыяёәөүіеэ]/.test(z),deaf:/[пфкқтсшщчцхһбвгд]/.test(z),nose:/[мнң]/.test(z),zh:/[зж]/.test(z),l:z==='л'};
}
const CASES=[
 {k:'Атау',r:'именительный',q:'кім? не?',u:'называет предмет, окончания нет',f:()=>''},
 {k:'Ілік',r:'родительный',q:'кімнің? ненің?',u:'чей? чего?',f:x=>(x.vow||x.nose?'н':x.deaf?'т':'д')+(x.soft?'ің':'ың')},
 {k:'Барыс',r:'дательно-направительный',q:'кімге? неге? қайда?',u:'кому? чему? куда?',f:x=>x.deaf?(x.soft?'ке':'қа'):(x.soft?'ге':'ға')},
 {k:'Табыс',r:'винительный',q:'кімді? нені?',u:'кого? что?',f:x=>(x.vow?'н':x.deaf?'т':'д')+(x.soft?'і':'ы')},
 {k:'Жатыс',r:'местный',q:'кімде? неде? қайда? қашан?',u:'у кого? где? когда?',f:x=>(x.deaf?'т':'д')+(x.soft?'е':'а')},
 {k:'Шығыс',r:'исходный',q:'кімнен? неден? қайдан?',u:'от кого? откуда?',f:x=>(x.nose?'н':x.deaf?'т':'д')+(x.soft?'ен':'ан')},
 {k:'Көмектес',r:'творительный',q:'кіммен? немен?',u:'с кем? чем? на чём?',f:x=>x.zh?'бен':x.deaf?'пен':'мен'}];
const inCase=(w,i)=>w+CASES[i].f(sound(w));
const plural=w=>{const x=sound(w);return w+(x.deaf?'т':x.l||x.nose||x.zh?'д':'л')+(x.soft?'ер':'ар')};

/* ---------- numbers and time ---------- */
const ONE=['','бір','екі','үш','төрт','бес','алты','жеті','сегіз','тоғыз'],TEN=['','он','жиырма','отыз','қырық','елу','алпыс','жетпіс','сексен','тоқсан'];
function num(n){
 if(!n)return'нөл';
 const p=[],t=Math.floor(n/1000),h=Math.floor(n/100)%10;
 if(t)p.push(t>1?num(t):'',"мың");
 if(h)p.push(h>1?ONE[h]:'','жүз');
 p.push(TEN[Math.floor(n/10)%10],ONE[n%10]);
 return p.filter(Boolean).join(' ');
}
function ord(n){
 const w=num(n),x=sound(w);
 if(/жиырма$/.test(w))return w+'сыншы';
 if(/қырық$/.test(w))return w.replace(/қырық$/,'қырқыншы');
 return w+(x.vow?x.soft?'нші':'ншы':x.soft?'інші':'ыншы');
}
function clock(h,m){
 const a=num(h%12||12),b=num((h+1)%12||12);
 if(!m)return['сағат '+a,'сағат '+inCase(a,4)];
 if(m===30)return[a+' жарым',a+' жарымда'];
 return m<30?[`${inCase(a,5)} ${num(m)} минут кетті`,`${inCase(a,5)} ${num(m)} минут кеткенде`]:[`${inCase(b,2)} ${num(60-m)} минут қалды`,`${inCase(b,2)} ${num(60-m)} минут қалғанда`];
}

/* ---------- search ---------- */
const tok=s=>norm(s).replace(/[a-z]+/g,x=>x.replace(/i/g,'и')).split(/[^а-яa-z0-9]+/).filter(Boolean);
const stem=w=>w.length>5?w.slice(0,5):w;
const STOP=new Set('а и в во на по с со к у о об от до за из не ни но же ли бы я ты он она мы вы они мне меня тебе это этот эта эти то так там тут что как какой какая какие какое где когда почему зачем чем кто есть если или для при про мой моя мое все всех еще уже ну да нет можно надо нужно слово слова слов словом вопрос вопросе вопроса вопросы ответ ответа тест теста скажи объясни объяснить покажи найди дай расскажи пожалуйста будет значит правильно правильный'.split(' '));
const keys=s=>[...new Set(tok(s).filter(w=>!STOP.has(w)).map(stem))];
let IX=null;
function index(){
 if(IX)return IX;
 const m=new Map(),pairs=new Map();
 const put=(n,s,w)=>{for(const t of[...keys(s),...tok(s).filter(x=>x.length>5).map(x=>'='+x)]){let x=m.get(t);if(!x)m.set(t,x=new Map());x.set(n,Math.max(w,x.get(n)||0))}};
 const pair=(k,t,n)=>{if(!isRu(t)||!k||!t||/…|^-/.test(k)||/ошибк|без окончания|без связи/.test(t))return;const id=norm(k);if(!pairs.has(id))pairs.set(id,{k,t,n,a:tok(k).map(stem),b:tok(t).map(stem)})};
 for(const d of D){
  put(d.n,d.e,1);put(d.n,d.i,1);put(d.n,d.t||'',2);put(d.n,d.o.join(' ')+' '+(d.ot||[]).join(' '),2);put(d.n,d.q||'',3);
  if(d.ot)d.o.forEach((o,i)=>pair(o,d.ot[i],d.n));
  if(d.r==='sent'&&d.q&&!isRu(d.q))pair(d.q,d.o[d.a],d.n);
 }
 return IX={m,pairs:[...pairs.values()]};
}
function search(text){
 const{m}=index(),q=keys(text),sc=new Map(),whole=tok(text).filter(x=>x.length>5);
 let all=0;
 for(const t of q){
  const x=m.get(t),idf=Math.log(1+D.length/(x?x.size:1));all+=idf;
  if(x)for(const[n,w]of x){const o=sc.get(n)||[0,0,0];o[0]+=idf;o[1]+=idf*w;o[2]++;sc.set(n,o)}
 }
 for(const t of whole)for(const n of m.get('='+t)?.keys()||[])if(sc.has(n))sc.get(n)[1]+=all;
 return[...sc].map(([n,o])=>({n,cov:o[0]/all,s:o[0]/all+o[1]/all/30,c:o[2],of:q.length})).sort((a,b)=>b.s-a.s||a.n-b.n);
}
function phrases(text){
 const q=[...new Set(tok(text).map(stem))],wt=l=>[...l].reduce((a,t)=>a+(STOP.has(t)&&t!=='не'?.2:1),0);
 if(q.length<2)return[];
 return index().pairs.map(p=>{const f=l=>{const s=new Set(l);return 2*wt(q.filter(t=>s.has(t)))/(wt(q)+wt(s))};return{...p,s:Math.max(f(p.a),f(p.b))}}).filter(p=>p.s>=.5).sort((a,b)=>b.s-a.s||a.k.length-b.k.length).slice(0,4);
}
function near(a,b,max){
 if(Math.abs(a.length-b.length)>max)return 9;
 let r=[...Array(b.length+1).keys()];
 for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(r[j]+1,c[j-1]+1,r[j-1]+(a[i-1]!==b[j-1]));r=c}
 return r[b.length];
}
let WB=null;
const wordsB=()=>WB||(WB=(()=>{const have=new Set(LEX.map(x=>x[0]));return[...LEX.map(([k,t])=>({k,t,s:norm(k),base:true})),...words().filter(w=>!have.has(w.k))]})());
const bits=w=>w.b||(w.b=norm(w.t).replace(/\(.*?\)/g,'').split(/[,;]| — /).map(x=>x.trim()).filter(Boolean));
// exact: the word itself; otherwise the closest words of the test
function find(text){
 const q=tok(text).join(' '),l=wordsB(),cut=a=>a.slice(0,5);
 if(!q)return null;
 let r=l.filter(w=>tok(w.k).join(' ')===q);
 if(r.length)return{exact:true,side:'kk',r:cut(r)};
 r=l.filter(w=>bits(w).includes(q));
 if(r.length)return{exact:true,side:'ru',r:cut(r)};
 if(q.length<3)return null;
 r=l.filter(w=>w.s.length>2&&!w.s.includes(' ')&&q.startsWith(w.s)&&q.length-w.s.length<8).sort((a,b)=>b.s.length-a.s.length);
 if(r.length)return{form:true,side:'kk',r:r.slice(0,1)};
 r=l.filter(w=>w.s.length===2&&q.startsWith(w.s)&&/^(н[ыи]н|[дт][ыи]н|[гк][ае]|[ндт][ыи]|[дт][ае]|[дтн][ае]н|[мбп]ен|[лдт][ае]р|[ыи][мн]?)$/.test(q.slice(2)));
 if(r.length)return{form:true,side:'kk',r:r.slice(0,1)};
 const max=q.length>6?2:q.length>3?1:0;
 r=l.filter(w=>w.s.startsWith(q)||bits(w).some(x=>x.startsWith(q)||(!q.includes(' ')&&q.length>4&&x.split(' ').some(y=>stem(y)===stem(q)))));
 if(r.length)return{side:'ru',r:cut(r.sort((a,b)=>a.t.length-b.t.length))};
 r=max?l.map(w=>[Math.min(near(q,w.s,max),...bits(w).map(x=>near(q,x,max))),w]).filter(x=>x[0]<=max).sort((a,b)=>a[0]-b[0]).map(x=>x[1]):[];
 return r.length?{side:'kk',r:cut(r)}:null;
}

/* ---------- answers ---------- */
const kk=s=>`<span class="kz" lang="kk">${esc(s)}</span>`;
const p=s=>`<p>${s}</p>`;
const ask=(t,l)=>`<button class="link" data-ask="${esc(t)}">${esc(l||t)}</button>`;
const btns=a=>{a=a.filter(Boolean);return a.length?`<div class="bb">${a.join('')}</div>`:''};
// Opening another question would drop an unfinished run, so inside such a run the button is not offered
const openQ=n=>cur()?.n===n||(view()==='quiz'&&S.ses&&S.ses.kind!=='order')?'':`<button class="link" data-n="${n}">Открыть вопрос ${n}</button>`;
const ruleB=k=>`<button class="link" data-rule="${k}">${L.Rule} «${R[k].name}»</button>`;
const opt=(d,i)=>(ruOpts(d)?esc(d.o[i]):kk(d.o[i]))+(d.ot?` (${esc(d.ot[i])})`:'');
const qLine=d=>(SUB==='hi'?esc(d.i):kk(d.i))+(d.q?'<br>'+(isRu(d.q)?esc(d.q):kk(d.q)):'');
const steps=k=>`<ol class="steps">${li(R[k].steps)}</ol>`;
const pairLine=x=>`${kk(x.k)} — ${esc(x.t)}`;
const closed=d=>cur()?.n===d.n&&!answered(d);

function full(d){
 bot.n=d.n;
 return p(`<b>Вопрос ${d.n}.</b> ${qLine(d)}`)+(d.t?p(esc(d.t)):'')+p(`Правильный ответ: <b>${opt(d,d.a)}</b>`)+p(esc(d.e))+(d.note?p(esc(d.note)):'')+btns([openQ(d.n),ruleB(d.r),ask('Похожие вопросы')]);
}
function hint(d){bot.n=d.n;return p(`<b>Подсказка к вопросу ${d.n}.</b> ${esc(d.h)}`)+p(L.howTo+':')+steps(d.r)+btns([ask('Скажи ответ'),ruleB(d.r)])}
const explain=d=>closed(d)?hint(d):full(d);
function topic(k,inQ){return p(`<b>${R[k].name}.</b>${inQ?` ${L.how}:`:''}`)+(inQ?steps(k):R[k].body)+btns([ruleB(k),`<button class="link" data-topic="${k}">Решать вопросы по теме</button>`])}
function oneCase(i){
 const c=CASES[i];
 return p(`<b>${c.k} септік</b> — ${c.r} падеж. Вопросы: ${kk(c.q)} (${c.u}).`)+(i?p('Примеры: '+['қала','мектеп','көл','адам'].map(w=>`${kk(w)} → ${kk(inCase(w,i))}`).join(', ')+'.'):'')+btns([ruleB('case'),ask('Просклоняй мектеп')]);
}
function decline(w,known){
 const many=/(?:[лдт][ае]р)$/.test(w)&&w.length>5?null:plural(w);
 return p(`<b>${kk(w)}</b>${known?' — '+esc(known):''}`)+`<div class="tw dec"><table><thead><tr><th scope="col">Падеж</th><th scope="col">${many?'Один':'Форма'}</th>${many?'<th scope="col">Много</th>':''}</tr></thead><tbody>${CASES.map((c,i)=>`<tr><th scope="row">${c.k}<small>${c.u.split(',')[0]}</small></th><td>${kk(inCase(w,i))}</td>${many?`<td>${kk(inCase(many,i))}</td>`:''}</tr>`).join('')}</tbody></table></div>`
  +p(`${known?'':'Этого слова нет в тесте, поэтому формы составлены по общему правилу. '}Таблица для начальной формы слова, без «мой», «твой», «его».`)+btns([ruleB('case')]);
}
function translate(x){
 const f=find(x),ph=phrases(x);
 if(f&&(f.exact||(f.form&&!(ph[0]?.s>.9)))){
  const w=f.r[0],one=!w.k.includes(' '),used=search(w.k).filter(r=>r.cov>.99).slice(0,3);
  return p(f.form?`Похоже на форму слова: ${pairLine(w)}. К нему добавлены окончания.`:f.r.map(pairLine).join('<br>'))
   +btns([...used.map(r=>openQ(r.n)),f.exact&&one&&w.base&&!/^(бүгін|кеше|ертең|қазір|таңертең|әрқашан|және|бірақ|дейін|кейін|иә|жоқ|рахмет|кешіріңіз|сәлем|тез)$|...[ую]$/.test(w.k)&&ask('Просклоняй '+w.k)]);
 }
 if(ph.length&&(ph[0].s>.9||!f))return p(ph[0].s>.9?pairLine(ph[0]):'Точного перевода в тесте нет. Похожие фразы:<br>'+ph.map(pairLine).join('<br>'))+btns([openQ(ph[0].n)]);
 return f?p('Точно такого слова в тесте нет. Похожие:<br>'+f.r.map(pairLine).join('<br>')):'';
}
function similar(d){
 const l=search(d.i+' '+(d.q||'')+' '+d.o[d.a]).filter(x=>x.n!==d.n&&N.get(x.n).r===d.r).slice(0,4);
 if(!l.length)return p('Похожих вопросов в тесте нет.');
 return p(`Похожи на вопрос ${d.n}:`)+`<ul>${l.map(x=>`<li>${ask('Вопрос '+x.n,'№'+x.n)} ${esc(short(N.get(x.n).t||N.get(x.n).i))}</li>`).join('')}</ul>`;
}
const short=s=>s.length>95?s.slice(0,92).replace(/\s\S*$/,'')+'…':s;
// Questions with the same wording differ only in options, so show what they ask about
const pick=l=>p(`В тесте ${word(l.length,'подходящий вопрос','подходящих вопроса','подходящих вопросов')}. Какой разобрать?`)+`<ul>${l.slice(0,8).map(x=>`<li>${ask('Вопрос '+x.n,'№'+x.n)} ${esc(short(x.t||x.i))}<br>${x.o.slice(0,3).map(o=>ruOpts(x)?esc(o):kk(o)).join(', ')}…</li>`).join('')}</ul>`;
function mistakes(){
 const e=errs(),t={};
 if(!e.length)return p('Сейчас ошибок нет. Когда вы ответите неверно, я подскажу, что повторить.')+btns(['<button class="link" data-a="rand">Решить 50 случайных вопросов</button>']);
 e.forEach(n=>{const k=N.get(n).r;t[k]=(t[k]||0)+1});
 const l=Object.entries(t).sort((a,b)=>b[1]-a[1]).slice(0,3);
 return p(`У вас ${word(e.length,'ошибка','ошибки','ошибок')}. Что повторить в первую очередь:`)+`<ul>${l.map(([k,c])=>`<li>${R[k].name}: ${c}</li>`).join('')}</ul>`+btns([ruleB(l[0][0]),'<button class="link" data-a="fix">Решить ошибки заново</button>']);
}
const EX=['Что значит асхана?','Как будет весна?','Просклоняй мектеп','Барыс септік','47 по-казахски','Как сказать 10:40?','Вопрос 51','Что мне повторить?'];
const about=()=>p('Я знаю все 400 вопросов теста, их разборы, правила и словарь. Спросите, например:')+`<div class="bb">${EX.map(x=>ask(x)).join('')}</div>`;

// Order matters: the first matching topic wins
const TK=[['ques',/вопросительн\S* (предлож|частиц)|сураулы|частиц\S* (ма|ме|ба|бе)|(^| )(ма|ба|па) (и |или )?(ме|бе|пе)( |$)/],['qword',/вопросительн\S* слов|как задать вопрос|вопрос\S* к слов/],['plur',/множествен|коптик/],['ord',/порядков|числительн|реттик/],['neg',/отрицан|отрицател|болымсыз/],
 ['harm',/тверд|мягк|жуан|жинишке|сингармон|гармони/],['anto',/антоним|противополож|карама/],['syn',/синоним|мандес/],['poss',/притяжат|тауелдик|принадлеж/],['pers',/личн\S* окончан|жиктик/],['verb',/глагол|прошедш|настоящ\S* врем|будущ\S* врем|спряж|спряга|етистик/],
 ['time',/котор\S* час|сколько времени|как сказать время|про время|врем\S* на часах|сагат нешеде/],['prof',/професси|мамандык/],['case',/падеж|септик|послелог|склонени/],['spell',/правописан|орфограф|ошибк\S* в (напис|слов)|чередован/],['sent',/порядок слов|порядке слов|строить предложен|строится предложен/],['ctx',/сочетани/],['vocab',/месяц|дни недели|дней недели|праздник|времена года/]];
const caseOf=s=>CASES.findIndex(c=>new RegExp(`(^| )${norm(c.k)}( |$)`).test(s)&&/септик|падеж/.test(s)||new RegExp(norm(c.r).split('-')[0].slice(0,-2)).test(s)&&/падеж/.test(s));

// About the question on screen or the last one discussed
function onQ(s,d,c){
 if(!c)return'';
 let m;
 const only=re=>re.test(s);
 if((m=/^(?:а )?почему не (?:вариант )?([a-eавсдебг])$/.exec(s))){
  const i='abcde'.includes(m[1])?'abcde'.indexOf(m[1]):{а:0,в:1,б:1,с:2,г:3,д:3,е:4}[m[1]],o=S.ses?.perm?.[c.n]?.[i]??i;
  if(closed(c))return p(`Вариант ${ABC[i]}: ${opt(c,o)}. Сначала ответьте сами, потом разберём, верный ли он.`)+hint(c);
  return p(o===c.a?`Вариант ${ABC[i]} как раз верный: ${opt(c,o)}.`:`Вариант ${ABC[i]}: ${opt(c,o)}. Он не подходит.`)+p(esc(c.e));
 }
 if(only(/^(подсказка|подскажи|дай подсказку|наведи на мысль|намекни|помоги|что делать|что тут делать)/))return hint(c);
 if(only(/^((скажи|какой|покажи|дай|назови|а) )*(правильный |верный )?ответ$|^сдаюсь$/))return full(c);
 if(only(/^(а )?(почему( так| это| этот ответ верный| неправильно| неверно)?|объясни( вопрос| это| еще раз| ответ)?|разбор|разбери( вопрос)?|(я )?не (понял|поняла|понимаю|понятно)( вопрос)?|как (это )?решать|как решить)$/))return explain(c);
 if(d&&/почему/.test(s)&&keys(s).some(t=>keys(d.o.join(' ')+' '+(d.q||'')).includes(t)))return explain(d);
 if(only(/^(переведи|перевод)( этот| весь)?( вопрос| вопроса| задание| предложение| это| текст)?$|^о чем (тут |здесь )?(вопрос|спрашивают)/)&&c.t)return p(`<b>Вопрос ${c.n}.</b> ${qLine(c)}`)+p(esc(c.t))+btns([c.ot&&ask('Переведи варианты')]);
 if(SUB!=='hi'&&only(/вариант/)&&/перев|знач/.test(s))return p(c.ot?`Варианты вопроса ${c.n}:`:`В вопросе ${c.n} варианты и так на русском или это только окончания.`)+(c.ot?`<ul>${(S.ses?.perm?.[c.n]||[0,1,2,3,4]).map(i=>`<li>${opt(c,i)}</li>`).join('')}</ul>`:'');
 if(only(/^((какое|покажи|это|на|открой) )*(тут |здесь |тут нужно |здесь нужно )?(правило|конспект)$|^какая (тут |здесь )?тема$/))return topic(c.r,true);
 if(only(/похож|еще примеры|другие примеры|^примеры$/))return similar(c);
 return'';
}

function reply(raw){
 if(SUB==='hi')return replyH(raw);
 const s=tok(raw).join(' '),d=cur(),c=d||N.get(bot.n),only=re=>re.test(s);
 if(!s)return about();
 let m;
 if(only(/^(привет|здравствуй|здравствуйте|салем|салеметсиз бе|добрый (день|вечер)|доброе утро)( бот)?$/))return p('Сәлем! Я бот этого тренажёра.')+about();
 if(only(/^как( твои| ваши| у тебя)? дела$/))return p(`Жақсы, рахмет! Так отвечают «хорошо, спасибо». Спросить «как дела?» по-казахски: ${kk('Қалыңыз қалай?')}`);
 if(only(/^(спасибо|рахмет|благодарю|спс)/))return p('Оқасы жоқ! Это значит «не за что».');
 if(only(/кто ты|ты (ии|нейросеть|робот|человек|бот)|что ты умеешь|что ты знаешь|^помощь$/))return p(/ии|нейросеть/.test(s)?'Нет, я не нейросеть. Я ищу ответ в материалах теста, поэтому не выдумываю, но и отвечаю только по ним.':'')+about();
 if(only(/(мои|моих|моим) ошибк|что( мне)? повторить|где я ошиб|слабые темы/))return mistakes();

 if(only(/пробн\S* экзамен|проверь меня|провер\S* себя/))return p('Для этого есть пробный экзамен: случайные вопросы из всех тем, без подсказок, разбор в конце.')+btns(['<button class="link" data-a="exam">Открыть экзамен</button>']);
 // a whole question pasted into the chat
 const tr=/^(?:а )?(?:что (?:значит|означает|такое)|что за слово|как (?:переводится|перевести|понять|будет|сказать|по казахски(?: будет)?|по русски(?: будет)?)|перевод|переведи|значение)(?: (?:слова|слово|слову|фразы|фразу|предложение))? (.+)$/.exec(s)||/^(.+?) (?:по казахски|по русски|на казахском|на русском|это что|что значит|перевод)$/.exec(s);
 let hit=s.length<15?[]:D.filter(x=>{const q=tok(x.q||x.i).join(' '),a=q.length>14?q:tok(x.i+' '+x.q).join(' ');return s.includes(a)});
 if(hit.some(x=>x.q))hit=hit.filter(x=>x.q);
 if(hit.length&&!(tr&&!hit.some(closed)&&phrases(tr[1])[0]?.s>.99)){
  const x=(d&&hit.find(x=>x.n===d.n))||hit[0];
  if(tr)return p(qLine(x))+p(esc(x.t))+(x.r==='sent'&&!closed(x)?p(`Перевод: <b>${opt(x,x.a)}</b>`):'')+btns([openQ(x.n)]);
  const same=hit.filter(y=>norm(y.o[y.a])===norm(x.o[x.a])&&(y.q||y.i)===(x.q||x.i));
  return hit.length===same.length?explain(x):pick(hit);
 }

 // time and numbers
 if((m=/(?:^|\D)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/.exec(raw))){
  const[a,b]=clock(+m[1],+m[2]);
  return p(`<b>${m[1]}:${m[2]}</b><br>Сағат неше? (который час) — ${kk(a)}<br>Сағат нешеде? (во сколько) — ${kk(b)}`)+btns([ruleB('time')]);
 }
 if((m=/\b(\d{1,4})\b/.exec(s))){
  const n=+m[1];
  if(/[а-я]/.test(s)&&/^( |как|будет|сказать|пишется|написать|по|на|казахски|казахском|число|числительное|порядковое|словами|прописью|переведи|\d)+$/.test(s))return p(`<b>${n}</b> — ${kk(num(n))}<br>Который по счёту: ${kk(ord(n))}`)+btns([ruleB('ord')]);
  if(/вопрос|номер|задани|ответ|объясн|разбер|почему/.test(s)||/^(n )?\d+$/.test(s)||/№/.test(raw)){
   if(n>400&&/^\d+$/.test(s))return p(`<b>${n}</b> — ${kk(num(n))}`)+btns([ruleB('ord')]);
   if(!N.has(n))return p('В тесте 400 вопросов. Напишите номер от 1 до 400.');
   return/ответ/.test(s)?full(N.get(n)):explain(N.get(n));
  }
 }

 const about1=onQ(s,d,c);
 if(about1)return about1;

 // word forms
 if(only(/просклоня|склоня|склонение|по падежам|множественн\S* числ\S* (от|слов)|\S+ во множественном/)){
  const w=(raw.match(/[а-яёәғқңөұүһі-]+/gi)||[]).filter(x=>!/^(просклоняй|просклонять|склоняй|склонять|склоняется|склонение|склони|слово|слова|слову|падеж\S*|по|во|всем|всех|множественн\S*|числ\S*|от|как|мне|для|пожалуйста|а|и|казахск\S*|казахское)$/i.test(x)).at(-1);
  if(!w)return p('Какое слово просклонять? Напишите, например: «просклоняй мектеп».');
  const f=find(w),one=f?.exact&&f.r.find(x=>!x.k.includes(' '));
  return one?decline(one.k,one.t):isRu(w)&&!f?.form&&/(ая|ый|ий|ое|ость|ция|ать|ить|еть)$/.test(w)?p(`Слова «${esc(w)}» нет в словаре теста. Напишите его по-казахски, и я просклоняю.`):decline(w.toLowerCase());
 }

 // translation
 const i=caseOf(s),k=TK.find(x=>x[1].test(s))?.[0];
 if(tr){
  const x=tr[1].replace(/ (по казахски|по русски|на казахском|на русском|на казахский|на русский)$/,'').replace(/^(по казахски|по русски|на казахский|на русский) /,''),f=find(x);
  if(i>=0)return oneCase(i);
  if(k&&!f?.exact)return topic(k);
  const t=translate(x);
  if(t)return t;
  if(!x.includes(' '))return p('Такого слова нет ни в тесте, ни в моём словаре. Проверьте, нет ли опечатки.');
 }
 if(i>=0)return oneCase(i);
 if(/дейин/.test(s)&&/кейин/.test(s)||/послелог/.test(s))return p(`${kk('дейін')} — до. Слово перед ним стоит в барыс септік: ${kk('сабаққа дейін')} (до урока).`)+p(`${kk('кейін')} — после. Слово перед ним стоит в шығыс септік: ${kk('сабақтан кейін')} (после урока).`)+btns([ruleB('case')]);
 const s1=s.replace(/^(слово|слова) /,''),w=find(s1);
 if(w?.exact)return translate(s1);
 if(k)return topic(k);
 if(w&&!s1.includes(' '))return translate(s1);

 // anything else: look through the questions
 const r=search(raw).filter(x=>x.cov>=.6&&(x.c>1||x.of===1));
 if(r.length){
  const top=r.filter(x=>x.s>r[0].s-(r[0].of===1?.3:.04));
  if(top.length===1||r[0].of>1&&r[0].cov>.95&&r[0].s-r[1].s>.015)return explain(N.get(r[0].n));
  return pick(top.map(x=>N.get(x.n)));
 }
 return translate(s)||p('В материалах теста я этого не нашёл. Попробуйте написать короче или одним словом.')+about();
}

/* ---------- window ---------- */
document.body.insertAdjacentHTML('beforeend',`<button class="botb" id="botb" aria-expanded="false" aria-controls="bot">Чат-бот</button>
<section class="bot" id="bot" role="dialog" aria-label="Чат-бот" hidden><div class="bh"><h2>Чат-бот</h2><button class="link" data-bot="close">Закрыть</button></div>
<div class="blog" role="log" tabindex="0" aria-label="Переписка с ботом"></div><div class="chips"></div>
<form class="bf"><input id="botq" autocomplete="off" maxlength="300" aria-label="Сообщение боту" placeholder="Слово или вопрос"><button class="btn main">Спросить</button></form></section>`);
function botChips(){
 const ex=view()==='exam'&&examOn();
 $('#botb').hidden=ex||bot.open;$('#bot').hidden=ex||!bot.open;
 const d=cur(),a=d?answered(d)?['Почему так?','Переведи варианты','Какое правило?','Похожие вопросы']:['Подсказка','Переведи вопрос','Какое правило?','Скажи ответ']:SUB==='hi'?['Что ты умеешь?','Все даты','Что мне повторить?']:['Что ты умеешь?','Падежи','Что мне повторить?'];
 $('.chips').innerHTML=a.filter(x=>(x!=='Переведи варианты'||d.ot)&&(x!=='Переведи вопрос'||d.t)).map(x=>x==='Какое правило?'&&SUB==='hi'?'Конспект':x).map(x=>`<button data-ask="${x}">${x}</button>`).join('');
}
function botMsg(html,me){
 const l=$('.blog'),e=document.createElement('div');
 e.className=me?'me':'it';e.innerHTML=html;l.append(e);
 if(me)bot.last=e;
 l.scrollTop=(bot.last||e).offsetTop-l.offsetTop-10;
}
function botSend(t){t=t.trim();if(!t)return;botMsg(esc(t),true);botMsg(reply(t))}
function botHello(){botMsg(p(SUB==='hi'?'Сәлем! Спросите про открытый вопрос, дату, человека или событие.':'Сәлем! Спросите про открытый вопрос, слово или правило.')+(SUB==='hi'?aboutH():about()))}
// The messages hold buttons with question numbers, so they make sense only in their own subject
function botClear(){bot.n=0;$('.blog').innerHTML='';if(bot.open)botHello()}
function botShow(on){
 bot.open=on;$('#bot').hidden=!on;$('#botb').hidden=on;$('#botb').setAttribute('aria-expanded',on);
 if(!on){$('#botb').focus({preventScroll:true});return}
 if(!$('.blog').children.length)botHello();
 botChips();
 if(matchMedia('(hover:hover)').matches)$('#botq').focus({preventScroll:true});
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b)return;
 if(b.id==='botb')botShow(true);
 else if(b.dataset.bot)botShow(false);
 else if(b.dataset.ask)botSend(b.dataset.ask);
 else if(b.closest('#bot')&&(b.dataset.n||b.dataset.topic||b.dataset.a)&&innerWidth<=640)botShow(false);
});
document.addEventListener('submit',e=>{if(e.target.matches('.bf')){e.preventDefault();botSend($('#botq').value);$('#botq').value=''}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&bot.open&&!$('#dlg').open)botShow(false)});
