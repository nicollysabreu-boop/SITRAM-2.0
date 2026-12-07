create table if not exists public.inventarios (
 id uuid primary key default gen_random_uuid(), responsavel uuid not null default auth.uid(),
 iniciado_em timestamptz not null default now(), finalizado_em timestamptz
);
create table if not exists public.inventario_itens (
 inventario_id uuid not null references public.inventarios(id), livro_id bigint not null references public.livros(id),
 sku text not null, titulo text not null, local_esperado text, quantidade_esperada integer not null,
 local_contado text not null check (local_contado ~ '^C[1-4]N[1-5]$'), quantidade_contada integer not null check (quantidade_contada >= 0),
 conferido_em timestamptz not null default now(), primary key(inventario_id,livro_id)
);
alter table public.inventarios enable row level security;
alter table public.inventario_itens enable row level security;
revoke all on public.inventarios, public.inventario_itens from anon, authenticated;
grant select on public.inventarios, public.inventario_itens to authenticated;
grant insert on public.inventarios to authenticated;
grant update(finalizado_em) on public.inventarios to authenticated;
create policy inv_leitura on public.inventarios for select to authenticated using (exists(select 1 from public.perfis p where p.id=auth.uid() and p.ativo));
create policy inv_criar on public.inventarios for insert to authenticated with check (responsavel=auth.uid() and finalizado_em is null and exists(select 1 from public.perfis p where p.id=auth.uid() and p.ativo and p.cargo in ('administrador','operador')));
create policy inv_fechar on public.inventarios for update to authenticated using (responsavel=auth.uid() and finalizado_em is null and exists(select 1 from public.perfis p where p.id=auth.uid() and p.ativo and p.cargo in ('administrador','operador'))) with check (responsavel=auth.uid() and finalizado_em is not null);
create policy inv_itens_leitura on public.inventario_itens for select to authenticated using (exists(select 1 from public.perfis p where p.id=auth.uid() and p.ativo));
create or replace function public.conferir_inventario(p_inv uuid,p_livro bigint,p_local text,p_qtd integer) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.perfis where id=auth.uid() and ativo and cargo in ('administrador','operador')) then raise exception 'Acesso negado'; end if;
 perform 1 from public.inventarios where id=p_inv and responsavel=auth.uid() and finalizado_em is null for update;
 if not found then raise exception 'Inventário indisponível'; end if;
 insert into public.inventario_itens(inventario_id,livro_id,sku,titulo,local_esperado,quantidade_esperada,local_contado,quantidade_contada)
 select p_inv,id,codigo_catalogo,titulo,localizacao_original,quantidade_informada,p_local,p_qtd from public.livros where id=p_livro;
 if not found then raise exception 'Livro não encontrado'; end if;
end; $$;
revoke all on function public.conferir_inventario(uuid,bigint,text,integer) from public;
grant execute on function public.conferir_inventario(uuid,bigint,text,integer) to authenticated;

-- Lista congelada no início de cada inventário.
create table public.inventario_lista (
 inventario_id uuid not null references public.inventarios(id), livro_id bigint not null references public.livros(id), sku text not null, titulo text not null, local_esperado text, quantidade_esperada integer not null, primary key(inventario_id,livro_id)
);
alter table public.inventario_lista enable row level security;
revoke all on public.inventario_lista from anon, authenticated;
grant select (inventario_id,livro_id,sku,titulo) on public.inventario_lista to authenticated;
create policy inv_lista_leitura on public.inventario_lista for select to authenticated using (exists(select 1 from public.perfis p where p.id=auth.uid() and p.ativo));
create function public.inventario_snapshot() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.inventario_lista select new.id,id,codigo_catalogo,titulo,localizacao_original,quantidade_informada from public.livros;
 return new;
end; $$;
create trigger inv_snapshot after insert on public.inventarios for each row execute function public.inventario_snapshot();
create unique index inv_um_aberto on public.inventarios(responsavel) where finalizado_em is null;
create or replace function public.conferir_inventario(p_inv uuid,p_livro bigint,p_local text,p_qtd integer) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.perfis where id=auth.uid() and ativo and cargo in ('administrador','operador')) then raise exception 'Acesso negado'; end if;
 perform 1 from public.inventarios where id=p_inv and responsavel=auth.uid() and finalizado_em is null for update;
 if not found then raise exception 'Inventário indisponível'; end if;
 insert into public.inventario_itens(inventario_id,livro_id,sku,titulo,local_esperado,quantidade_esperada,local_contado,quantidade_contada)
 select p_inv,livro_id,sku,titulo,local_esperado,quantidade_esperada,p_local,p_qtd from public.inventario_lista where inventario_id=p_inv and livro_id=p_livro
 on conflict(inventario_id,livro_id) do update set local_contado=excluded.local_contado,quantidade_contada=excluded.quantidade_contada,conferido_em=now();
 if not found then raise exception 'Livro fora da lista inicial'; end if;
end; $$;
