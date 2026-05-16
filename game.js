const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const PREVIEW_BLOCK = 24;
const COLORS = {
  I: "#27b7c9",
  J: "#5e8ee8",
  L: "#f0a340",
  O: "#f6cf58",
  S: "#5fc77c",
  T: "#b982e8",
  Z: "#f36f72",
};

const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
};

const canvas = document.querySelector("#board");
const ctx = canvas.getContext("2d");
const nextCanvas = document.querySelector("#nextPiece");
const nextCtx = nextCanvas.getContext("2d");
const scoreEl = document.querySelector("#score");
const linesEl = document.querySelector("#lines");
const levelEl = document.querySelector("#level");
const statusText = document.querySelector("#statusText");
const startButton = document.querySelector("#startButton");
const restartButton = document.querySelector("#restartButton");
const pauseButton = document.querySelector("#pauseButton");
const touchControls = document.querySelector(".touch-controls");

let board = createBoard();
let current = null;
let next = null;
let score = 0;
let lines = 0;
let level = 1;
let dropCounter = 0;
let lastTime = 0;
let running = false;
let paused = false;
let gameOver = false;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function randomPiece() {
  const types = Object.keys(SHAPES);
  const type = types[Math.floor(Math.random() * types.length)];
  return {
    type,
    shape: SHAPES[type].map((row) => [...row]),
    x: Math.floor(COLS / 2) - Math.ceil(SHAPES[type][0].length / 2),
    y: 0,
  };
}

function startGame() {
  if (running && !gameOver) return;
  resetGame();
  running = true;
  paused = false;
  statusText.textContent = "方向键移动，↑ 旋转，空格硬降";
  requestAnimationFrame(update);
}

function resetGame() {
  board = createBoard();
  current = randomPiece();
  next = randomPiece();
  score = 0;
  lines = 0;
  level = 1;
  dropCounter = 0;
  lastTime = 0;
  running = false;
  paused = false;
  gameOver = false;
  statusText.textContent = "准备开始";
  pauseButton.setAttribute("aria-label", "暂停");
  pauseButton.title = "暂停";
  syncStats();
  draw();
}

function togglePause() {
  if (!running || gameOver) return;
  paused = !paused;
  statusText.textContent = paused ? "已暂停" : "继续游戏";
  pauseButton.setAttribute("aria-label", paused ? "继续" : "暂停");
  pauseButton.title = paused ? "继续" : "暂停";
  if (!paused) {
    lastTime = 0;
    requestAnimationFrame(update);
  }
  draw();
}

function update(time = 0) {
  if (!running || paused || gameOver) return;
  const delta = time - lastTime;
  lastTime = time;
  dropCounter += delta;

  if (dropCounter > dropInterval()) {
    softDrop();
  }

  draw();
  requestAnimationFrame(update);
}

function dropInterval() {
  return Math.max(110, 820 - (level - 1) * 70);
}

function softDrop() {
  if (!canAct()) return;
  current.y += 1;
  if (collides(current)) {
    current.y -= 1;
    lockPiece();
  }
  dropCounter = 0;
}

function hardDrop() {
  if (!canAct()) return;
  let distance = 0;
  while (!collides(current)) {
    current.y += 1;
    distance += 1;
  }
  current.y -= 1;
  score += Math.max(0, distance - 1) * 2;
  lockPiece();
  syncStats();
  draw();
}

function move(dir) {
  if (!canAct()) return;
  current.x += dir;
  if (collides(current)) current.x -= dir;
  draw();
}

function rotateCurrent() {
  if (!canAct() || current.type === "O") return;
  const original = current.shape;
  const rotated = rotateMatrix(original);
  current.shape = rotated;

  const offsets = [0, -1, 1, -2, 2];
  for (const offset of offsets) {
    current.x += offset;
    if (!collides(current)) {
      draw();
      return;
    }
    current.x -= offset;
  }

  current.shape = original;
}

function rotateMatrix(matrix) {
  return matrix[0].map((_, index) => matrix.map((row) => row[index]).reverse());
}

function collides(piece) {
  for (let y = 0; y < piece.shape.length; y += 1) {
    for (let x = 0; x < piece.shape[y].length; x += 1) {
      if (!piece.shape[y][x]) continue;
      const boardX = piece.x + x;
      const boardY = piece.y + y;
      if (boardX < 0 || boardX >= COLS || boardY >= ROWS) return true;
      if (boardY >= 0 && board[boardY][boardX]) return true;
    }
  }
  return false;
}

function lockPiece() {
  current.shape.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) return;
      const boardY = current.y + y;
      const boardX = current.x + x;
      if (boardY >= 0) board[boardY][boardX] = current.type;
    });
  });

  clearLines();
  current = next;
  next = randomPiece();

  if (collides(current)) {
    gameOver = true;
    running = false;
    statusText.textContent = "游戏结束，点击重开再来一局";
  }

  syncStats();
}

function clearLines() {
  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (board[y].every(Boolean)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(null));
      cleared += 1;
      y += 1;
    }
  }

  if (!cleared) return;
  const points = [0, 100, 300, 500, 800][cleared] * level;
  score += points;
  lines += cleared;
  level = Math.floor(lines / 10) + 1;
}

function syncStats() {
  scoreEl.textContent = score.toLocaleString("zh-CN");
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBoardBackground();
  drawCells(ctx, board, BLOCK);
  drawGhost();
  if (current) drawPiece(ctx, current, BLOCK);
  drawNext();

  if (paused || gameOver || !running) {
    drawOverlay(paused ? "暂停" : gameOver ? "结束" : "待机");
  }
}

function drawBoardBackground() {
  ctx.fillStyle = "rgba(250, 253, 255, 0.72)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tone = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  tone.addColorStop(0, "rgba(255,255,255,0.58)");
  tone.addColorStop(0.48, "rgba(39,183,201,0.07)");
  tone.addColorStop(1, "rgba(215,155,42,0.06)");
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(63, 83, 107, 0.08)";
  ctx.lineWidth = 1;
  for (let x = 1; x < COLS; x += 1) {
    ctx.beginPath();
    ctx.moveTo(x * BLOCK, 0);
    ctx.lineTo(x * BLOCK, canvas.height);
    ctx.stroke();
  }
  for (let y = 1; y < ROWS; y += 1) {
    ctx.beginPath();
    ctx.moveTo(0, y * BLOCK);
    ctx.lineTo(canvas.width, y * BLOCK);
    ctx.stroke();
  }
}

function drawCells(context, matrix, blockSize, offsetX = 0, offsetY = 0) {
  matrix.forEach((row, y) => {
    row.forEach((type, x) => {
      if (!type) return;
      drawBlock(context, offsetX + x * blockSize, offsetY + y * blockSize, blockSize, COLORS[type]);
    });
  });
}

function drawPiece(context, piece, blockSize, alpha = 1) {
  context.save();
  context.globalAlpha = alpha;
  piece.shape.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) return;
      drawBlock(
        context,
        (piece.x + x) * blockSize,
        (piece.y + y) * blockSize,
        blockSize,
        COLORS[piece.type],
      );
    });
  });
  context.restore();
}

function drawGhost() {
  if (!current || !running || paused || gameOver) return;
  const ghost = {
    ...current,
    shape: current.shape.map((row) => [...row]),
  };
  while (!collides(ghost)) ghost.y += 1;
  ghost.y -= 1;
  drawPiece(ctx, ghost, BLOCK, 0.22);
}

function drawBlock(context, x, y, size, color) {
  context.save();
  context.shadowColor = color;
  context.shadowBlur = 12;
  context.fillStyle = color;
  context.fillRect(x + 2, y + 2, size - 4, size - 4);

  context.shadowBlur = 0;
  const shine = context.createLinearGradient(x, y, x, y + size);
  shine.addColorStop(0, "rgba(255,255,255,0.62)");
  shine.addColorStop(0.36, "rgba(255,255,255,0.18)");
  shine.addColorStop(1, "rgba(54,75,96,0.16)");
  context.fillStyle = shine;
  context.fillRect(x + 2, y + 2, size - 4, size - 4);

  context.fillStyle = "rgba(255,255,255,0.5)";
  context.fillRect(x + 4, y + 4, size - 8, Math.max(3, size * 0.14));
  context.strokeStyle = "rgba(255,255,255,0.58)";
  context.strokeRect(x + 2.5, y + 2.5, size - 5, size - 5);
  context.strokeStyle = "rgba(30,45,64,0.2)";
  context.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
  context.restore();
}

function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  nextCtx.fillStyle = "rgba(250,253,255,0.72)";
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

  nextCtx.strokeStyle = "rgba(63,83,107,0.08)";
  nextCtx.lineWidth = 1;
  for (let x = 28; x < nextCanvas.width; x += 28) {
    nextCtx.beginPath();
    nextCtx.moveTo(x, 0);
    nextCtx.lineTo(x, nextCanvas.height);
    nextCtx.stroke();
  }
  for (let y = 28; y < nextCanvas.height; y += 28) {
    nextCtx.beginPath();
    nextCtx.moveTo(0, y);
    nextCtx.lineTo(nextCanvas.width, y);
    nextCtx.stroke();
  }

  if (!next) return;
  const size = next.shape.length;
  const offsetX = (nextCanvas.width - size * PREVIEW_BLOCK) / 2;
  const offsetY = (nextCanvas.height - size * PREVIEW_BLOCK) / 2;
  drawCells(
    nextCtx,
    next.shape.map((row) => row.map((value) => (value ? next.type : null))),
    PREVIEW_BLOCK,
    offsetX,
    offsetY,
  );
}

function drawOverlay(label) {
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#172235";
  ctx.shadowColor = "rgba(255,255,255,0.72)";
  ctx.shadowBlur = 10;
  ctx.font = "900 34px Inter, Microsoft YaHei, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);
  ctx.restore();
}

function canAct() {
  return running && !paused && !gameOver;
}

document.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") move(-1);
  if (event.key === "ArrowRight") move(1);
  if (event.key === "ArrowDown") softDrop();
  if (event.key === "ArrowUp") rotateCurrent();
  if (event.code === "Space") {
    event.preventDefault();
    hardDrop();
  }
  if (event.key.toLowerCase() === "p") togglePause();
});

touchControls.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const control = button.dataset.control;
  if (control === "left") move(-1);
  if (control === "right") move(1);
  if (control === "rotate") rotateCurrent();
  if (control === "down") softDrop();
  if (control === "drop") hardDrop();
});

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", () => {
  resetGame();
  startGame();
});
pauseButton.addEventListener("click", togglePause);

resetGame();
