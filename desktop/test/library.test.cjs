const assert = require("node:assert/strict");
const test = require("node:test");
const { parseLibrary } = require("../src/library.cjs");
const ID = "76561198000000001";

test("lista em XML", () => {
  const xml = `<?xml version="1.0"?><gamesList><steamID64>${ID}</steamID64><steamID><![CDATA[Eu]]></steamID><games>
    <game><appID>10</appID><name><![CDATA[Jogo & Cia]]></name><hoursLast2Weeks>1.5</hoursLast2Weeks><hoursOnRecord>1,234.5</hoursOnRecord></game>
    <game><appID>20</appID><name>Outro &amp; mais</name></game><game><appID>x</appID><name>ruim</name></game></games></gamesList>`;
  assert.deepEqual(parseLibrary(xml), { steamId: ID, games: [{ appId: 10, name: "Jogo & Cia", playtime: 74070, recent: 90, last: 0 }, { appId: 20, name: "Outro & mais", playtime: 0, recent: 0, last: 0 }], progress: [] });
});
test("lista no atributo da página", () => {
  const data = JSON.stringify({ strSteamId: ID, rgGames: [{ appid: 10, name: 'Diz "oi"', playtime_forever: 60, rtime_last_played: 1700000000 }] }).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  assert.deepEqual(parseLibrary(`<template id="gameslist_config" data-profile-gameslist="${data}"></template>`).games, [{ appId: 10, name: 'Diz "oi"', playtime: 60, recent: 0, last: 1700000000 }]);
});
test("lista dentro de texto JSON protegido", () => {
  const inner = JSON.stringify({ queries: [{ data: [{ appid: 10, name: 'Um "dois"', playtime_forever: 5, img_icon_url: "a" }, { appid: 20, name: "Três", playtime_2weeks: 2, playtime_forever: 9, rtime_last_played: 7 }] }] });
  const got = parseLibrary(`<script>g_steamID = "${ID}"; window.SSR=JSON.parse(${JSON.stringify(JSON.stringify({ queryData: inner }))})</script>`);
  assert.equal(got.steamId, ID);
  assert.deepEqual(got.games.map((g) => [g.appId, g.name, g.playtime]), [[10, 'Um "dois"', 5], [20, "Três", 9]]);
});
test("progresso que vem junto com a lista", () => {
  const progress = [{ appid: 10, unlocked: 3, total: 9, percentage: 33.3, all_unlocked: false }, { appid: 20, unlocked: 0, total: 0 }];
  const want = [{ appId: 10, unlocked: 3, total: 9 }];
  const data = JSON.stringify({ strSteamId: ID, rgGames: [{ appid: 10, name: "A", playtime_forever: 60 }], achievement_progress: progress }).replace(/"/g, "&quot;");
  assert.deepEqual(parseLibrary(`<template data-profile-gameslist="${data}"></template>`).progress, want);
  const inner = JSON.stringify({ queries: [{ data: [{ appid: 10, name: "A", playtime_forever: 5 }] }, { data: progress }] });
  assert.deepEqual(parseLibrary(`<script>g_steamID = "${ID}"; x=JSON.parse(${JSON.stringify(JSON.stringify({ queryData: inner }))})</script>`).progress, want);
});
test("página de login ou vazia não vira lista", () => {
  assert.equal(parseLibrary("<html>Sign In</html>"), null);
  assert.equal(parseLibrary(`<gamesList><steamID64>${ID}</steamID64><games></games></gamesList>`), null);
});
