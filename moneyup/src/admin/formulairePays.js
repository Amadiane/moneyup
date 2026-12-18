// =========================================================
// FORMULAIRE « AJOUTER UN PAYS » (affichage)
// Les champs portent data-ajout="<nom du champ>" : admin.js recopie
// leur valeur dans etat.ajout à chaque frappe.
// =========================================================

import { nomsDesPays } from './nouveauPays.js';

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Liste des pays du monde (codes des drapeaux disponibles), chargée une seule fois
let paysDuMonde = null;
export async function chargerPaysDuMonde() {
  if (paysDuMonde) return paysDuMonde;
  try {
    const reponse = await fetch('/drapeaux-iso/liste.json');
    paysDuMonde = nomsDesPays(await reponse.json());
  } catch {
    paysDuMonde = []; // sans la liste, l'admin saisit le nom à la main
  }
  return paysDuMonde;
}
export const listePaysDuMonde = () => paysDuMonde ?? [];

// Formulaire vide pour un service
export function nouvelAjout(reseau) {
  return {
    reseau,
    iso: '',
    nom: '',
    devise: '',
    nouvelleDevise: { code: '', nom: '', symbole: '', decimales: '0' },
    modele: 'simple',
    moyens: '',
    uniteTaux: 'MAD',
    erreur: '',
  };
}

/**
 * HTML du formulaire.
 * a        : état du formulaire (etat.ajout)
 * devises  : devises connues { MAD: {...}, XOF: {...} }
 * modeles  : pays existants du même service (pour recopier leurs tarifs)
 * reseau   : { id, nom } du service
 */
export function formulaireAjout(a, { devises, modeles, reseau }) {
  const monde = listePaysDuMonde();
  const optionsPays = monde
    .map((p) => `<option value="${p.code}" ${p.code === a.iso ? 'selected' : ''}>${esc(p.nom)}</option>`)
    .join('');
  const optionsDevises = Object.values(devises)
    .filter((d) => d.code !== 'MAD')
    .map((d) => `<option value="${d.code}" ${d.code === a.devise ? 'selected' : ''}>${d.code} · ${esc(d.nom)}</option>`)
    .join('');
  const nouvelle = a.devise === '__nouvelle';
  const n = a.nouvelleDevise;
  const codeDevise = nouvelle ? (n.code || 'devise').toUpperCase() : a.devise || 'devise';
  // (le libellé se met à jour quand on change de liste ; un code tapé s'affiche au prochain choix)

  return `
    <section class="carte ajout-pays" id="formulaire-ajout">
      <h2>Ajouter un pays ${esc(reseau.nom)}</h2>
      <p class="aide">Le pays est créé <strong>masqué</strong> : vous complétez ses taux et frais, vous enregistrez,
        puis vous cochez « Pays visible sur le simulateur » quand tout est prêt.</p>

      <div class="ajout-pays__grille">
        <label class="mini-champ mini-champ--large"><span>1. Pays</span>
          <select class="admin-input" data-ajout="iso">
            <option value="">Choisir un pays…</option>
            ${optionsPays}
          </select></label>
        <label class="mini-champ mini-champ--large"><span>Nom affiché sur le simulateur</span>
          <input class="admin-input" type="text" data-ajout="nom" value="${esc(a.nom)}" placeholder="ex. Madagascar" /></label>

        <label class="mini-champ mini-champ--large"><span>2. Devise du pays</span>
          <select class="admin-input" data-ajout="devise">
            <option value="">Choisir une devise…</option>
            ${optionsDevises}
            <option value="__nouvelle" ${nouvelle ? 'selected' : ''}>+ Nouvelle devise…</option>
          </select></label>
      </div>

      ${nouvelle ? `
        <div class="ajout-pays__grille ajout-pays__devise">
          <label class="mini-champ"><span>Code (3 lettres)</span>
            <input class="admin-input" type="text" maxlength="3" data-ajout="nouvelleDevise.code" value="${esc(n.code)}" placeholder="ex. MGA" /></label>
          <label class="mini-champ mini-champ--large"><span>Nom de la devise</span>
            <input class="admin-input" type="text" data-ajout="nouvelleDevise.nom" value="${esc(n.nom)}" placeholder="ex. Ariary malgache" /></label>
          <label class="mini-champ"><span>Symbole (facultatif)</span>
            <input class="admin-input" type="text" maxlength="6" data-ajout="nouvelleDevise.symbole" value="${esc(n.symbole)}" placeholder="ex. Ar" /></label>
          <label class="mini-champ"><span>Décimales</span>
            <select class="admin-input" data-ajout="nouvelleDevise.decimales">
              <option value="0" ${n.decimales === '0' ? 'selected' : ''}>0 (ex. 12 500)</option>
              <option value="2" ${n.decimales === '2' ? 'selected' : ''}>2 (ex. 12 500,50)</option>
            </select></label>
        </div>` : ''}

      <div class="ajout-pays__grille">
        <label class="mini-champ mini-champ--large"><span>3. Le taux s'écrit</span>
          <select class="admin-input" data-ajout="uniteTaux">
            <option value="MAD" ${a.uniteTaux === 'MAD' ? 'selected' : ''}>1 DH = … ${esc(codeDevise)}</option>
            <option value="devise" ${a.uniteTaux === 'devise' ? 'selected' : ''}>1 ${esc(codeDevise)} = … DH</option>
          </select>
          <small class="aide-courte">« 1 DH = … » pour une devise faible (FCFA, ariary…), « … = … DH » pour une devise forte (euro, dollar…)</small></label>
        <label class="mini-champ mini-champ--large"><span>4. Point de départ des tarifs</span>
          <select class="admin-input" data-ajout="modele">
            <option value="simple" ${a.modele === 'simple' ? 'selected' : ''}>Fiche simple (à compléter)</option>
            ${modeles.map((p) => `<option value="${p.id}" ${a.modele === p.id ? 'selected' : ''}>Recopier : ${esc(p.nom)}</option>`).join('')}
          </select></label>
        <label class="mini-champ mini-champ--large"><span>5. Réseaux mobile money (séparés par des virgules, facultatif)</span>
          <input class="admin-input" type="text" data-ajout="moyens" value="${esc(a.moyens)}" placeholder="ex. MVola, Orange Money, Airtel Money" /></label>
      </div>

      ${a.modele !== 'simple' ? `<p class="aide">Les frais et barèmes du pays recopié sont repris tels quels :
        vérifiez-les, surtout si la devise est différente. Les taux sont à ressaisir si la devise change.</p>` : ''}
      ${a.erreur ? `<p class="erreur">${esc(a.erreur)}</p>` : ''}

      <div class="ajout-pays__boutons">
        <button type="button" class="btn-secondaire" data-action="fermer-ajout">Annuler</button>
        <button type="button" class="btn-principal" data-action="creer-pays">Créer le pays (masqué)</button>
      </div>
    </section>`;
}