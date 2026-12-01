// Game rules. Per-reservation enforcement and prize inventory belong on the server (see config.mjs hooks).
export function newCode(){const a=new Uint8Array(8);(globalThis.crypto||{getRandomValues:x=>x.map(()=>Math.random()*256)}).getRandomValues(a);const c='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return 'HH-'+[...a].map(n=>c[n%c.length]).join('');}
export const MAX_ATTEMPTS=3;
export const PRIZES=Object.freeze([
 {id:'year',title:'UN AÑO DE HH',copy:'Una visita al mes durante 2027.',level:'LA LLAVE MAESTRA'},
 {id:'visit',title:'TU PRÓXIMA CITA GRATIS',copy:'Una visita de cortesía. Condiciones por definir.',level:'CORTESÍA HH'},
 {id:'discount30',title:'30% EN TU PRÓXIMA CITA',copy:'Descuento para tu próxima reserva en HH.',level:'DESCUENTO HH'},
 {id:'discount20',title:'20% EN TU PRÓXIMA CITA',copy:'Descuento para tu próxima reserva en HH.',level:'DESCUENTO HH'},
 {id:'discount10',title:'10% EN TU PRÓXIMA CITA',copy:'Descuento para tu próxima reserva en HH.',level:'DESCUENTO HH'},
 {id:'time',title:'TIEMPO EXTRA',copy:'Minutos adicionales, según disponibilidad.',level:'CORTESÍA HH'},
 {id:'sexshop',title:'UN REGALO DEL SEXSHOP',copy:'Un producto de la selección de cortesías HH.',level:'CORTESÍA HH'},
 {id:'shirt',title:'POLERA HH',copy:'Una polera HH de regalo.',level:'CORTESÍA HH'},
 {id:'cocktails',title:'DOS CÓCTELES DE REGALO',copy:'Dos cócteles de la selección disponible.',level:'CORTESÍA HH'},
 {id:'cocktail',title:'UN CÓCTEL DE REGALO',copy:'Un cóctel de la selección disponible.',level:'CORTESÍA HH'},
 {id:'drink',title:'UN BEBESTIBLE DE REGALO',copy:'Un bebestible de la selección disponible.',level:'CORTESÍA HH'},
 {id:'lanyard',title:'LANYARD HH',copy:'Un lanyard HH de regalo.',level:'CORTESÍA HH'},
 {id:'keychain',title:'LLAVERO HH',copy:'Un llavero HH de regalo.',level:'CORTESÍA HH'},
 {id:'continue',title:'SIGUE PARTICIPANDO',copy:'Este intento no tiene premio. Prueba con otra llave.',level:'SIGUE PARTICIPANDO',noPrize:true}
]);
export const RARITY=Object.freeze({year:'legendary',visit:'epic',discount30:'epic',discount20:'rare',time:'rare',sexshop:'rare',cocktails:'rare'});
export const rarityOf=id=>RARITY[id]||'common';
export const initialState=()=>({version:1,attempts:0,status:'ready',prizeId:null,history:[],code:null});
export function restoreState(value){
 if(!value||value.version!==1||!Number.isInteger(value.attempts)||value.attempts<0||value.attempts>3||!['ready','offered','accepted'].includes(value.status)||!Array.isArray(value.history)||value.history.length!==value.attempts)return initialState();
 if(value.history.some(id=>!PRIZES.some(p=>p.id===id)))return initialState();
 const prize=PRIZES.find(p=>p.id===value.prizeId);
 if(value.status==='ready'&&(value.prizeId!==null||value.attempts>=3))return initialState();
 if(value.status!=='ready'&&(!prize||value.attempts<1||value.history.at(-1)!==prize.id))return initialState();
 if(value.status==='accepted'&&(prize.noPrize||typeof value.code!=='string'||!/^HH-(?:DEMO-)?[A-Z0-9]{8}$/.test(value.code)))return initialState();
 if(value.attempts===3&&value.status!=='accepted')return initialState();
 if(value.history[2]==='continue')return initialState();
 return {version:1,attempts:value.attempts,status:value.status,prizeId:value.prizeId,history:[...value.history],code:value.status==='accepted'?value.code:null};
}
export function prizeFor(state){return PRIZES.find(p=>p.id===state.prizeId)||null;}
function assertReady(state){if(state.status!=='ready'||state.attempts>=MAX_ATTEMPTS)throw new Error('No quedan intentos disponibles.');}
export function draw(state,random=Math.random,makeCode=newCode){
 assertReady(state);
 // Equal likelihood is only for visual demo exploration; no live campaign odds are configured.
 const final=state.attempts+1===MAX_ATTEMPTS;
 const pool=PRIZES.filter(p=>(!final||!p.noPrize)&&!state.history.includes(p.id));
 const n=Number(random());if(!Number.isFinite(n)||n<0||n>=1)throw new Error('Invalid random value');
 const prize=pool[Math.floor(n*pool.length)];
 return {version:1,attempts:state.attempts+1,status:final?'accepted':'offered',prizeId:prize.id,history:[...state.history,prize.id],code:final?makeCode():null};
}
export function accept(state,makeCode=newCode){
 if(state.status!=='offered'||!prizeFor(state)||prizeFor(state).noPrize)throw new Error('Este resultado no se puede confirmar.');
 return {...state,status:'accepted',history:[...state.history],code:makeCode()};
}
export function retry(state){
 if(state.status!=='offered'||state.attempts>=MAX_ATTEMPTS)throw new Error('El juego ya terminó.');
 return {...state,status:'ready',prizeId:null,code:null,history:[...state.history]};
}

// Preview only outcomes that can still be drawn; never imply an upgrade is guaranteed.
export function previewPrizes(state,preference=null){
 if(state.status!=='offered')return [];
 const preferred={cocktail:'cocktail',drink:'drink',gift:'shirt',discount:'discount20'}[preference];
 const ids=['year',preferred,'shirt','discount20','visit','sexshop','cocktails','time','keychain','lanyard','drink','discount30','discount10','cocktail'].filter(Boolean);
 return [...new Set(ids)].filter(id=>!state.history.includes(id)).slice(0,3).map(id=>PRIZES.find(p=>p.id===id));
}
