// =====================================================================
// Étirements proposés à la fin d'une séance de musculation
// ---------------------------------------------------------------------
// Chaque étirement a un temps conseillé (par côté s'il se fait d'un côté
// puis de l'autre). C'est une indication : on peut passer quand on veut.
// Fonctions pures : testées par tests/etirements.test.js.
// =====================================================================

export const ETIREMENTS = {
  'pecs-poteau': { nom: 'Pectoraux au poteau', dessin: 'etir-pecs', duree: 30, cotes: true, conseil: "Avant-bras contre un poteau, coude à hauteur d'épaule. Tourne doucement le buste vers l'extérieur." },
  'epaule-croise': { nom: 'Épaule, bras croisé', dessin: 'etir-epaule', duree: 30, cotes: true, conseil: "Ramène le bras tendu contre la poitrine avec l'autre main. Garde les épaules basses." },
  'triceps-tete': { nom: 'Triceps derrière la tête', dessin: 'etir-triceps', duree: 30, cotes: true, conseil: "Coude vers le plafond, main entre les omoplates. Tire doucement le coude avec l'autre main." },
  'poitrine-dos': { nom: 'Ouverture de la poitrine', dessin: 'etir-poitrine', duree: 30, cotes: false, conseil: 'Doigts croisés dans le dos, bras tendus. Ouvre la poitrine et regarde devant toi.' },
  'dorsaux-appui': { nom: "Dorsaux à l'appui", dessin: 'etir-dorsaux', duree: 30, cotes: false, conseil: 'Mains sur une barre à hauteur des hanches. Recule les fesses, dos plat, tête entre les bras.' },
  'biceps-mur': { nom: 'Biceps au mur', dessin: 'etir-biceps', duree: 30, cotes: true, conseil: "Bras tendu derrière toi, paume contre le mur à hauteur d'épaule. Tourne le buste vers l'extérieur." },
  'haut-dos': { nom: 'Haut du dos, dos rond', dessin: 'etir-haut-dos', duree: 30, cotes: false, conseil: 'Bras tendus devant, mains jointes. Arrondis le dos et pousse les mains loin devant.' },
  enfant: { nom: "Posture de l'enfant", dessin: 'etir-enfant', duree: 45, cotes: false, conseil: 'Assis sur les talons, buste sur les cuisses, bras loin devant. Respire lentement.' },
  'quadri-debout': { nom: 'Quadriceps debout', dessin: 'etir-quadri', duree: 30, cotes: true, conseil: 'Talon vers la fesse, genoux serrés, bassin légèrement en avant. Tiens un appui si besoin.' },
  'ischios-banc': { nom: 'Ischios sur un banc', dessin: 'etir-ischios', duree: 30, cotes: true, conseil: 'Talon sur le banc, jambe tendue. Penche-toi dos plat vers le pied, sans forcer.' },
  'genou-poitrine': { nom: 'Fessiers, genou poitrine', dessin: 'etir-fessiers', duree: 30, cotes: true, conseil: "Allongé sur le dos, ramène un genou vers la poitrine. L'autre jambe reste au sol." },
  'mollets-mur': { nom: 'Mollets au mur', dessin: 'etir-mollets', duree: 30, cotes: true, conseil: 'Mains au mur, jambe arrière tendue, talon bien au sol.' },
  'fente-basse': { nom: 'Avant de la hanche', dessin: 'etir-psoas', duree: 30, cotes: true, conseil: 'Fente, genou arrière au sol, buste droit. Avance doucement le bassin.' },
};

// Étirements de chaque groupe d'exercices, du plus utile au moins utile.
const PAR_GROUPE = {
  Pecs: ['pecs-poteau', 'poitrine-dos'],
  'Épaules': ['epaule-croise', 'poitrine-dos'],
  Triceps: ['triceps-tete'],
  Dos: ['dorsaux-appui', 'haut-dos', 'enfant'],
  Biceps: ['biceps-mur'],
  'Quadriceps et fessiers': ['quadri-debout', 'fente-basse', 'genou-poitrine'],
  'Ischios et fessiers': ['ischios-banc', 'genou-poitrine'],
  'Mollets et tibias': ['mollets-mur'],
  Gainage: ['enfant'],
  'Haltérophilie': ['quadri-debout', 'dorsaux-appui'],
};

/**
 * Étirements à proposer d'après les groupes travaillés (dans l'ordre de la séance) :
 * le premier étirement de chaque groupe, puis les suivants, sans doublon, 5 au plus.
 */
export function etirementsPour(groupes, max = 5) {
  const listes = [...new Set(groupes)].map((g) => PAR_GROUPE[g] || []);
  const choix = [];
  for (let rang = 0; rang < 3; rang++) {
    for (const l of listes) if (l[rang] && !choix.includes(l[rang])) choix.push(l[rang]);
  }
  return choix.slice(0, max);
}

/** Temps conseillé lisible : « 30 s », « 30 s · chaque côté ». */
export const dureeTexte = (id) => `${ETIREMENTS[id].duree} s${ETIREMENTS[id].cotes ? ' · chaque côté' : ''}`;

/** Durée totale en minutes (arrondie), avec 10 s pour changer de position. */
export function minutes(ids) {
  const s = ids.reduce((t, id) => t + ETIREMENTS[id].duree * (ETIREMENTS[id].cotes ? 2 : 1) + 10, 0);
  return Math.max(1, Math.round(s / 60));
}
