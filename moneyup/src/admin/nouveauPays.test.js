// =========================================================
// TESTS : ajout d'un pays depuis l'admin (exemple : Madagascar)
// =========================================================

import { describe, it, expect, beforeAll } from 'vitest';
import { identifiant, identifiantLibre, lireMoyens, creerPays, nomsDesPays, changerTypeFrais } from './nouveauPays.js';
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

  it('frais de service MoneyUp (catégorie compatible codes promo) + un frais par réseau mobile', () => {
    const frais = pays.corridors.depuisMaroc.paliers[0].frais;
    expect(frais[0]).toMatchObject({ categorie: 'moneyup', valeur: 0, base: 'envoye' });
    expect(frais.slice(1).map((f) => [f.libelle, f.moyens[0]])).toEqual([
      ['Frais MVola', 'mvola'], ['Frais Orange Money', 'orangemoney'], ['Frais Airtel Money', 'airtelmoney'],
    ]);
    expect(pays.corridors.versMaroc.paliers[0].frais[1]).toMatchObject({ categorie: 'operateur', base: 'envoye' });
  });

  it('sans réseau saisi : un seul frais opérateur', () => {
    const p = creerPays({ ...formMadagascar, moyens: '' }, [], 'MoneyUp');
    expect(p.corridors.depuisMaroc.paliers[0].frais.map((f) => f.libelle)).toEqual(['Frais de service MoneyUp', 'Frais opérateur']);
  });

  it('« En % » <-> « Grille »', () => {
    const f = { id: 'x', libelle: 'Frais MVola', categorie: 'operateur', type: 'pourcentage', valeur: 2, base: 'envoye', moyens: ['mvola'] };
    const g = changerTypeFrais(f, 'bareme');
    expect(g).toEqual({ id: 'x', libelle: 'Frais MVola', categorie: 'operateur', type: 'bareme', base: 'envoye', moyens: ['mvola'], bareme: [{ jusqua: null, frais: 0 }], cycle: false });
    expect(changerTypeFrais(g, 'pourcentage')).toMatchObject({ type: 'pourcentage', valeur: 0, moyens: ['mvola'] });
    expect(changerTypeFrais(g, 'pourcentage').bareme).toBeUndefined();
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
    expect(r.fraisRecu.map((f) => f.libelle)).toEqual(['Frais MVola']); // seulement le réseau choisi
  });

  // Cas du client (18/12) : Madagascar -> Maroc, 1 MAD = 450,59 MGA,
  // service 0 %, grille de retrait Orange Money (en MGA, sur le montant envoyé)
  const GRILLE_ORANGE = [
    [1000, 100], [5000, 150], [10000, 275], [20000, 550], [25000, 650], [50000, 1300], [100000, 1900],
    [250000, 3400], [500000, 4700], [1000000, 8800], [2000000, 14700], [3000000, 19600], [4000000, 24500],
    [5000000, 29400], [6000000, 34300], [7000000, 39200], [8000000, 44100], [9000000, 49000], [10000000, 53900],
  ].map(([jusqua, frais]) => ({ jusqua, frais }));

  function madagascarClient() {
    const pays = creerPays({ ...formMadagascar, moyens: 'MVola, Orange Money' }, config.pays, 'MoneyUp');
    pays.actif = true;
    for (const c of Object.values(pays.corridors)) c.paliers[0].taux.valeur = 450.59;
    pays.corridors.depuisMaroc.paliers[0].frais[0].valeur = 4; // envoi : service 4 %
    const recep = pays.corridors.versMaroc.paliers[0].frais;
    recep[2] = { ...changerTypeFrais(recep[2], 'bareme'), bareme: GRILLE_ORANGE };
    return {
      ...config,
      devises: { ...config.devises, MGA: { code: 'MGA', nom: 'Ariary malgache', symbole: 'Ar', decimales: 0 } },
      pays: [...config.pays, pays],
    };
  }

  it('réception via Orange Money : grille appliquée au montant envoyé', () => {
    const conf = madagascarClient();
    expect(verifierDonnees({ parametres: conf.parametres, devises: { MGA: conf.devises.MGA }, pays: conf.pays })).toEqual([]);
    const r = simuler(conf, { paysId: 'madagascar', sens: 'versMaroc', deviseSaisie: 'MGA', montant: 100000, modeFrais: 'deduit', moyenId: 'orangemoney' });
    expect(r.ok).toBe(true);
    const frais = [...r.fraisEnvoi, ...r.fraisRecu];
    expect(frais.find((f) => f.libelle === 'Frais Orange Money').montant).toBe(1900);
  });

  it('réception via MVola : la grille Orange ne s\'applique pas', () => {
    const r = simuler(madagascarClient(), { paysId: 'madagascar', sens: 'versMaroc', deviseSaisie: 'MGA', montant: 100000, modeFrais: 'deduit', moyenId: 'mvola' });
    expect([...r.fraisEnvoi, ...r.fraisRecu].some((f) => f.libelle === 'Frais Orange Money')).toBe(false);
  });
});