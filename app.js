const $=id=>document.getElementById(id);
let subjects=[],questions=[],currentSubject=null,session=[],index=0,answered=false,selected=null,drawing=false;
const today=()=>new Date().toLocaleDateString('en-CA');
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
async function loadJson(name){
 const paths=[`data/${name}`,`./${name}`];
 for(const path of paths){try{const r=await fetch(path,{cache:'no-store'});if(r.ok)return await r.json()}catch(e){}}
 throw new Error(`Could not load ${name}. Check that the file is in the repository root or in the data folder.`);
}
async function init(){
 const [s,q]=await Promise.all([loadJson('subjects.json'),loadJson('demo-questions.json')]);
 subjects=s;questions=q;renderSubjects();renderStats();renderHistory();restoreDraw();
}
function renderSubjects(){
 const groups=[['GENED','GENERAL EDUCATION'],['PROFED','PROFESSIONAL EDUCATION'],['MAJORS','MAJORITY / TLE']];
 $('subjectGroups').innerHTML=groups.map(([key,label])=>`<div class="group-title">${label}</div><div class="subject-list">${subjects.filter(x=>x.group===key).map(x=>`<div class="subject-item"><span>${x.id}</span>${x.name}</div>`).join('')}</div>`).join('');
}
function getDraw(){
 const draws=read('letlottery_draws',{}),day=today();
 if(draws[day])return draws[day];
 const dates=Object.keys(draws).sort();const prev=dates.length?draws[dates[dates.length-1]].subjectId:null;
 const pool=subjects.filter(s=>s.id!==prev);
 const pick=pool[Math.floor(Math.random()*pool.length)];
 draws[day]={subjectId:pick.id,date:day};save('letlottery_draws',draws);return draws[day];
}
function restoreDraw(){const d=read('letlottery_draws',{})[today()];if(d)showDraw(d.subjectId,false)}
function showDraw(id,animate=true){
 currentSubject=subjects.find(s=>s.id===id);
 if(!currentSubject)return;
 $('drawResult').innerHTML=`<div class="lottery-icon">🌸 ✨</div><div class="draw-group">${groupName(currentSubject.group)}</div><div class="draw-name">${currentSubject.name}</div><p>Today's selected subject · おめでとう!</p>`;
 $('scrollWrap').querySelector('.fortune-scroll b').textContent='大吉';
 $('drawBtn').textContent='START DEMO QUESTIONS →';
 $('drawBtn').onclick=startQuiz;
 $('drawNote').textContent='The draw is locked for today. This subject may return on a future day.';
 $('drawPrompt').textContent='TODAY’S FORTUNE HAS BEEN REVEALED';
 $('drawStage').classList.remove('is-drawing');
 if(animate){$('drawStage').classList.remove('reveal');void $('drawStage').offsetWidth;$('drawStage').classList.add('reveal');}
}
function groupName(group){return group==='GENED'?'GENERAL EDUCATION':group==='PROFED'?'PROFESSIONAL EDUCATION':'MAJORITY / TLE'}
function petals(count=22){
 const symbols=['✿','❀','✧'];
 for(let i=0;i<count;i++){
  const el=document.createElement('span');el.className='sakura-petal';el.textContent=symbols[Math.floor(Math.random()*symbols.length)];
  el.style.setProperty('--left',`${Math.random()*100}vw`);el.style.setProperty('--duration',`${2.4+Math.random()*2.8}s`);
  el.style.setProperty('--size',`${10+Math.random()*12}px`);el.style.setProperty('--drift',`${-90+Math.random()*180}px`);
  document.body.appendChild(el);setTimeout(()=>el.remove(),5600);
 }
}
async function drawWithAnimation(){
 if(drawing)return;
 drawing=true;
 const btn=$('drawBtn');btn.disabled=true;btn.textContent='SHAKING THE FORTUNE BOX…';
 const stage=$('drawStage');stage.classList.remove('reveal');stage.classList.add('is-drawing');
 $('drawPrompt').textContent='SHAKING… GOOD FORTUNE IS ON ITS WAY';
 $('drawResult').innerHTML='<div class="lottery-icon">🌸</div><h2>Choosing your subject…</h2><p>One subject. One challenge. Your daily fortune awaits.</p>';
 $('scrollWrap').style.height='0';$('scrollWrap').style.opacity='0';petals(26);
 await new Promise(resolve=>setTimeout(resolve,4300));
 const d=getDraw();
 stage.classList.remove('is-drawing');showDraw(d.subjectId,true);petals(18);
 btn.disabled=false;drawing=false;
}
$('drawBtn').addEventListener('click',drawWithAnimation);
function startQuiz(){
 const available=questions.filter(q=>q.subjectId===currentSubject.id);
 if(!available.length){alert('The complete question pack for this subject has not been added yet. The app foundation is ready; question packs will be added after they are written and verified.');return}
 session=available.slice();index=0;answered=false;selected=null;
 $('homeView').classList.add('hidden');$('quizView').classList.remove('hidden');
 $('quizGroup').textContent=groupName(currentSubject.group);
 $('quizSubject').textContent=currentSubject.name;$('batchLabel').textContent='DEMO MODE';renderQuestion();
}
function renderQuestion(){
 const q=session[index];answered=false;selected=null;
 $('feedback').classList.add('hidden');$('nextBtn').classList.add('hidden');
 $('questionCount').textContent=`Question ${index+1} / ${session.length}`;$('topicLabel').textContent=q.topic;
 $('progressFill').style.width=`${index/session.length*100}%`;$('questionText').textContent=q.question;
 $('options').innerHTML=q.options.map(o=>{const letter=o[0];return `<button class="option" data-letter="${letter}"><span class="letter">${letter}</span><span>${o.slice(3)}</span></button>`}).join('');
 document.querySelectorAll('.option').forEach(b=>b.addEventListener('click',()=>submitAnswer(b.dataset.letter)));
}
function submitAnswer(letter){
 if(answered)return;answered=true;selected=letter;const q=session[index],correct=letter===q.answer;
 document.querySelectorAll('.option').forEach(b=>{b.disabled=true;if(b.dataset.letter===q.answer)b.classList.add('correct');if(b.dataset.letter===letter&&!correct)b.classList.add('incorrect')});
 const clues=(q.clues||[]).map(c=>`<div class="clue"><strong>“${c.phrase}”</strong><br><span class="arrow">↓ CLUE POINTS TO ↓</span><br>${c.meaning}</div>`).join('');
 const wrong=Object.entries(q.wrongOptions||{}).map(([k,v])=>`<div class="wrong"><strong>${k}:</strong> ${v}</div>`).join('');
 $('feedback').innerHTML=`<h3 style="color:${correct?'var(--green)':'var(--red)'}">${correct?'✓ Correct!':'✕ Not quite — the correct answer is '+q.answer}</h3><p><strong>Why this answer?</strong> ${q.explanation}</p><h3>Question Clue Breakdown</h3><p>These exact phrases in the question point toward the concept:</p>${clues}<h3>Why the other options are incorrect</h3>${wrong}`;
 $('feedback').classList.remove('hidden');$('nextBtn').classList.remove('hidden');$('nextBtn').textContent=index===session.length-1?'FINISH DEMO →':'NEXT QUESTION →';
}
$('nextBtn').addEventListener('click',()=>{if(index<session.length-1){index++;renderQuestion()}else finishQuiz()});
function finishQuiz(){
 const rec=read('letlottery_history',[]);rec.unshift({date:today(),subject:currentSubject.name,score:'Demo completed',count:session.length});save('letlottery_history',rec.slice(0,30));
 $('quizView').classList.add('hidden');$('homeView').classList.remove('hidden');renderHistory();renderStats();
}
$('backBtn').addEventListener('click',()=>{$('quizView').classList.add('hidden');$('homeView').classList.remove('hidden')});
function renderHistory(){const h=read('letlottery_history',[]);$('history').innerHTML=h.length?h.slice(0,5).map(x=>`<div class="history-row"><span><strong>${x.subject}</strong><br><small>${x.date}</small></span><strong>${x.score}</strong></div>`).join(''):'Your completed challenges will appear here.'}
function renderStats(){const h=read('letlottery_history',[]);$('daysDone').textContent=h.length;$('bestScore').textContent='—'}
$('helpBtn').onclick=()=>$('helpModal').classList.remove('hidden');$('closeHelp').onclick=()=>$('helpModal').classList.add('hidden');
init().catch(e=>{console.error(e);$('drawResult').innerHTML='<div class="lottery-icon">🌸</div><h2>Could not load the subject list</h2><p>Please check that subjects.json and demo-questions.json are uploaded.</p>';$('drawBtn').disabled=true});
