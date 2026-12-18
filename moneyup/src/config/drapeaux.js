// =========================================================
// DRAPEAUX
// Pays d'origine (Gabon, Mali…) : /drapeaux/<id>.svg (dessinés pour le projet)
// Pays ajoutés depuis l'admin   : /drapeaux-iso/<code>.svg (bibliothèque flag-icons)
//   "iso" = code du pays à 2 lettres, ex. "mg" pour Madagascar
// =========================================================

export function cheminDrapeau(pays) {
  return pays?.iso ? `/drapeaux-iso/${pays.iso}.svg` : `/drapeaux/${pays?.id}.svg`;
}