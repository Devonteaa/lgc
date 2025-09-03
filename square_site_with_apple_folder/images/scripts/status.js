(function(){
async function checkHealth() {
  try {
    const res = await fetch("/api/health", { headers: {"Accept":"application/json"} });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.message || `HTTP ${res.status}`);
    banner(`Connected to Square ✓`, "ok");
  } catch (e) {
    banner(`Square config issue: ${e.message}. Open /api/health for details.`, "warn");
  }
}
function banner(text, type) {
  const id = "sys-banner";
  if (document.getElementById(id)) return;
  const bar = document.createElement("div");
  bar.id = id;
  bar.textContent = text;
  bar.className = "sys-banner " + (type || "info");
  document.body.prepend(bar);
  setTimeout(()=> bar.classList.add("visible"), 10);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", checkHealth); else checkHealth();
})();