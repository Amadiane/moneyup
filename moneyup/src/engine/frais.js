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
 * cycle = true (Mixx) : au-delà du dernier plafond, le montant est
 * découpé en blocs de ce plafond, chaque bloc suivant le barème.
 *   1 500 000 -> 1 000 000 (5 100) + 500 000 (4 200) = 9 300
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

  if (!ouverte && reste.gt(derniere.jusqua)) {
    if (!cycle || derniere.frais == null || derniere.pourcentage) return null;
    const plafond = new Decimal(derniere.jusqua);
    const blocs = reste.dividedToIntegerBy(plafond);
    total = total.plus(blocs.times(derniere.frais));
    reste = reste.minus(blocs.times(plafond));
    if (reste.isZero()) return total;
  }

  const tranche = bareme.find((t) => t.jusqua === null || t.jusqua === undefined || reste.lte(t.jusqua));
  if (!tranche || tranche.frais == null) return null;
  const montant = tranche.pourcentage
    ? new Decimal(base).times(tranche.frais).dividedBy(100)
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