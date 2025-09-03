export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });

  try {
    const token = env.SQUARE_ACCESS_TOKEN;
    const mode = (env.SQUARE_ENV || "production").toLowerCase();
    const base = mode === "sandbox" ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com";
    if (!token) return json({ error: "SQUARE_ACCESS_TOKEN not configured" }, 500, request);

    // Resolve location for accurate override pricing
    let locationId = env.SQUARE_LOCATION_ID || null;
    if (!locationId) {
      const locRes = await fetch(`${base}/v2/locations`, { headers: { "Authorization": `Bearer ${token}`, "Square-Version":"2025-05-15" } });
      if (!locRes.ok) { const t = await locRes.text(); return json({ error: `Locations fetch failed: ${locRes.status} ${t}` }, locRes.status, request); }
      const locData = await locRes.json();
      const active = (locData.locations || []).find(l => l.status === "ACTIVE");
      if (!active?.id) return json({ error: "No ACTIVE Square location found" }, 500, request);
      locationId = active.id;
    }

    const url = new URL(request.url);
    const variationId = url.searchParams.get("variation_id");
    if (variationId) {
      const objRes = await fetch(`${base}/v2/catalog/object/${encodeURIComponent(variationId)}`, { headers: { "Authorization": `Bearer ${token}`, "Square-Version":"2025-05-15" } });
      if (!objRes.ok) { const t = await objRes.text(); return json({ error: `Catalog object fetch failed: ${objRes.status} ${t}` }, objRes.status, request); }
      const vData = await objRes.json();
      const vd = vData.object?.item_variation_data;
      const pm = priceForLocation(vd, locationId);
      const currency = pm?.currency || "USD";
      const amount = pm?.amount || 0;
      const price_text = new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount / 100);
      return json({ variation: { id: variationId, price_money: pm, price_text } }, 200, request);
    }

    const resp = await fetch(`${base}/v2/catalog/search`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type":"application/json", "Square-Version":"2025-05-15" },
      body: JSON.stringify({ object_types: ["ITEM"], include_related_objects: true, limit: 100 })
    });
    if (!resp.ok) { const text = await resp.text(); return json({ error: `Square error: ${resp.status} ${text}` }, resp.status, request); }
    const data = await resp.json();
    const items = normalizeItems(data, locationId);
    return json({ items, location_id: locationId, refreshed_at: new Date().toISOString() }, 200, request);
  } catch (err) { return json({ error: err.message || String(err) }, 500, request); }
}
function priceForLocation(vd, locationId){
  const base = vd?.price_money || null;
  const o = vd?.location_overrides || [];
  const m = o.find(x => x.location_id === locationId && x.price_money);
  return m?.price_money || base;
}
function normalizeItems(data, locationId) {
  const related = new Map();
  for (const obj of (data.related_objects || [])) related.set(obj.id, obj);
  const items = [];
  for (const itemObj of (data.objects || [])) {
    if (itemObj.type !== "ITEM") continue;
    const d = itemObj.item_data || {};
    const vr = (d.variations || []).map(v => related.get(v.id) || v);

    const variations = [];
    let minP = Number.POSITIVE_INFINITY, maxP = 0, defVar = null;
    for (const v of vr) {
      const vd = v?.item_variation_data || {};
      const pm = priceForLocation(vd, locationId);
      if (pm?.amount != null) { minP = Math.min(minP, pm.amount); maxP = Math.max(maxP, pm.amount); }
      const price_text = pm ? new Intl.NumberFormat("en-US", { style: "currency", currency: pm.currency || "USD" }).format(pm.amount / 100) : "";
      variations.push({ id: v.id, name: vd.name || "", price_money: pm, price_text });
    }
    // choose default = lowest price after overrides
    for (const v of vr) {
      const pm = priceForLocation(v?.item_variation_data, locationId);
      if (pm?.amount != null && pm.amount <= minP) defVar = v;
    }
    if (!defVar) defVar = vr[0] || null;

    const imgId = (d.image_ids && d.image_ids[0]) || null;
    const imgObj = imgId ? (related.get(imgId)) : null;
    const imageUrl = imgObj?.image_data?.url || null;

    const defPrice = priceForLocation(defVar?.item_variation_data, locationId);
    const currency = defPrice?.currency || "USD";
    const amount = defPrice?.amount || 0;
    let display = "";
    if (isFinite(minP) && minP > 0) display = (isFinite(maxP) && maxP > minP)
      ? `From ${new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minP / 100)}`
      : new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minP / 100);

    items.push({ id: itemObj.id, name: d.name, description: (d.description || ""), image_url: imageUrl,
      price_money: defPrice, price_text: display, default_variation_id: defVar?.id || null, variations });
  }
  return items;
}
function corsHeaders(request){
  const origin = request.headers.get("Origin") || "*";
  return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods":"GET,POST,OPTIONS", "Access-Control-Allow-Headers":"Content-Type,Authorization", "Vary":"Origin", "Cache-Control":"no-store, private, max-age=0", "Pragma":"no-cache" };
}
function json(obj, status=200, request){ return new Response(JSON.stringify(obj), { status, headers: { "Content-Type":"application/json; charset=utf-8", ...corsHeaders(request) } }); }
