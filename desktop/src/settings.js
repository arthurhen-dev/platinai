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

const values = () => ({
  serverUrl: $("serverUrl").value,
  shortcuts: { toggle: $("toggle").value, pin: $("pin").value, step: $("step").value },
  corner: $("corner").value,
  // O lugar livre é salvo na hora, pela própria tela. Daqui sai só a volta para um canto.
  ...($("cardPlace").value !== "free" && { cardCorner: $("cardPlace").value, cardSpot: null }),
  cardSize: Number($("cardSize").value),
  cardOpacity: Number($("cardOpacity").value),
  toastDelay: Number($("toastDelay").value),
  toasts: $("toasts").checked,
});
/** Como estava ao abrir. Voltar tudo ao que era não conta como mudança. */
let saved = null;
const changed = () => saved !== null && JSON.stringify(values()) !== saved;
const refresh = () => {
  $("delayOut").value = $("toastDelay").value;
  $("opacityOut").value = Math.round($("cardOpacity").value * 100);
  $("sizeOut").value = Math.round($("cardSize").value * 100);
  // Com o aviso desligado, o teste não pode dar a entender que está tudo certo.
  const on = $("toasts").checked;
  $("off").hidden = on;
  for (const id of ["test", "toastDelay"]) $(id).disabled = !on;
  window.settings.unsaved(changed());
};
$("form").addEventListener("input", refresh);
$("form").addEventListener("change", refresh);
// "Personalizada" só faz sentido com um lugar escolhido.
let free = false;
let corner = "top-right";
const place = () => window.settings.place(Number($("cardSize").value));
$("cardPlace").addEventListener("change", () => $("cardPlace").value === "free" && !free && place());
$("place").onclick = place;

for (const input of document.querySelectorAll("[data-shortcut]")) {
  input.addEventListener("keydown", (e) => {
    // Tab sozinho continua navegando entre os campos; Esc fecha.
    if ((e.key === "Tab" && !e.ctrlKey && !e.altKey) || e.key === "Escape") return;
    e.preventDefault();
    const value = toAccelerator(e);
    if (!value) return;
    input.value = value;
    refresh();
  });
}
$("test").onclick = () => window.settings.test($("corner").value);

/** Sair com mudança por salvar sempre pergunta, venha do X, do Esc ou do Cancelar. */
const leave = () => {
  if (!changed()) return window.settings.close();
  if (!$("leave").open) $("leave").showModal();
};
window.settings.onLeave(leave);
$("cancel").onclick = leave;
document.addEventListener("keydown", (e) => {
  // Com a pergunta aberta, Esc só volta para as configurações.
  if (e.key !== "Escape" || $("leave").open) return;
  e.preventDefault();
  leave();
});
$("leaveDiscard").onclick = () => window.settings.close();
$("leaveSave").onclick = () => {
  $("leave").close();
  $("form").requestSubmit();
};

// Mudou em Ajustes com esta janela aberta: acompanha, sem contar como mudança daqui.
window.settings.onToasts((on) => {
  const clean = !changed();
  $("toasts").checked = on;
  if (clean) saved = JSON.stringify(values());
  refresh();
});

const showCard = (c) => {
  free = Boolean(c.cardSpot);
  corner = c.cardCorner ?? corner;
  $("cardPlace").value = free ? "free" : corner;
  $("cardSize").value = c.cardSize;
};
// Voltou da escolha na tela: o que foi escolhido lá já está salvo.
window.settings.onCard((card) => {
  // Desistiu sem nunca ter escolhido um lugar: volta para o canto.
  if (!card) {
    if (!free) $("cardPlace").value = corner;
    return refresh();
  }
  const clean = !changed();
  showCard(card);
  if (clean) saved = JSON.stringify(values());
  refresh();
});

$("fn").hidden = !window.settings.mac;
window.settings.get().then((c) => {
  $("serverUrl").value = c.serverUrl;
  $("serverRow").hidden = c.embedded;
  for (const k of ["toggle", "pin", "step"]) $(k).value = c.shortcuts[k];
  $("corner").value = c.corner;
  showCard(c);
  $("cardOpacity").value = c.cardOpacity;
  $("toastDelay").value = c.toastDelay;
  $("toasts").checked = c.toasts;
  saved = JSON.stringify(values());
  refresh();
});

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  document.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
  const result = await window.settings.save(values());
  if (result?.ok) return window.settings.close();
  $("error").textContent = result?.error ?? "Não foi possível salvar. Tente novamente.";
  if (result?.field) {
    $(result.field).setAttribute("aria-invalid", "true");
    $(result.field).focus();
  }
});
