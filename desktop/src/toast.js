const $ = (id) => document.getElementById(id);
const box = $("toast");

$("icon").addEventListener("error", () => $("icon").removeAttribute("src"));

window.toast.onShow((t) => {
  document.body.toggleAttribute("data-left", t.corner.endsWith("left"));
  document.body.toggleAttribute("data-bottom", t.corner.startsWith("bottom"));
  document.body.toggleAttribute("data-still", Boolean(t.still));
  $("kicker").textContent = t.kicker;
  $("name").textContent = t.name;
  $("detail").textContent = t.detail;
  $("detail").hidden = !t.detail;
  if (t.iconUrl) $("icon").src = t.iconUrl;
  else $("icon").removeAttribute("src");
  box.style.setProperty("--life", `${t.life}ms`);
  box.classList.remove("leaving");
  box.hidden = true;
  void box.offsetWidth; // reinicia a animação quando um aviso vem logo atrás do outro
  box.hidden = false;
});
window.toast.onHide(() => box.classList.add("leaving"));
