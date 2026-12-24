import { describe, expect, it } from "vitest";
import { rank } from "@/components/console/focus";
import { padOf, parsePad, readPad } from "@/lib/controle";

const pad = (over: object = {}, on: number[] = [], total = 17) => ({ id: "Xbox 360 Controller (XInput STANDARD GAMEPAD)", mapping: "standard" as GamepadMappingType, axes: [0, 0, 0, 0], buttons: Array.from({ length: total }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0 })), ...over });

describe("controle", () => {
  it("reconhece cada controle pelo que o Windows informa", () => {
    expect(padOf("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)")).toBe("ps5");
    expect(padOf("Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)")).toBe("ps4");
    expect(padOf("PLAYSTATION(R)3 Controller (STANDARD GAMEPAD Vendor: 054c Product: 0268)")).toBe("ps3");
    expect(padOf("PLAYSTATION(R)3 Controller")).toBe("ps3");
    expect(padOf("Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)")).toBe("xboxseries");
    expect(padOf("Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)")).toBe("xboxone");
    expect(padOf("Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)")).toBe("xbox360");
    // O Windows dá este nome a todos os controles de Xbox: não dá para dizer que é o do 360.
    expect(padOf("Xbox 360 Controller (XInput STANDARD GAMEPAD)")).toBe("xboxone");
    expect(padOf("USB Gamepad")).toBe("xboxone");
  });
  it("só aceita escolhas conhecidas", () => {
    expect(parsePad("ps5")).toBe("ps5");
    expect(parsePad("auto")).toBeNull();
    expect(parsePad(undefined)).toBeNull();
  });
  it("lê botões, setas, alavancas e gatilhos", () => {
    expect([...readPad(pad({}, [0, 3, 13])).down]).toEqual(["confirm", "search", "down"]);
    expect([...readPad(pad({ axes: [0.9, 0.1, 0, -0.8] })).down]).toEqual(["right"]);
    expect(readPad(pad({ axes: [0, 0, 0, -0.8] })).scroll).toBe(-0.8);
    const light = pad({}, [7]);
    light.buttons[7].value = 0.2;
    expect(readPad(light).down.size).toBe(0);
  });
  it("LB e RB trocam de aba, o do meio volta ao Início e o Back abre os Ajustes", () => {
    expect([...readPad(pad({}, [4, 5, 8, 9, 16])).down]).toEqual(["previous", "next", "settings", "menu", "home"]);
    expect([...readPad(pad({}, [17], 18)).down]).toEqual(["home"]);
    // Controle sem conversão e de marca desconhecida: a posição do botão 16 não quer dizer nada.
    expect(readPad(pad({ id: "USB Gamepad", mapping: "" }, [16])).down.size).toBe(0);
  });
  it("entende o controle da Sony que veio sem conversão", () => {
    const raw = { id: "Wireless Controller (Vendor: 054c Product: 05c4)", mapping: "" as GamepadMappingType };
    const axes = [0, 0, 0, -1, -1, 0, 0, 0, 0, 1.28];
    expect([...readPad(pad({ ...raw, axes }, [1], 14)).down]).toEqual(["confirm"]);
    expect([...readPad(pad({ ...raw, axes }, [0, 2, 11], 14)).down]).toEqual(["list", "back"]);
    expect([...readPad(pad({ ...raw, axes }, [4, 5, 8, 12], 14)).down]).toEqual(["previous", "next", "settings", "home"]);
    expect([...readPad(pad({ ...raw, axes: [...axes.slice(0, 9), -1] }, [], 14)).down]).toEqual(["up"]);
    expect([...readPad(pad({ ...raw, axes: [...axes.slice(0, 9), 1 / 7] }, [], 14)).down]).toEqual(["down"]);
  });
});

describe("andar pela tela", () => {
  const box = (left: number, top: number, width = 200, height = 40) => ({ left, top, right: left + width, bottom: top + height });
  const best = (from: ReturnType<typeof box>, items: Record<string, ReturnType<typeof box>>, direction: "up" | "down" | "left" | "right") =>
    rank(from, Object.entries(items).map(([el, b]) => ({ el, box: b })), direction).map((r) => r.el);

  it("vai para o mais perto naquela direção e deixa o resto como reserva", () => {
    const items = { abaixo: box(0, 60), longe: box(0, 300), lado: box(260, 0), acima: box(0, -60) };
    expect(best(box(0, 0), items, "down")).toEqual(["abaixo", "longe"]);
    expect(best(box(0, 0), items, "up")).toEqual(["acima"]);
    expect(best(box(0, 0), items, "right")[0]).toBe("lado");
    expect(best(box(0, 0), items, "left")).toEqual([]);
  });
  it("prefere o que está alinhado, sem pular uma linha que só tem um botão na ponta direita", () => {
    expect(best(box(0, 0), { torto: box(500, 50), reto: box(20, 120) }, "down")[0]).toBe("reto");
    expect(best(box(0, 0), { chave: box(620, 90, 40), depois: box(0, 500) }, "down")).toEqual(["chave", "depois"]);
    expect(best(box(0, 0), { outraLinha: box(260, 60), mesmaLinha: box(500, 0) }, "right")[0]).toBe("mesmaLinha");
  });
  it("continua da borda da tela quando o foco ficou para trás", () => {
    const edge = { left: 0, right: 200, top: 92, bottom: 92 };
    expect(best(edge, { passou: box(0, 20), primeiro: box(0, 130), segundo: box(0, 200) }, "down")).toEqual(["primeiro", "segundo"]);
  });
});
