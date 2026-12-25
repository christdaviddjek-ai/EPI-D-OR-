// EXEMPLES à remplacer par la vraie carte de L'épi d'or.
// Les cinq métiers viennent de leur page Instagram ; les produits et les options du gâteau sont des propositions.
export const SERVICES = [
  {
    id: 'pain', hour: 8 * 60, name: 'Le pain', bg: '#ecdfc4', light: true,
    line: 'La croûte craque, la mie est encore tiède.',
    items: ['Baguette', 'Pain de campagne', 'Pain complet', 'Pain de mie'],
    ask: "Bonjour L'épi d'or ! Quels pains avez-vous aujourd'hui ?",
  },
  {
    id: 'viennoiserie', hour: 10 * 60, name: 'La viennoiserie', bg: '#f7c53b', light: true,
    line: 'Du beurre, des couches, et des miettes partout.',
    items: ['Croissant', 'Pain au chocolat', 'Brioche', 'Pain viennois'],
    ask: "Bonjour L'épi d'or ! Quelles viennoiseries avez-vous aujourd'hui ?",
  },
  {
    id: 'restaurant', hour: 13 * 60, name: 'Le restaurant', bg: '#c93a1e', light: false,
    line: 'On soulève la cloche. Asseyez-vous.',
    items: ['Petit-déjeuner', 'Déjeuner', 'Dîner'],
    ask: "Bonjour L'épi d'or ! Quel est le menu du jour au restaurant ?",
  },
  {
    id: 'glaces', hour: 16 * 60, name: 'Les glaces', bg: '#a9dcd6', light: true,
    line: "Trois boules, et l'après-midi redevient supportable.",
    items: ['Cornets', 'Coupes', 'Bacs à emporter'],
    ask: "Bonjour L'épi d'or ! Quels parfums de glace avez-vous aujourd'hui ?",
  },
  {
    id: 'patisserie', hour: 17 * 60 + 30, name: 'La pâtisserie', bg: '#f4a7b4', light: true,
    line: "Pour une fête, ou parce que c'est mardi.",
    items: ['Éclair', 'Tartelette', 'Macaron', 'Mille-feuille'],
    ask: "Bonjour L'épi d'or ! Quelles pâtisseries avez-vous aujourd'hui ?",
  },
]
export const CAKE_HOUR = 19 * 60
export const CAKE_BG = '#1c1420'

export const SIZES = [
  { id: 1, label: '1 étage' },
  { id: 2, label: '2 étages' },
  { id: 3, label: '3 étages' },
]
export const FLAVORS = [
  { id: 'vanille', label: 'Vanille', sponge: '#efcf8c', cream: '#fff6e2' },
  { id: 'chocolat', label: 'Chocolat', sponge: '#5a2e18', cream: '#a8683d' },
  { id: 'fraise', label: 'Fraise', sponge: '#f3cf9d', cream: '#ee7f8d' },
  { id: 'coco', label: 'Coco', sponge: '#f6e6c6', cream: '#ffffff' },
  { id: 'passion', label: 'Passion', sponge: '#f0c878', cream: '#f8a51c' },
]
export const ICINGS = [
  { id: 'ivoire', label: 'Ivoire', color: '#fbf0dc' },
  { id: 'rose', label: 'Rose', color: '#f59db0' },
  { id: 'citron', label: 'Citron', color: '#d3e21c' },
  { id: 'ciel', label: 'Bleu ciel', color: '#8cc7ea' },
  { id: 'mangue', label: 'Mangue', color: '#ffa62b' },
  { id: 'cacao', label: 'Cacao', color: '#59301c' },
]
export const DRIPS = [
  { id: 'aucun', label: 'Sans', color: null },
  { id: 'chocolat', label: 'Chocolat', color: '#2c120a' },
  { id: 'caramel', label: 'Caramel', color: '#b8621b' },
  { id: 'fraise', label: 'Fraise', color: '#c4182f' },
]
export const TOPPINGS = [
  { id: 'fruits', label: 'Fruits rouges' },
  { id: 'macarons', label: 'Macarons' },
  { id: 'truffes', label: 'Truffes' },
  { id: 'aucun', label: 'Sans décor' },
]
export const DEFAULT_CAKE = { size: 2, flavor: 'vanille', icing: 'rose', drip: 'chocolat', topping: 'fruits', candles: 3, message: '', date: '' }

const find = (list, id) => list.find((x) => x.id === id)
export function describe(c) {
  return {
    size: find(SIZES, c.size),
    flavor: find(FLAVORS, c.flavor),
    icing: find(ICINGS, c.icing),
    drip: find(DRIPS, c.drip),
    topping: find(TOPPINGS, c.topping),
  }
}

export function orderText(c) {
  const d = describe(c)
  const date = c.date
    ? new Date(c.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
    : 'à voir ensemble'
  return [
    "Bonjour L'épi d'or ! J'ai composé mon gâteau sur votre site :",
    '',
    `Taille : ${d.size.label}`,
    `Parfum : ${d.flavor.label}`,
    `Glaçage : ${d.icing.label}`,
    `Coulis : ${d.drip.label}`,
    `Décor : ${d.topping.label}`,
    `Bougies : ${c.candles || 'aucune'}`,
    `Texte : ${c.message.trim() ? `« ${c.message.trim()} »` : 'aucun'}`,
    `Pour le : ${date}`,
    '',
    'Pouvez-vous me confirmer le prix et la disponibilité ?',
  ].join('\n')
}
