(async function(){
  const qs = new URLSearchParams(location.search);
  const variationId = qs.get("variation");
  const qty = Math.max(1, parseInt(qs.get("qty") || "1", 10));
  const statusEl = document.getElementById("payStatus");
  const summaryEl = document.getElementById("summaryText");

  function money(m){ if(!m) return ""; return new Intl.NumberFormat(undefined,{style:"currency",currency:m.currency||"USD"}).format((m.amount||0)/100); }

  async function jsonFetch(url, opts={}){
    const res = await fetch(url, opts);
    const text = await res.text();
    let data; try{ data = JSON.parse(text); } catch{ data = { raw: text }; }
    if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
    return data;
  }

  if (!variationId) {
    summaryEl.textContent = "Missing item. Go back to the shop and choose a product.";
    document.getElementById("pay").disabled = true;
    return;
  }

  // Load config
  const cfg = await jsonFetch("/api/config");
  if (!window.Square || !cfg.applicationId || !cfg.locationId) {
    summaryEl.textContent = "Payments unavailable: config not set.";
    document.getElementById("pay").disabled = true;
    return;
  }

  // Display item summary using location-aware price
  try {
    const { variation } = await jsonFetch(`/api/catalog?variation_id=${encodeURIComponent(variationId)}`);
    const priceText = variation?.price_text || money(variation?.price_money);
    summaryEl.textContent = `Item × ${qty} — ${priceText}`;
  } catch (_) {
    summaryEl.textContent = `Item × ${qty}`;
  }

  // Init Square
  let payments;
  try { payments = window.Square.payments(cfg.applicationId, cfg.locationId); }
  catch (e) { statusEl.textContent = "Failed to initialize payments."; document.getElementById("pay").disabled = true; return; }

  const card = await payments.card(); await card.attach("#card-container");

  async function tokenize() {
    const result = await card.tokenize();
    if (result.status === "OK") return result.token;
    throw new Error((result.errors && result.errors[0]?.message) || "Card tokenization failed");
  }

  document.getElementById("pay").addEventListener("click", async () => {
    const btn = document.getElementById("pay");
    btn.disabled = true; statusEl.textContent = "Processing…";
    try {
      const token = await tokenize();
      const data = await jsonFetch("/api/create-payment", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ card_token: token, variation_id: variationId, quantity: qty })
      });
      statusEl.innerHTML = data.receipt_url ? `Paid! <a href="${data.receipt_url}" target="_blank" rel="noopener">View receipt</a>` : "Paid!";
      btn.textContent = "Paid";
    } catch (e) {
      statusEl.textContent = e.message || "Payment failed"; btn.disabled = false;
    }
  });
})();