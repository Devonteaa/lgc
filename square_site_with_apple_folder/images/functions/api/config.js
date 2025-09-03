export async function onRequest(context) {
  const { env, request } = context;
  try {
    const applicationId = env.SQUARE_APPLICATION_ID;
    const token = env.SQUARE_ACCESS_TOKEN;
    if (!applicationId || !token) return json({ error: "SQUARE_APPLICATION_ID and SQUARE_ACCESS_TOKEN must be set" }, 500, request);

    const mode = (env.SQUARE_ENV || "production").toLowerCase();
    const base = mode === "sandbox" ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com";

    let locationId = env.SQUARE_LOCATION_ID;
    if (!locationId) {
      const res = await fetch(`${base}/v2/locations`, { headers: { "Authorization": `Bearer ${token}`, "Square-Version":"2025-05-15" } });
      if (!res.ok) { const t = await res.text(); return json({ error: `Locations fetch failed: ${res.status} ${t}` }, res.status, request); }
      const data = await res.json();
      const active = (data.locations || []).find(l => l.status === "ACTIVE");
      if (!active) return json({ error: "No ACTIVE Square location found" }, 500, request);
      locationId = active.id;
    }
    return json({ applicationId, locationId, env: mode }, 200, request);
  } catch (err) { return json({ error: err.message || String(err) }, 500, request); }
}
function json(obj, status=200, request){ return new Response(JSON.stringify(obj), { status, headers: { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store" } }); }
