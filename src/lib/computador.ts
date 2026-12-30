import "server-only";

export const MAC = process.platform === "darwin";
/** Como a tela chama o computador em que o programa está. */
export const COMPUTER = MAC ? "Mac" : "PC";
