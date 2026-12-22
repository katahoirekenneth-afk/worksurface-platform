# Usage: PSQL="psql -h HOST -p PORT -U postgres" bash supabase/tests/access-rules.sh  (on a scratch database with auth-shim.sql and the migrations applied)
P="${PSQL:-psql -U postgres} -tAq"
O=11111111-1111-1111-1111-111111111111 E=22222222-2222-2222-2222-222222222222 V=33333333-3333-3333-3333-333333333333 X=44444444-4444-4444-4444-444444444444
$P -c "insert into auth.users values ('$O','owner@ex.ug'),('$E','Editor@ex.ug'),('$V','viewer@ex.ug'),('$X','out@ex.ug')"
as(){ # as <uid|anon> <expect ok|fail|N rows> <sql>
  local who=$1 want=$2 sql=$3 role=authenticated; [ "$who" = anon ] && role=anon
  out=$($P -c "begin; set local role $role; select set_config('request.jwt.claim.sub','${who/anon/}',true); $sql; commit;" 2>&1 | tr "\n" " ")
  if echo "$out" | grep -q ERROR; then got=fail; else got=ok; fi
  case $want in ok|fail) [ $got = $want ] && r=PASS || r=FAIL;; *) [ "$(echo $out | awk "{print \$NF}")" = "$want" ] && r=PASS || r=FAIL;; esac
  printf '%s  %-7s %-5s %s => %s\n' $r ${who:0:4} $want "${sql:0:70}" "${out:0:80}"
}
ORG=$($P -c "begin; set local role authenticated; select set_config('request.jwt.claim.sub','$O',true); select public.ws_create_org('REI Kampala','Owner'); commit;" | sed -n 2p)
echo "org=$ORG"
as $O ok   "select public.ws_set_member('$ORG','editor@EX.ug','editor','Ed')"
as $O ok   "select public.ws_set_member('$ORG','viewer@ex.ug','viewer')"
as $O fail "select public.ws_set_member('$ORG','nobody@ex.ug','viewer')"
as $O fail "select public.ws_set_member('$ORG','out@ex.ug','owner')"
as $E fail "select public.ws_set_member('$ORG','out@ex.ug','viewer')"
as $X fail "select public.ws_set_member('$ORG','out@ex.ug','editor')"
as $E ok   "insert into ws_docs(org_id,collection,doc_id,data) values ('$ORG','tasks','t1','{\"id\":1}')"
as $E ok   "insert into ws_docs(org_id,collection,doc_id,data) values ('$ORG','tasks','t1','{\"id\":1,\"done\":2}') on conflict (org_id,collection,doc_id) do update set data=excluded.data"
as $E ok   "insert into ws_docs(org_id,collection,doc_id,data) values ('$ORG','ledger','L1','{\"ts\":1}')"
as $E 0 "with d as (update ws_docs set data='{}' where collection='ledger' returning 1) select count(*) from d"
as $E 0    "with d as (delete from ws_docs where collection='ledger' returning 1) select count(*) from d"
as $E fail "insert into ws_docs(org_id,collection,doc_id,data) values ('$ORG','config','wvu','{}')"
as $O ok   "insert into ws_docs(org_id,collection,doc_id,data) values ('$ORG','config','wvu','{\"peg\":3000}')"
as $V 3    "select count(*) from ws_docs"
as $V fail "insert into ws_docs(org_id,collection,doc_id,data) values ('$ORG','tasks','t9','{}')"
as $V 0    "with d as (update ws_docs set data='{}' where collection='tasks' returning 1) select count(*) from d"
as $X 0    "select count(*) from ws_docs"
as $X 0    "select count(*) from ws_members"
as $X fail "insert into ws_docs(org_id,collection,doc_id,data) values ('$ORG','tasks','t9','{}')"
as anon fail "select count(*) from ws_docs"
as anon 1  "select count(*) from todos"
as anon fail "insert into todos(title) values ('x')"
as $E fail "insert into ws_docs(org_id,collection,doc_id,data) values ('$ORG','bogus','a','{}')"
as $E fail "insert into ws_docs(org_id,collection,doc_id,data) values ('$ORG','tasks','t2','[1]')"
as $E "$E" "insert into ws_docs(org_id,collection,doc_id,data,updated_by) values ('$ORG','tasks','t3','{}','$O') returning updated_by"
as $E fail "update ws_docs set org_id=gen_random_uuid() where doc_id='t3'"
as $O fail "with d as (delete from ws_members where user_id='$E' returning 1) select count(*) from d"
as $O ok   "select public.ws_remove_member('$ORG','$V')"
as $V 0    "select count(*) from ws_docs"
as $O 2 "select count(*) from ws_members"
as $O ok   "select public.ws_create_org('B') ; select public.ws_create_org('C')"
as $O fail "select public.ws_create_org('D')"
as anon fail "select public.ws_create_org('anon org')"
