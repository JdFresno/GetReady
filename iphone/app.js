'use strict';
/* GetReady iPhone PWA v4.1 — compartir favoritos (enlace/QR/archivo
   .getready.json), atajo por URL para Atajos de iOS y plantillas por
   objetivo (Surf / Correr 5K / Movilidad de cadera) bajo Catálogo.
   Sobre la base v4.0.3: calentamientos (INICIO, naranja) y
   estiramientos (FINAL, turquesa) con sugeridos por músculos,
   como el núcleo Java compartido. Catálogo por niveles (tipo →
   subgrupo muscular → lista) para no construir las 176 filas de
   golpe. Sin sesión espejo en iPhone (no hay reloj emparejado con
   la PWA). Sin dependencias. Datos locales en este iPhone.
   Indicador de trabajo (logo gris + círculo girando, diseño de
   Jorge): busy() lo pinta antes de abrir catálogo/subgrupo,
   buscar, abrir el selector e importar/compartir. */
const VERSION='4.1';
const D=window.GETREADY_DATA, POSES=window.GETREADY_POSES||{}, GUIDES=window.GETREADY_GUIDES||{};
const EX_GUIDES=window.GETREADY_EXERCISE_GUIDES||{}; // 46 originales sin yoga + Genérico (generado)
const MOB=window.GETREADY_MOBILITY||{groups:[],muscles:{},warmups:[],stretches:[],
  builtin:[],guides:{warmup:{},stretch:{}},periods:{},staticT:{},
  maxSuggested:6,warmupTransitionSec:3,stretchTransitionSec:5};
const V4_SUBSETS=window.GETREADY_V4_SUBSETS||{};
const STORE_KEY='getready-iphone-v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fmtClock=sec=>{sec=Math.max(0,Math.round(sec));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');};
const fmtMeters=m=>m>=1000&&m%1000===0?(m/1000)+' km':m>1000?(m/1000).toFixed(1).replace('.',',')+' km':Math.round(m)+' m';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const KIND_COLOR=['#2ECC71','#F5A623','#3498DB','#9D7BFF','#FF8A2A','#2DD4BF'];
const KIND_NAME=['Esfuerzo','Recuperación','Piscina','Yoga','Calentamiento','Estiramiento'];
const WARMUP_COLOR=KIND_COLOR[4], STRETCH_COLOR=KIND_COLOR[5];
// Modos de bloque (Segment.MODE_* del núcleo): 6 calentamiento, 7 estiramiento.
const MODE_WARMUP=6, MODE_STRETCH=7;
/* «Genérico» no es un ejercicio: es el muñeco de reserva. No lleva
   botón i ni abre guía en catálogo, selector, editor ni sesión
   (Descanso sí, con su guía). La guía genérica de reserva sigue
   existiendo para ejercicios propios sin guía conocida. */
const isGenericName=name=>norm(name)==='generico';
/* i minúscula con punto bien visible (serif itálica, ver .guide-i):
   se usa en todos los botones i y en el título de la guía. */
const GUIDE_I='<span class="guide-i" aria-hidden="true">i</span>';

// ---------- modelo ----------
function segTime(exercise,value){return{exercise,value,mode:1};}
function segYogaSet(id,rounds,rhythm){const def=yogaSetById(id);return{exercise:def.name,value:def.durationSec(rounds,rhythm),mode:5,set:id,setRounds:rounds,setRhythm:rhythm};}
// --- movilidad v4: catálogos generados del núcleo (mobility.js) ---
function mobilityCatalog(mode){return mode===MODE_WARMUP?MOB.warmups:MOB.stretches;}
function mobilityDefByIdOrName(mode,idOrName){
  if(!idOrName)return null;const key=norm(idOrName);
  return mobilityCatalog(mode).find(d=>d.id===idOrName||norm(d.name)===key)||null;}
function warmupDef(idOrName){return mobilityDefByIdOrName(MODE_WARMUP,idOrName);}
function stretchDef(idOrName){return mobilityDefByIdOrName(MODE_STRETCH,idOrName);}
function muscleGroupName(id){
  if(id==='general')return 'General';
  const g=MOB.groups.find(x=>x.id===id);return g?g.name:id;}
/* Bloque de calentamiento/estiramiento desde el catálogo, con su
   dosis y lados. origin: 0 manual, 1 sugerido (como el núcleo);
   solo se guarda si es sugerido, y mSides solo si difiere del catálogo. */
function segMobility(def,origin=0){
  const seg={exercise:def.name,value:def.seconds,
    mode:def.kind===4?MODE_WARMUP:MODE_STRETCH,mob:def.id};
  if(origin)seg.origin=origin;
  return seg;}
function mobilityDefOf(seg,w){
  const m=segMode(seg,w);
  if(m!==MODE_WARMUP&&m!==MODE_STRETCH)return null;
  return mobilityDefByIdOrName(m,seg.mob||seg.exercise);}
/* Lados efectivos: -1 auto (catálogo), 0 sin lado, 1 ambos,
   2 solo derecho, 3 solo izquierdo (YOGA_SIDES_* del núcleo). */
function mobilitySidesEffective(seg,w){
  if(seg.mSides>=0&&seg.mSides<=3)return seg.mSides;
  const def=mobilityDefOf(seg,w);
  return def&&def.twoSides?1:0;}
function mobilityTwoSides(seg,w){return mobilitySidesEffective(seg,w)===1;}
function mobilityTotalSeconds(def){return def.seconds*(def.twoSides?2:1);}
function yogaSetById(id){return D.YOGA_SETS.find(s=>s.id===id)||null;}
function yogaSetByName(name){const k=norm(name);return D.YOGA_SETS.find(s=>norm(s.name)===k)||null;}
function setDurationPerRound(def,rhythm){return D.setTemplates(def.id,1).reduce((a,s)=>a+s[4],0)*(rhythm>0?rhythm:def.defaultRhythmSec);}
D.YOGA_SETS.forEach(def=>{def.durationSec=(rounds,rhythm)=>Math.max(0,rounds)*setDurationPerRound(def,rhythm);
  def.stepCount=Math.max(...D.setTemplates(def.id,1).map(s=>s[5]));});
function isYogaPose(name){const k=norm(name);return D.YOGA_POSES.some(p=>norm(p)===k);}
function yogaTwoSides(name){const k=norm(name);return D.YOGA_TWO_SIDES.some(p=>norm(p)===k);}
function builtinDef(name){const k=norm(name);return D.BUILTIN.find(d=>norm(d.name)===k)||null;}
function figureIdForName(name,custom){
  const c=(custom||state.custom).find(x=>norm(x.name)===norm(name));
  if(c&&c.figureId)return c.figureId;
  const d=builtinDef(name);if(d)return d.figureId;
  const alias={'mountain climbers':'escaladores','zancadas':'lunges','zancada':'lunges'};
  return alias[norm(name)]||'generico';}
function kindForName(name){const c=state.custom.find(x=>norm(x.name)===norm(name));
  if(c)return clamp(c.kind||0,0,5);const d=builtinDef(name);return d?d.kind:0;}
/* Tipo/color de un bloque: el modo manda (un Gato-vaca de
   calentamiento va naranja y de estiramiento turquesa, aunque la
   postura de yoga sea violeta). */
function kindForSegment(seg,w){
  const m=segMode(seg,w);
  if(m===MODE_WARMUP)return 4;
  if(m===MODE_STRETCH)return 5;
  return kindForName(seg.exercise);}
function figureIdForSegment(seg,w){
  const def=mobilityDefOf(seg,w);
  if(def)return def.figureId;
  return figureIdForName(seg.exercise);}
function isTempoSuitable(name,kind){
  if(D.TEMPO.includes(norm(name)))return true;
  if(builtinDef(name)||isYogaPose(name)||yogaSetByName(name))return false;
  return kind===0&&!D.CARDIO.includes(norm(name))&&!D.POOL.includes(norm(name));}
function exerciseSections(name,kind,chosen){
  const key=norm(name);let out=[];
  if(key==='descanso')out=[0,1,2,3];
  else if(yogaSetByName(name))out=[3];
  else if(isYogaPose(name)){out=[3];if(key==='plancha alta')out.push(1);}
  else if(D.POOL.includes(key)||kind===2)out=[0];
  else if(D.CARDIO.includes(key)){out=[0];if(D.CARDIO_CIRCUIT.includes(key))out.push(1);}
  else if(key==='plancha'||key==='plancha lateral')out=[1,3];
  else if(kind===4||kind===5)out=[1]; // sin sección propia: viven en INICIO/FINAL
  else if(kind===3)out=[3];
  else if(kind===1)out=[0,1];
  else{out=[1];if(isTempoSuitable(name,kind))out.push(2);}
  if(chosen>=0&&chosen<=3){out=out.filter(s=>s!==chosen);out.unshift(chosen);}
  return out;}
function selectorRank(sections,current){if(!sections.length)return 2;
  if(sections[0]===current)return 0;return sections.includes(current)?1:2;}
function allExercises(){
  const names=new Map();
  D.BUILTIN.forEach(d=>names.set(norm(d.name),{name:d.name,figureId:d.figureId,kind:d.kind,custom:false}));
  state.custom.forEach(c=>{if(!names.has(norm(c.name)))names.set(norm(c.name),
    {name:c.name,figureId:c.figureId||'generico',kind:clamp(c.kind||0,0,5),custom:true,
     section:c.section,musclesP:c.musclesP||[],musclesS:c.musclesS||[]});});
  D.YOGA_SETS.forEach(s=>names.set(norm(s.name),{name:s.name,figureId:'perro-boca-abajo',kind:3,custom:false,setId:s.id}));
  return [...names.values()];}
function segMode(seg,w){
  if(seg.set&&yogaSetById(seg.set))return 5;
  if(seg.mode>=1&&seg.mode<=7&&seg.mode!==5)return seg.mode;
  if(seg.mode===5)return 4; // secuencia sin setId conocido: postura
  // Id de catálogo sin modo (re-guardado parcial): se recupera del catálogo.
  if(seg.mob){
    if(warmupDef(seg.mob))return MODE_WARMUP;
    if(stretchDef(seg.mob))return MODE_STRETCH;}
  if(w&&w.type===2)return 4;
  if(w&&w.dist)return 2;
  return 1;}
function isMobilityMode(m){return m===MODE_WARMUP||m===MODE_STRETCH;}
function transitionSecForMode(m,w){
  // Las plantillas v4.1 llevan mobilityTransitionSec:0 para que el
  // total sea el de la lámina aprobada (sin transiciones añadidas).
  if(isMobilityMode(m)&&w&&w.mobilityTransitionSec!==undefined)
    return Math.max(0,w.mobilityTransitionSec||0);
  if(m===MODE_WARMUP)return MOB.warmupTransitionSec??3;
  if(m===MODE_STRETCH)return MOB.stretchTransitionSec??5;
  return Math.max(0,w.transition??5);}
function segDurationApprox(seg,w){
  const m=segMode(seg,w);
  if(m===2)return Math.round((seg.value||0)*30/100);
  if(m===3)return Math.max(1,seg.tempoReps||1)*((seg.tempoDown||0)+(seg.tempoHoldDown||0)+(seg.tempoUp||0)+(seg.tempoHoldUp||0));
  if(m===4)return (seg.value||0)*(((seg.yogaSides===1)||(seg.yogaSides===undefined&&yogaTwoSides(seg.exercise)))?2:1);
  if(isMobilityMode(m))return (seg.value||0)*(mobilityTwoSides(seg,w)?2:1);
  if(m===5){const def=yogaSetById(seg.set);return def?def.durationSec(seg.setRounds||def.defaultRounds,seg.setRhythm||def.defaultRhythmSec):seg.value||0;}
  return seg.value||0;}
function planSteps(w){
  const steps=[];
  const expand=(zone,phase,series,seriesTotal,isLast)=>{
    const out=[];
    zone.forEach((seg,zi)=>{
      const mode=segMode(seg,w);const row=[];
      const base={phase,series,seriesTotal,segment:seg,zoneIndex:zi,mode,side:-1,transitionAfter:false};
      if(mode===5){const def=yogaSetById(seg.set);const rounds=seg.setRounds||def.defaultRounds;
        const rhythm=seg.setRhythm||def.defaultRhythmSec;
        for(let r=1;r<=rounds;r++)for(const tpl of D.setTemplates(def.id,r))
          row.push({...base,exercise:tpl[0],seconds:tpl[4]*rhythm,side:tpl[2],sideText:tpl[3],
            breath:tpl[1],setId:def.id,setName:def.name,setRound:r,setRounds:rounds,setStep:tpl[5],setSteps:def.stepCount});
      }else if(mode===4||isMobilityMode(mode)){
        const sidesEff=mode===4?(seg.yogaSides??-1):mobilitySidesEffective(seg,w);
        const sides=sidesEff===1?[0,1]:sidesEff===2?[0]:sidesEff===3?[1]:
          (sidesEff===0?[-1]:(mode===4&&yogaTwoSides(seg.exercise)?[0,1]:[-1]));
        const def=isMobilityMode(mode)?mobilityDefOf(seg,w):null;
        sides.forEach((side,k)=>row.push({...base,exercise:seg.exercise,seconds:seg.value||0,side,
          sideText:side===0?'lado derecho':side===1?'lado izquierdo':'',
          breath:mode===MODE_WARMUP?'':'CYCLE',
          mob:def?def.id:(seg.mob||''),alternates:!!(def&&def.alternates),
          transitionAfter:k<sides.length-1,
          transitionSec:transitionSecForMode(mode,w)}));
      }else{
        row.push({...base,exercise:seg.exercise,seconds:segDurationApprox(seg,w),
          meters:mode===2?seg.value||0:0,
          tempoDown:seg.tempoDown||0,tempoHoldDown:seg.tempoHoldDown||0,tempoUp:seg.tempoUp||0,
          tempoHoldUp:seg.tempoHoldUp||0,tempoReps:Math.max(1,seg.tempoReps||1),tempoBeepMs:seg.tempoBeepMs||1000});
      }
      if(row.length&&(mode===4||mode===5||isMobilityMode(mode))&&zi<zone.length-1){
        row[row.length-1].transitionAfter=true;
        row[row.length-1].transitionSec=transitionSecForMode(mode,w);}
      out.push(...row);});
    if(out.length&&!isLast){
      const last=out[out.length-1];
      if(last.mode===4||last.mode===5||isMobilityMode(last.mode)){
        last.transitionAfter=true;
        last.transitionSec=transitionSecForMode(last.mode,w);}}
    return out;};
  const hasPrincipal=(w.segments||[]).length>0||w.type===1,hasEnd=(w.end||[]).length>0;
  steps.push(...expand(w.start||[],0,1,1,!hasPrincipal&&!hasEnd));
  if(w.type===1&&!(w.segments||[]).length){
    const seg={exercise:w.exercise||'Flexiones',mode:3,tempoDown:w.down??4,tempoHoldDown:w.holdDown??2,
      tempoUp:w.up??4,tempoHoldUp:w.holdUp??0,tempoReps:Math.max(1,w.rounds||1),tempoBeepMs:w.beepMs||1000};
    seg.value=segDurationApprox(seg,w);
    steps.push({phase:1,series:1,seriesTotal:1,segment:seg,zoneIndex:0,mode:3,side:-1,exercise:seg.exercise,
      seconds:seg.value,tempoDown:seg.tempoDown,tempoHoldDown:seg.tempoHoldDown,tempoUp:seg.tempoUp,
      tempoHoldUp:seg.tempoHoldUp,tempoReps:seg.tempoReps,tempoBeepMs:seg.tempoBeepMs,transitionAfter:false});
  }else{
    const total=Math.max(1,w.rounds||1);
    for(let r=1;r<=total;r++)steps.push(...expand(w.segments||[],1,r,total,r===total&&!hasEnd));
  }
  steps.push(...expand(w.end||[],2,1,1,true));
  // Inserta transiciones de yoga como pasos propios (nunca dentro de una secuencia).
  const withTrans=[];
  steps.forEach((s,i)=>{withTrans.push(s);
    const transition=s.transitionSec??transitionSecForMode(s.mode,w);
    if(s.transitionAfter&&transition>0&&i<steps.length-1)
      withTrans.push({phase:s.phase,series:s.series,seriesTotal:s.seriesTotal,segment:s.segment,
        zoneIndex:s.zoneIndex,mode:1,side:-1,exercise:'Transición',seconds:transition,isTransition:true,transitionAfter:false});});
  return withTrans;}
function totalDuration(w){return planSteps(w).reduce((a,s)=>a+(s.seconds||0),0);}
function workoutSummary(w){
  const total=fmtClock(totalDuration(w));
  const bits=[D.SECTIONS[w.section??1].name,total];
  if((w.start||[]).length)bits.push('Inicio '+(w.start.length));
  if(w.type===1&&!(w.segments||[]).length)bits.push((w.exercise||'')+' tempo ×'+(w.rounds||1));
  else if((w.segments||[]).length)bits.push('×'+(w.rounds||1));
  if((w.end||[]).length)bits.push('Final '+(w.end.length));
  return bits.join(' · ');}
function firstExercise(w){return (w.start||[])[0]?.exercise||(w.type===1&&!(w.segments||[]).length?w.exercise:
  (w.segments||[])[0]?.exercise)||(w.end||[])[0]?.exercise||'Descanso';}
function segLabel(seg,w){
  const m=segMode(seg,w);
  if(m===2)return fmtMeters(seg.value||0)+' · GPS';
  if(m===3)return 'tempo '+(seg.tempoDown||0)+'-'+(seg.tempoHoldDown||0)+'-'+(seg.tempoUp||0)+'-'+(seg.tempoHoldUp||0)+' ×'+(seg.tempoReps||1)+' · '+fmtClock(segDurationApprox(seg,w));
  if(m===4)return fmtClock(seg.value||0)+(yogaTwoSides(seg.exercise)&&seg.yogaSides!==0?' por lado':'');
  if(isMobilityMode(m)){
    const def=mobilityDefOf(seg,w);
    const bits=[fmtClock(seg.value||0)+(mobilityTwoSides(seg,w)?'/lado':''),
      m===MODE_WARMUP?'calentamiento':'estiramiento'];
    if(def)bits.push(muscleGroupName(def.group));
    if(def&&def.alternates)bits.push('alterna');
    if(seg.origin===1)bits.push('sugerido');
    return bits.join(' · ');}
  if(m===5){const def=yogaSetById(seg.set);return 'secuencia · '+(seg.setRounds||def.defaultRounds)+' vueltas · ritmo '+(seg.setRhythm||def.defaultRhythmSec)+' s · '+fmtClock(segDurationApprox(seg,w));}
  return fmtClock(seg.value||0);}

// ---------- sugeridos v4 (port de Mobility.java) ----------
/* Misma ponderación que el núcleo: carga = duración efectiva ×
   peso_modo × peso_rol (primario 1, secundario 0,45; esfuerzo 1,
   cardio/piscina 0,8, yoga/calentamiento 0,35, descanso 0), tope
   10 min por bloque, umbral 15 % (10 % articulaciones de seguridad
   en calentamientos), selección por carga primaria, cobertura de
   lo ya presente y máximo 6 + 6. */
function musclesForName(name){
  return MOB.muscles[norm(name)]||{primary:[],secondary:[]};}
function musclesForCustom(c){
  if(c&&((c.musclesP||[]).length||(c.musclesS||[]).length))
    return{primary:c.musclesP||[],secondary:c.musclesS||[]};
  return musclesForName(c?c.name:'');}
function musclesForContribution(name){
  const c=state.custom.find(x=>norm(x.name)===norm(name));
  return c?musclesForCustom(c):musclesForName(name);}
const CARDIO_POOL_NAMES=['correr','andar','skipping','talones al gluteo',
  'jumping jacks','burpees','escaladores'];
function isCardioOrPool(name){
  const d=builtinDef(name);
  return (d&&d.kind===2)||CARDIO_POOL_NAMES.includes(norm(name));}
function contributionModeWeight(seg,mode){
  if(norm(seg.exercise)==='descanso')return 0;
  if(mode===4||mode===5||mode===MODE_WARMUP)return 0.35;
  if(isCardioOrPool(seg.exercise)||mode===2)return 0.8;
  return 1;}
function collectZone(w,zone,factor,forStretches,out,order){
  const cap=s=>Math.min(600,Math.max(0,s));
  for(const seg of zone||[]){
    const mode=segMode(seg,w);
    if(mode===MODE_STRETCH)continue;
    if(mode===MODE_WARMUP&&!forStretches)continue;
    if(mode===5){
      const def=yogaSetById(seg.set);
      const rounds=seg.setRounds||def.defaultRounds;
      const rhythm=seg.setRhythm||def.defaultRhythmSec;
      for(let r=1;r<=rounds;r++)
        for(const tpl of D.setTemplates(def.id,r))
          out.push({exercise:tpl[0],seconds:cap(tpl[4]*rhythm*factor),
            modeWeight:0.35,order:order++});
      continue;}
    const seconds=cap(segDurationApprox(seg,w)*factor);
    if(seconds<=0)continue;
    out.push({exercise:seg.exercise,seconds,
      modeWeight:contributionModeWeight(seg,mode),order:order++});}
  return order;}
function isSafetyJoint(g){return['hombros','antebrazos-munecas',
  'tibiales-tobillo','abductores-cadera'].includes(g);}
function isSmallJoint(g){return['cuello','antebrazos-munecas',
  'tibiales-tobillo','pies'].includes(g);}
function selectionScore(groupId,gl,warmup){
  let score=gl.primaryRankLoad>0?gl.primaryRankLoad:gl.primaryLoad;
  if(warmup&&isSafetyJoint(groupId))score*=1.25;
  if(!warmup&&isSmallJoint(groupId))score*=0.75;
  return score;}
function suggestionReason(groupId,gl,warmup){
  const entries=[...gl.byExercise.entries()].sort((a,b)=>b[1]-a[1]);
  const prefix=warmup?'para ':'por ';
  if(!entries.length)return prefix+muscleGroupName(groupId).toLowerCase();
  return prefix+entries[0][0]+(entries.length>1?' y '+entries[1][0]:'');}
function selectSuggestions(contributions,catalog,covered,presentIds,max,warmup){
  const out=[];
  if(max<=0)return out;
  const loads=new Map();
  const addLoad=(groupId,c,amount,primary,muscleIndex)=>{
    let gl=loads.get(groupId);
    if(!gl){gl={load:0,primaryLoad:0,primaryRankLoad:0,
      firstOrder:Infinity,byExercise:new Map()};loads.set(groupId,gl);}
    gl.load+=amount;
    if(primary){gl.primaryLoad+=amount;
      if(c.modeWeight>=0.8)gl.primaryRankLoad+=amount;}
    gl.firstOrder=Math.min(gl.firstOrder,c.order*100+muscleIndex);
    gl.byExercise.set(c.exercise,(gl.byExercise.get(c.exercise)||0)+amount);};
  for(const c of contributions){
    if(c.modeWeight<=0)continue;
    const muscles=musclesForContribution(c.exercise);
    muscles.primary.forEach((g,i)=>addLoad(g,c,c.seconds*c.modeWeight,true,i));
    muscles.secondary.forEach((g,i)=>addLoad(g,c,c.seconds*c.modeWeight*0.45,false,i));}
  let maxLoad=0;
  for(const gl of loads.values())maxLoad=Math.max(maxLoad,gl.load);
  if(maxLoad<=0)return out;
  const candidates=[];
  for(const [groupId,gl] of loads){
    const threshold=warmup&&isSafetyJoint(groupId)?0.10:0.15;
    if(gl.load<threshold*maxLoad)continue;
    if(gl.primaryLoad<=0&&gl.load<0.60*maxLoad)continue;
    candidates.push(groupId);}
  candidates.sort((a,b)=>{
    const sa=selectionScore(a,loads.get(a),warmup);
    const sb=selectionScore(b,loads.get(b),warmup);
    if(Math.abs(sa-sb)>0.001)return sb-sa;
    const c=loads.get(a).firstOrder-loads.get(b).firstOrder;
    return c!==0?c:(a<b?-1:a>b?1:0);});
  const chosenIds=new Set(presentIds);
  for(const groupId of candidates){
    if(out.length>=max)break;
    if((covered.get(groupId)||0)>=(warmup?1:2))continue;
    const def=catalog.find(d=>d.group===groupId&&!chosenIds.has(d.id));
    if(!def)continue;
    chosenIds.add(def.id);
    const gl=loads.get(groupId);
    out.push({def,reason:suggestionReason(groupId,gl,warmup),groupId,
      load:gl.load,primaryLoad:gl.primaryLoad,segment:segMobility(def,1)});
    for(const g of def.otherGroups)covered.set(g,(covered.get(g)||0)+1);
    covered.set(groupId,2);}
  return out;}
function sortSuggestionsByCategory(picked){
  const order=new Map(picked.map((s,i)=>[s.def.id,i]));
  return picked.sort((a,b)=>(a.def.category-b.def.category)||
    (order.get(a.def.id)-order.get(b.def.id)));}
function suggestStretches(w){
  if(!w)return[];
  const contributions=[];let order=0;
  order=collectZone(w,w.segments,Math.max(1,w.rounds||1),true,contributions,order);
  order=collectZone(w,w.start,1,true,contributions,order);
  collectZone(w,w.end,1,true,contributions,order);
  const presentIds=new Set(),covered=new Map();let present=0;
  for(const seg of w.end||[]){
    const mode=segMode(seg,w);
    if(mode===MODE_STRETCH){
      present++;
      const def=stretchDef(seg.mob||seg.exercise);
      if(def){presentIds.add(def.id);
        for(const g of[def.group,...def.otherGroups])covered.set(g,2);}
    }else if(mode===4&&(seg.value||0)>=30){
      for(const g of musclesForName(seg.exercise).primary)covered.set(g,2);}}
  const max=Math.max(0,(MOB.maxSuggested??6)-present);
  return sortSuggestionsByCategory(selectSuggestions(
    contributions,MOB.stretches,covered,presentIds,max,false));}
function suggestWarmups(w){
  if(!w)return[];
  const contributions=[];let order=0;
  order=collectZone(w,w.segments,Math.max(1,w.rounds||1),false,contributions,order);
  collectZone(w,w.end,0.6,false,contributions,order);
  const presentIds=new Set(),covered=new Map();
  let present=0,generalCovered=false;
  for(const seg of w.start||[]){
    const mode=segMode(seg,w);
    if(mode===MODE_WARMUP){
      present++;
      const def=warmupDef(seg.mob||seg.exercise);
      if(def){presentIds.add(def.id);
        for(const g of[def.group,...def.otherGroups])covered.set(g,2);
        if(def.group==='general')generalCovered=true;}
    }else if(mode!==MODE_STRETCH&&segDurationApprox(seg,w)>=60){
      if(isCardioOrPool(seg.exercise))generalCovered=true;
      for(const g of musclesForName(seg.exercise).primary)covered.set(g,2);}}
  const cap=generalCovered?4:(MOB.maxSuggested??6);
  const max=Math.max(0,cap-present);
  const picked=selectSuggestions(contributions,MOB.warmups,covered,
    presentIds,max,true);
  const needsGeneral=(()=>{
    let total=0;
    for(const c of contributions){
      total+=c.seconds;
      if(musclesForContribution(c.exercise).primary.some(g=>
        ['cuadriceps','gluteos','gemelos','isquios'].includes(g)))return true;}
    return total>=180;})();
  if(!generalCovered&&picked.length<(MOB.maxSuggested??6)&&needsGeneral){
    const marcha=warmupDef('marcha-en-sitio');
    if(marcha&&!presentIds.has(marcha.id)){
      let top=null;
      for(const c of contributions)if(!top||c.seconds>top.seconds)top=c;
      picked.unshift({def:marcha,
        reason:'para subir el pulso'+(top?' antes de '+top.exercise:''),
        groupId:'general',load:0,primaryLoad:0,segment:segMobility(marcha,1)});
      while(picked.length>(MOB.maxSuggested??6))picked.pop();}}
  return sortSuggestionsByCategory(picked);}
function suggestionsTotalSeconds(list){
  return list.reduce((a,sg,i)=>a+mobilityTotalSeconds(sg.def)+
    (i<list.length-1?(sg.def.kind===4?(MOB.warmupTransitionSec??3):
      (MOB.stretchTransitionSec??5)):0),0);}
/* Ejercicios analizados sin músculos asignados (personalizados sin
   asignar): no aportan carga; se avisa en la propuesta. */
function unassignedExercises(w,warmup){
  const zones=warmup?[w.segments,w.end]:[w.segments,w.start,w.end];
  const names=new Map();
  for(const zone of zones)for(const seg of zone||[]){
    const mode=segMode(seg,w);
    if(isMobilityMode(mode)||mode===5)continue;
    if(norm(seg.exercise)==='descanso')continue;
    const m=musclesForContribution(seg.exercise);
    if(!m.primary.length&&!m.secondary.length)
      names.set(norm(seg.exercise),seg.exercise);}
  return[...names.values()];}

// ---------- datos / ejemplos ----------
function exampleWorkouts(){
  const yoga=(id,name,segs)=>({id,syncId:id,name,type:2,section:3,rounds:1,start:[],
    segments:segs.map(x=>x.set?x:{...x,mode:4}),end:[],
    inhale:4,exhale:6,transition:5,updatedAt:1});
  return [
   {id:'example-correr-y-andar',syncId:'example-correr-y-andar',name:'Correr y andar',type:0,section:0,rounds:6,
    start:[],segments:[segTime('Correr',300),segTime('Andar',60)],end:[],updatedAt:1},
   {id:'example-circuito-casa',syncId:'example-circuito-casa',name:'Circuito casa',type:0,section:1,rounds:3,
    start:[],segments:[segTime('Flexiones',40),segTime('Dominadas',30),segTime('Abdominales',40),
    segTime('Sentadillas',45),segTime('Descanso',60)],end:[],updatedAt:1},
   {id:'example-fuerza-en-casa',syncId:'example-fuerza-en-casa',name:'Fuerza en casa',type:0,section:1,rounds:5,
    start:[segTime('Correr',180)],segments:[segTime('Flexiones',40),segTime('Abdominales',40),segTime('Dominadas',30)],
    end:[segYogaSet('sol1',1,6)],updatedAt:1},
   {id:'example-piscina-suave',syncId:'example-piscina-suave',name:'Piscina suave',type:0,section:0,rounds:8,
    start:[],segments:[segTime('Crawl',90),segTime('Braza',60)],end:[],updatedAt:1},
   {id:'example-flexiones-lentas',syncId:'example-flexiones-lentas',name:'Flexiones lentas',type:1,section:2,rounds:6,
    start:[],segments:[],end:[],exercise:'Flexiones',down:4,holdDown:2,up:4,holdUp:0,beepMs:1000,updatedAt:1},
   yoga('example-yoga-antes-surfear','Antes de surfear',[segTime('Gato-vaca',60),segTime('Perro boca abajo',45),
    segTime('Guerrero I',45),segTime('Árbol',30),segTime('Cobra',30),segTime('Niño',60)]),
   yoga('example-yoga-despues-surfear','Después de surfear',[segTime('Gato-vaca',60),segTime('Perro boca abajo',60),
    segTime('Guerrero I',45),segTime('Paloma',90),segTime('Torsión tumbado',60),segTime('Cobra',60),segTime('Niño',135)]),
   yoga('example-yoga-cadera-espalda','Cadera y espalda',[segTime('Gato-vaca',60),segTime('Perro boca abajo',45),
    segTime('Paloma',75),segTime('Torsión tumbado',60),segTime('Cobra',60),segTime('Niño',110)]),
   yoga('example-yoga-saludos-sol-manana','Saludos al sol · mañana',[segYogaSet('sol1',2,6),segYogaSet('sol2',3,4),
    segYogaSet('sol3',1,4),segTime('Niño',60)]),
   yoga('example-yoga-saludo-luna-noche','Saludo a la luna · noche',[segYogaSet('luna',2,8),segTime('Paloma',60),
    segTime('Torsión tumbado',45),segTime('Niño',120)])];}
let state=loadState();
function loadState(){
  try{const raw=localStorage.getItem(STORE_KEY);
    if(raw){const s=JSON.parse(raw);if(s&&Array.isArray(s.workouts))return normalizeState(s);}}catch(e){}
  return normalizeState({workouts:exampleWorkouts(),custom:[],settings:{voice:true,beeps:true,wake:true,yogaNarration:false}});
}
/* Normaliza un bloque guardado/importado. Acepta el formato propio
   de la PWA ({exercise,value,mode,mob,mSides,origin,...}) y el del
   núcleo Java ({e,v,mode,mob,mSides,origin,tDown,ySides,...}), y
   datos antiguos sin campos nuevos: un bloque sin modo queda como
   tiempo/postura según el entrenamiento, un modo futuro cae a
   tiempo y un mob sin modo recupera su modo del catálogo. */
function normalizeSegment(raw){
  if(!raw||typeof raw!=='object')return segTime('Descanso',60);
  const seg={...raw};
  if(seg.exercise===undefined&&seg.e!==undefined)seg.exercise=seg.e;
  if(seg.value===undefined&&seg.v!==undefined)seg.value=seg.v;
  delete seg.e;delete seg.v;
  seg.exercise=String(seg.exercise||'Descanso');
  seg.value=Math.max(0,Math.round(+seg.value||0));
  if(seg.tDown!==undefined)seg.tempoDown=seg.tDown;
  if(seg.tHoldDown!==undefined)seg.tempoHoldDown=seg.tHoldDown;
  if(seg.tUp!==undefined)seg.tempoUp=seg.tUp;
  if(seg.tHoldUp!==undefined)seg.tempoHoldUp=seg.tHoldUp;
  if(seg.tReps!==undefined)seg.tempoReps=seg.tReps;
  if(seg.tBeep!==undefined)seg.tempoBeepMs=seg.tBeep;
  delete seg.tDown;delete seg.tHoldDown;delete seg.tUp;
  delete seg.tHoldUp;delete seg.tReps;delete seg.tBeep;
  if(seg.ySides!==undefined&&seg.yogaSides===undefined)seg.yogaSides=seg.ySides;
  delete seg.ySides;
  if(seg.mode!==undefined)seg.mode=+seg.mode;
  if(seg.mSides!==undefined)seg.mSides=+seg.mSides;
  if(seg.origin!==undefined)seg.origin=+seg.origin;
  if(seg.yogaSides!==undefined)seg.yogaSides=+seg.yogaSides;
  if(!(seg.mode>=0&&seg.mode<=7))delete seg.mode;
  if(seg.mode===0)delete seg.mode;
  if(!seg.mode&&seg.tempoReps>0)seg.mode=3;
  if(seg.mSides!==undefined&&!(seg.mSides>=-1&&seg.mSides<=3))delete seg.mSides;
  if(seg.mSides===-1)delete seg.mSides;
  if(seg.origin!==1)delete seg.origin;
  if(!seg.mode&&seg.mob){
    if(warmupDef(seg.mob))seg.mode=MODE_WARMUP;
    else if(stretchDef(seg.mob))seg.mode=MODE_STRETCH;}
  if(!seg.set&&(!seg.mode||seg.mode===5)){
    const def=yogaSetByName(seg.exercise);
    if(def){seg.set=def.id;seg.mode=5;
      seg.setRhythm=seg.setRhythm||def.defaultRhythmSec;
      if(!(seg.setRounds>=1))
        seg.setRounds=Math.max(1,Math.round(seg.value/
          Math.max(1,setDurationPerRound(def,seg.setRhythm))));
      seg.value=def.durationSec(seg.setRounds,seg.setRhythm);}}
  return seg;}
function normalizeCustom(raw){
  if(!raw||typeof raw!=='object'||!raw.name)return null;
  const validMuscles=arr=>[...new Set((Array.isArray(arr)?arr:[])
    .filter(id=>MOB.groups.some(g=>g.id===id)))];
  return {...raw,name:String(raw.name),
    kind:(raw.kind>=0&&raw.kind<=5)?raw.kind:0,
    figureId:raw.figureId||raw.figure||'generico',
    section:(raw.section>=0&&raw.section<=3)?raw.section:undefined,
    musclesP:validMuscles(raw.musclesP),musclesS:validMuscles(raw.musclesS)};}
function normalizeState(s){
  s.workouts=(s.workouts||[]).map(w=>{
    const out={start:[],segments:[],end:[],rounds:1,section:1,type:0,...w,
      id:String(w.id||w.syncId||uid())};
    for(const zone of['start','segments','end'])
      out[zone]=(Array.isArray(out[zone])?out[zone]:[]).map(normalizeSegment);
    out.rounds=Math.max(1,Math.round(+out.rounds||1));
    if(!(out.section>=0&&out.section<=3))
      out.section=out.type===2?3:out.type===1?2:1;
    return out;});
  s.custom=(s.custom||[]).map(normalizeCustom).filter(Boolean);
  // Progreso local de plantillas v4.1: {surf:{done:['1A',...]},...}
  const tp={};
  if(s.templateProgress&&typeof s.templateProgress==='object')
    for(const [id,val] of Object.entries(s.templateProgress)){
      const done=val&&Array.isArray(val.done)?val.done:
        (Array.isArray(val)?val:[]);
      tp[id]={done:[...new Set(done.filter(x=>/^[1-4][ABC]$/.test(x)))]};}
  s.templateProgress=tp;
  s.settings={voice:true,beeps:true,wake:true,yogaNarration:false,...(s.settings||{})};
  return s;}
function save(){try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch(e){toast('No se pudo guardar en este iPhone.');}}

// ---------- muñecos canvas ----------
const JOINTS=['head','neck','hip','shL','elL','haL','shR','elR','haR','kneeL','footL','kneeR','footR',
'nose','toe','toe2','toeL','toeR','wristL','wristR'];
const BONES=[['neck','hip'],['neck','shL'],['shL','elL'],['elL','haL'],['neck','shR'],['shR','elR'],['elR','haR'],
['hip','kneeL'],['kneeL','footL'],['hip','kneeR'],['kneeR','footR']];
function poseAt(figureId,t){
  const p=POSES[figureId]||POSES.generico;if(!p)return null;
  const n=p.frames.length,pos=((t%1)+1)%1*n,i=Math.floor(pos)%n,j=(i+1)%n,k=pos-Math.floor(pos);
  const a=p.frames[i],b=p.frames[j],pts={},count=a.length/2;
  JOINTS.forEach((name,idx)=>{
    if(idx<count)pts[name]=[a[idx]+(b[idx]-a[idx])*k,a[count+idx]+(b[count+idx]-a[count+idx])*k];});
  // Poses antiguas sin articulaciones extra v4: valores neutros.
  pts.nose=pts.nose||pts.head;pts.toe=pts.toe||pts.footL;pts.toe2=pts.toe2||pts.footL;
  pts.toeL=pts.toeL||pts.footL;pts.toeR=pts.toeR||pts.footR;
  pts.wristL=pts.wristL||pts.haL;pts.wristR=pts.wristR||pts.haR;
  return{pts,scene:p.scene};}
function periodFor(figureId,kind){
  if(MOB.periods[figureId])return MOB.periods[figureId];
  if(kind===3||kind===5)return 10000;
  return D.PERIODS[figureId]||2000;}
function staticTFor(figureId){
  return MOB.staticT[figureId]??0.3;}
/* Muñeco v4 con ampliación (cuello/tronco/brazos/manos/pie), como
   draw_v4 de animaciones.py y drawV4 de FigureView.java: subconjunto
   de huesos, cabeza grande o ausente y accesorio gris. */
function drawV4Figure(ctx,pose,scene,m,W,H,size,color){
  const sub=V4_SUBSETS[scene[1]]||{bones:BONES,head:0.075,ground:true};
  const acc=scene[2];
  const pt=j=>[m+pose.pts[j][0]*W,m+pose.pts[j][1]*H];
  const grey='#969ca8',groundY=m+0.92*H,far=color+'80';
  const lw=Math.max(3,size*0.045);
  const line=(x1,y1,x2,y2,c,w)=>{ctx.strokeStyle=c;ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
  const bone=(a,b,c)=>{const[x1,y1]=pt(a),[x2,y2]=pt(b);line(x1,y1,x2,y2,c,lw);};
  if(sub.ground)line(m+4,groundY,m+W-4,groundY,'#464b55',Math.max(2,size*0.016));
  if(acc==='pared-izq'||acc==='pared-dedos'){
    const wx=m+0.14*W;line(wx,m+0.08*H,wx,groundY,grey,size*0.034);
    for(const fy of[0.20,0.38,0.56,0.74])
      line(wx-0.07*W,m+(fy+0.06)*H,wx,m+fy*H,grey,size*0.02);}
  if(acc==='marco'){
    const wx=m+0.86*W;line(wx,m+0.06*H,wx,groundY,grey,size*0.036);
    line(wx,m+0.06*H,m+0.99*W,m+0.06*H,grey,size*0.036);
    for(const fy of[0.24,0.42,0.60])
      line(wx,m+fy*H,wx+0.07*W,m+(fy-0.06)*H,grey,size*0.02);}
  if(acc==='escalon'){ctx.strokeStyle=grey;ctx.lineWidth=size*0.027;
    ctx.strokeRect(m+0.70*W,m+0.74*H,0.29*W,groundY-(m+0.74*H));}
  if(acc==='toalla'){const[a,b]=[pt('haL'),pt('haR')];
    line(a[0],a[1],b[0],b[1],grey,size*0.03);}
  if(acc==='dedos-rodillas')for(const hand of['haL','haR']){
    const[hx,hy]=pt(hand);line(hx,hy,hx+0.13*W,hy,grey,size*0.027);}
  let bones=sub.bones;
  if(acc==='circulo-munecas'){
    bone('elL','wristL',color);bone('wristL','haL',color);
    bone('elR','wristR',far);bone('wristR','haR',far);
    bones=bones.filter(([a,b])=>!(a==='elL'&&b==='haL')&&!(a==='elR'&&b==='haR'));}
  for(const[a,b]of bones)
    bone(a,b,(a.endsWith('R')||b.endsWith('R'))?far:color);
  if(['dedos-pie','pared-dedos','garra','puntas'].includes(acc))bone('footL','toe',color);
  if(acc==='garra')bone('footL','toe2',far);
  if(acc==='puntas-ambas'){bone('footL','toeL',color);bone('footR','toeR',far);}
  if(sub.head){
    const[hx,hy]=pt('head');
    ctx.strokeStyle=color;ctx.lineWidth=Math.max(2.5,lw-2);
    ctx.beginPath();ctx.arc(hx,hy,W*sub.head,0,Math.PI*2);ctx.stroke();
    if(acc==='nariz'){const[nx,ny]=pt('nose');
      line(hx,hy,nx,ny,color,Math.max(2,lw-3));}}}
function drawFigure(canvas,figureId,t,color){
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const rect=canvas.getBoundingClientRect();
  const size=Math.max(40,Math.round((rect.width||canvas.width||80)*dpr));
  if(canvas.width!==size){canvas.width=size;canvas.height=size;}
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,size,size);
  const pose=poseAt(figureId,t);if(!pose)return;
  const m=size*0.045,W=size-2*m,H=size-2*m;
  const pt=j=>[m+pose.pts[j][0]*W,m+pose.pts[j][1]*H];
  const grey='#969ca8',groundY=m+0.92*H;
  ctx.lineCap='round';ctx.lineJoin='round';
  const line=(x1,y1,x2,y2,c,w)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
  const scene=pose.scene;
  if(Array.isArray(scene)&&scene[0]==='v4'){
    drawV4Figure(ctx,pose,scene,m,W,H,size,color);return;}
  if(scene==='agua'){ctx.strokeStyle='#285a82';ctx.lineWidth=Math.max(2,size*0.014);
    for(let i=0;i<3;i++){ctx.beginPath();const yy=m+(0.56+i*0.10)*H;
      for(let s=0;s<=40;s++){const x=m+W*s/40,y=yy+size*0.012*Math.sin(s/3.2+i);s?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}}
  else{
    if(!(Array.isArray(scene)&&['barra-alta','tabla'].includes(scene[0])))line(m+4,groundY,m+W-4,groundY,'#464b55',Math.max(2,size*0.016));
    if(scene==='barra-alta'||figureId==='dominadas')line(m+0.18*W,m+0.10*H,m+0.82*W,m+0.10*H,grey,Math.max(3,size*0.025));
    if(Array.isArray(scene)){
      const acc=scene[0];
      if(acc==='barra-baja'){line(m+0.16*W,m+0.42*H,m+0.44*W,m+0.42*H,grey,size*0.025);
        line(m+0.30*W,m+0.42*H,m+0.30*W,groundY,grey,size*0.022);}
      if(acc==='paralelas')for(const [x0,x1,y] of [[0.28,0.84,0.54],[0.22,0.78,0.58]]){
        line(m+x0*W,m+y*H,m+x1*W,m+y*H,grey,size*0.025);
        line(m+(x0+0.04)*W,m+y*H,m+(x0+0.04)*W,groundY,grey,size*0.022);
        line(m+(x1-0.04)*W,m+y*H,m+(x1-0.04)*W,groundY,grey,size*0.022);}
      if(acc==='banco'||acc==='silla'){const x0=m+0.66*W,x1=m+0.94*W,y=m+0.62*H;
        line(x0,y,x1,y,grey,size*0.025);line(x0+4,y,x0+4,groundY,grey,size*0.022);line(x1-4,y,x1-4,groundY,grey,size*0.022);
        if(acc==='silla')line(x1,y,x1,m+0.30*H,grey,size*0.025);}
      const dumbbell=hand=>{const [hx,hy]=pt(hand);line(hx-0.07*W,hy,hx+0.07*W,hy,grey,size*0.02);
        ctx.fillStyle=grey;for(const dx of[-0.07*W,0.07*W])ctx.fillRect(hx+dx-size*0.02,hy-size*0.045,size*0.04,size*0.09);};
      if(acc==='mancuerna')dumbbell(scene[1]||'haL');
      if(acc==='mancuernas'){dumbbell('haL');dumbbell('haR');}
      if(acc==='barra'){const [hx,hy]=pt('haL');line(hx-0.30*W,hy,hx+0.30*W,hy,grey,size*0.022);
        ctx.fillStyle=grey;for(const dx of[-0.30*W,0.30*W])ctx.fillRect(hx+dx-size*0.025,hy-size*0.09,size*0.05,size*0.18);}
      if(acc==='pared'){const wx=m+0.14*W;line(wx,m+0.10*H,wx,groundY,grey,size*0.028);
        for(const fy of[0.20,0.38,0.56,0.74])line(wx-0.07*W,m+(fy+0.06)*H,wx,m+fy*H,grey,size*0.018);}
      if(acc==='tabla'){ctx.strokeStyle=grey;ctx.lineWidth=Math.max(2,size*0.02);ctx.beginPath();
        ctx.ellipse(m+0.50*W,m+0.929*H,0.45*W,0.029*H,0,0,Math.PI*2);ctx.stroke();}
      if(acc==='mochila'||acc==='mochila-ambas'){let hx,hy;
        if(acc==='mochila')[hx,hy]=pt(scene[1]||'haL');
        else{const a=pt('haL'),b=pt('haR');hx=(a[0]+b[0])/2;hy=(a[1]+b[1])/2;}
        ctx.fillStyle='#69707a';ctx.strokeStyle=grey;ctx.lineWidth=Math.max(1.5,size*0.014);
        ctx.beginPath();ctx.roundRect(hx-0.065*W,hy-0.02*H,0.13*W,0.16*H,size*0.03);ctx.fill();ctx.stroke();
        line(hx-0.03*W,hy-0.02*H,hx,hy-0.055*H,grey,size*0.018);
        line(hx,hy-0.055*H,hx+0.03*W,hy-0.02*H,grey,size*0.018);}
      if(acc==='munecas')for(const hand of['haL','haR']){const [hx,hy]=pt(hand);
        line(hx,hy,hx+0.14*W,hy,grey,size*0.024);}
    }}
  const far=color+'80',lw=Math.max(3,size*0.045);
  for(const [a,b] of BONES){const c=(a.endsWith('R')||b.endsWith('R'))?far:color;
    const [x1,y1]=pt(a),[x2,y2]=pt(b);line(x1,y1,x2,y2,c,lw);}
  const [hx,hy]=pt('head');ctx.strokeStyle=color;ctx.lineWidth=Math.max(2.5,lw-2);
  ctx.beginPath();ctx.arc(hx,hy,W*0.075,0,Math.PI*2);ctx.stroke();}
function paintFigures(root=document){
  root.querySelectorAll('canvas[data-figure]').forEach(c=>
    drawFigure(c,c.dataset.figure,
      c.dataset.t!==undefined?parseFloat(c.dataset.t):staticTFor(c.dataset.figure),
      c.dataset.color||'#2ECC71'));}

// ---------- navegación / pantallas ----------
let view={name:'home'};
let editor=null; // {workout, isNew}
let toastTimer=null;
function toast(msg,actionLabel,action){
  const el=$('#toast');el.innerHTML='<span class="grow">'+esc(msg)+'</span>'+
    (actionLabel?'<button id="toast-action">'+esc(actionLabel)+'</button>':'');
  el.classList.add('show');
  if(actionLabel)$('#toast-action').onclick=()=>{hideToast();action&&action();};
  clearTimeout(toastTimer);toastTimer=setTimeout(hideToast,6000);}
function hideToast(){$('#toast').classList.remove('show');}
function isStandalone(){return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;}
/* Indicador de trabajo (diseño de Jorge): logo en escala de
   grises con un círculo girando superpuesto (#busy en index.html
   + styles.css). busy(fn) lo muestra y deja que el navegador lo
   PINTE antes de ejecutar fn — requestAnimationFrame corre antes
   del pintado y el setTimeout(0) de dentro, justo después — así
   el toque se ve registrado aunque fn bloquee el hilo principal
   construyendo listas/muñecos. Al terminar (sync o async) lo
   retira, con un mínimo visible (minMs, 150 por defecto en
   aperturas; 0 en buscadores/atrás, donde solo debe cubrir el
   trabajo real) para que no sea un parpadeo imperceptible.
   Anidado: si ya está visible, fn corre sin esperar otro
   pintado y solo el busy exterior lo retira. Devuelve una
   promesa con el resultado de fn (rechaza si fn lanza).
   Respaldo de 120 ms por si rAF no llega (pestaña oculta o
   entorno de pruebas sin pintado): fn corre igual, una vez. */
let busyDepth=0,busyShownAt=0,busyMinMs=0;
function setBusyVisible(on){
  const el=document.querySelector?$('#busy'):null;
  if(el&&el.classList)el.classList[on?'add':'remove']('show');
  if(el&&el.setAttribute)el.setAttribute('aria-hidden',on?'false':'true');
  const app=document.querySelector?$('#app'):null;
  if(app&&app.setAttribute)app.setAttribute('aria-busy',on?'true':'false');}
function busy(fn,opts={}){
  if(busyDepth>0){ // ya pintado: sin esperar otro frame
    busyDepth++;
    return (async()=>{try{return await fn();}
      finally{busyDepth--;}})();}
  busyDepth=1;busyShownAt=Date.now();
  busyMinMs=opts.minMs??150;
  setBusyVisible(true);
  return new Promise((resolve,reject)=>{
    let started=false;
    const run=()=>{
      if(started)return;started=true;
      (async()=>{
        let result,error,failed=false;
        try{result=await fn();}catch(e){failed=true;error=e;}
        const wait=Math.max(0,busyMinMs-(Date.now()-busyShownAt));
        setTimeout(()=>{busyDepth=0;setBusyVisible(false);
          if(failed)reject(error);else resolve(result);},wait);
      })();};
    if(typeof requestAnimationFrame==='function')
      requestAnimationFrame(()=>setTimeout(run,0));
    setTimeout(run,120);});}
/* Para buscadores: no repintar la lista en cada tecla; se
   espera a una pausa corta y entonces busy() cubre el repintado. */
function debounce(fn,ms){
  let timer=null;
  return(...args)=>{clearTimeout(timer);
    timer=setTimeout(()=>fn(...args),ms);};}
const BUSY_SEARCH_MS=90;
function render(){
  stopSessionLoops();stopCatalogAnimation();stopGuideAnimation();
  if(view.name==='home')renderHome();
  else if(view.name==='catalog')renderCatalog();
  else if(view.name==='templates')renderTemplates();
  else if(view.name==='template')renderTemplateDetail();
  else if(view.name==='section')renderSection(view.section);
  else if(view.name==='editor')renderEditor();
  else if(view.name==='settings')renderSettings();
  paintFigures();window.scrollTo(0,0);}
function renderHome(){
  const counts=[0,1,2,3].map(s=>state.workouts.filter(w=>w.section===s).length);
  $('#app').innerHTML=`
   <div class="topbar"><h1>GETREADY</h1><button class="icon-btn" id="btn-settings" aria-label="Ajustes">⚙</button></div>
   <p class="subtitle">¿Qué entrenamos hoy?</p>
   ${isStandalone()?'':`<div class="banner"><b>Instálala en tu iPhone:</b> en Safari toca
     <b>Compartir</b> y después <b>«Añadir a pantalla de inicio»</b>. Así se abrirá como una app y funcionará sin conexión.</div>`}
   ${D.SECTIONS.map(s=>`<button class="section-card" data-section="${s.id}" style="border-color:${s.color}">
     <canvas data-figure="${s.figure}" data-color="${s.color}"></canvas>
     <span><span class="name" style="color:${s.color}">${s.name.toUpperCase()}</span>
     <div class="desc">${s.desc}</div><div class="count">${counts[s.id]} favorito${counts[s.id]===1?'':'s'}</div></span>
     <span class="chev">›</span></button>`).join('')}
   <button class="section-card catalog-card" id="btn-catalog">
     <canvas data-figure="generico" data-color="#a7adb8"></canvas>
     <span><span class="name">CATÁLOGO</span>
     <div class="desc">Por tipo y grupo muscular · solo consulta</div>
     <div class="count">${catalogUniqueCount()} ejercicios de serie · muñeco en cada uno e ${GUIDE_I} en cada ejercicio</div></span>
     <span class="chev">›</span></button>
   <p class="muted small" style="text-align:center">GetReady iPhone v${VERSION} · tus datos se guardan en este iPhone</p>`;
  $('#btn-settings').onclick=()=>{view={name:'settings'};render();};
  $('#btn-catalog').onclick=()=>busy(()=>{resetCatalogNav();view={name:'catalog'};render();});
  document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{view={name:'section',section:+b.dataset.section};render();});}
function renderSection(section){
  const s=D.SECTIONS[section];
  const favs=state.workouts.filter(w=>w.section===section);
  $('#app').innerHTML=`
   <div class="topbar"><button class="icon-btn" id="back" aria-label="Volver">‹</button>
   <h2 style="color:${s.color}">${s.name}</h2></div>
   <p class="subtitle">Solo favoritos de esta sección</p>
   ${favs.length?favs.map(w=>`<div class="card fav">
      <canvas data-figure="${figureIdForName(firstExercise(w))}" data-color="${s.color}"></canvas>
      <button class="grow" data-edit="${esc(w.id)}" style="text-align:left">
        <div class="title">${esc(w.name)}</div><div class="sum">${esc(workoutSummary(w))}</div></button>
      <button class="icon-btn small" data-menu="${esc(w.id)}" aria-label="Opciones">⋯</button>
      <button class="play" data-play="${esc(w.id)}" style="background:${s.color}" aria-label="Empezar">▶</button>
    </div>`).join(''):'<div class="card muted">Todavía no hay favoritos aquí. Crea el primero.</div>'}
   <button class="primary" id="new" style="background:${s.color}">+ NUEVO ENTRENAMIENTO</button>`;
  $('#back').onclick=()=>{view={name:'home'};render();};
  $('#new').onclick=()=>openEditor(newWorkout(section),true);
  document.querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>startSession(findWorkout(b.dataset.play)));
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openEditor(structuredClone(findWorkout(b.dataset.edit)),false));
  document.querySelectorAll('[data-menu]').forEach(b=>b.onclick=()=>workoutMenu(findWorkout(b.dataset.menu)));}
function findWorkout(id){return state.workouts.find(w=>w.id===id);}
function newWorkout(section){
  const base={id:uid(),syncId:uid(),name:'Nuevo entrenamiento',type:section===3?2:section===2?1:0,
    section,rounds:section===3?1:section===2?6:3,start:[],segments:[],end:[],updatedAt:Date.now(),
    inhale:4,exhale:6,transition:5,exercise:'Flexiones',down:4,holdDown:2,up:4,holdUp:0,beepMs:1000};
  if(section===0)base.segments=[segTime('Correr',300),segTime('Andar',60)];
  if(section===1)base.segments=[segTime('Flexiones',40),segTime('Descanso',30)];
  if(section===3)base.segments=[segTime('Gato-vaca',60),segTime('Niño',60)];
  return base;}
function workoutMenu(w){
  openModal(`<div class="close-row"><h3>${esc(w.name)}</h3><button class="icon-btn small" data-close>✕</button></div>
   <button class="menu-item" id="m-play">▶ Empezar</button>
   <button class="menu-item" id="m-edit">Editar</button>
   <button class="menu-item" id="m-share" style="color:var(--green)">Compartir…</button>
   <button class="menu-item" id="m-dup">Duplicar</button>
   ${D.SECTIONS.filter(s=>s.id!==w.section).map(s=>`<button class="menu-item" data-move="${s.id}">Mover a ${s.name}</button>`).join('')}
   <button class="menu-item danger" id="m-del">Borrar favorito</button>`);
  $('#m-play').onclick=()=>{closeModal();startSession(w);};
  $('#m-edit').onclick=()=>{closeModal();openEditor(structuredClone(w),false);};
  $('#m-share').onclick=()=>{closeModal();busy(()=>openShare(w));};
  $('#m-dup').onclick=()=>{const c=structuredClone(w);c.id=uid();c.syncId=uid();c.name=w.name+' copia';c.updatedAt=Date.now();
    state.workouts.push(c);save();closeModal();render();toast('Favorito duplicado.');};
  document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{w.section=+b.dataset.move;w.updatedAt=Date.now();
    save();closeModal();view={name:'section',section:w.section};render();toast('Movido a '+D.SECTIONS[w.section].name+'.');});
  $('#m-del').onclick=()=>{const idx=state.workouts.indexOf(w);state.workouts.splice(idx,1);save();closeModal();render();
    toast('Favorito borrado.','DESHACER',()=>{state.workouts.splice(idx,0,w);save();render();});};}
function openEditor(w,isNew){editor={workout:w,isNew};view={name:'editor'};render();}
const ZONES=[{key:'start',name:'INICIO',note:'no se repite',color:WARMUP_COLOR,mode:MODE_WARMUP},
 {key:'segments',name:'PRINCIPAL',note:''},
 {key:'end',name:'FINAL',note:'no se repite',color:STRETCH_COLOR,mode:MODE_STRETCH}];
function renderEditor(){
  const w=editor.workout,s=D.SECTIONS[w.section];
  $('#app').innerHTML=`
   <div class="topbar"><button class="icon-btn" id="back" aria-label="Volver">‹</button>
   <h2 style="color:${s.color}">${editor.isNew?'Nuevo entrenamiento':'Editar'}</h2></div>
   <div class="field"><label>Nombre</label><input type="text" id="w-name" value="${esc(w.name)}"></div>
   <div class="row">
     <div class="field"><label>Sección</label><select id="w-section">
       ${D.SECTIONS.map(x=>`<option value="${x.id}" ${x.id===w.section?'selected':''}>${x.name}</option>`).join('')}</select></div>
     <div class="field"><label>Series del principal</label><div class="stepper">
       <button id="rounds-minus">−</button><span class="num">×${w.rounds}</span><button id="rounds-plus">+</button></div></div>
   </div>
   ${w.section===3?`<div class="card"><b>Respiración guía</b>
     <div class="row" style="margin-top:10px">
       <div class="field"><label>Inhala (s)</label><input type="number" id="w-inhale" min="1" max="30" value="${w.inhale??4}"></div>
       <div class="field"><label>Exhala (s)</label><input type="number" id="w-exhale" min="1" max="30" value="${w.exhale??6}"></div>
       <div class="field"><label>Transición (s)</label><input type="number" id="w-transition" min="0" max="60" value="${w.transition??5}"></div>
     </div></div>`:''}
   ${ZONES.map((z,zi)=>`<div class="zone" style="border-color:${z.color||s.color}">
     <div class="zone-head"><span class="zname" style="color:${z.color||s.color}">${z.name}${zi===1?' ×'+w.rounds:''}</span>
     <span class="znote">${z.note}</span></div>
     ${(w[z.key]||[]).map((seg,i)=>`<div class="seg">
       <canvas data-figure="${figureIdForSegment(seg,w)}" data-color="${KIND_COLOR[kindForSegment(seg,w)]}"></canvas>
       <button class="grow" data-seg="${z.key}:${i}" style="text-align:left">
         <div class="title">${esc(seg.exercise)}</div><div class="val">${esc(segLabel(seg,w))}</div></button>
       ${isGenericName(seg.exercise)?'':`<button class="icon-btn small guide-btn" data-guide="${z.key}:${i}" aria-label="Información de ${esc(seg.exercise)}">${GUIDE_I}</button>`}
       <button class="icon-btn small" data-up="${z.key}:${i}" aria-label="Subir">↑</button>
       <button class="icon-btn small" data-down="${z.key}:${i}" aria-label="Bajar">↓</button>
       <button class="icon-btn small" data-del="${z.key}:${i}" aria-label="Quitar">✕</button>
     </div>`).join('')||'<p class="muted small" style="margin:4px 2px 10px">Vacío (opcional).</p>'}
     ${z.mode?`<button class="suggested-btn" data-suggested="${z.mode}" style="background:${z.color}">${z.mode===MODE_WARMUP?'Calentamientos sugeridos':'Estiramientos sugeridos'}</button>
     <button class="add-btn mobility-add" data-mobility-add="${z.mode}" style="border-color:${z.color};color:${z.color}">+ ${z.mode===MODE_WARMUP?'Calentamiento':'Estiramiento'} por grupo muscular</button>`:''}
     <button class="add-btn" data-add="${z.key}">+ Añadir a ${z.name.toLowerCase()}</button>
   </div>`).join('')}
   <div class="card"><div class="kv"><span>Duración total aproximada</span><b>${fmtClock(totalDuration(w))}</b></div>
   <p class="muted small">Inicio y Final se hacen una sola vez. El Principal se repite por series.
   Puedes añadir ejercicios de otras secciones: una carrera o un saludo al sol dentro de un circuito, por ejemplo.</p></div>
   <div class="row"><button class="secondary" id="save">GUARDAR</button>
   <button class="primary" id="start" style="background:${s.color};margin:10px 0">EMPEZAR</button></div>`;
  const syncFields=()=>{w.name=$('#w-name').value.trim()||'Entrenamiento';
    if($('#w-inhale')){w.inhale=clamp(+$('#w-inhale').value||4,1,30);w.exhale=clamp(+$('#w-exhale').value||6,1,30);
      w.transition=clamp(+$('#w-transition').value||0,0,60);}};
  $('#back').onclick=()=>{view=editor.returnView||{name:'section',section:w.section};render();};
  $('#w-name').onchange=syncFields;
  $('#w-section').onchange=e=>{syncFields();w.section=+e.target.value;
    w.type=w.section===3?2:w.section===2&&!(w.segments||[]).length?1:0;renderEditor();paintFigures();};
  $('#rounds-minus').onclick=()=>{syncFields();w.rounds=clamp(w.rounds-1,1,99);renderEditor();paintFigures();};
  $('#rounds-plus').onclick=()=>{syncFields();w.rounds=clamp(w.rounds+1,1,99);renderEditor();paintFigures();};
  document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{syncFields();busy(()=>openSelector(b.dataset.add));});
  document.querySelectorAll('[data-suggested]').forEach(b=>b.onclick=()=>{syncFields();
    busy(()=>openSuggested(+b.dataset.suggested));});
  document.querySelectorAll('[data-mobility-add]').forEach(b=>b.onclick=()=>{syncFields();
    busy(()=>openMobilityList(+b.dataset.mobilityAdd));});
  document.querySelectorAll('[data-seg]').forEach(b=>b.onclick=()=>{syncFields();
    const [zone,i]=b.dataset.seg.split(':');openSegmentEditor(zone,+i);});
  document.querySelectorAll('[data-guide]').forEach(b=>b.onclick=()=>{
    const [zone,i]=b.dataset.guide.split(':');openSegmentGuide(w[zone][+i],w);});
  const move=(zone,i,dir)=>{syncFields();const arr=w[zone],j=i+dir;
    if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]];renderEditor();paintFigures();};
  document.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const[z,i]=b.dataset.up.split(':');move(z,+i,-1);});
  document.querySelectorAll('[data-down]').forEach(b=>b.onclick=()=>{const[z,i]=b.dataset.down.split(':');move(z,+i,1);});
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{syncFields();
    const[z,i]=b.dataset.del.split(':');const[removed]=w[z].splice(+i,1);renderEditor();paintFigures();
    toast(removed.exercise+' eliminado.','DESHACER',()=>{w[z].splice(+i,0,removed);renderEditor();paintFigures();});});
  $('#save').onclick=()=>{syncFields();saveEditor();view={name:'section',section:w.section};render();toast('Guardado.');};
  $('#start').onclick=()=>{syncFields();saveEditor();startSession(structuredClone(w));};}
function saveEditor(){
  const w=editor.workout;w.updatedAt=Date.now();
  const stored=structuredClone(w);delete stored.templateRef;
  const idx=state.workouts.findIndex(x=>x.id===w.id);
  if(idx>=0)state.workouts[idx]=stored;else state.workouts.push(stored);
  editor.isNew=false;save();}
/* Lista manual de calentamientos/estiramientos agrupada por grupo
   muscular (General primero en calentamientos), con buscador y
   selección múltiple. Cada entrada aparece bajo su grupo principal
   y también bajo los grupos que además activa/estira, marcada. */
function openMobilityList(mode){
  const w=editor.workout,warm=mode===MODE_WARMUP;
  const zoneKey=warm?'start':'end',color=KIND_COLOR[warm?4:5];
  const catalog=mobilityCatalog(mode);
  const selected=new Set();
  const groupOrder=['general',...MOB.groups.map(g=>g.id)];
  openModal(`<div class="close-row"><h3 style="color:${color}">Añadir ${warm?'calentamiento':'estiramiento'}</h3>
   <button class="icon-btn small" data-close>✕</button></div>
   <p class="muted small">A ${warm?'INICIO':'FINAL'} · por grupo muscular · selección múltiple, con la dosis del catálogo.</p>
   <div class="field"><input type="search" id="mob-search" placeholder="Buscar ${warm?'calentamiento':'estiramiento'}…"></div>
   <div id="mob-list"></div>
   <button class="primary" id="mob-add" style="background:${color}" disabled>AÑADIR A ${warm?'INICIO':'FINAL'}</button>
   <p class="muted small" style="text-align:center">También aparecen bajo los grupos secundarios, con la marca «también ${warm?'activa':'estira'}».</p>`);
  const doseLabel=d=>fmtClock(d.seconds)+(d.twoSides?'/lado':'')+(d.alternates?' · alterna':'');
  const draw=()=>{
    const q=norm($('#mob-search').value);
    let html='';
    for(const gid of groupOrder){
      const entries=catalog.filter(d=>(d.group===gid||d.otherGroups.includes(gid))&&
        (!q||norm(d.name).includes(q)||norm(muscleGroupName(gid)).includes(q)));
      if(!entries.length)continue;
      html+=`<div class="sel-group" style="color:${color}">${esc(muscleGroupName(gid).toUpperCase())}</div>`;
      html+=entries.map(d=>`<div class="sel-item ${selected.has(d.id)?'picked':''}">
        <button class="sel-main" data-mob="${esc(d.id)}">
        <canvas data-figure="${d.figureId}" data-color="${color}"></canvas>
        <span class="grow"><b>${esc(d.name)}</b>
        <div class="muted small">${esc(muscleGroupName(d.group))} · ${doseLabel(d)}${d.group!==gid?' · también '+(warm?'activa':'estira'):''}</div></span>
        <span class="check" style="${selected.has(d.id)?'background:'+color+';border-color:'+color:''}">${selected.has(d.id)?'✓':''}</span>
        </button>
        <button class="icon-btn small guide-btn" data-guide-mob="${esc(d.id)}" aria-label="Información de ${esc(d.name)}">${GUIDE_I}</button>
        </div>`).join('');}
    $('#mob-list').innerHTML=html||'<p class="muted">Sin resultados.</p>';
    paintFigures($('#mob-list'));
    document.querySelectorAll('[data-mob]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.mob;
      selected.has(id)?selected.delete(id):selected.add(id);
      busy(draw,{minMs:0});});
    document.querySelectorAll('[data-guide-mob]').forEach(b=>b.onclick=()=>{
      const d=mobilityDefByIdOrName(mode,b.dataset.guideMob);
      if(d)openGuide(d.name,{mode,figureId:d.figureId,color,kind:warm?4:5});});
    const chosen=catalog.filter(d=>selected.has(d.id));
    const total=chosen.reduce((a,d)=>a+mobilityTotalSeconds(d),0);
    const btn=$('#mob-add');
    btn.disabled=!chosen.length;
    btn.textContent=chosen.length?
      `AÑADIR ${chosen.length} A ${warm?'INICIO':'FINAL'} · ${fmtClock(total)}`:
      `AÑADIR A ${warm?'INICIO':'FINAL'}`;};
  $('#mob-search').oninput=debounce(()=>busy(draw,{minMs:0}),BUSY_SEARCH_MS);
  $('#mob-add').onclick=()=>{
    const chosen=catalog.filter(d=>selected.has(d.id));
    if(!chosen.length)return;
    const before=[...w[zoneKey]];
    chosen.forEach(d=>w[zoneKey].push(segMobility(d,0)));
    closeModal();renderEditor();paintFigures();
    toast(chosen.length+(warm?' calentamiento(s) añadido(s) a Inicio.':
      ' estiramiento(s) añadido(s) a Final.'),'DESHACER',()=>{
      w[zoneKey]=before;renderEditor();paintFigures();});};
  draw();}
/* Propuesta de sugeridos: casillas, razón por fila y tiempo total
   antes de confirmar. Si la zona ya tiene bloques de movilidad,
   por defecto se añaden solo los que faltan; se puede sustituir. */
function openSuggested(mode){
  const w=editor.workout,warm=mode===MODE_WARMUP;
  const zoneKey=warm?'start':'end',color=KIND_COLOR[warm?4:5];
  const present=(w[zoneKey]||[]).filter(seg=>segMode(seg,w)===mode).length;
  let replace=false;
  let suggestions=[],selected=new Set();
  const compute=()=>{
    if(replace){
      const clone=structuredClone(w);
      clone[zoneKey]=clone[zoneKey].filter(seg=>segMode(seg,clone)!==mode);
      suggestions=warm?suggestWarmups(clone):suggestStretches(clone);
    }else suggestions=warm?suggestWarmups(w):suggestStretches(w);
    selected=new Set(suggestions.map(sg=>sg.def.id));};
  compute();
  const coverageNote=()=>{
    if(warm){
      const covered=(w.start||[]).some(seg=>{
        const m=segMode(seg,w),def=mobilityDefOf(seg,w);
        return (m===MODE_WARMUP&&def&&def.group==='general')||
          (m!==MODE_WARMUP&&m!==MODE_STRETCH&&isCardioOrPool(seg.exercise)&&
           segDurationApprox(seg,w)>=60);});
      if(covered&&!replace)
        return 'Lo que ya hay en Inicio cubre el pulso y parte de la pierna: sugerencia corta de movilidad y activación.';
    }else if(present&&!replace){
      return `Ya hay ${present} estiramiento(s) en Final: se proponen solo los que faltan (máximo 6 en total).`;}
    return '';};
  const draw=()=>{
    const unassigned=unassignedExercises(w,warm);
    const chosen=suggestions.filter(sg=>selected.has(sg.def.id));
    openModal(`<div class="close-row"><h3 style="color:${color}">${warm?'Calentamientos sugeridos':'Estiramientos sugeridos'}</h3>
     <button class="icon-btn small" data-close>✕</button></div>
     <p class="muted small">${warm?'Para preparar los músculos del Principal (y del Final que no sea estiramiento).':
       'Según los músculos ejercitados en Inicio, Principal y Final.'}</p>
     ${coverageNote()?`<div class="banner" style="border-color:${color}">${esc(coverageNote())}</div>`:''}
     ${present?`<div class="row" style="margin-bottom:10px">
       <button class="secondary ${replace?'':'picked-btn'}" data-replace="0" style="margin:0">Añadir los que falten</button>
       <button class="secondary ${replace?'picked-btn':''}" data-replace="1" style="margin:0">Sustituir los actuales</button></div>`:''}
     ${suggestions.length?suggestions.map(sg=>`<div class="sel-item ${selected.has(sg.def.id)?'picked':''}">
       <button class="sel-main" data-sug="${esc(sg.def.id)}">
       <span class="check" style="${selected.has(sg.def.id)?'background:'+color+';border-color:'+color:''}">${selected.has(sg.def.id)?'✓':''}</span>
       <canvas data-figure="${sg.def.figureId}" data-color="${color}"></canvas>
       <span class="grow"><b>${esc(sg.def.name)}</b>
       <div class="muted small">${esc(sg.reason)} · ${esc(muscleGroupName(sg.groupId))}</div></span>
       <b style="color:${color}">${fmtClock(sg.def.seconds)}${sg.def.twoSides?'/lado':''}</b>
       </button>
       <button class="icon-btn small guide-btn" data-guide-sug="${esc(sg.def.id)}" aria-label="Información de ${esc(sg.def.name)}">${GUIDE_I}</button>
       </div>`).join(''):
       `<p class="muted">No hay nada que sugerir: o el entrenamiento todavía no carga músculos
        suficientes, o lo que ya hay en ${warm?'Inicio':'Final'} lo cubre.</p>
        <button class="secondary" id="sug-manual">Ver la lista completa por grupo muscular</button>`}
     ${unassigned.length?`<p class="muted small">${unassigned.length} ejercicio(s) sin músculos asignados no se han tenido en cuenta: ${esc(unassigned.join(', '))}.</p>`:''}
     <div class="kv"><span>${chosen.length} elegidos · máximo ${MOB.maxSuggested??6}</span>
       <b style="color:${color}">Total ${fmtClock(suggestionsTotalSeconds(chosen))}</b></div>
     <p class="muted small">${warm?'20–40 s por bloque · movilidad y activación. Podrás reordenarlos o borrarlos después.':
       '30 s por lado · 20 s articulaciones pequeñas. Podrás reordenarlos o borrarlos después.'}</p>
     <div class="row"><button class="secondary" data-close style="margin:0">CANCELAR</button>
     <button class="primary" id="sug-add" style="background:${color};margin:0" ${chosen.length?'':'disabled'}>AÑADIR A ${warm?'INICIO':'FINAL'}</button></div>`);
    document.querySelectorAll('[data-replace]').forEach(b=>b.onclick=()=>{
      replace=b.dataset.replace==='1';compute();draw();});
    document.querySelectorAll('[data-sug]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.sug;
      selected.has(id)?selected.delete(id):selected.add(id);draw();});
    document.querySelectorAll('[data-guide-sug]').forEach(b=>b.onclick=()=>{
      const sg=suggestions.find(x=>x.def.id===b.dataset.guideSug);
      if(sg)openGuide(sg.def.name,{mode,figureId:sg.def.figureId,color,
        kind:warm?4:5});});
    if($('#sug-manual'))$('#sug-manual').onclick=()=>busy(()=>openMobilityList(mode));
    if($('#sug-add'))$('#sug-add').onclick=()=>{
      const chosenNow=suggestions.filter(sg=>selected.has(sg.def.id));
      if(!chosenNow.length)return;
      const before=[...w[zoneKey]];
      if(replace)w[zoneKey]=w[zoneKey].filter(seg=>segMode(seg,w)!==mode);
      chosenNow.forEach(sg=>w[zoneKey].push(structuredClone(sg.segment)));
      closeModal();renderEditor();paintFigures();
      toast(chosenNow.length+(warm?' calentamiento(s) añadido(s) a Inicio.':
        ' estiramiento(s) añadido(s) a Final.'),'DESHACER',()=>{
        w[zoneKey]=before;renderEditor();paintFigures();});};};
  draw();}
function openSelector(zone){
  const w=editor.workout,current=w.section;
  // Los 32 nombres nuevos v4 no se duplican aquí: entran por los
  // grupos Calentamientos/Estiramientos (sin sección propia).
  const items=allExercises()
    .filter(e=>e.custom||(e.kind!==4&&e.kind!==5))
    .map(e=>({...e,sections:exerciseSections(e.name,e.kind,e.section)}));
  items.forEach(e=>e.rank=selectorRank(e.sections,current));
  const ordered=[...items].sort((a,b)=>a.rank-b.rank); // estable: conserva orden de catálogo
  const itemHtml=e=>`<div class="sel-item">
    <button class="sel-main" data-pick="${esc(e.name)}">
    <canvas data-figure="${e.figureId}" data-color="${KIND_COLOR[e.kind]}"></canvas>
    <span class="grow"><b>${esc(e.name)}</b>${e.setId?'<div class="muted small">Secuencia de yoga</div>':''}</span>
    ${e.rank===2?`<span class="tag" style="background:${D.SECTIONS[e.sections[0]].color}">${D.SECTIONS[e.sections[0]].name}</span>`:''}
    </button>
    ${isGenericName(e.name)?'':`<button class="icon-btn small guide-btn" data-guide-pick="${esc(e.name)}" aria-label="Información de ${esc(e.name)}">${GUIDE_I}</button>`}
    </div>`;
  const mobilityHtml=(mode,q)=>{
    const warm=mode===MODE_WARMUP,color=KIND_COLOR[warm?4:5];
    const list=mobilityCatalog(mode).filter(d=>!q||norm(d.name).includes(q)||
      norm(muscleGroupName(d.group)).includes(q));
    if(!list.length)return'';
    return`<div class="sel-group" style="color:${color}">${warm?'CALENTAMIENTOS · INICIO':'ESTIRAMIENTOS · FINAL'}</div>`+
      list.map(d=>`<div class="sel-item">
        <button class="sel-main" data-mob-pick="${mode}:${esc(d.id)}">
        <canvas data-figure="${d.figureId}" data-color="${color}"></canvas>
        <span class="grow"><b>${esc(d.name)}</b>
        <div class="muted small">${esc(muscleGroupName(d.group))} · ${fmtClock(d.seconds)}${d.twoSides?'/lado':''}</div></span>
        <span class="tag" style="background:${color}">${warm?'Calentamiento':'Estiramiento'}</span>
        </button>
        <button class="icon-btn small guide-btn" data-guide-mob-pick="${mode}:${esc(d.id)}" aria-label="Información de ${esc(d.name)}">${GUIDE_I}</button>
        </div>`).join('');};
  openModal(`<div class="close-row"><h3>Añadir ejercicio</h3><button class="icon-btn small" data-close>✕</button></div>
   <p class="muted small">Desde ${D.SECTIONS[current].name}: primero los de tu sección; también puedes añadir de otras.
   Calentamientos y estiramientos no tienen sección propia: viven en Inicio y Final.</p>
   <div class="field"><input type="search" id="sel-search" placeholder="Buscar ejercicio…"></div>
   <div id="sel-list"></div>
   <button class="secondary" id="sel-create">+ Crear ejercicio propio</button>`);
  const draw=q=>{
    q=norm(q);
    const list=ordered.filter(e=>norm(e.name).includes(q));
    const here=list.filter(e=>e.rank<2),other=list.filter(e=>e.rank===2);
    const firstMode=zone==='end'?MODE_STRETCH:MODE_WARMUP;
    const secondMode=zone==='end'?MODE_WARMUP:MODE_STRETCH;
    const html=mobilityHtml(firstMode,q)+
      (here.length?`<div class="sel-group" style="color:${D.SECTIONS[current].color}">${D.SECTIONS[current].name.toUpperCase()}</div>`+here.map(itemHtml).join(''):'')+
      mobilityHtml(secondMode,q)+
      (other.length?`<div class="sel-group muted">OTRAS SECCIONES</div>`+other.map(itemHtml).join(''):'');
    $('#sel-list').innerHTML=html||'<p class="muted">Sin resultados.</p>';
    paintFigures($('#sel-list'));
    document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>addSegment(zone,b.dataset.pick));
    document.querySelectorAll('[data-guide-pick]').forEach(b=>b.onclick=()=>{
      const e=items.find(x=>x.name===b.dataset.guidePick);
      if(e&&!isGenericName(e.name))openGuide(e.name,{figureId:e.figureId,kind:e.kind,
        color:KIND_COLOR[e.kind],setId:e.setId});});
    document.querySelectorAll('[data-mob-pick]').forEach(b=>b.onclick=()=>{
      const [mode,id]=b.dataset.mobPick.split(':');
      addMobilitySegment(zone,mobilityDefByIdOrName(+mode,id));});
    document.querySelectorAll('[data-guide-mob-pick]').forEach(b=>b.onclick=()=>{
      const [mode,id]=b.dataset.guideMobPick.split(':');
      const d=mobilityDefByIdOrName(+mode,id);
      if(d)openGuide(d.name,{mode:+mode,figureId:d.figureId,
        color:KIND_COLOR[+mode===MODE_WARMUP?4:5],
        kind:+mode===MODE_WARMUP?4:5});});};
  draw('');
  const drawSelBusy=debounce(v=>busy(()=>draw(v),{minMs:0}),BUSY_SEARCH_MS);
  $('#sel-search').oninput=e=>drawSelBusy(e.target.value);
  $('#sel-create').onclick=()=>openCreateExercise(zone);}
function addMobilitySegment(zone,def){
  if(!def)return;
  const w=editor.workout;w[zone].push(segMobility(def,0));
  closeModal();renderEditor();paintFigures();
  openSegmentEditor(zone,w[zone].length-1);}
function defaultSegmentFor(name,section){
  const set=yogaSetByName(name);
  if(set)return segYogaSet(set.id,set.defaultRounds,set.defaultRhythmSec);
  const kind=kindForName(name);
  if(kind===4||kind===5){
    const def=mobilityDefByIdOrName(kind===4?MODE_WARMUP:MODE_STRETCH,name);
    return def?segMobility(def,0):
      {exercise:name,value:30,mode:kind===4?MODE_WARMUP:MODE_STRETCH};}
  if(isYogaPose(name))return{exercise:name,value:60,mode:4};
  if(section===2&&isTempoSuitable(name,kindForName(name)))
    return{exercise:name,value:60,mode:3,tempoDown:4,tempoHoldDown:2,tempoUp:4,tempoHoldUp:0,tempoReps:6,tempoBeepMs:1000};
  return segTime(name,norm(name)==='descanso'?60:40);}
function addSegment(zone,name){
  const w=editor.workout;w[zone].push(defaultSegmentFor(name,w.section));
  closeModal();renderEditor();paintFigures();
  openSegmentEditor(zone,w[zone].length-1);}
function openCreateExercise(zone){
  openModal(`<div class="close-row"><h3>Ejercicio propio</h3><button class="icon-btn small" data-close>✕</button></div>
   <div class="field"><label>Nombre</label><input type="text" id="c-name" placeholder="Ej.: Sentadilla con mochila"></div>
   <div class="row"><div class="field"><label>Tipo</label><select id="c-kind">
     ${KIND_NAME.map((n,i)=>`<option value="${i}">${n}</option>`).join('')}</select></div>
   <div class="field"><label>Sección</label><select id="c-section">
     ${D.SECTIONS.map(s=>`<option value="${s.id}" ${s.id===editor.workout.section?'selected':''}>${s.name}</option>`).join('')}</select></div></div>
   <div class="field"><label>Muñeco</label><select id="c-figure">
     ${[...D.BUILTIN,{name:'Genérico',figureId:'generico'}].map(d=>`<option value="${d.figureId}">${esc(d.name)}</option>`).join('')}
   </select></div>
   <canvas id="c-preview" style="width:130px;height:130px;display:block;margin:4px auto"></canvas>
   <div class="field"><label>Músculos (para los sugeridos)</label>
     <p class="muted small" style="margin:0 0 8px">Toca un grupo para marcarlo
     <b style="color:var(--green)">principal</b>, otra vez
     <b style="color:var(--amber)">secundario</b> y otra para quitarlo.
     Sin asignar, los sugeridos no lo tendrán en cuenta.</p>
     <div class="chips" id="c-muscles">${MOB.groups.map(g=>
       `<button class="chip" data-muscle="${g.id}">${esc(g.name)}</button>`).join('')}</div></div>
   <button class="primary" id="c-save" style="background:var(--green)">CREAR Y AÑADIR</button>`);
  const preview=()=>drawFigure($('#c-preview'),$('#c-figure').value,
    staticTFor($('#c-figure').value),KIND_COLOR[+$('#c-kind').value]);
  $('#c-figure').onchange=preview;$('#c-kind').onchange=preview;preview();
  const muscleState=new Map(); // id -> 1 principal, 2 secundario
  document.querySelectorAll('[data-muscle]').forEach(b=>b.onclick=()=>{
    const id=b.dataset.muscle,next=((muscleState.get(id)||0)+1)%3;
    if(next)muscleState.set(id,next);else muscleState.delete(id);
    b.className='chip'+(next===1?' primary-muscle':next===2?' secondary-muscle':'');});
  $('#c-save').onclick=()=>{
    const name=$('#c-name').value.trim();if(!name){toast('Ponle un nombre.');return;}
    if(builtinDef(name)||yogaSetByName(name)){toast('Ese ejercicio ya existe en el catálogo.');return;}
    state.custom=state.custom.filter(c=>norm(c.name)!==norm(name));
    state.custom.push({name,figureId:$('#c-figure').value,kind:+$('#c-kind').value,
      section:+$('#c-section').value,updatedAt:Date.now(),
      musclesP:MOB.groups.filter(g=>muscleState.get(g.id)===1).map(g=>g.id),
      musclesS:MOB.groups.filter(g=>muscleState.get(g.id)===2).map(g=>g.id)});
    save();addSegment(zone,name);};}
function openSegmentEditor(zone,index){
  const w=editor.workout,seg=w[zone][index];if(!seg)return;
  const mode=segMode(seg,w),set=seg.set?yogaSetById(seg.set):null;
  const canTempo=isTempoSuitable(seg.exercise,kindForName(seg.exercise));
  const canDistance=!set&&!isYogaPose(seg.exercise)&&!isMobilityMode(mode);
  const warmDef=warmupDef(seg.mob||seg.exercise);
  const stretchD=stretchDef(seg.mob||seg.exercise);
  const mobDef=mobilityDefOf(seg,w);
  openModal(`<div class="close-row"><h3>${esc(seg.exercise)}</h3><button class="icon-btn small" data-close>✕</button></div>
   <canvas id="seg-figure" style="width:150px;height:150px;display:block;margin:2px auto"></canvas>
   ${set?`<p class="muted" style="text-align:center">Secuencia de yoga · ${esc(set.subtitle)}</p>
     <div class="row"><div class="field"><label>Vueltas</label><input type="number" id="s-rounds" min="1" max="30" value="${seg.setRounds||set.defaultRounds}"></div>
     <div class="field"><label>Ritmo (s/movimiento)</label><select id="s-rhythm">
       ${[3,4,6,8].map(r=>`<option value="${r}" ${r===(seg.setRhythm||set.defaultRhythmSec)?'selected':''}>${r} · ${{3:'Dinámico',4:'Fluido',6:'Suave',8:'Muy suave'}[r]}</option>`).join('')}
     </select></div></div>
     <button class="secondary" id="s-guide">${GUIDE_I} Guía de la secuencia</button>`
   :`<div class="field"><label>Modo</label><select id="s-mode">
       <option value="1" ${mode===1?'selected':''}>Tiempo</option>
       ${canDistance?`<option value="2" ${mode===2?'selected':''}>Distancia GPS</option>`:''}
       ${canTempo?`<option value="3" ${mode===3?'selected':''}>Metrónomo (tempo)</option>`:''}
       ${isYogaPose(seg.exercise)?`<option value="4" ${mode===4?'selected':''}>Postura de yoga</option>`:''}
       ${warmDef||mode===MODE_WARMUP?`<option value="6" ${mode===MODE_WARMUP?'selected':''}>Calentamiento</option>`:''}
       ${stretchD||mode===MODE_STRETCH?`<option value="7" ${mode===MODE_STRETCH?'selected':''}>Estiramiento</option>`:''}
     </select></div>
     <div id="s-fields"></div>
     ${isGenericName(seg.exercise)?'':`<button class="secondary" id="s-guide">${GUIDE_I} Cómo se hace</button>`}` }
   <div class="field"><label>Mover a zona</label><select id="s-zone">
     ${ZONES.map(z=>`<option value="${z.key}" ${z.key===zone?'selected':''}>${z.name}</option>`).join('')}</select></div>
   <button class="primary" id="s-save" style="background:${D.SECTIONS[w.section].color}">GUARDAR BLOQUE</button>`);
  const segFigure=figureIdForSegment(seg,w);
  drawFigure($('#seg-figure'),segFigure,staticTFor(segFigure),
    KIND_COLOR[kindForSegment(seg,w)]);
  if($('#s-guide'))$('#s-guide').onclick=()=>openSegmentGuide(seg,w);
  const drawFields=()=>{
    if(set)return;const m=+$('#s-mode').value;const box=$('#s-fields');
    if(m===3){box.innerHTML=`<div class="row">
      <div class="field"><label>Bajar (s)</label><input type="number" id="s-down" min="0" max="30" value="${seg.tempoDown??4}"></div>
      <div class="field"><label>Aguantar abajo</label><input type="number" id="s-hd" min="0" max="30" value="${seg.tempoHoldDown??2}"></div></div>
      <div class="row"><div class="field"><label>Subir (s)</label><input type="number" id="s-up" min="0" max="30" value="${seg.tempoUp??4}"></div>
      <div class="field"><label>Aguantar arriba</label><input type="number" id="s-hu" min="0" max="30" value="${seg.tempoHoldUp??0}"></div></div>
      <div class="field"><label>Repeticiones</label><input type="number" id="s-reps" min="1" max="100" value="${seg.tempoReps??6}"></div>`;}
    else if(m===2){box.innerHTML=`<div class="field"><label>Distancia (metros)</label>
      <input type="number" id="s-value" min="10" step="10" value="${mode===2?seg.value:500}"></div>
      <p class="muted small">El GPS del iPhone medirá el tramo con la app visible y el permiso de ubicación concedido.</p>`;}
    else{
      const def=m===MODE_WARMUP?warmDef:m===MODE_STRETCH?stretchD:null;
      const perSide=(m===4&&yogaTwoSides(seg.exercise))||
        (isMobilityMode(m)&&def&&def.twoSides&&(seg.mSides===undefined||seg.mSides===1));
      const sidesValue=m===4?(seg.yogaSides??-1):(seg.mSides??-1);
      box.innerHTML=`<div class="field"><label>${perSide?'Segundos por lado':'Segundos'}</label>
      <input type="number" id="s-value" min="1" max="7200" value="${seg.value||(def?def.seconds:40)}"></div>
      ${isMobilityMode(m)&&def?`<p class="muted small">${m===MODE_WARMUP?'Calentamiento':'Estiramiento'} de
        ${esc(muscleGroupName(def.group))}${def.otherGroups.length?' · también '+(m===MODE_WARMUP?'activa':'estira')+' '+
          esc(def.otherGroups.map(muscleGroupName).join(', ')):''}${def.alternates?' · alterna lados dentro del bloque':''}.</p>`:''}
      ${(m===4||isMobilityMode(m))?`<div class="field"><label>Lados</label><select id="s-sides">
        <option value="-1" ${sidesValue===-1?'selected':''}>Automático${def?' ('+(def.twoSides?'ambos lados':'sin lado')+')':''}</option>
        <option value="0" ${sidesValue===0?'selected':''}>Sin lado</option>
        <option value="1" ${sidesValue===1?'selected':''}>Ambos lados</option>
        <option value="2" ${sidesValue===2?'selected':''}>Solo derecho</option>
        <option value="3" ${sidesValue===3?'selected':''}>Solo izquierdo</option></select></div>`:''}`;}};
  if(!set){drawFields();$('#s-mode').onchange=drawFields;}
  $('#s-save').onclick=()=>{
    if(set){seg.setRounds=clamp(+$('#s-rounds').value||1,1,30);seg.setRhythm=+$('#s-rhythm').value;
      seg.value=set.durationSec(seg.setRounds,seg.setRhythm);seg.mode=5;}
    else{const m=+$('#s-mode').value;seg.mode=m;
      if(m===3){seg.tempoDown=clamp(+$('#s-down').value||0,0,30);seg.tempoHoldDown=clamp(+$('#s-hd').value||0,0,30);
        seg.tempoUp=clamp(+$('#s-up').value||0,0,30);seg.tempoHoldUp=clamp(+$('#s-hu').value||0,0,30);
        seg.tempoReps=clamp(+$('#s-reps').value||1,1,100);seg.tempoBeepMs=1000;seg.value=segDurationApprox(seg,w);}
      else{seg.value=clamp(+$('#s-value').value||40,1,100000);
        if(m===4&&$('#s-sides'))seg.yogaSides=+$('#s-sides').value;
        if(isMobilityMode(m)){
          const def=m===MODE_WARMUP?warmDef:stretchD;
          if(def)seg.mob=def.id;
          if($('#s-sides')){
            const sv=+$('#s-sides').value;
            if(sv===-1)delete seg.mSides;else seg.mSides=sv;}
        }else if(mode!==m){delete seg.mob;delete seg.mSides;delete seg.origin;}}}
    const target=$('#s-zone').value;
    if(target!==zone){w[zone].splice(index,1);w[target].push(seg);}
    closeModal();renderEditor();paintFigures();};}
function mobilityGuide(mode,idOrName){
  const def=mobilityDefByIdOrName(mode,idOrName);
  if(!def)return null;
  return (mode===MODE_WARMUP?MOB.guides.warmup:MOB.guides.stretch)[def.id]||null;}
/* Guía i de cualquier ejercicio, como ExerciseGuides.forMode del
   núcleo: el modo manda (calentamiento/estiramiento/postura/
   secuencia), después la guía escrita del ejercicio (2-3 frases),
   la de yoga y la de movilidad; un propio sin guía usa la de su
   muñeco si es conocido y, si no, la genérica. Nunca null. */
function exerciseGuide(name){return EX_GUIDES[norm(name)]||null;}
function yogaGuide(name){
  return GUIDES[name]||Object.values(GUIDES).find(g=>norm(g.title)===norm(name))||null;}
function genericGuide(name){
  const base=EX_GUIDES.generico||{steps:[
    'Haz el movimiento como lo muestra el muñeco, a un ritmo que puedas mantener con buena técnica.',
    'Mantén el tronco firme y respira de forma regular, sin aguantar el aire.',
    'Para o baja el ritmo si la técnica se rompe o aparece dolor.'],
    alignment:'Calidad antes que cantidad: recorrido completo y controlado en cada repetición.',
    exit:'Acelerar hasta perder la postura o aguantar la respiración.',
    modification:'Reduce el recorrido, el ritmo o el tiempo del bloque hasta dominarlo.',
    noteLabels:['Técnica','Error típico','Si cuesta']};
  const c=state.custom.find(x=>norm(x.name)===norm(name));
  const muscles=c?[...(c.musclesP||[]),...(c.musclesS||[])].map(muscleGroupName):[];
  return {...base,title:name,
    subtitle:muscles.length?'Trabaja: '+muscles.join(', '):''};}
function resolveGuide(name,opts={}){
  let guide=opts.guide||null,subtitle=opts.subtitle||'';
  const mode=opts.mode;
  if(!guide&&isMobilityMode(mode))guide=mobilityGuide(mode,opts.mob||name);
  if(!guide&&opts.setId){
    const def=yogaSetById(opts.setId);
    guide=def?yogaGuide(def.name):null;}
  if(!guide&&mode===4)guide=yogaGuide(name);
  if(!guide)guide=exerciseGuide(name)||yogaGuide(name);
  if(!guide&&(warmupDef(name)||stretchDef(name)))
    guide=mobilityGuide(warmupDef(name)?MODE_WARMUP:MODE_STRETCH,name);
  if(!guide&&opts.figureId){
    const known=D.BUILTIN.find(d=>d.figureId===opts.figureId&&
      norm(d.name)!==norm(name));
    if(known){
      guide=exerciseGuide(known.name)||yogaGuide(known.name)||
        (warmupDef(known.name)?mobilityGuide(MODE_WARMUP,known.name):
         stretchDef(known.name)?mobilityGuide(MODE_STRETCH,known.name):null);
      if(guide&&!subtitle)subtitle='Guía del muñeco: '+known.name;}}
  if(!guide)guide=genericGuide(name);
  if(!subtitle&&guide.subtitle)subtitle=guide.subtitle;
  const kind=opts.kind??kindForName(name);
  return {guide,subtitle,kind,
    figureId:opts.figureId||figureIdForName(name),
    color:opts.color||KIND_COLOR[kind]};}
function openSegmentGuide(seg,w){
  const mode=segMode(seg,w),kind=kindForSegment(seg,w);
  openGuide(seg.exercise,{mode,mob:seg.mob,setId:seg.set,
    figureId:figureIdForSegment(seg,w),kind,color:KIND_COLOR[kind],
    subtitle:seg.set?'Secuencia de yoga':''});}
/* Guía del paso en sesión: secuencia (con el muñeco de la posición
   actual), movilidad por modo, o el ejercicio del bloque; en una
   transición, el ejercicio que se acaba de hacer. */
function openStepGuide(s,w){
  const kind=kindForSegment(s.segment,w);
  if(s.setId)openGuide(s.setName,{setId:s.setId,kind:3,
    figureId:figureIdForName(s.exercise),color:KIND_COLOR[3],
    subtitle:'Ahora: '+s.exercise+(s.sideText?' · '+s.sideText:'')});
  else if(s.isTransition)openGuide(s.segment.exercise,{
    mode:segMode(s.segment,w),mob:s.segment.mob,setId:s.segment.set,
    figureId:figureIdForSegment(s.segment,w),kind,color:KIND_COLOR[kind],
    subtitle:'Transición · venías de este ejercicio'});
  else openGuide(s.exercise,{mode:s.mode,mob:s.mob,
    figureId:figureIdForSegment(s.segment,w),kind,color:KIND_COLOR[kind],
    subtitle:s.sideText||''});}
let guideRaf=null;
function stopGuideAnimation(){
  if(guideRaf)cancelAnimationFrame(guideRaf);guideRaf=null;}
function startGuideAnimation(figureId,kind,color){
  stopGuideAnimation();
  const canvas=$('#guide-figure');if(!canvas)return;
  const reduced=window.matchMedia&&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduced){drawFigure(canvas,figureId,staticTFor(figureId),color);return;}
  const period=periodFor(figureId,kind);
  const loop=now=>{
    if(document.contains&&!document.contains(canvas)){guideRaf=null;return;}
    drawFigure(canvas,figureId,(now/period)%1,color);
    guideRaf=requestAnimationFrame(loop);};
  guideRaf=requestAnimationFrame(loop);}
function openGuide(name,opts={}){
  if(isGenericName(name))return; // el muñeco de reserva no tiene guía
  const r=resolveGuide(name,opts),guide=r.guide;
  const wasRunning=session&&!session.paused;
  if(wasRunning)pauseSession(true); // en sesión, la i pausa
  const stacked=!!($('#modal-root')&&$('#modal-root').firstElementChild);
  const labels=guide.noteLabels||['Alineación','Salida','Si cuesta'];
  const notes=[guide.alignment,guide.exit,guide.modification];
  const isExerciseGuide=!!guide.source;
  openModal(`<div class="close-row"><h3>${GUIDE_I} ${esc(guide.title)}</h3><button class="icon-btn small" data-close aria-label="Cerrar guía">✕</button></div>
   ${r.subtitle?`<p class="muted small" style="margin:2px 0 0">${esc(r.subtitle)}</p>`:''}
   ${wasRunning?'<p class="muted small">La sesión está en pausa mientras lees la guía.</p>':''}
   <canvas id="guide-figure" style="width:170px;height:170px;display:block;margin:2px auto"></canvas>
   ${isExerciseGuide
     ?`<p class="guide-text">${guide.steps.map(esc).join(' ')}</p>`
     :`<ol class="guide-steps">${guide.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`}
   ${notes.some(Boolean)?`<div class="card guide-notes">${notes.map((n,i)=>n?
     `<b>${esc(labels[i]||'')}</b><p class="muted">${esc(n)}</p>`:'').join('')}</div>`:''}
   <button class="primary" data-close style="background:${r.color}">${wasRunning?'VOLVER (sigue en pausa)':stacked?'VOLVER':'CERRAR'}</button>`,
   {push:true});
  startGuideAnimation(r.figureId,r.kind,r.color);}
/* Modal apilado: la guía i se abre encima del selector/editor y
   al cerrarla se vuelve a él tal cual estaba (buscador, selección
   y campos sin guardar incluidos). */
let modalStack=[];
function openModal(html,opts={}){
  stopGuideAnimation();
  const root=$('#modal-root'),current=root.firstElementChild;
  if(opts.push&&current)modalStack.push(current);
  else if(!opts.push)modalStack=[];
  root.innerHTML=`<div class="modal-back"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  if(document.body&&document.body.classList)document.body.classList.add('modal-open');
  const modalEl=$('.modal');if(modalEl)modalEl.scrollTop=0;
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=closeModal);
  $('.modal-back').addEventListener('click',e=>{if(e.target.classList.contains('modal-back'))closeModal();});
  paintFigures(root);}
function closeModal(){
  stopGuideAnimation();
  const root=$('#modal-root'),prev=modalStack.pop();
  root.innerHTML='';
  if(prev&&root.appendChild)root.appendChild(prev);
  else if(document.body&&document.body.classList)
    document.body.classList.remove('modal-open');}

// ---------- catálogo (solo consulta) ----------
/* Espejo de ExerciseGuides.catalogGroups() del núcleo Java:
   inventario completo agrupado por tipo, CON solapes — un ejercicio
   recomendado en dos tipos aparece en ambos grupos y su entrada lo
   dice con «También en …» (alsoIn). Conteos por tipo: Cardio 7,
   Circuito 38, Metrónomo 25, Yoga 33 (29 posturas + 4 secuencias),
   Calentamientos 31, Estiramientos 36, Piscina 4 y
   Descanso/Genérico 2; el total de nombres únicos de serie es 107
   (las 4 secuencias y el Genérico se listan en su grupo sin contar
   en ese total). El Genérico es solo el muñeco de reserva: se lista
   sin botón i y su fila no abre guía (Descanso sí la tiene).
   Cada entrada con guía resuelve su i con el modo de su
   grupo (p. ej. Sentadillas en Calentamientos usa la guía de
   calentamiento y en Circuito/Metrónomo la de ejercicio). Los
   propios, si los hay, van aparte al final y no cuentan.
   Navegación v4.0.3 por niveles, sin construir las 176 filas al
   abrir: botones por tipo (con conteo) + buscador global; los
   tipos grandes (>12: Circuito, Metrónomo, Yoga, Calentamientos
   y Estiramientos) abren botones de subgrupo por zona muscular
   y solo al elegir subgrupo se pintan sus filas y muñecos (la
   animación sigue solo en los visibles). Los tipos pequeños
   (Cardio, Piscina, Descanso/Genérico) van directos a su lista.
   El buscador global pinta como máximo 30 resultados. Atrás
   sube un nivel cada vez (lista → subgrupos → tipos → inicio;
   desde resultados, limpia la búsqueda). */
const CATALOG_GROUPS=[
 {id:'cardio',name:'Cardio',color:'#2ECC71'},
 {id:'circuito',name:'Circuito',color:'#F5A623'},
 {id:'metronomo',name:'Metrónomo',color:'#3498DB'},
 {id:'yoga',name:'Yoga',color:'#9D7BFF'},
 {id:'calentamientos',name:'Calentamientos',color:WARMUP_COLOR},
 {id:'estiramientos',name:'Estiramientos',color:STRETCH_COLOR},
 {id:'piscina',name:'Piscina',color:'#22D3EE'},
 {id:'descanso',name:'Descanso/Genérico',color:'#A7ADB8'},
 {id:'propios',name:'Propios',color:'#A7ADB8'}];
/* Subgrupos por zona muscular: agrupan los 18 grupos de
   mobility.js en zonas lógicas para que ningún tipo grande
   abra con una lista larga ni con 18 botones de 1-3. Cada
   entrada cae en UN solo subgrupo (su grupo muscular
   principal: el `group` del catálogo de movilidad en
   Calentamientos/Estiramientos y el primer músculo primario
   de MOB.muscles en el resto; las secuencias de yoga van a
   «Secuencias»), así que los conteos de subgrupo suman el
   conteo del tipo. El grupo exacto se enseña en cada fila. */
const CATALOG_SUBGROUPS=[
 {id:'general',name:'General',muscles:['general']},
 {id:'cuello-hombros',name:'Cuello y hombros',muscles:['cuello','hombros']},
 {id:'pecho',name:'Pecho',muscles:['pecho']},
 {id:'dorsal',name:'Dorsal y espalda alta',muscles:['dorsal']},
 {id:'brazos-munecas',name:'Brazos y muñecas',
  muscles:['biceps','triceps','antebrazos-munecas']},
 {id:'abdomen-lumbar',name:'Abdomen y lumbar',
  muscles:['abdominales','oblicuos','lumbar']},
 {id:'gluteos-cadera',name:'Glúteos y cadera',
  muscles:['gluteos','abductores-cadera','aductores']},
 {id:'pierna',name:'Cuádriceps e isquios',muscles:['cuadriceps','isquios']},
 {id:'gemelos-tobillo-pies',name:'Gemelos, tobillo y pies',
  muscles:['gemelos','tibiales-tobillo','pies']},
 {id:'secuencias',name:'Secuencias',muscles:[]},
 {id:'otros',name:'Otros',muscles:[]}];
const CATALOG_LARGE_MIN=13; // >12 entradas: primero subgrupos
const CATALOG_SEARCH_MAX=30;
function catalogSubgroupId(muscleGroupId,setId){
  if(setId)return 'secuencias';
  const sub=CATALOG_SUBGROUPS.find(s=>s.muscles.includes(muscleGroupId));
  return sub?sub.id:'otros';}
function catalogUniqueCount(){
  return new Set(D.BUILTIN.map(d=>norm(d.name))).size;}
/* Catálogo cacheado: se construye una vez y solo se rehace si
   cambian los ejercicios propios (antes se reconstruía entero
   en cada tecla del buscador). */
let catalogCache=null,catalogCacheKey=null;
function catalogGroups(){
  const key=JSON.stringify(state.custom);
  if(catalogCache&&catalogCacheKey===key)return catalogCache;
  const groups=CATALOG_GROUPS.slice(0,8).map(g=>({...g,entries:[]}));
  const byId=id=>groups.find(g=>g.id===id);
  const add=(groupId,name,figureId,mode,kind,setId,muscleGroupId)=>{
    const group=byId(groupId),muscles=musclesForName(name);
    const mainMuscle=muscleGroupId||muscles.primary[0]||null;
    const subgroupId=catalogSubgroupId(mainMuscle,setId);
    const subgroup=CATALOG_SUBGROUPS.find(s=>s.id===subgroupId);
    group.entries.push({name,figureId,mode,kind:kind??0,
      hasGuide:!isGenericName(name),
      setId:setId||null,custom:false,groupId,groupName:group.name,
      muscleGroupId:mainMuscle,
      muscleGroupName:mainMuscle?muscleGroupName(mainMuscle):'',
      subgroupId,subgroupName:subgroup?subgroup.name:'',
      color:group.color,alsoIn:[],
      search:norm([name,group.name,subgroup?subgroup.name:'',
        mainMuscle?muscleGroupName(mainMuscle):'',
        ...[...muscles.primary,...muscles.secondary]
          .map(muscleGroupName)].join(' '))});};
  for(const d of D.BUILTIN){
    const key=norm(d.name);
    if(key==='descanso'){add('descanso',d.name,d.figureId,1,d.kind);continue;}
    if(d.kind===2){add('piscina',d.name,d.figureId,1,d.kind);continue;}
    if(d.kind===4||d.kind===5)continue; // solo en su catálogo de movilidad
    const sections=exerciseSections(d.name,-1);
    if(sections.includes(0))add('cardio',d.name,d.figureId,1,d.kind);
    if(sections.includes(1))add('circuito',d.name,d.figureId,1,d.kind);
    if(isTempoSuitable(d.name,-1))add('metronomo',d.name,d.figureId,3,d.kind);
    if(isYogaPose(d.name))add('yoga',d.name,d.figureId,4,3);
  }
  for(const def of D.YOGA_SETS){
    // Muñeco de la primera posición de cada secuencia (como el núcleo).
    const figure=def.id==='sol2'?'brazos-arriba':
      def.id==='sol3'?'silla':'montana-oracion';
    add('yoga',def.name,figure,5,3,def.id);}
  for(const d of MOB.warmups)
    add('calentamientos',d.name,d.figureId,MODE_WARMUP,4,null,d.group);
  for(const d of MOB.stretches)
    add('estiramientos',d.name,d.figureId,MODE_STRETCH,5,null,d.group);
  add('descanso','Genérico','generico',1,0);
  // alsoIn: los demás grupos donde aparece el mismo nombre.
  for(const group of groups)for(const entry of group.entries){
    for(const other of groups){
      if(other===group)continue;
      if(other.entries.some(e=>norm(e.name)===norm(entry.name)))
        entry.alsoIn.push(other.name);}
    entry.tags=entry.alsoIn.length?
      ['También en '+entry.alsoIn.join(', ')]:[];
    entry.search=norm(entry.search+' '+entry.tags.join(' '));}
  if(state.custom.length){
    const group={...CATALOG_GROUPS[8],entries:[]};
    state.custom.forEach(c=>{
      const mainMuscle=(c.musclesP||[])[0]||
        musclesForName(c.name).primary[0]||null;
      const subgroupId=catalogSubgroupId(mainMuscle,null);
      const subgroup=CATALOG_SUBGROUPS.find(s=>s.id===subgroupId);
      group.entries.push({name:c.name,
        hasGuide:!isGenericName(c.name),
        figureId:c.figureId||'generico',kind:clamp(c.kind||0,0,5),
        mode:c.kind===4?MODE_WARMUP:c.kind===5?MODE_STRETCH:1,
        setId:null,custom:true,groupId:'propios',groupName:group.name,
        muscleGroupId:mainMuscle,
        muscleGroupName:mainMuscle?muscleGroupName(mainMuscle):'',
        subgroupId,subgroupName:subgroup?subgroup.name:'',
        color:group.color,alsoIn:[],tags:['propio'],
        search:norm([c.name,'propio',KIND_NAME[clamp(c.kind||0,0,5)],
          mainMuscle?muscleGroupName(mainMuscle):'',
          ...[...(c.musclesP||[]),...(c.musclesS||[])]
            .map(muscleGroupName)].join(' '))});});
    groups.push(group);}
  catalogCache=groups;catalogCacheKey=key;
  return groups;}
function catalogEntries(){
  return catalogGroups().flatMap(g=>g.entries);}
/* ¿Tipo grande? Solo esos abren subgrupos; los pequeños van
   directos a su lista de filas. */
function catalogIsLarge(group){
  return !!group&&group.entries.length>=CATALOG_LARGE_MIN;}
/* Subgrupos de un tipo, en orden de zona y solo los que tienen
   entradas: partición exacta del tipo (suman su conteo, sin
   repetir ninguna entrada). */
function catalogSubgroups(group){
  if(!group)return [];
  return CATALOG_SUBGROUPS.map(sub=>({id:sub.id,name:sub.name,
      color:group.color,groupId:group.id,
      entries:group.entries.filter(e=>e.subgroupId===sub.id)}))
    .filter(sub=>sub.entries.length);}
/* Buscador global: ordena por acierto en el nombre antes que
   por tipo/músculo y devuelve como máximo `limit` entradas
   (30 por defecto), sin pintar el resto. */
function catalogSearch(query,limit=CATALOG_SEARCH_MAX){
  const q=norm(query);
  if(!q)return{total:0,entries:[]};
  const rank=e=>{const n=norm(e.name);
    if(n.startsWith(q))return 0;
    if(n.includes(q))return 1;
    if(norm(e.groupName).includes(q))return 2;
    return 3;};
  const hits=catalogEntries()
    .filter(e=>e.search.includes(q))
    .map((e,i)=>({e,i,r:rank(e)}))
    .sort((a,b)=>a.r-b.r||a.i-b.i)
    .map(x=>x.e);
  return{total:hits.length,entries:hits.slice(0,Math.max(0,limit))};}
let catalogRaf=null,catalogQuery='';
/* Nivel actual del catálogo: sin grupo = botones por tipo (o
   resultados del buscador global); grupo grande sin subgrupo =
   botones de subgrupo; con subgrupo (o grupo pequeño) = lista
   de filas solo de ese ámbito. */
let catalogNav={groupId:null,subgroupId:null};
function resetCatalogNav(){
  catalogNav={groupId:null,subgroupId:null};catalogQuery='';}
function stopCatalogAnimation(){
  if(catalogRaf)cancelAnimationFrame(catalogRaf);catalogRaf=null;}
function startCatalogAnimation(){
  stopCatalogAnimation();
  if(window.matchMedia&&
     window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  let last=0;
  const loop=now=>{
    if(view.name!=='catalog'){catalogRaf=null;return;}
    if(now-last>50&&!$('#modal-root').innerHTML){
      last=now;
      // Solo se animan los muñecos visibles en pantalla.
      document.querySelectorAll('canvas[data-catalog-figure]').forEach(c=>{
        const r=c.getBoundingClientRect();
        if(r.bottom<0||r.top>window.innerHeight)return;
        const fid=c.dataset.catalogFigure;
        drawFigure(c,fid,(now/periodFor(fid,+c.dataset.kind||0))%1,
          c.dataset.color);});}
    catalogRaf=requestAnimationFrame(loop);};
  catalogRaf=requestAnimationFrame(loop);}
function catalogCurrentGroup(){
  return catalogGroups().find(g=>g.id===catalogNav.groupId)||null;}
function catalogCurrentSubgroup(group){
  if(!group||!catalogNav.subgroupId)return null;
  return catalogSubgroups(group)
    .find(s=>s.id===catalogNav.subgroupId)||null;}
/* Atrás por niveles: lista → subgrupos → tipos → inicio;
   desde los resultados del buscador, limpia la búsqueda. */
function catalogBack(){
  if(catalogNav.subgroupId){catalogNav.subgroupId=null;
    busy(renderCatalog,{minMs:0});return;}
  if(catalogNav.groupId){catalogNav.groupId=null;
    busy(renderCatalog,{minMs:0});return;}
  if(catalogQuery){catalogQuery='';busy(renderCatalog,{minMs:0});return;}
  view={name:'home'};render();}
function renderCatalog(){
  const serie=catalogUniqueCount();
  const group=catalogCurrentGroup();
  const subgroup=catalogCurrentSubgroup(group);
  const title=subgroup?subgroup.name:group?group.name:'Catálogo';
  const guideHint=`Toca la ${GUIDE_I} de cada ejercicio para ver `+
    'cómo se hace (el Genérico es solo el muñeco de reserva y no tiene guía).';
  const subtitle=!group
    ?`${serie} ejercicios de serie por tipo · solo consulta. `+
     'Elige un tipo (los grandes se dividen por grupo muscular) '+
     'o busca en todo el catálogo. Un ejercicio recomendado en '+
     'dos tipos aparece en ambos («También en…»), así que los '+
     `conteos por tipo suman más de ${serie}; las 4 secuencias `+
     'de yoga y el Genérico se listan sin contar en el total.'
    :subgroup
    ?`Catálogo › ${esc(group.name)} › ${esc(subgroup.name)} · `+
     `${subgroup.entries.length} · solo consulta. ${guideHint}`
    :catalogIsLarge(group)
    ?`Catálogo › ${esc(group.name)} · ${group.entries.length} · `+
     'solo consulta. Elige un grupo muscular.'
    :`Catálogo › ${esc(group.name)} · ${group.entries.length} · `+
     `solo consulta. ${guideHint}`;
  $('#app').innerHTML=`
   <div class="topbar"><button class="icon-btn" id="back" aria-label="Volver">‹</button>
   <h2${group?` style="color:${group.color}"`:''}>${esc(title)}</h2></div>
   <p class="subtitle">${subtitle}</p>
   ${group?'':`<div class="field"><input type="search" id="cat-search" placeholder="Buscar ejercicio, tipo o músculo…" value="${esc(catalogQuery)}"></div>`}
   <div id="catalog-list"></div>`;
  $('#back').onclick=catalogBack;
  const search=$('#cat-search');
  if(search){
    const drawSearchBusy=debounce(
      ()=>busy(drawCatalogContent,{minMs:0}),BUSY_SEARCH_MS);
    search.oninput=e=>{catalogQuery=e.target.value;drawSearchBusy();};}
  drawCatalogContent();}
/* Pinta solo el nivel actual: botones sin muñecos en los
   niveles de tipo/subgrupo y filas (con muñeco) solo en la
   lista elegida o en los resultados acotados del buscador. */
function drawCatalogContent(){
  const box=$('#catalog-list');if(!box)return;
  const group=catalogCurrentGroup();
  const subgroup=catalogCurrentSubgroup(group);
  let html='',rowEntries=null;
  if(!group&&norm(catalogQuery)){
    const found=catalogSearch(catalogQuery);
    rowEntries=found.entries;
    html=found.total
      ?`<p class="muted small">${found.total} resultado${found.total===1?'':'s'} `+
       'en todo el catálogo'+
       (found.entries.length<found.total
         ?` · mostrando ${found.entries.length}, afina la búsqueda para ver el resto`:'')+
       '</p>'+catalogRowsHtml(rowEntries,true)
      :'<p class="muted">Sin resultados.</p>';
  }else if(!group){
    html=`<button class="catalog-type-btn" id="btn-templates"
       style="border-color:var(--green)"
       aria-label="Plantillas por objetivo: Surf, Correr 5K y Movilidad de cadera">
      <span class="cat-dot" style="background:var(--green)"></span>
      <span class="grow"><b>Plantillas por objetivo</b>
      <div class="muted small">Surf · Correr 5K · Movilidad de cadera · 4 semanas × 3 sesiones · ${esc(templatesProgressSummary())}</div></span>
      <span class="chev">›</span></button>`+
     catalogGroups().map(g=>`
     <button class="catalog-type-btn" data-cat-group="${g.id}"
       style="border-color:${g.color}"
       aria-label="${esc(g.name)}, ${g.entries.length} ejercicios">
      <span class="cat-dot" style="background:${g.color}"></span>
      <span class="grow"><b>${esc(g.name)}</b>
      <div class="muted small">${g.entries.length} ejercicios · ${
        catalogIsLarge(g)?'por grupo muscular':'lista directa'}</div></span>
      <span class="chev">›</span></button>`).join('');
  }else if(catalogIsLarge(group)&&!subgroup){
    html='<div class="catalog-sub-grid">'+catalogSubgroups(group).map(s=>`
     <button class="catalog-sub-btn" data-cat-subgroup="${s.id}"
       style="border-color:${group.color}"
       aria-label="${esc(s.name)}, ${s.entries.length} ejercicios">
      <b>${esc(s.name)}</b>
      <span class="cat-count" style="color:${group.color}">${s.entries.length}</span>
     </button>`).join('')+'</div>';
  }else{
    rowEntries=subgroup?subgroup.entries:group.entries;
    html=catalogRowsHtml(rowEntries,false);
  }
  box.innerHTML=html;
  const tplBtn=$('#btn-templates');
  if(tplBtn)tplBtn.onclick=()=>{view={name:'templates'};render();};
  document.querySelectorAll('[data-cat-group]').forEach(b=>b.onclick=()=>{
    busy(()=>{catalogNav={groupId:b.dataset.catGroup,subgroupId:null};
      catalogQuery='';renderCatalog();});});
  document.querySelectorAll('[data-cat-subgroup]').forEach(b=>b.onclick=()=>{
    busy(()=>{catalogNav.subgroupId=b.dataset.catSubgroup;
      renderCatalog();});});
  if(rowEntries)bindCatalogRows(rowEntries);
  // Sin filas no hay muñecos que animar.
  if(document.querySelectorAll('canvas[data-catalog-figure]').length)
    startCatalogAnimation();
  else stopCatalogAnimation();}
function catalogRowsHtml(entries,showGroup){
  return entries.map((e,idx)=>{
    const bits=e.hasGuide===false
      ?['Muñeco de reserva · sin guía']
      :[...(showGroup?[e.groupName]:[]),
        ...(e.muscleGroupName?[e.muscleGroupName]:[]),...e.tags];
    const inner=`<canvas data-catalog-figure="${e.figureId}" data-kind="${e.kind}" data-color="${e.color}"></canvas>
      <span class="grow"><b>${esc(e.name)}</b>
      ${bits.length?`<div class="muted small">${esc(bits.join(' · '))}</div>`:''}</span>`;
    return `<div class="sel-item">${e.hasGuide===false
      ?`<div class="sel-main" aria-disabled="true">${inner}</div>`
      :`<button class="sel-main" data-cat="${idx}">${inner}</button>
      <button class="icon-btn small guide-btn" data-cat-guide="${idx}" aria-label="Información de ${esc(e.name)}">${GUIDE_I}</button>`}
      </div>`;}).join('');}
function bindCatalogRows(entries){
  document.querySelectorAll('canvas[data-catalog-figure]').forEach(c=>
    drawFigure(c,c.dataset.catalogFigure,
      staticTFor(c.dataset.catalogFigure),c.dataset.color));
  const open=e=>{if(!e||e.hasGuide===false||isGenericName(e.name))return;
    openGuide(e.name,{mode:e.mode,setId:e.setId,
    figureId:e.figureId,kind:e.kind,color:e.color,
    subtitle:[e.groupName,e.muscleGroupName,...e.tags]
      .filter(Boolean).join(' · ')});};
  document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{
    const e=entries[+b.dataset.cat];if(e)open(e);});
  document.querySelectorAll('[data-cat-guide]').forEach(b=>b.onclick=()=>{
    const e=entries[+b.dataset.catGuide];if(e)open(e);});}

// ---------- sesión ----------
let session=null,audioCtx=null,wakeLock=null,rafId=null;
function stopSessionLoops(){if(rafId)cancelAnimationFrame(rafId);rafId=null;}
function ensureAudio(){
  try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==='suspended')audioCtx.resume();}catch(e){}}
function beep(freq=880,dur=0.12,when=0){
  if(!state.settings.beeps)return;ensureAudio();if(!audioCtx)return;
  try{const t=audioCtx.currentTime+when,o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(0.22,t+0.015);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+dur+0.03);}catch(e){}}
function speak(text){
  if(!state.settings.voice||!('speechSynthesis' in window))return;
  try{const u=new SpeechSynthesisUtterance(text);u.lang='es-ES';u.rate=1.02;
    const v=speechSynthesis.getVoices().find(v=>v.lang&&v.lang.toLowerCase().startsWith('es'));
    if(v)u.voice=v;speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}}
/* Narración de posturas de yoga (v4.0.3), espejo del motor
   compartido YogaNarration: pasos de la guía i repartidos por la
   permanencia, espejados en el lado izquierdo, con silencio antes
   del cambio y sin pisar anuncio ni respiración. En posturas
   cortas se resume u omite (<14 s solo el nombre). */
const NARRATION_MIN_MS=14000,NARRATION_TAIL_MS=3000,
  NARRATION_GAP_MS=1500,NARRATION_MAX_LATE_MS=5000;
function narrationEstimateMs(text){return 350+String(text||'').length*72;}
function narrationMirror(text){
  return String(text||'').replace(
    /\b(derechas|derecha|derechos|derecho|izquierdas|izquierda|izquierdos|izquierdo|diestras|diestra|diestros|diestro|zurdas|zurda|zurdos|zurdo)\b/gi,
    word=>{
      const low=word.toLowerCase();let swapped;
      if(low.startsWith('derech'))swapped='izquierd'+low.slice(6);
      else if(low.startsWith('izquierd'))swapped='derech'+low.slice(8);
      else if(low.startsWith('diestr'))swapped='zurd'+low.slice(6);
      else swapped='diestr'+low.slice(4);
      if(word.length>1&&word===word.toUpperCase())return swapped.toUpperCase();
      if(word[0]===word[0].toUpperCase())
        return swapped[0].toUpperCase()+swapped.slice(1);
      return swapped;});}
function narrationTryFit(texts,side,start,window,idx){
  if(!texts||!texts.length)return null;
  const picked=(idx||texts.map((_,i)=>i)).map(i=>({step:i,
    text:side===1?narrationMirror(texts[i]):texts[i]}));
  const est=picked.map(c=>narrationEstimateMs(c.text));
  const speech=est.reduce((a,b)=>a+b,0);
  if(speech+NARRATION_GAP_MS*(picked.length-1)>window)return null;
  const gap=picked.length>1?(window-speech)/(picked.length-1):0;
  let at=start;
  return picked.map((c,i)=>{const cue={atMs:at,estMs:est[i],
    stepIndex:c.step,text:c.text};at+=est[i]+gap;return cue;});}
function narrationPlan(guide,side,durationMs,announceMs,inhaleSec,exhaleSec){
  if(!guide||durationMs<NARRATION_MIN_MS)return [];
  const start=Math.max(2000,announceMs+700);
  const endLimit=durationMs-NARRATION_TAIL_MS,window=endLimit-start;
  if(window<5000)return [];
  let cues=null;
  for(const texts of [guide.steps,guide.shortSteps]){
    cues=narrationTryFit(texts,side,start,window,null);
    if(cues)break;}
  if(!cues){
    const short=guide.shortSteps||[];
    for(let k=short.length-1;k>=2&&!cues;k--){
      const idx=Array.from({length:k},
        (_,i)=>Math.round(i*(short.length-1)/(k-1)));
      cues=narrationTryFit(short,side,start,window,idx);}
    if(!cues)cues=narrationTryFit(short,side,start,window,[0]);}
  if(!cues)return [];
  // Ningún paso arranca pegado a un cambio inhala/exhala.
  if(inhaleSec>0&&exhaleSec>0){
    const cycle=(inhaleSec+exhaleSec)*1000,inhaleMs=inhaleSec*1000;
    cues.forEach((cue,i)=>{
      const limit=i+1<cues.length?cues[i+1].atMs-NARRATION_GAP_MS:endLimit;
      for(let guard=0;guard<4;guard++){
        const base=Math.floor(cue.atMs/cycle)*cycle;
        const bounds=[base,base+inhaleMs,base+cycle,base+cycle+inhaleMs];
        const boundary=bounds.reduce((a,b)=>
          Math.abs(b-cue.atMs)<Math.abs(a-cue.atMs)?b:a,bounds[0]);
        if(cue.atMs<boundary-900||cue.atMs>boundary+350)break;
        const after=boundary+450;
        if(after+cue.estMs<=limit)cue.atMs=after;
        else{
          const before=boundary-900-cue.estMs;
          const floor=i>0?cues[i-1].atMs+cues[i-1].estMs+NARRATION_GAP_MS:0;
          if(before>=floor&&before!==cue.atMs)cue.atMs=before;else break;}}});}
  return cues;}
function narrationReset(cues){
  if(session)session.narration={cues:cues||[],next:0,speaking:null,
    done:false,refire:false};}
function setupNarration(announced){
  const s=currentStep();
  if(!s||s.isTransition||(s.mode!==4&&s.mode!==5)){
    narrationReset([]);return;}
  narrationReset(narrationPlan(yogaGuide(s.exercise),s.side,
    (s.seconds||0)*1000,narrationEstimateMs(announced),
    s.mode===4?(session.workout.inhale??4):0,
    s.mode===4?(session.workout.exhale??6):0));}
function narrationBusy(){
  try{return 'speechSynthesis' in window&&
    (speechSynthesis.speaking||speechSynthesis.pending);}catch(e){return false;}}
function speakNarration(text){
  const n=session&&session.narration;
  if(!state.settings.voice||!('speechSynthesis' in window)){
    if(n)n.done=true;return;}
  try{const u=new SpeechSynthesisUtterance(text);u.lang='es-ES';u.rate=1.02;
    const v=speechSynthesis.getVoices().find(v=>v.lang&&v.lang.toLowerCase().startsWith('es'));
    if(v)u.voice=v;
    // Sin cancel(): la narración nunca corta el anuncio; espera detrás.
    u.onend=u.onerror=()=>{if(n)n.done=true;};
    speechSynthesis.speak(u);}catch(e){if(n)n.done=true;}}
function tickNarration(){
  if(!session||session.paused||!state.settings.yogaNarration)return;
  const s=currentStep(),n=session.narration;
  if(!s||!n||s.isTransition||(s.mode!==4&&s.mode!==5))return;
  const elapsed=stepElapsed()*1000;
  if(n.refire&&n.speaking){
    if(narrationBusy())return;
    n.refire=false;n.done=false;speakNarration(n.speaking.text);return;}
  while(n.next<n.cues.length){
    const cue=n.cues[n.next];
    if(elapsed<cue.atMs)return;
    if(elapsed>cue.atMs+NARRATION_MAX_LATE_MS){n.next++;continue;}
    if(narrationBusy())return;
    n.next++;n.speaking=cue;n.done=false;
    speakNarration(cue.text);return;}}
function narrationCurrentText(){
  if(!session||!state.settings.yogaNarration)return '';
  const s=currentStep(),n=session.narration;
  if(!s||!n||!n.speaking||s.isTransition)return '';
  return stepElapsed()*1000>=n.speaking.atMs?n.speaking.text:'';}
function toggleNarration(){
  state.settings.yogaNarration=!state.settings.yogaNarration;save();
  const n=session&&session.narration;
  if(!state.settings.yogaNarration){
    if(n&&n.speaking&&!n.done){
      try{speechSynthesis.cancel();}catch(e){}}
    if(n){n.speaking=null;n.done=false;n.refire=false;}
  }else if(session&&!session.paused&&n){
    // Activar a mitad: decir ya el paso del tramo actual.
    const elapsed=stepElapsed()*1000;let idx=-1;
    n.cues.forEach((cue,i)=>{if(cue.atMs<=elapsed)idx=i;});
    if(idx>=n.next){
      n.next=idx+1;n.speaking=n.cues[idx];n.done=false;n.refire=false;
      if(narrationBusy()&&state.settings.voice)n.refire=true;
      else speakNarration(n.speaking.text);}}
  if(view.name==='session')renderSession();}
async function requestWake(){
  if(!state.settings.wake||!('wakeLock' in navigator))return;
  try{wakeLock=await navigator.wakeLock.request('screen');}catch(e){}}
function releaseWake(){try{wakeLock&&wakeLock.release();}catch(e){}wakeLock=null;}
function startSession(w){
  if(!w)return;const steps=planSteps(w);
  if(!steps.length){toast('Añade al menos un ejercicio.');return;}
  ensureAudio(); // gesto del usuario: desbloquea audio/voz en iOS
  session={workout:w,steps,index:0,paused:false,startedAt:Date.now(),elapsedBefore:0,
    stepStartedAt:performance.now(),pausedAt:null,lastWholeSec:null,lastTempoKey:null,
    distance:{watchId:null,meters:0,last:null,error:null},finished:false,phaseTotals:{0:0,1:0,2:0},
    mobilityTotals:{6:{count:0,seconds:0},7:{count:0,seconds:0}}};
  view={name:'session'};renderSession();announceStep(true);requestWake();tickSession();}
function currentStep(){return session?session.steps[session.index]:null;}
function stepElapsed(){
  if(!session)return 0;
  const now=session.paused?session.pausedAt:performance.now();
  return Math.max(0,(now-session.stepStartedAt)/1000);}
function announceStep(first=false){
  const s=currentStep();if(!s)return;
  const phase=['Inicio','Principal','Final'][s.phase];
  let text='';
  if(s.isTransition)text='Transición';
  else if(s.setId)text=(s.setStep===1&&s.setRound>=1?(''):'')+s.exercise+
    (s.sideText?', '+s.sideText:'')+breathText(s,true);
  else text=s.exercise+(s.sideText?', '+s.sideText:'')+
    (s.alternates?', alterna':'')+(s.mode===2?', '+fmtMeters(s.meters):'');
  const spoken=(first||s.phase!==session.lastPhase)?phase+'. '+text:text;
  speak(spoken);
  session.lastPhase=s.phase;session.lastWholeSec=null;session.lastTempoKey=null;
  if(s.mode===MODE_STRETCH){beep(1046,0.1);beep(1046,0.1,0.16);}
  else beep(s.mode===MODE_WARMUP?740:s.phase===2?1046:880,0.14);
  setupNarration(spoken);}
function breathText(s,forVoice=false){
  if(s.breath==='IN')return forVoice?', inhala':'INHALA';
  if(s.breath==='EX')return forVoice?', exhala':'EXHALA';
  if(s.breath==='CE')return forVoice?', centra':'CENTRA';
  if(s.mode===4||s.mode===MODE_STRETCH){const cycle=(session.workout.inhale??4)+(session.workout.exhale??6);
    const pos=stepElapsed()%cycle;return pos<(session.workout.inhale??4)?'INHALA':'EXHALA';}
  return '';}
function renderSession(){
  const w=session.workout,s=currentStep(),sec=D.SECTIONS[w.section];
  const next=session.steps[session.index+1];
  const kind=kindForSegment(s.segment,w),color=s.isTransition?'#A7ADB8':KIND_COLOR[kind];
  const phaseName=['INICIO','PRINCIPAL','FINAL'][s.phase]+
    (s.mode===MODE_WARMUP?' · CALENTAMIENTO':s.mode===MODE_STRETCH?' · ESTIRAMIENTO':'');
  const phaseColor=s.mode===MODE_WARMUP?WARMUP_COLOR:
    s.mode===MODE_STRETCH?STRETCH_COLOR:sec.color;
  $('#app').innerHTML=`<div class="session">
   <div class="topbar"><h2 style="text-align:left">${esc(w.name)}</h2>
   ${session.steps.some(x=>x.mode===4||x.mode===5)
     ?`<button class="narration-btn ${state.settings.yogaNarration?'on':''}" id="btn-narration"
       aria-label="Narración de la postura ${state.settings.yogaNarration?'activada':'desactivada'}">NARRACIÓN ${state.settings.yogaNarration?'●':'○'}</button>`:''}
   ${isGenericName(s.isTransition?s.segment.exercise:s.exercise)?''
     :`<button class="icon-btn guide-btn" id="s-guide" aria-label="Información de ${esc(s.isTransition?'Transición':s.exercise)}">${GUIDE_I}</button>`}</div>
   <div style="font-weight:900;color:${phaseColor};letter-spacing:.05em">${phaseName}${s.phase===1&&s.seriesTotal>1?' · SERIE '+s.series+' DE '+s.seriesTotal:''}</div>
   <div class="phase-pills">${['INICIO','PRINCIPAL','FINAL'].map((p,i)=>
     `<span class="pill ${i===s.phase?'active':''}" style="${i===s.phase?'background:'+phaseColor:''}">${p}</span>`).join('')}</div>
   <div class="ring-wrap">
     <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="none" stroke="#24262e" stroke-width="6"/>
     <circle id="ring" cx="50" cy="50" r="45" fill="none" stroke="${color}" stroke-width="6"
       stroke-linecap="round" stroke-dasharray="282.7" stroke-dashoffset="0"/></svg>
     <canvas id="session-figure"></canvas></div>
   <div class="breath" id="breath">${esc(breathText(s))}</div>
   <div class="big-name" style="color:${color}">${esc(s.exercise)}</div>
   <div class="muted" id="step-sub">${esc(stepSubtitle(s))}</div>
   <div class="big-time" id="big-time">${s.mode===2?fmtMeters(s.meters):fmtClock(s.seconds)}</div>
   <div class="next" id="next-line">${next?'Siguiente: '+esc(nextLabel(next))+(next.phase!==s.phase?' · '+['Inicio','Principal','Final'][next.phase]:''):'Último bloque'}</div>
   <div class="narration-line" id="narration-line"></div>
   <div class="progress"><div id="total-progress" style="background:${sec.color}"></div></div>
   <div class="muted small" id="gps-line"></div>
   <div class="controls">
     <div class="ctl"><button id="btn-pause" aria-label="Pausa">${session.paused?'▶':'❚❚'}</button>
       <div>${session.paused?'Seguir':'Pausa'}</div></div>
     ${s.mode===2?'<div class="ctl"><button id="btn-complete" aria-label="Completar tramo">✓</button><div>Completar</div></div>':''}
     <div class="ctl stop"><button id="btn-stop" aria-label="Terminar">■</button><div>Terminar</div></div>
   </div>
   <p class="muted small" style="margin-top:18px">En iPhone mantén GetReady visible: si bloqueas la pantalla,
   iOS puede pausar la voz y el temporizador.</p></div>`;
  $('#btn-pause').onclick=()=>session.paused?resumeSession():pauseSession();
  if($('#btn-narration'))$('#btn-narration').onclick=()=>toggleNarration();
  $('#btn-stop').onclick=()=>finishSession(false);
  if($('#btn-complete'))$('#btn-complete').onclick=()=>advanceStep();
  if($('#s-guide'))$('#s-guide').onclick=()=>openStepGuide(s,w);
  updateSessionUi();}
function nextLabel(s){
  if(s.isTransition)return 'Transición · '+fmtClock(s.seconds);
  let label=s.exercise;
  if(s.sideText)label+=' · '+s.sideText;
  if(isMobilityMode(s.mode)||s.mode===4)
    label+=' · '+fmtClock(s.seconds)+(s.side>=0?'/lado':'');
  else if(s.mode===2)label+=' · '+fmtMeters(s.meters);
  return label;}
function stepSubtitle(s){
  const bits=[];
  if(isMobilityMode(s.mode)){
    const def=mobilityDefByIdOrName(s.mode,s.mob||s.exercise);
    if(s.side>=0)bits.push((s.side===0?'Lado derecho':'Lado izquierdo')+' · '+(s.side+1)+' de 2');
    else if(s.alternates)bits.push('Alterna · ritmo cómodo');
    if(def)bits.push(muscleGroupName(def.group));
    if(s.mode===MODE_STRETCH)
      bits.push('INHALA '+(session.workout.inhale??4)+' · EXHALA '+(session.workout.exhale??6));
    return bits.join(' · ');}
  if(s.setId)bits.push(s.setName+' · vuelta '+s.setRound+' de '+s.setRounds+' · posición '+s.setStep+' de '+s.setSteps);
  if(s.sideText)bits.push(s.sideText);
  if(s.mode===3)bits.push('tempo '+s.tempoDown+'-'+s.tempoHoldDown+'-'+s.tempoUp+'-'+s.tempoHoldUp+' ×'+s.tempoReps);
  if(s.mode===2)bits.push('distancia GPS');
  return bits.join(' · ');}
function tempoState(s,elapsed){
  const phases=[['BAJA',s.tempoDown],['AGUANTA',s.tempoHoldDown],['SUBE',s.tempoUp],['AGUANTA',s.tempoHoldUp]]
    .filter(p=>p[1]>0);
  const repSec=phases.reduce((a,p)=>a+p[1],0)||1;
  const rep=Math.min(s.tempoReps,Math.floor(elapsed/repSec)+1);
  let pos=elapsed%repSec,acc=0;
  for(let i=0;i<phases.length;i++){const [name,dur]=phases[i];
    if(pos<acc+dur){const k=(pos-acc)/dur;
      let t=0.3;
      if(name==='BAJA')t=k*0.5;else if(name==='SUBE')t=0.5+k*0.5;
      else t=(i===1||phases[i-1]?.[0]==='BAJA')?0.5:0;
      return{label:name,rep,t,key:rep+':'+i+':'+Math.floor(pos)};}
    acc+=dur;}
  return{label:'',rep,t:0,key:rep+':end'};}
function updateSessionUi(){
  if(!session||view.name!=='session')return;
  const s=currentStep();if(!s)return;
  const elapsed=stepElapsed();
  const figure=$('#session-figure');
  if(figure){
    const fid=figureIdForSegment(s.segment,session.workout),
      kind=kindForSegment(s.segment,session.workout);
    let t;
    if(s.mode===3)t=tempoState(s,elapsed).t;
    else t=(elapsed*1000/periodFor(fid,kind))%1;
    drawFigure(figure,fid,session.paused?staticTFor(fid):t,s.isTransition?'#A7ADB8':KIND_COLOR[kind]);}
  const remain=Math.max(0,(s.seconds||0)-elapsed);
  const big=$('#big-time');
  if(big)big.textContent=s.mode===2?fmtMeters(Math.max(0,(s.meters||0)-session.distance.meters)):fmtClock(Math.ceil(remain));
  const ring=$('#ring');
  if(ring){const frac=s.mode===2?clamp(session.distance.meters/(s.meters||1),0,1):
    clamp(elapsed/(s.seconds||1),0,1);ring.style.strokeDashoffset=String(282.7*(1-frac));}
  const breath=$('#breath');
  if(breath)breath.textContent=s.mode===3?tempoState(s,elapsed).label+' · rep '+tempoState(s,elapsed).rep+'/'+s.tempoReps:breathText(s);
  const total=session.steps.reduce((a,x)=>a+(x.seconds||0),0);
  const done=session.steps.slice(0,session.index).reduce((a,x)=>a+(x.seconds||0),0)+Math.min(elapsed,s.seconds||0);
  const bar=$('#total-progress');if(bar)bar.style.width=clamp(done/Math.max(1,total)*100,0,100)+'%';
  const narrationLine=$('#narration-line');
  if(narrationLine){
    const text=narrationCurrentText();
    narrationLine.textContent=text;
    narrationLine.style.display=text?'block':'none';}
  const gps=$('#gps-line');
  if(gps&&s.mode===2)gps.textContent=session.distance.error?session.distance.error:
    'GPS: '+fmtMeters(session.distance.meters)+' de '+fmtMeters(s.meters)+' · si no avanza, toca ✓ Completar';}
function tickSession(){
  stopSessionLoops();
  const loop=()=>{
    if(!session||view.name!=='session')return;
    if(!session.paused){
      const s=currentStep(),elapsed=stepElapsed();
      if(s.mode===2)ensureGps();
      else stopGps();
      // Cuenta atrás audible en los últimos 3 segundos de bloques largos.
      const remain=Math.ceil((s.seconds||0)-elapsed);
      if(s.mode!==2&&remain<=3&&remain>=1&&remain!==session.lastWholeSec&&(s.seconds||0)>5){
        session.lastWholeSec=remain;beep(660,0.09);}
      if(s.mode===3){const ts=tempoState(s,elapsed);
        if(ts.key!==session.lastTempoKey){session.lastTempoKey=ts.key;beep(980,0.07);}}
      tickNarration();
      updateSessionUi();
      if(s.mode===2){if(session.distance.meters>=(s.meters||0)&&s.meters>0)advanceStep();}
      else if(elapsed>=(s.seconds||0))advanceStep();
    }
    rafId=requestAnimationFrame(loop);};
  rafId=requestAnimationFrame(loop);}
function advanceStep(){
  if(!session)return;
  const s=currentStep();
  const doneSec=Math.min(stepElapsed(),s.seconds||stepElapsed());
  session.phaseTotals[s.phase]+=doneSec;
  if(isMobilityMode(s.mode)){
    const mt=session.mobilityTotals[s.mode];
    mt.seconds+=doneSec;
    if(s.side!==1)mt.count++; // bloque por lado cuenta una vez
  }
  stopGps();session.index++;
  if(session.index>=session.steps.length){finishSession(true);return;}
  session.stepStartedAt=performance.now();session.distance={watchId:null,meters:0,last:null,error:null};
  renderSession();announceStep();}
function pauseSession(silent=false){
  if(!session||session.paused)return;
  session.paused=true;session.pausedAt=performance.now();stopGps();
  const n=session.narration;
  if(n&&n.speaking&&!n.done)n.refire=true;
  try{speechSynthesis.cancel();}catch(e){}
  if(view.name==='session')renderSession();
  if(!silent)toast('Sesión en pausa.');}
function resumeSession(){
  if(!session||!session.paused)return;
  session.stepStartedAt+=performance.now()-session.pausedAt;
  session.paused=false;session.pausedAt=null;ensureAudio();requestWake();renderSession();tickSession();}
function finishSession(completed){
  if(!session)return;
  const s=currentStep();
  if(s&&!completed){
    const doneSec=Math.min(stepElapsed(),s.seconds||0);
    session.phaseTotals[s.phase]+=doneSec;
    if(isMobilityMode(s.mode))session.mobilityTotals[s.mode].seconds+=doneSec;}
  const w=session.workout,totals={...session.phaseTotals};
  const mobTotals=session.mobilityTotals;
  const total=totals[0]+totals[1]+totals[2];
  stopGps();releaseWake();stopSessionLoops();
  try{speechSynthesis.cancel();}catch(e){}
  if(completed){beep(880,0.15);beep(1174,0.2,0.18);speak('Entrenamiento completado');}
  const tplRef=w.templateRef||null;
  const tplMarked=completed&&tplRef?markTemplateDone(tplRef,true):false;
  session=null;view={name:'summary'};
  $('#app').innerHTML=`<div class="session">
    <div class="big-name" style="color:${D.SECTIONS[w.section].color}">${completed?'¡COMPLETADO!':'SESIÓN TERMINADA'}</div>
    <p class="subtitle">${esc(w.name)}</p>
    <div class="big-time">${fmtClock(total)}</div>
    <div class="card" style="text-align:left;margin-top:18px">
      <div class="kv"><span>Inicio</span><b>${fmtClock(totals[0])}</b></div>
      <div class="kv"><span>Principal</span><b>${fmtClock(totals[1])}</b></div>
      <div class="kv"><span>Final</span><b>${fmtClock(totals[2])}</b></div>
      ${mobTotals[6].count||mobTotals[6].seconds?`<div class="kv"><span style="color:${WARMUP_COLOR}">Calentamientos</span><b>${mobTotals[6].count} bloque(s) · ${fmtClock(mobTotals[6].seconds)}</b></div>`:''}
      ${mobTotals[7].count||mobTotals[7].seconds?`<div class="kv"><span style="color:${STRETCH_COLOR}">Estiramientos</span><b>${mobTotals[7].count} bloque(s) · ${fmtClock(mobTotals[7].seconds)}</b></div>`:''}
    </div>
    ${tplMarked?'<p class="muted">Sesión de plantilla marcada como hecha.</p>':''}
    <button class="primary" id="again" style="background:${D.SECTIONS[w.section].color}">REPETIR</button>
    ${tplRef?'<button class="secondary" id="to-template">Ver la plantilla</button>':''}
    <button class="secondary" id="home">Volver al inicio</button></div>`;
  $('#again').onclick=()=>startSession(w);
  if($('#to-template'))$('#to-template').onclick=()=>{
    view={name:'template',templateId:tplRef.templateId,week:tplRef.week};render();};
  $('#home').onclick=()=>{view={name:'home'};render();};}
// GPS (solo con la app visible y permiso concedido)
function haversine(a,b){const R=6371000,toRad=x=>x*Math.PI/180;
  const dLat=toRad(b.lat-a.lat),dLon=toRad(b.lon-a.lon);
  const h=Math.sin(dLat/2)**2+Math.cos(toRad(a.lat))*Math.cos(toRad(b.lat))*Math.sin(dLon/2)**2;
  return 2*R*Math.asin(Math.sqrt(h));}
function ensureGps(){
  if(!session||session.distance.watchId!==null||session.distance.error)return;
  if(!('geolocation' in navigator)){session.distance.error='Este navegador no ofrece GPS. Toca ✓ Completar al llegar.';return;}
  session.distance.watchId=navigator.geolocation.watchPosition(pos=>{
    const p={lat:pos.coords.latitude,lon:pos.coords.longitude};
    if(session.distance.last&&pos.coords.accuracy<60){
      const d=haversine(session.distance.last,p);
      if(d>2&&d<200)session.distance.meters+=d;}
    session.distance.last=p;
  },err=>{session.distance.error=err.code===1?
    'Permiso de ubicación denegado: actívalo en Ajustes de iPhone o toca ✓ Completar.':
    'GPS no disponible ahora mismo. Toca ✓ Completar al llegar.';
    session.distance.watchId=null;},
  {enableHighAccuracy:true,maximumAge:2000,timeout:15000});}
function stopGps(){
  if(session&&session.distance.watchId!==null&&'geolocation' in navigator)
    navigator.geolocation.clearWatch(session.distance.watchId);
  if(session)session.distance.watchId=null;}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&session&&!session.paused){
    // iOS puede congelar la PWA en segundo plano: pausa honesta, sin perder el punto.
    pauseSession(true);toast('Pausado al salir de GetReady. Toca ▶ para seguir.');}
  else if(!document.hidden&&session&&!session.paused)requestWake();});

// ---------- plantillas por objetivo (v4.1, bajo Catálogo) ----------
/* Contenido aprobado por Jorge en las láminas detalladas
   (plantillas-v41-contenido*.png): 3 plantillas × 4 semanas ×
   3 sesiones (A/B/C), con calentamientos de Inicio y
   estiramientos de Final con nombre y dosis. Cada sesión se
   materializa como un entrenamiento normal editable (copia):
   editarla o guardarla como favorito no rompe la plantilla.
   Las sesiones llevan transition:0 y mobilityTransitionSec:0
   para que el total calculado sea el de la lámina, sin
   transiciones añadidas; donde la aritmética de la lámina era
   aproximada (Cadera y el Saludo al sol 2 de Surf C) manda el
   total calculado por la app con las dosis exactas.
   El progreso (sesiones hechas) se guarda en local
   (state.templateProgress) y viaja en la copia JSON. */
const tplTime=(exercise,value)=>({exercise,value,mode:1});
const tplYoga=(exercise,value,sides)=>({exercise,value,mode:4,yogaSides:sides});
const tplMob=(mode,id,value,sides)=>{
  const def=mobilityDefByIdOrName(mode,id);
  const seg={exercise:def.name,value,mode,mob:def.id};
  if(sides!==undefined)seg.mSides=sides;
  return seg;};
const tplWarm=(id,value,sides)=>tplMob(MODE_WARMUP,id,value,sides);
const tplStretch=(id,value,sides)=>tplMob(MODE_STRETCH,id,value,sides);
const SURF_WEEKS=[{rounds:4,rest:60},{rounds:5,rest:60},
  {rounds:5,rest:45},{rounds:6,rest:45}];
const run5kStart=()=>[tplTime('Andar',180),tplWarm('tobillo-contra-la-pared',20),
  tplWarm('elevacion-de-talones',20),tplWarm('skipping',20),
  tplWarm('zancada-baja',20)];
const run5kEnd=()=>[tplTime('Andar',120),
  tplStretch('gemelo-en-pared-pierna-recta',30),
  tplStretch('soleo-en-pared-rodilla-flexionada',30),
  tplStretch('pinza',45),tplStretch('talon-al-gluteo-de-pie',30),
  tplStretch('paloma',30)];
const RUN5K_A=[{n:6,run:120,walk:60},{n:6,run:180,walk:60},
  {n:5,run:240,walk:60},{n:4,run:360,walk:60}];
const RUN5K_B=[900,1080,1320,1500];
const RUN5K_C=[{n:5,run:240,walk:60},{n:5,run:300,walk:60},
  {n:4,run:480,walk:60},null]; // S4: 30 min continuos o 5 km
/* Cadera A/B: S1 1 vuelta, S2 +15 s/postura, S3 2 vueltas
   cortas de 30 s, S4 2 vueltas. */
function hipRoundsBuild(base,week){
  if(week===1)return{segments:base.map(s=>({...s})),rounds:1};
  if(week===2)return{segments:base.map(s=>({...s,value:s.value+15})),rounds:1};
  if(week===3)return{segments:base.map(s=>({...s,value:30})),rounds:2};
  return{segments:base.map(s=>({...s})),rounds:2};}
const TEMPLATES=[
 {id:'surf',name:'Surf',short:'Surf',title:'Surf: remada y pop-up',
  desc:'Remada, pop-up y movilidad',color:'#2DD4BF',
  figure:'caida-postura-surf',section:1,type:0,
  sessions:[
   {letter:'A',title:'Remada y pop-up',
    detail:{inicio:'Círculos de brazos 20 s · Flexión escapular 30 s (8-10 reps) · Rotación torácica 20 s/lado · Muñecas en cuadrupedia 20 s = 1:50',
     principal:'Remada boca abajo 40 s (12-15 reps) · Pop-up 30 s (6-8 reps) · Remo con mochila 40 s (10-12 reps) · Flexiones 30 s (8-12 reps) · Plancha con toques de hombro 30 s (16 toques) · Descanso según semana',
     final:'Dorsal en pared 30 s/lado · Brazo cruzado al pecho 30 s/lado · Mano tras la cabeza 30 s/lado · Cobra 30 s · Niño 45 s · Muñecas en cuadrupedia 20 s = 4:35'},
    build:week=>{const p=SURF_WEEKS[week-1];return{rounds:p.rounds,
     start:[tplWarm('circulos-de-brazos',20),tplWarm('flexion-escapular',30),
       tplWarm('rotacion-toracica',20),tplWarm('munecas-en-cuadrupedia',20)],
     segments:[tplTime('Remada boca abajo',40),tplTime('Pop-up',30),
       tplTime('Remo con mochila a una mano',40),tplTime('Flexiones',30),
       tplTime('Plancha con toques de hombro',30),tplTime('Descanso',p.rest)],
     end:[tplStretch('dorsal-en-pared',30),tplStretch('brazo-cruzado-al-pecho',30),
       tplStretch('mano-tras-la-cabeza',30),tplStretch('cobra',30),
       tplStretch('nino',45),tplStretch('munecas-en-cuadrupedia',20)]};}},
   {letter:'B',title:'Piernas y postura',
    detail:{inicio:'Marcha en sitio 30 s · Círculos de cadera 20 s · Sentadillas 30 s (12-15 reps) · Zancada baja 20 s/lado · Tobillo contra la pared 20 s/lado = 2:40',
     principal:'Sentadilla dividida 30 s/lado (8-10 reps/lado) · Peso muerto a una pierna 30 s/lado (8 reps/lado) · Caída a postura de surf 30 s (6-8 reps) · Puente de glúteo 40 s (12-15 reps) · Elevación de talones 30 s (15 reps) · Descanso según semana',
     final:'Paloma 30 s/lado · Zancada baja 30 s/lado · Pinza 45 s · Gemelo en pared 30 s/lado · Figura 4 tumbado 30 s/lado · Guirnalda 45 s = 5:30'},
    build:week=>{const p=SURF_WEEKS[week-1];return{rounds:p.rounds,
     start:[tplWarm('marcha-en-sitio',30),tplWarm('circulos-de-cadera-de-pie',20,0),
       tplWarm('sentadillas',30),tplWarm('zancada-baja',20),
       tplWarm('tobillo-contra-la-pared',20)],
     segments:[tplTime('Sentadilla dividida',30),tplTime('Sentadilla dividida',30),
       tplTime('Peso muerto a una pierna',30),tplTime('Peso muerto a una pierna',30),
       tplTime('Caída a postura de surf',30),tplTime('Puente de glúteo',40),
       tplTime('Elevación de talones',30),tplTime('Descanso',p.rest)],
     end:[tplStretch('paloma',30),tplStretch('zancada-baja',30),
       tplStretch('pinza',45),tplStretch('gemelo-en-pared-pierna-recta',30),
       tplStretch('figura-4-tumbado',30),tplStretch('guirnalda',45)]};}},
   {letter:'C',title:'Motor y movilidad',
    detail:{inicio:'Saludo al sol 2, 1 vuelta · Gato-vaca 30 s · Rotación torácica 20 s/lado',
     principal:'Escaladores 30 s (20-30 reps) · Burpees 30 s (6-8 reps) · Hollow body 30 s · Dead bug 40 s (10 reps) · Zancada con rotación 30 s/lado (6 reps/lado) · Descanso según semana',
     final:'Niño 45 s · Torsión tumbado 30 s/lado · Rodillas al pecho 45 s · Dorsal en pared 30 s/lado · Perro boca abajo 45 s = 4:15'},
    build:week=>{const p=SURF_WEEKS[week-1];return{rounds:p.rounds,
     start:[segYogaSet('sol2',1,8),tplWarm('gato-vaca',30),
       tplWarm('rotacion-toracica',20)],
     segments:[tplTime('Escaladores',30),tplTime('Burpees',30),
       tplTime('Hollow body',30),tplTime('Dead bug',40),
       tplTime('Zancada con rotación',30),tplTime('Zancada con rotación',30),
       tplTime('Descanso',p.rest)],
     end:[tplStretch('nino',45),tplStretch('torsion-tumbado',30),
       tplStretch('rodillas-al-pecho',45),tplStretch('dorsal-en-pared',30),
       tplStretch('perro-boca-abajo',45)]};}}]},
 {id:'correr-5k',name:'Correr 5K',short:'5K',title:'Correr 5K',
  desc:'Progresión correr/andar semana a semana',color:'#F5A623',
  figure:'correr',section:0,type:0,
  sessions:[
   {letter:'A',title:'Intervalos',
    detail:{inicio:'Andar 3 min · Tobillo contra la pared 20 s/lado · Elevación de talones 20 s (15 reps) · Skipping 20 s · Zancada baja 20 s/lado = 5:00',
     principal:week=>{const p=RUN5K_A[week-1];
       return 'Correr/andar por tiempo (sin ritmo impuesto): '+p.n+'×('+
         fmtClock(p.run)+' correr / '+fmtClock(p.walk)+' andar)';},
     final:'Andar 2 min · Gemelo en pared 30 s/lado · Sóleo en pared 30 s/lado · Pinza 45 s · Talón al glúteo de pie 30 s/lado · Paloma 30 s/lado = 6:45'},
    build:week=>{const p=RUN5K_A[week-1];return{rounds:p.n,
     start:run5kStart(),
     segments:[tplTime('Correr',p.run),tplTime('Andar',p.walk)],
     end:run5kEnd()};}},
   {letter:'B',title:'Suave continuo',
    detail:{inicio:'Igual que A = 5:00',
     principal:week=>'Correr continuo a ritmo conversacional: '+
       fmtClock(RUN5K_B[week-1]),
     final:'Igual que A = 6:45'},
    build:week=>({rounds:1,start:run5kStart(),
     segments:[tplTime('Correr',RUN5K_B[week-1])],end:run5kEnd()})},
   {letter:'C',title:'Larga',
    detail:{inicio:'Igual que A = 5:00',
     principal:week=>{const p=RUN5K_C[week-1];
       return p?'Correr/andar largo: '+p.n+'×('+fmtClock(p.run)+
         ' correr / '+fmtClock(p.walk)+' andar)'
         :'30 min continuos o 5 km (edita la copia a distancia GPS si prefieres los 5 km)';},
     final:'Igual que A = 6:45'},
    build:week=>{const p=RUN5K_C[week-1];
     return p?{rounds:p.n,start:run5kStart(),
       segments:[tplTime('Correr',p.run),tplTime('Andar',p.walk)],
       end:run5kEnd()}
      :{rounds:1,start:run5kStart(),
       segments:[tplTime('Correr',1800)],end:run5kEnd()};}}]},
 {id:'cadera',name:'Movilidad de cadera',short:'Cadera',
  title:'Movilidad de cadera',
  desc:'Apertura, rotación y control · respiración inhala 4 · exhala 6',
  color:'#9D7BFF',figure:'cadera-90-90',section:3,type:2,
  sessions:[
   {letter:'A',title:'Apertura',
    detail:{inicio:'Gato-vaca 30 s · Cadera 90/90 30 s · Círculos de cadera de pie 20 s = 1:20',
     principal:'Cadera 90/90 60 s · Paloma 45 s/lado · Guirnalda 45 s · Zancada baja 45 s/lado · Diosa 45 s (8 reps lentas) = 5:30/vuelta',
     final:'Figura 4 tumbado 30 s/lado · Plantas juntas sentado 45 s · Niño 45 s = 2:30'},
    build:week=>{const p=hipRoundsBuild([
       tplYoga('Cadera 90/90',60,0),tplYoga('Paloma',45,1),
       tplYoga('Guirnalda',45,0),tplYoga('Zancada baja',45,1),
       tplYoga('Diosa',45,0)],week);
     return{rounds:p.rounds,
      start:[tplWarm('gato-vaca',30),tplWarm('cadera-90-90',30),
        tplWarm('circulos-de-cadera-de-pie',20,0)],
      segments:p.segments,
      end:[tplStretch('figura-4-tumbado',30),
        tplStretch('plantas-juntas-sentado',45),tplStretch('nino',45)]};}},
   {letter:'B',title:'Rotación y control',
    detail:{inicio:'Gato-vaca 30 s · Rotación torácica 20 s/lado · Cadera 90/90 30 s = 1:40',
     principal:'Cadera 90/90 60 s · Guerrero I 40 s/lado · Zancada lateral 40 s/lado (6 reps/lado) · Árbol 40 s/lado · Torsión tumbado 45 s/lado',
     final:'Paloma 30 s/lado · Plantas juntas sentado 45 s · Niño 45 s = 2:30'},
    build:week=>{const p=hipRoundsBuild([
       tplYoga('Cadera 90/90',60,0),tplYoga('Guerrero I',40,1),
       tplYoga('Zancada lateral',40,1),tplYoga('Árbol',40,1),
       tplYoga('Torsión tumbado',45,1)],week);
     return{rounds:p.rounds,
      start:[tplWarm('gato-vaca',30),tplWarm('rotacion-toracica',20),
        tplWarm('cadera-90-90',30)],
      segments:p.segments,
      end:[tplStretch('paloma',30),tplStretch('plantas-juntas-sentado',45),
        tplStretch('nino',45)]};}},
   {letter:'C',title:'Suave / noche',
    detail:{inicio:'Respiración inhala 4 · exhala 6, 1 min · Gato-vaca 30 s = 1:30',
     principal:'Saludo a la luna · Niño 60 s · Figura 4 tumbado 45 s/lado · Plantas juntas sentado 60 s · Torsión tumbado 45 s/lado',
     final:'Rodillas al pecho 45 s · Niño 60 s = 1:45'},
    build:week=>{
     const delta=week===1?0:week===4?60:15;
     return{rounds:1,
      start:[tplYoga('Respiración',60,0),tplWarm('gato-vaca',30)],
      segments:[segYogaSet('luna',week>=3?2:1,8),
        tplYoga('Niño',60+delta,0),tplYoga('Figura 4 tumbado',45+delta,1),
        tplYoga('Plantas juntas sentado',60+delta,0),
        tplYoga('Torsión tumbado',45+delta,1)],
      end:[tplStretch('rodillas-al-pecho',45),tplStretch('nino',60)]};}}]}];
function templateById(id){return TEMPLATES.find(t=>t.id===id)||null;}
function templateSessionWorkout(templateId,week,letter){
  const tpl=templateById(templateId);
  const sess=tpl&&tpl.sessions.find(s=>s.letter===letter);
  if(!tpl||!sess||week<1||week>4)return null;
  const built=sess.build(week);
  return{id:uid(),syncId:uid(),
    name:tpl.short+' '+letter+' · '+sess.title+' · S'+week,
    type:tpl.type,section:tpl.section,rounds:built.rounds,
    start:built.start,segments:built.segments,end:built.end,
    inhale:4,exhale:6,transition:0,mobilityTransitionSec:0,
    updatedAt:Date.now(),
    templateRef:{templateId,week,letter}};}
function templateProgressionText(tpl,letter,week){
  if(tpl.id==='surf'){const p=SURF_WEEKS[week-1];
    return 'Semana '+week+': '+p.rounds+' series · descanso '+p.rest+' s';}
  if(tpl.id==='cadera'&&letter!=='C')
    return 'Semana '+week+': '+['1 vuelta','1 vuelta +15 s/postura',
      '2 vueltas cortas (30 s/postura)','2 vueltas'][week-1];
  if(tpl.id==='cadera')
    return 'Semana '+week+': '+['Saludo a la luna 1 vuelta',
      'Saludo a la luna 1 vuelta +15 s/postura',
      'Saludo a la luna 2 vueltas +15 s/postura',
      'Saludo a la luna 2 vueltas +60 s/postura'][week-1];
  return 'Semana '+week+' de 4';}
function templateDoneSet(id){
  return new Set((state.templateProgress[id]||{}).done||[]);}
function isTemplateDone(id,week,letter){
  return templateDoneSet(id).has(week+letter);}
function templateDoneCount(id){return templateDoneSet(id).size;}
function markTemplateDone(ref,done=true){
  if(!ref||!templateById(ref.templateId))return false;
  const key=ref.week+ref.letter;
  const set=templateDoneSet(ref.templateId);
  const had=set.has(key);
  if(done)set.add(key);else set.delete(key);
  state.templateProgress[ref.templateId]={done:[...set].sort()};
  save();
  return done&&!had;}
function resetTemplateProgress(id){
  state.templateProgress[id]={done:[]};save();}
function templateNext(id){
  const done=templateDoneSet(id);
  for(let week=1;week<=4;week++)for(const letter of['A','B','C'])
    if(!done.has(week+letter))return{week,letter};
  return null;}
function templatesProgressSummary(){
  const started=TEMPLATES.filter(t=>templateDoneCount(t.id)>0);
  if(!started.length)return'sin empezar';
  return started.map(t=>t.short+' '+templateDoneCount(t.id)+'/12').join(' · ');}
function renderTemplates(){
  $('#app').innerHTML=`
   <div class="topbar"><button class="icon-btn" id="back" aria-label="Volver">‹</button>
   <h2 style="color:var(--green)">Plantillas</h2></div>
   <p class="subtitle">Planes por objetivo · 4 semanas · 3 sesiones/semana.
   Cada sesión es editable como copia sin romper el plan; el progreso se guarda en este iPhone.</p>
   ${TEMPLATES.map(t=>{
     const done=templateDoneCount(t.id),next=templateNext(t.id);
     return`<button class="section-card" data-template="${t.id}" style="border-color:${t.color}">
     <canvas data-figure="${t.figure}" data-color="${t.color}"></canvas>
     <span><span class="name" style="color:${t.color}">${esc(t.title.toUpperCase())}</span>
     <div class="desc">${esc(t.desc)}</div>
     <div class="count">${done}/12 sesiones · ${next?
       'siguiente: S'+next.week+' · sesión '+next.letter:'plan completado'}</div></span>
     <span class="chev">›</span></button>`;}).join('')}`;
  $('#back').onclick=()=>{resetCatalogNav();view={name:'catalog'};render();};
  document.querySelectorAll('[data-template]').forEach(b=>b.onclick=()=>{
    const next=templateNext(b.dataset.template);
    view={name:'template',templateId:b.dataset.template,
      week:next?next.week:1};render();});}
function renderTemplateDetail(){
  const tpl=templateById(view.templateId)||TEMPLATES[0];
  const next=templateNext(tpl.id);
  const week=clamp(view.week||(next?next.week:1),1,4);
  const done=templateDoneCount(tpl.id);
  const detailLine=(label,text,color)=>
    `<div class="tpl-line"><b style="color:${color}">${label}</b> ${esc(text)}</div>`;
  $('#app').innerHTML=`
   <div class="topbar"><button class="icon-btn" id="back" aria-label="Volver">‹</button>
   <h2 style="color:${tpl.color}">${esc(tpl.name)}</h2></div>
   <p class="subtitle">${esc(tpl.desc)} · 4 semanas · 3 sesiones/semana ·
   totales calculados sin transiciones añadidas.</p>
   <div class="card"><div class="kv"><span>Progreso del plan</span>
     <b>${done} de 12 sesiones</b></div>
     <div class="progress"><div style="width:${done/12*100}%;background:${tpl.color}"></div></div>
     ${next?`<button class="primary" id="tpl-next" style="background:${tpl.color}">
       EMPEZAR SIGUIENTE: S${next.week} · SESIÓN ${next.letter}</button>`
     :`<p class="muted">Plan completado. Puedes repetirlo cuando quieras.</p>
       <button class="secondary" id="tpl-reset">Reiniciar progreso</button>`}
   </div>
   <div class="week-pills">${[1,2,3,4].map(wk=>{
     const wd=['A','B','C'].filter(l=>isTemplateDone(tpl.id,wk,l)).length;
     return`<button class="week-pill ${wk===week?'active':''}" data-week="${wk}"
       style="${wk===week?'background:'+tpl.color:''}">S${wk} · ${wd}/3</button>`;}).join('')}
   </div>
   ${tpl.sessions.map(sess=>{
     const w=templateSessionWorkout(tpl.id,week,sess.letter);
     const isDone=isTemplateDone(tpl.id,week,sess.letter);
     const isNext=next&&next.week===week&&next.letter===sess.letter;
     const principal=typeof sess.detail.principal==='function'?
       sess.detail.principal(week):sess.detail.principal;
     return`<div class="card tpl-session" style="border-color:${isNext?tpl.color:'var(--line)'}">
      <div class="tpl-head"><b>${sess.letter} · ${esc(sess.title)}</b>
        <span class="tpl-total">${fmtClock(totalDuration(w))}</span></div>
      <div class="muted small">Semana ${week} · sesión ${sess.letter} de 3${
        isDone?' · <span style="color:var(--green)">Hecha</span>':''}${
        isNext?' · <span style="color:'+tpl.color+'">Siguiente</span>':''}</div>
      ${detailLine('Inicio',sess.detail.inicio,WARMUP_COLOR)}
      ${detailLine('Principal',principal,tpl.color)}
      ${detailLine('Final',sess.detail.final,STRETCH_COLOR)}
      <div class="tpl-line muted">${esc(templateProgressionText(tpl,sess.letter,week))}</div>
      <div class="row">
        <button class="primary tpl-btn" data-tpl-start="${sess.letter}"
          style="background:${tpl.color}">EMPEZAR</button>
        <button class="secondary tpl-btn" data-tpl-edit="${sess.letter}">Editar copia</button>
        <button class="secondary tpl-btn" data-tpl-done="${sess.letter}">${
          isDone?'Desmarcar':'Marcar hecha'}</button>
      </div></div>`;}).join('')}
   ${done?'<button class="secondary danger" id="tpl-reset2">Reiniciar progreso de esta plantilla</button>':''}`;
  $('#back').onclick=()=>{view={name:'templates'};render();};
  document.querySelectorAll('[data-week]').forEach(b=>b.onclick=()=>{
    view.week=+b.dataset.week;renderTemplateDetail();paintFigures();});
  const startLetter=letter=>
    startSession(templateSessionWorkout(tpl.id,week,letter));
  if($('#tpl-next'))$('#tpl-next').onclick=()=>{
    view.week=next.week;startSession(
      templateSessionWorkout(tpl.id,next.week,next.letter));};
  document.querySelectorAll('[data-tpl-start]').forEach(b=>
    b.onclick=()=>startLetter(b.dataset.tplStart));
  document.querySelectorAll('[data-tpl-edit]').forEach(b=>b.onclick=()=>{
    openEditor(templateSessionWorkout(tpl.id,week,b.dataset.tplEdit),true);
    editor.returnView={name:'template',templateId:tpl.id,week};});
  document.querySelectorAll('[data-tpl-done]').forEach(b=>b.onclick=()=>{
    const letter=b.dataset.tplDone;
    markTemplateDone({templateId:tpl.id,week,letter},
      !isTemplateDone(tpl.id,week,letter));
    renderTemplateDetail();paintFigures();});
  const reset=()=>{
    openModal(`<h3>¿Reiniciar el progreso?</h3>
      <p class="muted">Se borran las sesiones marcadas de ${esc(tpl.name)} en este iPhone. Tus favoritos no se tocan.</p>
      <button class="primary" id="tpl-reset-yes" style="background:var(--red);color:#fff">SÍ, REINICIAR</button>
      <button class="secondary" data-close>Cancelar</button>`);
    $('#tpl-reset-yes').onclick=()=>{resetTemplateProgress(tpl.id);
      closeModal();view.week=1;renderTemplateDetail();paintFigures();
      toast('Progreso reiniciado.');};};
  if($('#tpl-reset'))$('#tpl-reset').onclick=reset;
  if($('#tpl-reset2'))$('#tpl-reset2').onclick=reset;}

// ---------- compartir / importar / atajo URL (v4.1) ----------
/* Formato común entre plataformas:
   payload = "GR41." + base64url(sin padding) de zlib(JSON) con
   JSON = {"v":1,"workout":<favorito>,"customs":[...]}.
   Enlace: https://jdfresno.github.io/GetReady/compartir/#<payload>
   En la PWA también vale #importar=<payload> sobre /iphone/.
   Archivo .getready.json: el mismo envelope JSON sin comprimir.
   Si el navegador no tiene CompressionStream('deflate') se genera
   "GR41U." + base64url(JSON sin comprimir): lo importan las
   versiones que entiendan GR41U (esta sí); para máxima
   compatibilidad con otras plataformas se ofrece el archivo.
   Al importar: syncId/id nuevos y sufijo «(compartido)» si el
   nombre ya existe; nunca se sobrescribe un favorito. */
const SHARE_LINK_BASE='https://jdfresno.github.io/GetReady/compartir/#';
const PWA_LINK_BASE='https://jdfresno.github.io/GetReady/iphone/';
/* El JSON del sobre es el canónico de sincronización (el de
   Model.java): bloques con e/v/tDown…/ySides y customs con figure.
   La PWA guarda en local exercise/value/tempoDown…/figureId y al
   importar acepta ambas formas (normalizeSegment/normalizeCustom),
   pero al compartir debe emitir la canónica o Android leería los
   bloques como «Descanso». Verificado cruzado Java<->iPhone en
   getready-shared/tests/cross-check.sh. */
function shareSegmentJson(seg){
  const out={e:seg.exercise,v:seg.value};
  if(seg.set){out.set=seg.set;out.setRounds=seg.setRounds;
    out.setRhythm=seg.setRhythm;}
  if(seg.mode)out.mode=seg.mode;
  if(seg.mode===3){out.tDown=seg.tempoDown||0;
    out.tHoldDown=seg.tempoHoldDown||0;out.tUp=seg.tempoUp||0;
    out.tHoldUp=seg.tempoHoldUp||0;out.tReps=seg.tempoReps||0;
    out.tBeep=seg.tempoBeepMs||1000;}
  if(seg.yogaSides!==undefined&&seg.yogaSides!==-1)
    out.ySides=seg.yogaSides;
  if(seg.mob)out.mob=seg.mob;
  if(seg.mSides!==undefined&&seg.mSides!==-1)out.mSides=seg.mSides;
  if(seg.origin===1)out.origin=1;
  if(seg.note)out.note=seg.note;
  return out;}
function shareEnvelope(w){
  const workout=structuredClone(w);delete workout.templateRef;
  const used=new Set();
  for(const zone of['start','segments','end'])
    for(const seg of workout[zone]||[])used.add(norm(seg.exercise));
  if(workout.exercise)used.add(norm(workout.exercise));
  for(const zone of['start','segments','end'])
    if(Array.isArray(workout[zone]))
      workout[zone]=workout[zone].map(shareSegmentJson);
  if(typeof workout.id!=='number')workout.id=0;
  const customs=state.custom.filter(c=>used.has(norm(c.name)))
    .map(c=>{const out=structuredClone(c);
      out.figure=out.figureId||out.figure||'generico';
      delete out.figureId;
      if(!out.syncId)out.syncId='';
      if(!out.updatedAt)out.updatedAt=0;
      return out;});
  return{v:1,workout,customs};}
function bytesToB64url(bytes){
  let bin='';
  for(let i=0;i<bytes.length;i+=0x8000)
    bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function b64urlToBytes(text){
  const b64=String(text).replace(/-/g,'+').replace(/_/g,'/');
  const padded=b64+'='.repeat((4-b64.length%4)%4);
  const bin=atob(padded),bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return bytes;}
async function streamBytes(bytes,transform){
  const stream=new Blob([bytes]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(stream).arrayBuffer());}
async function encodeSharePayload(envelope){
  const json=new TextEncoder().encode(JSON.stringify(envelope));
  if(typeof CompressionStream!=='undefined'){
    try{
      const compressed=await streamBytes(json,new CompressionStream('deflate'));
      return'GR41.'+bytesToB64url(compressed);
    }catch(e){/* cae a sin comprimir */}}
  return'GR41U.'+bytesToB64url(json);}
async function decodeSharePayload(payload){
  const text=String(payload||'').trim();
  let jsonBytes;
  if(text.startsWith('GR41.')){
    if(typeof DecompressionStream==='undefined')
      throw new Error('Este navegador no puede descomprimir el enlace. '+
        'Pide el archivo .getready.json.');
    jsonBytes=await streamBytes(b64urlToBytes(text.slice(5)),
      new DecompressionStream('deflate'));
  }else if(text.startsWith('GR41U.')){
    jsonBytes=b64urlToBytes(text.slice(6));
  }else throw new Error('Ese enlace no es un entrenamiento de GetReady.');
  const envelope=JSON.parse(new TextDecoder().decode(jsonBytes));
  return validateShareEnvelope(envelope);}
function validateShareEnvelope(envelope){
  if(!envelope||typeof envelope!=='object'||envelope.v!==1||
     !envelope.workout||typeof envelope.workout!=='object')
    throw new Error('Ese archivo no es un entrenamiento compartido de GetReady.');
  const w=envelope.workout;
  for(const zone of['start','segments','end'])
    if(w[zone]!==undefined&&!Array.isArray(w[zone]))
      throw new Error('El entrenamiento compartido está dañado.');
  const segCount=['start','segments','end']
    .reduce((a,z)=>a+(Array.isArray(w[z])?w[z].length:0),0);
  if(segCount>500)throw new Error('El entrenamiento compartido es demasiado grande.');
  if(!Array.isArray(envelope.customs))envelope.customs=[];
  return envelope;}
/* Acepta enlace completo, payload suelto o envelope JSON en texto. */
async function parseShareText(text){
  const raw=String(text||'').trim();
  if(!raw)throw new Error('Pega primero el enlace compartido.');
  if(raw.startsWith('{'))return validateShareEnvelope(JSON.parse(raw));
  const hashIdx=raw.indexOf('#');
  let payload=hashIdx>=0?raw.slice(hashIdx+1):raw;
  if(payload.startsWith('importar='))payload=payload.slice('importar='.length);
  try{payload=decodeURIComponent(payload);}catch(e){}
  return decodeSharePayload(payload);}
function shareLinkForPayload(payload){return SHARE_LINK_BASE+payload;}
function shortcutLinkFor(w){
  return PWA_LINK_BASE+'#favorito='+encodeURIComponent(w.syncId||w.id);}
function findFavoriteForShortcut(key){
  const raw=String(key||'').trim();
  if(!raw)return null;
  return state.workouts.find(w=>w.syncId===raw||w.id===raw)||
    state.workouts.find(w=>norm(w.name)===norm(raw))||null;}
/* Prepara la copia a importar: ids nuevos, nombre con sufijo si
   choca y customs que faltan (sin pisar los existentes). */
function prepareImportedWorkout(envelope){
  const normalized=normalizeState({
    workouts:[structuredClone(envelope.workout)],
    custom:structuredClone(envelope.customs||[])});
  const w=normalized.workouts[0];
  delete w.templateRef;
  w.id=uid();w.syncId=uid();w.updatedAt=Date.now();
  if(!w.name||!String(w.name).trim())w.name='Entrenamiento compartido';
  const taken=new Set(state.workouts.map(x=>norm(x.name)));
  if(taken.has(norm(w.name))){
    let candidate=w.name+' (compartido)',n=2;
    while(taken.has(norm(candidate)))
      candidate=w.name+' (compartido '+(n++)+')';
    w.name=candidate;}
  const haveCustom=new Set(state.custom.map(c=>norm(c.name)));
  const newCustoms=normalized.custom
    .filter(c=>!haveCustom.has(norm(c.name)));
  return{workout:w,newCustoms};}
function acceptImportedCustoms(newCustoms){
  if(!newCustoms.length)return;
  state.custom.push(...newCustoms);catalogCache=null;}
async function copyText(text,okMsg){
  try{await navigator.clipboard.writeText(text);toast(okMsg);return true;}
  catch(e){
    const input=$('#share-link');
    if(input){input.focus();input.select();
      try{document.execCommand('copy');toast(okMsg);return true;}catch(e2){}}
    toast('No se pudo copiar. Mantén pulsado el enlace para copiarlo.');
    return false;}}
function downloadTextFile(filename,text){
  const blob=new Blob([text],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
function shareFileName(w){
  const slug=norm(w.name).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return (slug||'entrenamiento')+'.getready.json';}
async function openShare(w){
  const envelope=shareEnvelope(w);
  let payload;
  try{payload=await encodeSharePayload(envelope);}
  catch(e){toast('No se pudo preparar el enlace para compartir.');return;}
  const link=shareLinkForPayload(payload);
  const uncompressed=payload.startsWith('GR41U.');
  const qr=qrEncode(link);
  openModal(`<div class="close-row"><h3>Compartir</h3>
   <button class="icon-btn small" data-close aria-label="Cerrar">✕</button></div>
   <p class="muted" style="margin:2px 0 10px">${esc(w.name)} · ${esc(workoutSummary(w))}</p>
   ${qr?`<canvas id="share-qr" class="share-qr" aria-label="Código QR del enlace"></canvas>
   <p class="muted small" style="text-align:center;margin:6px 0 10px">Que lo escanee con la cámara${
     qr.version>24?' (QR muy denso: si cuesta leerlo, usa el enlace o el archivo)':''}</p>`
   :'<p class="muted">Este favorito es demasiado largo para un QR legible: comparte el enlace o el archivo.</p>'}
   <div class="field"><label>Enlace (el entrenamiento viaja dentro)</label>
   <input type="text" id="share-link" readonly value="${esc(link)}"></div>
   <button class="primary" id="share-send" style="background:var(--green)">ENVIAR ENLACE</button>
   <button class="secondary" id="share-copy">Copiar enlace</button>
   <button class="secondary" id="share-file">Guardar archivo .getready.json</button>
   <p class="muted small" style="line-height:1.5">Sin cuenta ni servidor: el entrenamiento viaja
   dentro del enlace. Quien lo tenga puede importarlo.${uncompressed?
   ' Este navegador no comprime, así que el enlace va sin comprimir (GR41U) y es más largo;'+
   ' el archivo .getready.json es la opción más compatible.':''}${
   envelope.customs.length?' Incluye '+envelope.customs.length+
   ' ejercicio(s) propio(s) usado(s).':''}</p>`);
  if(qr)drawQr($('#share-qr'),link);
  $('#share-copy').onclick=()=>copyText(link,'Enlace copiado.');
  $('#share-send').onclick=async()=>{
    if(navigator.share){
      try{await navigator.share({title:'GetReady · '+w.name,
        text:'Entrenamiento de GetReady: '+w.name,url:link});return;}
      catch(e){if(e&&e.name==='AbortError')return;}}
    copyText(link,'Enlace copiado para pegarlo donde quieras.');};
  $('#share-file').onclick=()=>{
    downloadTextFile(shareFileName(w),JSON.stringify(envelope,null,2));
    toast('Archivo guardado. Guárdalo en Archivos o envíalo.');};}
function importPreviewHtml(prepared){
  const w=prepared.workout,s=D.SECTIONS[w.section];
  const zoneLine=(label,segs,color)=>segs&&segs.length?
    `<div class="sel-group" style="color:${color}">${label}</div>
     <div class="card" style="margin-bottom:8px">${segs.map(seg=>
       esc(seg.exercise)+' · '+esc(segLabel(seg,w))).join('<br>')}</div>`:'';
  return`<div class="close-row"><h3>Entrenamiento compartido</h3>
   <button class="icon-btn small" data-close aria-label="Cerrar">✕</button></div>
   <p class="muted" style="margin:2px 0 10px">Te han pasado este favorito. Nada se guarda hasta que elijas.</p>
   <div class="card fav" style="border-color:${s.color}">
     <canvas data-figure="${figureIdForName(firstExercise(w))}" data-color="${s.color}"></canvas>
     <span class="grow"><span class="title">${esc(w.name)}</span>
     <div class="sum" style="color:${s.color}">${esc(s.name)} · ${fmtClock(totalDuration(w))}</div>
     <div class="sum">${esc(workoutSummary(w))}</div></span></div>
   ${zoneLine('INICIO',w.start,WARMUP_COLOR)}
   ${zoneLine('PRINCIPAL ×'+w.rounds,w.segments,s.color)}
   ${zoneLine('FINAL',w.end,STRETCH_COLOR)}
   ${prepared.newCustoms.length?`<p class="muted small">Incluye ${prepared.newCustoms.length}
     ejercicio(s) propio(s) que se guardarán contigo: ${
     esc(prepared.newCustoms.map(c=>c.name).join(', '))}.</p>`:''}
   <button class="primary" id="import-save" style="background:var(--green)">GUARDAR COMO FAVORITO</button>
   <button class="secondary" id="import-start">EMPEZAR AHORA</button>
   <button class="secondary" data-close>Cancelar</button>
   <p class="muted small">Si el nombre ya existe se guarda con sufijo «(compartido)»; nunca sobrescribe.</p>`;}
function openImportPreview(envelope){
  let prepared;
  try{prepared=prepareImportedWorkout(validateShareEnvelope(envelope));}
  catch(e){toast(e.message||'No se pudo leer el entrenamiento compartido.');return;}
  openModal(importPreviewHtml(prepared));
  paintFigures($('#modal-root'));
  $('#import-save').onclick=()=>{
    acceptImportedCustoms(prepared.newCustoms);
    state.workouts.push(prepared.workout);save();closeModal();
    view={name:'section',section:prepared.workout.section};render();
    toast('Guardado como favorito: '+prepared.workout.name);};
  $('#import-start').onclick=()=>{
    acceptImportedCustoms(prepared.newCustoms);save();closeModal();
    startSession(prepared.workout);};}
async function importShareFile(file){
  if(!file)return;
  return busy(async()=>{
    try{
      const text=await file.text();
      openImportPreview(await parseShareText(text));
    }catch(e){toast(e.message||'Ese archivo no es un entrenamiento de GetReady.');}});}
function openImportShared(){
  openModal(`<div class="close-row"><h3>Importar compartido</h3>
   <button class="icon-btn small" data-close aria-label="Cerrar">✕</button></div>
   <p class="muted" style="line-height:1.5">Pega el enlace que te han pasado o elige el
   archivo <b>.getready.json</b>. Verás una vista previa antes de guardar nada.</p>
   <div class="field"><label>Enlace compartido</label>
   <input type="text" id="import-link" placeholder="https://jdfresno.github.io/GetReady/compartir/#GR41.…"></div>
   <button class="primary" id="import-link-btn" style="background:var(--green)">VER VISTA PREVIA</button>
   <button class="secondary" id="import-file-btn">Elegir archivo .getready.json</button>
   <input type="file" id="import-shared-file2" accept=".getready.json,application/json,.json" hidden>`);
  $('#import-link-btn').onclick=()=>{
    const value=$('#import-link').value;
    busy(async()=>{
      try{openImportPreview(await parseShareText(value));}
      catch(e){toast(e.message||'Ese enlace no se pudo leer.');}});};
  $('#import-file-btn').onclick=()=>$('#import-shared-file2').click();
  $('#import-shared-file2').onchange=e=>importShareFile(e.target.files[0]);}
function openShortcutLinks(){
  openModal(`<div class="close-row"><h3>Atajos de iOS</h3>
   <button class="icon-btn small" data-close aria-label="Cerrar">✕</button></div>
   <p class="muted" style="line-height:1.5">Copia el enlace de un favorito, crea un atajo en
   Atajos de iOS con la acción «Abrir URL» y esa dirección, y añade el atajo a la pantalla
   de inicio. Al tocarlo, GetReady abre y empieza esa sesión directamente (el equivalente
   al widget en iPhone).</p>
   ${state.workouts.map(w=>`<div class="sel-item">
     <span class="grow"><b>${esc(w.name)}</b>
     <div class="muted small">${esc(D.SECTIONS[w.section].name)} · ${fmtClock(totalDuration(w))}</div></span>
     <button class="secondary" style="width:auto;margin:0;padding:10px 14px"
       data-shortcut="${esc(w.id)}">Copiar enlace</button></div>`).join('')}`);
  document.querySelectorAll('[data-shortcut]').forEach(b=>b.onclick=()=>{
    const w=findWorkout(b.dataset.shortcut);
    if(w)copyText(shortcutLinkFor(w),'Enlace de atajo copiado: '+w.name);});}
/* Hash de entrada: #importar=<payload> (o #GR41.… directo) abre la
   vista previa; #favorito=<syncId o nombre> empieza ese favorito
   (Atajos de iOS). Se limpia el hash para no repetir al recargar. */
function handleLocationHash(){
  const hash=(typeof location!=='undefined'&&location.hash)||'';
  if(!hash||hash==='#')return;
  let payload=hash.slice(1);
  try{payload=decodeURIComponent(payload);}catch(e){}
  const clear=()=>{try{history.replaceState(null,'',
    location.pathname+location.search);}catch(e){}};
  if(payload.startsWith('favorito=')){
    const key=payload.slice('favorito='.length);clear();
    const w=findFavoriteForShortcut(key);
    if(w)startSession(structuredClone(w));
    else toast('No encuentro el favorito «'+key+'» en este iPhone.');
    return;}
  if(payload.startsWith('importar='))
    payload=payload.slice('importar='.length);
  if(payload.startsWith('GR41.')||payload.startsWith('GR41U.')){
    clear();
    busy(async()=>{
      try{openImportPreview(await decodeSharePayload(payload));}
      catch(e){toast(e.message||'Ese enlace no se pudo leer.');}});}}

// ---------- QR propio (v4.1, sin dependencias) ----------
/* Codificador QR mínimo: modo byte, nivel de corrección M,
   versiones 1-40, máscara elegida por las reglas de penalización
   del estándar. Tablas de bloques/alineación de ISO/IEC 18004.
   Devuelve {version,size,modules} con modules[y][x] booleano, o
   null si el texto no cabe (máx. 2331 bytes en nivel M). */
const QR_ECC_PER_BLOCK_M=[10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,
  28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28];
const QR_NUM_BLOCKS_M=[1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,
  17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49];
const QR_GF_EXP=new Uint8Array(512),QR_GF_LOG=new Uint8Array(256);
{let x=1;for(let i=0;i<255;i++){QR_GF_EXP[i]=x;QR_GF_LOG[x]=i;
  x<<=1;if(x&0x100)x^=0x11d;}
 for(let i=255;i<512;i++)QR_GF_EXP[i]=QR_GF_EXP[i-255];}
const qrGfMul=(a,b)=>a&&b?QR_GF_EXP[QR_GF_LOG[a]+QR_GF_LOG[b]]:0;
function qrRsDivisor(degree){
  const result=new Array(degree).fill(0);result[degree-1]=1;
  let root=1;
  for(let i=0;i<degree;i++){
    for(let j=0;j<result.length;j++){
      result[j]=qrGfMul(result[j],root);
      if(j+1<result.length)result[j]^=result[j+1];}
    root=qrGfMul(root,0x02);}
  return result;}
function qrRsRemainder(data,divisor){
  const result=new Array(divisor.length).fill(0);
  for(const b of data){
    const factor=b^result.shift();result.push(0);
    divisor.forEach((coef,i)=>{result[i]^=qrGfMul(coef,factor);});}
  return result;}
function qrRawDataModules(ver){
  let result=(16*ver+128)*ver+64;
  if(ver>=2){
    const numAlign=Math.floor(ver/7)+2;
    result-=(25*numAlign-10)*numAlign-55;
    if(ver>=7)result-=36;}
  return result;}
function qrDataCodewords(ver){
  return Math.floor(qrRawDataModules(ver)/8)-
    QR_ECC_PER_BLOCK_M[ver-1]*QR_NUM_BLOCKS_M[ver-1];}
function qrCapacityBytes(ver){
  const headerBits=4+(ver<=9?8:16);
  return Math.floor((qrDataCodewords(ver)*8-headerBits)/8);}
function qrAlignmentPositions(ver){
  if(ver===1)return[];
  const num=Math.floor(ver/7)+2;
  const step=ver===32?26:Math.floor((ver*4+num*2+1)/(2*num-2))*2;
  const size=ver*4+17,result=new Array(num);result[0]=6;
  for(let i=num-1,pos=size-7;i>=1;i--,pos-=step)result[i]=pos;
  return result;}
function qrEncode(text){
  const bytes=[...new TextEncoder().encode(String(text))];
  let ver=0;
  for(let v=1;v<=40;v++)if(bytes.length<=qrCapacityBytes(v)){ver=v;break;}
  if(!ver)return null;
  // Flujo de bits: modo byte (0100) + longitud + datos + relleno.
  const bits=[];
  const push=(val,len)=>{for(let i=len-1;i>=0;i--)bits.push((val>>>i)&1);};
  push(0x4,4);push(bytes.length,ver<=9?8:16);
  bytes.forEach(b=>push(b,8));
  const capacityBits=qrDataCodewords(ver)*8;
  push(0,Math.min(4,capacityBits-bits.length));
  push(0,(8-bits.length%8)%8);
  for(let pad=0xec;bits.length<capacityBits;pad^=0xec^0x11)push(pad,8);
  const dataCw=[];
  for(let i=0;i<bits.length;i+=8){
    let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];dataCw.push(b);}
  // Bloques e intercalado (grupo corto primero, como el estándar).
  const numBlocks=QR_NUM_BLOCKS_M[ver-1],eccLen=QR_ECC_PER_BLOCK_M[ver-1];
  const rawCw=Math.floor(qrRawDataModules(ver)/8);
  const shortLen=Math.floor(rawCw/numBlocks),longBlocks=rawCw%numBlocks;
  const divisor=qrRsDivisor(eccLen),blocks=[];let k=0;
  for(let i=0;i<numBlocks;i++){
    const datLen=shortLen-eccLen+(i>=numBlocks-longBlocks?1:0);
    const block=dataCw.slice(k,k+datLen);k+=datLen;
    blocks.push({data:block,ecc:qrRsRemainder(block,divisor)});}
  const finalCw=[];
  const maxDat=Math.max(...blocks.map(b=>b.data.length));
  for(let i=0;i<maxDat;i++)for(const b of blocks)
    if(i<b.data.length)finalCw.push(b.data[i]);
  for(let i=0;i<eccLen;i++)for(const b of blocks)finalCw.push(b.ecc[i]);
  // Matriz con patrones de función; -1 = libre, 0/1 = módulo.
  const size=ver*4+17;
  const modules=Array.from({length:size},()=>new Array(size).fill(-1));
  const isFunc=Array.from({length:size},()=>new Array(size).fill(false));
  const set=(x,y,v)=>{if(x>=0&&x<size&&y>=0&&y<size){
    modules[y][x]=v;isFunc[y][x]=true;}};
  // Temporización.
  for(let i=0;i<size;i++){set(i,6,i%2===0?1:0);set(6,i,i%2===0?1:0);}
  // Buscadores con separadores.
  const finder=(cx,cy)=>{
    for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
      const dist=Math.max(Math.abs(dx),Math.abs(dy));
      set(cx+dx,cy+dy,dist!==2&&dist!==4?1:0);}};
  finder(3,3);finder(size-4,3);finder(3,size-4);
  // Alineación (sin pisar buscadores).
  const align=qrAlignmentPositions(ver);
  align.forEach((y,iy)=>align.forEach((x,ix)=>{
    // Solo se saltan las tres esquinas de los buscadores; los
    // patrones sobre la temporización (desde v7) sí se dibujan.
    if((ix===0&&iy===0)||(ix===0&&iy===align.length-1)||
       (ix===align.length-1&&iy===0))return;
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)
      set(x+dx,y+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1?1:0);}));
  // Reserva de formato y módulo oscuro.
  const reserveFormat=mask=>{
    const data=mask; // nivel M = bits de formato 00
    let rem=data;
    for(let i=0;i<10;i++)rem=(rem<<1)^(((rem>>>9)&1)*0x537);
    const fmt=((data<<10)|rem)^0x5412;
    const bit=i=>(fmt>>>i)&1;
    for(let i=0;i<=5;i++)set(8,i,bit(i));
    set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));
    for(let i=9;i<15;i++)set(14-i,8,bit(i));
    for(let i=0;i<8;i++)set(size-1-i,8,bit(i));
    for(let i=8;i<15;i++)set(8,size-15+i,bit(i));
    set(8,size-8,1);};
  reserveFormat(0);
  // Información de versión (desde la 7).
  if(ver>=7){
    let rem=ver;
    for(let i=0;i<12;i++)rem=(rem<<1)^(((rem>>>11)&1)*0x1f25);
    const vbits=(ver<<12)|rem;
    for(let i=0;i<18;i++){
      const bit=(vbits>>>i)&1;
      set(size-11+i%3,Math.floor(i/3),bit);
      set(Math.floor(i/3),size-11+i%3,bit);}}
  // Datos en zigzag desde la esquina inferior derecha.
  let bitIdx=0;
  const totalBits=finalCw.length*8;
  for(let right=size-1;right>=1;right-=2){
    if(right===6)right=5;
    for(let vert=0;vert<size;vert++){
      for(let j=0;j<2;j++){
        const x=right-j;
        const upward=((right+1)&2)===0;
        const y=upward?size-1-vert:vert;
        if(!isFunc[y][x]&&modules[y][x]===-1){
          let bit=0;
          if(bitIdx<totalBits)
            bit=(finalCw[Math.floor(bitIdx/8)]>>>(7-bitIdx%8))&1;
          modules[y][x]=bit;bitIdx++;}}}}
  // Máscaras y penalización: se queda la de menor castigo.
  const maskBit=(mask,x,y)=>{
    switch(mask){
      case 0:return (x+y)%2===0;
      case 1:return y%2===0;
      case 2:return x%3===0;
      case 3:return (x+y)%3===0;
      case 4:return (Math.floor(y/2)+Math.floor(x/3))%2===0;
      case 5:{const p=x*y;return p%2+p%3===0;}
      case 6:{const p=x*y;return (p%2+p%3)%2===0;}
      default:return ((x+y)%2+(x*y)%3)%2===0;}};
  const applyMask=mask=>{
    for(let y=0;y<size;y++)for(let x=0;x<size;x++)
      if(!isFunc[y][x]&&maskBit(mask,x,y))modules[y][x]^=1;
    reserveFormat(mask);};
  let bestMask=0,bestPenalty=Infinity;
  for(let mask=0;mask<8;mask++){
    applyMask(mask);
    const penalty=qrPenalty(modules,size);
    if(penalty<bestPenalty){bestPenalty=penalty;bestMask=mask;}
    applyMask(mask);} // deshacer (la máscara es su propia inversa)
  applyMask(bestMask);
  return{version:ver,size,mask:bestMask,
    modules:modules.map(row=>row.map(v=>v===1))};}
function qrPenalty(m,size){
  let penalty=0;
  const runHistoryPenalty=hist=>{
    // Patrón buscador 1:1:3:1:1 con zona clara de 4 (regla 3).
    const n=hist[1];
    const core=n>0&&hist[2]===n&&hist[3]===n*3&&hist[4]===n&&hist[5]===n;
    return (core&&(hist[0]>=n*4&&hist[6]>=n?1:0)+
      (core&&hist[6]>=n*4&&hist[0]>=n?1:0))*40;};
  // Reglas 1 y 3 por filas y columnas.
  for(let dir=0;dir<2;dir++){
    for(let i=0;i<size;i++){
      let runColor=0,runLen=0;
      const hist=[0,0,0,0,0,0,0];
      const pushHist=len=>{
        if(hist[0]===0)len+=size; // borde: zona clara virtual
        hist.pop();hist.unshift(len);};
      for(let j=0;j<size;j++){
        const color=dir===0?m[i][j]:m[j][i];
        if(color===runColor){runLen++;
          if(runLen===5)penalty+=3;
          else if(runLen>5)penalty+=1;}
        else{
          pushHist(runLen);
          if(runColor===0)penalty+=runHistoryPenalty(hist);
          runColor=color;runLen=1;}}
      // Cierre de la línea.
      if(runColor===1){pushHist(runLen);runLen=0;}
      pushHist(runLen+size);
      penalty+=runHistoryPenalty(hist);}}
  // Regla 2: bloques 2×2 del mismo color.
  for(let y=0;y<size-1;y++)for(let x=0;x<size-1;x++)
    if(m[y][x]===m[y][x+1]&&m[y][x]===m[y+1][x]&&m[y][x]===m[y+1][x+1])
      penalty+=3;
  // Regla 4: proporción de módulos oscuros.
  let dark=0;
  for(const row of m)for(const v of row)if(v===1)dark++;
  const total=size*size;
  const k=Math.ceil(Math.abs(dark*20-total*10)/total)-1;
  penalty+=Math.max(0,k)*10;
  return penalty;}
function drawQr(canvas,text){
  const qr=qrEncode(text);
  if(!qr)return null;
  const quiet=4,modules=qr.size+quiet*2;
  const scale=Math.max(2,Math.floor(640/modules));
  canvas.width=canvas.height=modules*scale;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#000000';
  for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++)
    if(qr.modules[y][x])
      ctx.fillRect((x+quiet)*scale,(y+quiet)*scale,scale,scale);
  return qr;}

// ---------- ajustes / datos ----------
function renderSettings(){
  const st=state.settings;
  $('#app').innerHTML=`
   <div class="topbar"><button class="icon-btn" id="back">‹</button><h2>Ajustes</h2></div>
   <div class="card">
     ${[['voice','Voz en español','Anuncia ejercicio, fase y cambios. Suena tras tocar Empezar.'],
        ['beeps','Pitidos','Cuenta atrás y fases del metrónomo.'],
        ['yogaNarration','Narración de yoga','Describe la postura por voz durante la sesión de yoga, repartida por su tiempo y con las extremidades contrarias al cambiar de lado. También se activa con el botón NARRACIÓN en la sesión.'],
        ['wake','Pantalla encendida','Mantiene la pantalla despierta durante la sesión si iOS lo permite.']]
       .map(([k,t,d])=>`<div class="switch-row"><div class="grow"><b>${t}</b><div class="desc">${d}</div></div>
         <button class="switch ${st[k]?'on':''}" data-setting="${k}" aria-label="${t}"></button></div>`).join('')}
     <div class="kv"><span>Versión</span><b>GetReady iPhone v${VERSION}</b></div>
     <div class="kv"><span>Instalada como app</span><b>${isStandalone()?'Sí':'Todavía no'}</b></div>
     <div class="kv"><span>Favoritos / propios</span><b>${state.workouts.length} / ${state.custom.length}</b></div>
   </div>
   <div class="card"><b>En iPhone, ten en cuenta</b>
     <p class="muted" style="line-height:1.5">No hay vibración web fiable en iOS. Si bloqueas la pantalla o cambias de app,
     iOS puede pausar la voz y el temporizador: GetReady se pausa y sigue donde estaba al volver.
     La voz puede no bajar la música de Spotify. El GPS solo funciona con permiso y la app visible.
     Los datos viven en este iPhone; no se sincronizan solos con Android ni con el reloj,
     y en iPhone no hay sesión espejo. Exporta una copia JSON para mover tus favoritos.</p></div>
   <div class="card"><b>Compartir e importar (v4.1)</b>
     <p class="muted" style="line-height:1.5">Desde el menú ⋯ de un favorito, «Compartir…» crea un enlace
     y un QR con el entrenamiento dentro (sin cuenta ni servidor) o un archivo
     <b>.getready.json</b>. Quien tenga el enlace puede importarlo: no lo publiques si no quieres.
     Al importar verás una vista previa y podrás guardarlo como favorito (con sufijo «(compartido)»
     si el nombre ya existe), empezarlo o cancelar. Los ejercicios propios usados viajan incluidos.</p>
     <button class="secondary" id="import-shared">Importar entrenamiento compartido</button></div>
   <div class="card"><b>Atajo de iOS para un favorito</b>
     <p class="muted" style="line-height:1.5">En iPhone la PWA no tiene widget nativo, pero un favorito
     se puede empezar desde la pantalla de inicio con Atajos de iOS: crea un atajo con la acción
     «Abrir URL» y la dirección <b>https://jdfresno.github.io/GetReady/iphone/#favorito=</b> seguida
     del identificador o el nombre exacto del favorito, y añade el atajo a la pantalla de inicio.
     Al tocarlo se abre GetReady y empieza esa sesión. Copia el enlace ya hecho de cada favorito:</p>
     <button class="secondary" id="shortcut-links">Enlaces de atajo de mis favoritos</button></div>
   <a class="secondary" href="manual-getready-iphone.pdf" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">Manual de GetReady iPhone (PDF)</a>
   <button class="secondary" id="export">Exportar copia (JSON)</button>
   <button class="secondary" id="import">Importar copia (JSON)</button>
   <input type="file" id="import-file" accept="application/json,.json" hidden>
   <button class="secondary" id="restore">Restaurar ejemplos precargados</button>
   <button class="secondary danger" id="wipe">Borrar todos mis datos de este iPhone</button>`;
  $('#back').onclick=()=>{view={name:'home'};render();};
  document.querySelectorAll('[data-setting]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.setting;state.settings[k]=!state.settings[k];save();renderSettings();
    if(k==='voice'&&state.settings.voice){ensureAudio();speak('Voz activada');}
    if(k==='beeps'&&state.settings.beeps)beep(880,0.12);});
  $('#import-shared').onclick=openImportShared;
  $('#shortcut-links').onclick=openShortcutLinks;
  $('#export').onclick=exportData;
  $('#import').onclick=()=>$('#import-file').click();
  $('#import-file').onchange=e=>importData(e.target.files[0]);
  $('#restore').onclick=()=>{
    const ids=new Set(state.workouts.map(w=>w.syncId||w.id));
    exampleWorkouts().filter(w=>!ids.has(w.syncId)).forEach(w=>state.workouts.push(w));
    save();renderSettings();toast('Ejemplos restaurados sin duplicar.');};
  $('#wipe').onclick=()=>{
    openModal(`<h3>¿Borrar todos los datos?</h3>
      <p class="muted">Se borran favoritos y ejercicios propios guardados en este iPhone. Exporta antes una copia si quieres conservarlos.</p>
      <button class="primary" id="wipe-yes" style="background:var(--red);color:#fff">SÍ, BORRAR</button>
      <button class="secondary" data-close>Cancelar</button>`);
    $('#wipe-yes').onclick=()=>{state=normalizeState({workouts:exampleWorkouts(),custom:[],
      settings:state.settings});save();closeModal();view={name:'home'};render();toast('Datos borrados; ejemplos restaurados.');};};}
function exportData(){
  const payload={app:'GetReady',platform:'iphone-pwa',version:VERSION,exportedAt:new Date().toISOString(),
    workouts:state.workouts,custom:state.custom,settings:state.settings,
    templateProgress:state.templateProgress};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='getready-iphone-copia.json';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast('Copia exportada. Guárdala en Archivos o iCloud.');}
async function importData(file){
  if(!file)return;
  return busy(async()=>{
  try{const data=JSON.parse(await file.text());
    // Un .getready.json compartido no es una copia completa: vista
    // previa de importación, sin pisar los datos de este iPhone.
    if(data&&data.v===1&&data.workout){openImportPreview(data);return;}
    const workouts=data.workouts||data.favorites||[];
    if(!Array.isArray(workouts))throw new Error('formato');
    state=normalizeState({workouts,custom:data.custom||data.customExercises||[],
      settings:data.settings||state.settings,templateProgress:data.templateProgress});
    save();renderSettings();toast('Copia importada: '+workouts.length+' favoritos.');
  }catch(e){toast('Ese archivo no es una copia válida de GetReady.');}});}

// ---------- arranque ----------
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){
  window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));}
render();
handleLocationHash();
if(window.addEventListener)
  window.addEventListener('hashchange',handleLocationHash);
// Expuesto para pruebas automáticas locales.
window.__GETREADY_TEST__={planSteps,totalDuration,exerciseSections,selectorRank,allExercises,
  exampleWorkouts,fmtClock,VERSION,getState:()=>state,
  suggestWarmups,suggestStretches,suggestionsTotalSeconds,segMobility,segMode,
  segLabel,normalizeState,normalizeSegment,unassignedExercises,
  mobilityGuide,warmupDef,stretchDef,MOB,POSES,
  EX_GUIDES,exerciseGuide,yogaGuide,genericGuide,resolveGuide,
  catalogEntries,catalogGroups,catalogUniqueCount,CATALOG_GROUPS,
  catalogSubgroups,catalogIsLarge,catalogSearch,
  CATALOG_SUBGROUPS,CATALOG_SEARCH_MAX,CATALOG_LARGE_MIN,
  isGenericName,GUIDE_I,
  getSession:()=>session,openGuide,closeModal,startSession,
  narrationMirror,narrationPlan,narrationEstimateMs,
  // v4.1 compartir/importar/atajo/plantillas
  shareEnvelope,encodeSharePayload,decodeSharePayload,parseShareText,
  shareLinkForPayload,shortcutLinkFor,findFavoriteForShortcut,
  prepareImportedWorkout,qrEncode,qrCapacityBytes,
  TEMPLATES,templateById,templateSessionWorkout,templateNext,
  templateDoneCount,templatesProgressSummary,markTemplateDone,
  isTemplateDone,resetTemplateProgress,handleLocationHash,
  busy,busyDepth:()=>busyDepth,debounce,BUSY_SEARCH_MS,
  modalStackDepth:()=>modalStack.length};
