/**
 * Conquistas que dá para perder em jogos ainda sem roteiro pesquisado. A Steam não informa isso: cada lista tem fonte.
 * all = a fonte cobre o jogo inteiro, então o que não está em ids não se perde. Sem all, o resto fica como "não sabemos".
 */
export interface Missables {
  name: string;
  ids: string[];
  safe?: string[];
  all: boolean;
  source: string;
}
export const PERDIVEIS: ReadonlyMap<number, Missables> = new Map<number, Missables>([
  [379430, {"name": "Kingdom Come: Deliverance", "ids": ["Completionist", "Merciful", "Virgin", "KarelGott", "Firestarter", "Cavalier", "Ginger", "Sinner", "Casanova", "PlagueDoctor", "TalmbergPreparation", "Freud"], "all": false, "source": "https://www.powerpyx.com/kingdom-come-deliverance-trophy-guide-roadmap/"}],
  [1771300, {"name": "Kingdom Come: Deliverance II", "ids": ["1", "2", "27", "16", "17", "18", "30", "29", "37", "33", "34", "36", "38", "47", "32", "23", "28"], "all": false, "source": "https://www.powerpyx.com/kingdom-come-deliverance-2-trophy-guide-roadmap/"}],
  [1088850, {"name": "Marvel's Guardians of the Galaxy", "ids": ["NEW_ACHIEVEMENT_52", "NEW_ACHIEVEMENT_53", "NEW_ACHIEVEMENT_54", "NEW_ACHIEVEMENT_55", "NEW_ACHIEVEMENT_56", "NEW_ACHIEVEMENT_57"], "all": true, "source": "https://www.powerpyx.com/guardians-of-the-galaxy-trophy-guide-roadmap/"}],
  [2947440, {"name": "SILENT HILL f", "ids": ["0015", "0016", "0017", "0018", "0025", "0026", "0027", "0028", "0029", "0030", "0031", "0032", "0033", "0034", "0035", "0036", "0037", "0038", "0039", "0040", "0041", "0042", "0043", "0044", "0045", "0046", "0047", "0048", "0049", "0050", "0051", "0052", "0053", "0054", "0055", "0056"], "safe": ["0001", "0002", "0003", "0004", "0005", "0006", "0007", "0008", "0009", "0010", "0011", "0012", "0013", "0014"], "all": false, "source": "https://www.powerpyx.com/silent-hill-f-trophy-guide-roadmap/"}],
  [2172010, {"name": "Until Dawn", "ids": ["TRP_SYMPHONY", "TRP_WOLFMAN", "TRP_TALETWO", "TRP_THEEND", "TRP_ALLLIVE", "TRP_OPENED", "TRP_FATEFUL", "TRP_PSYCHOPATH", "TRP_SAW", "TRP_ASH", "TRP_OTHERS", "TRP_WRONGONE", "TRP_FATAL", "TRP_SEMATARY", "TRP_BLACKWOOD", "TRP_CALLS", "TRP_SURVIVOR", "TRP_DRAG", "TRP_SELFIE", "TRP_TALKTOEM", "TRP_LODGE", "TRP_JOSH", "TRP_BREATHE", "TRP_CARNIVAL", "TRP_SHINING", "TRP_OMEN"], "all": true, "source": "https://www.powerpyx.com/until-dawn-ps5-remaster-trophy-guide-roadmap/"}],
  [3768760, {"name": "007 First Light", "ids": [], "all": true, "source": "https://www.powerpyx.com/007-first-light-trophy-guide-roadmap/"}],
]);
