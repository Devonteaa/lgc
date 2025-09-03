export async function onRequest(context) {
  const { env } = context;
  const mode = (env.SQUARE_ENV || "production").toLowerCase();
  const base = mode === "sandbox" ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com";
  const result = { ok:false, env: mode, checks: {} };

  try {
    if (!env.SQUARE_ACCESS_TOKEN) return json({ ...result, message: "SQUARE_ACCESS_TOKEN not set" }, 500);
    result.checks.token = true;

    const locRes = await fetch(`${base}/v2/locations`, { headers: { "Authorization": `Bearer ${env.SQUARE_ACCESS_TOKEN}`, "Square-Version":"2025-05-15" } });
    result.checks.locations_status = locRes.status;
    if (!locRes.ok) return json({ ...result, message: `Locations error ${locRes.status}` }, locRes.status);
    const locData = await locRes.json();
    const active = (locData.locations || []).find(l => l.status === "ACTIVE");
    result.location_id = env.SQUARE_LOCATION_ID || (active && active.id) || null;

    const catRes = await fetch(`${base}/v2/catalog/search`, {
      method: "POST", headers: { "Authorization": `Bearer ${env.SQUARE_ACCESS_TOKEN}`, "Content-Type":"application/json", "Square-Version":"2025-05-15" },
      body: JSON.stringify({ object_types:["ITEM"], limit:1 })
    });
    result.checks.catalog_status = catRes.status;
    if (!catRes.ok) return json({ ...result, message: `Catalog error ${catRes.status}` }, catRes.status);

    return json({ ...result, ok:true, message:"All good" }, 200);
  } catch (e) {
    return json({ ...result, message: e.message || String(e) }, 500);
  }
}
function json(obj, status=200) {
  return new Response(JSON.stringify(obj, null, 2), { status, headers: { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store" } });
}
