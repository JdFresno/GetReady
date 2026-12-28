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
for(const f of ['mobility.js','data.js','poses.js','guides.js','app.js'])
  vm.runInContext(fs.readFileSync(__dirname+'/../'+f,'utf8'),sandbox,{filename:f});
const T=sandbox.window.__GETREADY_TEST__;
assert(T,'test hooks');
assert.strictEqual(T.VERSION,'4.0','versión 4.0');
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
assert.strictEqual(all.filter(e=>!e.setId).length,107,'107 ejercicios (75 + 32 v4)');
assert.strictEqual(all.filter(e=>e.setId).length,4,'4 secuencias');
// Selector desde Circuito: Correr y Saludo al sol 1 son de otras secciones (rank 2),
// Flexiones es de Circuito (rank 0), Burpees recomendado también en Circuito (rank 1).
const rank=name=>{const e=all.find(x=>x.name===name);
  return T.selectorRank(T.exerciseSections(e.name,e.kind),1);};
assert.strictEqual(rank('Flexiones'),0);assert.strictEqual(rank('Burpees'),1);
assert.strictEqual(rank('Correr'),2);assert.strictEqual(rank('Saludo al sol 1'),2);
assert.strictEqual(rank('Guerrero I'),2);
assert.strictEqual(rank('Círculos de brazos'),0,'calentamiento sin sección propia -> Circuito');
// Persistencia: el estado inicial se guardó al crear ejemplos o queda en memoria.
const st=T.getState();assert(st.workouts.length===10,'10 ejemplos');
assert.strictEqual(new Set(st.workouts.map(w=>w.section)).size,4,'4 secciones con favoritos');

// ---- v4: catálogos generados del núcleo ----
const MOB=T.MOB;
assert.strictEqual(MOB.groups.length,18,'18 grupos musculares');
assert.strictEqual(Object.keys(MOB.muscles).length,75,'75 ejercicios mapeados');
assert.strictEqual(MOB.warmups.length,31,'31 calentamientos');
assert.strictEqual(MOB.stretches.length,36,'36 estiramientos');
assert.strictEqual(MOB.builtin.length,107,'BUILTIN 107');
assert.strictEqual(Object.keys(T.POSES).length,107,'107 muñecos (76 + 31 v4)');
for(const d of[...MOB.warmups,...MOB.stretches]){
  assert(T.POSES[d.figureId],'muñeco de '+d.name);
  const guide=T.mobilityGuide(d.kind===4?6:7,d.id);
  assert(guide&&guide.steps.length>=3,'guía i de '+d.name);
  assert.strictEqual(guide.shortSteps.length,guide.steps.length,'guía corta de '+d.name);}
assert.strictEqual(T.POSES['circulos-de-munecas'].scene[0],'v4','ampliación manos');
assert.strictEqual(T.POSES['circulos-de-munecas'].frames[0].length,40,'20 articulaciones');
for(const g of MOB.groups)
  assert(MOB.stretches.some(d=>d.group===g.id),'estiramiento principal para '+g.id);

// ---- v4: sugeridos de Fuerza en casa (mismo resultado que el núcleo Java) ----
const warm=T.suggestWarmups(structuredClone(fuerza));
assert.strictEqual(warm.map(s=>s.def.name).join('|'),
  ['Círculos de brazos','Muñecas en cuadrupedia','Dead bug',
   'Extensión de codos sobre la cabeza sin peso'].join('|'),'calentamientos Fuerza en casa');
assert.strictEqual(warm.map(s=>s.reason).join('|'),
  ['para Flexiones y Dominadas','para Dominadas y Flexiones',
   'para Abdominales y Flexiones','para Flexiones y Dominadas'].join('|'),'razones calentamiento');
assert(warm.every(s=>s.segment.mode===6&&s.segment.origin===1),'segmentos warmup sugeridos');
assert.strictEqual(T.suggestionsTotalSeconds(warm),30+3+20+3+30+3+20,'total calentamientos');
const stretch=T.suggestStretches(structuredClone(fuerza));
assert.strictEqual(stretch.map(s=>s.def.name).join('|'),
  ['Apertura de pecho en marco de puerta','Mano tras la cabeza','Bíceps en pared',
   'Talón al glúteo de pie','Perro boca arriba','Niño'].join('|'),'estiramientos Fuerza en casa');
assert.strictEqual(stretch.map(s=>s.reason).join('|'),
  ['por Flexiones y Brazos arriba','por Flexiones y Dominadas','por Dominadas',
   'por Correr y Zancada baja','por Abdominales y Flexiones',
   'por Dominadas y Flexiones'].join('|'),'razones estiramiento');
assert(stretch.every(s=>s.segment.mode===7&&s.segment.origin===1),'segmentos stretch sugeridos');
assert.strictEqual(stretch.length,6,'máximo 6 estiramientos');
assert.strictEqual(T.suggestionsTotalSeconds(stretch),
  60+5+60+5+60+5+60+5+30+5+30,'total estiramientos con transiciones');
// Sin cardio en Inicio, el calentamiento abre con bloque general.
const noStart=structuredClone(fuerza);noStart.start=[];
const warmNoStart=T.suggestWarmups(noStart);
assert.strictEqual(warmNoStart[0].groupId,'general','abre con general sin cardio');
assert(warmNoStart.length<=6,'máx 6 con general');
// Cobertura: pecho ya en Final no se repite y el máximo baja.
const withChest=structuredClone(fuerza);
withChest.end.push(T.segMobility(T.stretchDef('apertura-de-pecho-en-marco-de-puerta'),0));
const covered=T.suggestStretches(withChest);
assert(covered.length<=5,'máx 5 con uno ya presente');
assert(!covered.some(s=>s.groupId==='pecho'),'no repite pecho cubierto');
// Vacío: sin sugerencias.
assert.strictEqual(T.suggestStretches({start:[],segments:[],end:[],rounds:1}).length,0);
assert.strictEqual(T.suggestWarmups(null).length,0);

// ---- v4: plan por lados y transiciones 3/5 s ----
const planW={name:'Prueba v4',section:1,type:0,rounds:1,
  start:[T.segMobility(T.warmupDef('circulos-de-brazos'),1),
         T.segMobility(T.warmupDef('rotacion-toracica'),0)],
  segments:[{exercise:'Flexiones',value:40,mode:1}],
  end:[T.segMobility(T.stretchDef('apertura-de-pecho-en-marco-de-puerta'),0),
       T.segMobility(T.stretchDef('nino'),0)]};
const plan=T.planSteps(planW);
const real=plan.filter(s=>!s.isTransition);
assert.strictEqual(real.length,7,'plan expande lados (1+2+1+2+1)');
assert.strictEqual(real[1].side,0);assert.strictEqual(real[2].side,1);
assert.strictEqual(plan.filter(s=>s.isTransition).map(s=>s.seconds).join(','),
  '3,3,3,5,5','transiciones calentamiento 3 / estiramiento 5');
assert.strictEqual(T.totalDuration(planW),
  30+3+20+3+20+3+40+30+5+30+5+30,'total con transiciones');
assert.strictEqual(T.segLabel(planW.end[0],planW),
  '0:30/lado · estiramiento · Pecho','etiqueta estiramiento');

// ---- v4: JSON ida y vuelta, datos antiguos y formato del núcleo ----
const exported=JSON.parse(JSON.stringify({workouts:[planW],custom:[
  {name:'Mi remo',kind:0,figureId:'generico',section:1,
   musclesP:['dorsal'],musclesS:['biceps','no-existe']}]}));
const imported=T.normalizeState(exported);
const iw=imported.workouts[0];
assert.strictEqual(iw.start[0].mode,6);assert.strictEqual(iw.start[0].mob,'circulos-de-brazos');
assert.strictEqual(iw.start[0].origin,1,'origen sugerido viaja en JSON');
assert.strictEqual(iw.end[0].mode,7);assert.strictEqual(iw.end[0].value,30);
assert.strictEqual(imported.custom[0].musclesP.join(','),'dorsal');
assert.strictEqual(imported.custom[0].musclesS.join(','),'biceps','grupo inválido filtrado');
// Formato del núcleo Java (e/v/mob/mSides/origin) al importar.
const core=T.normalizeState({workouts:[{name:'Núcleo',rounds:2,section:1,
  start:[{e:'Círculos de brazos',v:30,mode:6,mob:'circulos-de-brazos',origin:1}],
  segments:[{e:'Flexiones',v:40}],
  end:[{e:'Apertura de pecho en marco de puerta',v:30,mode:7,
        mob:'apertura-de-pecho-en-marco-de-puerta'}]}],
  custom:[{name:'X',kind:4,figure:'generico',musclesP:['pecho']}]});
assert.strictEqual(core.workouts[0].start[0].exercise,'Círculos de brazos');
assert.strictEqual(core.workouts[0].end[0].mode,7);
assert.strictEqual(core.custom[0].kind,4,'kind calentamiento');
assert.strictEqual(core.custom[0].figureId,'generico');
// Datos antiguos: sin campos nuevos queda como tiempo; modo futuro cae.
const old=T.normalizeState({workouts:[{name:'Viejo',rounds:1,
  segments:[{e:'Apertura de pecho en marco de puerta',v:30},
            {exercise:'Flexiones',value:40,mode:99}]}]});
assert.strictEqual(T.segMode(old.workouts[0].segments[0],old.workouts[0]),1,
  'fila antigua como tiempo');
assert.strictEqual(old.workouts[0].segments[0].value,30,'duración antigua conservada');
assert.strictEqual(T.segMode(old.workouts[0].segments[1],old.workouts[0]),1,
  'modo futuro cae a tiempo');
// mob sin modo recupera el modo del catálogo.
const partial=T.normalizeSegment({exercise:'Niño',value:30,mob:'nino'});
assert.strictEqual(partial.mode,7,'mob sin modo -> estiramiento');

// ---- i en todo ejercicio: guías 2-3 frases de los 75 originales ----
const normT=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const EXG=T.EX_GUIDES;
assert.strictEqual(Object.keys(EXG).length,47,'46 originales sin yoga + Genérico');
assert(EXG.generico&&EXG.generico.steps.length===3,'guía genérica del núcleo');
for(const g of Object.values(EXG)){
  assert(g.steps.length>=2&&g.steps.length<=3,'2-3 frases: '+g.title);
  assert(g.steps.every(s=>/[.!?]$/.test(s)),'frases cerradas: '+g.title);
  if(g.shortSteps)assert.strictEqual(g.shortSteps.length,g.steps.length,
    'shortSteps de '+g.title);
  if(g.alignment)assert.strictEqual((g.noteLabels||[]).join('|'),
    'Técnica|Error típico|Si cuesta','rótulos de '+g.title);}
const originals=Object.values(MOB.muscles).map(m=>m.name);
assert.strictEqual(originals.length,75);
let yogaCount=0,exerciseCount=0;
for(const name of originals){
  const r=T.resolveGuide(name,{});
  assert(r.guide&&r.guide.steps.length>=2,'guía i de '+name);
  assert.strictEqual(normT(r.guide.title),normT(name),'título guía de '+name);
  if(T.yogaGuide(name)&&!T.exerciseGuide(name))yogaCount++;
  else exerciseCount++;}
assert.strictEqual(yogaCount,29,'29 posturas con guía de yoga');
assert.strictEqual(exerciseCount,46,'46 con guía de ejercicio');
// Los 107 de serie y las 4 secuencias resuelven guía; un propio
// usa la de su muñeco o la genérica con su título.
for(const d of MOB.builtin){
  const r=T.resolveGuide(d.name,{figureId:d.figureId,kind:d.kind,
    mode:d.kind===4?6:d.kind===5?7:d.kind===3?4:undefined});
  assert(r.guide.steps.length>=2,'guía catálogo de '+d.name);}
for(const id of['sol1','sol2','sol3','luna']){
  const r=T.resolveGuide(id,{setId:id});
  assert(r.guide.steps.length>=4,'guía secuencia '+id);}
const customGuide=T.resolveGuide('Mi invento',{figureId:'generico'});
assert.strictEqual(customGuide.guide.title,'Mi invento');
assert.strictEqual(customGuide.guide.steps.length,3,'genérica 3 frases');
const dollGuide=T.resolveGuide('Flexiones con mochila',{figureId:'flexiones'});
assert.strictEqual(dollGuide.guide.title,'Flexiones','guía del muñeco');
assert(dollGuide.subtitle.includes('Flexiones'),'subtítulo muñeco');
// El modo manda: Sentadillas ejercicio vs calentamiento; Gato-vaca
// yoga vs calentamiento adaptado.
const sentTime=T.resolveGuide('Sentadillas',{mode:1});
const sentWarm=T.resolveGuide('Sentadillas',{mode:6});
assert.notStrictEqual(sentTime.guide.steps.join('|'),
  sentWarm.guide.steps.join('|'),'modo manda en Sentadillas');
assert.strictEqual(sentWarm.guide.title,'Sentadillas');
assert(sentWarm.guide.steps.join(' ').includes('ritmo cómodo'),
  'Sentadillas calentamiento es la guía de movilidad');
const gatoWarm=T.resolveGuide('Gato-vaca',{mode:6});
assert(gatoWarm.guide.steps[gatoWarm.guide.steps.length-1]
  .includes('Como calentamiento'),'Gato-vaca en Inicio');
const gatoYoga=T.resolveGuide('Gato-vaca',{mode:4});
assert(!gatoYoga.guide.steps.join(' ').includes('Como calentamiento'),
  'Gato-vaca en Yoga sin adaptar');

// ---- catálogo: espejo de ExerciseGuides.catalogGroups() ----
// Grupos por tipo CON solapes (un ejercicio en dos tipos aparece en
// ambos, con alsoIn «También en…»); total único de serie 107 (las 4
// secuencias y el Genérico se listan sin contar en ese total).
const groups=T.catalogGroups();
assert.strictEqual(groups.map(g=>g.name).join('|'),
  'Cardio|Circuito|Metrónomo|Yoga|Calentamientos|Estiramientos|Piscina|Descanso/Genérico',
  'grupos catálogo');
assert.strictEqual(groups.map(g=>g.entries.length).join(','),
  '7,38,25,33,31,36,4,2','conteos por tipo con solapes');
assert.strictEqual(T.catalogUniqueCount(),107,'total único 107');
const catalog=T.catalogEntries().filter(e=>!e.custom);
assert.strictEqual(catalog.length,176,'176 entradas con solapes');
const serieNames=new Set(T.MOB.builtin.map(d=>normT(d.name)));
assert.strictEqual(serieNames.size,107);
for(const g of groups){
  assert.strictEqual(new Set(g.entries.map(e=>normT(e.name))).size,
    g.entries.length,'sin duplicar dentro de '+g.name);
  for(const e of g.entries){
    assert(T.POSES[e.figureId],'muñeco catálogo '+e.name);
    const r=T.resolveGuide(e.name,{mode:e.mode,setId:e.setId,
      figureId:e.figureId,kind:e.kind});
    assert(r.guide&&r.guide.steps.length>=2,
      'i con guía en '+g.name+': '+e.name);}}
// Yoga = 29 posturas + 4 secuencias; Descanso/Genérico = 2.
const yoga=groups[3].entries;
assert.strictEqual(yoga.filter(e=>e.setId).length,4,'4 secuencias en Yoga');
assert.strictEqual(yoga.filter(e=>e.setId).map(e=>e.figureId).join(','),
  'montana-oracion,brazos-arriba,silla,montana-oracion',
  'muñecos de secuencia como el núcleo');
assert.strictEqual(groups[7].entries.map(e=>e.name).join('|'),
  'Descanso|Genérico');
// Solapes con «También en…» y guía según el modo del grupo.
const catIn=(group,name)=>groups.find(g=>g.name===group)
  .entries.find(e=>e.name===name);
assert(catIn('Cardio','Burpees').alsoIn.includes('Circuito'));
assert(catIn('Circuito','Burpees').tags[0].startsWith('También en '));
assert(catIn('Circuito','Flexiones').alsoIn.includes('Metrónomo'));
assert(catIn('Metrónomo','Flexiones').alsoIn.includes('Circuito'));
const sentWarmCat=catIn('Calentamientos','Sentadillas');
assert(sentWarmCat&&sentWarmCat.mode===6&&
  sentWarmCat.alsoIn.includes('Circuito'),'Sentadillas calentamiento');
assert.notStrictEqual(
  T.resolveGuide('Sentadillas',{mode:sentWarmCat.mode}).guide.steps.join('|'),
  T.resolveGuide('Sentadillas',{mode:catIn('Circuito','Sentadillas').mode})
    .guide.steps.join('|'),'guía según grupo en Sentadillas');
assert(catIn('Yoga','Gato-vaca').alsoIn.includes('Calentamientos'));
assert(catIn('Yoga','Gato-vaca').alsoIn.includes('Estiramientos'));
assert(catIn('Calentamientos','Gato-vaca').mode===6);
assert(catIn('Estiramientos','Gato-vaca').mode===7);
assert(catalog.filter(e=>e.search.includes('pecho'))
  .some(e=>e.name==='Flexiones'),'buscador por músculo');
assert(catalog.some(e=>e.search.includes('tambien en circuito')),
  'buscador por «También en…»');
// i presente sin condiciones en selector/editor/sesión/catálogo.
const appSrc=fs.readFileSync(__dirname+'/../app.js','utf8');
for(const marker of['data-guide-pick','data-guide-mob-pick','data-guide-mob',
  'data-guide-sug','data-cat-guide','id="btn-catalog"','renderCatalog',
  'startGuideAnimation','{push:true}'])
  assert(appSrc.includes(marker),'marcador UI '+marker);
assert(!appSrc.includes('isYogaPose(seg.exercise)||seg.set||'),
  'i del editor sin condición');
assert(!appSrc.includes('isYogaPose(s.exercise)||s.setId||'),
  'i de sesión sin condición');
// Abrir la i en sesión pausa (y sigue en pausa al cerrar).
T.startSession(structuredClone(fuerza));
assert(T.getSession()&&!T.getSession().paused,'sesión en marcha');
T.openGuide('Flexiones',{});
assert(T.getSession().paused,'la i pausa la sesión');
T.closeModal();
assert(T.getSession().paused,'sigue en pausa tras cerrar la guía');

console.log('OK lógica GetReady iPhone v4.0: 13:22, 7:55, 10:59, selector, '+
  'catálogo 107+4, sugeridos Fuerza en casa 4+6, plan lados/transiciones, JSON, '+
  'i en todo ejercicio (75 originales: 29 yoga + 46 ejercicio 2-3 frases), '+
  'catálogo por tipo 7/38/25/33/31/36/4/2 con solapes, total único 107, i pausa sesión');
