const fs = require("fs");
const path = require("path");

// ================= HELPERS =================

const mod = (n, m) => ((n % m) + m) % m;

const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));

const modInverse = (a, m) => {
  a = mod(a, m);
  for (let x = 1; x < m; x++) {
    if ((a * x) % m === 1) return x;
  }
  return null;
};

// ================= KEY MATRIX =================

const getKeyMatrix = (key) => {
  key = key.toUpperCase().replace(/[^A-Z]/g, "");
  const size = Math.sqrt(key.length);

  if (![2, 3].includes(size)) {
    throw new Error("Key must be 4 or 9 letters");
  }

  let matrix = [];
  let k = 0;

  for (let i = 0; i < size; i++) {
    matrix[i] = [];
    for (let j = 0; j < size; j++) {
      matrix[i][j] = key.charCodeAt(k++) - 65;
    }
  }

  return matrix;
};

// ================= MATRIX OPS =================

const multiplyMatrixVector = (matrix, vector, modVal) => {
  return matrix.map(row => {
    let sum = 0;
    for (let i = 0; i < row.length; i++) {
      sum += row[i] * vector[i];
    }
    return mod(sum, modVal);
  });
};

// ================= INVERSE =================

// 2x2
const invert2x2 = (m, modVal) => {
  const [[a, b], [c, d]] = m;

  let det = mod(a * d - b * c, modVal);
  const invDet = modInverse(det, modVal);

  if (!invDet) throw new Error("Matrix not invertible");

  return [
    [mod(d * invDet, modVal), mod(-b * invDet, modVal)],
    [mod(-c * invDet, modVal), mod(a * invDet, modVal)],
  ];
};

// 3x3
const invert3x3 = (m, modVal) => {
  const det =
    m[0][0]*(m[1][1]*m[2][2] - m[1][2]*m[2][1]) -
    m[0][1]*(m[1][0]*m[2][2] - m[1][2]*m[2][0]) +
    m[0][2]*(m[1][0]*m[2][1] - m[1][1]*m[2][0]);

  const invDet = modInverse(mod(det, modVal), modVal);
  if (!invDet) throw new Error("Matrix not invertible");

  let inv = [];

  inv[0] = [
    mod((m[1][1]*m[2][2] - m[1][2]*m[2][1]) * invDet, modVal),
    mod(-(m[0][1]*m[2][2] - m[0][2]*m[2][1]) * invDet, modVal),
    mod((m[0][1]*m[1][2] - m[0][2]*m[1][1]) * invDet, modVal),
  ];

  inv[1] = [
    mod(-(m[1][0]*m[2][2] - m[1][2]*m[2][0]) * invDet, modVal),
    mod((m[0][0]*m[2][2] - m[0][2]*m[2][0]) * invDet, modVal),
    mod(-(m[0][0]*m[1][2] - m[0][2]*m[1][0]) * invDet, modVal),
  ];

  inv[2] = [
    mod((m[1][0]*m[2][1] - m[1][1]*m[2][0]) * invDet, modVal),
    mod(-(m[0][0]*m[2][1] - m[0][1]*m[2][0]) * invDet, modVal),
    mod((m[0][0]*m[1][1] - m[0][1]*m[1][0]) * invDet, modVal),
  ];

  return inv;
};

const invertMatrix = (matrix, modVal) => {
  if (matrix.length === 2) return invert2x2(matrix, modVal);
  if (matrix.length === 3) return invert3x3(matrix, modVal);
  throw new Error("Unsupported size");
};

// ================= CORE =================

const hillProcess = (data, matrix, mode, modVal) => {
  const size = matrix.length;

  let nums = Array.from(data);

  while (nums.length % size !== 0) nums.push(0);

  let usedMatrix = matrix;

  if (mode === "decrypt") {
    usedMatrix = invertMatrix(matrix, modVal);
  }

  let result = [];

  for (let i = 0; i < nums.length; i += size) {
    const chunk = nums.slice(i, i + size);
    const res = multiplyMatrixVector(usedMatrix, chunk, modVal);
    result.push(...res);
  }

  return Buffer.from(result);
};

// ================= CONTROLLER =================

exports.encrypt = (req, res) => {
  try {
    if (!req.file) return res.status(400).send("No file");
    if (!req.body.key) return res.status(400).send("Key required");

    const buffer = fs.readFileSync(req.file.path); // ✅ binary
    const keyMatrix = getKeyMatrix(req.body.key);

    const encrypted = hillProcess(buffer, keyMatrix, "encrypt", 256);

    const outPath = path.join("uploads", `enc_${req.file.originalname}`);
    fs.writeFileSync(outPath, encrypted);

    res.download(outPath, () => {
      fs.unlinkSync(req.file.path);
      fs.unlinkSync(outPath);
    });

  } catch (err) {
    console.error(err);
    res.status(500).send(err.message);
  }
};

exports.decrypt = (req, res) => {
  try {
    if (!req.file) return res.status(400).send("No file");
    if (!req.body.key) return res.status(400).send("Key required");

    const buffer = fs.readFileSync(req.file.path); // ✅ binary
    const keyMatrix = getKeyMatrix(req.body.key);

    const decrypted = hillProcess(buffer, keyMatrix, "decrypt", 256);

    const outPath = path.join("uploads", `dec_${req.file.originalname}`);
    fs.writeFileSync(outPath, decrypted);

    res.download(outPath, () => {
      fs.unlinkSync(req.file.path);
      fs.unlinkSync(outPath);
    });

  } catch (err) {
    console.error(err);
    res.status(500).send(err.message);
  }
};