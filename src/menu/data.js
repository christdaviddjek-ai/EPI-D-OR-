// Plats courants en Côte d'Ivoire, à mettre à jour avec la vraie carte de L'épi d'or.
// Pour changer une photo : remplacer public/menu/<id>.webp (portrait, environ 880 x 1080).
// price : en francs CFA, par exemple 3500. Tant qu'il vaut null, aucun prix n'est affiché.
// tint : couleur du décor quand la carte passe au centre (assez foncée pour du texte clair).
export const MENU = [
  {
    id: 'matin', name: 'Le matin',
    dishes: [
      { id: 'complet', name: 'Petit-déjeuner complet', text: 'Boisson chaude, jus, fruits, viennoiserie', tint: '#8f4a1c', price: null },
      { id: 'omelette', name: 'Omelette garnie', text: 'Tomate, oignon, pain grillé', tint: '#0f5f70', price: null },
      { id: 'tartines', name: 'Tartines du fournil', text: 'Baguette, beurre, confiture', tint: '#9a5a00', price: null },
      { id: 'cafe', name: 'Café, thé ou chocolat', text: 'Bien chaud, à toute heure', tint: '#54290f', price: null },
    ],
  },
  {
    id: 'table', name: 'À table',
    dishes: [
      { id: 'attieke', name: 'Poisson braisé', text: 'Avec riz ou attiéké, piment à part', tint: '#b93418', price: null },
      { id: 'poulet', name: 'Poulet braisé', text: 'Avec alloco ou attiéké', tint: '#4c5a10', price: null },
      { id: 'kedjenou', name: 'Kedjenou de poulet', text: "Mijoté à l'étouffée, bien relevé", tint: '#1d6b35', price: null },
      { id: 'foutou', name: 'Foutou, sauce graine', text: 'Foutou banane, viande ou poisson fumé', tint: '#a34508', price: null },
      { id: 'riz', name: 'Riz gras', text: 'Riz à la tomate, légumes, poisson ou poulet', tint: '#a01d1a', price: null },
    ],
  },
  {
    id: 'boire', name: 'À boire',
    dishes: [
      { id: 'bissap', name: 'Bissap', text: "Fleurs d'hibiscus, bien glacé", tint: '#7a0f30', price: null },
      { id: 'gnama', name: 'Gnamankoudji', text: 'Gingembre et citron, ça réveille', tint: '#1a2152', price: null },
      { id: 'tamarin', name: 'Tomi', text: 'Jus de tamarin bien frais', tint: '#97410f', price: null },
      { id: 'eau', name: 'Eau minérale', text: 'Plate ou gazeuse', tint: '#123f55', price: null },
    ],
  },
]

export const ALL = MENU.flatMap((m, group) => m.dishes.map((d) => ({ ...d, group })))
export const formatPrice = (n) => `${n.toLocaleString('fr-FR')} F`
export const cartLines = (cart) => ALL.filter((d) => cart[d.id]).map((d) => `${cart[d.id]} x ${d.name}`)

export function mealText(cart, mode) {
  const lines = cartLines(cart)
  if (!lines.length) return "Bonjour L'épi d'or ! Je voudrais réserver une table. Quand avez-vous de la place ?"
  return [
    "Bonjour L'épi d'or ! Je voudrais commander :",
    '',
    ...lines,
    '',
    mode === 'place' ? 'Sur place' : 'À emporter',
    '',
    'Pouvez-vous me confirmer le prix et le temps de préparation ?',
  ].join('\n')
}
