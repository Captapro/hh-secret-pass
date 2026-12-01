// Voluntary preference choices. They never affect prize selection or eligibility.
export const QUESTIONS=Object.freeze([
 {id:'plan',title:'¿QUÉ PLAN LOS TRAE A HH?',kicker:'ELIGE TU PLAN',choices:[['disconnect','Desconectar','Un momento sin apuro','moon'],['celebrate','Celebrar','Hay algo que brindar','spark'],['spontaneous','Improvisar','El mejor plan aparece','bolt'],['discover','Conocer HH','Nuestra primera vez aquí','door']]},
 {id:'room',title:'¿QUÉ TE GUSTARÍA DESCUBRIR?',kicker:'IMAGINA TU HABITACIÓN',choices:[['jacuzzi','Jacuzzi','Para relajarse','water'],['ambience','Luz y ambiente','La atmósfera importa','light'],['comfort','Comodidad','Descansar a gusto','bed'],['different','Algo distinto','Probar otra habitación','door']]},
 {id:'return',title:'¿QUÉ TE TENTARÍA A VOLVER?',kicker:'TU PRÓXIMO PLAN',choices:[['discount','Un buen descuento','Para la próxima cita','ticket'],['time','Más tiempo','Disfrutar sin apuro','clock'],['room','Otra habitación','Una nueva experiencia','door'],['gift','Una cortesía','Un detalle de bienvenida','gift']]}
]);
export const blankDiscovery=()=>({answers:{},seen:[],remember:false});
export function restoreDiscovery(value){const result=blankDiscovery();if(value?.remember!==true)return result;result.remember=true;for(const q of QUESTIONS){if(q.choices.some(c=>c[0]===value.answers?.[q.id]))result.answers[q.id]=value.answers[q.id];if(value.seen?.includes(q.id))result.seen.push(q.id);}return result;}
export function nextDiscovery(profile,limit=3){return QUESTIONS.slice(0,limit).find(q=>!profile.seen.includes(q.id))||null;}
export function recordDiscovery(profile,id,value){const q=QUESTIONS.find(q=>q.id===id);if(!q||value!==null&&!q.choices.some(c=>c[0]===value))throw new Error('Invalid preference');return {...profile,answers:value===null?{...profile.answers}:{...profile.answers,[id]:value},seen:[...new Set([...profile.seen,id])]};}
export function discoveryLabels(profile){return QUESTIONS.flatMap(q=>{const c=q.choices.find(c=>c[0]===profile.answers[q.id]);return c?[{question:q.kicker,label:c[1]}]:[];});}
