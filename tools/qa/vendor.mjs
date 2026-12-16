// Loader compatibility and decoder unit tests for the pinned vendor bundles.
// Expose the existing webpack loader in memory *after* instrumentation.
// Source files, module bodies and counters are unchanged.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

export function vendorTests({ dir, includes, collect }) {
  for (const [app, file, name] of [
    ["qrmaker", "jsqr.js", "jsQR"],
    ["qrmaker", "qr-code-styling.js", "QRCodeStyling"],
    ["screener", "konva.min.js", "Konva"],
  ]) {
    if (!includes(app)) continue;
    const source = readFileSync(join(dir, app, "vendor", file), "utf8");
    const code =
      name === "jsQR"
        ? source
            .replace(
              "function __webpack_require__(moduleId){",
              "function __webpack_require__(moduleId){globalThis.testLoader=__webpack_require__;",
            )
            .replaceAll(
              "exports.decode=decode;",
              `exports.decode=decode;
             if(typeof runEuclideanAlgorithm==="function") Object.assign(exports,{runEuclideanAlgorithm,findErrorMagnitudes});
             if(typeof DATA_MASKS!=="undefined") Object.assign(exports,{DATA_MASKS,buildFunctionPatternMask});`,
            )
            .replace("exports.locate=locate;", "exports.locate=locate;exports.scorePattern=scorePattern;")
        : source;
    const script = new vm.Script(code, { filename: file });
    for (const mode of ["commonjs", "amd", "exports"]) {
      let library;
      const ctx = {};
      if (mode === "commonjs") Object.assign(ctx, { module: { exports: {} }, exports: {} });
      if (mode === "amd") ctx.define = Object.assign((...args) => (library = args.at(-1)()), { amd: true });
      if (mode === "exports") ctx.exports = {};
      script.runInNewContext(ctx, { timeout: 5000 });
      library ??= ctx.module?.exports ?? ctx.exports?.[name] ?? ctx[name];
      if (name === "Konva") assert.equal(typeof library.Stage, "function");
      else assert.equal(typeof library, "function");
      if (name === "jsQR" && mode === "commonjs") decoder(ctx.testLoader);
      collect(ctx.__coverage__);
    }
  }
}

function decoder(load) {
  // Default import compatibility for ES and CommonJS module shapes.
  for (const item of [{ __esModule: true, default: 42 }, "classic"]) {
    const getter = load.n(item);
    assert.equal(getter.a, item.default ?? item);
    load.d(getter, "a", () => null);
    assert.equal(getter.a, getter());
  }
  const GF = load(1).default,
    Poly = load(2).default;
  const field = new GF(0x11d, 256, 0);
  const poly = new Poly(field, Uint8ClampedArray.of(3, 5));
  for (const f of [
    () => field.inverse(0),
    () => field.log(0),
    () => field.buildMonomial(-1, 2),
    () => new Poly(field, []),
    () => poly.multiplyByMonomial(-1, 1),
  ])
    assert.throws(f);
  assert.ok(new Poly(field, [0, 0, 0]).isZero());
  assert.equal(field.buildMonomial(2, 0), field.zero);
  assert.equal(poly.multiply(0), field.zero);
  assert.equal(poly.multiply(1), poly);
  assert.ok(poly.multiplyPoly(field.zero).isZero());
  assert.ok(poly.multiplyByMonomial(1, 0).isZero());
  assert.equal(poly.evaluateAt(0), 5);
  const { decode } = load(6);
  const bits = (n, w) => n.toString(2).padStart(w, "0");
  const bytes = (s) =>
    Uint8ClampedArray.from(
      s
        .padEnd(Math.ceil(s.length / 8) * 8, "0")
        .match(/.{8}/g)
        ?.map((b) => parseInt(b, 2)) || [],
    );
  for (const [length, value, width] of [
    [1, 10, 4],
    [2, 100, 7],
    [3, 1000, 10],
  ])
    assert.throws(() => decode(bytes("0001" + bits(length, 10) + bits(value, width)), 1), /numeric/);
  assert.throws(() => decode(bytes("0100" + bits(40, 8)), 1), /read/);
  for (const [prefix, value, width] of [
    ["0", 26, 7],
    ["10", 320, 14],
    ["110", 30000, 21],
    ["111", -1, 0],
  ]) {
    const eci = decode(bytes("0111" + prefix + (width ? bits(value, width) : "")), 1);
    assert.equal(eci.chunks[0].assignmentNumber, value);
  }
  const kanji = decode(bytes("1000" + bits(2, 8) + bits(0, 13) + bits(31 * 192 + 1, 13)), 1);
  assert.deepEqual([...kanji.bytes], [0x81, 0x40, 0xe0, 0x41]);
  assert.equal(decode(bytes(""), 27).text, "");
  assert.equal(decode(bytes("0100" + bits(1, 16) + bits(255, 8)), 12).text, "");
  const matrix = load(0).BitMatrix;
  const decodeMatrix = load(5).decode;
  assert.equal(decodeMatrix(null), null);
  for (const size of [13, 21, 45]) {
    const empty = new matrix(new Uint8ClampedArray(size * size), size);
    assert.equal(decodeMatrix(empty), null);
  }
  assert.ok(!load(4).binarize(new Uint8ClampedArray(32 * 32 * 4), 32, 32, false).inverted);
  // A zero codeword is valid for every parity length. Exercise correction
  // through the actual Reed-Solomon decoder, then exceed its repair budget.
  const rs = load(9);
  checkRecovery(load, field, rs);
  checkPatterns(load);
  const extra = decode(bytes("0001" + bits(3, 10) + bits(123, 10)), 1);
  assert.equal(extra.text, "123");
  assert.equal(decode(bytes("0010" + bits(2, 9) + bits(1, 11)), 1).text, "01");
  assert.equal(decode(bytes("0001000000000011"), 1), undefined);
  assert.equal(decode(bytes("01111111"), 1), undefined);
  assert.equal(decode(bytes("11110000"), 1).text, "");
  const read = load(3).default;
  for (const inversionAttempts of ["invertFirst", "attemptBoth"])
    assert.equal(read(new Uint8ClampedArray(64 * 64 * 4), 64, 64, { inversionAttempts }), null);
  for (const n of [1, 2, 4, 6, 9]) {
    const block = new Uint8ClampedArray(26);
    for (let i = 0; i < n; i++) block[i] = 3 + 13 * i;
    const corrected = rs.decode(block, 10);
    if (n <= 4) assert.ok(corrected && corrected.every((byte) => byte === 0));
    else assert.equal(corrected, null);
  }
}
function checkRecovery(load, field, rs) {
  const { zero, one } = field;
  const { runEuclideanAlgorithm: euclid } = rs;
  for (const [a, b, r] of [
    [zero, one, 0],
    [one, field.buildMonomial(1, 1), 0],
    [one, zero, 0],
    [one, one, 0],
    [field.buildMonomial(2, 1), field.buildMonomial(1, 1), 2],
  ]) {
    assert.equal(euclid(field, a, b, r), null);
  }
  const baseOne = new (load(1).default)(0x11d, 256, 1);
  assert.equal(rs.findErrorMagnitudes(baseOne, baseOne.one, [1])[0], 1);
  // The two syndromes disagree about the error location for these shortened words.
  for (const block of [
    [1, 1],
    [1, 3],
  ])
    assert.equal(rs.decode(block, 2), null);
}

function checkPatterns(load) {
  const { BitMatrix } = load(0),
    { decode, DATA_MASKS, buildFunctionPatternMask } = load(5);
  const { locate, scorePattern } = load(12);
  const empty = (size) => BitMatrix.createEmpty(size, size);
  const blank = empty(70);
  assert.equal(scorePattern({ x: 1, y: 1 }, [1, 1, 3, 1, 1], null), Infinity);
  const square = load(11).extract(blank, {
    dimension: 21,
    topLeft: { x: 1, y: 1 },
    topRight: { x: 20, y: 1 },
    bottomLeft: { x: 1, y: 20 },
    alignmentPattern: { x: 20, y: 20 },
  });
  assert.equal(square.matrix.width, 21);
  const finder = empty(70);
  for (const [offset, ink] of [
    [0, true],
    [3, false],
    [6, true],
  ])
    finder.setRegion(8 + offset, 8 + offset, 21 - 2 * offset, 21 - 2 * offset, ink);
  assert.equal(locate(finder), null);
  // Three identical horizontal stripes resemble finders in one direction only.
  for (const [x0, y] of [
    [1, 5],
    [1, 9],
    [1, 13],
  ]) {
    for (let h = 0; h < 3; h++)
      for (const [x, w] of [
        [4, 1],
        [6, 2],
        [9, 1],
      ])
        blank.setRegion(x + x0, y + h, w, 1, true);
  }
  assert.equal(locate(blank), null);

  // Adjacent scan lines in a skewed or partially occluded pattern may
  // enclose the previous line completely, or be too wide to belong to it.
  // Bound the candidate search to a crop whose final scan line is still
  // inside the underlying bitmap, to check pending-pattern cleanup at EOF.
  // Two horizontal strips with a gradually widening center test alignment
  // and finder grouping. Without three finders these must not decode.
  for (const center of [6, 14]) {
    const trapezoid = empty(70);
    for (const [y, width] of [
      [10, center],
      [11, center + 2],
    ]) {
      const left = 35 - width / 2;
      for (const [start, span] of [
        [left - 10, 5],
        [left, width],
        [left + width + 5, 5],
      ])
        trapezoid.setRegion(start, y, span, 1, true);
    }
    assert.equal(locate(trapezoid), null);
  }
  const edge = empty(32);
  for (const [x, w] of [
    [5, 2],
    [9, 6],
    [17, 2],
  ])
    edge.setRegion(x, 12, w, 8, true);
  assert.equal(locate({ width: 32, height: 16, get: edge.get.bind(edge) }), null);
  for (const width of [6, 8]) {
    const skew = empty(64);
    for (const [y, unit] of [
      [6, 5],
      [7, width],
    ]) {
      for (const [start, length] of [
        [-3, 1],
        [-1, 3],
        [3, 1],
      ]) {
        skew.setRegion(30 + start * unit, y, length * unit, 1, true);
      }
    }
    for (const [y, unit] of [
      [20, 6],
      [21, 8],
    ]) {
      skew.setRegion(32 - 2 * unit, y, unit / 2, 1, true);
      skew.setRegion(32 - unit / 2, y, unit, 1, true);
      skew.setRegion(32 + unit * 1.5, y, unit / 2, 1, true);
    }
    assert.equal(locate(skew), null);
  }
  const damaged = empty(45);
  // A version 40 header on a version 7 grid leaves too few codewords.
  const version = load(10).VERSIONS[39];
  const header = version.infoBits.toString(2).padStart(18, "0");
  for (let i = 0; i < 18; i++) damaged.set(45 - 9 - (i % 3), 5 - Math.floor(i / 3), header[i] === "1");
  setFormat(damaged);
  assert.equal(decode(damaged), null);
  // A version 1 symbol with a truncated numeric payload. Supply the corrected
  // data block through the RS boundary, and require a failed parse to stay local.
  const grid = empty(21);
  setFormat(grid);
  const rs = load(9),
    correct = rs.decode;
  try {
    rs.decode = () => Uint8ClampedArray.of(0x1f, 0xff, 0xff);
    assert.equal(decode(grid), null);
  } finally {
    rs.decode = correct;
  }
  assert.ok(DATA_MASKS[5]({ x: 2, y: 3 }));
  assert.ok(buildFunctionPatternMask(load(10).VERSIONS[0]).get(0, 0));
  function setFormat(matrix) {
    const bits = (0x2183).toString(2).padStart(15, "0");
    let i = 0;
    for (let x = 0; x <= 8; x++) if (x !== 6) matrix.set(x, 8, bits[i++] === "1");
    for (let y = 7; y >= 0; y--) if (y !== 6) matrix.set(8, y, bits[i++] === "1");
  }
}
