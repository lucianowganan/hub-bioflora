-- Migração 104: módulo Blog (admin do blog no Hub). Já aplicada pelo Claude via MCP. Idempotente.
create or replace function public.blog_eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis p where p.id = auth.uid() and p.papel = 'chefia')
      or exists (select 1 from perfis p join papeis pa on pa.chave = p.papel
                 join papel_permissoes pp on pp.papel_id = pa.id
                 join permissoes pm on pm.id = pp.permissao_id and pm.chave = 'modulo.blog'
                 where p.id = auth.uid());
$$;
insert into public.permissoes (chave, modulo, nome) values ('modulo.blog', 'Blog', 'Acessar o módulo') on conflict (chave) do nothing;
insert into public.papel_permissoes (papel_id, permissao_id)
select p.id, pm.id from public.papeis p, public.permissoes pm where p.chave = 'chefia' and pm.chave = 'modulo.blog' on conflict do nothing;
create table if not exists public.blog_iscas (
  chave text primary key check (chave ~ '^[a-z0-9-]{2,40}$'),
  ativo boolean not null default true,
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references auth.users(id)
);
alter table public.blog_iscas enable row level security;
drop policy if exists blog_iscas_admin_ler on public.blog_iscas;
create policy blog_iscas_admin_ler on public.blog_iscas for select to authenticated using (public.blog_eh_admin());
drop policy if exists blog_iscas_admin_inserir on public.blog_iscas;
create policy blog_iscas_admin_inserir on public.blog_iscas for insert to authenticated with check (public.blog_eh_admin());
drop policy if exists blog_iscas_admin_atualizar on public.blog_iscas;
create policy blog_iscas_admin_atualizar on public.blog_iscas for update to authenticated using (public.blog_eh_admin()) with check (public.blog_eh_admin());
drop policy if exists blog_iscas_admin_apagar on public.blog_iscas;
create policy blog_iscas_admin_apagar on public.blog_iscas for delete to authenticated using (public.blog_eh_admin());
drop policy if exists blog_newsletter_equipe_ler on public.blog_newsletter;
create policy blog_newsletter_equipe_ler on public.blog_newsletter for select to authenticated using (public.blog_eh_admin());
drop policy if exists blog_newsletter_equipe_atualizar on public.blog_newsletter;
create policy blog_newsletter_equipe_atualizar on public.blog_newsletter for update to authenticated using (public.blog_eh_admin()) with check (public.blog_eh_admin());
