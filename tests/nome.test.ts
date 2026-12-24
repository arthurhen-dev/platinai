import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import manifest from "@/app/manifest";

test("o programa de PC reconhece o servidor pelo id do manifesto", () => {
  // Se os dois discordarem, o programa nunca sai da tela de abertura.
  expect(readFileSync("desktop/src/server.cjs", "utf8")).toContain(`.id === "${manifest().id}"`);
});

test("o nome aparece sempre do mesmo jeito", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter((f) => /\.(tsx?|[cm]?js|json|html|xml|java|nsi|md|ya?ml|sh|css|sql)$/.test(f));
  const odd = files.filter((f) => /Platin\.?a(\u00ed|\u00cd|i\u0301)/iu.test(readFileSync(f, "utf8")));
  expect(odd).toEqual([]);
  const { productName, build } = JSON.parse(readFileSync("desktop/package.json", "utf8"));
  expect([manifest().name, manifest().short_name, productName, build.productName]).toEqual(Array(4).fill("Platin.ai"));
});
