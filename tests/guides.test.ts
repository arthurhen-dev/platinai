import { expect, it, vi } from "vitest";
import { trustedSources } from "@/lib/guides/generate";

vi.mock("@/lib/supabase/server", () => ({ adminClient: vi.fn() }));

it("descarta fontes que a pesquisa não devolveu", () => {
  const found = new Map([["https://steamcommunity.com/sharedfiles/filedetails/?id=1", "Guia"]]);
  expect(trustedSources(["https://inventado.com/guia", "https://steamcommunity.com/sharedfiles/filedetails/?id=1"], found)).toEqual([
    { url: "https://steamcommunity.com/sharedfiles/filedetails/?id=1", title: "Guia" },
  ]);
});
