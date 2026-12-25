// Coordonnées relevées sur les annuaires publics. À faire confirmer par L'épi d'or.
export const PHONE_LABEL = '07 07 78 27 28'
export const PHONE_HREF = 'tel:+2250707782728'
export const MAPS_HREF =
  'https://www.google.com/maps/search/?api=1&query=' +
  encodeURIComponent("L'épi d'or Yamoussoukro, RP8G+67C, Yamoussoukro")

// Numéro qui reçoit les commandes, format international sans « + ».
// À confirmer : rien ne prouve encore que ce numéro a WhatsApp.
export const WHATSAPP = '2250707782728'
export const whatsapp = (text) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`
