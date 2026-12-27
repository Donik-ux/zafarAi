begin;
create table public.profiles(id uuid primary key references auth.users on delete cascade,email text unique not null,name text not null default '',blocked boolean not null default false,created_at timestamptz default now());
create function public.sync_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,email,name) values(new.id,lower(new.email),left(coalesce(new.raw_user_meta_data->>'full_name',''),80))
 on conflict(id) do update set email=excluded.email;
 return new;
end $$;
create trigger vertex_profile after insert or update of email on auth.users for each row execute function public.sync_profile();
insert into public.profiles(id,email) select id,lower(email) from auth.users where email is not null;
create table public.settings(id smallint primary key check(id=1),value jsonb not null);
create table public.projects(id uuid primary key default gen_random_uuid(),owner_id uuid not null references public.profiles on delete cascade,name text not null,created_at timestamptz default now());
create table public.members(project_id uuid references public.projects on delete cascade,user_id uuid references public.profiles on delete cascade,primary key(project_id,user_id));
create table public.chats(id uuid primary key default gen_random_uuid(),owner_id uuid not null references public.profiles on delete cascade,project_id uuid references public.projects on delete cascade,title text not null,saved boolean default false,mode text not null,updated_at timestamptz not null default now());
create index chats_user on public.chats(owner_id,updated_at desc);
create index chats_project on public.chats(project_id);
create table public.messages(id bigint generated always as identity primary key,chat_id uuid not null references public.chats on delete cascade,role text not null check(role in ('user','assistant')),text text not null,files jsonb,attachment text,image text,created_at timestamptz default now());
create index messages_chat on public.messages(chat_id,id);
create table public.usage_log(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles on delete cascade,model text not null,input_tokens integer default 0,output_tokens integer default 0,cost numeric not null check(cost>=0),state text not null default 'reserved',created_at timestamptz default now());
create index usage_time on public.usage_log(created_at,user_id);
create table public.customers(user_id uuid primary key references public.profiles on delete cascade,stripe_id text unique,checkout_until timestamptz,checkout_url text,consented_at timestamptz,terms jsonb);
create table public.subscriptions(user_id uuid primary key references public.profiles on delete cascade,provider text not null,external_id text unique not null,tier text not null check(tier in ('pro','business')),paid_until timestamptz not null,amount bigint not null,currency text not null,interval text not null,canceling boolean default false,updated_at timestamptz default now());
create table public.events(id text primary key,created_at timestamptz default now());
create table public.payments(id text primary key,user_id uuid references public.profiles on delete set null,status text not null,amount bigint not null,currency text not null,fee bigint default 0,refunded bigint default 0,charge text unique,receipt text,created_at timestamptz default now());
create table public.mail(id text primary key,user_id uuid references public.profiles on delete cascade,subject text not null,body text not null,sent_at timestamptz,attempts int default 0,created_at timestamptz default now());
create table public.payme_orders(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles on delete cascade,tier text not null,amount bigint not null,interval text not null,tx text unique,state int default 0,reason int,created_ms bigint default 0,performed_ms bigint default 0,canceled_ms bigint default 0,tx_time bigint,created_at timestamptz default now());
-- Access is exclusively via authenticated server routes. No browser role can write billing, usage or membership.
do $$ declare t text;begin
foreach t in array array['profiles','settings','projects','members','chats','messages','usage_log','customers','subscriptions','events','payments','mail','payme_orders'] loop
execute format('alter table public.%I enable row level security',t);
execute format('revoke all on public.%I from anon,authenticated',t);
execute format('grant all on public.%I to service_role',t);
end loop; end $$;
grant usage,select on sequence public.messages_id_seq to service_role;
create function public.reserve_ai(uid uuid,model_name text,estimate numeric,msg_limit int,minute_limit int,budget numeric,global_budget numeric)
returns text language plpgsql set search_path=public as $$
declare since timestamptz:=date_trunc('month',now() at time zone 'utc') at time zone 'utc';rid uuid;
begin
 perform pg_advisory_xact_lock(7783001);
 if (select count(*) from usage_log where user_id=uid and created_at>now()-interval '1 minute')>=minute_limit then return 'RATE';end if;
 if (select count(*) from usage_log where user_id=uid and created_at>=since and state<>'failed')>=msg_limit then return 'LIMIT';end if;
 if estimate+(select coalesce(sum(cost),0) from usage_log where user_id=uid and created_at>=since)>budget or estimate+(select coalesce(sum(cost),0) from usage_log where created_at>=since)>global_budget then return 'BUDGET';end if;
 insert into usage_log(user_id,model,cost) values(uid,model_name,estimate) returning id into rid;return rid::text;
end $$;
create function public.checkout_lock(uid uuid,terms_in jsonb) returns boolean language plpgsql set search_path=public as $$
begin
 insert into customers(user_id) values(uid) on conflict do nothing;
 update customers set checkout_until=now()+interval '35 minutes',checkout_url=null,terms=terms_in,consented_at=now() where user_id=uid and coalesce(checkout_until,'epoch')<now() and not exists(select from subscriptions where user_id=uid and paid_until>now());
 return found;
end $$;
create function public.apply_event(eid text,uid uuid,sub_id text,kind text,details jsonb) returns boolean language plpgsql set search_path=public as $$
declare until_at timestamptz:=(details->>'until')::timestamptz;
begin
 insert into events(id) values(eid) on conflict do nothing;if not found then return false;end if;
 perform pg_advisory_xact_lock(hashtext(uid::text));
 if kind='paid' then
 insert into subscriptions(user_id,provider,external_id,tier,paid_until,amount,currency,interval,canceling)
 values(uid,details->>'provider',sub_id,details->>'tier',until_at,(details->>'price')::bigint,details->>'currency',details->>'interval',(details->>'canceling')::boolean)
 on conflict(user_id) do update set provider=excluded.provider,external_id=sub_id,tier=excluded.tier,paid_until=until_at,amount=excluded.amount,currency=excluded.currency,interval=excluded.interval,canceling=excluded.canceling,updated_at=now() where subscriptions.paid_until<=until_at;
 update customers set checkout_until=null,checkout_url=null where user_id=uid;
 elsif kind='status' then
 update subscriptions set canceling=(details->>'canceling')::boolean,updated_at=now() where user_id=uid and external_id=sub_id;
 elsif kind='refund' then
 update subscriptions set paid_until=least(paid_until,now()),canceling=true where user_id=uid and external_id=sub_id;
 end if;
 if kind in ('failed','paid','refund') then
 insert into payments(id,user_id,status,amount,currency,receipt,fee,charge) values(details->>'payment',uid,kind,(details->>'amount')::bigint,details->>'currency',details->>'receipt',coalesce((details->>'fee')::bigint,0),details->>'charge')
 on conflict(id) do update set status=excluded.status,amount=excluded.amount,receipt=excluded.receipt,fee=excluded.fee,charge=excluded.charge where payments.status='failed' or excluded.status='refund';
 end if;
 if details->>'subject' is not null then
 insert into mail(id,user_id,subject,body) values(eid,uid,details->>'subject',details->>'body');
 end if;
 return true;
end $$;
create function public.record_refund(eid text,cid text,refunded bigint) returns boolean language plpgsql set search_path=public as $$
begin
 insert into events(id) values(eid) on conflict do nothing;
 if not found then return false;end if;
 update payments p set refunded=greatest(p.refunded,$3) where p.charge=cid;
 if not found then raise exception 'Unknown payment';end if;
 return true;
end $$;
create function public.metrics() returns jsonb language sql set search_path=public as $$
 select jsonb_build_object('users',(select count(*) from profiles),'active',(select count(*) from subscriptions where paid_until>now()),'canceled',(select count(*) from subscriptions where canceling and provider='stripe'),
 'cost',(select coalesce(sum(cost),0) from usage_log),'tokens',(select coalesce(sum(input_tokens+output_tokens),0) from usage_log),
 'mrr',(select coalesce(jsonb_object_agg(currency,n),'{}') from (select currency,sum(amount::numeric/case when interval='annual' then 12 else 1 end) n from subscriptions where paid_until>now() and not canceling group by currency) s),
 'revenue',(select coalesce(jsonb_agg(s),'[]') from (select to_char(created_at,'YYYY-MM') as "month",currency,status,sum(amount) amount,sum(fee) fees,sum(refunded) refunds,count(*) count from payments group by 1,2,3 order by 1 desc) s))
$$;
do $$ declare f regprocedure;begin
for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('reserve_ai','checkout_lock','apply_event','metrics','record_refund','sync_profile') loop
execute format('revoke all on function %s from public,anon,authenticated',f);
execute format('grant execute on function %s to service_role',f);
end loop;end $$;
commit;
