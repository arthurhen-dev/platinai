// Logo depois do login, a lista de jogos pode levar alguns segundos.
if (new URLSearchParams(location.search).has("jogos")) document.querySelector("p").textContent = "Steam conectada. Montando sua biblioteca";
