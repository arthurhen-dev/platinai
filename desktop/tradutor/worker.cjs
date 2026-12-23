// Tradutor de inglês para português que roda neste PC, sem internet: motor Bergamot e modelo do Firefox, da Mozilla.
// Fica em uma thread própria para a tela não travar. Recebe { id, texts } e devolve { id, texts } ou { id, error }.
const fs = require("node:fs");
const path = require("node:path");
const { parentPort } = require("node:worker_threads");

const CONFIG = `beam-size: 1
normalize: 1.0
word-penalty: 0
cpu-threads: 0
gemm-precision: int8shiftAlphaAll
skip-cost: true
alignment: soft
quiet: true
quiet-translation: true
max-length-break: 128
mini-batch-words: 1024
workspace: 128
max-length-factor: 2.0
`;

async function open() {
  const read = (file) => fs.promises.readFile(path.join(__dirname, file));
  const [wasmBinary, model, shortlist, vocabulary] = await Promise.all([read("motor.wasm"), read("modelo.bin"), read("lexico.bin"), read("vocabulario.spm")]);
  const engine = await require("./motor.cjs")({ wasmBinary });
  const memory = (bytes, alignment) => {
    const block = new engine.AlignedMemory(bytes.byteLength, alignment);
    block.getByteArrayView().set(new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    return block;
  };
  const words = new engine.AlignedMemoryList();
  words.push_back(memory(vocabulary, 64));
  const translator = new engine.TranslationModel(CONFIG, memory(model, 256), memory(shortlist, 64), words, null);
  const service = new engine.BlockingService({ cacheSize: 0 });
  return (texts) => {
    const input = new engine.VectorString();
    const options = new engine.VectorResponseOptions();
    for (const text of texts) {
      input.push_back(text);
      options.push_back({ alignment: false, html: false, qualityScores: false });
    }
    const response = service.translate(translator, input, options);
    const out = texts.map((_, i) => response.get(i).getTranslatedText());
    for (const object of [response, input, options]) object.delete();
    return out;
  };
}

const ready = open();
ready.catch(() => {});
parentPort.on("message", ({ id, texts }) => {
  ready.then((translate) => parentPort.postMessage({ id, texts: translate(texts) })).catch((error) => parentPort.postMessage({ id, error: String(error?.message ?? error) }));
});
