export async function onRequest(context) {
  const { env } = context;
  const mode = (env.SQUARE_ENV || "production").toLowerCase();
  const base = mode === "sandbox" ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com";
  try {
    if (!env.SQUARE_ACCESS_TOKEN) return json({ ok:false, message:"SQUARE_ACCESS_TOKEN not set" }, 500);
    const loc = await fetch(`${base}/v2/locations`, { headers: { "Authorization": `Bearer ${env.SQUARE_ACCESS_TOKEN}`, "Square-Version":"2025-05-15" } });
    if (!loc.ok) return json({ ok:false, message:`Locations ${loc.status}` }, loc.status);
    const cat = await fetch(`${base}/v2/catalog/search`, { method:"POST", headers:{ "Authorization":`Bearer ${env.SQUARE_ACCESS_TOKEN}`,"Content-Type":"application/json","Square-Version":"2025-05-15" }, body: JSON.stringify({ object_types:["ITEM"], limit:1 }) });
    if (!cat.ok) return json({ ok:false, message:`Catalog ${cat.status}` }, cat.status);
    return json({ ok:true, env:mode });
  } catch (e) { return json({ ok:false, message:e.message||String(e) }, 500); }
}
function json(obj, status=200){ return new Response(JSON.stringify(obj,null,2), { status, headers:{ "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store" } }); }
