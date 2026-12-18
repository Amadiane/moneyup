// =========================================================
// Copie les drapeaux de TOUS les pays (bibliothèque flag-icons, licence MIT)
// dans public/drapeaux-iso/, pour l'ajout de pays depuis l'admin.
//
// Lancé automatiquement avant "npm run dev" et "npm run build" (voir
// package.json : predev / prebuild), donc aussi sur Vercel.
// Le dossier n'est pas envoyé sur GitHub (.gitignore) : il est recréé.
//
// Crée aussi liste.json : la liste des codes pays (ex. "mg" = Madagascar),
// lue par l'admin pour proposer les pays.
// =========================================================

import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../node_modules/flag-icons/flags/4x3/', import.meta.url));
const cible = fileURLToPath(new URL('../public/drapeaux-iso/', import.meta.url));

mkdirSync(cible, { recursive: true });
cpSync(source, cible, { recursive: true });

// Codes à 2 lettres seulement : les vrais pays (pas "eu", "un", "gb-eng"…)
const NON_PAYS = new Set(['eu', 'un', 'xx', 'arab', 'asean', 'cefta', 'eac', 'pc', 'sh-ac', 'sh-hl', 'sh-ta']);
const codes = readdirSync(cible)
  .filter((f) => /^[a-z]{2}\.svg$/.test(f))
  .map((f) => f.slice(0, 2))
  .filter((c) => !NON_PAYS.has(c));

writeFileSync(`${cible}liste.json`, JSON.stringify(codes));
console.log(`Drapeaux : ${codes.length} pays copiés dans public/drapeaux-iso/`);