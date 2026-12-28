const crypto = require("node:crypto");
const fs = require("node:fs");

/**
 * Divide o instalador em partes, para a atualização baixar só as que mudaram.
 * O corte depende do conteúdo, e não da posição: se um arquivo do meio cresce, as partes depois dele continuam iguais.
 * Mudar estes números, ou a tabela, faz a próxima atualização ser baixada inteira.
 */
const LEAST = 8 * 1024;
const MOST = 128 * 1024;
/** Um corte a cada 32 KB, em média. */
const SHIFT = 32 - 15;
const GEAR = Uint32Array.from({ length: 256 }, (_, i) => crypto.createHash("sha256").update(`platin ${i}`).digest().readUInt32LE(0));
const ID = 12;
const ENTRY = 4 + ID;

const idOf = (bytes) => crypto.createHash("sha256").update(bytes).digest("latin1").slice(0, ID);

/** Corta os pedaços que chegam, de qualquer tamanho. `end` entrega o que sobrou. */
function cutter(onPart) {
  let kept = [];
  let length = 0;
  let h = 0;
  const close = () => {
    if (!length) return;
    onPart(kept.length === 1 ? kept[0] : Buffer.concat(kept, length));
    kept = [];
    length = 0;
    h = 0;
  };
  return {
    push(bytes) {
      let from = 0;
      for (let i = 0; i < bytes.length; i++) {
        h = ((h << 1) + GEAR[bytes[i]]) | 0;
        const size = length + i + 1 - from;
        if (size < LEAST || (h >>> SHIFT !== 0 && size < MOST)) continue;
        const piece = bytes.subarray(from, i + 1);
        kept.push(piece);
        length += piece.length;
        close();
        from = i + 1;
      }
      if (from < bytes.length) {
        // Cópia: quem lê o arquivo reaproveita a mesma memória no pedaço seguinte.
        kept.push(Buffer.from(bytes.subarray(from)));
        length += bytes.length - from;
      }
    },
    end: close,
  };
}

/** A lista de partes de um instalador: tamanho e identidade de cada uma, na ordem. */
function mapOf(bytes) {
  const parts = [];
  const cut = cutter((part) => {
    const entry = Buffer.alloc(ENTRY);
    entry.writeUInt32LE(part.length);
    entry.write(idOf(part), 4, "latin1");
    parts.push(entry);
  });
  cut.push(bytes);
  cut.end();
  return Buffer.concat(parts);
}

function readMap(map, size) {
  if (!map.length || map.length % ENTRY) return null;
  const parts = [];
  let at = 0;
  for (let i = 0; i < map.length; i += ENTRY) {
    const length = map.readUInt32LE(i);
    if (!length || length > MOST) return null;
    parts.push({ at, length, id: map.toString("latin1", i + 4, i + ENTRY) });
    at += length;
  }
  return at === size ? parts : null;
}

/** Onde está cada parte de um arquivo deste PC. Lido aos poucos, para o programa não parar enquanto isso. */
async function indexOf(file, index = new Map()) {
  let at = 0;
  const cut = cutter((part) => {
    const id = idOf(part);
    if (!index.has(id)) index.set(id, { file, at });
    at += part.length;
  });
  for await (const bytes of fs.createReadStream(file, { highWaterMark: 1024 * 1024 })) cut.push(bytes);
  cut.end();
  return index;
}

module.exports = { idOf, indexOf, mapOf, readMap };
