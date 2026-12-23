// A mesma página serve para a janela principal (platifyApp) e para o overlay (platify).
const bridge = window.platify ?? window.platifyApp;
if (new URLSearchParams(location.search).has("interno")) {
  document.querySelector("h1").textContent = "O Platin.aí não conseguiu ligar";
  document.querySelector("p").textContent = "Tente de novo. Se continuar, reinicie o PC.";
} else document.getElementById("server").textContent = new URLSearchParams(location.search).get("servidor") ?? "";
document.getElementById("retry").onclick = () => bridge.retry();
document.getElementById("settings").onclick = () => bridge.settings();
if (window.platify) {
  const hide = document.getElementById("hide");
  hide.hidden = false;
  hide.onclick = () => window.platify.hide();
}
