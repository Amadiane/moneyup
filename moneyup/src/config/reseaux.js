// =========================================================
// RÉSEAUX : MoneyUp et MTO
// ---------------------------------------------------------
// Chaque pays appartient à UN réseau (champ "reseau" dans tarifs.js ;
// sans ce champ, le pays est MoneyUp).
// Le simulateur affiche un onglet par réseau, MoneyUp par défaut.
//
// whatsapp  : numéro du service client du réseau, format international
//             sans "+" ni espaces. null = numéro des paramètres généraux.
// logoTexte : true si le logo contient déjà le nom (on n'écrit pas le nom à côté)
// =========================================================

export const RESEAUX = [
  { id: 'moneyup', nom: 'MoneyUp', logo: '/logo-moneyup.jpg', whatsapp: null },
  { id: 'mto', nom: 'MTO', logo: '/logo-mto.png', whatsapp: '212669848930', logoTexte: true },
];