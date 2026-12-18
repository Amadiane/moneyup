// =========================================================
// TESTS MTO (fiche tarifaire + précisions du client, 01/12/2026)
// =========================================================

import { describe, it, expect, beforeAll } from 'vitest';
import { chargerConfig } from '../config/index.js';
import { simuler } from './simulateur.js';

let config;
beforeAll(async () => {
  config = await chargerConfig();
});

const sim = (paysId, sens, deviseSaisie, montant, modeFrais = 'deduit', moyenId) =>
  simuler(config, { paysId, sens, deviseSaisie, montant, modeFrais, moyenId });
const frais = (r, id) => [...r.fraisEnvoi, ...r.fraisRecu].find((f) => f.id === id)?.montant;

const PAYS_MTO = ['mali', 'burkina', 'cotedivoire', 'senegal', 'niger', 'benin', 'guineebissau'];

describe('MTO : envoi depuis le Maroc (1 DH = 60 XOF)', () => {
  it('Sénégal, 1 000 DH, frais ajoutés : 60 000 XOF reçus, 1 055 DH à payer (40 DH service + 15 DH opérateur)', () => {
    const r = sim('senegal', 'depuisMaroc', 'MAD', 1000, 'ajoute');
    expect(r.reseau).toBe('mto');
    expect(frais(r, 'service')).toBe(40);      // 60 000 XOF : tranche 50 001 – 100 000
    expect(frais(r, 'operateur')).toBe(900);   // 1,5 % de 60 000 XOF
    expect(r.fraisRecuPayesEnEnvoi).toBe(15);  // 900 XOF = 15 DH
    expect(r.totalAPayer).toBe(1055);
    expect(r.netRecu).toBe(60000);
  });

  it('Sénégal, 1 000 DH, frais déduits : 1 000 DH payés, 56 736 XOF reçus', () => {
    const r = sim('senegal', 'depuisMaroc', 'MAD', 1000, 'deduit');
    expect(r.totalAPayer).toBe(1000);
    expect(r.montantConverti).toBe(57600);     // (1 000 − 40) × 60
    expect(frais(r, 'operateur')).toBe(864);   // 1,5 % de 57 600
    expect(r.netRecu).toBe(56736);
  });

  it('100 DH (6 000 XOF) : 5 % de frais de service = 5 DH', () => {
    const r = sim('senegal', 'depuisMaroc', 'MAD', 100, 'ajoute');
    expect(frais(r, 'service')).toBe(5);
    expect(r.totalAPayer).toBe(106.5);         // 100 + 5 + 1,50 (90 XOF)
  });

  it('minimum 5 000 XOF : 80 DH (4 800 XOF) refusé, 5 000 XOF accepté', () => {
    const refuse = sim('senegal', 'depuisMaroc', 'MAD', 80);
    expect(refuse.ok).toBe(false);
    expect(refuse.code).toBe('MONTANT_SOUS_MINIMUM');
    expect(refuse.message).toContain('5');
    expect(sim('senegal', 'depuisMaroc', 'XOF', 5000).ok).toBe(true);
  });

  it.each([
    [5000, 4.17], [15000, 12.5],               // 5 % du montant en DH
    [15001, 20], [50000, 20],
    [50001, 40], [100000, 40],
    [100001, 50], [200000, 50],
    [200001, 70], [300000, 70],
    [300001, 100], [600000, 100],           // seuil à 600 000 (17/12/2026)
    [600001, 150], [700000, 150], [1000000, 150],
    // au-delà d'un million : 150 DH par million + le reste au barème (17/12/2026)
    [1100000, 190], [1200000, 200], [1500000, 250], [2000000, 300],
    [1010000, 158.33],                         // 150 + 5 % des 10 000 F restants
  ])('barème de service : %i XOF envoyés → %f DH', (xof, attendu) => {
    const r = sim('cotedivoire', 'depuisMaroc', 'XOF', xof, 'ajoute');
    expect(frais(r, 'service')).toBe(attendu);
  });

  // Correction du client (02/12/2026) : Mali = 1 % du montant envoyé
  it('Mali, 1 000 DH, frais ajoutés : opérateur 1 % = 600 XOF (10 DH), 1 050 DH à payer', () => {
    for (const moyen of ['orange', 'wave']) {
      const r = sim('mali', 'depuisMaroc', 'MAD', 1000, 'ajoute', moyen);
      expect(frais(r, 'operateur')).toBe(600);
      expect(r.fraisRecuPayesEnEnvoi).toBe(10);
      expect(r.totalAPayer).toBe(1050);
      expect(r.netRecu).toBe(60000);
    }
  });

  it('le frais opérateur est de 1,5 % avec Orange Money comme avec Wave', () => {
    const orange = sim('burkina', 'depuisMaroc', 'MAD', 1000, 'ajoute', 'orange');
    const wave = sim('burkina', 'depuisMaroc', 'MAD', 1000, 'ajoute', 'wave');
    expect(frais(orange, 'operateur')).toBe(900);
    expect(frais(wave, 'operateur')).toBe(900);
    expect(wave.moyenPaiement).toBe('Wave');
  });

  it('Niger : Wave uniquement (Orange Money ignoré)', () => {
    const r = sim('niger', 'depuisMaroc', 'MAD', 1000, 'deduit', 'orange');
    expect(r.moyenId).toBe('wave');
    expect(r.moyens.map((m) => m.id)).toEqual(['wave']);
  });
});

describe('MTO : réception au Maroc (61,80 XOF = 1 DH)', () => {
  it('Sénégal, 61 800 XOF : 1 000 DH, aucun frais', () => {
    const r = sim('senegal', 'versMaroc', 'XOF', 61800);
    expect(r.netRecu).toBe(1000);
    expect(r.fraisEnvoi).toHaveLength(0);
  });

  it('Mali + Orange Money : 1 % déduit → 990 DH', () => {
    const r = sim('mali', 'versMaroc', 'XOF', 61800, 'deduit', 'orange');
    expect(frais(r, 'operateur')).toBe(618);
    expect(r.netRecu).toBe(990);
  });

  it('Mali + Wave : aucun frais → 1 000 DH', () => {
    const r = sim('mali', 'versMaroc', 'XOF', 61800, 'deduit', 'wave');
    expect(r.fraisEnvoi).toHaveLength(0);
    expect(r.netRecu).toBe(1000);
  });

  it('saisie en DH : 1 000 DH = 61 800 XOF envoyés', () => {
    const r = sim('benin', 'versMaroc', 'MAD', 1000);
    expect(r.montantEnvoye).toBe(61800);
    expect(r.netRecu).toBe(1000);
  });
});

describe('MTO : les 7 pays', () => {
  it.each(PAYS_MTO)('%s : réseau MTO, XOF, les deux sens fonctionnent', (id) => {
    const envoi = sim(id, 'depuisMaroc', 'MAD', 1000, 'ajoute');
    const reception = sim(id, 'versMaroc', 'XOF', 61800);
    expect(envoi.ok && reception.ok).toBe(true);
    expect(envoi.reseau).toBe('mto');
    expect(envoi.deviseRecu).toBe('XOF');
    expect(envoi.totalAPayer).toBe(id === 'mali' ? 1050 : 1055); // Mali : opérateur à 1 %
  });

  it('les pays MoneyUp restent dans le réseau MoneyUp', () => {
    expect(sim('gabon', 'depuisMaroc', 'MAD', 1000).reseau).toBe('moneyup');
  });
});