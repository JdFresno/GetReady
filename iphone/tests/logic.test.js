// Pruebas de lógica sin navegador: stubs mínimos de DOM/localStorage.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const store=new Map();
const el=()=>({innerHTML:'',classList:{add(){},remove(){}},style:{},querySelectorAll:()=>[],
  addEventListener(){},getBoundingClientRect:()=>({width:80}),getContext:()=>new Proxy({},{get:()=>()=>{}})});
const sandbox={console,performance,setTimeout,clearTimeout,structuredClone,
  localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
  document:{querySelector:()=>el(),querySelectorAll:()=>[],addEventListener(){},hidden:false},
  navigator:{},location:{protocol:'file:'},requestAnimationFrame:()=>0,cancelAnimationFrame(){}};
sandbox.window=sandbox;sandbox.window.matchMedia=()=>({matches:false});
sandbox.window.addEventListener=()=>{};sandbox.window.scrollTo=()=>{};
vm.createContext(sandbox);
for(const f of ['data.js','poses.js','guides.js','app.js'])
  vm.runInContext(fs.readFileSync(__dirname+'/../'+f,'utf8'),sandbox,{filename:f});
const T=sandbox.window.__GETREADY_TEST__;
assert(T,'test hooks');
const ex=T.exampleWorkouts();
const fuerza=ex.find(w=>w.name==='Fuerza en casa');
assert.strictEqual(T.fmtClock(T.totalDuration(fuerza)),'13:22','Fuerza en casa 13:22');
const steps=T.planSteps(fuerza);
assert.strictEqual(steps.filter(s=>s.phase===0).length,1,'inicio una vez');
assert.strictEqual(steps.filter(s=>s.phase===1).length,15,'principal 3x5');
assert.strictEqual(steps.filter(s=>s.exercise==='Flexiones').length,5);
assert(steps.filter(s=>s.phase===2).every(s=>s.setId==='sol1'),'final secuencia');
assert.strictEqual(steps.filter(s=>s.phase===2).length,12,'sol1 12 posiciones');
const sun=ex.find(w=>w.name.startsWith('Saludos al sol'));
assert.strictEqual(T.fmtClock(T.totalDuration(sun)),'7:55','saludos mañana 7:55');
const moon=ex.find(w=>w.name.startsWith('Saludo a la luna'));
assert.strictEqual(T.fmtClock(T.totalDuration(moon)),'10:59','luna noche 10:59');
const all=T.allExercises();
assert.strictEqual(all.filter(e=>!e.setId).length,59,'59 ejercicios');
assert.strictEqual(all.filter(e=>e.setId).length,4,'4 secuencias');
// Selector desde Circuito: Correr y Saludo al sol 1 son de otras secciones (rank 2),
// Flexiones es de Circuito (rank 0), Burpees recomendado también en Circuito (rank 1).
const rank=name=>{const e=all.find(x=>x.name===name);
  return T.selectorRank(T.exerciseSections(e.name,e.kind),1);};
assert.strictEqual(rank('Flexiones'),0);assert.strictEqual(rank('Burpees'),1);
assert.strictEqual(rank('Correr'),2);assert.strictEqual(rank('Saludo al sol 1'),2);
assert.strictEqual(rank('Guerrero I'),2);
// Persistencia: el estado inicial se guardó al crear ejemplos o queda en memoria.
const st=T.getState();assert(st.workouts.length===10,'10 ejemplos');
assert.strictEqual(new Set(st.workouts.map(w=>w.section)).size,4,'4 secciones con favoritos');
console.log('OK lógica GetReady iPhone: 13:22, 7:55, 10:59, selector, catálogo 59+4');
