export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== "POST") return json({ error: "Use POST" }, 405, request);

  try {
    const body = await request.json();
    const token = env.SQUARE_ACCESS_TOKEN;
    if (!token) return json({ error: "SQUARE_ACCESS_TOKEN not set" }, 500, request);

    const mode = (env.SQUARE_ENV || "production").toLowerCase();
    const base = mode === "sandbox" ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com";

    let locationId = env.SQUARE_LOCATION_ID;
    if (!locationId) {
      const locRes = await fetch(`${base}/v2/locations`, { headers: { "Authorization": `Bearer ${token}`, "Square-Version":"2025-05-15" } });
      if (!locRes.ok) { const t = await locRes.text(); return json({ error: `Could not fetch locations: ${locRes.status} ${t}` }, locRes.status, request); }
      const locData = await locRes.json();
      const active = (locData.locations || []).find(l => l.status === "ACTIVE");
      if (!active?.id) return json({ error: "No ACTIVE Square location found" }, 500, request);
      locationId = active.id;
    }

    const { card_token, variation_id, quantity } = body || {};
    if (!card_token) return json({ error: "Missing card_token" }, 400, request);
    if (!variation_id) return json({ error: "Missing variation_id" }, 400, request);
    const qty = Math.max(1, parseInt(quantity || "1", 10));

    const varRes = await fetch(`${base}/v2/catalog/object/${encodeURIComponent(variation_id)}`, { headers: { "Authorization": `Bearer ${token}`, "Square-Version":"2025-05-15" } });
    if (!varRes.ok) { const t = await varRes.text(); return json({ error: `Catalog fetch failed: ${varRes.status} ${t}` }, varRes.status, request); }
    const varData = await varRes.json();
    const vd = varData.object?.item_variation_data;
    const pm = priceForLocation(vd, locationId);
    const currency = pm?.currency || "USD";
    const unit = pm?.amount || 0;
    const total = unit * qty;
    if (!total || total < 1) return json({ error: "Invalid price for variation" }, 400, request);

    const payRes = await fetch(`${base}/v2/payments`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type":"application/json", "Square-Version":"2025-05-15" },
      body: JSON.stringify({ idempotency_key: crypto.randomUUID(), source_id: card_token, location_id: locationId, amount_money: { amount: total, currency } })
    });
    const payText = await payRes.text();
    if (!payRes.ok) return json({ error: `Square payment error: ${payRes.status} ${payText}` }, payRes.status, request);
    const payment = JSON.parse(payText).payment;
    return json({ success:true, payment_id: payment?.id, status: payment?.status, receipt_url: payment?.receipt_url }, 200, request);

  } catch (err) { return json({ error: err.message || String(err) }, 500, request); }
}
function priceForLocation(vd, locationId){
  const base = vd?.price_money || null;
  const o = vd?.location_overrides || [];
  const m = o.find(x => x.location_id === locationId && x.price_money);
  return m?.price_money || base;
}
function corsHeaders(request){ const origin = request.headers.get("Origin") || "*"; return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods":"GET,POST,OPTIONS", "Access-Control-Allow-Headers":"Content-Type,Authorization", "Vary":"Origin" }; }
function json(obj, status=200, request){ return new Response(JSON.stringify(obj), { status, headers: { "Content-Type":"application/json; charset=utf-8", ...corsHeaders(request) } }); }
