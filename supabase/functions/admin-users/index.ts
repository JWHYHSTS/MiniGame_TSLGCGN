// admin-users — privileged account actions that need the service role.
// Authorisation is decided by the DATABASE using the caller's own JWT
// (public.admin_begin_password_reset checks admin role, active status and the MFA rule,
// and writes the audit log). Only after that succeeds is the service role used.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, json } from "../_shared/cors.ts";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
function tempPassword(len = 12): string {
  const out: string[] = [];
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  for (const n of buf) out.push(ALPHABET[n % ALPHABET.length]);
  // guarantee at least one digit and one letter
  out[0] = "ABCDEFGHJKLMNPQRSTUVWXYZ"[buf[0] % 24];
  out[len - 1] = "23456789"[buf[len - 1] % 8];
  return out.join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method_not_allowed" }, 405);
  const auth = req.headers.get("authorization") ?? "";
  if (!/^Bearer\s+\S+$/.test(auth)) return json(req, { error: "unauthorized" }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json(req, { error: "invalid_input" }, 400); }

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const asCaller = createClient(url, anonKey, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });

  if (body.action === "reset_password") {
    const requestId = String(body.request_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(requestId)) return json(req, { error: "invalid_input" }, 400);
    const { data: studentId, error } = await asCaller.rpc("admin_begin_password_reset", {
      p_request: requestId,
      p_note: String(body.note ?? "").slice(0, 500) || null,
    });
    if (error || !studentId) {
      const forbidden = error?.code === "42501";
      return json(req, { error: forbidden ? "forbidden" : "cannot_reset", detail: forbidden ? undefined : error?.message }, forbidden ? 403 : 400);
    }
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const pw = tempPassword();
    const { error: upErr } = await admin.auth.admin.updateUserById(String(studentId), { password: pw });
    if (upErr) {
      console.error("reset_password update failed", upErr.status ?? "");
      return json(req, { error: "update_failed" }, 500);
    }
    // Revoke the student's existing sessions so an old device cannot keep using the account.
    await admin.rpc("svc_revoke_sessions", { p_user: String(studentId) });
    // The temporary password is returned ONCE to the admin's screen; it is not logged or stored.
    return json(req, { ok: true, temporary_password: pw });
  }
  return json(req, { error: "unknown_action" }, 400);
});
