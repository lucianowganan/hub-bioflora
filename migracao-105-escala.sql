-- 105: Escala da equipe (módulo dedicado dentro do Calendário Interno)
create table if not exists escala_pessoas(
  nome text primary key, setor text, inicio text, fim text, almoco_inicio text, almoco_fim text, ordem int default 0);
create table if not exists escala_dias(
  id uuid primary key default gen_random_uuid(),
  data date not null,
  pessoa text not null,            -- nome ou '*' (farmácia toda)
  tipo text not null check (tipo in ('folga','fechado','meio','ferias','afastado','trabalho')),
  inicio text, fim text, obs text,
  unique(data,pessoa));
create table if not exists escala_info(
  id uuid primary key default gen_random_uuid(),
  titulo text not null, texto text, ordem int default 0);
create index if not exists escala_dias_data on escala_dias(data);

alter table escala_pessoas enable row level security;
alter table escala_dias enable row level security;
alter table escala_info enable row level security;
do $$ declare t text; begin
 foreach t in array array['escala_pessoas','escala_dias','escala_info'] loop
  execute format('drop policy if exists %I on %I', t||'_ler', t);
  execute format('drop policy if exists %I on %I', t||'_chefia', t);
  execute format($p$create policy %I on %I for select to authenticated using (exists(select 1 from perfis p where p.id=auth.uid() and p.papel<>'sem_papel'))$p$, t||'_ler', t);
  execute format('create policy %I on %I for all to authenticated using (is_chefia()) with check (is_chefia())', t||'_chefia', t);
 end loop; end $$;
