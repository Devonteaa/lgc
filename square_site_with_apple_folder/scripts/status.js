(function(){
  const set = (sel, text, cls) => { const el = document.querySelector(sel); if(!el) return; el.textContent = text; if(cls!=null) el.className = cls; };
  async function get(url){ const r=await fetch(url,{cache:'no-store'}); const t=await r.text(); try{const j=JSON.parse(t); if(!r.ok) throw new Error(j.error||`HTTP ${r.status}`); return j;}catch(e){ throw new Error(t||e.message); } }
  async function init(){
    try {
      const h = await get('/api/health');
      set('#apiHealth', h.ok?`API: ${h.env||'ok'}`:'API error', h.ok?'pill ok':'pill error');
    } catch (e) {
      set('#apiHealth', 'API unreachable', 'pill error');
    }
    // Optionally verify config
    try {
      const c = await get('/api/config');
      if(!c?.applicationId || !c?.locationId){ set('#apiHealth', 'Config missing', 'pill error'); }
    } catch {}
  }
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
})();

