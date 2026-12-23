const $ = (id) => document.getElementById(id);
const NAMED = { " ": "Space", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right" };

/** Converte a tecla apertada para o formato de atalho do Electron. */
function toAccelerator(e) {
  const mods = [e.ctrlKey && "Control", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Super"].filter(Boolean);
  let key = null;
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (/^Digit\d$/.test(e.code)) key = e.code.slice(5);
  else if (/^Numpad\d$/.test(e.code)) key = `num${e.code.slice(6)}`;
  else if (/^F\d+$/.test(e.key) || ["Insert", "Delete", "Home", "End", "PageUp", "PageDown", "Tab"].includes(e.key)) key = e.key;
  else if (NAMED[e.key]) key = NAMED[e.key];
  return key ? [...mods, key].join("+") : null;
}

for (const input of document.querySelectorAll("[data-shortcut]")) {
  input.addEventListener("keydown", (e) => {
    // Tab sozinho continua navegando entre os campos; Esc fecha.
    if ((e.key === "Tab" && !e.ctrlKey && !e.altKey) || e.key === "Escape") return;
    e.preventDefault();
    const value = toAccelerator(e);
    if (value) input.value = value;
  });
}
const sync = () => {
  $("delayOut").value = $("toastDelay").value;
  $("opacityOut").value = Math.round($("cardOpacity").value * 100);
};
$("toastDelay").oninput = sync;
$("cardOpacity").oninput = sync;
$("test").onclick = () => window.settings.test($("corner").value);
let ready = false;
const showUpdate = (u) => {
  ready = Boolean(u);
  $("version").textContent = u ? `A versão ${u.version} está pronta.` : "Você está na versão mais recente.";
  $("update").textContent = u ? "Reiniciar para atualizar" : "Procurar atualização";
};
$("update").onclick = async () => {
  $("update").disabled = true;
  if (ready) {
    const result = await window.settings.install().catch(() => null);
    if (result && !result.error) return;
    $("version").textContent = result?.error ?? "Não foi possível atualizar agora.";
  } else showUpdate(await window.settings.checkUpdate().catch(() => null));
  $("update").disabled = false;
};
$("cancel").onclick = () => window.settings.close();
document.addEventListener("keydown", (e) => e.key === "Escape" && window.settings.close());

window.settings.get().then((c) => {
  $("serverUrl").value = c.serverUrl;
  $("serverRow").hidden = c.embedded;
  for (const k of ["toggle", "pin", "step"]) $(k).value = c.shortcuts[k];
  $("corner").value = c.corner;
  $("cardOpacity").value = c.cardOpacity;
  $("toastDelay").value = c.toastDelay;
  $("toasts").checked = c.toasts;
  $("openAtLogin").checked = c.openAtLogin;
  if (c.update) showUpdate(c.update);
  else $("version").textContent = `Versão ${c.version}.`;
  sync();
});

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  document.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
  const result = await window.settings.save({
    serverUrl: $("serverUrl").value,
    shortcuts: { toggle: $("toggle").value, pin: $("pin").value, step: $("step").value },
    corner: $("corner").value,
    cardOpacity: Number($("cardOpacity").value),
    toastDelay: Number($("toastDelay").value),
    toasts: $("toasts").checked,
    openAtLogin: $("openAtLogin").checked,
  });
  if (result?.ok) return window.settings.close();
  $("error").textContent = result?.error ?? "Não foi possível salvar.";
  if (result?.field) {
    $(result.field).setAttribute("aria-invalid", "true");
    $(result.field).focus();
  }
});
