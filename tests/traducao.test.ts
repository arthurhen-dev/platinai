import { describe, expect, it } from "vitest";
import { ROTEIROS } from "@/content/roteiros";
import { TRADUCOES } from "@/content/traducoes";
import { inEnglish, missedOrder, polish, prepare, withOrder } from "@/lib/traducao/texto";

describe("tradução das conquistas", () => {
  it("separa inglês de português, até nos textos curtos", () => {
    expect(inEnglish(["Kill 10 bears", "Defeat the boss without taking damage.", null, "Find all notes"])).toEqual([true, true, false, true]);
    expect(inEnglish(["Mate 10 ursos", "Derrote o chefe sem levar dano.", "Complete a missão"])).toEqual([false, false, false]);
    // Uma só esquecida em inglês no meio de um jogo em português
    expect(inEnglish(["Mate o chefe com a faca", "Colete todos os itens do mapa", "Kill the boss with a knife"])).toEqual([false, false, true]);
    expect(inEnglish(["Acaba la partida sin morir", "Encuentra todas las cartas del juego"])).toEqual([false, false]);
  });
  it("prepara o inglês para o tradutor", () => {
    expect(prepare("Beat the game on Hard Difficulty")).toBe("Finish the game on hard difficulty");
    expect(prepare("Beat Krauser")).toBe("Defeat Krauser");
    expect(prepare("Get Decapitated 500 Times")).toBe("Be Decapitated 500 Times");
    expect(prepare("Win 3 Matches With Santa Claus")).toBe("Win 3 matches with Santa Claus");
  });
  it("conserta os vícios da tradução", () => {
    expect(polish("Obtain all weapons.", "Obter todas as armas.")).toBe("Obtenha todas as armas.");
    expect(polish("Kill 50 Bears", "Mata 50 Ursos.")).toBe("Mate 50 Ursos");
    expect(polish("Kill 5 zombies", "Kill 5 zumbis")).toBe("Mate 5 zumbis");
    expect(polish("Finish the game on hard difficulty", "Termine o jogo sobre dificuldade dura")).toBe("Termine o jogo na dificuldade difícil");
    expect(polish("Kill 10 bears without taking damage.", "Mate 10 ursos sem receber danos.")).toBe("Mate 10 ursos sem levar dano.");
    expect(polish("That is up to you.", "Isso é contigo.")).toBe("Isso é com você.");
  });
  it("recusa a tradução que perdeu número ou deixou inglês no meio", () => {
    expect(polish("Kill 50 bears", "Mate ursos")).toBeNull();
    expect(polish("Win on Hell on Earth", "Ganhe um jogo on Hell on Earth")).toBeNull();
  });
  it("refaz a frase em que a ordem se perdeu", () => {
    expect(missedOrder("Defeat Infected Bat", "Morcego Infectado De Derrota")).toBe("Infected Bat");
    expect(withOrder("Defeat Infected Bat", "Morcego infectado")).toBe("Derrote morcego infectado");
    expect(withOrder("Finish Stronghold on normal difficulty", "Stronghold na dificuldade normal")).toBe("Termine Stronghold na dificuldade normal");
    expect(missedOrder("Defeat the boss", "Derrote o chefe")).toBeNull();
  });
  it("tradução feita à mão: cada conquista tem nome, e combina com o roteiro do mesmo jogo", () => {
    for (const [appId, all] of TRADUCOES) {
      for (const [id, [name, description]] of Object.entries(all)) {
        expect(name.trim(), `${appId} ${id}`).not.toBe("");
        expect(description === null || description.trim().length > 0, `${appId} ${id}`).toBe(true);
      }
      const roteiro = ROTEIROS.get(appId);
      if (roteiro) expect(Object.keys(all).sort()).toEqual(Object.keys(roteiro.achievements).sort());
    }
  });
});
