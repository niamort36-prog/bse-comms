-- Vocabulaire Custom : nouveau type « unite » (écrans LISTE UNIT de l'arborescence), code U<n>.
do $$
declare c text;
begin
  for c in select conname from pg_constraint
    where conrelid = 'public.game_library'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%''objectif''%'
  loop
    execute format('alter table public.game_library drop constraint %I', c);
  end loop;
end $$;
alter table public.game_library add constraint game_library_type_check
  check (type in ('lieu', 'objectif', 'unite', 'vip', 'objet'));
