import { describe, expect, it } from "vitest";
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
  it("entende o controle da Sony que veio sem conversão", () => {
    const raw = { id: "Wireless Controller (Vendor: 054c Product: 05c4)", mapping: "" as GamepadMappingType };
    const axes = [0, 0, 0, -1, -1, 0, 0, 0, 0, 1.28];
    expect([...readPad(pad({ ...raw, axes }, [1], 14)).down]).toEqual(["confirm"]);
    expect([...readPad(pad({ ...raw, axes }, [0, 2, 12], 14)).down]).toEqual(["list", "back"]);
    expect([...readPad(pad({ ...raw, axes: [...axes.slice(0, 9), -1] }, [], 14)).down]).toEqual(["up"]);
    expect([...readPad(pad({ ...raw, axes: [...axes.slice(0, 9), 1 / 7] }, [], 14)).down]).toEqual(["down"]);
  });
});
