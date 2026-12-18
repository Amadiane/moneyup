// =========================================================
// AJOUT D'UN PAYS DEPUIS L'ADMIN (logique pure, testée)
// ---------------------------------------------------------
// L'admin remplit un petit formulaire ; creerPays() fabrique la fiche
// complète du pays, prête à être complétée puis enregistrée.
//
// Deux points de départ :
//   - "simple" : une fiche vide, avec un frais de service et un frais
//     par réseau mobile, à 0 %, et des taux à saisir (le site refuse d'enregistrer
//     tant qu'ils sont vides : impossible d'oublier un taux).
//   - un pays existant du même service : on recopie ses taux et ses frais.
// Le pays est TOUJOURS créé masqué : l'admin le rend visible quand il est prêt.
// =========================================================

// « Côte d'Ivoire » -> « cotedivoire » (identifiant interne, sans accent ni espace)
export function identifiant(nom) {
  return String(nom ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

// Identifiant libre : « madagascar », sinon « madagascar2 », « madagascar3 »…
export function identifiantLibre(nom, paysExistants) {
  const base = identifiant(nom) || 'pays';
  const pris = new Set(paysExistants.map((p) => p.id));
  let id = base;
  for (let n = 2; pris.has(id); n++) id = `${base}${n}`;
  return id;
}

// « MVola, Orange Money ; Airtel Money » -> [{ id: 'mvola', nom: 'MVola' }, …]
export function lireMoyens(texte) {
  const vus = new Set();
  return String(texte ?? '')
    .split(/[,;\n]/)
    .map((m) => m.trim())
    .filter(Boolean)
    .map((nom) => ({ id: identifiant(nom), nom }))
    .filter((m) => m.id && !vus.has(m.id) && vus.add(m.id));
}

/**
 * Fabrique la fiche d'un nouveau pays.
 * form = {
 *   nom, iso,              // « Madagascar », « mg » (drapeau)
 *   reseau,                // 'moneyup' | 'mto'
 *   devise,                // code, ex. 'MGA'
 *   modele,                // 'simple' ou l'id d'un pays existant à recopier
 *   moyens,                // texte « MVola, Orange Money »
 *   uniteTaux,             // 'MAD' : « 1 DH = … devise »  |  'devise' : « 1 devise = … DH »
 * }
 */
export function creerPays(form, paysExistants, nomReseau = 'MoneyUp') {
  const moyens = lireMoyens(form.moyens);
  const devise = String(form.devise ?? '').trim().toUpperCase();
  const unite = form.uniteTaux === 'devise' ? devise : 'MAD';
  const base = {
    id: identifiantLibre(form.nom, paysExistants),
    nom: String(form.nom ?? '').trim(),
    iso: form.iso || null,
    devise,
    reseau: form.reseau,
    actif: false, // masqué tant que l'admin ne l'a pas vérifié
    ajouteDepuisAdmin: true,
  };

  const modele = paysExistants.find((p) => p.id === form.modele);
  if (modele) return depuisModele(base, modele, moyens, unite);
  return ficheSimple(base, moyens, unite, nomReseau);
}

function ficheSimple(base, moyens, unite, nomReseau) {
  // MoneyUp : catégorie « moneyup » (indispensable pour les codes promo)
  const categorieService = base.reseau === 'moneyup' ? 'moneyup' : 'service';
  // Un frais opérateur PAR réseau mobile (ex. grille Orange Money ≠ grille MVola),
  // chacun limité à son réseau. Sans réseau : un seul frais opérateur.
  const operateurs = (baseFrais) => (moyens.length
    ? moyens.map((m) => ({ id: `operateur-${m.id}`, libelle: `Frais ${m.nom}`, categorie: 'operateur', type: 'pourcentage', valeur: 0, base: baseFrais, moyens: [m.id] }))
    : [{ id: 'operateur', libelle: 'Frais opérateur', categorie: 'operateur', type: 'pourcentage', valeur: 0, base: baseFrais }]);
  const corridor = (fraisCorridor) => ({
    actif: true,
    ...(moyens.length ? { moyens } : {}),
    paliers: [{ aPartirDe: 0, taux: { unite, valeur: null }, frais: fraisCorridor }],
  });

  return {
    ...base,
    corridors: {
      depuisMaroc: corridor([
        { id: 'service', libelle: `Frais de service ${nomReseau}`, categorie: categorieService, type: 'pourcentage', valeur: 0, base: 'envoye' },
        ...operateurs('recu'),
      ]),
      versMaroc: corridor([
        { id: 'service', libelle: `Frais de service ${nomReseau}`, categorie: categorieService, type: 'pourcentage', valeur: 0, base: 'envoye' },
        ...operateurs('envoye'),
      ]),
    },
  };
}

// Passage d'un frais « en % » à « grille » (barème à tranches) et inversement.
// La grille démarre avec une ligne « et plus » à 0 : l'admin ajoute ses tranches.
export function changerTypeFrais(frais, type) {
  if (type === frais.type) return frais;
  const { valeur: _v, bareme: _b, cycle: _c, ...commun } = frais;
  if (type === 'bareme') return { ...commun, type: 'bareme', bareme: [{ jusqua: null, frais: 0 }], cycle: false };
  return { ...commun, type: 'pourcentage', valeur: 0 };
}

function depuisModele(base, modele, moyens, unite) {
  const corridors = structuredClone(modele.corridors);
  for (const corridor of Object.values(corridors)) {
    if (moyens.length) {
      // Nouveaux réseaux mobiles : on remplace ceux du modèle et on retire
      // les frais limités à un réseau du modèle (ex. « Orange Money uniquement »)
      corridor.moyens = moyens;
      delete corridor.moyenPaiement;
      for (const palier of corridor.paliers) {
        palier.frais = palier.frais.map(({ moyens: _limite, ...f }) => f);
      }
    }
    // Autre devise que le modèle : ses taux n'ont plus de sens, on les vide
    // (à ressaisir). Même devise (ex. un pays MTO de plus en XOF) : on les garde.
    for (const palier of corridor.paliers) {
      if (modele.devise !== base.devise || palier.taux.unite !== unite) {
        palier.taux = { unite, valeur: null };
      }
    }
  }
  return { ...base, corridors };
}

// Liste des pays proposés : codes des drapeaux disponibles + nom en français
export function nomsDesPays(codes) {
  const noms = new Intl.DisplayNames(['fr'], { type: 'region' });
  return codes
    .map((code) => {
      let nom;
      try { nom = noms.of(code.toUpperCase()); } catch { nom = null; }
      return { code, nom: nom && nom !== code.toUpperCase() ? nom : null };
    })
    .filter((p) => p.nom)
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}