begin;
create function public.payme_rpc(method text,params jsonb) returns jsonb language plpgsql set search_path=public as $$
declare
o payme_orders%rowtype;
stamp bigint:=floor(extract(epoch from clock_timestamp())*1000);
txid text:=params->>'id';
result jsonb;
begin
 if method='GetStatement' then
 select coalesce(jsonb_agg(jsonb_build_object('id',tx,'time',tx_time,'amount',amount,'account',jsonb_build_object('order_id',id),'create_time',created_ms,'perform_time',performed_ms,'cancel_time',canceled_ms,'transaction',id,'state',state,'reason',reason) order by tx_time),'[]') into result from payme_orders where tx_time between (params->>'from')::bigint and (params->>'to')::bigint;
 return jsonb_build_object('transactions',result);
 end if;
 if method in ('CheckPerformTransaction','CreateTransaction') then
 select * into o from payme_orders where id::text=params#>>'{account,order_id}' for update;
 if not found then return '{"error":-31050}';end if;
 if o.amount is distinct from (params->>'amount')::bigint then return '{"error":-31001}';end if;
 if o.state<>0 and (o.tx is distinct from txid or method='CheckPerformTransaction') then return '{"error":-31008}';end if;
 if o.state=0 and (o.created_at<now()-interval '30 minutes' or exists(select from subscriptions where user_id=o.user_id and paid_until>now())) then return '{"error":-31008}';end if;
 if method='CheckPerformTransaction' then return '{"allow":true}';end if;
 if txid is null or length(txid)>100 or params->>'time' is null then return '{"error":-32602}';end if;
 if o.state=0 then
 update payme_orders set state=1,tx=txid,created_ms=stamp,tx_time=(params->>'time')::bigint where id=o.id returning * into o;
 update customers set checkout_until=now()+interval '12 hours' where user_id=o.user_id;
 elsif o.state<>1 then return '{"error":-31008}';end if;
 elsif method in ('CheckTransaction','PerformTransaction','CancelTransaction') then
 select * into o from payme_orders where tx=txid for update;
 if not found then return '{"error":-31003}';end if;
 else return '{"error":-32601}';end if;
 if o.state=1 and stamp-o.created_ms>=43200000 then
 update payme_orders set state=-1,reason=4,canceled_ms=stamp where id=o.id returning * into o;
 update customers set checkout_until=null,checkout_url=null where user_id=o.user_id;
 end if;
 if method='PerformTransaction' then
 if o.state=1 then
 update payme_orders set state=2,performed_ms=stamp where id=o.id returning * into o;
 perform apply_event('payme-paid-'||txid,o.user_id,txid,'paid',jsonb_build_object('provider','payme','tier',o.tier,'currency','uzs','payment','payme-'||txid,'price',o.amount,'amount',o.amount,'interval',o.interval,'until',now()+case when o.interval='annual' then interval '1 year' else interval '1 month' end,'canceling',true,'subject','Payment received','body','Payme · '||txid||' · UZS '||(o.amount/100.0)::text));
 elsif o.state<>2 then return '{"error":-31008}';end if;
 elsif method='CancelTransaction' and o.state>0 then
 if o.state=2 then perform apply_event('payme-refund-'||txid,o.user_id,txid,'refund',jsonb_build_object('currency','uzs','payment','payme-'||txid,'amount',o.amount));else update customers set checkout_until=null,checkout_url=null where user_id=o.user_id;end if;
 update payme_orders set state=-state,reason=(params->>'reason')::int,canceled_ms=stamp where id=o.id returning * into o;
 end if;
 return jsonb_build_object('transaction',o.id,'state',o.state,'create_time',o.created_ms,'perform_time',o.performed_ms,'cancel_time',o.canceled_ms,'reason',o.reason);
exception when unique_violation then return '{"error":-31008}';
end $$;
revoke all on function public.payme_rpc(text,jsonb) from public,anon,authenticated;
grant execute on function public.payme_rpc(text,jsonb) to service_role;
commit;
