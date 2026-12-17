-- =========================================================
-- MTO – Frais de service au-delà de 1 000 000 FCFA (demande du 17/12/2026)
-- À exécuter UNE FOIS dans Supabase : SQL Editor > New query > coller > Run
--
-- Pour les 7 pays MTO, barème de service à l'ENVOI :
--   - la dernière tranche (150 DH) s'arrête à 1 000 000 FCFA ;
--   - au-delà, chaque million complet coûte 150 DH et le reste suit
--     le barème (option "cycle", comme Mixx by Yas au Togo).
-- Les autres tranches, taux et frais ne sont PAS modifiés.
-- Sans risque si on le relance.
-- =========================================================

do $$
declare
  d jsonb;
  i int;
  j int;
  f jsonb;
  n int;
begin
  select donnees into d from public.configuration where id = 1 for update;

  for i in 0 .. jsonb_array_length(d->'pays') - 1 loop
    if d->'pays'->i->>'reseau' = 'mto' then
      for j in 0 .. jsonb_array_length(d->'pays'->i->'corridors'->'depuisMaroc'->'paliers'->0->'frais') - 1 loop
        f := d->'pays'->i->'corridors'->'depuisMaroc'->'paliers'->0->'frais'->j;
        if f->>'id' = 'service' and f->>'type' = 'bareme' then
          n := jsonb_array_length(f->'bareme');
          -- dernière tranche : « et plus » devient « jusqu'à 1 000 000 »
          d := jsonb_set(d, array['pays', i::text, 'corridors', 'depuisMaroc', 'paliers', '0', 'frais', j::text, 'bareme', (n - 1)::text, 'jusqua'], '1000000'::jsonb);
          -- au-delà : on reprend le barème par blocs d'un million
          d := jsonb_set(d, array['pays', i::text, 'corridors', 'depuisMaroc', 'paliers', '0', 'frais', j::text, 'cycle'], 'true'::jsonb);
        end if;
      end loop;
    end if;
  end loop;

  update public.configuration set donnees = d where id = 1;
end $$;

-- Vérification : 7 lignes, avec 1000000 | 150 | true
select p->>'nom' as pays,
       f->'bareme'->-1->>'jusqua' as derniere_tranche_jusqua,
       f->'bareme'->-1->>'frais'  as frais_dh,
       f->>'cycle'                 as cycle
from public.configuration,
     jsonb_array_elements(donnees->'pays') p,
     jsonb_array_elements(p->'corridors'->'depuisMaroc'->'paliers'->0->'frais') f
where p->>'reseau' = 'mto' and f->>'id' = 'service';