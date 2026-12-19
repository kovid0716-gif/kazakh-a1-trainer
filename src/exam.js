// Trial exam: random questions from every topic, no hints, answers can be changed until it is handed in.
// S.exam = {list,perm,got,i,start,end|0,done,ok,took,seen,closed}; S.exams = past results, newest first
const examOn=()=>!!S.exam&&!S.exam.done;
const mmss=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,z=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${z}`:`${m}:${z}`};
const left=()=>S.exam.end?(S.exam.end-Date.now())/1000:0;
const pct=(a,b)=>Math.round(a/b*100);

// Every topic gets a share close to its share of the test; questions that repeat in the test are taken once
function examList(size){
 const seen=new Set(),pool=mix(D).filter(d=>{const k=norm(d.i+'|'+(d.q||'')+'|'+d.o[d.a]);return!seen.has(k)&&seen.add(k)});
 const part=TOP.map(k=>{const l=pool.filter(d=>d.r===k),x=l.length*size/pool.length;return{l,n:Math.floor(x),r:x%1}});
 let rest=size-part.reduce((a,p)=>a+p.n,0);
 for(const p of[...part].sort((a,b)=>b.r-a.r))if(rest>0){p.n++;rest--}
 return mix(part.flatMap(p=>p.l.slice(0,p.n).map(d=>d.n)));
}
function examStart(size){
 const list=examList(size),now=Date.now();
 S.exam={list,perm:Object.fromEntries(list.map(n=>[n,S.shuffle?mix([0,1,2,3,4]):[0,1,2,3,4]])),got:{},i:0,start:now,end:S.noTimer?0:now+size*60000,done:false};
 save();go('exam');
}
function examEnd(){
 const x=S.exam;
 if(!examOn())return;
 x.done=true;x.late=!!x.end&&Date.now()>=x.end;
 x.took=((x.late?x.end:Date.now())-x.start)/1000;
 for(const[n,o]of Object.entries(x.got))mark(+n,o);
 x.ok=x.list.filter(n=>x.got[n]===N.get(n).a).length;
 S.exams=[{d:Date.now(),n:x.list.length,ok:x.ok,t:x.took},...S.exams].slice(0,10);
 save();$('#dlg').open&&$('#dlg').close();
 if(view()==='exam')go('exam');else render();
}

function exam(){
 const x=S.exam;
 if(!x||x.done&&x.closed)examSetup();
 else if(x.done)examResult();
 else examQ();
}
function examSetup(){
 const t=S.noTimer;
 app.innerHTML=`<section class="sheet sec"><h2>Пробный экзамен</h2><p class="lead2">Случайные вопросы из всех тем, без подсказок и без бота. Ответ можно менять, пока не сдадите. Разбор откроется в конце, а ошибки попадут в работу над ошибками.</p>
 <div class="bar">${[20,40,100].map((n,i)=>`<button class="btn${i?'':' main'}" data-exam="${n}">${n} вопросов${t?'':', '+n+' минут'}</button>`).join('')}</div>
 <div class="sets"><label><input type="checkbox" data-set="noTimer"${t?' checked':''}><span>Без таймера<small>С таймером даётся минута на вопрос. Когда время выйдет, экзамен сдастся сам.</small></span></label></div></section>
 ${S.exams.length?`<section class="sheet sec"><h2>Прошлые попытки</h2><ul class="past">${S.exams.map(e=>`<li><span>${new Date(e.d).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}</span><b>${e.ok} из ${e.n}</b><span>${pct(e.ok,e.n)}%</span><span>за ${mmss(e.t)}</span></li>`).join('')}</ul>${S.exam?'<button class="link" data-a="exLast">Открыть разбор последней</button>':''}</section>`:''}`;
}
function examQ(){
 const x=S.exam,n=x.list[x.i],d=N.get(n),g=x.got[n],ru=ruOpts(d),cnt=Object.keys(x.got).length,end=x.i===x.list.length-1;
 app.innerHTML=`<div class="qhead"><span>Экзамен: вопрос ${x.i+1} из ${x.list.length}</span>${x.end?`<span class="left" role="timer">Осталось <b id="left">${mmss(left())}</b></span>`:''}<button class="link sp" data-a="exQuit">Прервать</button></div>
 <div class="quiz"><article class="sheet page"><div class="num" aria-hidden="true">${x.i+1}</div>${qText(d)}
 <ul class="opts">${x.perm[n].map((o,i)=>`<li><button class="opt${o===g?' pick':''}" data-eo="${o}" aria-pressed="${o===g}"><span class="l">${ABC[i]}</span><span class="v${ru?' r':''}" lang="${ru?'ru':'kk'}">${esc(d.o[o])}</span>${o===g?'<span class="tag">ваш ответ</span>':''}</button></li>`).join('')}</ul>
 <div class="go">${x.i?'<button class="btn" data-a="exPrev">Назад</button>':''}${end?'<button class="btn main" data-a="exDone">Сдать экзамен</button>':`<button class="btn${g===undefined?'':' main'}" data-a="exNext">${g===undefined?'Пропустить':'Следующий вопрос'}</button>`}</div></article>
 <aside class="sheet help" aria-label="Все вопросы экзамена"><h2>Отвечено ${cnt} из ${x.list.length}</h2><div class="exmap">${x.list.map((m,i)=>`<button data-ei="${i}" class="${m in x.got?'on':''}"${i===x.i?' aria-current="true"':''} aria-label="Вопрос ${i+1}${m in x.got?', есть ответ':', без ответа'}">${i+1}</button>`).join('')}</div>
 <div class="hb"><button class="btn" data-a="exDone">Сдать экзамен</button></div></aside></div>`;
 tick();
}
function examResult(){
 const x=S.exam,bad=x.list.filter(n=>x.got[n]!==N.get(n).a),none=x.list.filter(n=>!(n in x.got)).length,p=pct(x.ok,x.list.length),prev=S.exams[1];
 if(!x.seen){x.seen=true;save()}
 const t=TOP.map(k=>{const l=x.list.filter(n=>N.get(n).r===k);return{k,n:l.length,ok:l.filter(n=>!bad.includes(n)).length}}).filter(v=>v.n).sort((a,b)=>a.ok/a.n-b.ok/b.n||b.n-a.n);
 app.innerHTML=`<section class="sheet sec"><h2>Экзамен сдан: верно ${x.ok} из ${x.list.length}, это ${p}%</h2>
 <p class="lead2">${x.late?'Время вышло, экзамен сдался сам. ':''}Время: ${mmss(x.took)}.${none?` Без ответа: ${none}, они считаются неверными.`:''}${prev?` Прошлая попытка: ${pct(prev.ok,prev.n)}%.`:''}</p>
 <div class="bar">${bad.length?'<button class="btn main" data-a="exFix">Исправить ошибки</button>':''}<button class="btn${bad.length?'':' main'}" data-a="exam">Новый экзамен</button><button class="btn" data-go="home">На главную</button></div>
 <h3 class="sub">Результат по темам</h3><ul class="past">${t.map(v=>`<li class="${v.ok<v.n?'':'full'}"><span>${R[v.k].name}</span><b>${v.ok} из ${v.n}</b>${v.ok<v.n?`<button class="link" data-rule="${v.k}">Повторить ${L.rule}</button>`:'<span>без ошибок</span>'}</li>`).join('')}</ul></section>
 ${bad.length?`<section class="sheet sec"><h2>Разбор ошибок</h2>${bad.map(n=>errItem(n,x.got[n])).join('')}</section>`:''}`;
}

function tick(){
 if(!examOn()||!S.exam.end)return;
 const s=left(),e=$('#left');
 if(s<=0)return examEnd();
 if(e){e.textContent=mmss(s);e.parentNode.classList.toggle('hurry',s<60)}
}
function examGo(i){S.exam.i=Math.max(0,Math.min(S.exam.list.length-1,i));save();examQ();scrollTo(0,0)}
function examPick(o){const x=S.exam;x.got[x.list[x.i]]=o;save();examQ();$(`[data-eo="${o}"]`)?.focus({preventScroll:true})}
function examAsk(title,text,yes,act){
 const m=$('#dlg');
 m.innerHTML=`<h2>${title}</h2><p class="lead2">${text}</p><div class="bar"><button class="btn main" data-a="close">Вернуться к вопросам</button><button class="btn" data-a="${act}">${yes}</button></div>`;
 m.setAttribute('aria-label',title);m.showModal();
}
Object.assign(A,{
 exam(){if(S.exam?.done&&S.exam.seen){S.exam.closed=true;save()}go('exam')},
 exLast(){S.exam.closed=false;save();go('exam')},
 exPrev(){examGo(S.exam.i-1)},
 exNext(){examGo(S.exam.i+1)},
 exDone(){const k=S.exam.list.filter(n=>!(n in S.exam.got)).length;if(k)examAsk('Сдать экзамен?',`Без ответа: ${word(k,'вопрос','вопроса','вопросов')}. Они посчитаются неверными.`,'Сдать','exEnd');else examEnd()},
 exEnd(){$('#dlg').close();examEnd()},
 exQuit(){examAsk('Прервать экзамен?','Ответы этого экзамена не сохранятся и не попадут в ошибки.','Прервать','exDrop')},
 exDrop(){$('#dlg').close();S.exam=null;save();go('home')},
 exFix(){const x=S.exam;start(FIX,mix(x.list.filter(n=>x.got[n]!==N.get(n).a)),'err')}
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b)return;
 if(b.dataset.exam)examStart(+b.dataset.exam);
 else if(b.dataset.eo!==undefined)examPick(+b.dataset.eo);
 else if(b.dataset.ei!==undefined)examGo(+b.dataset.ei);
});
document.addEventListener('change',e=>{if(e.target.dataset.set==='noTimer')render()});
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||view()!=='exam'||!examOn()||$('#dlg').open)return;
 const x=S.exam;
 if(/^[1-5]$/.test(e.key))examPick(x.perm[x.list[x.i]][e.key-1]);
 else if(e.key==='Enter'&&(!e.target.closest('button')||e.target.matches('.pick'))){e.preventDefault();x.i<x.list.length-1?examGo(x.i+1):A.exDone()}
});
setInterval(tick,1000);
