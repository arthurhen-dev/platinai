// O topo da janela principal nas telas que não vêm do servidor: arrasta, tem os três botões e mostra o aviso de versão nova.
// No app, quem faz isso é src/components/window-bar.tsx. No overlay não há barra.
const app = window.platifyApp;
if (app) {
  const bar = document.createElement("div");
  bar.className = "barra";
  const notice = document.createElement("div");
  notice.className = "aviso";
  notice.setAttribute("role", "status");
  notice.hidden = true;
  const text = document.createElement("span");
  const go = document.createElement("button");
  go.textContent = "Atualizar agora";
  notice.append(text, go);
  bar.append(notice);
  const icon = (shape) => `<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;
  for (const [label, shape, run] of [
    ["Minimizar", '<path d="M2 6h8"/>', app.minimize],
    ["Maximizar", '<rect x="2.2" y="2.2" width="7.6" height="7.6" rx="1.6"/>', app.maximize],
    ["Fechar", '<path d="m2.5 2.5 7 7M9.5 2.5l-7 7"/>', app.close],
  ]) {
    const b = document.createElement("button");
    b.innerHTML = `<span>${icon(shape)}</span>`;
    b.title = label;
    b.setAttribute("aria-label", label);
    b.onclick = () => run();
    bar.append(b);
  }
  const show = (update) => {
    notice.hidden = !update;
    bar.classList.toggle("nova", Boolean(update));
    if (!update) return;
    const waiting = update.asked && update.percent !== null;
    text.textContent = waiting && update.failed ? "Download interrompido. Uma nova tentativa será feita em instantes." : `A versão ${update.version} do Platin.ai está disponível.`;
    go.disabled = update.asked;
    go.textContent = waiting ? `Baixando ${update.percent}%` : update.asked ? "Atualizando" : "Atualizar agora";
  };
  go.onclick = async () => {
    go.disabled = true;
    go.textContent = "Atualizando";
    const result = await app.install().catch(() => null);
    if (result && !result.error) return; // fecha sozinho, ou espera o download
    go.disabled = false;
    go.textContent = "Atualizar agora";
    text.textContent = result?.error ?? "Não foi possível atualizar. Tente novamente.";
  };
  document.body.append(bar);
  app.onUpdate(show);
  void app.update().then(show);
}
