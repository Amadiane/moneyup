// =========================================================
// TESTS : ajout d'un pays depuis l'admin (exemple : Madagascar)
// =========================================================

import { describe, it, expect, beforeAll } from 'vitest';
import { identifiant, identifiantLibre, lireMoyens, creerPays, nomsDesPays } from './nouveauPays.js';
import { chargerConfig } from '../config/index.js';
import { verifierDonnees } from '../config/verification.js';
import { simuler } from '../engine/simulateur.js';
import { cheminDrapeau } from '../config/drapeaux.js';

let config;
beforeAll(async () => {
  config = await chargerConfig();
});

const formMadagascar = {
  nom: 'Madagascar', iso: 'mg', reseau: 'moneyup', devise: 'MGA',
  modele: 'simple', moyens: 'MVola, Orange Money, Airtel Money', uniteTaux: 'MAD',
};

describe('Outils', () => {
  it('identifiant sans accent ni espace', () => {
    expect(identifiant("Côte d'Ivoire")).toBe('cotedivoire');
    expect(identifiant('Guinée-Bissau')).toBe('guineebissau');
  });

  it('identifiant libre si le nom existe déjà', () => {
    expect(identifiantLibre('Gabon', [{ id: 'gabon' }])).toBe('gabon2');
    expect(identifiantLibre('Madagascar', [{ id: 'gabon' }])).toBe('madagascar');
  });

  it('réseaux mobiles : virgules, doublons et espaces', () => {
    expect(lireMoyens(' MVola, Orange Money ;mvola ,, Airtel Money')).toEqual([
      { id: 'mvola', nom: 'MVola' },
      { id: 'orangemoney', nom: 'Orange Money' },
      { id: 'airtelmoney', nom: 'Airtel Money' },
    ]);
  });

  it('noms des pays en français, triés', () => {
    const liste = nomsDesPays(['mg', 'ga', 'ci']);
    expect(liste.map((p) => p.nom)).toEqual(["Côte d’Ivoire", 'Gabon', 'Madagascar']);
  });
});

describe('Fiche simple (Madagascar, MoneyUp)', () => {
  const pays = creerPays(formMadagascar, [], 'MoneyUp');

  it('créé masqué, avec son drapeau flag-icons', () => {
    expect(pays.actif).toBe(false);
    expect(pays.id).toBe('madagascar');
    expect(cheminDrapeau(pays)).toBe('/drapeaux-iso/mg.svg');
  });

  it('frais de service MoneyUp (catégorie compatible codes promo) et opérateur à 0 %', () => {
    const frais = pays.corridors.depuisMaroc.paliers[0].frais;
    expect(frais[0]).toMatchObject({ categorie: 'moneyup', valeur: 0, base: 'envoye' });
    expect(frais[1]).toMatchObject({ categorie: 'operateur', valeur: 0, libelle: 'Frais opérateur {moyen}' });
  });

  it('taux vides : la vérification bloque l\'enregistrement tant qu\'ils ne sont pas saisis', () => {
    const donnees = {
      parametres: config.parametres,
      devises: { MGA: { code: 'MGA', nom: 'Ariary malgache', symbole: 'Ar', decimales: 0 } },
      pays: [...config.pays, pays],
    };
    expect(verifierDonnees(donnees).some((e) => e.includes('Madagascar') && e.includes('taux'))).toBe(true);
  });

  it('une devise inconnue est refusée', () => {
    const donnees = { parametres: config.parametres, pays: [{ ...pays, devise: 'ZZZ' }] };
    expect(verifierDonnees(donnees).some((e) => e.includes('ZZZ'))).toBe(true);
  });
});

describe('Copie d\'un pays existant', () => {
  it('MTO : recopier le Sénégal (même devise XOF) garde taux et barème', () => {
    const p = creerPays({ ...formMadagascar, nom: 'Guinée', iso: 'gn', reseau: 'mto', devise: 'XOF', modele: 'senegal', moyens: '' }, config.pays, 'MTO');
    const envoi = p.corridors.depuisMaroc;
    expect(envoi.paliers[0].taux.valeur).toBe(60);
    expect(envoi.paliers[0].frais[0].type).toBe('bareme');
    expect(envoi.moyens.map((m) => m.id)).toEqual(['orange', 'wave']);
  });

  it('autre devise : les taux sont vidés, les nouveaux réseaux remplacent ceux du modèle', () => {
    const p = creerPays({ ...formMadagascar, modele: 'gabon' }, config.pays, 'MoneyUp');
    expect(p.corridors.depuisMaroc.paliers[0].taux.valeur).toBe(null);
    expect(p.corridors.versMaroc.paliers.every((pl) => pl.taux.valeur === null)).toBe(true);
    expect(p.corridors.depuisMaroc.moyens.map((m) => m.nom)).toEqual(['MVola', 'Orange Money', 'Airtel Money']);
    expect(p.corridors.depuisMaroc.moyenPaiement).toBeUndefined();
  });
});

describe('Calcul complet avec Madagascar (1 DH = 450 MGA)', () => {
  it('le moteur calcule avec la nouvelle devise et ses arrondis (0 décimale)', () => {
    const pays = creerPays(formMadagascar, config.pays, 'MoneyUp');
    pays.actif = true;
    pays.corridors.depuisMaroc.paliers[0].taux.valeur = 450;
    pays.corridors.depuisMaroc.paliers[0].frais[0].valeur = 3;   // service 3 %
    pays.corridors.depuisMaroc.paliers[0].frais[1].valeur = 1;   // opérateur 1 %
    const conf = {
      ...config,
      devises: { ...config.devises, MGA: { code: 'MGA', nom: 'Ariary malgache', symbole: 'Ar', decimales: 0 } },
      pays: [...config.pays, pays],
    };
    const r = simuler(conf, { paysId: 'madagascar', sens: 'depuisMaroc', deviseSaisie: 'MAD', montant: 1000, modeFrais: 'deduit', moyenId: 'mvola' });
    expect(r.ok).toBe(true);
    expect(r.montantConverti).toBe(436500);  // (1 000 − 30) × 450
    expect(r.netRecu).toBe(432135);          // − 1 % opérateur (4 365)
    expect(r.moyenPaiement).toBe('MVola');
    expect(r.fraisRecu[0].libelle).toBe('Frais opérateur MVola');
  });
});