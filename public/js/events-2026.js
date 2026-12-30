/**
 * @file events-2026.js
 * @brief Donnees des Evenements Marquants de 2026 (cylindre Bifrost) et des Cartes Amis 2027 (apres le Snap).
 */

/**
 * @brief Les 8 ouvertures / evenements marquants de 2026 disposes en cylindre 360 degres dans le Bifrost.
 * @type {ReadonlyArray<{id: string, badge: string, title: string, date: string, summary: string, c1: string, c2: string, accent: string, image?: string}>}
 */
export const EVENTS_2026 = Object.freeze([
  Object.freeze({
    id: 'ev-01',
    badge: '2026 · JAN - FEV',
    title: 'Nouveaux Départs & Ambitions',
    date: 'Hiver 2026',
    summary: 'Le lancement des grands chantiers de 2026 : visions claires, premières nuits blanches et fondations solides.',
    c1: '#0C3B5E',
    c2: '#1AD9B5',
    accent: '#39F5C8',
  }),
  Object.freeze({
    id: 'ev-02',
    badge: '2026 · MARS - AVR',
    title: 'Percées Tech & Création',
    date: 'Printemps 2026',
    summary: 'Des prototypes devenus réels, l accélération IA & 3D et les premières victoires partagées avec l équipe.',
    c1: '#1E1654',
    c2: '#32B8FF',
    accent: '#6BE0FF',
  }),
  Object.freeze({
    id: 'ev-03',
    badge: '2026 · MAI - JUIN',
    title: 'Alliances & Moments Forts',
    date: 'Été Naissant 2026',
    summary: 'Rencontres décisives, fous rires mémorables et projets menés côte à côte sans jamais rien lâcher.',
    c1: '#3B1245',
    c2: '#FF8C3B',
    accent: '#FFC46B',
  }),
  Object.freeze({
    id: 'ev-04',
    badge: '2026 · JUIL - AOÛT',
    title: 'Grandes Nuits d Été',
    date: 'Été 2026',
    summary: 'L énergie des grands événements, la musique, les horizons ouverts et le plein d inspiration.',
    c1: '#0D3D38',
    c2: '#6EEB83',
    accent: '#A6FF96',
  }),
  Object.freeze({
    id: 'ev-05',
    badge: '2026 · SEPTEMBRE',
    title: 'Le Passage à l Échelle',
    date: 'Rentrée 2026',
    summary: 'Nouveaux défis relevés, rigueur chirurgicale et montée en puissance sur chaque réalisation.',
    c1: '#1A2456',
    c2: '#8B5CFF',
    accent: '#C09EFF',
  }),
  Object.freeze({
    id: 'ev-06',
    badge: '2026 · OCTOBRE',
    title: 'Épreuves Surmontées',
    date: 'Automne 2026',
    summary: 'Les tempêtes traversées avec sang-froid qui ont forgé le caractère avant le sprint final.',
    c1: '#421424',
    c2: '#F04E68',
    accent: '#FF8A9D',
  }),
  Object.freeze({
    id: 'ev-07',
    badge: '2026 · NOVEMBRE',
    title: 'Sprint & Créations Signature',
    date: 'Fin d Automne 2026',
    summary: 'L assemblage des pièces maîtresses et la préparation du grand passage vers la nouvelle année.',
    c1: '#2E2310',
    c2: '#F5B942',
    accent: '#FFE082',
  }),
  Object.freeze({
    id: 'ev-08',
    badge: '2026 · DÉCEMBRE',
    title: 'Minuit à l Abri -> Cap 2027',
    date: '31 Décembre 2026',
    summary: 'Dernier regard sur 2026 depuis le pont arc-en-ciel avant d atterrir dans l aurore boréale de 2027.',
    c1: '#0A2E4D',
    c2: '#29F0D8',
    accent: '#9EFFF2',
  }),
]);

/**
 * @brief Cartes cadeaux personnalisees apres le Snap (chaque carte est amplifiee par une des 6 Pierres d'Infini).
 * @type {ReadonlyArray<{id: string, recipient: string, stone: string, stoneName: string, stoneColor: string, title: string, message: string}>}
 */
export const FRIENDS_CARDS_2027 = Object.freeze([
  Object.freeze({
    id: 'card-space',
    recipient: 'Le Cercle Proche',
    stone: 'space',
    stoneName: 'Pierre de l Espace',
    stoneColor: '#2998FF',
    title: 'Sans Frontières en 2027',
    message: 'Que chaque porte s ouvre devant toi cette année : voyages, projets ambitieux, liberté totale et zéro limite.',
  }),
  Object.freeze({
    id: 'card-power',
    recipient: 'Les Bâtisseurs',
    stone: 'power',
    stoneName: 'Pierre du Pouvoir',
    stoneColor: '#A845FF',
    title: 'Énergie & Victoires Massives',
    message: 'Une santé de fer, une force tranquille à toute épreuve et des réussites qui parlent d elles-mêmes.',
  }),
  Object.freeze({
    id: 'card-reality',
    recipient: 'Les Créatifs & Rêveurs',
    stone: 'reality',
    stoneName: 'Pierre de la Réalité',
    stoneColor: '#FF2E4C',
    title: 'Du Rêve au Concret',
    message: 'Tout ce qu on a imaginé en 2026 devient réel en 2027 : créations folles, audace et accomplissement.',
  }),
  Object.freeze({
    id: 'card-time',
    recipient: 'Les Amis de Toujours',
    stone: 'time',
    stoneName: 'Pierre du Temps',
    stoneColor: '#1CF06A',
    title: 'Des Moments Inoubliables',
    message: 'Du temps de qualité, de vrais fous rires, la paix du cœur et une amitié qui traverse toutes les années.',
  }),
  Object.freeze({
    id: 'card-mind',
    recipient: 'Les Stratèges',
    stone: 'mind',
    stoneName: 'Pierre de l Esprit',
    stoneColor: '#FFD22E',
    title: 'Clarté, Vision & Prospérité',
    message: 'Les bonnes décisions au bon moment, la sérénité... et surtout les millions en 2027 !',
  }),
  Object.freeze({
    id: 'card-soul',
    recipient: 'La Famille & les Vrais',
    stone: 'soul',
    stoneName: 'Pierre de l Âme',
    stoneColor: '#FF7B1C',
    title: 'Chaleur, Amour & Protection',
    message: 'Que la lumière veille sur toi et sur tous ceux qui te sont chers du 1er janvier au 31 décembre 2027.',
  }),
]);
