export async function onRequest(context) {
  const { env } = context;
  const token = env.SQUARE_ACCESS_TOKEN;
  if (!token) return new Response(JSON.stringify({ error: "SQUARE_ACCESS_TOKEN missing" }), { status: 500, headers: { "Content-Type":"application/json" } });
  const mode = (env.SQUARE_ENV || "production").toLowerCase();
  const base = mode === "sandbox" ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com";
  const res = await fetch(`${base}/v2/locations`, { headers: { "Authorization": `Bearer ${token}`, "Square-Version": "2025-05-15" }});
  const text = await res.text();
  return new Response(text, { status: res.status, headers: { "Content-Type":"application/json" }});
}