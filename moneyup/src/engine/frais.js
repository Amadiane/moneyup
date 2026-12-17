// =========================================================
// CALCUL D'UN FRAIS (pourcentage ou barème)
// =========================================================

import { Decimal } from './conversion.js';

/**
 * Frais selon un barème à tranches.
 *
 * Chaque tranche : { jusqua, frais, pourcentage? }
 *   - "jusqua" est inclusif : 500 -> 1re tranche, 501 -> 2e tranche.
 *     La DERNIÈRE tranche peut avoir jusqua: null = « et plus ».
 *   - frais fixe (ex. 20 DH), ou pourcentage: true (ex. 5 %).
 *
 * mesure : le montant qui sert à CHOISIR la tranche
 * base   : le montant sur lequel on calcule un pourcentage
 *   Mixx by Yas : mesure = base = montant converti (XOF), frais fixes en XOF
 *   MTO         : mesure = montant en XOF, base = montant en DH, frais en DH
 *
 * cycle = true : au-delà du dernier plafond, le montant est découpé en
 * blocs de ce plafond. Chaque bloc complet coûte les frais de la dernière
 * tranche, et le reste suit le barème normalement.
 *   Mixx by Yas (plafond 1 000 000 XOF, 5 100 XOF) :
 *     1 500 000 -> 5 100 + frais de 500 000 (4 200) = 9 300
 *   MTO (plafond 1 000 000 XOF, 150 DH) — demande du 17/12/2026 :
 *     1 100 000 -> 150 + frais de 100 000 (40)  = 190 DH
 *     2 000 000 -> 150 + 150                     = 300 DH
 *
 * Renvoie null si le montant n'est couvert par aucune tranche
 * ou si la tranche n'a pas de frais confirmé.
 */
export function fraisBareme(mesure, bareme, cycle = false, base = mesure) {
  let reste = new Decimal(mesure);
  if (reste.lte(0)) return new Decimal(0);

  const derniere = bareme[bareme.length - 1];
  const ouverte = derniere.jusqua === null || derniere.jusqua === undefined;
  let total = new Decimal(0);
  // Part de la base qui correspond au reste (utile pour une tranche en %) :
  // au départ, tout le montant.
  let baseReste = new Decimal(base);

  if (!ouverte && reste.gt(derniere.jusqua)) {
    if (!cycle || derniere.frais == null || derniere.pourcentage) return null;
    const plafond = new Decimal(derniere.jusqua);
    const blocs = reste.dividedToIntegerBy(plafond);
    total = total.plus(blocs.times(derniere.frais));
    const nouveauReste = reste.minus(blocs.times(plafond));
    if (nouveauReste.isZero()) return total;
    // Un pourcentage sur le reste se calcule sur la part du reste seulement
    // (ex. MTO, 1 010 000 XOF : 5 % des 10 000 XOF restants, pas du total).
    baseReste = baseReste.times(nouveauReste).dividedBy(reste);
    reste = nouveauReste;
  }

  const tranche = bareme.find((t) => t.jusqua === null || t.jusqua === undefined || reste.lte(t.jusqua));
  if (!tranche || tranche.frais == null) return null;
  const montant = tranche.pourcentage
    ? baseReste.times(tranche.frais).dividedBy(100)
    : new Decimal(tranche.frais);
  return total.plus(montant);
}

/**
 * Montant d'un frais de la config appliqué à une base.
 * mesure : montant qui choisit la tranche d'un barème (par défaut = base)
 * Renvoie un Decimal, ou null si le frais ne peut pas être calculé.
 */
export function montantFrais(frais, base, mesure = base) {
  if (frais.type === 'pourcentage') {
    return new Decimal(base).times(frais.valeur).dividedBy(100);
  }
  if (frais.type === 'bareme') {
    return fraisBareme(mesure, frais.bareme, frais.cycle, base);
  }
  throw new Error(`Type de frais inconnu : ${frais.type}`);
}