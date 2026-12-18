// =========================================================
// TESTS DES BARÈMES (frais.js)
// Règle MTO du 17/12/2026 : chaque million de FCFA coûte 150 DH,
// le reste suit le barème normal.
// =========================================================

import { describe, it, expect } from 'vitest';
import { fraisBareme } from './frais.js';
import { BAREME_SERVICE_MTO, BAREME_MIXX_BY_YAS } from '../config/tarifs.js';

// Frais de service MTO pour un montant envoyé en XOF (1 DH = 60 XOF) :
// la tranche se lit en XOF, les frais (fixes ou %) sont en DH.
const serviceMTO = (xof) =>
  fraisBareme(xof, BAREME_SERVICE_MTO, true, xof / 60).toDecimalPlaces(2).toNumber();

describe('MTO : frais de service au-delà de 1 000 000 FCFA', () => {
  it.each([
    // exemples du client
    [1100000, 190],  // 150 + 40 (100 000)
    [1200000, 200],  // 150 + 50 (200 000)
    [1500000, 250],  // 150 + 100 (500 000)
    [2000000, 300],  // 150 + 150
    // limites
    [1000000, 150],  // un million pile : une seule fois 150
    [600000, 100],   // seuil à 600 000 (17/12/2026)
    [600001, 150],
    [700000, 150],
    [2500000, 400],  // 150 + 150 + 100 (500 000)
    [3000000, 450],  // 3 × 150
    [1050000, 170],  // 150 + 20 (50 000)
  ])('%i FCFA → %f DH', (xof, attendu) => {
    expect(serviceMTO(xof)).toBe(attendu);
  });

  it('reste dans la tranche à 5 % : 5 % du RESTE seulement (1 010 000 FCFA)', () => {
    // 150 DH + 5 % de 10 000 FCFA (166,67 DH) = 150 + 8,33
    expect(serviceMTO(1010000)).toBe(158.33);
  });

  it('les montants sous le million ne changent pas', () => {
    expect(serviceMTO(6000)).toBe(5);       // 5 % de 100 DH
    expect(serviceMTO(15001)).toBe(20);
    expect(serviceMTO(60000)).toBe(40);
    expect(serviceMTO(600000)).toBe(100);
  });
});

describe('Mixx by Yas (Togo) : le cycle existant ne change pas', () => {
  it.each([
    [1000000, 5100], [1000001, 5150], [1500000, 9300], [2000000, 10200],
  ])('%i XOF → %i XOF', (xof, attendu) => {
    expect(fraisBareme(xof, BAREME_MIXX_BY_YAS, true).toNumber()).toBe(attendu);
  });
});