-- 106: Bioflora Local Intelligence — prova de conceito (grade no Google Maps via DataForSEO)
-- Leitura: chefia ou permissão modulo.lsi. Resultados, pontos e consumo: só a Edge Function (service role).

create table if not exists lsi_companies(
  id uuid primary key default gen_random_uuid(), nome text not null, criado_em timestamptz default now());
create table if not exists lsi_locations(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lsi_companies(id) on delete cascade,
  nome text not null, place_id text unique, cid text, lat double precision, lng double precision,
  endereco text, ativo boolean default true, criado_em timestamptz default now());
create table if not exists lsi_businesses(
  id uuid primary key default gen_random_uuid(),
  place_id text unique, cid text, nome text, categoria text, endereco text,
  lat double precision, lng double precision, merged_into uuid references lsi_businesses(id),
  visto_primeiro timestamptz default now(), visto_ultimo timestamptz default now());
create unique index if not exists lsi_businesses_cid on lsi_businesses(cid) where place_id is null and cid is not null;
create table if not exists lsi_settings(
  company_id uuid primary key references lsi_companies(id) on delete cascade,
  limite_mensal_usd numeric not null default 5,
  preco_unitario jsonb not null default '{"dataforseo":{"standard":0.0006,"priority":0.0012,"live":0.002}}');
create table if not exists lsi_scans(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lsi_companies(id),
  provider text not null, modo text not null,
  status text not null default 'processando' check (status in ('processando','concluida','parcial','falhou')),
  config jsonb not null, config_hash text not null,
  custo_estimado numeric, custo_real numeric,
  criado_por uuid default auth.uid(), criado_em timestamptz default now(), concluida_em timestamptz);
create index if not exists lsi_scans_data on lsi_scans(company_id, criado_em desc);
create table if not exists lsi_scan_points(
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references lsi_scans(id) on delete cascade,
  i int not null, j int not null, lat double precision not null, lng double precision not null,
  status text not null default 'pendente' check (status in ('pendente','ok','falha')),
  tentativas int default 0, erro text, coletado_em timestamptz, resposta jsonb,
  unique(scan_id,i,j));
create table if not exists lsi_point_results(
  point_id uuid not null references lsi_scan_points(id) on delete cascade,
  posicao int not null, business_id uuid not null references lsi_businesses(id),
  nota numeric, avaliacoes int, categoria text,
  primary key(point_id,posicao));
create index if not exists lsi_point_results_bus on lsi_point_results(business_id);
create table if not exists lsi_api_usage(
  id uuid primary key default gen_random_uuid(),
  provider text not null, modo text, scan_id uuid references lsi_scans(id) on delete set null,
  point_id uuid references lsi_scan_points(id) on delete set null,
  custo numeric not null default 0, status_http int, criado_em timestamptz default now());
create index if not exists lsi_api_usage_data on lsi_api_usage(criado_em);

-- RLS
do $$ declare t text; begin
 foreach t in array array['lsi_companies','lsi_locations','lsi_businesses','lsi_settings','lsi_scans','lsi_scan_points','lsi_point_results','lsi_api_usage'] loop
  execute format('alter table %I enable row level security', t);
  execute format('drop policy if exists %I on %I', t||'_ler', t);
  execute format('create policy %I on %I for select to authenticated using (is_chefia() or tem_permissao(auth.uid(), ''modulo.lsi''))', t||'_ler', t);
 end loop; end $$;
-- a chefia confirma qual negócio é a unidade (place_id) e ajusta o limite
drop policy if exists lsi_locations_chefia on lsi_locations;
create policy lsi_locations_chefia on lsi_locations for all to authenticated using (is_chefia()) with check (is_chefia());
drop policy if exists lsi_settings_chefia on lsi_settings;
create policy lsi_settings_chefia on lsi_settings for update to authenticated using (is_chefia()) with check (is_chefia());

-- permissão do módulo (Cargos & Permissões); por padrão só a chefia
insert into permissoes(chave,modulo,nome) select 'modulo.lsi','Local Intelligence','Acessar o módulo'
 where not exists(select 1 from permissoes where chave='modulo.lsi');
insert into papel_permissoes(papel_id,permissao_id)
 select pa.id,pe.id from papeis pa, permissoes pe where pe.chave='modulo.lsi' and pa.chave='chefia'
 and not exists(select 1 from papel_permissoes x where x.papel_id=pa.id and x.permissao_id=pe.id);

-- empresa e matriz
insert into lsi_companies(nome) select 'Bioflora' where not exists(select 1 from lsi_companies where nome='Bioflora');
insert into lsi_locations(company_id,nome,endereco)
 select id,'Matriz','R. Francisco Masseli, 426 - Centro, Itajubá - MG' from lsi_companies c where nome='Bioflora'
 and not exists(select 1 from lsi_locations l where l.company_id=c.id);
insert into lsi_settings(company_id) select id from lsi_companies where nome='Bioflora' on conflict do nothing;
