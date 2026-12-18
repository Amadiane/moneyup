-- =========================================================
-- MTO – Seuil de la tranche à 150 DH : 700 001 -> 600 001 FCFA (17/12/2026)
-- À exécuter dans Supabase APRÈS 05_mto_plafond_million.sql
-- (SQL Editor > New query > coller > Run)
--
-- Barème de service MTO à l'ENVOI, pour les 7 pays :
--   300 001 – 600 000 FCFA : 100 DH   (au lieu de 300 001 – 700 000)
--   600 001 – 1 000 000 FCFA : 150 DH (au lieu de 700 001 – 1 000 000)
-- Seule la tranche qui s'arrêtait à 700 000 est modifiée.
-- Sans risque si on le relance.
-- =========================================================

do $$
declare
  d jsonb;
  i int;
  j int;
  k int;
  f jsonb;
begin
  select donnees into d from public.configuration where id = 1 for update;

  for i in 0 .. jsonb_array_length(d->'pays') - 1 loop
    if d->'pays'->i->>'reseau' = 'mto' then
      for j in 0 .. jsonb_array_length(d->'pays'->i->'corridors'->'depuisMaroc'->'paliers'->0->'frais') - 1 loop
        f := d->'pays'->i->'corridors'->'depuisMaroc'->'paliers'->0->'frais'->j;
        if f->>'id' = 'service' and f->>'type' = 'bareme' then
          for k in 0 .. jsonb_array_length(f->'bareme') - 1 loop
            if (f->'bareme'->k->>'jusqua')::numeric = 700000 then
              d := jsonb_set(d, array['pays', i::text, 'corridors', 'depuisMaroc', 'paliers', '0', 'frais', j::text, 'bareme', k::text, 'jusqua'], '600000'::jsonb);
            end if;
          end loop;
        end if;
      end loop;
    end if;
  end loop;

  update public.configuration set donnees = d where id = 1;
end $$;

-- Vérification : 7 lignes, toutes avec 600000 puis 1000000
select p->>'nom' as pays,
       f->'bareme'->-2->>'jusqua' as tranche_100_dh_jusqua,
       f->'bareme'->-1->>'jusqua' as tranche_150_dh_jusqua
from public.configuration,
     jsonb_array_elements(donnees->'pays') p,
     jsonb_array_elements(p->'corridors'->'depuisMaroc'->'paliers'->0->'frais') f
where p->>'reseau' = 'mto' and f->>'id' = 'service';