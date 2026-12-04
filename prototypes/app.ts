const polish:Record<string,string> = {
  "Academy":"Akademia", "Practice contests":"Trening", "Studio":"Kreator", "Guide":"Instrukcje",
  "Playground": "Pracownia",
  "Exercises": "Zadania",
  "Progress": "Postępy",
  "Assembly playground": "Pracownia Assembly",
  "Learning prototype · Progress saved on this device": "Makieta edukacyjna · Postępy zapisują się na tym urządzeniu",
  "Observatory ticket": "Bilet do obserwatorium",
  "First steps": "Pierwsze kroki",
  "Print the number supplied at the entrance on the ticket. Read the number and print it.": "Wczytaj numer biletu i wypisz go na ekranie.",
  "Where can you keep the number?": "Gdzie możesz schować liczbę?",
  "Which box are you printing from?": "Z którego pudełka wypisujesz liczbę?",
  "Two extra seeds": "Dwa dodatkowe nasiona",
  "Arithmetic": "Liczenie",
  "Read the number of seeds. Plant two more and print the new total.": "Wczytaj liczbę nasion. Dosadź jeszcze dwa. Wypisz, ile masz teraz.",
  "How far apart are the input and the expected result?": "O ile wynik różni się od liczby na początku?",
  "After which step should the number in the box change?": "Po którym kroku powinna się zmienić liczba w pudełku?",
  "Mineral label": "Etykieta minerału",
  "Multiple steps": "Kilka kroków",
  "Print the Polish word “Okaz” (specimen) on the first line. Print the mineral number from the input on the second line.": "W pierwszej linii wypisz słowo „Okaz”. W drugiej wypisz wczytany numer minerału.",
  "Count the lines on the finished label.": "Policz linie na gotowej etykiecie.",
  "Which instruction moves the next output down a line?": "Jak przenieść kolejny napis do nowej linii?",
  "Read into": "Wczytaj do",
  "Set": "Ustaw",
  "Increase": "Zwiększ",
  "Decrease": "Zmniejsz",
  "Print box": "Wypisz pudełko",
  "Print text": "Wypisz napis",
  "Start a new line": "Przejdź do nowej linii",
  "Jump to": "Skocz do",
  "If": "Jeżeli",
  "Ready to run.": "Program gotowy.",
  "Next line": "Następna linia",
  "End": "Koniec",
  "Line": "Linia",
  "Program finished.": "Program zakończony.",
  "Choose a jump target.": "Wybierz cel skoku.",
  "Paused after 1000 steps. Check the jumps or use Step.": "Pauza po 1000 krokach. Sprawdź skoki lub naciśnij Krok.",
  "Enter a whole number within the range this prototype supports.": "Podaj liczbę całkowitą w zakresie makiety.",
  "Another number is needed. Add it to the input and try again.": "Brakuje liczby. Dopisz ją do liczb na start i spróbuj ponownie.",
  "The result is too large for this prototype.": "Wynik wykracza poza zakres makiety.",
  "Add your first instruction.": "Dodaj pierwszą instrukcję.",
  "Saving is unavailable. Your work will last only while this tab is open.": "Zapis jest niedostępny. Twoja praca pozostanie w otwartej karcie.",
  "Text": "Tekst",
  "Number": "Liczba",
  "Box": "Pudełko",
  "Copy from": "Skopiuj z",
  "Amount from": "Weź wartość z",
  "Compare with": "Porównaj z",
  "Source box": "Pudełko źródłowe",
  "Comparison": "Porównanie",
  "Value source for line": "Źródło wartości w linii",
  "Number for line": "Liczba w linii",
  "Instruction": "Instrukcja",
  "Destination or print box on line": "Pudełko w linii",
  "Remove line": "Usuń linię",
  "Go to": "Cel skoku",
  "If yes": "Jeśli tak",
  "If no": "Jeśli nie",
  "Pick a challenge": "Wybierz zadanie",
  "Your progress": "Twoje postępy",
  "Choose a story to play with numbers.": "Wybierz przygodę z liczbami.",
  " of 3 exercises solved on this device.": " z 3 zadań rozwiązanych na tym urządzeniu.",
  "Solved": "Rozwiązane",
  "Started": "Rozpoczęte",
  "New": "Nowe",
  "Code playground": "Pracownia kodu",
  "Try one step. What number lands in box A?": "Naciśnij Krok. Jaka liczba trafi do pudełka A?",
  "Example & hints": "Przykład i podpowiedzi",
  "Input": "Wejście",
  "Show a hint": "Pokaż podpowiedź",
  "Another hint": "Kolejna podpowiedź",
  "Your program": "Twój program",
  "Starting numbers": "Liczby na start",
  "＋ Add instruction": "＋ Dodaj instrukcję",
  "Watch the boxes": "Obserwuj pudełka",
  "▶ Step": "▶ Krok",
  "Run all": "Uruchom całość",
  "↺ Restart": "↺ Od początku",
  "Program output": "Wynik programu",
  "Check solution": "Sprawdź rozwiązanie",
  "✓ Output matches": "✓ Wynik się zgadza",
  "Try again": "Spróbuj ponownie",
  "input": "wejście",
  "Expected output": "Oczekiwany wynik",
  "Your output": "Twój wynik",
  "(empty)": "(pusto)",
  "Exercise solved!": "Zadanie rozwiązane!",
  "Compare the results": "Porównaj wyniki",
  "Back to exercises": "Wróć do zadań"
}
let language='pl'
try{if(localStorage.getItem('pudelkowo-language')==='en')language='en'}catch{}
function t(text:string){return language==='pl'?(polish[text]??text):text}
function message(text:string):string{
 const match=/^(Next line|Line) (\d+)\.(.*)$/.exec(text)
 return match?t(match[1])+' '+match[2]+'.'+(match[3]?' '+t(match[3].trim()):''):t(text)
}
type Branch = {comparison:string, yes:string, no:string}
type Line = [number,string,string,Branch?]
type Draft = {lines:Line[], input:string}
type Task = {title:string,level:string,brief:string,hints:string[],tests:[number,string][]}
const tasks:Task[]=[
 {title:'Observatory ticket',level:'First steps',brief:'Print the number supplied at the entrance on the ticket. Read the number and print it.',hints:['Where can you keep the number?','Which box are you printing from?'],tests:[[4,'4'],[0,'0'],[17,'17']]},
 {title:'Two extra seeds',level:'Arithmetic',brief:'Read the number of seeds. Plant two more and print the new total.',hints:['How far apart are the input and the expected result?','After which step should the number in the box change?'],tests:[[2,'4'],[0,'2'],[9,'11']]},
 {title:'Mineral label',level:'Multiple steps',brief:'Print the Polish word “Okaz” (specimen) on the first line. Print the mineral number from the input on the second line.',hints:['Count the lines on the finished label.','Which instruction moves the next output down a line?'],tests:[[6,'Okaz\n6'],[10,'Okaz\n10']]}
]
const names=['Read into','Set','Increase','Decrease','Print box','Print text','Start a new line','Jump to','If']
const letters=['A','B','C','D']
const esc=(v:unknown)=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const options=(items:string[],selected:string)=>items.map(item=>`<option value="${esc(item)}" ${item===selected?'selected':''}>${esc(t(item))}</option>`).join('')
const app=document.querySelector<HTMLElement>('#app')!
let saved:{drafts:Record<string,Draft>,done:Record<string,boolean>}={drafts:{},done:{}}
try{const data=JSON.parse(localStorage.getItem('pudelkowo-v1')||'null');if(data?.drafts&&data?.done)saved=data}catch{}
function save(){try{localStorage.setItem('pudelkowo-v1',JSON.stringify(saved))}catch{document.querySelector('#notice')!.textContent=t('Saving is unavailable. Your work will last only while this tab is open.')}}
let key='', draft:Draft,task:Task|undefined
function fresh(){return {boxes:{A:0,B:0,C:0,D:0} as Record<string,number>,pc:0,used:0,steps:0,condition:null as boolean|null,out:'',message:'Ready to run.'}}
let state=fresh()
function advance(s:ReturnType<typeof fresh>,input:string,program:Line[]=draft.lines){
 s.condition=null
 const [op,b,v,branch]=program[s.pc], tokens=input.trim()?input.trim().split(/\s+/):[]
 const number=(token:string)=>{if(!/^[+-]?\d+$/.test(token)||!Number.isSafeInteger(Number(token)))throw Error('Enter a whole number within the range this prototype supports.');return Number(token)}
 if(op===0){if(s.used>=tokens.length)throw Error('Another number is needed. Add it to the input and try again.');s.boxes[b]=number(tokens[s.used]);s.used++}
 if(op>=1&&op<=3){const n=letters.includes(v)?s.boxes[v]:number(v);const result=op===1?n:s.boxes[b]+(op===2?n:-n);if(!Number.isSafeInteger(result))throw Error('The result is too large for this prototype.');s.boxes[b]=result}
 if(op>=4&&op<=6&&s.out.length+(op===4?String(s.boxes[b]).length:op===5?v.length:1)>16384)throw Error(tr('Zatrzymano: za długi wydruk.','Stopped: output limit reached.'))
 if(op===4)s.out+=s.boxes[b]
 if(op===5)s.out+=v
 if(op===6)s.out+='\n'
 let next=s.pc+1
 if(op===7||op===8){
  let target=branch?.yes??'next'
  if(op===8){
   const left=s.boxes[b], right=letters.includes(v)?s.boxes[v]:number(v)
   const tests:Record<string,boolean>={'<':left<right,'≤':left<=right,'=':left===right,'≠':left!==right,'>':left>right,'≥':left>=right}
   s.condition=tests[branch?.comparison??'='];if(!s.condition)target=branch?.no??'end'
  }
  if(target==='end')next=program.length
  else if(target!=='next'){
   next=Number(target)-1
   if(!Number.isInteger(next)||next<0||next>=program.length)throw Error('Choose a jump target.')
  }
 }
 s.steps++;s.pc=next;s.message=s.pc===program.length?'Program finished.':'Next line '+(s.pc+1)+'.'
}
function execute(s:ReturnType<typeof fresh>,input:string,once=false,program:Line[]=draft.lines){
 try{if(!program.length)throw Error('Add your first instruction.');let steps=0;while(s.pc<program.length){if(++steps>1000)throw Error("Paused after 1000 steps. Check the jumps or use Step.");advance(s,input,program);if(once)break}return true}
 catch(e){s.message='Line '+(s.pc+1)+'. '+(e as Error).message;return false}
}
function operand(op:number, value:string, target:string, i:number) {
 if(op===5)return `<label>${t('Text')} <input data-field="value" value="${esc(value)}"></label>`
 if((op<1||op>3)&&op!==8)return ''
 const box=letters.includes(value)
 const choices=(items:string[],selected:string,field:string)=>items.map(item=>
  `<button data-${field}="${item}" aria-pressed="${item===selected}">${t(item)}</button>`).join('')
 return `<div class="operand"><span>${t(op===1?'Copy from':op===8?'Compare with':'Amount from')}</span>
 <div class="switch" role="group" aria-label="${t('Value source for line')} ${i+1}">${choices(['Number','Box'],box?'Box':'Number','source')}</div>
 ${box?`<div class="switch letters" role="group" aria-label="${t('Source box')}">${choices(letters,value,'letter')}</div>`:
 `<input data-field="value" aria-label="${t('Number for line')} ${i+1}" inputmode="numeric" value="${esc(value)}">`}
 ${op===1&&box?`<small>${language==='pl'?`Skopiuj liczbę z ${value} do ${target}.`:`Copy the number in ${value} into ${target}.`}</small>`:''}</div>`
}
function branchControls(field:string,selected:string,label:string){
 const targets=['next',...draft.lines.map((_,i)=>String(i+1)),'end']
 return `<label>${t(label)} <select data-field="${field}">${targets.map(target=>
  `<option value="${target}" ${target===selected?'selected':''}>${target==='next'?t('Next line'):target==='end'?t('End'):t('Line')+' '+target}</option>`).join('')}</select></label>`
}
function rows(){return draft.lines.map(([op,b,v,branch],i)=>`<div class="row" data-i="${i}"><strong>${i+1}</strong><select aria-label="${t('Instruction')} ${i+1}" data-field="op">${options(names,names[op])}</select>${op<5||op===8?`<select aria-label="${t('Destination or print box on line')} ${i+1}" data-field="box">${options(letters,b)}</select>`:''}<button class="remove" data-remove="${i}" aria-label="${t('Remove line')} ${i+1}">×</button>${op===8?`<select data-field="comparison" aria-label="${t('Comparison')}">${options(['<','≤','=','≠','>','≥'],branch?.comparison??'=')}</select>`:''}${operand(op,v,b,i)}${op>=7?`<div class="operand">${branchControls('yes',branch?.yes??'next',op===7?'Go to':'If yes')}${op===8?branchControls('no',branch?.no??'end','If no'):''}</div>`:''}</div>`).join('')}
function monitor(){
 const stepCount=document.querySelector('#trace-steps');if(stepCount)stepCount.textContent=String(state.steps)
 document.querySelector('#boxes')!.innerHTML=letters.map(b=>`<div class="box"><span>${b}</span><b>${state.boxes[b]}</b></div>`).join('')
 document.querySelector('#console')!.textContent=state.out
 document.querySelector('#status')!.textContent=message(state.message)
 app.querySelectorAll('.row').forEach((el,i)=>el.classList.toggle('active',i===state.pc))
}
function reset(){clearDebug();const log=document.querySelector('#history');if(log)log.textContent='';state=fresh();document.querySelector('#results')!.innerHTML='';monitor();save()}
function render(){
 key=location.hash.slice(1)||'academy';task=/^zadanie-[0-2]$/.test(key)?tasks[Number(key.slice(-1))]:undefined
 stopDemo();clearInterval(timer)
 if(debugKey!==key){breaks=new Set();clearDebug();debugKey=key}
 if(key==='quality-1'){task=tasks[1];saved.drafts[key]??={input:'3',lines:[[0,'A',''],[1,'B','A'],[2,'B','1'],[2,'B','1'],[4,'B','']]}}
 const list=key==='zadania',progress=key==='postepy'
 document.querySelectorAll('nav a').forEach(a=>{if(a.getAttribute('href')==='#'+(task?'zadania':key))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})
 if(renderLearning())return
 if(list||progress){
 app.innerHTML=`<h1>${t(list?'Pick a challenge':'Your progress')}</h1><p>${list?t('Choose a story to play with numbers.'):Object.keys(saved.done).length+t(' of 3 exercises solved on this device.')}</p><div class="cards">`+tasks.map((exercise,i)=>{const id='zadanie-'+i;return `<a class="story" href="#${id}"><span class="picture" aria-hidden="true">${['🔭','🌱','💎'][i]}</span><small>${t(exercise.level)} · ${t(saved.done[id]?'Solved':saved.drafts[id]?'Started':'New')}</small><h2>${t(exercise.title)} →</h2></a>`}).join('')+'</div>';decoratePage();return}
 if(/^example-[0-8]$/.test(key))saved.drafts[key]??=structuredClone(samples[routePart()]);else if(!task&&key!=='imported'&&!(key.startsWith('shelf-')&&Object.hasOwn(saved.drafts,key)))key='pracownia'
 draft=saved.drafts[key]??={lines:task?[]:[[0,'A',''],[2,'A','1'],[4,'A','']],input:String(task?.tests[0][0]??3)}
 state=fresh()
 app.innerHTML=`<div class="hero"><div><h1>${t(task?.title??'Code playground')}</h1><p>${t(task?.brief??'Try one step. What number lands in box A?')}</p></div><div class="toy" aria-hidden="true"><i></i></div></div>
 ${task?`<details><summary>${t('Example & hints')}</summary>${t('Input')}: ${task.tests[0][0]}<pre>${task.tests[0][1]}</pre><details><summary>${t('Show a hint')}</summary><p>${t(task.hints[0])}</p><details><summary>${t('Another hint')}</summary>${t(task.hints[1])}</details></details></details>`:''}
 <div class="grid"><section class="bench"><h2>${t('Your program')}</h2><label class="input">${t('Starting numbers')} <input id="input" value="${esc(draft.input)}" placeholder="3 8"></label><div id="rows">${rows()}</div><button id="add">${t('＋ Add instruction')}</button></section>
 <section class="stage"><h2>${t('Watch the boxes')}</h2><div class="boxes" id="boxes"></div>
 <div class="controls"><button class="primary" id="step">${t('▶ Step')}</button><button id="run">${t('Run all')}</button><button id="restart">${t('↺ Restart')}</button></div><p role="status" id="status"></p><h3>${t('Program output')}</h3><pre id="console"></pre></section></div>
 ${task?`<button class="primary" id="check">${t('Check solution')}</button>`:''}<div id="results" aria-live="polite"></div>`;monitor();save();decoratePage()
}
function redraw(){document.querySelector('#rows')!.innerHTML=rows();reset();decorateEditor()}
app.oninput=e=>{const el=e.target as HTMLInputElement;if(el.id==='input')draft.input=el.value;else if(el.dataset.field==='value')draft.lines[Number(el.closest<HTMLElement>('.row')!.dataset.i)][2]=el.value;else return;reset()}
app.onchange=e=>{const el=e.target as HTMLSelectElement;if(el.tagName!=='SELECT')return;const row=el.closest<HTMLElement>('.row');if(!row)return;const line=draft.lines[Number(row.dataset.i)];if(el.dataset.field==='op'){line[0]=names.indexOf(el.value);line[2]=line[0]===5?'':'1';redraw()}else{if(el.dataset.field==='box')line[1]=el.value
 else{const branch=line[3]??={comparison:'=',yes:'next',no:'end'};branch[el.dataset.field as keyof Branch]=el.value}
 redraw()}}
app.onclick=e=>{const el=(e.target as HTMLElement).closest('button');if(!el)return
 if(el.dataset.source||el.dataset.letter){
  const i=Number(el.closest<HTMLElement>('.row')!.dataset.i)
  const line=draft.lines[i]
  if(el.getAttribute('aria-pressed')==='true')return
  line[2]=el.dataset.letter??(el.dataset.source==='Box'?letters.find(b=>b!==line[1])!:'1')
  redraw()
  const selector=el.dataset.letter?'[data-letter][aria-pressed="true"]':'[data-source][aria-pressed="true"]'
  app.querySelector<HTMLButtonElement>(`[data-i="${i}"] ${selector}`)?.focus()
 }
 if(el.id==='add'){draft.lines.push([0,'A','']);redraw();app.querySelector<HTMLSelectElement>('.row:last-child select')?.focus()}
 if(el.dataset.remove!==undefined){const removed=Number(el.dataset.remove)+1;draft.lines.splice(removed-1,1);breaks=new Set([...breaks].filter(i=>i!==removed-1).map(i=>i>=removed?i-1:i))
  for(const line of draft.lines){if(!line[3])continue
   for(const field of ['yes','no'] as const){const n=Number(line[3][field])
    if(n===removed)line[3][field]='next'
    else if(n>removed)line[3][field]=String(n-1)
   }
  }
  redraw()}
 if(el.id==='restart')reset()
 if(el.id==='step'){stopDemo();if(state.pc===draft.lines.length){state=fresh();clearDebug()}paused=true;debugStep()}
 if(el.id==='run')startDemo()
 if(el.id==='stop'){stopDemo();paused=true;state.message=tr('Zatrzymano','Stopped');monitor()}
 if(el.id==='check'&&task){let passed=true;let peak=0;const results=task.tests.map(([input,expected],i)=>{const s=fresh();const ok=execute(s,String(input))&&s.out===expected;peak=Math.max(peak,s.steps);passed=passed&&ok;return `<article><h2>${t(ok?'✓ Output matches':'Try again')} · ${t('input')} ${input}</h2>${t('Expected output')}<pre>${esc(expected)}</pre>${t('Your output')}<pre>${esc(s.out)||t('(empty)')}</pre>${esc(message(s.message))}${ok?'':`<details><summary>${tr('Pokaż odstępy','Show whitespace')}</summary><pre>${[expected,s.out].map(v=>esc(v.replaceAll(' ','·').replaceAll('\n','↵\n'))+' ⌁').join('\n')}</pre></details>${button('replay-'+i,tr('Użyj tych danych','Use this input'))}`}</article>`});if(passed){saved.done[key==='quality-1'?'zadanie-1':key]=true;save()}document.querySelector('#results')!.innerHTML=`<h2>${t(passed?'Exercise solved!':'Compare the results')}</h2>`+(passed&&key==='quality-1'?qualitySummary(draft.lines,peak):'')+results.join('')+`<a href="#zadania">${t('Back to exercises')}</a>`}
}
function translateShell(){
 document.documentElement.lang=language
 document.title='Pudełkowo · '+t('Assembly playground')
 document.querySelectorAll<HTMLElement>('[data-label]').forEach(el=>el.textContent=t(el.dataset.label!))
 document.querySelectorAll<HTMLButtonElement>('[data-language]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.language===language)))

}
document.querySelectorAll<HTMLButtonElement>('[data-language]').forEach(button=>button.onclick=()=>{
 if(button.dataset.language===language)return
 const previous=state
 const opened=Array.from(app.querySelectorAll('details'),el=>el.open)
 const checked=Boolean(document.querySelector('#results article'))
 language=button.dataset.language!
 try{localStorage.setItem('pudelkowo-language',language)}catch{}
 translateShell();render()
 if(document.querySelector('#boxes')){state=previous;monitor()}
 app.querySelectorAll('details').forEach((el,i)=>el.open=opened[i])
 if(checked)document.querySelector<HTMLButtonElement>('#check')?.click()
})
translateShell()
window.onhashchange=render
render()
