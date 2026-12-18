// =========================================================
// ESPACE ADMIN MONEYUP  (/admin/)
// ---------------------------------------------------------
// 1. Connexion (e-mail + mot de passe, via Supabase Auth)
// 2. Vérification que le compte est bien dans la table "admins"
// 3. Formulaire de modification des tarifs
// 4. Vérification puis enregistrement dans Supabase
//
// PRINCIPE DU FORMULAIRE
// Chaque champ porte un attribut data-chemin qui indique où
// écrire sa valeur dans l'objet "brouillon". Exemple :
//   data-chemin="pays.0.corridors.depuisMaroc.paliers.0.taux.valeur"
// Ainsi, un seul écouteur gère TOUS les champs.
// =========================================================

import '../style.css';
import './admin.css';
import { supabase } from '../config/supabase.js';
import { DEVISES } from '../config/devises.js';
import { verifierDonnees } from '../config/verification.js';
import { afficherPromos } from './promos.js';
import { cheminDrapeau } from '../config/drapeaux.js';
import { creerPays, changerTypeFrais } from './nouveauPays.js';
import { chargerPaysDuMonde, listePaysDuMonde, nouvelAjout, formulaireAjout } from './formulairePays.js';

const racine = document.querySelector('#admin');

// ---------- utilitaires ----------
const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const lire = (obj, chemin) => (chemin ? chemin.split('.').reduce((o, k) => o?.[k], obj) : obj);

function ecrire(obj, chemin, valeur) {
  const cles = chemin.split('.');
  const derniere = cles.pop();
  lire(obj, cles.join('.'))[derniere] = valeur;
}

const dateFr = (iso) =>
  new Date(iso).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

function cadre(contenu, avecDeconnexion = false) {
  // Logo et nom du service affiché (MoneyUp par défaut, ex. avant connexion)
  const service = (etat.brouillon?.reseaux ?? []).find((x) => x.id === etat.onglet);
  const autre = Boolean(service && service.id !== 'moneyup');
  racine.innerHTML = `
    <header class="header">
      <div class="container header__inner">
        <span class="brand">
          <img src="${autre ? service.logo : '/logo-moneyup.jpg'}" alt="${autre ? esc(service.nom) : 'MoneyUp'}" class="brand__logo ${autre ? 'brand__logo--large' : ''}" />
          <span class="brand__text">
            ${autre && service.logoTexte ? '' : `<strong>${autre ? esc(service.nom.toUpperCase()) : 'MONEY<span class="accent">UP</span>'}</strong>`}
            <small>Espace administrateur</small>
          </span>
        </span>
        <span class="admin-entete">
          <a href="/?reseau=${autre ? service.id : 'moneyup'}" class="lien-clair" target="_blank" rel="noopener">Voir le simulateur</a>
          ${avecDeconnexion ? '<button type="button" class="btn-clair" id="deconnexion">Déconnexion</button>' : ''}
        </span>
      </div>
    </header>
    <main class="container admin">${contenu}</main>`;

  racine.querySelector('#deconnexion')?.addEventListener('click', async () => {
    if (etat.modifie && !confirm('Des modifications ne sont pas enregistrées. Se déconnecter quand même ?')) return;
    await supabase.auth.signOut();
    etat.modifie = false;
    afficherConnexion();
  });
}

// Barèmes que l'admin a dépliés (gardés ouverts quand la page se redessine)
const baremesOuverts = new Set();

// ---------- état de la page ----------
const etat = {
  original: null,   // tarifs tels qu'enregistrés
  brouillon: null,  // tarifs en cours de modification
  modifieLe: null,
  modifie: false,
  annonce: null,    // message affiché sous la barre ({ type, texte })
  onglet: lireOnglet(), // service affiché : 'moneyup' ou 'mto'
  ajout: null,      // formulaire « Ajouter un pays » ouvert (voir formulairePays.js)
};

// Devises du code + devises ajoutées depuis l'admin (ex. MGA)
const devisesConnues = () => ({ ...DEVISES, ...(etat.brouillon?.devises ?? {}) });

// Le service choisi est retenu pendant la visite (rechargement de page compris)
function lireOnglet() {
  try { return sessionStorage.getItem('admin-onglet') || 'moneyup'; } catch { return 'moneyup'; }
}
function retenirOnglet(id) {
  try { sessionStorage.setItem('admin-onglet', id); } catch { /* navigation privée : sans importance */ }
}

// Quand on revient sur cet onglet, on vérifie que les tarifs n'ont pas été
// modifiés ailleurs entre-temps (autre onglet, autre appareil).
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !etat.modifieLe || !supabase) return;
  const { data } = await supabase.from('configuration').select('modifie_le').eq('id', 1).maybeSingle();
  if (!data || data.modifie_le === etat.modifieLe) return;
  if (etat.modifie) {
    annoncer('erreur', `Attention : les tarifs ont été modifiés ailleurs à ${heure(data.modifie_le)}. Si vous enregistrez maintenant, ce sera refusé. Notez vos changements et rechargez la page (touche F5).`);
  } else {
    ouvrirEspace(); // rien en cours : on recharge simplement les tarifs à jour
  }
});

window.addEventListener('beforeunload', (e) => {
  if (etat.modifie) e.preventDefault();
});

// =========================================================
// 1. CONNEXION
// =========================================================
function afficherConnexion(message = '') {
  cadre(`
    <form class="carte connexion" id="form-connexion">
      <h1>Connexion</h1>
      <p class="aide">Réservé à l'équipe MoneyUp.</p>
      <label class="champ">
        <span class="champ__label">E-mail</span>
        <input class="admin-input" type="email" name="email" autocomplete="username" required />
      </label>
      <label class="champ">
        <span class="champ__label">Mot de passe</span>
        <input class="admin-input" type="password" name="motdepasse" autocomplete="current-password" required />
      </label>
      <p class="erreur" id="erreur-connexion">${esc(message)}</p>
      <button class="btn-principal" type="submit">Se connecter</button>
    </form>`);

  const form = racine.querySelector('#form-connexion');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bouton = form.querySelector('button');
    bouton.disabled = true;
    bouton.textContent = 'Connexion…';
    const { error } = await supabase.auth.signInWithPassword({
      email: form.email.value.trim(),
      password: form.motdepasse.value,
    });
    if (error) {
      form.querySelector('#erreur-connexion').textContent = 'E-mail ou mot de passe incorrect.';
      bouton.disabled = false;
      bouton.textContent = 'Se connecter';
      return;
    }
    ouvrirEspace();
  });
}

// =========================================================
// 2. VÉRIFICATION DU RÔLE + CHARGEMENT DES TARIFS
// =========================================================
async function ouvrirEspace() {
  cadre('<p class="chargement">Chargement…</p>', true);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return afficherConnexion();

  const { data: admin } = await supabase.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) {
    await supabase.auth.signOut();
    return afficherConnexion("Ce compte n'a pas les droits d'administration.");
  }

  const { data, error } = await supabase
    .from('configuration')
    .select('donnees, modifie_le')
    .eq('id', 1)
    .single();
  if (error) {
    cadre(`<p class="erreur">Impossible de charger les tarifs : ${esc(error.message)}</p>`, true);
    return;
  }

  etat.original = data.donnees;
  etat.brouillon = structuredClone(data.donnees);
  etat.modifieLe = data.modifie_le;
  etat.modifie = false;
  afficherEditeur();
}

// =========================================================
// 3. FORMULAIRE
// =========================================================

// Champs génériques. "type" sert à convertir la saisie : nombre, texte ou case à cocher.
function champNombre(chemin, valeur, { suffixe = '', lectureSeule = false, label = '', placeholder = '', aria = '' } = {}) {
  return `
    <label class="mini-champ">
      ${label ? `<span>${label}</span>` : ''}
      <span class="mini-saisie">
        <input class="admin-input" type="text" inputmode="decimal" data-chemin="${chemin}" data-type="nombre"
          value="${esc(valeur)}" placeholder="${esc(placeholder)}" ${lectureSeule ? 'readonly' : ''}
          ${!label ? `aria-label="${esc(aria || 'Valeur')}"` : ''} />
        ${suffixe ? `<em>${suffixe}</em>` : ''}
      </span>
    </label>`;
}

function champTexte(chemin, valeur, label, placeholder = '') {
  return `
    <label class="mini-champ mini-champ--large">
      <span>${label}</span>
      <input class="admin-input" type="text" data-chemin="${chemin}" data-type="texte"
        value="${esc(valeur)}" placeholder="${esc(placeholder)}" />
    </label>`;
}

function interrupteur(chemin, actif, label) {
  return `
    <label class="interrupteur">
      <input type="checkbox" data-chemin="${chemin}" data-type="bool" ${actif ? 'checked' : ''} />
      <span>${label}</span>
    </label>`;
}

// Barème à tranches.
//   deviseSeuils : devise des montants « Jusqu'à » (XOF pour MTO et Mixx)
//   deviseFrais  : devise des frais fixes (DH pour MTO, XOF pour Mixx)
// La dernière tranche peut rester vide = « et plus ».
function editeurBareme(chemin, frais, deviseSeuils, deviseFrais) {
  const n = frais.bareme.length;
  const lignes = frais.bareme.map((t, k) => {
    const precedent = k === 0 ? 0 : frais.bareme[k - 1].jusqua;
    const min = Number.isFinite(precedent) ? precedent + 1 : null;
    return `
      <tr>
        <td>${min !== null ? min.toLocaleString('fr-FR') : '?'}</td>
        <td>${champNombre(`${chemin}.bareme.${k}.jusqua`, t.jusqua, { placeholder: k === n - 1 ? 'et plus' : '', aria: `Jusqu'à, ligne ${k + 1}` })}</td>
        <td>${champNombre(`${chemin}.bareme.${k}.frais`, t.frais, { aria: `Frais, ligne ${k + 1}` })}</td>
        <td>
          <select class="admin-input admin-input--court" data-chemin="${chemin}.bareme.${k}.pourcentage" data-type="choixbool" aria-label="Unité des frais">
            <option value="false" ${t.pourcentage ? '' : 'selected'}>${deviseFrais === 'MAD' ? 'DH' : deviseFrais}</option>
            <option value="true" ${t.pourcentage ? 'selected' : ''}>%</option>
          </select>
        </td>
        <td><button type="button" class="btn-icone" data-action="supprimer" data-chemin="${chemin}.bareme.${k}"
          title="Supprimer la ligne" ${n <= 1 ? 'disabled' : ''}>✕</button></td>
      </tr>`;
  });
  return `
    <div class="bareme">
      <table>
        <thead><tr><th>De</th><th>Jusqu'à (${deviseSeuils})</th><th>Frais</th><th>Unité</th><th><span class="sr-only">Supprimer</span></th></tr></thead>
        <tbody>${lignes.join('')}</tbody>
      </table>
      <p class="aide">Dernière ligne : laissez « Jusqu'à » vide pour « et plus ».</p>
      <button type="button" class="btn-lien" data-action="ajouter-tranche" data-chemin="${chemin}.bareme">+ Ajouter une ligne</button>
      ${frais.cycle !== undefined ? interrupteur(`${chemin}.cycle`, frais.cycle, 'Au-delà du dernier plafond, reprendre le barème depuis le début') : ''}
    </div>`;
}

const BADGES = { moneyup: 'MoneyUp', service: 'Service', operateur: 'Opérateur' };

function editeurCorridor(pays, i, sens) {
  const corridor = pays.corridors[sens];
  if (!corridor) return '';
  const base = `pays.${i}.corridors.${sens}`;
  const titre = sens === 'depuisMaroc'
    ? `<span class="sens-tag">Envoi</span> Maroc → ${esc(pays.nom)}`
    : `<span class="sens-tag sens-tag--reception">Réception</span> ${esc(pays.nom)} → Maroc`;
  const deviseEnvoi = sens === 'depuisMaroc' ? 'MAD' : pays.devise;
  const deviseRecu = sens === 'depuisMaroc' ? pays.devise : 'MAD';

  const paliers = corridor.paliers.map((palier, j) => {
    const cp = `${base}.paliers.${j}`;
    const autre = palier.taux.unite === 'MAD' ? pays.devise : 'MAD';
    const frais = palier.frais.map((f, k) => {
      const cf = `${cp}.frais.${k}`;
      const devise = f.base === 'envoye' ? deviseEnvoi : deviseRecu;
      const badge = BADGES[f.categorie] ?? 'Frais';
      // Frais limité à un réseau mobile (ex. Mali : Orange Money uniquement)
      const limite = f.moyens
        ? `<span class="badge-cat badge-cat--moyen">${f.moyens.map((id) => corridor.moyens?.find((m) => m.id === id)?.nom ?? id).join(' / ')} uniquement</span>`
        : '';
      // Nom avec {moyen} (MTO) : on affiche le nom lisible, non modifiable,
      // pour que le client ne voie jamais de code technique.
      const nomLisible = f.libelle?.includes('{moyen}')
        ? f.libelle.replace('{moyen}', `(${(corridor.moyens ?? []).map((m) => m.nom).join(' / ')})`)
        : null;
      const champNom = nomLisible
        ? `<p class="frais__nom">${esc(nomLisible)}</p>`
        : champTexte(`${cf}.libelle`, f.libelle, 'Nom affiché');

      // Choix « en % » ou « grille » (frais à tranches, ex. grille de retrait Orange Money)
      const choixType = `
        <select class="admin-input admin-input--court" data-type-frais="${cf}" aria-label="Type de frais : ${esc(nomLisible ?? f.libelle)}">
          <option value="pourcentage" ${f.type === 'pourcentage' ? 'selected' : ''}>En %</option>
          <option value="bareme" ${f.type === 'bareme' ? 'selected' : ''}>Grille</option>
        </select>`;

      if (f.type === 'bareme') {
        // Barème replié par défaut : moins de défilement, l'essentiel reste visible
        const ouvert = baremesOuverts.has(cf);
        return {
          ordre: 1,
          html: `
          <div class="frais">
            <div class="frais__tete"><span class="badge-cat">${badge}</span>${limite}${champNom}${choixType}</div>
            <details class="bareme-replie" data-replie="${cf}" ${ouvert ? 'open' : ''}>
              <summary>${ouvert ? 'Masquer' : 'Voir ou modifier'} le barème (${f.bareme.length} tranches)</summary>
              ${editeurBareme(cf, f, f.seuilsEn === 'recu' ? deviseRecu : devise, devise)}
            </details>
          </div>`,
        };
      }
      return {
        ordre: 0,
        html: `
        <div class="frais">
          <div class="frais__tete">
            <span class="badge-cat">${badge}</span>${limite}
            ${champNom}
            ${choixType}
            ${champNombre(`${cf}.valeur`, f.valeur, { suffixe: '%', label: 'Pourcentage' })}
          </div>
        </div>`,
      };
    })
      // Les frais en % (un seul champ) d'abord, les barèmes (plus longs) ensuite
      .sort((a, b) => a.ordre - b.ordre)
      .map((x) => x.html);

    return `
      <div class="palier">
        <div class="palier__tete">
          ${corridor.paliers.length > 1 || j > 0
            ? champNombre(`${cp}.aPartirDe`, palier.aPartirDe, { suffixe: deviseEnvoi, label: 'À partir de', lectureSeule: j === 0 })
            : ''}
          ${champNombre(`${cp}.taux.valeur`, palier.taux.valeur, { label: `Taux : 1 ${palier.taux.unite} =`, suffixe: autre })}
          ${j > 0 ? `<button type="button" class="btn-icone" data-action="supprimer" data-chemin="${cp}" title="Supprimer ce palier">✕</button>` : ''}
        </div>
        ${frais.join('')}
      </div>`;
  });

  return `
    <div class="corridor ${corridor.actif ? '' : 'is-inactif'}">
      <div class="corridor__tete">
        <h3>${titre}</h3>
        ${interrupteur(`${base}.actif`, corridor.actif, 'Actif')}
      </div>
      ${corridor.moyens
        ? `<p class="aide"><strong>Réseaux mobile money :</strong> ${corridor.moyens.map((m) => m.nom).join(', ')}</p>`
        : champTexte(`${base}.moyenPaiement`, corridor.moyenPaiement ?? '', 'Moyen de paiement (optionnel)', 'ex. Airtel Money')}
      ${corridor.montantMinimum
        ? champNombre(`${base}.montantMinimum.valeur`, corridor.montantMinimum.valeur, { label: "Montant minimum d'envoi", suffixe: corridor.montantMinimum.devise })
        : ''}
      ${paliers.join('')}
      <button type="button" class="btn-lien" data-action="ajouter-palier" data-chemin="${base}.paliers">
        + Ajouter un palier (taux ou frais différents à partir d'un montant)
      </button>
      ${pays.reseau && pays.reseau !== 'moneyup' ? `
        <button type="button" class="btn-secondaire btn-copier" data-action="copier-reseau" data-chemin="${base}">
          ${sens === 'depuisMaroc'
            ? `Appliquer ce taux et ce barème de service aux autres pays ${pays.reseau.toUpperCase()}`
            : `Appliquer ce taux de réception aux autres pays ${pays.reseau.toUpperCase()}`}
        </button>` : ''}
    </div>`;
}

function afficherEditeur() {
  const d = etat.brouillon;
  const p = d.parametres;

  const reseaux = d.reseaux ?? [{ id: 'moneyup', nom: 'MoneyUp', logo: '/logo-moneyup.jpg' }];
  const carte = (pays, i) => `
    <section class="carte pays-admin ${pays.actif ? '' : 'is-inactif'}" id="fiche-${esc(pays.id)}">
      <div class="pays-admin__tete">
        <h2><img class="drapeau" src="${cheminDrapeau(pays)}" alt="" width="30" height="20" /> ${esc(pays.nom)}
          <small>${pays.devise} · ${esc(devisesConnues()[pays.devise]?.nom ?? '')}</small>
          ${pays.actif ? '' : '<span class="badge-masque">Masqué</span>'}</h2>
        <span class="pays-admin__actions">
          ${interrupteur(`pays.${i}.actif`, pays.actif, 'Pays visible sur le simulateur')}
          <button type="button" class="btn-lien btn-lien--danger" data-action="supprimer-pays" data-index="${i}">Supprimer ce pays</button>
        </span>
      </div>
      <div class="corridors">
        ${editeurCorridor(pays, i, 'depuisMaroc')}
        ${editeurCorridor(pays, i, 'versMaroc')}
      </div>
    </section>`;

  // ---- Un espace par service : MoneyUp OU MTO (jamais les deux à la fois)
  if (!reseaux.some((x) => x.id === etat.onglet)) etat.onglet = reseaux[0].id;
  const r = reseaux.find((x) => x.id === etat.onglet);
  const kReseau = reseaux.indexOf(r);
  const duReseau = (pays) => (pays.reseau ?? 'moneyup') === r.id;
  document.documentElement.dataset.reseau = r.id; // couleurs du service (style.css)

  const onglets = reseaux.length > 1 ? `
    <nav class="onglets-admin" aria-label="Service à modifier">
      ${reseaux.map((x) => `
        <button type="button" class="onglet-admin ${x.id === r.id ? 'is-actif' : ''}" data-onglet="${x.id}" aria-pressed="${x.id === r.id}">
          <img src="${x.logo}" alt="${x.logoTexte ? esc(x.nom) : ''}" class="onglet-admin__logo" />
          ${x.logoTexte ? '' : `<span>${esc(x.nom)}</span>`}
          <small>${d.pays.filter((pays) => (pays.reseau ?? 'moneyup') === x.id).length} pays</small>
        </button>`).join('')}
    </nav>` : '';

  const cartes = d.pays.map((pays, i) => (duReseau(pays) ? carte(pays, i) : '')).join('');

  // Paramètres : MoneyUp a ses réglages + les réglages communs ; MTO son WhatsApp
  const parametres = r.id === 'moneyup' ? `
    <section class="carte">
      <h2>Paramètres MoneyUp</h2>
      <div class="grille-params">
        ${champTexte('parametres.whatsapp', p.whatsapp, 'Numéro WhatsApp MoneyUp (avec indicatif, sans +)', '212751527863')}
      </div>
      ${reseaux.length > 1 ? '<h3 class="sous-titre">Réglages communs à MoneyUp et MTO</h3>' : ''}
      <div class="grille-params">
        ${champNombre('parametres.montantMinimum', p.montantMinimum, { label: 'Montant minimum de saisie' })}
        <label class="mini-champ">
          <span>Frais par défaut</span>
          <select class="admin-input" data-chemin="parametres.modeFraisParDefaut" data-type="texte">
            <option value="deduit" ${p.modeFraisParDefaut === 'deduit' ? 'selected' : ''}>Déduits du montant</option>
            <option value="ajoute" ${p.modeFraisParDefaut === 'ajoute' ? 'selected' : ''}>Ajoutés au paiement</option>
          </select>
        </label>
      </div>
      <label class="mini-champ mini-champ--large">
        <span>Message d'avertissement sous le résultat (« MoneyUp » y est remplacé par « MTO » sur l'onglet MTO)</span>
        <textarea class="admin-input" rows="2" data-chemin="parametres.messageAvertissement" data-type="texte">${esc(p.messageAvertissement)}</textarea>
      </label>
    </section>

    <section class="carte" id="section-promos"></section>` : `
    <section class="carte">
      <h2>Paramètres ${esc(r.nom)}</h2>
      <div class="grille-params">
        ${champTexte(`reseaux.${kReseau}.whatsapp`, r.whatsapp ?? '', `Numéro WhatsApp ${esc(r.nom)} (avec indicatif, sans +)`, '212669848930')}
      </div>
    </section>`;

  cadre(`
    <div class="barre-enregistrement" id="barre">
      <div>
        <strong id="statut"></strong>
        <small>Dernier enregistrement : ${dateFr(etat.modifieLe)}</small>
      </div>
      <div class="barre-enregistrement__boutons">
        <button type="button" class="btn-secondaire" id="annuler">Annuler les modifications</button>
        <button type="button" class="btn-principal" id="enregistrer">Enregistrer</button>
      </div>
      <!-- Le message de confirmation est DANS la barre qui reste à l'écran :
           on le voit même en bas de la page -->
      <div id="annonce" class="annonce ${etat.annonce ? `annonce--${etat.annonce.type}` : ''}" role="status" aria-live="polite">${esc(etat.annonce?.texte ?? '')}</div>
    </div>
    <ul class="erreurs" id="erreurs"></ul>
    <h1 class="sr-only">Administration des tarifs ${esc(r.nom)}</h1>

    ${onglets}

    ${parametres}

    <h2 class="titre-reseau"><img src="${r.logo}" alt="" class="titre-reseau__logo" /> Pays ${esc(r.nom)}
      ${etat.ajout?.reseau === r.id ? '' : `<button type="button" class="btn-principal btn-ajout-pays" data-action="ouvrir-ajout">+ Ajouter un pays</button>`}</h2>
    ${etat.ajout?.reseau === r.id
      ? formulaireAjout(etat.ajout, { devises: devisesConnues(), modeles: d.pays.filter(duReseau), reseau: r })
      : ''}
    ${cartes || '<p class="aide">Aucun pays pour ce service.</p>'}`, true);

  mettreAJourBarre();
  // Codes promo : section indépendante, enregistrée directement dans Supabase
  const zonePromos = racine.querySelector('#section-promos');
  if (zonePromos) afficherPromos(zonePromos, { supabase, pays: etat.brouillon.pays.filter((x) => (x.reseau ?? 'moneyup') === 'moneyup') });
}

// Met à jour le bouton Enregistrer et la liste des erreurs, SANS redessiner le formulaire
// (sinon le champ en cours de saisie perdrait le focus).
function mettreAJourBarre(message = '') {
  const erreurs = verifierDonnees(etat.brouillon);
  const statut = racine.querySelector('#statut');
  racine.querySelector('#erreurs').innerHTML = erreurs.map((e) => `<li>${esc(e)}</li>`).join('');
  racine.querySelector('#enregistrer').disabled = !etat.modifie || erreurs.length > 0;
  racine.querySelector('#annuler').disabled = !etat.modifie;
  racine.querySelector('#barre').classList.toggle('is-modifie', etat.modifie);

  const enregistre = !etat.modifie && etat.annonce?.type === 'succes';
  racine.querySelector('#enregistrer').textContent = enregistre ? '✓ Enregistré' : 'Enregistrer';
  racine.querySelector('#barre').classList.toggle('is-enregistre', enregistre);

  if (message) statut.textContent = message;
  else if (erreurs.length) statut.textContent = `${erreurs.length} erreur(s) à corriger`;
  else if (etat.modifie) statut.textContent = 'Modifications non enregistrées';
  else statut.textContent = enregistre ? '✓ Enregistré et en ligne' : 'Tarifs à jour';
}

// =========================================================
// ÉVÉNEMENTS (un seul écouteur pour tout le formulaire)
// =========================================================
function convertir(champ) {
  const type = champ.dataset.type;
  if (type === 'bool') return champ.checked;
  if (type === 'choixbool') return champ.value === 'true'; // liste « DH / % »
  if (type === 'nombre') {
    const texte = champ.value.replace(/\s/g, '').replace(',', '.');
    return texte === '' || isNaN(Number(texte)) ? null : Number(texte);
  }
  return champ.value;
}

function surSaisie(e) {
  const champ = e.target.closest('[data-chemin][data-type]');
  if (!champ || champ.readOnly) return;
  ecrire(etat.brouillon, champ.dataset.chemin, convertir(champ));
  etat.modifie = true;
  if (etat.annonce?.type !== 'erreur') annoncer(null, null);

  // Les interrupteurs changent l'apparence (grisé) : on redessine.
  if (champ.dataset.type === 'bool') {
    const y = window.scrollY;
    afficherEditeur();
    window.scrollTo(0, y);
  } else {
    mettreAJourBarre();
  }
}

// "input" pour les champs texte (à chaque frappe),
// "change" pour les cases à cocher et les listes déroulantes.
const estChoix = (el) => el.type === 'checkbox' || el.tagName === 'SELECT';
racine.addEventListener('input', (e) => {
  if (e.target.dataset.ajout) return saisieAjout(e.target, false);
  if (!estChoix(e.target)) surSaisie(e);
});
racine.addEventListener('change', (e) => {
  if (e.target.dataset.ajout) return saisieAjout(e.target, true);
  if (e.target.dataset.typeFrais) return basculerTypeFrais(e.target);
  if (estChoix(e.target)) surSaisie(e);
});

// « En % » <-> « Grille » sur un frais : la grille s'ouvre directement
function basculerTypeFrais(champ) {
  const chemin = champ.dataset.typeFrais;
  const cles = chemin.split('.');
  const index = Number(cles.pop());
  const liste = lire(etat.brouillon, cles.join('.'));
  liste[index] = changerTypeFrais(liste[index], champ.value);
  if (champ.value === 'bareme') baremesOuverts.add(chemin);
  etat.modifie = true;
  const y = window.scrollY;
  afficherEditeur();
  window.scrollTo(0, y);
}

// Formulaire « Ajouter un pays » : les valeurs vont dans etat.ajout
// (pas dans les tarifs tant que le pays n'est pas créé)
function saisieAjout(champ, changement) {
  if (!etat.ajout) return;
  const [cle, sousCle] = champ.dataset.ajout.split('.');
  if (sousCle) etat.ajout[cle][sousCle] = champ.value;
  else etat.ajout[cle] = champ.value;
  // L'admin corrige : l'ancien message d'erreur du formulaire disparaît
  if (etat.ajout.erreur) {
    etat.ajout.erreur = '';
    racine.querySelector('#formulaire-ajout .erreur')?.remove();
  }

  // Choix d'un pays : son nom français remplit « Nom affiché » (modifiable)
  if (cle === 'iso') {
    const choisi = listePaysDuMonde().find((p) => p.code === champ.value);
    if (choisi) etat.ajout.nom = choisi.nom;
  }
  // Les listes changent ce qui s'affiche dans le formulaire : on le redessine
  if (changement && champ.tagName === 'SELECT') {
    const y = window.scrollY;
    afficherEditeur();
    window.scrollTo(0, y);
  }
}

// Ouverture / fermeture d'un barème replié ("toggle" ne remonte pas : capture)
racine.addEventListener('toggle', (e) => {
  const bloc = e.target;
  if (!bloc.matches?.('details[data-replie]')) return;
  if (bloc.open) baremesOuverts.add(bloc.dataset.replie);
  else baremesOuverts.delete(bloc.dataset.replie);
  bloc.querySelector('summary').textContent = bloc.querySelector('summary').textContent.replace(/^(Voir ou modifier|Masquer)/, bloc.open ? 'Masquer' : 'Voir ou modifier');
}, true);

racine.addEventListener('click', async (e) => {
  const cible = e.target.closest('button');
  if (!cible) return;

  // Changement de service (MoneyUp / MTO) : les modifications en cours sont
  // conservées, et « Enregistrer » enregistre les deux services d'un coup.
  if (cible.dataset.onglet) {
    etat.onglet = cible.dataset.onglet;
    retenirOnglet(etat.onglet);
    afficherEditeur();
    window.scrollTo(0, 0);
    return;
  }

  // Ajout / suppression de lignes
  const action = cible.dataset.action;

  // ---- Ajouter / supprimer un pays
  if (action === 'ouvrir-ajout') {
    await chargerPaysDuMonde();
    etat.ajout = nouvelAjout(etat.onglet);
    afficherEditeur();
    racine.querySelector('#formulaire-ajout')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (action === 'fermer-ajout') {
    etat.ajout = null;
    afficherEditeur();
    return;
  }
  if (action === 'creer-pays') {
    creerPaysDepuisFormulaire();
    return;
  }
  if (action === 'supprimer-pays') {
    const index = Number(cible.dataset.index);
    const pays = etat.brouillon.pays[index];
    if (!pays || !confirm(`Supprimer ${pays.nom} ? Il disparaîtra du simulateur après « Enregistrer ».\n(Avant d'enregistrer, « Annuler les modifications » le fait revenir.)`)) return;
    etat.brouillon.pays.splice(index, 1);
    etat.modifie = true;
    annoncer('info', `${pays.nom} supprimé. Cliquez sur « Enregistrer » pour confirmer.`);
    const y = window.scrollY;
    afficherEditeur();
    window.scrollTo(0, y);
    return;
  }

  if (action) {
    const chemin = cible.dataset.chemin;
    if (action === 'supprimer') {
      const cles = chemin.split('.');
      const index = Number(cles.pop());
      lire(etat.brouillon, cles.join('.')).splice(index, 1);
    }
    if (action === 'ajouter-tranche') {
      const liste = lire(etat.brouillon, chemin);
      const derniere = liste[liste.length - 1];
      if (derniere && (derniere.jusqua === null || derniere.jusqua === undefined)) {
        // dernière tranche « et plus » : la nouvelle ligne se glisse juste avant
        const avant = liste[liste.length - 2];
        liste.splice(liste.length - 1, 0, { jusqua: (avant?.jusqua ?? 0) + 1000, frais: derniere.frais });
      } else {
        liste.push({ jusqua: (derniere?.jusqua ?? 0) + 1000, frais: derniere?.frais ?? 0 });
      }
    }
    if (action === 'copier-reseau') {
      // Les pays d'un même réseau (MTO) ont les mêmes conditions :
      // on recopie ce corridor vers les autres pays du réseau.
      const [, iPays, , sens] = chemin.split('.');
      const source = etat.brouillon.pays[Number(iPays)];
      const corridorSource = source.corridors[sens];
      const cibles = etat.brouillon.pays.filter((p) => p !== source && p.reseau === source.reseau && p.corridors[sens]);
      if (!confirm(`Recopier vers ${cibles.length} autres pays : ${cibles.map((p) => p.nom).join(', ')} ?`)) return;
      for (const p of cibles) {
        const cible = p.corridors[sens];
        if (sens === 'depuisMaroc') {
          // envoi : taux, barème de service et minimum.
          // Les frais OPÉRATEUR restent propres à chaque pays
          // (ex. Mali à 1 %, les autres à 1,5 %) : on ne les écrase pas.
          const operateursCible = cible.paliers[0]?.frais.filter((f) => f.categorie === 'operateur') ?? [];
          cible.paliers = structuredClone(corridorSource.paliers).map((pl) => ({
            ...pl,
            frais: [...pl.frais.filter((f) => f.categorie !== 'operateur'), ...structuredClone(operateursCible)],
          }));
          if (corridorSource.montantMinimum) cible.montantMinimum = structuredClone(corridorSource.montantMinimum);
        } else {
          // réception : le taux seulement (les frais propres au Mali sont gardés)
          cible.paliers.forEach((pl) => (pl.taux = structuredClone(corridorSource.paliers[0].taux)));
        }
      }
    }
    if (action === 'ajouter-palier') {
      const liste = lire(etat.brouillon, chemin);
      const copie = structuredClone(liste[liste.length - 1]);
      copie.aPartirDe = (copie.aPartirDe ?? 0) + 10000;
      liste.push(copie);
    }
    etat.modifie = true;
    const y = window.scrollY;
    afficherEditeur();
    window.scrollTo(0, y);
    return;
  }

  if (cible.id === 'annuler') {
    if (!confirm('Annuler toutes les modifications non enregistrées ?')) return;
    etat.brouillon = structuredClone(etat.original);
    etat.modifie = false;
    afficherEditeur();
  }

  if (cible.id === 'enregistrer') await enregistrer(cible);
});

// =========================================================
// CRÉATION D'UN PAYS (bouton « Créer le pays »)
// =========================================================
function creerPaysDepuisFormulaire() {
  const a = etat.ajout;
  const reseau = (etat.brouillon.reseaux ?? []).find((x) => x.id === a.reseau) ?? { id: a.reseau, nom: 'MoneyUp' };
  const refuser = (message) => {
    a.erreur = message;
    afficherEditeur();
    racine.querySelector('#formulaire-ajout')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (!a.nom.trim()) return refuser('Choisissez un pays (ou saisissez son nom).');
  const doublon = etat.brouillon.pays.find((p) =>
    (p.reseau ?? 'moneyup') === a.reseau && (p.nom.trim().toLowerCase() === a.nom.trim().toLowerCase() || (a.iso && p.iso === a.iso)));
  if (doublon) return refuser(`${doublon.nom} existe déjà dans ${reseau.nom}.`);
  if (!a.devise) return refuser('Choisissez la devise du pays.');

  let devise = a.devise;
  if (devise === '__nouvelle') {
    const n = a.nouvelleDevise;
    const code = n.code.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) return refuser('Le code de la devise doit faire 3 lettres (ex. MGA).');
    if (devisesConnues()[code]) return refuser(`La devise ${code} existe déjà : choisissez-la dans la liste.`);
    if (!n.nom.trim()) return refuser('Indiquez le nom de la devise (ex. Ariary malgache).');
    etat.brouillon.devises = {
      ...(etat.brouillon.devises ?? {}),
      [code]: { code, nom: n.nom.trim(), symbole: n.symbole.trim() || code, decimales: Number(n.decimales) },
    };
    devise = code;
  }

  const pays = creerPays({ ...a, devise }, etat.brouillon.pays, reseau.nom);
  etat.brouillon.pays.push(pays);
  etat.ajout = null;
  etat.modifie = true;
  annoncer('info', `${pays.nom} ajouté (masqué). Saisissez ses taux et ses frais, cliquez sur « Enregistrer », puis cochez « Pays visible sur le simulateur » et enregistrez de nouveau.`);
  afficherEditeur();
  racine.querySelector(`#fiche-${CSS.escape(pays.id)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// =========================================================
// 4. ENREGISTREMENT
// =========================================================
// Compare deux contenus sans tenir compte de l'ordre des clés
// (la base range les clés JSON dans son propre ordre)
function memeContenu(a, b) {
  const trier = (v) =>
    Array.isArray(v) ? v.map(trier)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, trier(v[k])]))
    : v;
  return JSON.stringify(trier(a)) === JSON.stringify(trier(b));
}

// Abandonne une requête qui ne répond pas (connexion coupée…)
function avecDelai(promesse, ms) {
  return Promise.race([
    promesse,
    new Promise((_, rejeter) => setTimeout(() => rejeter(new Error('le serveur ne répond pas')), ms)),
  ]);
}

const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

async function enregistrer(bouton) {
  if (verifierDonnees(etat.brouillon).length) return;
  bouton.disabled = true;
  bouton.textContent = 'Enregistrement…';
  annoncer('info', 'Enregistrement en cours…');

  try {
    // .eq('modifie_le', …) : on n'enregistre QUE si personne n'a modifié les
    // tarifs depuis qu'on les a chargés (autre onglet, autre appareil).
    // Sinon, on écraserait ses modifications sans le savoir.
    const { data, error } = await avecDelai(
      supabase
        .from('configuration')
        .update({ donnees: etat.brouillon })
        .eq('id', 1)
        .eq('modifie_le', etat.modifieLe)
        .select('donnees, modifie_le')
        .maybeSingle(),
      20000,
    );
    if (error) throw new Error(error.message);

    if (!data) {
      // Aucune ligne modifiée : tarifs changés ailleurs entre-temps, ou pas les droits
      const { data: actuel } = await supabase.from('configuration').select('modifie_le').eq('id', 1).maybeSingle();
      if (actuel && actuel.modifie_le !== etat.modifieLe) {
        annoncer('erreur', `Vos modifications n'ont PAS été enregistrées : les tarifs ont été modifiés ailleurs à ${heure(actuel.modifie_le)} (autre onglet ou autre appareil). Notez vos changements, rechargez la page (touche F5), puis refaites-les.`);
      } else {
        annoncer('erreur', "Vos modifications n'ont PAS été enregistrées : ce compte n'a pas les droits. Déconnectez-vous puis reconnectez-vous.");
      }
      return;
    }

    // Vérification : la base contient bien exactement ce qui a été envoyé
    if (!memeContenu(data.donnees, etat.brouillon)) {
      annoncer('erreur', "L'enregistrement n'a pas pu être confirmé. Rechargez la page (touche F5) pour voir les tarifs réellement en ligne.");
      return;
    }

    etat.original = data.donnees;
    etat.brouillon = structuredClone(data.donnees);
    etat.modifieLe = data.modifie_le;
    etat.modifie = false;
    annoncer('succes', `✓ Tarifs enregistrés à ${heure(data.modifie_le)}. Ils sont en ligne : rechargez le simulateur pour les voir.`);
    afficherEditeur();
  } catch (err) {
    annoncer('erreur', `Vos modifications n'ont PAS été enregistrées (${err.message}). Vérifiez votre connexion internet, puis cliquez à nouveau sur Enregistrer. Vos changements sont toujours à l'écran.`);
  } finally {
    // mettreAJourBarre remet le bon texte sur le bouton (« Enregistrer » ou « ✓ Enregistré »)
    if (racine.querySelector('#barre')) mettreAJourBarre();
    // On remonte en haut de la page pour bien voir le message (vert ou rouge)
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

// Bandeau de message bien visible sous la barre d'enregistrement.
// Il reste affiché jusqu'à la prochaine modification.
function annoncer(type, texte) {
  etat.annonce = texte ? { type, texte } : null;
  const zone = racine.querySelector('#annonce');
  if (!zone) return;
  zone.className = `annonce ${etat.annonce ? `annonce--${type}` : ''}`;
  zone.textContent = texte ?? '';
}

// =========================================================
// DÉMARRAGE
// =========================================================
async function demarrer() {
  if (!supabase) {
    cadre(`<div class="carte"><h1>Configuration manquante</h1>
      <p>Le fichier <code>.env.local</code> est absent ou incomplet. Voir <code>.env.example</code>.</p></div>`);
    return;
  }
  const { data: { session } } = await supabase.auth.getSession();
  if (session) ouvrirEspace();
  else afficherConnexion();
}

demarrer();