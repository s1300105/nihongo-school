// Demo-only stand-in for Supabase (REST subset, auth user lookup, storage signed URLs) and for the
// Claude Messages API (scripted replies). Runs locally; never used in production.
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import pg from "pg";

const SECRET = process.env.JWT_SECRET;
const STORAGE = process.env.STORAGE_DIR;
const PORT = Number(process.env.PORT || 54321);
const pool = new pg.Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT),
  user: "postgres",
  database: "postgres",
  max: 10,
  options: "-c TimeZone=UTC",
});
pg.types.setTypeParser(114, (v) => v); // keep json as text; we parse jsonb ourselves
const IDENT = /^[a-z_][a-z0-9_]*$/;

// ---------------------------------------------------------------- schema
let schema;
async function loadSchema() {
  const cols = await pool.query(`select c.relname t, a.attname c from pg_attribute a join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','v') and a.attnum > 0 and not a.attisdropped`);
  const fks = await pool.query(`select cl.relname t, a.attname c, fcl.relname ft, fa.attname fc
    from pg_constraint k join pg_class cl on cl.oid = k.conrelid join pg_class fcl on fcl.oid = k.confrelid
    join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    join pg_attribute fa on fa.attrelid = k.confrelid and fa.attnum = k.confkey[1]
    where k.contype = 'f' and k.connamespace = 'public'::regnamespace and cardinality(k.conkey) = 1 and fcl.relnamespace = 'public'::regnamespace`);
  const pks = await pool.query(`select cl.relname t, array_agg(a.attname order by a.attnum) cols from pg_constraint k
    join pg_class cl on cl.oid = k.conrelid join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any(k.conkey)
    where k.contype = 'p' and k.connamespace = 'public'::regnamespace group by cl.relname`);
  const fns = await pool.query(`select p.proname, p.proretset, p.prorettype = 'void'::regtype as void,
    coalesce(p.proargnames, '{}') names, array(select format_type(x, null) from unnest(p.proargtypes) x) types
    from pg_proc p where p.pronamespace = 'public'::regnamespace`);
  schema = { cols: {}, fks: fks.rows, pks: {}, fns: {} };
  for (const r of cols.rows) (schema.cols[r.t] ??= new Set()).add(r.c);
  for (const r of pks.rows) schema.pks[r.t] = r.cols;
  for (const r of fns.rows) schema.fns[r.proname] = r;
}

// ---------------------------------------------------------------- select parsing
function splitTop(s) {
  const out = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

let aliasN = 0;
function selectList(table, spec, a) {
  const parts = splitTop(spec || "*");
  const out = [];
  for (const raw of parts) {
    const m = raw.match(/^(?:([a-z_][a-z0-9_]*):)?([a-z_][a-z0-9_]*)(?:!([a-z_]+))?\((.*)\)$/s);
    if (m) {
      const [, alias, rel, , inner] = m;
      out.push(`${embed(table, a, rel, inner)} as "${alias || rel}"`);
      continue;
    }
    if (raw === "*") { out.push(`${a}.*`); continue; }
    const c = raw.match(/^(?:([a-z_][a-z0-9_]*):)?([a-z_][a-z0-9_]*)$/);
    if (!c || !schema.cols[table]?.has(c[2])) throw httpError(400, "PGRST100", `bad select item ${raw} on ${table}`);
    out.push(`${a}."${c[2]}" as "${c[1] || c[2]}"`);
  }
  return out.join(", ");
}

function embed(table, a, rel, inner) {
  const viaCol = schema.fks.find((f) => f.t === table && f.c === rel);
  if (viaCol) {
    const b = `e${++aliasN}`;
    return `(select to_jsonb(x) from (select ${selectList(viaCol.ft, inner, b)} from public."${viaCol.ft}" ${b} where ${b}."${viaCol.fc}" = ${a}."${viaCol.c}") x)`;
  }
  if (!schema.cols[rel]) throw httpError(400, "PGRST200", `no relation ${rel}`);
  const b = `e${++aliasN}`;
  const many = schema.fks.find((f) => f.t === table && f.ft === rel);
  if (many) {
    return `(select to_jsonb(x) from (select ${selectList(rel, inner, b)} from public."${rel}" ${b} where ${b}."${many.fc}" = ${a}."${many.c}") x)`;
  }
  const one = schema.fks.find((f) => f.t === rel && f.ft === table);
  if (one) {
    return `coalesce((select jsonb_agg(to_jsonb(x)) from (select ${selectList(rel, inner, b)} from public."${rel}" ${b} where ${b}."${one.c}" = ${a}."${one.fc}") x), '[]'::jsonb)`;
  }
  throw httpError(400, "PGRST200", `no relationship between ${table} and ${rel}`);
}

// ---------------------------------------------------------------- filters
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
const OPS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };

function parseIn(v) {
  const inner = v.replace(/^\(/, "").replace(/\)$/, "");
  const out = [];
  let cur = "", q = false;
  for (const ch of inner) {
    if (ch === '"') { q = !q; continue; }
    if (ch === "," && !q) { out.push(cur); cur = ""; } else cur += ch;
  }
  if (cur !== "" || inner.endsWith(",")) out.push(cur);
  return out;
}

function whereClause(table, params, a, values) {
  const conds = [];
  for (const [key, raw] of params) {
    if (RESERVED.has(key)) continue;
    if (key === "or") {
      const parts = splitTop(raw.replace(/^\(/, "").replace(/\)$/, ""));
      const sub = parts.map((p) => { const d = p.indexOf("."); return whereClause(table, [[p.slice(0, d), p.slice(d + 1)]], a, values).replace(/^where /, ""); });
      conds.push(`(${sub.join(" or ")})`);
      continue;
    }
    // Filter on an embedded resource (cards.student_id with cards!inner(...)): an EXISTS on the related row.
    if (key.includes(".") && !key.startsWith("or")) {
      const [rel, col] = key.split(".");
      const fk = schema.fks.find((f) => f.t === table && f.ft === rel);
      if (!fk || !schema.cols[rel]?.has(col)) throw httpError(400, "PGRST100", `bad filter column ${key}`);
      const inner = whereClause(rel, [[col, raw]], "r1", values).replace(/^where /, "");
      conds.push(`exists (select 1 from public."${rel}" r1 where r1."${fk.fc}" = ${a}."${fk.c}" and ${inner})`);
      continue;
    }
    if (!IDENT.test(key) || !schema.cols[table]?.has(key)) throw httpError(400, "PGRST100", `bad filter column ${key}`);
    let v = raw, neg = false;
    if (v.startsWith("not.")) { neg = true; v = v.slice(4); }
    const dot = v.indexOf(".");
    const op = v.slice(0, dot), val = v.slice(dot + 1);
    const col = `${a}."${key}"`;
    let sql;
    if (OPS[op]) { values.push(val); sql = `${col} ${OPS[op]} $${values.length}`; }
    else if (op === "like" || op === "ilike") { values.push(val.replace(/\*/g, "%")); sql = `${col}::text ${op} $${values.length}`; }
    else if (op === "is") {
      const w = { null: "null", true: "true", false: "false" }[val];
      if (!w) throw httpError(400, "PGRST100", "bad is value");
      sql = `${col} is ${w}`;
    } else if (op === "cs") { values.push(val.replace(/^\{|\}$/g, "").split(",")); sql = `${col} @> $${values.length}`; }
    else if (op === "in") { values.push(parseIn(val)); sql = `${col} = any($${values.length})`; }
    else throw httpError(400, "PGRST100", `unsupported operator ${op}`);
    conds.push(neg ? `not (${sql})` : sql);
  }
  return conds.length ? `where ${conds.join(" and ")}` : "";
}

function orderClause(order, table, a) {
  if (!order) return "";
  return "order by " + order.split(",").map((o) => {
    const [c, ...mods] = o.split(".");
    if (!schema.cols[table]?.has(c)) throw httpError(400, "PGRST100", `bad order column ${c}`);
    const dir = mods.includes("desc") ? "desc" : "asc";
    const nulls = mods.includes("nullsfirst") ? " nulls first" : mods.includes("nullslast") ? " nulls last" : "";
    return `${a}."${c}" ${dir}${nulls}`;
  }).join(", ");
}

// ---------------------------------------------------------------- helpers
function httpError(status, code, message, extra = {}) {
  return Object.assign(new Error(message), { status, body: { code, message, details: null, hint: null, ...extra } });
}

function verifyJwt(token) {
  const [h, p, s] = (token || "").split(".");
  if (!s) return null;
  const expected = crypto.createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url");
  if (expected !== s) return null;
  const claims = JSON.parse(Buffer.from(p, "base64url").toString());
  if (claims.exp && claims.exp < Date.now() / 1000) return null;
  return claims;
}

function send(res, status, body, headers = {}) {
  const h = { "Access-Control-Allow-Origin": "*", ...headers };
  if (body === undefined || body === null) { res.writeHead(status, h); return res.end(); }
  const data = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json", ...h });
  res.end(data);
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

async function asUser(req, fn) {
  const auth = req.headers.authorization?.replace(/^Bearer /, "") || req.headers.apikey;
  const claims = verifyJwt(auth);
  if (!claims) throw httpError(401, "PGRST301", "JWT invalid");
  const role = ["anon", "authenticated", "service_role"].includes(claims.role) ? claims.role : "anon";
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select set_config('role', $1, true), set_config('request.jwt.claims', $2, true)", [role, JSON.stringify(claims)]);
    const out = await fn(client, role);
    await client.query("commit");
    return out;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    if (e.status) throw e;
    const status = { "23505": 409, "23503": 409, "42501": role === "anon" ? 401 : 403, P0001: 400 }[e.code] ?? 400;
    throw httpError(status, e.code, e.message, { details: e.detail ?? null, hint: e.hint ?? null });
  } finally {
    client.release();
  }
}

// ---------------------------------------------------------------- REST
async function rest(req, res, url) {
  const rel = url.pathname.replace(/^\/rest\/v1\//, "");
  const params = [...url.searchParams.entries()];
  const q = Object.fromEntries(params);
  const prefer = req.headers.prefer || "";
  const wantsObject = (req.headers.accept || "").includes("vnd.pgrst.object");

  if (rel.startsWith("rpc/")) {
    const name = rel.slice(4);
    const fn = schema.fns[name];
    if (!fn) throw httpError(404, "PGRST202", `function ${name} not found`);
    const args = req.method === "GET" ? q : JSON.parse((await readBody(req)).toString() || "{}");
    const values = [];
    const list = Object.entries(args).map(([k, v]) => {
      const i = fn.names.indexOf(k);
      if (i < 0) throw httpError(400, "PGRST202", `unknown argument ${k}`);
      values.push(v === null ? null : Array.isArray(v) && fn.types[i].endsWith("[]") ? v : typeof v === "object" ? JSON.stringify(v) : String(v));
      return `"${k}" => $${values.length}::${fn.types[i]}`;
    });
    const call = `public."${name}"(${list.join(", ")})`;
    return asUser(req, async (c) => {
      if (fn.proretset) {
        const r = await c.query(`select to_jsonb(x) j from ${call} x`, values);
        return send(res, 200, r.rows.map((x) => x.j));
      }
      if (fn.void) { await c.query(`select ${call}`, values); return send(res, 204); }
      const r = await c.query(`select to_jsonb(${call}) j`, values);
      // Scalars (a uuid, a number) go out as JSON, as PostgREST sends them.
      const j = r.rows[0].j;
      return typeof j === "object" && j !== null ? send(res, 200, j) : send(res, 200, JSON.stringify(j), { "Content-Type": "application/json" });
    });
  }

  const table = rel;
  if (!IDENT.test(table) || !schema.cols[table]) throw httpError(404, "42P01", `relation ${table} does not exist`);
  aliasN = 0;
  const values = [];
  const where = whereClause(table, params, "a0", values);

  return asUser(req, async (c) => {
    let source = `public."${table}"`;
    let cte = "";
    if (req.method === "POST" || req.method === "PATCH" || req.method === "DELETE") {
      const body = req.method === "DELETE" ? null : JSON.parse((await readBody(req)).toString() || "null");
      if (req.method === "POST") {
        const rows = Array.isArray(body) ? body : [body];
        const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
        for (const k of cols) if (!schema.cols[table].has(k)) throw httpError(400, "PGRST204", `unknown column ${k}`);
        values.push(JSON.stringify(rows));
        const colList = cols.map((k) => `"${k}"`).join(", ");
        let conflict = "";
        const res2 = prefer.match(/resolution=(merge|ignore)-duplicates/);
        if (res2) {
          const target = (q.on_conflict ? q.on_conflict.split(",") : schema.pks[table]).map((k) => `"${k.trim()}"`).join(", ");
          const updates = cols.filter((k) => !target.includes(`"${k}"`)).map((k) => `"${k}" = excluded."${k}"`);
          conflict = res2[1] === "ignore" || !updates.length
            ? `on conflict (${target}) do nothing`
            : `on conflict (${target}) do update set ${updates.join(", ")}`;
        }
        cte = `with m as (insert into public."${table}" as a0 (${colList}) select ${colList} from jsonb_populate_recordset(null::public."${table}", $${values.length}::jsonb) ${conflict} returning a0.*)`;
      } else if (req.method === "PATCH") {
        const cols = Object.keys(body);
        for (const k of cols) if (!schema.cols[table].has(k)) throw httpError(400, "PGRST204", `unknown column ${k}`);
        values.push(JSON.stringify(body));
        const sets = cols.map((k) => `"${k}" = r."${k}"`).join(", ");
        cte = `with m as (update public."${table}" a0 set ${sets} from jsonb_populate_record(null::public."${table}", $${values.length}::jsonb) r ${where} returning a0.*)`;
      } else {
        cte = `with m as (delete from public."${table}" a0 ${where} returning a0.*)`;
      }
      source = "m";
      if (!prefer.includes("return=representation")) {
        await c.query(`${cte} select count(*) from m`, values);
        return send(res, req.method === "POST" ? 201 : 204);
      }
      const r = await c.query(`${cte} select to_jsonb(x) j from (select ${selectList(table, q.select, "a0")} from m a0) x`, values);
      const rows = r.rows.map((x) => x.j);
      return send(res, req.method === "POST" ? 201 : 200, wantsObject ? rows[0] ?? null : rows);
    }

    // GET / HEAD
    let count = null;
    if (/count=(exact|planned|estimated)/.test(prefer)) {
      const r = await c.query(`select count(*)::int n from ${source} a0 ${where}`, values);
      count = r.rows[0].n;
    }
    const headers = { "Content-Range": `0-0/${count ?? "*"}` };
    if (req.method === "HEAD") return send(res, 200, null, headers);
    const limit = q.limit ? `limit ${Number(q.limit)}` : "";
    const offset = q.offset ? `offset ${Number(q.offset)}` : "";
    const sql = `select to_jsonb(x) j from (select ${selectList(table, q.select, "a0")} from ${source} a0 ${where} ${orderClause(q.order, table, "a0")} ${limit} ${offset}) x`;
    const r = await c.query(sql, values);
    const rows = r.rows.map((x) => x.j);
    if (wantsObject) {
      if (rows.length !== 1) {
        throw httpError(406, "PGRST116", "JSON object requested, multiple (or no) rows returned", {
          details: `The result contains ${rows.length} rows`,
        });
      }
      return send(res, 200, rows[0], headers);
    }
    return send(res, 200, rows, headers);
  });
}

// ---------------------------------------------------------------- storage
const MIME = { mp3: "audio/mpeg", pdf: "application/pdf", json: "application/json", txt: "text/plain", m4a: "audio/mp4" };
function storagePath(bucket, p) {
  const full = path.resolve(STORAGE, bucket, p);
  if (!full.startsWith(path.resolve(STORAGE))) throw httpError(400, "InvalidKey", "bad path");
  return full;
}

async function storage(req, res, url) {
  const rest = decodeURIComponent(url.pathname.replace(/^\/storage\/v1\//, ""));
  let m;
  if (req.method === "POST" && (m = rest.match(/^object\/sign\/([^/]+)$/))) {
    const { paths } = JSON.parse((await readBody(req)).toString());
    return send(res, 200, paths.map((p) => ({
      path: p,
      error: fs.existsSync(storagePath(m[1], p)) ? null : "Object not found",
      signedURL: fs.existsSync(storagePath(m[1], p)) ? `/object/sign/${m[1]}/${p}?token=demo` : null,
    })));
  }
  if (req.method === "POST" && (m = rest.match(/^object\/sign\/([^/]+)\/(.+)$/))) {
    await readBody(req);
    return send(res, 200, { signedURL: `/object/sign/${m[1]}/${m[2]}?token=demo` });
  }
  if (req.method === "GET" && (m = rest.match(/^object\/sign\/([^/]+)\/(.+)$/))) {
    const f = storagePath(m[1], m[2]);
    if (!fs.existsSync(f)) return send(res, 404, { error: "not found" });
    return send(res, 200, fs.readFileSync(f), { "Content-Type": MIME[f.split(".").pop()] ?? "application/octet-stream" });
  }
  if (req.method === "POST" && (m = rest.match(/^object\/upload\/sign\/([^/]+)\/(.+)$/))) {
    await readBody(req);
    return send(res, 200, { url: `/object/upload/sign/${m[1]}/${m[2]}?token=demo` });
  }
  if (req.method === "PUT" && (m = rest.match(/^object\/upload\/sign\/([^/]+)\/(.+)$/))) {
    const f = storagePath(m[1], m[2]);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, await readBody(req));
    return send(res, 200, { Key: `${m[1]}/${m[2]}` });
  }
  return send(res, 404, { error: "not supported in demo" });
}

// ---------------------------------------------------------------- auth
async function auth(req, res, url) {
  if (url.pathname === "/auth/v1/user") {
    const claims = verifyJwt(req.headers.authorization?.replace(/^Bearer /, ""));
    if (!claims?.sub) return send(res, 401, { code: 401, msg: "invalid JWT" });
    return send(res, 200, {
      id: claims.sub, aud: "authenticated", role: claims.role, email: claims.email,
      app_metadata: {}, user_metadata: {}, created_at: "2026-11-01T00:00:00Z",
    });
  }
  if (url.pathname === "/auth/v1/logout") return send(res, 204);
  if (url.pathname === "/auth/v1/otp" && req.method === "POST") { await readBody(req); return send(res, 200, {}); }
  const byId = /^\/auth\/v1\/admin\/users\/([0-9a-f-]{36})$/.exec(url.pathname);
  if (byId && req.method === "GET") {
    const r = await pool.query("select id, email from auth.users where id = $1", [byId[1]]);
    if (!r.rows[0]) return send(res, 404, { code: 404, msg: "User not found" });
    return send(res, 200, { id: r.rows[0].id, email: r.rows[0].email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-11-01T00:00:00Z" });
  }
  // Demo stand-ins for the admin "generate link" + "verify token hash" pair (no email is sent).
  if (url.pathname === "/auth/v1/admin/generate_link" && req.method === "POST") {
    const body = JSON.parse((await readBody(req)).toString() || "{}");
    const r = await pool.query("select id, email from auth.users where lower(email) = lower($1)", [body.email]);
    if (!r.rows[0]) return send(res, 404, { code: 404, msg: "User not found" });
    const u = r.rows[0];
    return send(res, 200, { id: u.id, email: u.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {},
      action_link: "", email_otp: "", hashed_token: `demo-${u.id}`, redirect_to: "", verification_type: body.type });
  }
  if (url.pathname === "/auth/v1/verify" && req.method === "POST") {
    const body = JSON.parse((await readBody(req)).toString() || "{}");
    const id = /^demo-([0-9a-f-]{36})$/.exec(body.token_hash ?? "")?.[1];
    const r = id ? await pool.query("select u.id, u.email, coalesce(array_agg(x.role::text) filter (where x.role is not null), '{}') roles from auth.users u left join public.user_roles x on x.user_id = u.id where u.id = $1 group by u.id", [id]) : { rows: [] };
    if (!r.rows[0]) return send(res, 403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" });
    const u = r.rows[0];
    const now = Math.floor(Date.now() / 1000);
    const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const hp = `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ sub: u.id, role: "authenticated", aud: "authenticated", email: u.email, app_roles: u.roles, iat: now, exp: now + 3600 })}`;
    const token = `${hp}.${crypto.createHmac("sha256", SECRET).update(hp).digest("base64url")}`;
    const user = { id: u.id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: {}, user_metadata: {}, created_at: "2026-11-01T00:00:00Z" };
    return send(res, 200, { access_token: token, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "demo", user });
  }
  return send(res, 400, { code: 400, msg: "not supported in demo" });
}

// ---------------------------------------------------------------- fake Claude
function scriptedReply(messages) {
  const last = messages[messages.length - 1];
  const text = typeof last.content === "string" ? last.content : last.content.map((b) => b.text ?? "").join("");
  const tail = text.split("\n\n").pop();
  if (tail.includes("[STEP 1] Session start")) {
    return "Hi Emma! Let's warm up with this week's expressions. 🌸\n\n**1.** \"I have a reservation.\" — How would you say this in Japanese?";
  }
  if (tail.startsWith("[STEP 1]")) {
    return "✅ いいですね！ 「予約しています」 is exactly right — ている shows the reservation is still in place.\n\n**2.** \"Could I leave my luggage here?\"";
  }
  if (tail.startsWith("[STEP 2")) {
    if (tail.includes("(Start role-play")) {
      return "（旅館のスタッフ）いらっしゃいませ。ようこそ、さくら旅館へ。ご予約のお名前をお願いします。";
    }
    return "（旅館のスタッフ）エマ様ですね。少々お待ちください。……申し訳ございません、お名前が見つかりません。ご予約はいつなさいましたか。\n\n💡 Tip: try 「〜で予約しているんですが」 to explain how you booked.";
  }
  return "Great work today! お疲れさまでした。\n\nYou used 予約している and 預ける naturally. Next time, watch the particle in 「大浴場はどこですか」. (I'm writing your summary now.)";
}

async function claude(req, res) {
  const body = JSON.parse((await readBody(req)).toString());
  const text = scriptedReply(body.messages);
  const usage = { input_tokens: 1800, output_tokens: Math.ceil(text.length / 2), cache_read_input_tokens: 1500, cache_creation_input_tokens: 0 };
  const message = { id: `msg_demo_${Date.now()}`, type: "message", role: "assistant", model: body.model, content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null, usage };
  if (!body.stream) return send(res, 200, message);
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
  const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  ev("message_start", { message: { ...message, content: [], stop_reason: null, usage: { ...usage, output_tokens: 1 } } });
  ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
  for (const piece of text.match(/[\s\S]{1,6}/g)) {
    ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: piece } });
    await new Promise((r) => setTimeout(r, 25));
  }
  ev("content_block_stop", { index: 0 });
  ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: usage.output_tokens } });
  ev("message_stop", {});
  res.end();
}

// ---------------------------------------------------------------- server
await loadSchema();
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === "OPTIONS") {
    res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" });
    return res.end();
  }
  try {
    if (url.pathname.startsWith("/rest/v1/")) return await rest(req, res, url);
    if (url.pathname.startsWith("/storage/v1/")) return await storage(req, res, url);
    if (url.pathname.startsWith("/auth/v1/")) return await auth(req, res, url);
    if (url.pathname === "/claude/v1/messages") return await claude(req, res);
    return send(res, 404, { error: "not found" });
  } catch (e) {
    if (!e.status) console.error(e);
    else console.error(req.method, url.pathname + url.search, e.body?.message);
    return send(res, e.status ?? 500, e.body ?? { message: String(e) });
  }
}).listen(PORT, "127.0.0.1", () => console.log(`demo gateway on :${PORT}`));
