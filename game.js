// Tower Defense - Этапы 1-7: каркас, карта, башни, враги/волны, экономика/улучшения, полировка, проверка/деплой.
// Запуск: из папки tower-defense выполнить `python -m http.server` и открыть http://localhost:8000

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// UI
const statusEl = document.getElementById('status');
const coinsEl = document.getElementById('coins');
const livesEl = document.getElementById('lives');
const waveEl = document.getElementById('wave');
const waveStatusEl = document.getElementById('waveStatus');
const startWaveBtn = document.getElementById('startWaveBtn');
const buildHintEl = document.getElementById('buildHint');
const buildButtons = Array.from(document.querySelectorAll('.btn-build'));
const cancelBuildBtn = document.getElementById('buildCancel');
const upgradeBtn = document.getElementById('upgradeBtn');
const upgradeNameEl = document.getElementById('upgradeName');
const upgradeDetailsEl = document.getElementById('upgradeDetails');
const overlayEl = document.getElementById('overlay');
const overlayTitleEl = document.getElementById('overlayTitle');
const overlayTextEl = document.getElementById('overlayText');
const restartBtn = document.getElementById('restartBtn');

// --- Константы поля ---
const BASE_WIDTH = 960;
const BASE_HEIGHT = 640;
const COLS = 16;
const ROWS = 10;
const TILE_SIZE = 60; // 16*60=960, 10*60=640

// --- Ассеты (Kenney). Если файлов нет, игра использует fallback-отрисовку. ---
const ASSET_PATHS = {
  tile: './assets/kenney-td/tile_grass.png',
  path: './assets/kenney-td/tile_path.png',
  plot: './assets/kenney-td/plot_open.png',
  towerBase: './assets/kenney-td/tower_base.png',
  towers: {
    cannon: './assets/kenney-td/turret_cannon.png',
    frost: './assets/kenney-td/turret_frost.png',
    mortar: './assets/kenney-td/turret_mortar.png',
  },
  enemies: {
    normal: './assets/kenney-td/enemy_walker.png',
    fast: './assets/kenney-td/enemy_flyer.png',
    tank: './assets/kenney-td/enemy_tank.png',
  },
  projectiles: {
    bullet: './assets/kenney-td/bullet.png',
    frost: './assets/kenney-td/bullet_ice.png',
    rocket: './assets/kenney-td/rocket.png',
  },
};

const images = {};

// --- Конфигурация ---
const TOWER_TYPES = {
  cannon: {
    key: 'cannon',
    name: 'Пушка',
    cost: 50,
    range: 150,
    damage: 18,
    fireRate: 1.2, // выстрелов в секунду
    projectileSpeed: 420,
    projectileRadius: 4,
    color: '#d9d2b0',
    barrelColor: '#8a7f6a',
    tint: '',
  },
  frost: {
    key: 'frost',
    name: 'Лёд',
    cost: 75,
    range: 130,
    damage: 10,
    fireRate: 1.6,
    projectileSpeed: 360,
    projectileRadius: 4,
    color: '#b9e6ff',
    barrelColor: '#6aa7c9',
    tint: 'hue-rotate(45deg) saturate(1.4)',
  },
  mortar: {
    key: 'mortar',
    name: 'Мортира',
    cost: 100,
    range: 190,
    damage: 38,
    fireRate: 0.55,
    projectileSpeed: 260,
    projectileRadius: 6,
    color: '#d8b0a0',
    barrelColor: '#8f5f52',
    tint: '',
  },
};

// Масштабирование hp врагов от номера волны: hp * (1 + 0.18*(wave-1)).
function scaledHp(baseHp, waveNumber) {
  return Math.round(baseHp * (1 + 0.18 * Math.max(0, waveNumber - 1)));
}

const ENEMY_TYPES = {
  normal: {
    key: 'normal',
    name: 'Normal',
    hp: 70,
    speed: 55, // пикс/сек
    reward: 8,
    radius: 14,
    color: '#8fb36a',
    sprite: './assets/kenney-td/enemy_walker.png',
  },
  fast: {
    key: 'fast',
    name: 'Fast',
    hp: 45,
    speed: 95,
    reward: 7,
    radius: 12,
    color: '#f2c66d',
    sprite: './assets/kenney-td/enemy_flyer.png',
  },
  tank: {
    key: 'tank',
    name: 'Tank',
    hp: 180,
    speed: 35,
    reward: 15,
    radius: 16,
    color: '#b07a6a',
    sprite: './assets/kenney-td/enemy_tank.png',
  },
};

// Площадки под башни (в координатах сетки).
const BUILD_PLOTS = [
  { col: 1, row: 2 },
  { col: 5, row: 4 },
  { col: 7, row: 6 },
  { col: 9, row: 4 },
  { col: 12, row: 4 },
  { col: 15, row: 5 },
];

// Путь врагов по клеткам (ломаная). Координаты - центры клеток.
// Первая и последняя точки снаружи поля, чтобы враг появлялся/уходил за экран.
const WAYPOINT_CELLS = [
  { col: -1, row: 4 },
  { col: 2, row: 4 },
  { col: 2, row: 2 },
  { col: 6, row: 2 },
  { col: 6, row: 7 },
  { col: 10, row: 7 },
  { col: 10, row: 3 },
  { col: 14, row: 3 },
  { col: 14, row: 6 },
  { col: 16, row: 6 },
];

const WAVES = [
  { name: 'Волна 1', groups: [{ type: 'normal', count: 6, interval: 0.9 }] },
  { name: 'Волна 2', groups: [{ type: 'normal', count: 8, interval: 0.8 }, { type: 'fast', count: 3, interval: 0.7 }] },
  { name: 'Волна 3', groups: [{ type: 'normal', count: 10, interval: 0.75 }, { type: 'fast', count: 5, interval: 0.65 }] },
  { name: 'Волна 4', groups: [{ type: 'normal', count: 8, interval: 0.7 }, { type: 'fast', count: 6, interval: 0.6 }, { type: 'tank', count: 2, interval: 1.2 }] },
  { name: 'Волна 5', groups: [{ type: 'normal', count: 10, interval: 0.65 }, { type: 'fast', count: 8, interval: 0.55 }, { type: 'tank', count: 4, interval: 1.0 }] },
];

// --- Состояние ---
const state = {
  lastTime: 0,
  coins: 120,
  lives: 10,
  waveIndex: 0, // сколько волн уже запущено
  waveInProgress: false,
  spawnQueue: [],
  spawnTimer: 0,
  enemies: [],
  towers: [],
  projectiles: [],
  selectedBuildType: null, // 'cannon' | 'frost' | 'mortar' | null
  hoverCell: null,
  selectedCell: null,
  selectedTowerId: null,
  gameOver: false,
  victory: false,
  effects: [], // вспышки выстрелов, исчезновение врагов
};

let nextEntityId = 1;
function uid() {
  return nextEntityId++;
}

function cellToCenter(col, row) {
  return { x: col * TILE_SIZE + TILE_SIZE / 2, y: row * TILE_SIZE + TILE_SIZE / 2 };
}

function waypointsToPixels() {
  return WAYPOINT_CELLS.map((p) => cellToCenter(p.col, p.row));
}
const WAYPOINTS = waypointsToPixels();

// Клетки, по которым идёт дорога (используются только для отрисовки).
const PATH_CELLS = (() => {
  const cells = new Set();
  for (let i = 0; i < WAYPOINT_CELLS.length - 1; i++) {
    const a = WAYPOINT_CELLS[i];
    const b = WAYPOINT_CELLS[i + 1];
    const dc = Math.sign(b.col - a.col);
    const dr = Math.sign(b.row - a.row);
    let col = a.col;
    let row = a.row;
    while (true) {
      if (col >= 0 && col < COLS && row >= 0 && row < ROWS) cells.add(`${col},${row}`);
      if (col === b.col && row === b.row) break;
      col += dc;
      row += dr;
    }
  }
  return cells;
})();

function getPlotAt(col, row) {
  return BUILD_PLOTS.find((p) => p.col === col && p.row === row) || null;
}

function getTowerAt(col, row) {
  return state.towers.find((t) => t.col === col && t.row === row) || null;
}

function isBuildableCell(col, row) {
  return !!getPlotAt(col, row) && !getTowerAt(col, row);
}

// --- Загрузка ассетов ---
function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ img, ok: true, src });
    img.onerror = () => {
      console.error('Ошибка загрузки изображения:', src);
      resolve({ img: null, ok: false, src });
    };
    img.src = src;
  });
}

async function loadAssets() {
  const entries = [
    ['tile', ASSET_PATHS.tile],
    ['plot', ASSET_PATHS.plot],
    ['tower_cannon', ASSET_PATHS.towers.cannon],
    ['tower_frost', ASSET_PATHS.towers.frost],
    ['tower_mortar', ASSET_PATHS.towers.mortar],
    ['enemy_normal', ASSET_PATHS.enemies.normal],
    ['enemy_fast', ASSET_PATHS.enemies.fast],
    ['enemy_tank', ASSET_PATHS.enemies.tank],
    ['projectile_cannon', ASSET_PATHS.projectiles.bullet],
    ['projectile_frost', ASSET_PATHS.projectiles.frost],
    ['projectile_mortar', ASSET_PATHS.projectiles.rocket],
    ['turret_cannon_top', TOWER_TYPES.cannon.turretSprite],
    ['turret_cannon_base', TOWER_TYPES.cannon.baseSprite],
    ['turret_frost_top', TOWER_TYPES.frost.turretSprite],
    ['turret_frost_base', TOWER_TYPES.frost.baseSprite],
    ['turret_mortar_top', TOWER_TYPES.mortar.turretSprite],
    ['turret_mortar_base', TOWER_TYPES.mortar.baseSprite],
  ];

  const results = await Promise.all(entries.map(([, src]) => loadImage(src)));
  entries.forEach(([key], i) => {
    images[key] = results[i];
  });

  const missing = results.filter((r) => !r.ok).map((r) => r.src);
  if (missing.length > 0) {
    console.warn('Часть ассетов не найдена. Используются заглушки.', missing);
    setStatus('Ассеты Kenney не найдены (используются заглушки). Положите файлы в assets/kenney-td/.');
  } else {
    console.log('Все ассеты загружены.');
  }
}

// --- UI ---
function setStatus(text) {
  statusEl.textContent = text;
}

function getSelectedTower() {
  return state.towers.find((t) => t.id === state.selectedTowerId) || null;
}

function upgradeCost(tower) {
  return Math.round(tower.def.cost * 0.75 * Math.pow(1.6, tower.level - 1));
}

function updateHUD() {
  coinsEl.textContent = String(state.coins);
  livesEl.textContent = String(state.lives);
  waveEl.textContent = `${Math.min(state.waveIndex, WAVES.length)} / ${WAVES.length}`;

  buildButtons.forEach((btn) => {
    const type = btn.dataset.type;
    const def = TOWER_TYPES[type];
    const affordable = state.coins >= def.cost;
    btn.classList.toggle('selected', state.selectedBuildType === type);
    btn.classList.toggle('affordable', affordable);
    btn.classList.toggle('too-expensive', !affordable);
  });

  const tower = getSelectedTower();
  if (tower) {
    const cost = upgradeCost(tower);
    upgradeNameEl.textContent = `${tower.def.name} · ур. ${tower.level}`;
    upgradeDetailsEl.textContent = `Урон ${tower.damage} · радиус ${Math.round(tower.range)} · +20% урона, +10% радиуса за улучшение`;
    upgradeBtn.innerHTML = `Улучшить <span class="upgrade-cost">${cost}</span>`;
    upgradeBtn.disabled = state.gameOver || state.victory || state.coins < cost;
  } else {
    upgradeNameEl.textContent = '—';
    upgradeDetailsEl.textContent = 'Кликни по башне на карте.';
    upgradeBtn.textContent = 'Улучшить';
    upgradeBtn.disabled = true;
  }

  if (state.gameOver) {
    startWaveBtn.disabled = true;
    waveStatusEl.textContent = 'Игра окончена';
  } else if (state.victory) {
    startWaveBtn.disabled = true;
    waveStatusEl.textContent = 'Все волны отражены!';
  } else if (state.waveInProgress) {
    startWaveBtn.disabled = true;
    waveStatusEl.textContent = 'Волна идёт...';
  } else if (state.waveIndex >= WAVES.length) {
    startWaveBtn.disabled = true;
    waveStatusEl.textContent = 'Волн больше нет';
  } else {
    startWaveBtn.disabled = false;
    waveStatusEl.textContent = `Готово: волна ${state.waveIndex + 1}`;
  }
}

function selectBuildType(type) {
  if (state.gameOver || state.victory) return;
  if (state.selectedBuildType === type) {
    state.selectedBuildType = null;
    buildHintEl.textContent = 'Постройка отменена.';
  } else {
    state.selectedBuildType = type;
    const def = TOWER_TYPES[type];
    buildHintEl.textContent = `Выбрана: ${def.name} (${def.cost} монет). Кликни по свободной площадке.`;
  }
  updateHUD();
}

function cancelBuildSelection() {
  state.selectedBuildType = null;
  buildHintEl.textContent = 'Выбери свободную площадку на карте';
  updateHUD();
}

function showOverlay(title, text) {
  overlayTitleEl.textContent = title;
  overlayTextEl.textContent = text;
  overlayEl.classList.remove('hidden');
}

function hideOverlay() {
  overlayEl.classList.add('hidden');
}

function resetGame() {
  state.coins = 120;
  state.lives = 10;
  state.waveIndex = 0;
  state.waveInProgress = false;
  state.spawnQueue = [];
  state.spawnTimer = 0;
  state.enemies = [];
  state.towers = [];
  state.projectiles = [];
  state.effects = [];
  state.selectedBuildType = null;
  state.selectedCell = null;
  state.selectedTowerId = null;
  state.gameOver = false;
  state.victory = false;
  state.lastTime = 0;
  state.hoverCell = null;
  nextEntityId = 1;
  buildHintEl.textContent = 'Выбери свободную площадку на карте';
  hideOverlay();
  setStatus('Новая игра. Построй башни и нажми «Начать волну».');
  updateHUD();
}

// --- Координаты/ввод ---
function resizeCanvas() {
  const shell = canvas.parentElement;
  const maxWidth = shell.clientWidth - 20;
  const scale = Math.min(1, maxWidth / BASE_WIDTH);
  canvas.width = BASE_WIDTH;
  canvas.height = BASE_HEIGHT;
  canvas.style.width = `${Math.floor(BASE_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(BASE_HEIGHT * scale)}px`;
}

function getMousePos(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function getCellFromPos(x, y) {
  const col = Math.floor(x / TILE_SIZE);
  const row = Math.floor(y / TILE_SIZE);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  return { col, row };
}

function handleCanvasClick(event) {
  if (state.gameOver || state.victory) return;
  const pos = getMousePos(event);
  const cell = getCellFromPos(pos.x, pos.y);
  if (!cell) return;

  state.selectedCell = cell;
  console.log('Клик по клетке:', { col: cell.col, row: cell.row, x: Math.round(pos.x), y: Math.round(pos.y) });

  const tower = getTowerAt(cell.col, cell.row);
  if (tower) {
    state.selectedTowerId = tower.id;
    setStatus(`Выбрана ${tower.def.name} ур. ${tower.level}. Кнопка «Улучшить» доступна сверху.`);
    updateHUD();
    return;
  }

  const plot = getPlotAt(cell.col, cell.row);
  if (!plot) {
    setStatus(`Клетка ${cell.col},${cell.row}: здесь нельзя строить. Выбери площадку.`);
    return;
  }

  if (!state.selectedBuildType) {
    setStatus('Сначала выбери тип башни сверху, затем кликни по площадке.');
    return;
  }

  placeTower(state.selectedBuildType, cell.col, cell.row);
}

function handleMouseMove(event) {
  const pos = getMousePos(event);
  state.hoverCell = getCellFromPos(pos.x, pos.y);
}

function handleMouseLeave() {
  state.hoverCell = null;
}

// --- Башни / стрельба ---
function placeTower(type, col, row) {
  const def = TOWER_TYPES[type];
  if (!def) return;
  if (!isBuildableCell(col, row)) {
    setStatus('Эта площадка занята или недоступна.');
    return;
  }
  if (state.coins < def.cost) {
    setStatus(`Не хватает монет: нужно ${def.cost}, у тебя ${state.coins}.`);
    return;
  }

  const center = cellToCenter(col, row);
  const towerId = uid();
  state.towers.push({
    id: towerId,
    type,
    def,
    col,
    row,
    x: center.x,
    y: center.y,
    range: def.range,
    damage: def.damage,
    fireRate: def.fireRate,
    cooldown: 0,
    angle: 0,
    level: 1,
    damageMultiplier: 1,
    rangeMultiplier: 1,
  });

  state.coins -= def.cost;
  state.selectedTowerId = towerId;
  setStatus(`Построена ${def.name} за ${def.cost} монет.`);
  updateHUD();
}

function upgradeTower() {
  if (state.gameOver || state.victory) return;
  const tower = getSelectedTower();
  if (!tower) {
    setStatus('Сначала выбери башню на карте.');
    return;
  }
  const cost = upgradeCost(tower);
  if (state.coins < cost) {
    setStatus(`Не хватает монет на улучшение: нужно ${cost}, у тебя ${state.coins}.`);
    return;
  }

  state.coins -= cost;
  tower.level += 1;
  tower.damageMultiplier *= 1.2;
  tower.rangeMultiplier *= 1.1;
  tower.damage = Math.round(tower.def.damage * tower.damageMultiplier);
  tower.range = Math.round(tower.def.range * tower.rangeMultiplier);
  setStatus(`${tower.def.name} улучшена до ур. ${tower.level} за ${cost} монет.`);
  updateHUD();
}

function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function findTarget(tower) {
  let best = null;
  let bestDist = Infinity;
  for (const enemy of state.enemies) {
    if (enemy.dead) continue;
    const d = distance(tower, enemy);
    if (d <= tower.range && d < bestDist) {
      best = enemy;
      bestDist = d;
    }
  }
  return best;
}

function spawnProjectile(tower, target) {
  const angle = Math.atan2(target.y - tower.y, target.x - tower.x);
  const muzzle = 22;
  state.projectiles.push({
    id: uid(),
    x: tower.x + Math.cos(angle) * muzzle,
    y: tower.y + Math.sin(angle) * muzzle,
    vx: Math.cos(angle) * tower.def.projectileSpeed,
    vy: Math.sin(angle) * tower.def.projectileSpeed,
    radius: tower.def.projectileRadius,
    damage: tower.damage,
    color: tower.def.barrelColor,
    spriteKey: `projectile_${tower.type}`,
    life: 2.5, // секунды
  });
}

function updateTowers(dt) {
  for (const tower of state.towers) {
    tower.cooldown = Math.max(0, tower.cooldown - dt);
    const target = findTarget(tower);
    if (target) {
      tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
      if (tower.cooldown <= 0) {
        spawnProjectile(tower, target);
        tower.cooldown = 1 / tower.fireRate;
        // Вспышка у дула (этап 6).
        state.effects.push({
          kind: 'flash',
          x: tower.x + Math.cos(tower.angle) * 26,
          y: tower.y + Math.sin(tower.angle) * 26,
          life: 0.12,
          maxLife: 0.12,
        });
      }
    }
  }
}

function updateProjectiles(dt) {
  for (const p of state.projectiles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      const d = distance(p, enemy);
      if (d <= enemy.radius + p.radius) {
        enemy.hp -= p.damage;
        p.life = -1;
        if (enemy.hp <= 0 && !enemy.dead) {
          enemy.dead = true;
          state.effects.push({
            kind: 'fade',
            x: enemy.x,
            y: enemy.y,
            radius: enemy.radius,
            color: enemy.def.color,
            spriteKey: `enemy_${enemy.type}`,
            life: 0.35,
            maxLife: 0.35,
          });
          state.coins += enemy.reward;
          setStatus(`Враг уничтожен (+${enemy.reward} монет).`);
          updateHUD();
        }
        break;
      }
    }
  }

  state.projectiles = state.projectiles.filter(
    (p) =>
      p.life > 0 &&
      p.x >= -50 && p.x <= BASE_WIDTH + 50 &&
      p.y >= -50 && p.y <= BASE_HEIGHT + 50
  );

  state.enemies = state.enemies.filter((e) => !e.dead);
}

// --- Враги и волны ---
function buildSpawnQueue(waveIndex) {
  const wave = WAVES[waveIndex];
  const queue = [];
  let t = 0;
  for (const group of wave.groups) {
    for (let i = 0; i < group.count; i++) {
      queue.push({ type: group.type, at: t });
      t += group.interval;
    }
  }
  return queue;
}

function startWave() {
  if (state.gameOver || state.waveInProgress) return;
  if (state.waveIndex >= WAVES.length) {
    setStatus('Все волны уже пройдены.');
    return;
  }

  const wave = WAVES[state.waveIndex];
  state.spawnQueue = buildSpawnQueue(state.waveIndex);
  state.spawnTimer = 0;
  state.waveInProgress = true;
  state.waveIndex += 1;
  setStatus(`${wave.name} началась!`);
  updateHUD();
}

function spawnEnemy(type) {
  const def = ENEMY_TYPES[type];
  const start = WAYPOINTS[0];
  const hp = scaledHp(def.hp, state.waveIndex);
  state.enemies.push({
    id: uid(),
    type,
    def,
    x: start.x,
    y: start.y,
    hp,
    maxHp: hp,
    speed: def.speed,
    reward: def.reward,
    radius: def.radius,
    waypointIndex: 1,
    dead: false,
  });
}

function updateWaves(dt) {
  if (!state.waveInProgress) return;

  state.spawnTimer += dt;
  while (state.spawnQueue.length > 0 && state.spawnQueue[0].at <= state.spawnTimer) {
    const item = state.spawnQueue.shift();
    spawnEnemy(item.type);
  }

  if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
    state.waveInProgress = false;
    if (state.waveIndex >= WAVES.length) {
      state.victory = true;
      setStatus('Все волны отражены! Поздравляем!');
      showOverlay('Победа!', 'Все 5 волн отражены. База устояла.');
    } else {
      setStatus(`Волна ${state.waveIndex} завершена. Нажми «Начать волну» для следующей.`);
    }
    updateHUD();
  }
}

function updateEnemies(dt) {
  for (const enemy of state.enemies) {
    if (enemy.dead) continue;

    let remaining = enemy.speed * dt;
    while (remaining > 0 && enemy.waypointIndex < WAYPOINTS.length) {
      const target = WAYPOINTS[enemy.waypointIndex];
      const dx = target.x - enemy.x;
      const dy = target.y - enemy.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= remaining) {
        enemy.x = target.x;
        enemy.y = target.y;
        remaining -= dist;
        enemy.waypointIndex += 1;
      } else {
        enemy.x += (dx / dist) * remaining;
        enemy.y += (dy / dist) * remaining;
        remaining = 0;
      }
    }

    // Враг дошёл до конца пути.
    if (enemy.waypointIndex >= WAYPOINTS.length) {
      enemy.dead = true;
      if (!state.gameOver) {
        state.lives -= 1;
        setStatus(`Враг прорвался! Осталось жизней: ${state.lives}.`);
        updateHUD();
        if (state.lives <= 0) {
          state.gameOver = true;
          state.lives = 0;
          setStatus('Поражение! База уничтожена.');
          showOverlay('Поражение', 'База уничтожена. Попробуй ещё раз.');
          updateHUD();
        }
      }
    }
  }

  state.enemies = state.enemies.filter((e) => !e.dead);
}

function updateEffects(dt) {
  for (const fx of state.effects) {
    fx.life -= dt;
  }
  state.effects = state.effects.filter((fx) => fx.life > 0);
}

function update(dt) {
  if (state.gameOver) return;
  updateWaves(dt);
  updateEnemies(dt);
  updateTowers(dt);
  updateProjectiles(dt);
  updateEffects(dt);
}

// --- Отрисовка ---
function clear() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function drawSprite(asset, x, y, w, h, fallbackColor, shape = 'rect') {
  const data = images[asset];
  if (data && data.ok && data.img) {
    ctx.drawImage(data.img, x - w / 2, y - h / 2, w, h);
    return;
  }
  // Fallback, если ассет не загружен.
  ctx.save();
  ctx.fillStyle = fallbackColor;
  ctx.translate(x, y);
  if (shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'tower') {
    ctx.fillRect(-w / 2, -h / 2, w, h);
  }
  ctx.restore();
}

function drawMap() {
  const tile = images.tile;
  ctx.save();

  // Земля: 16x10 тайлов.
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = col * TILE_SIZE;
      const y = row * TILE_SIZE;
      if (tile && tile.ok && tile.img) {
        ctx.drawImage(tile.img, x, y, TILE_SIZE, TILE_SIZE);
      } else {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#7a9a63' : '#74945e';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  // Площадки под башни.
  const plot = images.plot;
  for (const p of BUILD_PLOTS) {
    const c = cellToCenter(p.col, p.row);
    if (plot && plot.ok && plot.img) {
      ctx.drawImage(plot.img, c.x - TILE_SIZE / 2, c.y - TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
    } else {
      ctx.fillStyle = '#9b835e';
      ctx.fillRect(p.col * TILE_SIZE + 6, p.row * TILE_SIZE + 6, TILE_SIZE - 12, TILE_SIZE - 12);
      ctx.strokeStyle = '#6f5c41';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.col * TILE_SIZE + 6, p.row * TILE_SIZE + 6, TILE_SIZE - 12, TILE_SIZE - 12);
    }
  }

  // Линия пути (для отладки).
  ctx.beginPath();
  ctx.moveTo(WAYPOINTS[0].x, WAYPOINTS[0].y);
  for (let i = 1; i < WAYPOINTS.length; i++) {
    ctx.lineTo(WAYPOINTS[i].x, WAYPOINTS[i].y);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawGrid() {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  for (let col = 0; col <= COLS; col++) {
    const x = col * TILE_SIZE + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let row = 0; row <= ROWS; row++) {
    const y = row * TILE_SIZE + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHighlights() {
  if (state.hoverCell) {
    const { col, row } = state.hoverCell;
    const buildable = isBuildableCell(col, row) && !!state.selectedBuildType;
    ctx.save();
    ctx.fillStyle = buildable ? 'rgba(140, 220, 130, 0.25)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = buildable ? 'rgba(160, 240, 150, 0.9)' : 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(col * TILE_SIZE + 1, row * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    ctx.restore();
  }

  if (state.selectedCell) {
    const { col, row } = state.selectedCell;
    ctx.save();
    ctx.strokeStyle = '#ffe082';
    ctx.lineWidth = 2;
    ctx.strokeRect(col * TILE_SIZE + 2, row * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    ctx.restore();
  }
}

function drawTowers() {
  for (const tower of state.towers) {
    ctx.save();
    ctx.translate(tower.x, tower.y);

    // Радиус (только для выбранной/при наведении, чтобы не загрязнять экран).
    const hovered =
      state.hoverCell && state.hoverCell.col === tower.col && state.hoverCell.row === tower.row;
    if (hovered || (state.selectedCell && state.selectedCell.col === tower.col && state.selectedCell.row === tower.row)) {
      ctx.beginPath();
      ctx.arc(0, 0, tower.range, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Основание и поворотная часть из модульных ассетов Kenney, если есть.
    drawSprite(`turret_${tower.type}_base`, 0, 0, 46, 46, tower.def.color, 'tower');
    ctx.rotate(tower.angle);
    drawSprite(`turret_${tower.type}_top`, 8, 0, 40, 40, tower.def.barrelColor, 'tower');

    // Простая маркировка уровня.
    ctx.rotate(-tower.angle);
    if (tower.level > 1) {
      ctx.fillStyle = '#ffe082';
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`★${tower.level}`, 0, -30);
    }
    ctx.restore();
  }
}

function drawEnemies() {
  for (const enemy of state.enemies) {
    const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
    drawSprite(`enemy_${enemy.type}`, enemy.x, enemy.y, enemy.radius * 2, enemy.radius * 2, enemy.def.color, 'circle');

    // Полоска здоровья (базовая версия; полная полировка — этап 6).
    const barW = enemy.radius * 2 + 6;
    const barH = 5;
    const bx = enemy.x - barW / 2;
    const by = enemy.y - enemy.radius - 10;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = hpRatio > 0.5 ? '#7fd47f' : hpRatio > 0.25 ? '#f2c94c' : '#e06b6b';
    ctx.fillRect(bx + 1, by + 1, (barW - 2) * hpRatio, barH - 2);
  }
}

function drawProjectiles() {
  for (const p of state.projectiles) {
    const angle = Math.atan2(p.vy, p.vx);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    const data = images[p.spriteKey];
    if (data && data.ok && data.img) {
      ctx.drawImage(data.img, -p.radius * 1.8, -p.radius * 1.2, p.radius * 3.6, p.radius * 2.4);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawEffects() {
  for (const fx of state.effects) {
    const t = fx.life / fx.maxLife;
    ctx.save();
    if (fx.kind === 'flash') {
      ctx.globalAlpha = t;
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 6 + (1 - t) * 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (fx.kind === 'fade') {
      ctx.globalAlpha = t * 0.6;
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.radius * (1 + (1 - t) * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawDebugLabels() {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '10px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let col = 0; col < COLS; col++) {
    ctx.fillText(String(col), col * TILE_SIZE + TILE_SIZE / 2, 10);
  }
  ctx.textAlign = 'left';
  for (let row = 0; row < ROWS; row++) {
    ctx.fillText(String(row), 4, row * TILE_SIZE + TILE_SIZE / 2);
  }
  ctx.restore();
}

function render() {
  clear();
  drawMap();
  drawGrid();
  drawHighlights();
  drawTowers();
  drawEnemies();
  drawProjectiles();
  drawEffects();
  drawDebugLabels();
}

function gameLoop(timestamp) {
  if (!state.lastTime) state.lastTime = timestamp;
  const dt = Math.min((timestamp - state.lastTime) / 1000, 0.1); // ограничение на большие паузы
  state.lastTime = timestamp;

  update(dt);
  render();
  requestAnimationFrame(gameLoop);
}

function init() {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  canvas.addEventListener('click', handleCanvasClick);
  canvas.addEventListener('mousemove', handleMouseMove);
  canvas.addEventListener('mouseleave', handleMouseLeave);

  buildButtons.forEach((btn) => {
    btn.addEventListener('click', () => selectBuildType(btn.dataset.type));
  });
  cancelBuildBtn.addEventListener('click', cancelBuildSelection);
  upgradeBtn.addEventListener('click', upgradeTower);
  startWaveBtn.addEventListener('click', startWave);
  restartBtn.addEventListener('click', resetGame);

  updateHUD();
  loadAssets().then(() => {
    console.log('Инициализация завершена. Поле:', { width: BASE_WIDTH, height: BASE_HEIGHT, cols: COLS, rows: ROWS });
  });

  requestAnimationFrame(gameLoop);
}

init();
