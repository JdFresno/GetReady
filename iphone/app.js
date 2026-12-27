'use strict';
/* GetReady iPhone PWA v1.0.3 — port web del modelo Android 2.1.
   Sin dependencias. Datos locales en este iPhone/navegador. */
const VERSION='1.0.3';
const D=window.GETREADY_DATA, POSES=window.GETREADY_POSES||{}, GUIDES=window.GETREADY_GUIDES||{};
const STORE_KEY='getready-iphone-v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fmtClock=sec=>{sec=Math.max(0,Math.round(sec));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');};
const fmtMeters=m=>m>=1000&&m%1000===0?(m/1000)+' km':m>1000?(m/1000).toFixed(1).replace('.',',')+' km':Math.round(m)+' m';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const KIND_COLOR=['#2ECC71','#F5A623','#3498DB','#9D7BFF'];
const KIND_NAME=['Esfuerzo','Recuperación','Piscina','Yoga'];

// ---------- modelo ----------
function segTime(exercise,value){return{exercise,value,mode:1};}
function segYogaSet(id,rounds,rhythm){const def=yogaSetById(id);return{exercise:def.name,value:def.durationSec(rounds,rhythm),mode:5,set:id,setRounds:rounds,setRhythm:rhythm};}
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
  if(c)return c.kind;const d=builtinDef(name);return d?d.kind:0;}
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
    {name:c.name,figureId:c.figureId||'generico',kind:c.kind,custom:true,section:c.section});});
  D.YOGA_SETS.forEach(s=>names.set(norm(s.name),{name:s.name,figureId:'perro-boca-abajo',kind:3,custom:false,setId:s.id}));
  return [...names.values()];}
function segMode(seg,w){
  if(seg.set&&yogaSetById(seg.set))return 5;
  if(seg.mode>=1&&seg.mode<=4)return seg.mode;
  if(seg.mode===5)return 4;
  if(w&&w.type===2)return 4;
  if(w&&w.dist)return 2;
  return 1;}
function segDurationApprox(seg,w){
  const m=segMode(seg,w);
  if(m===2)return Math.round((seg.value||0)*30/100);
  if(m===3)return Math.max(1,seg.tempoReps||1)*((seg.tempoDown||0)+(seg.tempoHoldDown||0)+(seg.tempoUp||0)+(seg.tempoHoldUp||0));
  if(m===4)return (seg.value||0)*(((seg.yogaSides===1)||(seg.yogaSides===undefined&&yogaTwoSides(seg.exercise)))?2:1);
  if(m===5){const def=yogaSetById(seg.set);return def?def.durationSec(seg.setRounds||def.defaultRounds,seg.setRhythm||def.defaultRhythmSec):seg.value||0;}
  return seg.value||0;}
function planSteps(w){
  const steps=[];const transition=w.transition??5;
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
      }else if(mode===4){
        const sides=seg.yogaSides===1?[0,1]:seg.yogaSides===2?[0]:seg.yogaSides===3?[1]:
          (seg.yogaSides===0?[-1]:(yogaTwoSides(seg.exercise)?[0,1]:[-1]));
        sides.forEach((side,k)=>row.push({...base,exercise:seg.exercise,seconds:seg.value||0,side,
          sideText:side===0?'lado derecho':side===1?'lado izquierdo':'',breath:'CYCLE',
          transitionAfter:k<sides.length-1}));
      }else{
        row.push({...base,exercise:seg.exercise,seconds:segDurationApprox(seg,w),
          meters:mode===2?seg.value||0:0,
          tempoDown:seg.tempoDown||0,tempoHoldDown:seg.tempoHoldDown||0,tempoUp:seg.tempoUp||0,
          tempoHoldUp:seg.tempoHoldUp||0,tempoReps:Math.max(1,seg.tempoReps||1),tempoBeepMs:seg.tempoBeepMs||1000});
      }
      if(row.length&&(mode===4||mode===5)&&zi<zone.length-1)row[row.length-1].transitionAfter=true;
      out.push(...row);});
    if(out.length&&!isLast&&(out[out.length-1].mode===4||out[out.length-1].mode===5))
      out[out.length-1].transitionAfter=true;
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
  if(m===5){const def=yogaSetById(seg.set);return 'secuencia · '+(seg.setRounds||def.defaultRounds)+' vueltas · ritmo '+(seg.setRhythm||def.defaultRhythmSec)+' s · '+fmtClock(segDurationApprox(seg,w));}
  return fmtClock(seg.value||0);}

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
  return normalizeState({workouts:exampleWorkouts(),custom:[],settings:{voice:true,beeps:true,wake:true}});
}
function normalizeState(s){
  s.workouts=(s.workouts||[]).map(w=>({start:[],segments:[],end:[],rounds:1,section:1,type:0,...w,
    id:w.id||w.syncId||uid()}));
  s.custom=s.custom||[];s.settings={voice:true,beeps:true,wake:true,...(s.settings||{})};
  return s;}
function save(){try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch(e){toast('No se pudo guardar en este iPhone.');}}

// ---------- muñecos canvas ----------
const JOINTS=['head','neck','hip','shL','elL','haL','shR','elR','haR','kneeL','footL','kneeR','footR'];
const BONES=[['neck','hip'],['neck','shL'],['shL','elL'],['elL','haL'],['neck','shR'],['shR','elR'],['elR','haR'],
['hip','kneeL'],['kneeL','footL'],['hip','kneeR'],['kneeR','footR']];
function poseAt(figureId,t){
  const p=POSES[figureId]||POSES.generico;if(!p)return null;
  const n=p.frames.length,pos=((t%1)+1)%1*n,i=Math.floor(pos)%n,j=(i+1)%n,k=pos-Math.floor(pos);
  const a=p.frames[i],b=p.frames[j],pts={};
  JOINTS.forEach((name,idx)=>{pts[name]=[a[idx]+(b[idx]-a[idx])*k,a[13+idx]+(b[13+idx]-a[13+idx])*k];});
  return{pts,scene:p.scene};}
function periodFor(figureId,kind){
  if(kind===3)return 10000;
  return D.PERIODS[figureId]||2000;}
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
    drawFigure(c,c.dataset.figure,parseFloat(c.dataset.t||'0.3'),c.dataset.color||'#2ECC71'));}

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
function render(){
  stopSessionLoops();
  if(view.name==='home')renderHome();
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
     <canvas data-figure="${s.figure}" data-color="${s.color}" data-t="0.3"></canvas>
     <span><span class="name" style="color:${s.color}">${s.name.toUpperCase()}</span>
     <div class="desc">${s.desc}</div><div class="count">${counts[s.id]} favorito${counts[s.id]===1?'':'s'}</div></span>
     <span class="chev">›</span></button>`).join('')}
   <p class="muted small" style="text-align:center">GetReady iPhone v${VERSION} · tus datos se guardan en este iPhone</p>`;
  $('#btn-settings').onclick=()=>{view={name:'settings'};render();};
  document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{view={name:'section',section:+b.dataset.section};render();});}
function renderSection(section){
  const s=D.SECTIONS[section];
  const favs=state.workouts.filter(w=>w.section===section);
  $('#app').innerHTML=`
   <div class="topbar"><button class="icon-btn" id="back" aria-label="Volver">‹</button>
   <h2 style="color:${s.color}">${s.name}</h2></div>
   <p class="subtitle">Solo favoritos de esta sección</p>
   ${favs.length?favs.map(w=>`<div class="card fav">
      <canvas data-figure="${figureIdForName(firstExercise(w))}" data-color="${s.color}" data-t="0.3"></canvas>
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
   <button class="menu-item" id="m-dup">Duplicar</button>
   ${D.SECTIONS.filter(s=>s.id!==w.section).map(s=>`<button class="menu-item" data-move="${s.id}">Mover a ${s.name}</button>`).join('')}
   <button class="menu-item danger" id="m-del">Borrar favorito</button>`);
  $('#m-play').onclick=()=>{closeModal();startSession(w);};
  $('#m-edit').onclick=()=>{closeModal();openEditor(structuredClone(w),false);};
  $('#m-dup').onclick=()=>{const c=structuredClone(w);c.id=uid();c.syncId=uid();c.name=w.name+' copia';c.updatedAt=Date.now();
    state.workouts.push(c);save();closeModal();render();toast('Favorito duplicado.');};
  document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{w.section=+b.dataset.move;w.updatedAt=Date.now();
    save();closeModal();view={name:'section',section:w.section};render();toast('Movido a '+D.SECTIONS[w.section].name+'.');});
  $('#m-del').onclick=()=>{const idx=state.workouts.indexOf(w);state.workouts.splice(idx,1);save();closeModal();render();
    toast('Favorito borrado.','DESHACER',()=>{state.workouts.splice(idx,0,w);save();render();});};}
function openEditor(w,isNew){editor={workout:w,isNew};view={name:'editor'};render();}
const ZONES=[{key:'start',name:'INICIO',note:'no se repite'},{key:'segments',name:'PRINCIPAL',note:''},
 {key:'end',name:'FINAL',note:'no se repite'}];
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
   ${ZONES.map((z,zi)=>`<div class="zone" style="border-color:${zi===1?s.color:'var(--line)'}">
     <div class="zone-head"><span class="zname" style="color:${zi===1?s.color:'var(--text)'}">${z.name}${zi===1?' ×'+w.rounds:''}</span>
     <span class="znote">${z.note}</span></div>
     ${(w[z.key]||[]).map((seg,i)=>`<div class="seg">
       <canvas data-figure="${figureIdForName(seg.exercise)}" data-color="${KIND_COLOR[kindForName(seg.exercise)]}" data-t="0.3"></canvas>
       <button class="grow" data-seg="${z.key}:${i}" style="text-align:left">
         <div class="title">${esc(seg.exercise)}</div><div class="val">${esc(segLabel(seg,w))}</div></button>
       ${(isYogaPose(seg.exercise)||seg.set)?`<button class="icon-btn small" data-guide="${esc(seg.set?seg.exercise:seg.exercise)}" aria-label="Guía">i</button>`:''}
       <button class="icon-btn small" data-up="${z.key}:${i}" aria-label="Subir">↑</button>
       <button class="icon-btn small" data-down="${z.key}:${i}" aria-label="Bajar">↓</button>
       <button class="icon-btn small" data-del="${z.key}:${i}" aria-label="Quitar">✕</button>
     </div>`).join('')||'<p class="muted small" style="margin:4px 2px 10px">Vacío (opcional).</p>'}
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
  $('#back').onclick=()=>{view={name:'section',section:w.section};render();};
  $('#w-name').onchange=syncFields;
  $('#w-section').onchange=e=>{syncFields();w.section=+e.target.value;
    w.type=w.section===3?2:w.section===2&&!(w.segments||[]).length?1:0;renderEditor();paintFigures();};
  $('#rounds-minus').onclick=()=>{syncFields();w.rounds=clamp(w.rounds-1,1,99);renderEditor();paintFigures();};
  $('#rounds-plus').onclick=()=>{syncFields();w.rounds=clamp(w.rounds+1,1,99);renderEditor();paintFigures();};
  document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{syncFields();openSelector(b.dataset.add);});
  document.querySelectorAll('[data-seg]').forEach(b=>b.onclick=()=>{syncFields();
    const [zone,i]=b.dataset.seg.split(':');openSegmentEditor(zone,+i);});
  document.querySelectorAll('[data-guide]').forEach(b=>b.onclick=()=>openGuide(b.dataset.guide));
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
  const idx=state.workouts.findIndex(x=>x.id===w.id);
  if(idx>=0)state.workouts[idx]=structuredClone(w);else state.workouts.push(structuredClone(w));
  editor.isNew=false;save();}
function openSelector(zone){
  const w=editor.workout,current=w.section;
  const items=allExercises().map(e=>({...e,sections:exerciseSections(e.name,e.kind,e.section)}));
  items.forEach(e=>e.rank=selectorRank(e.sections,current));
  const ordered=[...items].sort((a,b)=>a.rank-b.rank); // estable: conserva orden de catálogo
  const itemHtml=e=>`<button class="sel-item" data-pick="${esc(e.name)}">
    <canvas data-figure="${e.figureId}" data-color="${KIND_COLOR[e.kind]}" data-t="0.3"></canvas>
    <span class="grow"><b>${esc(e.name)}</b>${e.setId?'<div class="muted small">Secuencia de yoga</div>':''}</span>
    ${e.rank===2?`<span class="tag" style="background:${D.SECTIONS[e.sections[0]].color}">${D.SECTIONS[e.sections[0]].name}</span>`:''}
    </button>`;
  openModal(`<div class="close-row"><h3>Añadir ejercicio</h3><button class="icon-btn small" data-close>✕</button></div>
   <p class="muted small">Desde ${D.SECTIONS[current].name}: primero los de tu sección; también puedes añadir de otras.</p>
   <div class="field"><input type="search" id="sel-search" placeholder="Buscar ejercicio…"></div>
   <div id="sel-list"></div>
   <button class="secondary" id="sel-create">+ Crear ejercicio propio</button>`);
  const draw=q=>{
    const list=ordered.filter(e=>norm(e.name).includes(norm(q)));
    const here=list.filter(e=>e.rank<2),other=list.filter(e=>e.rank===2);
    $('#sel-list').innerHTML=
      (here.length?`<div class="sel-group" style="color:${D.SECTIONS[current].color}">${D.SECTIONS[current].name.toUpperCase()}</div>`+here.map(itemHtml).join(''):'')+
      (other.length?`<div class="sel-group muted">OTRAS SECCIONES</div>`+other.map(itemHtml).join(''):'')+
      (!list.length?'<p class="muted">Sin resultados.</p>':'');
    paintFigures($('#sel-list'));
    document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>addSegment(zone,b.dataset.pick));};
  draw('');
  $('#sel-search').oninput=e=>draw(e.target.value);
  $('#sel-create').onclick=()=>openCreateExercise(zone);}
function defaultSegmentFor(name,section){
  const set=yogaSetByName(name);
  if(set)return segYogaSet(set.id,set.defaultRounds,set.defaultRhythmSec);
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
   <button class="primary" id="c-save" style="background:var(--green)">CREAR Y AÑADIR</button>`);
  const preview=()=>drawFigure($('#c-preview'),$('#c-figure').value,0.3,KIND_COLOR[+$('#c-kind').value]);
  $('#c-figure').onchange=preview;$('#c-kind').onchange=preview;preview();
  $('#c-save').onclick=()=>{
    const name=$('#c-name').value.trim();if(!name){toast('Ponle un nombre.');return;}
    if(builtinDef(name)||yogaSetByName(name)){toast('Ese ejercicio ya existe en el catálogo.');return;}
    state.custom=state.custom.filter(c=>norm(c.name)!==norm(name));
    state.custom.push({name,figureId:$('#c-figure').value,kind:+$('#c-kind').value,
      section:+$('#c-section').value,updatedAt:Date.now()});
    save();addSegment(zone,name);};}
function openSegmentEditor(zone,index){
  const w=editor.workout,seg=w[zone][index];if(!seg)return;
  const mode=segMode(seg,w),set=seg.set?yogaSetById(seg.set):null;
  const canTempo=isTempoSuitable(seg.exercise,kindForName(seg.exercise));
  const canDistance=!set&&!isYogaPose(seg.exercise);
  openModal(`<div class="close-row"><h3>${esc(seg.exercise)}</h3><button class="icon-btn small" data-close>✕</button></div>
   <canvas id="seg-figure" style="width:150px;height:150px;display:block;margin:2px auto"></canvas>
   ${set?`<p class="muted" style="text-align:center">Secuencia de yoga · ${esc(set.subtitle)}</p>
     <div class="row"><div class="field"><label>Vueltas</label><input type="number" id="s-rounds" min="1" max="30" value="${seg.setRounds||set.defaultRounds}"></div>
     <div class="field"><label>Ritmo (s/movimiento)</label><select id="s-rhythm">
       ${[3,4,6,8].map(r=>`<option value="${r}" ${r===(seg.setRhythm||set.defaultRhythmSec)?'selected':''}>${r} · ${{3:'Dinámico',4:'Fluido',6:'Suave',8:'Muy suave'}[r]}</option>`).join('')}
     </select></div></div>
     <button class="secondary" id="s-guide">i Guía de la secuencia</button>`
   :`<div class="field"><label>Modo</label><select id="s-mode">
       <option value="1" ${mode===1?'selected':''}>Tiempo</option>
       ${canDistance?`<option value="2" ${mode===2?'selected':''}>Distancia GPS</option>`:''}
       ${canTempo?`<option value="3" ${mode===3?'selected':''}>Metrónomo (tempo)</option>`:''}
       ${isYogaPose(seg.exercise)?`<option value="4" ${mode===4?'selected':''}>Postura de yoga</option>`:''}
     </select></div>
     <div id="s-fields"></div>
     ${isYogaPose(seg.exercise)?'<button class="secondary" id="s-guide">i Guía de entrada</button>':''}`}
   <div class="field"><label>Mover a zona</label><select id="s-zone">
     ${ZONES.map(z=>`<option value="${z.key}" ${z.key===zone?'selected':''}>${z.name}</option>`).join('')}</select></div>
   <button class="primary" id="s-save" style="background:${D.SECTIONS[w.section].color}">GUARDAR BLOQUE</button>`);
  drawFigure($('#seg-figure'),figureIdForName(seg.exercise),0.3,KIND_COLOR[kindForName(seg.exercise)]);
  if($('#s-guide'))$('#s-guide').onclick=()=>openGuide(seg.exercise);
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
    else{box.innerHTML=`<div class="field"><label>${m===4&&yogaTwoSides(seg.exercise)?'Segundos por lado':'Segundos'}</label>
      <input type="number" id="s-value" min="1" max="7200" value="${seg.value||40}"></div>
      ${m===4?`<div class="field"><label>Lados</label><select id="s-sides">
        <option value="-1" ${seg.yogaSides===undefined||seg.yogaSides===-1?'selected':''}>Automático</option>
        <option value="0" ${seg.yogaSides===0?'selected':''}>Sin lado</option>
        <option value="1" ${seg.yogaSides===1?'selected':''}>Ambos lados</option>
        <option value="2" ${seg.yogaSides===2?'selected':''}>Solo derecho</option>
        <option value="3" ${seg.yogaSides===3?'selected':''}>Solo izquierdo</option></select></div>`:''}`;}};
  if(!set){drawFields();$('#s-mode').onchange=drawFields;}
  $('#s-save').onclick=()=>{
    if(set){seg.setRounds=clamp(+$('#s-rounds').value||1,1,30);seg.setRhythm=+$('#s-rhythm').value;
      seg.value=set.durationSec(seg.setRounds,seg.setRhythm);seg.mode=5;}
    else{const m=+$('#s-mode').value;seg.mode=m;
      if(m===3){seg.tempoDown=clamp(+$('#s-down').value||0,0,30);seg.tempoHoldDown=clamp(+$('#s-hd').value||0,0,30);
        seg.tempoUp=clamp(+$('#s-up').value||0,0,30);seg.tempoHoldUp=clamp(+$('#s-hu').value||0,0,30);
        seg.tempoReps=clamp(+$('#s-reps').value||1,1,100);seg.tempoBeepMs=1000;seg.value=segDurationApprox(seg,w);}
      else{seg.value=clamp(+$('#s-value').value||40,1,100000);
        if(m===4&&$('#s-sides'))seg.yogaSides=+$('#s-sides').value;}}
    const target=$('#s-zone').value;
    if(target!==zone){w[zone].splice(index,1);w[target].push(seg);}
    closeModal();renderEditor();paintFigures();};}
function openGuide(name){
  const guide=GUIDES[name]||Object.values(GUIDES).find(g=>norm(g.title)===norm(name));
  if(!guide){toast('Sin guía para '+name+'.');return;}
  const wasRunning=session&&!session.paused;
  if(wasRunning)pauseSession(true);
  openModal(`<div class="close-row"><h3>i ${esc(guide.title)}</h3><button class="icon-btn small" data-close>✕</button></div>
   ${wasRunning?'<p class="muted small">La sesión está en pausa mientras lees la guía.</p>':''}
   <canvas id="guide-figure" style="width:150px;height:150px;display:block;margin:2px auto"></canvas>
   <ol class="guide-steps">${guide.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>
   <div class="card"><b>Alineación</b><p class="muted">${esc(guide.alignment)}</p>
   <b>Salida</b><p class="muted">${esc(guide.exit)}</p>
   <b>Si cuesta</b><p class="muted">${esc(guide.modification)}</p></div>
   <button class="primary" data-close style="background:var(--violet)">${wasRunning?'VOLVER (sigue en pausa)':'CERRAR'}</button>`);
  drawFigure($('#guide-figure'),figureIdForName(name),0.3,'#9D7BFF');}
function openModal(html){
  $('#modal-root').innerHTML=`<div class="modal-back"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=closeModal);
  $('.modal-back').addEventListener('click',e=>{if(e.target.classList.contains('modal-back'))closeModal();});
  paintFigures($('#modal-root'));}
function closeModal(){$('#modal-root').innerHTML='';}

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
    distance:{watchId:null,meters:0,last:null,error:null},finished:false,phaseTotals:{0:0,1:0,2:0}};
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
    (s.mode===2?', '+fmtMeters(s.meters):'');
  if(first||s.phase!==session.lastPhase)speak(phase+'. '+text);
  else speak(text);
  session.lastPhase=s.phase;session.lastWholeSec=null;session.lastTempoKey=null;
  beep(s.phase===2?1046:880,0.14);}
function breathText(s,forVoice=false){
  if(s.breath==='IN')return forVoice?', inhala':'INHALA';
  if(s.breath==='EX')return forVoice?', exhala':'EXHALA';
  if(s.breath==='CE')return forVoice?', centra':'CENTRA';
  if(s.mode===4){const cycle=(session.workout.inhale??4)+(session.workout.exhale??6);
    const pos=stepElapsed()%cycle;return pos<(session.workout.inhale??4)?'INHALA':'EXHALA';}
  return '';}
function renderSession(){
  const w=session.workout,s=currentStep(),sec=D.SECTIONS[w.section];
  const next=session.steps[session.index+1];
  const kind=kindForName(s.exercise),color=s.isTransition?'#A7ADB8':KIND_COLOR[kind];
  const phaseName=['INICIO','PRINCIPAL','FINAL'][s.phase];
  $('#app').innerHTML=`<div class="session">
   <div class="topbar"><h2 style="text-align:left">${esc(w.name)}</h2>
   ${(isYogaPose(s.exercise)||s.setId)?`<button class="icon-btn" id="s-guide" aria-label="Guía">i</button>`:''}</div>
   <div style="font-weight:900;color:${sec.color};letter-spacing:.05em">${phaseName}${s.phase===1&&s.seriesTotal>1?' · SERIE '+s.series+' DE '+s.seriesTotal:''}</div>
   <div class="phase-pills">${['INICIO','PRINCIPAL','FINAL'].map((p,i)=>
     `<span class="pill ${i===s.phase?'active':''}" style="${i===s.phase?'background:'+sec.color:''}">${p}</span>`).join('')}</div>
   <div class="ring-wrap">
     <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="none" stroke="#24262e" stroke-width="6"/>
     <circle id="ring" cx="50" cy="50" r="45" fill="none" stroke="${color}" stroke-width="6"
       stroke-linecap="round" stroke-dasharray="282.7" stroke-dashoffset="0"/></svg>
     <canvas id="session-figure"></canvas></div>
   <div class="breath" id="breath">${esc(breathText(s))}</div>
   <div class="big-name" style="color:${color}">${esc(s.exercise)}</div>
   <div class="muted" id="step-sub">${esc(stepSubtitle(s))}</div>
   <div class="big-time" id="big-time">${s.mode===2?fmtMeters(s.meters):fmtClock(s.seconds)}</div>
   <div class="next" id="next-line">${next?'Siguiente: '+esc(next.exercise)+(next.phase!==s.phase?' · '+['Inicio','Principal','Final'][next.phase]:''):'Último bloque'}</div>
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
  $('#btn-stop').onclick=()=>finishSession(false);
  if($('#btn-complete'))$('#btn-complete').onclick=()=>advanceStep();
  if($('#s-guide'))$('#s-guide').onclick=()=>openGuide(s.setName||s.exercise);
  updateSessionUi();}
function stepSubtitle(s){
  const bits=[];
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
    const fid=figureIdForName(s.exercise),kind=kindForName(s.exercise);
    let t;
    if(s.mode===3)t=tempoState(s,elapsed).t;
    else t=(elapsed*1000/periodFor(fid,kind))%1;
    drawFigure(figure,fid,session.paused?0.3:t,s.isTransition?'#A7ADB8':KIND_COLOR[kind]);}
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
      updateSessionUi();
      if(s.mode===2){if(session.distance.meters>=(s.meters||0)&&s.meters>0)advanceStep();}
      else if(elapsed>=(s.seconds||0))advanceStep();
    }
    rafId=requestAnimationFrame(loop);};
  rafId=requestAnimationFrame(loop);}
function advanceStep(){
  if(!session)return;
  const s=currentStep();
  session.phaseTotals[s.phase]+=Math.min(stepElapsed(),s.seconds||stepElapsed());
  stopGps();session.index++;
  if(session.index>=session.steps.length){finishSession(true);return;}
  session.stepStartedAt=performance.now();session.distance={watchId:null,meters:0,last:null,error:null};
  renderSession();announceStep();}
function pauseSession(silent=false){
  if(!session||session.paused)return;
  session.paused=true;session.pausedAt=performance.now();stopGps();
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
  if(s&&!completed)session.phaseTotals[s.phase]+=Math.min(stepElapsed(),s.seconds||0);
  const w=session.workout,totals={...session.phaseTotals};
  const total=totals[0]+totals[1]+totals[2];
  stopGps();releaseWake();stopSessionLoops();
  try{speechSynthesis.cancel();}catch(e){}
  if(completed){beep(880,0.15);beep(1174,0.2,0.18);speak('Entrenamiento completado');}
  session=null;view={name:'summary'};
  $('#app').innerHTML=`<div class="session">
    <div class="big-name" style="color:${D.SECTIONS[w.section].color}">${completed?'¡COMPLETADO!':'SESIÓN TERMINADA'}</div>
    <p class="subtitle">${esc(w.name)}</p>
    <div class="big-time">${fmtClock(total)}</div>
    <div class="card" style="text-align:left;margin-top:18px">
      <div class="kv"><span>Inicio</span><b>${fmtClock(totals[0])}</b></div>
      <div class="kv"><span>Principal</span><b>${fmtClock(totals[1])}</b></div>
      <div class="kv"><span>Final</span><b>${fmtClock(totals[2])}</b></div>
    </div>
    <button class="primary" id="again" style="background:${D.SECTIONS[w.section].color}">REPETIR</button>
    <button class="secondary" id="home">Volver al inicio</button></div>`;
  $('#again').onclick=()=>startSession(w);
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

// ---------- ajustes / datos ----------
function renderSettings(){
  const st=state.settings;
  $('#app').innerHTML=`
   <div class="topbar"><button class="icon-btn" id="back">‹</button><h2>Ajustes</h2></div>
   <div class="card">
     ${[['voice','Voz en español','Anuncia ejercicio, fase y cambios. Suena tras tocar Empezar.'],
        ['beeps','Pitidos','Cuenta atrás y fases del metrónomo.'],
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
     Los datos viven en este iPhone; no se sincronizan solos con Android ni con el reloj.</p></div>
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
    workouts:state.workouts,custom:state.custom,settings:state.settings};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='getready-iphone-copia.json';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast('Copia exportada. Guárdala en Archivos o iCloud.');}
async function importData(file){
  if(!file)return;
  try{const data=JSON.parse(await file.text());
    const workouts=data.workouts||data.favorites||[];
    if(!Array.isArray(workouts))throw new Error('formato');
    state=normalizeState({workouts,custom:data.custom||[],settings:data.settings||state.settings});
    save();renderSettings();toast('Copia importada: '+workouts.length+' favoritos.');
  }catch(e){toast('Ese archivo no es una copia válida de GetReady.');}}

// ---------- arranque ----------
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){
  window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));}
render();
// Expuesto para pruebas automáticas locales.
window.__GETREADY_TEST__={planSteps,totalDuration,exerciseSections,selectorRank,allExercises,
  exampleWorkouts,fmtClock,VERSION,getState:()=>state};
