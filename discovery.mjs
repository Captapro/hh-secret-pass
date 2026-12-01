// Voluntary preference choices. They never affect prize selection or eligibility.
export const QUESTIONS=Object.freeze([
 {id:'source',title:'¿CÓMO NOS CONOCISTE?',kicker:'TU PRIMER CONTACTO',choices:[['social','Redes sociales','Instagram o TikTok','phone'],['friends','Me lo recomendaron','Un amigo, pareja o conocido','people'],['search','Lo busqué en internet','Google o Maps','pin'],['regular','Ya soy de la casa','Nos conocemos hace tiempo','home']]},
 {id:'visits',title:'¿CUÁNTAS VECES NOS HAS VISITADO?',kicker:'TU HISTORIA CON HH',choices:[['first','Es mi primera vez','Hoy empieza todo','spark'],['few','Entre 2 y 4 veces','Ya nos conocemos','repeat'],['often','Soy habitual','Vuelvo seguido','star'],['returning','Hace tiempo que no venía','Volví a pasar','door']]},
 {id:'addon',title:'¿QUÉ TE GUSTARÍA SUMAR A TU PRÓXIMA VISITA?',kicker:'TU PRÓXIMO EXTRA',choices:[['cocktail','Cócteles y carta','Brindar con algo rico','glass'],['time','Más tiempo','Sin mirar el reloj','clock'],['room','Una habitación superior','Jacuzzi y más espacio','water'],['shop','Sexshop','Un detalle para jugar','gift']]}
]);
export const blankDiscovery=()=>({answers:{},seen:[],remember:false});
export function restoreDiscovery(value){const result=blankDiscovery();if(value?.remember!==true)return result;result.remember=true;for(const q of QUESTIONS){if(q.choices.some(c=>c[0]===value.answers?.[q.id]))result.answers[q.id]=value.answers[q.id];if(value.seen?.includes(q.id))result.seen.push(q.id);}return result;}
export function nextDiscovery(profile,limit=3){return QUESTIONS.slice(0,limit).find(q=>!profile.seen.includes(q.id))||null;}
export function recordDiscovery(profile,id,value){const q=QUESTIONS.find(q=>q.id===id);if(!q||value!==null&&!q.choices.some(c=>c[0]===value))throw new Error('Invalid preference');return {...profile,answers:value===null?{...profile.answers}:{...profile.answers,[id]:value},seen:[...new Set([...profile.seen,id])]};}
export function discoveryLabels(profile){return QUESTIONS.flatMap(q=>{const c=q.choices.find(c=>c[0]===profile.answers[q.id]);return c?[{question:q.kicker,label:c[1]}]:[];});}
