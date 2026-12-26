import { describe, expect, it } from "vitest";
import { rank } from "@/components/console/focus";
import { already, layoutOf, nameOf, needsCheck, padOf, parsePad, readPad } from "@/lib/controle";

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
    expect(padOf("USB Gamepad")).toBe("pc");
    expect(padOf("Logitech Dual Action (STANDARD GAMEPAD Vendor: 046d Product: c216)")).toBe("pc");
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
  it("acha LB e RB nos controles de PC, que numeram os botões de outro jeito", () => {
    const pc = (code: string, on: number[]) => [...readPad(pad({ id: `USB Gamepad  (Vendor: ${code.slice(0, 4)} Product: ${code.slice(5)})`, mapping: "", axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1.28] }, on, 16)).down];
    // PS2 com adaptador: L1 e R1 são 6 e 7, e o botão de baixo é o 2.
    expect(pc("0810:0001", [6, 7])).toEqual(["previous", "next"]);
    expect(pc("0810:0001", [4, 5])).toEqual(["pageUp", "pageDown"]);
    expect(pc("0810:0001", [2])).toEqual(["confirm"]);
    expect(pc("0079:0006", [4, 5, 2])).toEqual(["confirm", "previous", "next"]);
    // No modo de celular há dois números sem uso no meio.
    expect(pc("2563:0526", [6, 7, 0, 3, 4])).toEqual(["confirm", "list", "search", "previous", "next"]);
    // Fora do catálogo, a ordem mais comum.
    expect(pc("ffff:0001", [4, 5])).toEqual(["previous", "next"]);
    // De marca desconhecida, o app confere com a pessoa: o mesmo código serve a controles diferentes.
    expect(needsCheck("USB Gamepad (Vendor: 0810 Product: 0001)")).toBe(true);
    expect(needsCheck("Xbox 360 Controller (XInput STANDARD GAMEPAD)")).toBe(false);
    expect(needsCheck("Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)")).toBe(false);
  });
  it("vale o que a pessoa ensinou, em qualquer controle", () => {
    const id = "Xbox 360 Controller (XInput STANDARD GAMEPAD)";
    const layout = layoutOf({ id, mapping: "standard" }, { previous: 10, next: 11, confirm: 1 });
    expect([...readPad(pad({}, [10]), layout).down]).toEqual(["previous"]);
    expect([...readPad(pad({}, [11, 1]), layout).down]).toEqual(["confirm", "next"]);
    // O número antigo deixa de valer, e o que não foi ensinado continua.
    expect(readPad(pad({}, [4, 5, 0]), layout).down.size).toBe(0);
    expect([...readPad(pad({}, [2, 13]), layout).down]).toEqual(["list", "down"]);
  });
  it("aprende setas e gatilhos que vêm em eixos", () => {
    const id = "USB Gamepad (Vendor: 0810 Product: 0001)";
    const at = (axes: Record<number, number>) => pad({ id, mapping: "", axes: Array.from({ length: 10 }, (_, i) => axes[i] ?? (i === 9 ? 1.28 : 0)) }, [], 12);
    // Setas invertidas no eixo 9 e gatilho em um eixo que descansa em -1.
    const layout = layoutOf({ id, mapping: "" }, { up: { axis: 9, value: 0.14 }, down: { axis: 9, value: -1 }, pageUp: { axis: 3, value: 1 } });
    expect([...readPad(at({ 9: 0.1428 }), layout).down]).toEqual(["up"]);
    expect([...readPad(at({ 9: -1 }), layout).down]).toEqual(["down"]);
    expect(readPad(at({ 3: -1 }), layout).down.size).toBe(0);
    expect([...readPad(at({ 3: 0.9 }), layout).down]).toEqual(["pageUp"]);
    expect(readPad(at({}), layout).down.size).toBe(0);
  });
  it("sabe quando o botão já faz o que devia", () => {
    const base = layoutOf({ id: "USB Gamepad (Vendor: 0810 Product: 0001)", mapping: "" });
    expect(already(base, 6, "previous")).toBe(true);
    expect(already(base, 0, "confirm")).toBe(false);
    expect(already(base, { axis: 9, value: -1 }, "up")).toBe(true);
    expect(already(base, { axis: 1, value: -1 }, "up")).toBe(true);
    expect(already(base, { axis: 7, value: -1 }, "up")).toBe(false);
  });
  it("mostra o nome do controle que não é de Xbox nem de PlayStation", () => {
    expect(nameOf("USB Gamepad  (Vendor: 0810 Product: 0001)")).toBe("USB Gamepad (0810:0001)");
    expect(nameOf("Xbox 360 Controller (XInput STANDARD GAMEPAD)")).toBe("Xbox One");
    expect(nameOf("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)")).toBe("PS5");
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
