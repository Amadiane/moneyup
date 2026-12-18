// =========================================================
// TARIFS MONEYUP  (cahier des charges v1.1, §4 et §5)
// ---------------------------------------------------------
// C'est CE fichier que l'espace admin remplacera plus tard.
// Aucune règle de calcul ici : uniquement des données.
//
// COMMENT LIRE UN CORRIDOR
//   depuisMaroc : le client envoie depuis le Maroc  (MAD -> devise du pays)
//   versMaroc   : le client reçoit au Maroc         (devise du pays -> MAD)
//
// COMMENT LIRE UN TAUX
//   { unite: 'MAD', valeur: 60 }  =>  1 MAD = 60 (devise du pays)
//   { unite: 'EUR', valeur: 11 }  =>  1 EUR = 11 MAD
//
// PALIERS
//   Chaque corridor a au moins un palier. Le moteur choisit le palier
//   dont "aPartirDe" est le plus grand possible <= montant envoyé
//   (mesuré dans la devise envoyée). Exemple : Gabon -> Maroc.
//
// FRAIS
//   categorie : 'moneyup' (frais de service) ou 'operateur' (Airtel, MTN, Mixx)
//               -> jamais confondus à l'affichage (§7).
//   type      : 'pourcentage' (valeur en %) ou 'bareme' (grille en montant fixe)
//   base      : 'envoye' = calculé sur le montant envoyé
//               'recu'   = calculé sur le montant converti (côté bénéficiaire)
//   Le choix "frais déduits" ou "frais ajoutés" est fait par LE CLIENT
//   dans le simulateur (voir parametres.js), pas ici.
// =========================================================

// ---- Barème des frais de retrait Mixx by Yas – Togo (§5) ----
// "jusqua" est inclusif : 500 -> tranche 1 à 500, 501 -> tranche suivante.
// Décision MoneyUp : le barème s'arrête à 1 000 000 puis le cycle reprend.
// Au-delà, le montant est découpé en blocs de 1 000 000, chaque bloc
// suivant le barème. Ex. 1 500 000 = 1 000 000 (5 100) + 500 000 (4 200) = 9 300.
// (activé par "cycle: true" sur le frais Mixx, plus bas)
export const BAREME_MIXX_BY_YAS = [
  { jusqua: 500, frais: 50 },
  { jusqua: 5000, frais: 100 },
  { jusqua: 20000, frais: 300 },
  { jusqua: 50000, frais: 600 },
  { jusqua: 100000, frais: 1000 },
  { jusqua: 200000, frais: 3100 },
  { jusqua: 300000, frais: 3700 },
  { jusqua: 500000, frais: 4200 },
  { jusqua: 850000, frais: 4400 },
  { jusqua: 900000, frais: 4600 },
  { jusqua: 950000, frais: 4900 },
  { jusqua: 1000000, frais: 5100 },
];

// =========================================================
// MTO  (fiche tarifaire MTO + précisions du 01/12/2026)
// ---------------------------------------------------------
// 7 pays, tous en XOF, mêmes conditions partout :
//   Envoi     : 1 DH = 60 XOF, minimum 5 000 XOF
//               frais de service selon le barème ci-dessous (en DH)
//               + frais opérateur Orange Money ou Wave :
//                 1 % pour le Mali, 1,5 % pour les autres pays (correction du 02/12/2026)
//   Réception : 61,80 XOF = 1 DH, sans frais
//               sauf Mali avec Orange Money : 1 % déduit du montant reçu
// =========================================================

// Frais de service MTO : les tranches se lisent en XOF (montant envoyé
// converti), les frais sont en DH, ou 5 % pour la 1re tranche.
// La dernière tranche (600 001 – 1 000 000) sert de plafond par million.
export const BAREME_SERVICE_MTO = [
  { jusqua: 15000, frais: 5, pourcentage: true },
  { jusqua: 50000, frais: 20 },
  { jusqua: 100000, frais: 40 },
  { jusqua: 200000, frais: 50 },
  { jusqua: 300000, frais: 70 },
  { jusqua: 600000, frais: 100 },   // seuil passé de 700 000 à 600 000 (17/12/2026)
  { jusqua: 1000000, frais: 150 },
];
// Au-delà de 1 000 000 XOF (demande du 17/12/2026) : chaque million complet
// coûte 150 DH, et le reste suit le barème ci-dessus (voir "cycle: true" plus bas).
//   1 100 000 XOF = 150 + 40 = 190 DH     2 000 000 XOF = 150 + 150 = 300 DH

const ORANGE = { id: 'orange', nom: 'Orange Money' };
const WAVE = { id: 'wave', nom: 'Wave' };

// Fabrique un pays MTO : seuls le nom, les réseaux mobiles disponibles
// et les frais de réception changent d'un pays à l'autre.
function paysMTO(id, nom, drapeau, moyens, fraisReception = [], fraisOperateurEnvoi = 1.5) {
  return {
    id,
    nom,
    drapeau,
    devise: 'XOF',
    reseau: 'mto',
    actif: true,
    corridors: {
      depuisMaroc: {
        actif: true,
        moyens,
        montantMinimum: { valeur: 5000, devise: 'XOF' },
        paliers: [
          {
            aPartirDe: 0,
            taux: { unite: 'MAD', valeur: 60 },
            frais: [
              { id: 'service', libelle: 'Frais de service MTO', categorie: 'service', type: 'bareme', bareme: BAREME_SERVICE_MTO, cycle: true, seuilsEn: 'recu', base: 'envoye' },
              // {moyen} est remplacé par le réseau choisi : « Frais opérateur Wave »
              { id: 'operateur', libelle: 'Frais opérateur {moyen}', categorie: 'operateur', type: 'pourcentage', valeur: fraisOperateurEnvoi, base: 'recu' },
            ],
          },
        ],
      },
      versMaroc: {
        actif: true,
        moyens,
        paliers: [
          {
            aPartirDe: 0,
            taux: { unite: 'MAD', valeur: 61.8 },
            frais: fraisReception,
          },
        ],
      },
    },
  };
}

export const PAYS_MTO = [
  paysMTO('mali', 'Mali', '🇲🇱', [ORANGE, WAVE], [
    // Mali, réception : seul le retrait Orange Money est payant (Wave : aucun frais)
    { id: 'operateur', libelle: 'Frais Orange Money', categorie: 'operateur', type: 'pourcentage', valeur: 1, base: 'envoye', moyens: ['orange'] },
  ], 1), // Mali, envoi : frais opérateur à 1 % (au lieu de 1,5 %)
  paysMTO('burkina', 'Burkina Faso', '🇧🇫', [ORANGE, WAVE]),
  paysMTO('cotedivoire', "Côte d'Ivoire", '🇨🇮', [ORANGE, WAVE]),
  paysMTO('senegal', 'Sénégal', '🇸🇳', [ORANGE, WAVE]),
  paysMTO('niger', 'Niger', '🇳🇪', [WAVE]), // Niger : Wave uniquement
  paysMTO('benin', 'Bénin', '🇧🇯', [ORANGE, WAVE]),
  paysMTO('guineebissau', 'Guinée-Bissau', '🇬🇼', [ORANGE, WAVE]),
];

export const PAYS = [
  // ------------------------------------------------- GABON
  {
    id: 'gabon',
    nom: 'Gabon',
    drapeau: '🇬🇦',
    devise: 'XAF',
    actif: true,
    corridors: {
      depuisMaroc: {
        actif: true,
        moyenPaiement: 'Airtel Money',
        paliers: [
          {
            aPartirDe: 0,
            taux: { unite: 'MAD', valeur: 60 },
            frais: [
              { id: 'service', libelle: 'Frais de service MoneyUp', categorie: 'moneyup', type: 'pourcentage', valeur: 0, base: 'envoye' },
              { id: 'retrait', libelle: 'Frais de retrait Airtel Money', categorie: 'operateur', type: 'pourcentage', valeur: 3, base: 'recu' },
            ],
          },
        ],
      },
      versMaroc: {
        actif: true,
        moyenPaiement: 'Airtel Money',
        paliers: [
          {
            aPartirDe: 0, // moins de 50 000 XAF
            taux: { unite: 'MAD', valeur: 68 },
            frais: [
              { id: 'operateur', libelle: 'Frais Airtel Money', categorie: 'operateur', type: 'pourcentage', valeur: 1.5, base: 'envoye' },
            ],
          },
          {
            aPartirDe: 50000, // à partir de 50 000 XAF
            taux: { unite: 'MAD', valeur: 67 },
            frais: [
              { id: 'operateur', libelle: 'Frais Airtel Money', categorie: 'operateur', type: 'pourcentage', valeur: 1, base: 'envoye' },
            ],
          },
        ],
      },
    },
  },

  // ------------------------------------------------- CONGO-BRAZZAVILLE
  {
    id: 'congo',
    nom: 'Congo-Brazzaville',
    drapeau: '🇨🇬',
    devise: 'XAF',
    actif: true,
    corridors: {
      depuisMaroc: {
        actif: true,
        moyenPaiement: 'MTN Money',
        paliers: [
          {
            aPartirDe: 0,
            taux: { unite: 'MAD', valeur: 60 },
            frais: [
              { id: 'service', libelle: 'Frais de service MoneyUp', categorie: 'moneyup', type: 'pourcentage', valeur: 0, base: 'envoye' },
              { id: 'retrait', libelle: 'Frais de retrait MTN Money', categorie: 'operateur', type: 'pourcentage', valeur: 3.5, base: 'recu' },
            ],
          },
        ],
      },
      versMaroc: {
        actif: true,
        moyenPaiement: 'MTN Money',
        paliers: [
          {
            aPartirDe: 0,
            taux: { unite: 'MAD', valeur: 61 },
            // Confirmé par MoneyUp : les deux frais sont calculés sur le montant de départ.
            frais: [
              { id: 'operateur', libelle: 'Frais MTN Money', categorie: 'operateur', type: 'pourcentage', valeur: 3.5, base: 'envoye' },
              { id: 'service', libelle: 'Frais de service MoneyUp', categorie: 'moneyup', type: 'pourcentage', valeur: 10, base: 'envoye' },
            ],
          },
        ],
      },
    },
  },

  // ------------------------------------------------- TOGO
  {
    id: 'togo',
    nom: 'Togo',
    drapeau: '🇹🇬',
    devise: 'XOF',
    actif: true,
    corridors: {
      depuisMaroc: {
        actif: true,
        moyenPaiement: 'Mixx by Yas',
        paliers: [
          {
            aPartirDe: 0,
            taux: { unite: 'MAD', valeur: 60 },
            frais: [
              { id: 'service', libelle: 'Frais de service MoneyUp', categorie: 'moneyup', type: 'pourcentage', valeur: 4, base: 'envoye' },
              { id: 'retrait', libelle: 'Frais de retrait Mixx by Yas', categorie: 'operateur', type: 'bareme', bareme: BAREME_MIXX_BY_YAS, cycle: true, base: 'recu' },
            ],
          },
        ],
      },
      versMaroc: {
        actif: true,
        moyenPaiement: null,
        paliers: [
          {
            aPartirDe: 0,
            taux: { unite: 'MAD', valeur: 60 },
            frais: [
              { id: 'service', libelle: 'Frais de service MoneyUp', categorie: 'moneyup', type: 'pourcentage', valeur: 4, base: 'envoye' },
            ],
          },
        ],
      },
    },
  },

  // ------------------------------------------------- FRANCE
  {
    id: 'france',
    nom: 'France',
    drapeau: '🇫🇷',
    devise: 'EUR',
    actif: true,
    corridors: {
      depuisMaroc: {
        actif: true,
        moyenPaiement: null,
        paliers: [
          {
            aPartirDe: 0,
            taux: { unite: 'EUR', valeur: 11 },
            frais: [
              { id: 'service', libelle: 'Frais de service MoneyUp', categorie: 'moneyup', type: 'pourcentage', valeur: 10, base: 'envoye' },
            ],
          },
        ],
      },
      versMaroc: {
        actif: true,
        moyenPaiement: null,
        paliers: [
          {
            aPartirDe: 0,
            taux: { unite: 'EUR', valeur: 10.7 },
            frais: [
              { id: 'service', libelle: 'Frais de service MoneyUp', categorie: 'moneyup', type: 'pourcentage', valeur: 5, base: 'envoye' },
            ],
          },
        ],
      },
    },
  },

  // ------------------------------------------------- MTO
  ...PAYS_MTO,
];