/**
 * Leitor do formato KeyValues binário da Valve, usado nos arquivos de conquistas do cliente da Steam.
 * O arquivo vem do disco e pode estar pela metade: tudo que não fecha direito vira erro, nunca leitura fora do limite.
 */
const MAX_BYTES = 16 * 1024 * 1024;
const MAX_DEPTH = 24;

function parseBinaryVdf(buffer) {
  if (buffer.length > MAX_BYTES) throw new Error("Arquivo grande demais.");
  let at = 0;
  const need = (n) => {
    if (at + n > buffer.length) throw new Error("Arquivo incompleto.");
  };
  const text = () => {
    const end = buffer.indexOf(0, at);
    if (end < 0) throw new Error("Texto sem fim.");
    const value = buffer.toString("utf8", at, end);
    at = end + 1;
    return value;
  };
  const map = (depth) => {
    if (depth > MAX_DEPTH) throw new Error("Níveis demais.");
    const out = new Map();
    for (;;) {
      if (at >= buffer.length) {
        // A raiz pode terminar junto com o arquivo; um nível interno, não.
        if (depth === 0) return out;
        throw new Error("Arquivo incompleto.");
      }
      const type = buffer[at++];
      if (type === 0x08 || type === 0x0b) return out;
      const key = text();
      if (type === 0x00) out.set(key, map(depth + 1));
      else if (type === 0x01) out.set(key, text());
      else if (type === 0x02 || type === 0x04 || type === 0x06) {
        need(4);
        out.set(key, buffer.readInt32LE(at));
        at += 4;
      } else if (type === 0x03) {
        need(4);
        out.set(key, buffer.readFloatLE(at));
        at += 4;
      } else if (type === 0x07 || type === 0x0a) {
        need(8);
        out.set(key, type === 0x07 ? buffer.readBigUInt64LE(at) : buffer.readBigInt64LE(at));
        at += 8;
      } else throw new Error(`Tipo desconhecido: ${type}.`);
    }
  };
  return map(0);
}

module.exports = { parseBinaryVdf };
