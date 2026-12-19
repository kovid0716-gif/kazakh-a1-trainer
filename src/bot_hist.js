// The chat bot for history: looks in the notes, the dates and the questions
let HF=null;
const plain=x=>x.replace(/<[^>]+>/g,' ');
const factsH=()=>HF||(HF=Object.keys(HR).filter(k=>k!=='chron').flatMap(k=>HR[k].facts.map(([t,x])=>({k,t,x,a:keys(t),b:keys(plain(x))}))));
const sameKey=(a,b)=>a===b||Math.min(a.length,b.length)>3&&(a.startsWith(b)||b.startsWith(a));
const EXH=['Что было в 1771 году?','Кто такой Кабанбай?','Причины восстания Кенесары','Что такое НЭП?','Итоги Первой мировой','Роль Шаханова','Вопрос 51','Что мне повторить?'];
const aboutH=()=>p(`Я знаю шпаргалку по истории, все даты и ${HI.length} вопросов с разбором. Спросите, например:`)+`<div class="bb">${EXH.map(x=>ask(x)).join('')}</div>`;
const topicB=k=>`<button class="link" data-topic="${k}">Решать вопросы по теме</button>`;
const factH=f=>p(`<b>${f.t}.</b> ${f.x}`);
const dateRows=l=>`<ul>${l.map(x=>`<li><b>${x[0]}</b> — ${x[1]}</li>`).join('')}</ul>`;
// Topics by the words people use for them
const TH=[['anc',/^(ботай|курганы?|курганы с усами|древн\S* истори\S*)$/],['khan',/^(казахское )?ханство$/],['abyl',/^(батыры|казахские батыры|известные батыры|абылай( хан)?)$/],['kene',/^(восстание )?кенесары( касымов\S*)?$/],['alash',/^(алаш|движение алаш|партия алаш|1916( год)?|восстание 1916( года)?)$/],['war',/^мировые войны$/],['vov',/^(вов|великая отечественная( война)?)$/],['nep',/^(коллективизация)$/],['jel',/^(желтоксан|декабрьские события)$/]];
function factSearch(s){
 const q=keys(s).filter(t=>!['год','года','годы','годах','году','истор','казах','казак'].includes(t)),l=factsH();
 if(!q.length)return[];
 const w=q.map(t=>Math.log(1+l.length/(1+l.filter(f=>[...f.a,...f.b].some(x=>sameKey(x,t))).length))),all=w.reduce((a,b)=>a+b,0);
 return l.map(f=>{let cov=0,top=0;q.forEach((t,i)=>{const a=f.a.some(x=>sameKey(x,t)),b=a||f.b.some(x=>sameKey(x,t));if(b)cov+=w[i];if(a)top+=w[i]});return{f,cov:cov/all,s:cov/all+top/all}}).filter(x=>x.cov>=.55).sort((a,b)=>b.s-a.s);
}
function replyH(raw){
 const s=tok(raw).join(' '),d=cur(),c=d||N.get(bot.n),only=re=>re.test(s);
 let m;
 if(!s)return aboutH();
 if(only(/^(привет|здравствуй|здравствуйте|салем|салеметсиз бе|добрый (день|вечер)|доброе утро)( бот)?$/))return p('Сәлем! Помогу подготовиться к экзамену по истории.')+aboutH();
 if(only(/^(спасибо|рахмет|благодарю|спс)/))return p('Пожалуйста! Удачи на экзамене.');
 if(only(/кто ты|ты (ии|нейросеть|робот|человек|бот)|что ты умеешь|что ты знаешь|^помощь$/))return p(/ии|нейросеть/.test(s)?'Нет, я не нейросеть. Я ищу ответ в шпаргалке и вопросах, поэтому отвечаю только по ним.':'')+aboutH();
 if(only(/(мои|моих|моим) ошибк|что( мне)? повторить|где я ошиб|слабые темы/))return mistakes();
 if(only(/пробн\S* экзамен|проверь меня|провер\S* себя/))return p('Для этого есть пробный экзамен: случайные вопросы из всех тем, без подсказок, разбор в конце.')+btns(['<button class="link" data-a="exam">Открыть экзамен</button>']);
 if(only(/^(все )?даты$|^хронология$/))return p('Все даты шпаргалки:')+dateRows(HD)+btns([topicB('chron')]);
 const hit=D.filter(x=>{const t=tok(x.i).join(' ');return t===s||t.length>14&&s.includes(t)});
 if(hit.length)return explain((d&&hit.find(x=>x.n===d.n))||hit[0]);
 if((m=/(?:вопрос\S*|номер|задани\S*|n)\s*(\d{1,3})(?!\d)/.exec(s))||(m=/^(\d{1,3})$/.exec(s))){
  const n=+m[1];
  if(!N.has(n))return p(`По истории ${D.length} вопросов. Напишите номер от 1 до ${D.length}.`);
  return/ответ/.test(s)?full(N.get(n)):explain(N.get(n));
 }
 const q1=onQ(s,d,c);
 if(q1)return q1;
 const s1=s.replace(/^(а |расскажи |объясни |напомни |мне |про |о |об |обо |что такое |что за |что значит |кто такой |кто такая |кто такие |кто это |кем был |кем была |кто был |кто была |тема |это )+/,''),k=TH.find(x=>x[1].test(s1))?.[0];
 if(k)return topic(k);
 // "what happened in 1771"
 const other=keys(s).filter(t=>!/^\d+$/.test(t)&&!/^(год|года|годы|годах|году|произ|случи|событ|было|дата)$/.test(t));
 if((m=/(?:^|\D)(1\d{3}|20\d\d)(?!\d)/.exec(s))&&!other.length){
  const y=+m[1],l=HD.filter(x=>x[2]<=y&&y<=x[3]).sort((a,b)=>(a[3]-a[2])-(b[3]-b[2]));
  if(l.length)return p(`<b>${y} год</b>`)+dateRows(l)+btns([ruleB(l[0][4]),topicB(l[0][4])]);
  const n=[...HD].sort((a,b)=>Math.min(Math.abs(a[2]-y),Math.abs(a[3]-y))-Math.min(Math.abs(b[2]-y),Math.abs(b[3]-y))).slice(0,2);
  return p(`В шпаргалке нет события за ${y} год. Ближайшие:`)+dateRows(n);
 }
 const f=factSearch(s1);
 if(f.length){
  const l=f.filter(x=>x.s>f[0].s-.12).slice(0,3),qs=search(s1).filter(x=>x.cov>=.6&&!(d&&!answered(d)&&x.n===d.n)).slice(0,3);
  return l.map(x=>factH(x.f)).join('')+btns([ruleB(l[0].f.k),...qs.map(x=>ask('Вопрос '+x.n))]);
 }
 const r=search(s1).filter(x=>x.cov>=.6&&(x.c>1||x.of===1));
 if(r.length){
  const top=r.filter(x=>x.s>r[0].s-.04);
  return top.length===1?explain(N.get(r[0].n)):pick(top.map(x=>N.get(x.n)));
 }
 return p('В шпаргалке я этого не нашёл. Попробуйте фамилию, год или название события.')+aboutH();
}
