import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const adminPassword = Deno.env.get("EVENTS_ADMIN_PASSWORD");
const supabase = supabaseUrl && serviceRoleKey
    ? createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false }
    })
    : null;

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function jsonResponse(body: unknown, status: number) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
}

async function passwordMatches(supplied: string, expected: string) {
    const encoder = new TextEncoder();
    const [suppliedHash, expectedHash] = await Promise.all([
        crypto.subtle.digest("SHA-256", encoder.encode(supplied)),
        crypto.subtle.digest("SHA-256", encoder.encode(expected))
    ]);
    const suppliedBytes = new Uint8Array(suppliedHash);
    const expectedBytes = new Uint8Array(expectedHash);
    let difference = supplied.length ^ expected.length;
    for (let index = 0; index < suppliedBytes.length; index++) {
        difference |= suppliedBytes[index] ^ expectedBytes[index];
    }
    return difference === 0;
}

function isValidDate(value: unknown): value is string {
    if (typeof value !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

Deno.serve(async request => {
    if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (request.method !== "POST") return jsonResponse({ error: "Metodo non supportato." }, 405);
    if (!supabase || !adminPassword || adminPassword.length < 20) {
        return jsonResponse({ error: "Configurazione accesso non disponibile." }, 503);
    }

    let payload: Record<string, unknown>;
    try {
        const body: unknown = await request.json();
        if (typeof body !== "object" || body === null || Array.isArray(body)) {
            return jsonResponse({ error: "Richiesta non valida." }, 400);
        }
        payload = body as Record<string, unknown>;
    } catch {
        return jsonResponse({ error: "Richiesta non valida." }, 400);
    }

    const password = payload.password;
    if (typeof password !== "string" || password.length > 512 ||
        !await passwordMatches(password, adminPassword)) {
        return jsonResponse({ error: "Password non valida." }, 401);
    }

    if (payload.action === "verify") return jsonResponse({ verified: true }, 200);

    const evento = payload.evento;
    const data = payload.data;
    if ((evento !== "giropizza" && evento !== "pranzo") || !isValidDate(data)) {
        return jsonResponse({ error: "Evento o data non validi." }, 400);
    }

    if (payload.action === "insert") {
        const { data: inserted, error } = await supabase
            .from("eventi_date")
            .insert({ evento, data })
            .select("evento, data")
            .single();
        if (error) {
            if (error.code === "23505") return jsonResponse({ error: "Questa data e gia presente." }, 409);
            console.error("Inserimento data evento non riuscito:", error);
            return jsonResponse({ error: "Impossibile salvare la data." }, 500);
        }
        return jsonResponse({ data: inserted }, 201);
    }

    if (payload.action === "delete") {
        const { data: deleted, error } = await supabase
            .from("eventi_date")
            .delete()
            .eq("evento", evento)
            .eq("data", data)
            .select("evento, data");
        if (error) {
            console.error("Eliminazione data evento non riuscita:", error);
            return jsonResponse({ error: "Impossibile eliminare la data." }, 500);
        }
        if (!deleted?.length) return jsonResponse({ error: "La data non esiste." }, 404);
        return jsonResponse({ deleted: true }, 200);
    }

    return jsonResponse({ error: "Operazione non valida." }, 400);
});
