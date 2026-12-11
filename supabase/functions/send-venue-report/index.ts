/**
 * Sends a venue report email from the POS (scheduled or Send now).
 *
 * Requires a signed-in Supabase user who owns / can access the venue, or a
 * platform admin. Secrets: RESEND_API_KEY, RESEND_FROM_EMAIL, PLATFORM_ADMIN_EMAILS
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

type VenueRow = {
  id: string;
  name: string;
  owner_user_id?: string | null;
  owner_email?: string | null;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return jsonError("Missing authorization", 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !supabaseAnonKey || !serviceKey) {
      return jsonError("Server misconfiguration", 500);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userErr,
    } = await userClient.auth.getUser();
    if (userErr || !user?.email || !user.id) {
      return jsonError("Unauthorized", 401);
    }

    const body = (await req.json()) as {
      licenseKey?: string;
      to?: string;
      subject?: string;
      html?: string;
      attachment?: {
        filename?: string;
        contentBase64?: string;
        contentType?: string;
      };
    };

    const licenseKey = String(body.licenseKey ?? "").trim();
    const to = String(body.to ?? "").trim().toLowerCase();
    const subject = String(body.subject ?? "").trim() || "Vyntex POS report";
    const html = String(body.html ?? "").trim();
    if (!licenseKey || !to.includes("@") || !html) {
      return jsonError("Invalid report email payload", 400);
    }

    const admin = createClient(supabaseUrl, serviceKey);
    let venue: VenueRow | null = null;

    const { data: byKey } = await admin
      .from("restaurants")
      .select("id, name, owner_user_id, owner_email")
      .eq("license_key", licenseKey)
      .maybeSingle();
    if (byKey?.id) {
      venue = byKey as VenueRow;
    } else {
      const { data: rows } = await admin.rpc("vyntex_restaurant_for_activation", {
        p_license: licenseKey,
      });
      const match = Array.isArray(rows) ? rows[0] : null;
      if (match?.id) {
        venue = {
          id: String(match.id),
          name: String(match.name ?? "Venue"),
          owner_user_id: match.owner_user_id ?? null,
          owner_email: match.owner_email ?? null,
        };
      }
    }
    if (!venue) {
      return jsonError("Unknown venue license", 404);
    }

    const email = user.email.toLowerCase();
    const adminListRaw = Deno.env.get("PLATFORM_ADMIN_EMAILS") ?? "";
    const adminSet = new Set(
      adminListRaw
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    );
    let allowed = adminSet.has(email);
    if (!allowed && venue.owner_user_id && venue.owner_user_id === user.id) {
      allowed = true;
    }
    if (
      !allowed &&
      venue.owner_email &&
      venue.owner_email.trim().toLowerCase() === email
    ) {
      allowed = true;
    }
    if (!allowed) {
      const { data: canAccess } = await userClient.rpc(
        "vyntex_user_can_access_restaurant",
        { p_restaurant_id: venue.id },
      );
      allowed = canAccess === true;
    }
    if (!allowed) {
      return jsonError("Forbidden", 403);
    }

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("RESEND_FROM_EMAIL");
    if (!resendKey || !from) {
      return jsonError(
        "Email service not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL.",
        503,
      );
    }

    const attachments = [];
    const filename = String(body.attachment?.filename ?? "").trim();
    const content = String(body.attachment?.contentBase64 ?? "").trim();
    if (filename && content) {
      attachments.push({
        filename,
        content,
        type:
          String(body.attachment?.contentType ?? "").trim() ||
          "application/vnd.ms-excel",
      });
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `${venue.name}: ${subject}`,
        html,
        attachments: attachments.length > 0 ? attachments : undefined,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return jsonError(`Email provider error: ${errText}`, 502);
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Send failed", 500);
  }
});

function jsonError(error: string, status: number) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
