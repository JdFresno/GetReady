// Catálogo portado de Model.java (Android móvil 2.1 / reloj 3.3).
// kind: 0 esfuerzo, 1 recuperación, 2 piscina, 3 yoga.
window.GETREADY_DATA = (() => {
const SECTIONS=[
 {id:0,name:'Cardio',color:'#2ECC71',desc:'Correr · andar · piscina',figure:'correr'},
 {id:1,name:'Circuito',color:'#F5A623',desc:'Fuerza y calistenia',figure:'flexiones'},
 {id:2,name:'Metrónomo',color:'#3498DB',desc:'Tempo lento por fases',figure:'sentadillas'},
 {id:3,name:'Yoga',color:'#9D7BFF',desc:'Movilidad y secuencias',figure:'guerrero-1'}];
const BUILTIN=[
['Correr','correr',0],['Andar','andar',1],['Flexiones','flexiones',0],['Dominadas','dominadas',0],
['Abdominales','abdominales',0],['Sentadillas','sentadillas',0],['Plancha','plancha',0],['Burpees','burpees',0],
['Lunges','lunges',0],['Escaladores','escaladores',0],['Remo con mancuerna','remo-mancuerna',0],
['Peso muerto','peso-muerto',0],['Plancha lateral','plancha-lateral',0],['Jumping jacks','jumping-jacks',0],
['Puente de glúteo','puente-gluteo',0],['Fondos en silla','fondos-silla',0],['Curl de bíceps','curl-biceps',0],
['Press de hombros','press-hombros',0],['Elevación de talones','elevacion-talones',0],['Skipping','skipping',0],
['Talones al glúteo','talones-gluteo',0],['Remo invertido','remo-invertido',0],
['Flexiones en pica','flexiones-en-pica',0],['Fondos en paralelas','fondos-en-paralelas',0],
['Sentadilla búlgara','sentadilla-bulgara',0],['Dead bug','dead-bug',0],['Hollow body','hollow-body',0],
['Superman','superman',0],['Elevación de rodillas colgado','elevacion-de-rodillas-colgado',0],
['Flexión escapular','flexion-escapular',0],['Remada boca abajo','remada-boca-abajo',0],['Remo con mochila a una mano','remo-mochila-una-mano',0],['Pop-up','pop-up',0],['Sentadilla dividida','sentadilla-dividida',0],['Peso muerto a una pierna','peso-muerto-una-pierna',0],['Caída a postura de surf','caida-postura-surf',0],['Sentadilla + puntillas','sentadilla-puntillas',0],['Remo inclinado con mochila','remo-inclinado-mochila',0],['Plancha con toques de hombro','plancha-toques-hombro',0],['Zancada atrás alterna','zancada-atras-alterna',0],['Zancada con rotación','zancada-con-rotacion',0],
['Gato-vaca','gato-vaca',3],['Perro boca abajo','perro-boca-abajo',3],['Guerrero I','guerrero-1',3],
['Árbol','arbol',3],['Cobra','cobra',3],['Paloma','paloma',3],['Torsión tumbado','torsion-tumbado',3],
['Niño','nino',3],['Rotación torácica','rotacion-toracica',3],['Cadera 90/90','cadera-90-90',3],['Tobillo contra la pared','tobillo-contra-la-pared',3],['Muñecas en cuadrupedia','munecas-en-cuadrupedia',3],
['Montaña/oración','montana-oracion',3],['Brazos arriba','brazos-arriba',3],
['Pinza','pinza',3],['Media pinza','media-pinza',3],['Zancada baja','zancada-baja',3],
['Plancha alta','plancha-alta',3],['Ocho apoyos','ocho-apoyos',3],['Chaturanga','chaturanga',3],
['Perro boca arriba','perro-boca-arriba',3],['Silla','silla',3],['Inclinación lateral','inclinacion-lateral',3],
['Diosa','diosa',3],['Estrella','estrella',3],['Triángulo','triangulo',3],['Pirámide','piramide',3],
['Zancada lateral','zancada-lateral',3],['Guirnalda','guirnalda',3],
['Braza','braza',2],['Crawl','crawl',2],['Mariposa','mariposa',2],['Espalda','espalda',2],
['Descanso','descanso',1]].map(([name,figureId,kind])=>({name,figureId,kind}));
const YOGA_POSES=['Gato-vaca','Perro boca abajo','Guerrero I','Árbol','Cobra','Paloma','Torsión tumbado','Niño',
'Rotación torácica','Cadera 90/90','Tobillo contra la pared','Muñecas en cuadrupedia',
'Montaña/oración','Brazos arriba','Pinza','Media pinza','Zancada baja','Plancha alta','Ocho apoyos','Chaturanga',
'Perro boca arriba','Silla','Inclinación lateral','Diosa','Estrella','Triángulo','Pirámide','Zancada lateral','Guirnalda'];
const YOGA_TWO_SIDES=['Guerrero I','Árbol','Paloma','Torsión tumbado','Zancada baja','Inclinación lateral','Triángulo','Pirámide','Zancada lateral','Rotación torácica','Tobillo contra la pared'];
const YOGA_SETS=[
 {id:'sol1',name:'Saludo al sol 1',subtitle:'Hatha',defaultRounds:4,defaultRhythmSec:6},
 {id:'sol2',name:'Saludo al sol 2',subtitle:'Surya A',defaultRounds:3,defaultRhythmSec:4},
 {id:'sol3',name:'Saludo al sol 3',subtitle:'Surya B',defaultRounds:2,defaultRhythmSec:4},
 {id:'luna',name:'Saludo a la luna',subtitle:'Chandra',defaultRounds:2,defaultRhythmSec:8}];
// Plantillas de secuencia portadas de Model.setStepTemplates.
// [postura, respiración CE/IN/EX, lado -1/0/1, texto lado, unidades, posición]
function setTemplates(id,round){
 const N=-1,R=0,L=1,RD='lado derecho',LI='lado izquierdo';
 if(id==='sol1'){const odd=round%2===1,leg=odd?R:L;
  return [['Montaña/oración','CE',N,'',1,1],['Brazos arriba','IN',N,'',1,2],['Pinza','EX',N,'',1,3],
  ['Zancada baja','IN',leg,odd?'pierna derecha atrás':'pierna izquierda atrás',1,4],['Plancha alta','CE',N,'',1,5],
  ['Ocho apoyos','EX',N,'',1,6],['Cobra','IN',N,'',1,7],['Perro boca abajo','EX',N,'',1,8],
  ['Zancada baja','IN',leg,odd?'pierna derecha adelante':'pierna izquierda adelante',1,9],['Pinza','EX',N,'',1,10],
  ['Brazos arriba','IN',N,'',1,11],['Montaña/oración','EX',N,'',1,12]];}
 if(id==='sol2')return [['Brazos arriba','IN',N,'',1,1],['Pinza','EX',N,'',1,2],['Media pinza','IN',N,'',1,3],
  ['Chaturanga','EX',N,'',1,4],['Perro boca arriba','IN',N,'',1,5],['Perro boca abajo','EX',N,'',5,6],
  ['Media pinza','IN',N,'',1,7],['Pinza','EX',N,'',1,8],['Brazos arriba','IN',N,'',1,9],['Montaña/oración','EX',N,'',1,10]];
 if(id==='sol3')return [['Silla','IN',N,'',1,1],['Pinza','EX',N,'',1,2],['Media pinza','IN',N,'',1,3],
  ['Chaturanga','EX',N,'',1,4],['Perro boca arriba','IN',N,'',1,5],['Perro boca abajo','EX',N,'',1,6],
  ['Guerrero I','IN',R,RD,1,7],['Chaturanga','EX',N,'',1,8],['Perro boca arriba','IN',N,'',1,9],
  ['Perro boca abajo','EX',N,'',1,10],['Guerrero I','IN',L,LI,1,11],['Chaturanga','EX',N,'',1,12],
  ['Perro boca arriba','IN',N,'',1,13],['Perro boca abajo','EX',N,'',5,14],['Media pinza','IN',N,'',1,15],
  ['Pinza','EX',N,'',1,16],['Silla','IN',N,'',1,17],['Montaña/oración','EX',N,'',1,18]];
 if(id==='luna')return [['Montaña/oración','CE',N,'',1,1],['Inclinación lateral','EX',R,RD,1,2],
  ['Inclinación lateral','EX',L,LI,1,2],['Diosa','EX',N,'',1,3],['Estrella','IN',N,'',1,4],
  ['Triángulo','EX',R,RD,1,5],['Pirámide','EX',R,RD,1,6],['Zancada baja','IN',R,RD,1,7],
  ['Zancada lateral','EX',R,RD,1,8],['Guirnalda','EX',N,'',1,9],['Zancada lateral','IN',L,LI,1,10],
  ['Zancada baja','EX',L,LI,1,11],['Pirámide','EX',L,LI,1,12],['Triángulo','IN',L,LI,1,13],
  ['Estrella','IN',N,'',1,14],['Diosa','EX',N,'',1,15],['Inclinación lateral','EX',L,LI,1,16],
  ['Inclinación lateral','EX',R,RD,1,16],['Montaña/oración','CE',N,'',1,17]];
 return [];}
const CARDIO=['correr','andar','skipping','talones al gluteo','jumping jacks','escaladores','burpees'];
const CARDIO_CIRCUIT=['burpees','escaladores','jumping jacks'];
const POOL=['crawl','braza','mariposa','espalda'];
const TEMPO=['flexiones','dominadas','abdominales','sentadillas','lunges','remo con mancuerna','peso muerto',
'puente de gluteo','fondos en silla','curl de biceps','press de hombros','elevacion de talones','remo invertido',
'flexiones en pica','fondos en paralelas','sentadilla bulgara','elevacion de rodillas colgado','flexion escapular','remada boca abajo',
'remo con mochila a una mano','sentadilla dividida','peso muerto a una pierna','sentadilla + puntillas',
'remo inclinado con mochila','zancada con rotacion'];
const PERIODS={'correr':750,'escaladores':1000,'jumping-jacks':900,'skipping':800,'talones-gluteo':800,
'crawl':2400,'braza':2400,'mariposa':2400,'espalda':2400,'dead-bug':2400,'plancha':3200,'plancha-alta':3200,
'hollow-body':3200,'descanso':3200,'generico':3200,'pop-up':2400,'caida-postura-surf':2400,
'remada-boca-abajo':2400,'peso-muerto-una-pierna':2400,'plancha-toques-hombro':1600};
return {SECTIONS,BUILTIN,YOGA_POSES,YOGA_TWO_SIDES,YOGA_SETS,setTemplates,CARDIO,CARDIO_CIRCUIT,POOL,TEMPO,PERIODS};
})();
