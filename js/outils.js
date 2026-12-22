// =====================================================================
// Petits outils sans lien avec l'affichage
// ---------------------------------------------------------------------
// Texte, nombres, dates et durées. Aucune dépendance : utilisable partout, tests compris.
// =====================================================================

/** Rend un texte sûr à insérer dans du HTML. */
export function esc(t) {
  return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Nombre à la française, au centième : 42.5 → « 42,5 », 21.25 → « 21,25 ». */
export function nb(x) {
  return String(Math.round(x * 100) / 100).replace('.', ',');
}

/**
 * Lit un nombre tapé au clavier, virgule ou point : « 21,25 » → 21.25.
 * Renvoie null si ce n'est pas un nombre positif (ou zéro).
 */
export function lireNombre(texte) {
  const t = String(texte ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Math.round(Number(t) * 100) / 100;
}

/** Date AAAA-MM-JJ d'un moment (objet Date ou millisecondes), à l'heure du téléphone. */
export function jourDe(moment) {
  const t = new Date(moment);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

/** Date du jour au format AAAA-MM-JJ (heure du téléphone). */
export const aujourdhui = () => jourDe(new Date());

/** « 15/11 ». */
export function dateCourte(iso) {
  const [, m, j] = iso.split('-');
  return `${j}/${m}`;
}

/** « dimanche 15 novembre ». */
export function dateLongue(iso) {
  const [a, m, j] = iso.split('-').map(Number);
  return new Date(a, m - 1, j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Nombre de jours écoulés depuis une date AAAA-MM-JJ. */
export function joursDepuis(iso) {
  const [a, m, j] = iso.split('-').map(Number);
  return Math.round((new Date().setHours(0, 0, 0, 0) - new Date(a, m - 1, j).getTime()) / 86400000);
}

/** « aujourd'hui », « hier », « il y a 4 jours ». */
export function ilYa(iso) {
  const jours = joursDepuis(iso);
  if (jours <= 0) return "aujourd'hui";
  if (jours === 1) return 'hier';
  return `il y a ${jours} jours`;
}

/** Lundi de la semaine en cours, au format AAAA-MM-JJ. */
export function debutSemaine() {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  t.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  return jourDe(t);
}

/** Durée en secondes → « 4:05 ». */
export function mmss(s) {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/** Date AAAA-MM-JJ décalée de `n` jours. */
export function ajouterJours(iso, n) {
  const [a, m, j] = iso.split('-').map(Number);
  return jourDe(new Date(a, m - 1, j + n));
}

/** Identifiant unique pour une séance ou un circuit enregistré : « p » + date + hasard. */
export function identifiant(prefixe) {
  return `${prefixe}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
