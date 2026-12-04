// student-signup — creates a STUDENT account from username + password (no email, no approval).
// Runs with the service role (auto-injected by Supabase; never shipped to the browser).
// A row in the reserved student namespace only becomes a STUDENT when the server-only flag
// app_metadata.pdk_flow = 'student-signup' is written (DB triggers handle_new_user /
// handle_student_flag). End users can never write app_metadata.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, json, sha256Hex } from "../_shared/cors.ts";

const DOMAIN = "student.phaodaicokhi.invalid";
const RESERVED = new Set(["admin", "administrator", "root", "system", "support", "teacher", "giaovien", "quantri", "guest", "khach", "null", "undefined"]);

function clean(s: unknown, max: number): string {
  return String(s ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function validate(body: Record<string, unknown>) {
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const name = clean(body.name, 60);
  const className = clean(body.className, 40);
  const errors: string[] = [];
  if (!/^[a-z0-9_]{3,20}$/.test(username) || /^_|_$/.test(username)) errors.push("username");
  else if (RESERVED.has(username)) errors.push("username_reserved");
  if (password.length < 8 || password.length > 72 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) errors.push("password");
  if (password.toLowerCase().includes(username) && username.length >= 3) errors.push("password_contains_username");
  if (name.length < 2) errors.push("name");
  return { username, password, name, className, errors };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method_not_allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 2000) return json(req, { error: "invalid_input" }, 400);
    body = JSON.parse(text);
  } catch {
    return json(req, { error: "invalid_input" }, 400);
  }
  // Honeypot field: real forms leave it empty.
  if (body.website) return json(req, { ok: true }, 200);

  const v = validate(body);
  if (v.errors.length) return json(req, { error: "invalid_input", fields: v.errors }, 400);

  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // Rate limit by hashed IP (raw IP is never stored) and globally.
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const ipKey = "signup:ip:" + (await sha256Hex("pdk-salt:" + ip)).slice(0, 32);
  const [{ data: okIp }, { data: okAll }] = await Promise.all([
    admin.rpc("svc_rate_ok", { p_key: ipKey, p_max: 8, p_window_seconds: 3600 }),
    admin.rpc("svc_rate_ok", { p_key: "signup:all", p_max: 400, p_window_seconds: 3600 }),
  ]);
  if (okIp !== true || okAll !== true) return json(req, { error: "rate_limited" }, 429);

  const { data: existing } = await admin.from("profiles").select("id").eq("username", v.username).maybeSingle();
  if (existing) return json(req, { error: "username_taken" }, 409);

  // A public sign-up into the student namespace can never be confirmed or sign in; remove such a
  // placeholder so nobody can reserve a username (server-flagged accounts are never touched).
  await admin.rpc("svc_clear_student_squatter", { p_email: `${v.username}@${DOMAIN}` });

  const { error } = await admin.auth.admin.createUser({
    email: `${v.username}@${DOMAIN}`,
    password: v.password,
    email_confirm: true,
    app_metadata: { pdk_flow: "student-signup", pdk_username: v.username, pdk_name: v.name, pdk_class: v.className },
  });
  if (error) {
    const msg = String(error.message || "").toLowerCase();
    if (msg.includes("already") || msg.includes("exists") || msg.includes("duplicate")) return json(req, { error: "username_taken" }, 409);
    if (msg.includes("password")) return json(req, { error: "invalid_input", fields: ["password"] }, 400);
    console.error("student-signup failed", error.status ?? "", (error as { code?: string }).code ?? "");
    return json(req, { error: "signup_failed" }, 500);
  }
  return json(req, { ok: true, username: v.username }, 201);
});
