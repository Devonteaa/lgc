(function(){
let ALL_ITEMS = [];

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  for (const child of children) if (child != null) node.append(child.nodeType ? child : document.createTextNode(child));
  return node;
}
function money(m) { if (!m) return ""; return new Intl.NumberFormat(undefined, { style: "currency", currency: (m.currency || "USD") }).format((m.amount || 0) / 100); }
function setStatus(text){ const s = document.getElementById("status"); if (s) s.textContent = text; }
function debounce(fn, ms=250){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); }; }

function priceForVariation(v){ return v ? (v.price_text || money(v.price_money)) : ""; }

function variationSelect(item) {
  const sel = el("select", { className: "select variant", style:"width:100%" });
  for (const v of (item.variations || [])) {
    const label = v.name ? `${v.name} — ${priceForVariation(v)}` : priceForVariation(v);
    sel.append(el("option", { value: v.id }, label));
  }
  if (item.default_variation_id) sel.value = item.default_variation_id;
  return sel;
}

function renderGrid(items) {
  const grid = document.getElementById("grid");
  grid.innerHTML = "";
  for (const item of items) {
    const img = el("img", { className: "img", alt: item.name, src: item.image_url || "" });
    const title = el("h3", {}, item.name);
    const desc = el("p", {}, item.description || "");

    const priceEl = el("div", { className: "price" });
    const select = (item.variations && item.variations.length > 1) ? variationSelect(item) : null;
    function updatePrice() {
      if (select) {
        const v = item.variations.find(x => x.id === select.value) || item.variations[0];
        priceEl.textContent = priceForVariation(v);
      } else {
        priceEl.textContent = item.price_text || money(item.price_money);
      }
    }
    updatePrice();
    if (select) select.addEventListener("change", updatePrice);

    const buyBtn = el("button", { className: "button primary" }, "Buy now");
    buyBtn.addEventListener("click", () => {
      const variationId = select ? select.value : (item.default_variation_id || (item.variations && item.variations[0]?.id) || null);
      if (!variationId) { alert("No purchasable variation found"); return; }
      window.location.href = `/checkout.html?variation=${encodeURIComponent(variationId)}&qty=1`;
    });

    const body = el("div", { className: "body" }, title, desc, priceEl, select ? el("div", {}, select) : null, el("div", { className: "buy" }, buyBtn));
    grid.append(el("article", { className: "card" }, img, body));
  }
}

function amountOf(it){ return (it.price_money && it.price_money.amount) || 0; }

function applySearchAndSort() {
  const q = document.getElementById("q").value.trim().toLowerCase();
  const sort = document.getElementById("sort").value;
  let rows = ALL_ITEMS.filter(it => !q || (it.name||"").toLowerCase().includes(q) || (it.description||"").toLowerCase().includes(q));
  if (sort === "name-asc") rows.sort((a,b)=> (a.name||"").localeCompare(b.name||""));
  if (sort === "name-desc") rows.sort((a,b)=> (b.name||"").localeCompare(a.name||""));
  if (sort === "price-asc") rows.sort((a,b)=> amountOf(a)-amountOf(b));
  if (sort === "price-desc") rows.sort((a,b)=> amountOf(b)-amountOf(a));
  renderGrid(rows);
}

async function fetchCatalog() {
  setStatus("Loading inventory…");
  const bust = `cb=${Date.now()}`;
  const res = await fetch(`/api/catalog?${bust}`, { headers: { "Accept": "application/json" } });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { throw new Error("Invalid JSON from /api/catalog"); }
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  ALL_ITEMS = data.items || [];
  setStatus(`Showing ${ALL_ITEMS.length} item${ALL_ITEMS.length !== 1 ? "s" : ""}`);
  const refreshed = document.getElementById("refreshed");
  if (refreshed) refreshed.textContent = data.refreshed_at ? `Updated ${new Date(data.refreshed_at).toLocaleTimeString()}` : "";
  applySearchAndSort();
}

function startAutoRefresh(){ setInterval(() => fetchCatalog().catch(console.error), 30 * 1000); }
function hookRefresh(){
  const btn = document.getElementById("refreshBtn");
  if (btn) btn.addEventListener("click", () => { btn.disabled=true; btn.textContent="Refreshing…"; fetchCatalog().finally(()=>{ btn.disabled=false; btn.textContent="Refresh"; }); });
}
function initEvents(){ document.getElementById("q").addEventListener("input", debounce(applySearchAndSort, 150)); document.getElementById("sort").addEventListener("change", applySearchAndSort); }

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { initEvents(); hookRefresh(); fetchCatalog().catch(err=>{ console.error(err); setStatus("Error loading inventory."); }); startAutoRefresh(); });
else{ initEvents(); hookRefresh(); fetchCatalog().catch(err=>{ console.error(err); setStatus("Error loading inventory."); }); startAutoRefresh(); }
})();