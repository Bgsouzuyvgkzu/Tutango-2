/** Browser-test harness only. Uses the real migration in embedded PostgreSQL;
 * substitutes Supabase Auth/PostgREST HTTP services with fixed test identities.
 * Never import into the app or deploy this server. No real credentials accepted. */
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create schema auth;
  create table auth.users(id uuid primary key);
  create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id));
  create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
  create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
  grant usage on schema auth,public to anon,authenticated;
  grant execute on function auth.jwt(),auth.uid() to anon,authenticated;`);
await db.exec(readFileSync(new URL("../../supabase/migrations/202610020001_encrypted_vault_sync.sql",import.meta.url),"utf8"));
const owners = [crypto.randomUUID(),crypto.randomUUID()];
for(const owner of owners) await db.query("insert into auth.users values($1)",[owner]);
const sessions = new Map<string,any>();
let serial = Promise.resolve();
const server = createServer((req,res)=>{
  res.setHeader("Access-Control-Allow-Origin","http://127.0.0.1:5182");
  res.setHeader("Access-Control-Allow-Headers","authorization,apikey,content-type,x-client-info");
  res.setHeader("Access-Control-Allow-Methods","GET,POST,OPTIONS");
  res.setHeader("Content-Type","application/json");
  if(req.method === "OPTIONS"){res.end();return;}
  const run = async()=>{
    await db.exec("reset role");
    const url = new URL(req.url!,"http://127.0.0.1:54329");
    if(url.pathname === "/health"){res.end('{}');return;}
    if(url.pathname === "/__test/session"){
      const owner=owners[Number(url.searchParams.get("owner") ?? 0)];
      if(!owner)throw new Error("Unknown test owner");
      const id=crypto.randomUUID(), exp=Math.floor(Date.now()/1000)+3600;
      await db.query("insert into auth.sessions values($1,$2)",[id,owner]);
      const claims={sub:owner,session_id:id,role:"authenticated",aud:"authenticated",exp};
      const token=[{alg:"HS256",typ:"JWT"},claims].map(v=>Buffer.from(JSON.stringify(v)).toString("base64url")).join(".")+".test-signature";
      const session={access_token:token,refresh_token:"test-refresh",expires_in:3600,expires_at:exp,token_type:"bearer",
        user:{id:owner,email:`student${owners.indexOf(owner)}@example.test`,aud:"authenticated",role:"authenticated",app_metadata:{provider:"google"},user_metadata:{},created_at:new Date().toISOString()}};
      sessions.set(token,{claims,session});res.end(JSON.stringify(session));return;
    }
    if(url.pathname === "/__test/ciphertext"){
      res.end(JSON.stringify((await db.query("select snapshot from public.vault_heads")).rows));return;
    }
    const auth=sessions.get(req.headers.authorization?.replace(/^Bearer /,"" ) ?? "");
    if(!auth){res.statusCode=401;res.end(JSON.stringify({message:"Test session required"}));return;}
    if(url.pathname === "/auth/v1/user"){res.end(JSON.stringify(auth.session.user));return;}
    if(url.pathname === "/auth/v1/logout"){
      await db.query("delete from auth.sessions where id=$1",[auth.claims.session_id]);
      res.end('{}');return;
    }
    await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify(auth.claims)]);
    await db.exec("set role authenticated");
    let body="";for await(const chunk of req)body+=chunk;
    const b=body ? JSON.parse(body) : {};
    const rpcs: Record<string,{sql:string;args:unknown[]}>={
      enroll_vault_device:{sql:"select public.enroll_vault_device($1) value",args:[b.p_label]},
      read_vault:{sql:"select public.read_vault() value",args:[]},
      write_vault:{sql:"select public.write_vault($1,$2,$3,$4,$5) value",args:[b.p_device_id,b.p_vault_id,b.p_expected_revision,b.p_operation_id,JSON.stringify(b.p_snapshot)]},
      revoke_vault_device:{sql:"select public.revoke_vault_device($1) value",args:[b.p_device_id]},
    };
    if(url.pathname === "/rest/v1/vault_devices"){
      res.end(JSON.stringify((await db.query("select id,label,created_at,revoked_at from public.vault_devices order by created_at desc")).rows));return;
    }
    const rpc=rpcs[url.pathname.replace("/rest/v1/rpc/","")];
    if(!rpc)throw new Error("Unsupported test endpoint");
    const result=await db.query<any>(rpc.sql,rpc.args);
    res.end(JSON.stringify(result.rows[0].value));
  };
  serial=serial.then(run).catch((err)=>{res.statusCode=400;res.end(JSON.stringify({message:err.message,code:err.code}));});
});
server.listen(54329,"127.0.0.1",()=>process.stdout.write("Cloud test harness ready\n"));
