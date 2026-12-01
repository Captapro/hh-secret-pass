// Campaign settings. Edit this file only; the game logic reads from here.
export const CONFIG=Object.freeze({
 // Demo mode shows a "Reiniciar demo" button so the game can be replayed. Set to false before the real launch.
 demo:true,
 // A reservation code is 4-24 letters/digits (hyphens allowed). Adjust to match the real booking id.
 reservationPattern:/^[A-Z0-9][A-Z0-9-]{3,23}$/,
 // Query params that can carry the code from the QR: https://.../?r=ABC123
 reservationParams:['r','reserva','code'],
 validityDays:30,
 // Optional server hooks. Without them the game only limits plays per device.
 // validateUrl: GET `${validateUrl}?code=XXXX` -> {valid:boolean, used?:boolean}
 // claimUrl: POST JSON {reservation,prize,code,attempts,answers,validUntil} when the guest keeps a prize
 validateUrl:null,
 claimUrl:null,
 // Redemption channel for the final button. Use one: digits only for WhatsApp (e.g. '56912345678'), or a booking URL.
 whatsapp:null,
 reserveUrl:null,
 // Sales logic per prize. when: 'visit' = used during the stay, 'next' = on the next reservation.
 // hook = the add-on suggestion shown with the prize.
 redeem:{
  year:{when:'next',hook:'Elige el día de tu primera visita 2027 al reservar.'},
  visit:{when:'next',hook:'Reserva tu próxima cita y súmale tiempo extra o un cóctel.'},
  discount30:{when:'next',hook:'Úsalo en una habitación superior y vive algo distinto.'},
  discount20:{when:'next',hook:'Suma un extra a tu cita y aprovecha más.'},
  discount10:{when:'next',hook:'Suma un extra a tu cita y aprovecha más.'},
  time:{when:'visit',hook:'Pídelo al llegar. Súmale una carta de cócteles y alarga el momento.'},
  sexshop:{when:'visit',hook:'Retíralo en tu visita y descubre más de la selección sexshop.'},
  shirt:{when:'visit',hook:'Retírala en recepción. Combínala con un cóctel de la carta.'},
  cocktails:{when:'visit',hook:'Pídelos en tu visita. Acompáñalos con algo de la carta.'},
  cocktail:{when:'visit',hook:'Pídelo en tu visita. Suma otro y brinden los dos.'},
  drink:{when:'visit',hook:'Pídelo en tu visita. Acompáñalo con algo de la carta.'},
  lanyard:{when:'visit',hook:'Retíralo en recepción durante tu visita.'},
  keychain:{when:'visit',hook:'Retíralo en recepción durante tu visita.'}
 },
 // Personalised upsell line, chosen from the guest's answer to the last question ("qué te gustaría sumar").
 addonHooks:{
  cocktail:'Pide cócteles y carta con tu pase y brinda en grande.',
  time:'Pide tiempo extra al reservar y alarga el momento.',
  room:'Pregunta por una habitación superior con jacuzzi.',
  shop:'Descubre la selección sexshop al llegar.'
 },
 // Loyalty loop shown on every kept prize.
 comeback:'Vuelve a reservar con tu pase y juega otro HH Secret Pass en tu próxima visita.'
});
