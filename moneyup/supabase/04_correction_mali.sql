-- =========================================================
-- Correction ponctuelle : Mali, ENVOI (Maroc -> Mali)
-- Frais opérateur Orange Money / Wave : 1,5 % -> 1 %
-- À exécuter dans Supabase : SQL Editor > New query > coller > Run
-- =========================================================

update public.configuration c
set donnees = jsonb_set(
  c.donnees,
  array['pays', (x.ip - 1)::text, 'corridors', 'depuisMaroc', 'paliers', '0', 'frais', (x.jf - 1)::text, 'valeur'],
  '1'::jsonb
)
from (
  select p.ip, f.jf
  from public.configuration,
       jsonb_array_elements(donnees->'pays') with ordinality as p(val, ip),
       jsonb_array_elements(p.val->'corridors'->'depuisMaroc'->'paliers'->0->'frais') with ordinality as f(val, jf)
  where id = 1 and p.val->>'id' = 'mali' and f.val->>'id' = 'operateur'
) x
where c.id = 1;

-- Vérification : doit afficher 1
select f->>'valeur' as frais_operateur_mali_envoi
from public.configuration,
     jsonb_array_elements(donnees->'pays') p,
     jsonb_array_elements(p->'corridors'->'depuisMaroc'->'paliers'->0->'frais') f
where p->>'id' = 'mali' and f->>'id' = 'operateur';