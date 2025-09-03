(function(){
let ALL = [];
const $ = s => document.querySelector(s);
const el = (t,p={},...c)=>{const n=document.createElement(t);Object.assign(n,p);for(const k of c) n.append(k?.nodeType?k:document.createTextNode(k??""));return n;};
const money = m => !m ? "" : new Intl.NumberFormat(undefined,{style:"currency",currency:m.currency||"USD"}).format((m.amount||0)/100);
const priceOf = v => v ? (v.price_text || money(v.price_money)) : "";

async function getJSON(url,opts={}){
  const r = await fetch(url,{...opts, cache:'no-store', headers:{...(opts&&opts.headers||{}), 'Accept':'application/json'}});
  const t = await r.text(); let d; try{d=JSON.parse(t);}catch{throw new Error("Bad JSON");}
  if(!r.ok) throw new Error(d.error || `HTTP ${r.status}`); return d;
}

function render(items){
  const grid = $("#grid"); grid.innerHTML="";
  for(const it of items){
    const img = el("img",{className:"img",alt:it.name,src:it.image_url||""});
    const title = el("h3",{},it.name);
    const desc = el("p",{},it.description||"");

    const priceEl = el("div",{className:"price"});
    const hasVar = it.variations && it.variations.length>1;
    const select = hasVar ? el("select",{className:"select",style:"width:100%"}) : null;
    if(select){
      for(const v of it.variations){ select.append(el("option",{value:v.id}, (v.name?`${v.name} – `:"")+priceOf(v))); }
      select.value = it.default_variation_id || it.variations[0].id;
    }
    function update(){ priceEl.textContent = select ? priceOf(it.variations.find(v=>v.id===select.value)) : (it.price_text || money(it.price_money)); }
    update(); if(select) select.addEventListener("change",update);

    const buy = el("button",{className:"button primary"},"Buy now");
    buy.onclick = ()=>{
      const vid = select ? select.value : (it.default_variation_id || it.variations?.[0]?.id);
      if(!vid) return alert("No purchasable variation found");
      location.href = `checkout.html?variation=${encodeURIComponent(vid)}&qty=1`;
    };

    grid.append(el("article",{className:"card"},img,el("div",{className:"body"},title,desc,priceEl,select?el("div",{},select):null,el("div",{className:"buy"},buy))));
  }
}

function applyFilters(){
  const q = ($("#q")?.value||"").trim().toLowerCase();
  const sort = $("#sort")?.value || "name-asc";
  let rows = ALL.filter(i=>!q || (i.name||"").toLowerCase().includes(q) || (i.description||"").toLowerCase().includes(q));
  const amt = i => (i.price_money?.amount)||0;
  if(sort==="name-asc") rows.sort((a,b)=>(a.name||"").localeCompare(b.name||""));
  if(sort==="name-desc") rows.sort((a,b)=>(b.name||"").localeCompare(a.name||""));
  if(sort==="price-asc") rows.sort((a,b)=>amt(a)-amt(b));
  if(sort==="price-desc") rows.sort((a,b)=>amt(b)-amt(a));
  render(rows);
}

async function load(){
  const status = $("#status"); if (status) status.textContent = "Loading inventory…";
  try{
    const { items, refreshed_at } = await getJSON(`/api/catalog?cb=${Date.now()}`);
    ALL = items||[];
    if (status) status.textContent = `Showing ${ALL.length} item${ALL.length!==1?"s":""}`;
    const ref = $("#refreshed"); if (ref) ref.textContent = refreshed_at ? `Updated ${new Date(refreshed_at).toLocaleTimeString()}` : "";
    // Toggle fallback visibility
    const fb = $("#fallbackProducts"); if (fb) fb.style.display = (ALL.length>0) ? "none" : "grid";
    const grid = $("#grid"); if (grid) grid.style.display = (ALL.length>0) ? "grid" : "none";
    applyFilters();
  }catch(e){
    console.error(e);
    if (status) status.textContent = `Inventory error: ${e.message||e}`;
    const fb = $("#fallbackProducts"); if (fb) fb.style.display = "grid";
    const grid = $("#grid"); if (grid) grid.style.display = "none";
  }
}

function init(){
  $("#q") && $("#q").addEventListener("input",applyFilters);
  $("#sort") && $("#sort").addEventListener("change",applyFilters);
  const rb = $("#refreshBtn"); if (rb) rb.addEventListener("click",()=>{ rb.disabled=true; rb.textContent="Refreshing…"; load().finally(()=>{ rb.disabled=false; rb.textContent="Refresh"; }); });
  load(); setInterval(load, 10*1000);
}

document.readyState==="loading"?document.addEventListener("DOMContentLoaded",init):init();
})();

