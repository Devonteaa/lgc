(async function(){
  const qs = new URLSearchParams(location.search);
  const variationId = qs.get("variation"); const qty = Math.max(1, parseInt(qs.get("qty")||"1",10));
  const $ = s=>document.querySelector(s);
  const money = m=>!m?"":new Intl.NumberFormat(undefined,{style:"currency",currency:m.currency||"USD"}).format((m.amount||0)/100);
  async function get(url,opts={}){ const r=await fetch(url,opts); const t=await r.text(); let d; try{d=JSON.parse(t);}catch{throw new Error("Bad JSON");} if(!r.ok) throw new Error(d.error||`HTTP ${r.status}`); return d; }

  if(!variationId){ $("#summary") && ($("#summary").textContent="Missing item. Go back to the shop."); $("#pay") && ($("#pay").disabled=true); return; }

  const cfg = await get("/api/config");
  if(!window.Square || !cfg.applicationId || !cfg.locationId){
    $("#summary") && ($("#summary").textContent="Payments unavailable: config not set.");
    $("#pay") && ($("#pay").disabled=true); return;
  }

  try{
    const { variation } = await get(`/api/catalog?variation_id=${encodeURIComponent(variationId)}`);
    $("#summary") && ($("#summary").textContent = `Item × ${qty} – ${variation?.price_text || money(variation?.price_money)}`);
  }catch{ $("#summary") && ($("#summary").textContent = `Item × ${qty}`); }

  let payments; try{ payments = window.Square.payments(cfg.applicationId, cfg.locationId); }catch{ $("#msg") && ($("#msg").textContent="Failed to initialize payments."); $("#pay") && ($("#pay").disabled=true); return; }
  const card = await payments.card(); await card.attach("#card-container");

  async function tokenize(){ const r = await card.tokenize(); if(r.status==="OK") return r.token; throw new Error((r.errors&&r.errors[0]?.message)||"Card tokenization failed"); }

  $("#pay") && $("#pay").addEventListener("click", async ()=>{
    const btn=$("#pay"); if(btn) { btn.disabled=true; } $("#msg") && ($("#msg").textContent="Processing…");
    try{
      const token = await tokenize();
      const d = await get("/api/create-payment",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({card_token:token,variation_id:variationId,quantity:qty})});
      $("#msg") && ( $("#msg").innerHTML = d.receipt_url ? `Paid! <a href="${d.receipt_url}" target="_blank" rel="noopener">View receipt</a>` : "Paid!" );
      if(btn) btn.textContent="Paid";
    }catch(e){ $("#msg") && ($("#msg").textContent = e.message||"Payment failed"); if(btn) btn.disabled=false; }
  });
})();

