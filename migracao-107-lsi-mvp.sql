-- 107: Local Intelligence — MVP (áreas, palavras-chave, fila Standard, concorrentes, ações de marketing)

create table if not exists lsi_areas(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lsi_companies(id) on delete cascade,
  nome text not null,
  tipo text not null default 'bairro' check (tipo in ('bairro','cidade','regiao')),
  centro_lat double precision not null, centro_lng double precision not null,
  n int not null check (n in (3,5,7,9,11,13)),
  d_km numeric not null check (d_km > 0 and d_km <= 50),
  zoom int not null default 13 check (zoom between 11 and 15),
  profundidade int not null default 20 check (profundidade between 10 and 100),
  arquivada boolean not null default false,
  criado_em timestamptz default now(), atualizado_em timestamptz default now());

create table if not exists lsi_keyword_groups(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lsi_companies(id) on delete cascade,
  nome text not null, unique(company_id, nome));

create table if not exists lsi_keywords(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lsi_companies(id) on delete cascade,
  group_id uuid references lsi_keyword_groups(id) on delete set null,
  texto text not null,                       -- exato: acento e grafia contam (variações são palavras separadas)
  prioridade int not null default 2 check (prioridade between 1 and 3),
  ativo boolean not null default true,
  criado_em timestamptz default now(),
  unique(company_id, texto));

create table if not exists lsi_tracked_competitors(
  company_id uuid not null references lsi_companies(id) on delete cascade,
  business_id uuid not null references lsi_businesses(id) on delete cascade,
  primary key(company_id, business_id));

create table if not exists lsi_marketing_actions(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lsi_companies(id) on delete cascade,
  location_id uuid references lsi_locations(id) on delete set null,
  data date not null, descricao text not null,
  criado_por uuid default auth.uid(), criado_em timestamptz default now());

-- varreduras: área, palavra-chave, lote (várias palavras disparadas juntas), fila
alter table lsi_scans add column if not exists area_id uuid references lsi_areas(id) on delete set null;
alter table lsi_scans add column if not exists keyword_id uuid references lsi_keywords(id) on delete set null;
alter table lsi_scans add column if not exists lote_id uuid;
alter table lsi_scans drop constraint if exists lsi_scans_status_check;
alter table lsi_scans add constraint lsi_scans_status_check check (status in ('na_fila','processando','concluida','parcial','falhou'));
create index if not exists lsi_scans_area_kw on lsi_scans(area_id, keyword_id, criado_em desc);

alter table lsi_scan_points add column if not exists provider_task_id text;
alter table lsi_scan_points add column if not exists enviado_em timestamptz;
alter table lsi_scan_points add column if not exists reaproveitado_de uuid references lsi_scan_points(id) on delete set null;
alter table lsi_scan_points drop constraint if exists lsi_scan_points_status_check;
alter table lsi_scan_points add constraint lsi_scan_points_status_check check (status in ('pendente','enviado','ok','falha'));
create index if not exists lsi_scan_points_fila on lsi_scan_points(status) where status = 'enviado';

-- RLS: leitura igual ao resto do módulo; cadastros só a chefia
do $$ declare t text; begin
 foreach t in array array['lsi_areas','lsi_keyword_groups','lsi_keywords','lsi_tracked_competitors','lsi_marketing_actions'] loop
  execute format('alter table %I enable row level security', t);
  execute format('drop policy if exists %I on %I', t||'_ler', t);
  execute format('create policy %I on %I for select to authenticated using (is_chefia() or tem_permissao(auth.uid(), ''modulo.lsi''))', t||'_ler', t);
  execute format('drop policy if exists %I on %I', t||'_chefia', t);
  execute format('create policy %I on %I for all to authenticated using (is_chefia()) with check (is_chefia())', t||'_chefia', t);
 end loop; end $$;
-- juntar duplicados (merged_into) é decisão da chefia
drop policy if exists lsi_businesses_chefia on lsi_businesses;
create policy lsi_businesses_chefia on lsi_businesses for update to authenticated using (is_chefia()) with check (is_chefia());
drop policy if exists lsi_settings_chefia on lsi_settings;
create policy lsi_settings_chefia on lsi_settings for update to authenticated using (is_chefia()) with check (is_chefia());

-- Deduplicação: pontos já coletados com sucesso no mesmo dia (horário de Brasília), mesma palavra e mesma configuração
create or replace function lsi_pontos_do_dia(p_keyword text, p_zoom int, p_prof int, p_disp text, p_provider text)
returns table(point_id uuid, lat double precision, lng double precision)
language sql stable security definer set search_path = public as $$
  select distinct on (round(p.lat::numeric,5), round(p.lng::numeric,5)) p.id, p.lat, p.lng
  from lsi_scan_points p join lsi_scans s on s.id = p.scan_id
  where p.status = 'ok' and p.reaproveitado_de is null
    and s.config->>'keyword' = p_keyword and (s.config->>'zoom')::int = p_zoom
    and (s.config->>'profundidade')::int = p_prof and coalesce(s.config->>'dispositivo','desktop') = p_disp
    and s.provider = p_provider
    and (p.coletado_em at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date
  order by round(p.lat::numeric,5), round(p.lng::numeric,5), p.coletado_em desc;
$$;
revoke all on function lsi_pontos_do_dia(text,int,int,text,text) from public, anon, authenticated;

-- grupos iniciais (sem palavras — vocês cadastram)
insert into lsi_keyword_groups(company_id, nome)
select c.id, g from lsi_companies c, unnest(array['Manipulação geral','Veterinária','Drogaria']) g
where c.nome = 'Bioflora' on conflict do nothing;
-- a palavra usada na prova de conceito
insert into lsi_keywords(company_id, group_id, texto, prioridade)
select c.id, g.id, 'farmácia de manipulação', 1 from lsi_companies c join lsi_keyword_groups g on g.company_id=c.id and g.nome='Manipulação geral'
where c.nome='Bioflora' on conflict do nothing;
-- preço por modo (o celular custa o mesmo — a verificar na primeira varredura)
update lsi_settings set preco_unitario = '{"dataforseo":{"standard":0.0006,"priority":0.0012,"live":0.002}}'::jsonb;
grant execute on function lsi_pontos_do_dia(text,int,int,text,text) to service_role;
