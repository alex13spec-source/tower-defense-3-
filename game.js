// Tower Defense — продолжение исходного проекта на HTML5 Canvas и ванильном JS.
// Сохранены state, TOWER_TYPES, ENEMY_TYPES, игровые функции, сетка и спрайты Kenney.
// Версия 3: тактическая поддержка, специализации, исследования, новые враги и карты, контроль целей.

const $ = id => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const BASE_WIDTH = 960;
const BASE_HEIGHT = 600; // 16 × 10 клеток по 60 px (без пустой полосы снизу).
const COLS = 16, ROWS = 10, TILE_SIZE = 60;
const buildButtons = Array.from(document.querySelectorAll('.btn-build'));
const images = {};
const ASSET_PATHS = {
  tile: 'terrain_grass.png', sand: 'terrain_sand.png', stone: 'terrain_stone.png', dirt: 'terrain_dirt.png',
  path: 'tile_path.png', plot: 'plot_open.png', towerBase: 'base_octagon.png',
  tower_cannon: 'gun_cannon.png', tower_frost: 'gun_frost.png', tower_mortar: 'gun_mortar.png',
  tower_aa: 'gun_aa.png', tower_rail: 'gun_rail.png',
  enemy_normal: 'unit_walker.png', enemy_fast: 'unit_fast.png', enemy_tank: 'unit_tank.png', enemy_flyer: 'unit_flyer.png',
  enemy_shield: 'unit_shield.png', enemy_repair: 'unit_repair.png', enemy_boss: 'unit_boss.png', drone: 'unit_drone.png',
  projectile_cannon: 'bullet_trim.png', projectile_frost: 'bullet_ice_trim.png', projectile_mortar: 'missile.png', projectile_aa: 'missile.png',
  tree:'decor_tree.png', bush:'decor_bush.png', grass:'decor_grass.png', rock:'decor_rock.png', rocks:'decor_rocks.png',
};
const TOWER_TYPES = {
  cannon: { key: 'cannon', name: 'Пушка', cost: 50, range: 150, damage: 22, fireRate: 1.2,
    projectileSpeed: 420, projectileRadius: 4, color: '#d9d2b0', barrelColor: '#8a7f6a', air: true },
  frost: { key: 'frost', name: 'Лёд', cost: 65, range: 140, damage: 13, fireRate: 1.5,
    projectileSpeed: 360, projectileRadius: 4, color: '#b9e6ff', barrelColor: '#76c9ef', air: true,
    slow: 0.6, slowDuration: 1.8 },
  mortar: { key: 'mortar', name: 'Мортира', cost: 95, range: 190, damage: 36, fireRate: 0.65,
    projectileSpeed: 260, projectileRadius: 6, color: '#d8b0a0', barrelColor: '#bb815d', air: false, splash: 70 },
  // Новая башня: периодически выпускает круговой импульс, а не снаряды.
  pulse: { key: 'pulse', name: 'Импульс', cost: 85, range: 135, damage: 8, fireRate: 0.8,
    color: '#81eee6', barrelColor: '#45bdb9', air: false, slow: 0.48, slowDuration: 1.1 },
  aa: { key:'aa', name:'ЗРК', cost:80, range:210, damage:42, fireRate:1.05, projectileSpeed:580, projectileRadius:5, color:'#e6b88a', barrelColor:'#eb9963', air:true, airOnly:true },
  rail: { key:'rail', name:'Рельсотрон', cost:120, range:200, damage:65, fireRate:.5, color:'#adcde0', barrelColor:'#b9eeff', air:true, pierce:.8, beam:true },
};
const SPECIALIZATIONS = {
  cannon:[{name:'Автопушка',info:'На 45% быстрее',rate:1.45},{name:'Бронебойная',info:'Урон +30%, пробивает 70% брони',damage:1.3,patch:{pierce:.7}}],
  frost:[{name:'Криомодуль',info:'Сильнее и дольше замедляет',patch:{slow:.38,slowDuration:2.7}},{name:'Осколочный лёд',info:'Урон +60%, радиус +10%',damage:1.6,range:1.1}],
  mortar:[{name:'Кассетная',info:'Радиус взрыва 112',patch:{splash:112}},{name:'Осадная',info:'Урон +45%, пробитие брони',damage:1.45,patch:{pierce:.7}}],
  pulse:[{name:'Подавитель',info:'Замедление сильнее и дольше',patch:{slow:.32,slowDuration:1.6}},{name:'Разрядник',info:'Двойной урон и радиус +15%',damage:2,range:1.15}],
  aa:[{name:'Перехватчик',info:'Частота пуска +55%',rate:1.55},{name:'Зенитная батарея',info:'Урон +30%, взрыв по авиации',damage:1.3,patch:{splash:68}}],
  rail:[{name:'Пронзатель',info:'Урон +55%, пробивает всю броню',damage:1.55,patch:{pierce:1}},{name:'Ускоритель',info:'Скорострельность +55%',rate:1.55}],
};
const RESEARCH = [
  {id:'logistics',name:'Логистика',cost:2,detail:'+20 стартовых монет на каждом уровне'},
  {id:'munitions',name:'Боеприпасы',cost:3,detail:'+8% урона всех построенных башен'},
  {id:'support',name:'Штаб',cost:3,detail:'Перезарядка артударов и ЭМИ на 20% быстрее'},
  {id:'reserve',name:'Резерв',cost:4,detail:'+2 жизни базы при начале уровня'},
];
const ABILITIES = {
  strike:{name:'Артудар',radius:105,cooldown:30,damage:125,delay:.65,color:'#ffca85'},
  emp:{name:'ЭМИ',radius:120,cooldown:24,damage:25,delay:.15,color:'#8ff3ff'},
};
const PRIORITIES = ['first','strong','weak','near','air'];

const ENEMY_TYPES = {
  normal: { key: 'normal', name: 'Обычный', hp: 70, speed: 55, reward: 9, radius: 14, color: '#8fb36a', armor: 0 },
  fast: { key: 'fast', name: 'Быстрый', hp: 47, speed: 95, reward: 11, radius: 12, color: '#f2c66d', armor: 0 },
  tank: { key: 'tank', name: 'Бронированный', hp: 175, speed: 35, reward: 22, radius: 17, color: '#b07a6a', armor: 0.22 },
  flyer: { key: 'flyer', name: 'Летающий', hp: 66, speed: 82, reward: 15, radius: 14, color: '#b5c6e8', armor: 0, air: true },
  shield: {key:'shield',name:'Щитоносец',hp:100,speed:49,reward:16,radius:14,color:'#8bdde8',armor:.1,shield:65},
  repair: {key:'repair',name:'Ремонтник',hp:85,speed:50,reward:18,radius:14,color:'#87eac2',armor:0,healer:true},
  boss: {key:'boss',name:'Командир',hp:1750,speed:29,reward:100,radius:25,color:'#e2a76e',armor:.32,boss:true,leak:3},
};
const DIFFICULTIES = {
  easy: { name: 'Лёгкая', hp: 0.8, speed: 0.92, gold: 1.2, lives: 14, score: 0.85 },
  normal: { name: 'Средняя', hp: 1, speed: 1, gold: 1, lives: 10, score: 1 },
  hard: { name: 'Сложная', hp: 1.20, speed: 1.08, gold: 1, lives: 8, score: 1.25 },
};
const MAX_TOWER_LEVEL = 4;
const group = (type, count, interval) => ({ type, count, interval });
const wave = (...groups) => ({ groups });
const baseWaves = [
  wave(group('normal',7,.85)),
  wave(group('normal',7,.8),group('fast',5,.62)),
  wave(group('normal',8,.7),group('flyer',5,.7),group('fast',4,.5)),
  wave(group('tank',3,1),group('normal',9,.55),group('shield',3,.8)),
  wave(group('shield',4,.7),group('tank',4,.9),group('fast',8,.45),group('flyer',5,.65)),
];
const cells = pairs => pairs.map(([col,row])=>({col,row}));
const LEVELS = [
  {name:'Зелёный рубеж',description:'Учебный рубеж. Освой поддержку, авиацию и щиты.',
   gold:175,hp:1,tint:'#476a39',terrain:'tile',pathColor:'#b5a27e',
   waypoints:cells([[-1,4],[2,4],[2,2],[6,2],[6,7],[10,7],[10,3],[14,3],[14,6],[16,6]]),
   plots:cells([[1,2],[3,3],[5,4],[7,6],[9,4],[8,6],[12,4],[13,5],[15,5]]),
   waves:baseWaves},
  {name:'Переправа',description:'Быстрые отряды и ремонтники в глубине колонны.',
   gold:190,hp:1.04,tint:'#386d74',terrain:'tile',pathColor:'#a5b3ab',
   waypoints:cells([[-1,7],[3,7],[3,3],[7,3],[7,8],[11,8],[11,1],[14,1],[14,5],[16,5]]),
   plots:cells([[2,6],[4,4],[6,4],[8,7],[10,6],[12,7],[12,2],[13,4],[15,4],[4,6]]),
   waves:[wave(group('normal',9,.7),group('fast',4,.6)),wave(group('fast',12,.45),group('flyer',4,.7)),
   wave(group('shield',5,.8),group('normal',8,.6),group('repair',3,.7)),
   wave(group('tank',5,.85),group('repair',3,.75),group('flyer',6,.65)),
   wave(group('shield',6,.65),group('fast',9,.42),group('repair',4,.6)),
   wave(group('tank',6,.8),group('shield',6,.6),group('flyer',10,.55),group('fast',6,.4))]},
  {name:'Каменный каньон',description:'Бронеколонны и первый тяжёлый командир.',
   gold:210,hp:1.075,tint:'#896940',terrain:'sand',pathColor:'#ba9766',
   waypoints:cells([[-1,2],[4,2],[4,7],[8,7],[8,2],[12,2],[12,7],[15,7],[15,4],[16,4]]),
   plots:cells([[2,3],[3,6],[5,4],[6,6],[7,3],[9,4],[11,3],[13,5],[14,6],[10,6]]),
   waves:[wave(group('normal',9,.75),group('shield',4,.85)),wave(group('tank',4,.9),group('repair',3,.9),group('fast',8,.5)),
   wave(group('flyer',13,.58),group('fast',9,.45)),wave(group('shield',8,.7),group('tank',5,.85),group('repair',4,.6)),
   wave(group('fast',15,.4),group('tank',6,.7),group('flyer',6,.55)),wave(group('tank',8,.72),group('shield',7,.57),group('repair',4,.65)),
   wave(group('normal',8,.5),group('boss',1,1.3),group('repair',6,.75),group('flyer',8,.55))]},
  {name:'Последняя крепость',description:'Длительная осада и плотные смешанные волны.',
   gold:235,hp:1.12,tint:'#52657c',terrain:'stone',pathColor:'#a8a6a0',
   waypoints:cells([[-1,5],[2,5],[2,1],[6,1],[6,8],[10,8],[10,2],[13,2],[13,6],[16,6]]),
   plots:cells([[1,3],[3,2],[5,3],[7,6],[9,5],[11,3],[12,5],[14,5],[14,7],[7,2]]),
   waves:[wave(group('normal',10,.65),group('fast',5,.5)),wave(group('flyer',9,.5),group('shield',5,.75)),
   wave(group('tank',6,.85),group('repair',4,.7),group('fast',8,.42)),
   wave(group('shield',10,.64),group('flyer',8,.6)),wave(group('fast',16,.37),group('repair',5,.55),group('tank',7,.8)),
   wave(group('tank',8,.72),group('shield',6,.55),group('flyer',11,.5)),
   wave(group('boss',1,1.25),group('shield',7,.65),group('repair',6,.6),group('fast',10,.4)),
   wave(group('tank',10,.67),group('fast',14,.38),group('flyer',15,.48),group('boss',1,1.2))]},
  {name:'Промышленный сектор',description:'Два направления атаки, общая база и элитный командир.',
   gold:300,hp:1.10,tint:'#566365',terrain:'stone',pathColor:'#a2a3a0',
   waypoints:cells([[-1,2],[4,2],[4,4],[8,4],[8,7],[12,7],[12,5],[16,5]]),
   extraRoute:cells([[-1,7],[2,7],[2,5],[6,5],[6,8],[10,8],[10,7],[12,7],[12,5],[16,5]]),
   plots:cells([[1,3],[3,3],[3,6],[5,3],[5,6],[7,3],[7,6],[9,6],[11,6],[13,4],[13,6],[15,4],[14,6],[14,4]]),
   waves:[wave(group('normal',12,.6),group('fast',7,.5)),wave(group('flyer',10,.55),group('shield',6,.7)),
   wave(group('tank',6,.8),group('repair',5,.6),group('fast',8,.42)),
   wave(group('fast',15,.36),group('shield',8,.6),group('flyer',8,.5)),
   wave(group('tank',9,.75),group('repair',6,.5),group('shield',7,.55)),
   wave(group('flyer',20,.45),group('fast',12,.37)),wave(group('boss',1,1.1),group('repair',6,.65),group('shield',10,.5)),
   wave(group('tank',12,.64),group('shield',8,.48),group('flyer',12,.45)),
   wave(group('fast',18,.35),group('tank',11,.6),group('repair',8,.5),group('flyer',12,.45)),
   wave(group('boss',2,3),group('shield',12,.5),group('repair',8,.5),group('flyer',16,.4))]},
];

function cellToCenter(col, row) { return { x: col * TILE_SIZE + TILE_SIZE / 2, y: row * TILE_SIZE + TILE_SIZE / 2 }; }
function waypointsToPixels(waypoints) { return waypoints.map(p => cellToCenter(p.col, p.row)); }
function getPathCells(waypoints) {
  const result = new Set();
  for (let i = 1; i < waypoints.length; i++) {
    const a = waypoints[i-1], b = waypoints[i];
    const dc = Math.sign(b.col-a.col), dr = Math.sign(b.row-a.row);
    if (dc && dr) throw new Error('Путь карты должен идти по клеткам по горизонтали или вертикали.');
    let col = a.col, row = a.row;
    while (true) {
      if (col >= 0 && col < COLS && row >= 0 && row < ROWS) result.add(col+','+row);
      if (col === b.col && row === b.row) break;
      col += dc; row += dr;
    }
  }
  return result;
}
LEVELS.forEach(level => {
  level.points = waypointsToPixels(level.waypoints);
  level.routes=[level.points,...(level.extraRoute?[waypointsToPixels(level.extraRoute)]:[])];
  level.pathCells = getPathCells(level.waypoints);
  if(level.extraRoute)for(const cell of getPathCells(level.extraRoute))level.pathCells.add(cell);
  level.routes.forEach(route=>{route.total=route.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-route[i].x,p.y-route[i].y),0);});
  if (level.plots.some(p => level.pathCells.has(p.col+','+p.row))) throw new Error('Площадка пересекает путь: '+level.name);
});

// Сохранение JSON в localStorage (работает без сервера), с экспортом/импортом файла.
const SAVE_KEY = 'tower-defense-campaign-v1';
const defaults = () => ({
  version: 1, settings: {music:35,sound:60,difficulty:'normal',reducedEffects:false,waveDialogs:true},
  progress: {unlocked:1,results:LEVELS.map(()=>({bestScore:0,won:false,medals:0,last:null})),research:[],checkpoint:null},
});
const clampInt = (value, min, max, fallback = min) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
function normalizeSave(data) {
  const clean = defaults();
  const settings = data?.settings;
  clean.settings.music = clampInt(settings?.music, 0, 100, clean.settings.music);
  clean.settings.sound = clampInt(settings?.sound, 0, 100, clean.settings.sound);
  if (Object.hasOwn(DIFFICULTIES, settings?.difficulty)) clean.settings.difficulty = settings.difficulty;
  clean.settings.reducedEffects=settings?.reducedEffects===true;
  clean.settings.waveDialogs=settings?.waveDialogs!==false;
  const sourceResults = data?.progress?.results;
  clean.progress.results = clean.progress.results.map((entry, i) => {
    const src = Array.isArray(sourceResults) ? sourceResults[i] : null;
    const last = src?.last;
    return {
      bestScore: clampInt(src?.bestScore, 0, 1000000000),
      won: src?.won === true,
      medals: src?.won===true?clampInt(src?.medals,1,3,1):0,
      last: last && typeof last === 'object' ? {
        victory: last.victory === true,
        waves: clampInt(last.waves, 0, LEVELS[i].waves.length),
        kills: clampInt(last.kills, 0, 1000000), score: clampInt(last.score, 0, 1000000000),
        earned: clampInt(last.earned, 0, 1000000000),
        difficulty: Object.hasOwn(DIFFICULTIES, last.difficulty) ? last.difficulty : 'normal',
      } : null,
    };
  });
  // Разблокировка выводится из побед, а не из произвольного числа.
  let unlocked = 1;
  while (unlocked < LEVELS.length && clean.progress.results[unlocked-1].won) unlocked++;
  clean.progress.unlocked = unlocked;
  const total=clean.progress.results.reduce((n,r)=>n+r.medals,0);
  let balance=total;
  for(const item of RESEARCH){
    if(Array.isArray(data?.progress?.research)&&data.progress.research.includes(item.id)&&balance>=item.cost){
      clean.progress.research.push(item.id);balance-=item.cost;
    }
  }
  clean.progress.checkpoint=normalizeCheckpoint(data?.progress?.checkpoint,unlocked);
  return clean;
}
// Только безопасный снимок между волнами; из файла не исполняется никакой код.
function normalizeCheckpoint(c,unlocked){
  if(!c||!Number.isInteger(c.levelIndex)||c.levelIndex<0||c.levelIndex>=unlocked||!LEVELS[c.levelIndex]||
    !Number.isInteger(c.waves)||c.waves<0||c.waves>=LEVELS[c.levelIndex].waves.length||!Object.hasOwn(DIFFICULTIES,c.difficulty))return null;
  const level=LEVELS[c.levelIndex], seen=new Set(), towers=[];
  for(const t of Array.isArray(c.towers)?c.towers.slice(0,level.plots.length):[]){
    if(!Object.hasOwn(TOWER_TYPES,t?.type)||!level.plots.some(p=>p.col===t.col&&p.row===t.row)||seen.has(t.col+','+t.row))continue;
    seen.add(t.col+','+t.row);const l=clampInt(t.level,1,4,1);
    towers.push({type:t.type,col:t.col,row:t.row,level:l,specialization:l===4?clampInt(t.specialization,0,1,0):null,
      priority:PRIORITIES.includes(t.priority)?t.priority:'first'});
  }
  return {levelIndex:c.levelIndex,waves:c.waves,difficulty:c.difficulty,coins:clampInt(c.coins,0,10000000),lives:clampInt(c.lives,1,16,1),
    initialLives:clampInt(c.initialLives,1,16,DIFFICULTIES[c.difficulty].lives),kills:clampInt(c.kills,0,100000),score:clampInt(c.score,0,1000000000),
    earned:clampInt(c.earned,0,10000000),towers,research:Array.isArray(c.research)?RESEARCH.filter(r=>c.research.includes(r.id)).map(r=>r.id):[],
    drone:{x:clampInt(c.drone?.x,15,945,480),y:clampInt(c.drone?.y,15,585,300)},
    abilities:{strike:clampInt(c.abilities?.strike,0,30),emp:clampInt(c.abilities?.emp,0,24)}};
}
function loadSave() {
  try { const raw = localStorage.getItem(SAVE_KEY); return raw ? normalizeSave(JSON.parse(raw)) : defaults(); }
  catch (error) { console.warn('Не удалось прочитать сохранение:', error); return defaults(); }
}
let saveData = loadSave();
let storageAvailable = true;
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData)); storageAvailable = true; }
  catch (error) { storageAvailable = false; console.warn('Сохранение в браузере недоступно:', error); }
  return storageAvailable;
}
function reportSave() {
  $('saveMessage').textContent = storageAvailable ? 'Изменения сохранены в браузере.' : 'Автосохранение недоступно. Экспортируй JSON.';
}
function exportSave() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(saveData, null, 2)], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url; link.download = 'tower-defense-save.json'; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('saveMessage').textContent = 'JSON подготовлен к скачиванию.';
}
async function importSave(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file || settingsOrigin==='pause') return;
  try {
    if (file.size > 200000) throw new Error('Слишком большой файл.');
    const data = JSON.parse(await file.text());
    if (!data || data.version !== 1 || !data.settings || !Array.isArray(data.progress?.results)) throw new Error('Неверный формат сохранения.');
    saveData = normalizeSave(data);
    persist(); updateSettingsUI(); audio.apply(); updateMenuProgress();
    $('saveMessage').textContent = storageAvailable ? 'Сохранение импортировано.' : 'Импортировано в память. Автосохранение недоступно.';
  } catch (error) { $('saveMessage').textContent = 'Ошибка импорта: '+error.message; }
}

// Синтезируем оригинальную фоновую мелодию и короткие звуки через Web Audio.
// Браузер разрешает запуск аудио только после действия пользователя.
const audio = {
  ctx: null, musicGain: null, fxGain: null, timer: null, step: 0, lastFx: 0, lastKinds:{}, enabled: true,
  async unlock() {
    if (!this.enabled) return;
    try {
      if (!this.ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        this.ctx = new Audio();
        this.musicGain = this.ctx.createGain(); this.musicGain.connect(this.ctx.destination);
        this.fxGain = this.ctx.createGain(); this.fxGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.apply();
      if (this.enabled && !this.timer) this.timer = setInterval(() => this.musicTick(), 315);
    } catch (error) { console.warn('Звук недоступен:', error); }
  },
  apply() {
    if (!this.ctx) return;
    this.musicGain.gain.setTargetAtTime(this.enabled ? saveData.settings.music / 100 * .15 : 0, this.ctx.currentTime,.035);
    this.fxGain.gain.setTargetAtTime(this.enabled ? saveData.settings.sound / 100 * .17 : 0, this.ctx.currentTime,.035);
  },
  tone(freq, end, duration, volume, type, output, start = this.ctx?.currentTime) {
    if (!this.ctx || !output || !this.enabled || this.ctx.state !== 'running') return;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq,start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),start+duration);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(volume,start+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(gain); gain.connect(output); osc.start(start); osc.stop(start+duration+.01);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  },
  musicTick() {
    if(!this.ctx||!this.enabled||saveData.settings.music===0||document.hidden)return;
    // Оригинальная электронная последовательность: спокойная подготовка и более плотный боевой фон.
    const combat=screen==='game'&&state.waveInProgress&&!modal;
    const roots=[110,98,130.81,82.41],pattern=[1,1.5,2,1.5,1.25,1.5,2.25,1.5];
    const n=this.step++,root=roots[Math.floor(n/8)%roots.length],note=root*pattern[n%8];
    if(combat||n%2===0)this.tone(note,note,combat?.34:.67,.17,'triangle',this.musicGain);
    if(n%4===0){this.tone(root/2,root/2,.87,.34,'sine',this.musicGain);this.tone(root,root,.45,.12,'sine',this.musicGain);}
    if(combat&&n%4===2)this.tone(88,42,.16,.13,'sine',this.musicGain);
    if(combat&&n%2===1)this.tone(620,390,.07,.045,'triangle',this.musicGain);
  },
  fx(kind) {
    if (!this.ctx || !this.enabled || !saveData.settings.sound) return;
    const now = this.ctx.currentTime;
    const minGap=kind==='shot'?.07:kind==='kill'?.11:kind==='pulse'?.09:0;
    if(now-(this.lastKinds[kind]??-10)<minGap)return;this.lastKinds[kind]=now;
    const sounds = {
      click:[480,570,.09,.15,'sine'], build:[300,620,.18,.28,'triangle'],
      shot:[220,90,.085,.12,'triangle'], kill:[440,720,.13,.19,'sine'],
      pulse:[180,440,.25,.19,'sine'], leak:[170,55,.32,.25,'triangle'],
      win:[392,784,.65,.25,'triangle'], lose:[196,65,.58,.21,'sine'],
      wave:[294,587,.35,.2,'triangle'], sell:[570,260,.18,.2,'triangle'],
    };
    const s = sounds[kind]; if (s) this.tone(...s,this.fxGain);
  },
  stop() { this.enabled = false; clearInterval(this.timer); this.timer = null; this.apply(); },
  start() { this.enabled = true; this.unlock(); },
};

let screen = 'menu', modal = null, settingsOrigin = null, previousFocus = null;
const state = {
  levelIndex: 0, difficulty: 'normal', lastTime: 0, coins: 0, lives: 0, waveIndex: 0, wavesCompleted: 0,
  waveInProgress: false, spawnQueue: [], spawnTimer: 0,
  enemies: [], towers: [], projectiles: [], effects: [],
  selectedBuildType: null, hoverCell: null, selectedCell: null, selectedTowerId: null,
  gameOver: false, victory: false, kills: 0, score: 0, earned: 0, initialLives:10, research:[],
  speed:1, simTime:0, uiClock:0, waveTotal:0, aim:null, aimPos:null, abilities:{strike:0,emp:0}, pending:[], drone:null,
};
// Ссылки на активную карту; имена соответствуют исходному коду.
let WAYPOINTS = LEVELS[0].points, BUILD_PLOTS = LEVELS[0].plots, WAVES = LEVELS[0].waves;
let nextEntityId = 1;
function uid() { return nextEntityId++; }
function canPlay() { return screen === 'game' && modal === null && !state.gameOver && !state.victory; }
function distance(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }
function getPlotAt(col,row) { return BUILD_PLOTS.find(p => p.col===col && p.row===row) || null; }
function getTowerAt(col,row) { return state.towers.find(t => t.col===col && t.row===row) || null; }
function isBuildableCell(col,row) { return !!getPlotAt(col,row) && !getTowerAt(col,row); }
function getSelectedTower() { return state.towers.find(t => t.id===state.selectedTowerId) || null; }
function setStatus(text) { $('status').textContent = text; }
function upgradeCost(tower) { return Math.round(TOWER_TYPES[tower.type].cost*.65*Math.pow(1.45,tower.level-1)*(tower.level===3?1.18:1)); }
function sellValue(tower) { return Math.floor(tower.invested*.65); }

function showScreen(name) {
  screen = name;
  for (const id of ['menu','levels','research','game','exit']) $(id+'Screen').classList.toggle('hidden',id!==name);
  $('pauseBtn').classList.toggle('hidden',name!=='game');
  hideOverlay();
  if (name==='menu') { updateMenuProgress(); renderMenuMap(); }
  if (name==='levels') renderLevelList();
  if (name==='research') renderResearch();
  if (name==='game') resizeCanvas();
  if (name!=='exit') { window.scrollTo(0,0); updateHUD(); }
}
function setBackgroundInert(value) {
  for (const id of ['menuScreen','levelsScreen','researchScreen','gameScreen','exitScreen']) $(id).inert=value;
  $('pauseBtn').inert=value;
}
function showOverlay(name) {
  if (!modal) previousFocus = document.activeElement;
  modal = name;
  const panel = $(name+'Panel');
  for (const p of document.querySelectorAll('.modal-panel')) p.classList.toggle('hidden',p!==panel);
  $('overlay').classList.remove('hidden');
  const heading = panel.querySelector('h2');
  if (!heading.id) heading.id = name+'Heading';
  $('overlay').setAttribute('aria-labelledby',heading.id);
  setBackgroundInert(true);
  state.lastTime = 0;
  updateHUD();
  heading.focus();
}
function hideOverlay() {
  const wasOpen=!!modal;
  modal = null;
  $('overlay').classList.add('hidden');
  setBackgroundInert(false);
  state.lastTime = 0;
  if (wasOpen && previousFocus?.isConnected && !previousFocus.closest('.hidden')) previousFocus.focus();
  previousFocus = null;
  updateHUD();
}
function goMenu() {
  // Активная волна не сохраняется: остаётся последний безопасный снимок между волнами.
  if(screen==='game'&&!state.waveInProgress&&!state.gameOver&&!state.victory)saveCheckpoint();
  state.waveInProgress = false; state.enemies=[]; state.projectiles=[]; state.effects=[]; state.spawnQueue=[];
  persist(); showScreen('menu');
}
function pauseGame() { if (canPlay()) { audio.fx('click'); showOverlay('pause'); } }
function resumeGame() { if (modal==='pause') { hideOverlay(); audio.fx('click'); } }
function openSettings(origin) {
  settingsOrigin=origin; updateSettingsUI(); reportSave();
  $('importBtn').disabled=origin==='pause';
  $('importBtn').title=origin==='pause'?'Импорт доступен из главного меню.':'';
  showOverlay('settings');
}
function closeSettings() {
  if (modal!=='settings') return;
  persist();
  if (settingsOrigin==='pause') showOverlay('pause'); else hideOverlay();
}
function updateSettingsUI() {
  $('musicVolume').value=saveData.settings.music; $('musicValue').textContent=saveData.settings.music+'%';
  $('soundVolume').value=saveData.settings.sound; $('soundValue').textContent=saveData.settings.sound+'%';
  $('difficulty').value=saveData.settings.difficulty;
  $('reducedEffects').checked=saveData.settings.reducedEffects;$('waveDialogs').checked=saveData.settings.waveDialogs;
}
function exitGame() {
  persist(); audio.stop(); showScreen('exit');
  // Обычную вкладку браузер не разрешает закрывать скриптом.
  if (window.opener) window.close();
}
function updateMenuProgress() {
  const won = saveData.progress.results.filter(r=>r.won).length;
  $('resumeCheckpointBtn').classList.toggle('hidden',!saveData.progress.checkpoint);
  $('menuProgress').textContent = 'Пройдено уровней: '+won+' / '+LEVELS.length+
    ' · Медали: '+totalMedals()+' / '+(LEVELS.length*3)+(storageAvailable?' · Автосохранение':' · Автосохранение недоступно');
}
function renderLevelList() {
  const list=$('levelList'); list.replaceChildren();
  LEVELS.forEach((level,i)=>{
    const unlocked=i<saveData.progress.unlocked, result=saveData.progress.results[i];
    const card=document.createElement('article');
    card.className='level-card'+(unlocked?'':' locked');
    // Здесь строки берутся только из локальной конфигурации, не из импорта JSON.
    card.innerHTML='<div class="level-title"><h2>'+(i+1)+'. '+level.name+'</h2><span class="level-state">'+
      (result.won?'★'.repeat(result.medals)+'☆'.repeat(3-result.medals):unlocked?'Открыт':'Закрыт')+'</span></div>'+
      '<canvas width="320" height="200" role="img" aria-label="Карта: '+level.name+'"></canvas>'+
      '<p class="hint">'+level.description+'</p><div class="level-info"><span>'+level.waves.length+' волн</span>'+
      '<span>Рекорд: '+result.bestScore+'</span></div>';
    if (result.last) {
      const p=document.createElement('p'); p.className='caption';
      p.textContent='Последний бой: '+(result.last.victory?'победа':'поражение')+' · '+result.last.score+' очков';
      card.append(p);
    }
    const btn=document.createElement('button'); btn.className='btn '+(unlocked?'btn-primary':'btn-secondary');
    btn.disabled=!unlocked; btn.textContent=unlocked?'Играть':'Пройди предыдущий уровень';
    btn.addEventListener('click',()=>resetGame(i)); card.append(btn); list.append(card);
    drawPreview(card.querySelector('canvas'),level,false);
  });
}
function resetGame(levelIndex=state.levelIndex) {
  if (!Number.isInteger(levelIndex) || levelIndex<0 || levelIndex>=saveData.progress.unlocked || !LEVELS[levelIndex]) return;
  const level=LEVELS[levelIndex], difficulty=saveData.settings.difficulty, d=DIFFICULTIES[difficulty];
  const research=[...saveData.progress.research], initialLives=d.lives+(research.includes('reserve')?2:0);
  WAYPOINTS=level.points; BUILD_PLOTS=level.plots; WAVES=level.waves;
  Object.assign(state,{
    levelIndex,difficulty,lastTime:0,coins:Math.round(level.gold*d.gold)+(research.includes('logistics')?20:0),lives:initialLives,initialLives,research,waveIndex:0,wavesCompleted:0,
    waveInProgress:false,spawnQueue:[],spawnTimer:0,enemies:[],towers:[],projectiles:[],effects:[],
    selectedBuildType:null,hoverCell:null,selectedCell:null,selectedTowerId:null,gameOver:false,victory:false,
    kills:0,score:0,earned:0,speed:1,simTime:0,uiClock:0,waveTotal:0,aim:null,aimPos:null,abilities:{strike:0,emp:0},pending:[],
    drone:{...cellToCenter(9,5),dest:null,cooldown:0,angle:0,range:145,damage:13,fireRate:1.15,def:{air:true,projectileSpeed:500,projectileRadius:3,barrelColor:'#99f0bf'},type:'cannon',priority:'first'},
  });
  nextEntityId=1;
  $('levelNumber').textContent='УРОВЕНЬ '+String(levelIndex+1).padStart(2,'0');
  $('levelName').textContent=level.name; $('difficultyLabel').textContent='Сложность: '+d.name;
  $('buildHint').textContent='Выбери башню и свободную площадку.';
  showScreen('game');
  setStatus(levelIndex===0?'Построй башни на площадках. Дрон атакует автоматически; Q и E — дополнительные способности.':'Построй башни и нажми «Начать волну».');
  audio.fx('click'); updateHUD(); saveCheckpoint(); render();
}
function updateHUD() {
  const active=canPlay();
  $('coins').textContent=state.coins; $('lives').textContent=state.lives;
  $('wave').textContent=state.waveIndex+' / '+WAVES.length;
  $('kills').textContent=state.kills; $('score').textContent=state.score;
  buildButtons.forEach(btn=>{
    const def=TOWER_TYPES[btn.dataset.type], affordable=state.coins>=def.cost;
    btn.querySelector('.btn-cost').textContent=def.cost;
    btn.classList.toggle('selected',state.selectedBuildType===def.key);
    btn.classList.toggle('too-expensive',!affordable);
    btn.setAttribute('aria-pressed',String(state.selectedBuildType===def.key));
    btn.disabled=!active;btn.title=def.name+' · Цена '+def.cost+' · Урон '+def.damage+' · Радиус '+def.range;
  });
  $('buildCancel').disabled=!active||(!state.selectedBuildType&&!state.aim&&!state.selectedCell);
  const tower=getSelectedTower();
  $('upgradeName').textContent=tower ? tower.def.name+' · ур. '+tower.level : 'Не выбрана';
  $('upgradeDetails').textContent=tower ? 'Урон '+tower.damage+' · '+tower.fireRate.toFixed(1)+' выстр./с · радиус '+tower.range+' · '+(tower.def.airOnly?'Авиация':tower.def.air?'Все цели':'Наземные цели') :
    'Кликни по построенной башне.';
  const specializing=tower?.level===MAX_TOWER_LEVEL-1;
  $('specializationPanel').classList.toggle('hidden',!specializing);
  $('targetPriority').disabled=!active||!tower;
  $('targetPriority').value=tower?.priority||'first';
  if(specializing){
    for(const [i,id] of ['specA','specB'].entries()){
      const spec=SPECIALIZATIONS[tower.type][i],btn=$(id);
      btn.innerHTML='<b>'+spec.name+' · '+upgradeCost(tower)+'</b><small>'+spec.info+'</small>';
      btn.disabled=!active||state.coins<upgradeCost(tower);
    }
  }
  $('upgradeBtn').textContent=tower?(tower.level===MAX_TOWER_LEVEL?'Макс. уровень':specializing?'Выбери специализацию':'Улучшить '+upgradeCost(tower)):'Улучшить';
  $('upgradeBtn').disabled=!active||!tower||tower.level>=MAX_TOWER_LEVEL||specializing||state.coins<upgradeCost(tower);
  $('sellBtn').textContent=tower?'Продать +'+sellValue(tower):'Продать';
  $('sellBtn').disabled=!active||!tower;
  $('startWaveBtn').disabled=!active||state.waveInProgress||state.waveIndex>=WAVES.length;
  $('startWaveBtn').textContent=state.waveInProgress?'Волна идёт…':'Начать волну '+Math.min(WAVES.length,state.waveIndex+1);
  $('waveStatus').textContent=state.gameOver?'База уничтожена':state.victory?'Все волны отражены':
    state.waveInProgress?'Отрази атаку противника':'Подготовка к следующей волне';
  updateBattleHUD();
}
function selectBuildType(type){
  if(!canPlay()||!Object.hasOwn(TOWER_TYPES,type))return;
  state.aim=null;
  const cell=state.selectedCell;
  if(cell&&isBuildableCell(cell.col,cell.row)&&state.selectedTowerId===null&&!state.selectedBuildType){placeTower(type,cell.col,cell.row);return;}
  state.selectedBuildType=state.selectedBuildType===type?null:type;
  state.selectedTowerId=null;state.selectedCell=null;
  $('buildHint').textContent=state.selectedBuildType?TOWER_TYPES[type].name+': выбери свободную площадку.':'Постройка отменена.';
  audio.fx('click');updateHUD();
}
function cancelBuildSelection() {
  if (!canPlay()) return;
  state.selectedBuildType=null;state.aim=null;state.selectedCell=null;
  $('buildHint').textContent='Выбери башню и свободную площадку.'; updateHUD();
}
function resizeCanvas() {
  // CSS масштабирует видимую поверхность; логические координаты не меняются.
  const dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(BASE_WIDTH*dpr);canvas.height=Math.round(BASE_HEIGHT*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  render();
}
function getMousePos(event) {
  const rect=canvas.getBoundingClientRect();
  return {x:(event.clientX-rect.left)*BASE_WIDTH/rect.width,y:(event.clientY-rect.top)*BASE_HEIGHT/rect.height};
}
function getCellFromPos(x,y) {
  const col=Math.floor(x/TILE_SIZE),row=Math.floor(y/TILE_SIZE);
  return col>=0&&col<COLS&&row>=0&&row<ROWS?{col,row}:null;
}
function handleCanvasClick(event) {
  if (!canPlay()) return;
  const pos=getMousePos(event),cell=getCellFromPos(pos.x,pos.y); if (!cell) return;
  if(state.aim){executeAim(pos);return;}
  state.selectedCell=cell;
  const tower=getTowerAt(cell.col,cell.row);
  if (tower) {
    state.selectedTowerId=tower.id; state.selectedBuildType=null;
    $('buildHint').textContent='Выбери башню и свободную площадку.';
    setStatus('Выбрана башня: '+tower.def.name+'. Улучши или продай её в панели.');
    updateHUD(); return;
  }
  state.selectedTowerId=null; updateHUD();
  if (!getPlotAt(cell.col,cell.row)) { setStatus('Здесь нельзя строить. Выбери площадку.'); return; }
  if (!state.selectedBuildType) { setStatus('Площадка выбрана. Нажми нужную башню в панели.'); return; }
  placeTower(state.selectedBuildType,cell.col,cell.row);
}
function handleMouseMove(event) {
  if (!canPlay()) return;
  const p=getMousePos(event); state.hoverCell=getCellFromPos(p.x,p.y);state.aimPos=p;
}
function handleMouseLeave() { state.hoverCell=null;state.aimPos=null; }

// Постройка и прокачка из оригинала; добавлены учёт вложений и продажа.
function makeTower(type,col,row){
  const def={...TOWER_TYPES[type]}, center=cellToCenter(col,row), boost=state.research.includes('munitions')?1.08:1;
  return {id:uid(),type,def,col,row,...center,range:def.range,damage:Math.round(def.damage*boost),fireRate:def.fireRate,
   cooldown:0,recoil:0,jam:0,angle:0,level:1,damageMultiplier:boost,rangeMultiplier:1,invested:def.cost,priority:'first',specialization:null,kills:0};
}
function placeTower(type,col,row){
  if(!canPlay()||!Object.hasOwn(TOWER_TYPES,type))return false;
  const def=TOWER_TYPES[type];
  if(!isBuildableCell(col,row)){setStatus('Площадка занята или недоступна.');return false;}
  if(state.coins<def.cost){setStatus('Не хватает монет: нужно '+def.cost+'.');return false;}
  const tower=makeTower(type,col,row);state.towers.push(tower);state.coins-=def.cost;
  state.selectedTowerId=tower.id;state.selectedCell={col,row};state.selectedBuildType=null;state.aim=null;
  state.effects.push({kind:'ring',x:tower.x,y:tower.y,radius:36,color:'#b9f4ad',life:.4,maxLife:.4});
  $('buildHint').textContent='Выбери башню и свободную площадку.';
  setStatus('Построена башня «'+def.name+'» за '+def.cost+' монет.');audio.fx('build');updateHUD();saveCheckpoint();return true;
}
function applyUpgrade(tower,specialization=null){
  tower.invested+=upgradeCost(tower);tower.level++;
  tower.damageMultiplier*=1.22;tower.rangeMultiplier*=1.1;
  if(tower.level===MAX_TOWER_LEVEL){
    const spec=SPECIALIZATIONS[tower.type][specialization];
    tower.specialization=specialization;tower.def={...tower.def,...(spec.patch||{}),name:spec.name};
    tower.damageMultiplier*=spec.damage||1;tower.rangeMultiplier*=spec.range||1;tower.fireRate*=spec.rate||1;
  }
  tower.damage=Math.round(tower.def.damage*tower.damageMultiplier);
  tower.range=Math.round(tower.def.range*tower.rangeMultiplier);
}
function upgradeTower(specialization=null){
  if(!canPlay())return false;
  const tower=getSelectedTower();if(!tower||tower.level>=MAX_TOWER_LEVEL)return false;
  if(tower.level===MAX_TOWER_LEVEL-1&&specialization!==0&&specialization!==1){
    setStatus('Выбери одну из двух специализаций башни.');updateHUD();return false;
  }
  const cost=upgradeCost(tower);
  if(state.coins<cost){setStatus('Недостаточно монет для улучшения.');return false;}
  state.coins-=cost;applyUpgrade(tower,specialization);
  state.effects.push({kind:'ring',x:tower.x,y:tower.y,radius:48,color:'#ffe3a2',life:.5,maxLife:.5});
  setStatus(tower.def.name+' улучшена до '+tower.level+' уровня.');audio.fx('build');updateHUD();saveCheckpoint();return true;
}
function sellTower() {
  if (!canPlay()) return false;
  const tower=getSelectedTower(); if (!tower) return false;
  const refund=sellValue(tower);
  state.coins+=refund; state.towers=state.towers.filter(t=>t.id!==tower.id);
  state.selectedTowerId=null; state.selectedCell=null;
  setStatus('Башня продана. Возвращено '+refund+' монет.'); audio.fx('sell'); updateHUD(); saveCheckpoint(); return true;
}

function scaledHp(baseHp,waveNumber) {
  return Math.round(baseHp*(1+.14*Math.max(0,waveNumber-1))*LEVELS[state.levelIndex].hp*DIFFICULTIES[state.difficulty].hp);
}
function targetEligible(tower,e){
  return !e.dead&&(!e.def.air||tower.def.air)&&(!tower.def.airOnly||e.def.air);
}
function findTarget(tower){
  let best=null,bestScore=Infinity;
  for(const enemy of state.enemies){
    if(!targetEligible(tower,enemy))continue;
    const d=distance(tower,enemy);if(d>tower.range)continue;
    let score;
    switch(tower.priority){
      case 'near':score=d;break;
      case 'strong':score=-(enemy.hp+(enemy.shield||0));break;
      case 'weak':score=enemy.hp+(enemy.shield||0);break;
      case 'air':score=(enemy.def.air?0:100000)+(enemy.remainingPath??d);break;
      default:score=enemy.remainingPath??d;
    }
    if(score<bestScore){best=enemy;bestScore=score;}
  }
  return best;
}
function awardCoins(amount) { state.coins+=amount; state.earned+=amount; }
function damageEnemy(enemy,damage,slow=1,duration=0,pierce=0){
  if(enemy.dead)return;
  let amount=Math.max(1,Math.round(damage*(1-enemy.def.armor*(1-pierce))));
  if(enemy.shield>0){const absorbed=Math.min(enemy.shield,amount);enemy.shield-=absorbed;amount-=absorbed;enemy.shieldDelay=5;}
  enemy.hp-=amount;enemy.hitFlash=.11;
  if(duration>0&&slow<1){
    if(enemy.def.air||enemy.def.boss)slow=1-(1-slow)*.5;
    enemy.slowFactor=Math.min(enemy.slowFactor,slow);enemy.slowTime=Math.max(enemy.slowTime,duration);
  }
  if(enemy.hp<=0){
    enemy.dead=true;state.kills++;awardCoins(enemy.reward);
    state.score+=Math.round(enemy.reward*10*DIFFICULTIES[state.difficulty].score);
    state.effects.push({kind:'burst',x:enemy.x,y:enemy.y,radius:enemy.radius+12,color:enemy.def.color,life:.45,maxLife:.45},
     {kind:'text',x:enemy.x,y:enemy.y-20,text:'+'+enemy.reward,color:'#ffe492',life:.8,maxLife:.8});
    audio.fx('kill');setStatus('Враг уничтожен (+'+enemy.reward+' монет).');updateHUD();
  }
}
function spawnProjectile(tower,target) {
  const angle=Math.atan2(target.y-tower.y,target.x-tower.x), muzzle=20,d=tower.def;
  state.projectiles.push({
    id:uid(),targetId:target.id,x:tower.x+Math.cos(angle)*muzzle,y:tower.y+Math.sin(angle)*muzzle,
    vx:Math.cos(angle)*d.projectileSpeed,vy:Math.sin(angle)*d.projectileSpeed,
    radius:d.projectileRadius,speed:d.projectileSpeed,damage:tower.damage,color:d.barrelColor,
    spriteKey:'projectile_'+tower.type,slow:d.slow||1,slowDuration:d.slowDuration||0,
    splash:d.splash||0,pierce:d.pierce||0,airOnly:!!d.airOnly,air:!!d.air,life:2.5,
  });
}
function fireTower(tower,dt){
  tower.cooldown=Math.max(0,tower.cooldown-dt);tower.recoil=Math.max(0,(tower.recoil||0)-dt*5);
  tower.jam=Math.max(0,(tower.jam||0)-dt);if(tower.jam>0)return;
  const target=findTarget(tower);if(!target)return;
  const angle=Math.atan2(target.y-tower.y,target.x-tower.x),delta=Math.atan2(Math.sin(angle-tower.angle),Math.cos(angle-tower.angle));
  tower.angle+=delta*Math.min(1,dt*14);
  if(tower.cooldown>0)return;
  tower.cooldown=1/tower.fireRate;tower.recoil=1;
  if(tower.type==='pulse'){
    for(const enemy of state.enemies)if(targetEligible(tower,enemy)&&distance(tower,enemy)<=tower.range)
      damageEnemy(enemy,tower.damage,tower.def.slow,tower.def.slowDuration,tower.def.pierce);
    state.effects.push({kind:'ring',x:tower.x,y:tower.y,radius:tower.range,color:'#93fff1',life:.4,maxLife:.4});audio.fx('pulse');
  }else if(tower.def.beam){
    damageEnemy(target,tower.damage,1,0,tower.def.pierce);
    state.effects.push({kind:'beam',x:tower.x,y:tower.y,x2:target.x,y2:target.y,color:'#baf6ff',life:.18,maxLife:.18});audio.fx('pulse');
  }else{
    spawnProjectile(tower,target);
    state.effects.push({kind:'flash',x:tower.x+Math.cos(angle)*24,y:tower.y+Math.sin(angle)*24,life:.12,maxLife:.12});audio.fx('shot');
  }
}
function updateTowers(dt){for(const tower of state.towers)fireTower(tower,dt);}
function updateDrone(dt){
  const drone=state.drone;if(!drone)return;
  if(drone.dest){const dx=drone.dest.x-drone.x,dy=drone.dest.y-drone.y,d=Math.hypot(dx,dy),step=180*dt;
    if(d<=step){drone.x=drone.dest.x;drone.y=drone.dest.y;drone.dest=null;}
    else{drone.x+=dx/d*step;drone.y+=dy/d*step;drone.angle=Math.atan2(dy,dx);}}
  fireTower(drone,dt);
}
function updateProjectiles(dt) {
  for (const p of state.projectiles) {
    p.life-=dt;
    const enemy=state.enemies.find(e=>e.id===p.targetId&&!e.dead);
    if (p.life<=0 || !enemy) { p.life=-1; continue; }
    // Сохраняем полёт снаряда, но корректируем направление к движущейся цели.
    const dx=enemy.x-p.x,dy=enemy.y-p.y,dist=Math.hypot(dx,dy);
    if (dist<=p.speed*dt+enemy.radius+p.radius) {
      p.life=-1;
      if (p.splash) {
        const x=enemy.x,y=enemy.y;
        for (const e of state.enemies) {
          if(!e.dead&&(!p.airOnly||e.def.air)&&(!e.def.air||p.air)&&Math.hypot(e.x-x,e.y-y)<=p.splash)
            damageEnemy(e,e===enemy?p.damage:p.damage*.6,1,0,p.pierce);
        }
        state.effects.push({kind:'ring',x,y,radius:p.splash,color:'#f8b86c',life:.28,maxLife:.28});
      } else damageEnemy(enemy,p.damage,p.slow,p.slowDuration,p.pierce);
    } else {
      p.vx=dx/dist*p.speed; p.vy=dy/dist*p.speed;
      p.x+=p.vx*dt; p.y+=p.vy*dt;
    }
  }
  state.projectiles=state.projectiles.filter(p=>p.life>0);
  state.enemies=state.enemies.filter(e=>!e.dead);
}

function buildSpawnQueue(waveIndex){
  const groups=WAVES[waveIndex].groups,queue=[];
  const mixed=waveIndex>=2;
  if(mixed){
    const remaining=groups.map(g=>g.count);let t=0,seq=0;
    while(remaining.some(n=>n>0)){
      for(let j=0;j<groups.length;j++){
        if(!remaining[j])continue;
        queue.push({type:groups[j].type,at:t,lane:seq++%LEVELS[state.levelIndex].routes.length});remaining[j]--;
        t+=groups[j].interval;
      }
    }
  }else{
    let t=0,seq=0;
    for(const g of groups)for(let i=0;i<g.count;i++){queue.push({type:g.type,at:t,lane:seq++%LEVELS[state.levelIndex].routes.length});t+=g.interval;}
  }
  return queue;
}
function startWave() {
  if (!canPlay()||state.waveInProgress||state.waveIndex>=WAVES.length) return;
  state.spawnQueue=buildSpawnQueue(state.waveIndex); state.spawnTimer=0;
  state.waveInProgress=true; state.waveIndex++;state.waveTotal=state.spawnQueue.length;state.aim=null;
  setStatus('Волна '+state.waveIndex+' началась!'); audio.fx('wave'); updateHUD();
}
function spawnEnemy(type,lane=0){
  const def=ENEMY_TYPES[type],route=LEVELS[state.levelIndex].routes[lane]||WAYPOINTS,start=route[0],hp=scaledHp(def.hp,state.waveIndex);
  const shield=def.shield?Math.round(def.shield*DIFFICULTIES[state.difficulty].hp):0;
  state.enemies.push({id:uid(),type,def,x:start.x,y:start.y,hp,maxHp:hp,shield,maxShield:shield,shieldDelay:0,
    speed:def.speed*DIFFICULTIES[state.difficulty].speed,reward:def.reward,radius:def.radius,
    waypointIndex:1,route,remainingPath:route.total,dead:false,slowTime:0,slowFactor:1,angle:0,hitFlash:0,specialTimer:2,phase:false});
}
function updateWaves(dt) {
  if (!state.waveInProgress) return;
  state.spawnTimer+=dt;
  while(state.spawnQueue.length&&state.spawnQueue[0].at<=state.spawnTimer){const item=state.spawnQueue.shift();spawnEnemy(item.type,item.lane);}
}
function updateEnemies(dt){
  for(const enemy of state.enemies){
    if(enemy.dead)continue;
    enemy.hitFlash=Math.max(0,enemy.hitFlash-dt);
    enemy.shieldDelay=Math.max(0,enemy.shieldDelay-dt);
    if(enemy.maxShield&&enemy.shieldDelay===0)enemy.shield=Math.min(enemy.maxShield,enemy.shield+dt*4);
    enemy.specialTimer-=dt;
    if(enemy.def.healer&&enemy.specialTimer<=0){
      enemy.specialTimer=2.7;
      let healed=false;
      for(const other of state.enemies)if(other!==enemy&&!other.dead&&other.hp<other.maxHp&&distance(enemy,other)<=95){
        other.hp=Math.min(other.maxHp,other.hp+Math.round(other.maxHp*.07));healed=true;
      }
      if(healed)state.effects.push({kind:'ring',x:enemy.x,y:enemy.y,radius:95,color:'#91ffc0',life:.45,maxLife:.45});
    }
    if(enemy.def.boss){
      if(!enemy.phase&&enemy.hp<enemy.maxHp*.5){enemy.phase=true;enemy.speed*=1.3;state.effects.push({kind:'ring',x:enemy.x,y:enemy.y,radius:100,color:'#ffab68',life:.6,maxLife:.6});}
      if(enemy.specialTimer<=0){
        enemy.specialTimer=7;
        for(const t of state.towers)if(distance(enemy,t)<=110)t.jam=Math.max(t.jam,1.3);
        state.effects.push({kind:'ring',x:enemy.x,y:enemy.y,radius:110,color:'#ffa676',life:.5,maxLife:.5});
      }
    }
    const factor=enemy.slowTime>0?enemy.slowFactor:1;
    enemy.slowTime=Math.max(0,enemy.slowTime-dt);if(!enemy.slowTime)enemy.slowFactor=1;
    let remaining=enemy.speed*factor*dt;
    const route=enemy.route||WAYPOINTS;
    while(remaining>0&&enemy.waypointIndex<route.length){
      const target=route[enemy.waypointIndex],dx=target.x-enemy.x,dy=target.y-enemy.y,dist=Math.hypot(dx,dy);
      if(dist>0)enemy.angle=Math.atan2(dy,dx);
      const step=Math.min(remaining,dist);enemy.remainingPath=Math.max(0,enemy.remainingPath-step);
      if(dist<=remaining){enemy.x=target.x;enemy.y=target.y;remaining-=dist;enemy.waypointIndex++;}
      else{enemy.x+=dx/dist*remaining;enemy.y+=dy/dist*remaining;remaining=0;}
    }
    if(enemy.waypointIndex>=route.length){
      enemy.dead=true;state.lives=Math.max(0,state.lives-(enemy.def.leak||1));
      state.effects.push({kind:'ring',x:BASE_WIDTH-20,y:enemy.y,radius:55,color:'#ff8a84',life:.55,maxLife:.55});
      audio.fx('leak');setStatus('Прорыв! Жизней осталось: '+state.lives);updateHUD();
      if(!state.lives){finishLevel(false);break;}
    }
  }
  state.enemies=state.enemies.filter(e=>!e.dead);
}
function resultMarkup() {
  return [['Волн',state.wavesCompleted+' / '+WAVES.length],['Убито',state.kills],['Очки',state.score]].map(([label,value])=>
    '<div class="stat"><span class="stat-label">'+label+'</span><span class="stat-value">'+value+'</span></div>').join('');
}
function completeWave() {
  if (!state.waveInProgress||state.spawnQueue.length||state.enemies.length||state.gameOver) return;
  state.waveInProgress=false; state.wavesCompleted++;state.aim=null;state.pending=[];state.abilities.strike=Math.max(0,state.abilities.strike-6);state.abilities.emp=Math.max(0,state.abilities.emp-6);
  const bonus=16+state.wavesCompleted*4;
  awardCoins(bonus); state.score+=Math.round(100*DIFFICULTIES[state.difficulty].score);
  state.projectiles=[];
  if (state.wavesCompleted===WAVES.length) { finishLevel(true); return; }
  $('waveTitle').textContent='Волна '+state.wavesCompleted+' отражена!';
  $('waveResults').innerHTML=resultMarkup();
  $('waveBonus').textContent='Бонус за волну: +'+bonus+' монет. Всего заработано: '+state.earned+' монет.';
  setStatus('Волна '+state.waveIndex+' отражена! Бонус +'+bonus+' монет.');audio.fx('wave');saveCheckpoint();if(saveData.settings.waveDialogs)showOverlay('wave');else updateHUD();
}
function finishLevel(victory) {
  if (state.gameOver||state.victory) return;
  state.gameOver=!victory; state.victory=victory; state.waveInProgress=false;
  if (victory) state.score+=Math.round((250+state.lives*25)*DIFFICULTIES[state.difficulty].score);
  const entry=saveData.progress.results[state.levelIndex];
  entry.last={victory,waves:state.wavesCompleted,kills:state.kills,score:state.score,earned:state.earned,difficulty:state.difficulty};
  entry.bestScore=Math.max(entry.bestScore,state.score);
  const medals=victory?(state.lives/state.initialLives>=.8?3:state.lives/state.initialLives>=.4?2:1):0;
  if(victory){entry.won=true;entry.medals=Math.max(entry.medals,medals);}
  saveData.progress.checkpoint=null;
  $('resultMedals').textContent=victory?'★'.repeat(medals)+'☆'.repeat(3-medals):'';
  state.aim=null;state.pending=[];
  // Сохранение и открытие следующего уровня происходят ровно один раз.
  saveData=normalizeSave(saveData); persist();
  $('overlayTitle').textContent=victory?'Победа!':'Поражение';
  $('resultEyebrow').textContent=LEVELS[state.levelIndex].name.toUpperCase();
  const finalLevel=state.levelIndex===LEVELS.length-1;
  $('overlayText').textContent=(victory?(finalLevel?'Кампания завершена!':'База устояла. Следующий рубеж открыт.'):'База уничтожена.')+
    ' Заработано '+state.earned+' монет.'+(storageAvailable?'':' Автосохранение недоступно.');
  $('resultStats').innerHTML=resultMarkup();
  $('nextLevelBtn').classList.toggle('hidden',!victory||finalLevel);
  $('nextLevelBtn').disabled=!victory||finalLevel||state.levelIndex+1>=saveData.progress.unlocked;
  setStatus(victory?'Все волны отражены!':'Поражение. Попробуй другую расстановку.');
  audio.fx(victory?'win':'lose'); showOverlay('result');
}
function updateEffects(dt) {
  for (const fx of state.effects) fx.life-=dt;
  state.effects=state.effects.filter(fx=>fx.life>0);
}
function update(dt) {
  // Экран паузы и все модальные экраны полностью останавливают симуляцию.
  if (!canPlay()) return;
  updateWaves(dt); updateEnemies(dt);
  if (!canPlay()) return;
  state.simTime+=dt; updateAbilities(dt);
  updateTowers(dt);updateDrone(dt);updateProjectiles(dt);updateEffects(dt);completeWave();
  state.uiClock+=dt;if(state.uiClock>=.12){state.uiClock=0;updateBattleHUD();}
}

// --- Отрисовка: исходные тайлы, исправленные пути и спрайты, новые визуальные эффекты.
function loadImage(src) {
  return new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>resolve({img,ok:true,src});
    img.onerror=()=>{console.warn('Резервная отрисовка:',src);resolve({img:null,ok:false,src});};
    img.src=src;
  });
}
async function loadAssets() {
  const entries=Object.entries(ASSET_PATHS);
  const results=await Promise.all(entries.map(([,src])=>loadImage('./assets/kenney-td/'+src)));
  entries.forEach(([key],i)=>{ images[key]=results[i]; });invalidateBattlefieldCache();
}
function drawSprite(asset,x,y,w,h,fallbackColor,shape='rect',g=ctx) {
  const data=images[asset];
  if(data?.ok){const scale=Math.min(w/(data.img.width||w),h/(data.img.height||h)),w2=(data.img.width||w)*scale,h2=(data.img.height||h)*scale;g.drawImage(data.img,x-w2/2,y-h2/2,w2,h2);return;}
  g.save(); g.fillStyle=fallbackColor;
  if (shape==='circle') { g.beginPath(); g.arc(x,y,w/2,0,Math.PI*2); g.fill(); }
  else g.fillRect(x-w/2,y-h/2,w,h);
  g.restore();
}
function clear() { ctx.clearRect(0,0,BASE_WIDTH,BASE_HEIGHT); }
function drawMap(g=ctx,level=LEVELS[state.levelIndex]){
  g.drawImage(getBattlefield(level),0,0,BASE_WIDTH,BASE_HEIGHT);
}
function drawGrid() {
  ctx.save(); ctx.strokeStyle='#142a1b22'; ctx.lineWidth=1;
  ctx.beginPath();
  for(let col=0;col<=COLS;col++){const x=col*TILE_SIZE+.5;ctx.moveTo(x,0);ctx.lineTo(x,BASE_HEIGHT);}
  for(let row=0;row<=ROWS;row++){const y=row*TILE_SIZE+.5;ctx.moveTo(0,y);ctx.lineTo(BASE_WIDTH,y);}
  ctx.stroke(); ctx.restore();
}
function drawHighlights() {
  if(state.hoverCell&&!state.aim) {
    const {col,row}=state.hoverCell, ok=isBuildableCell(col,row)&&!!state.selectedBuildType;
    ctx.save(); ctx.fillStyle=ok?'#afea9160':'#ffffff18'; ctx.fillRect(col*TILE_SIZE,row*TILE_SIZE,TILE_SIZE,TILE_SIZE);
    ctx.strokeStyle=ok?'#c9ffbc':'#ffffff88'; ctx.lineWidth=2; ctx.strokeRect(col*TILE_SIZE+1,row*TILE_SIZE+1,TILE_SIZE-2,TILE_SIZE-2);
    if(ok) {
      const center=cellToCenter(col,row), def=TOWER_TYPES[state.selectedBuildType];
      ctx.beginPath(); ctx.arc(center.x,center.y,def.range,0,Math.PI*2); ctx.strokeStyle='#e7ffd1b0';ctx.stroke();
    }
    ctx.restore();
  }
  if(state.selectedCell) {
    const {col,row}=state.selectedCell; ctx.save();ctx.strokeStyle='#ffe082';ctx.lineWidth=2;
    ctx.strokeRect(col*TILE_SIZE+2,row*TILE_SIZE+2,TILE_SIZE-4,TILE_SIZE-4);ctx.restore();
  }
}
function drawTower(g,tower,highlight=false){paintTower(g,tower,highlight);
}
function drawTowers() {
  for(const tower of state.towers) drawTower(ctx,tower,tower.id===state.selectedTowerId||
    (state.hoverCell?.col===tower.col&&state.hoverCell?.row===tower.row));
}
function drawEnemies(){for(const enemy of state.enemies)paintEnemy(ctx,enemy);
}
function drawProjectiles() {
  for(const p of state.projectiles){
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(p.vy,p.vx)+(p.spriteKey==='projectile_mortar'||p.spriteKey==='projectile_aa'?Math.PI/2:0));
    drawSprite(p.spriteKey,0,0,p.radius*3.6,p.radius*3.6,p.color,'circle');ctx.restore();
  }
}
function drawEffects(){paintEffects(ctx);
}
function render(){clear();drawMap();drawHighlights();drawTowers();drawEnemies();paintDrone(ctx,state.drone);drawProjectiles();drawEffects();paintAim(ctx);}
function drawPreview(target,level,demo){
  const g=target.getContext('2d');g.save();g.scale(target.width/BASE_WIDTH,target.height/BASE_HEIGHT);
  drawMap(g,level);
  if(demo) {
    const types=['cannon','frost','mortar','pulse'];
    [0,2,4,6].forEach((plotIndex,i)=>{const p=level.plots[plotIndex],type=types[i],def=TOWER_TYPES[type];drawTower(g,{...cellToCenter(p.col,p.row),type,def,angle:i*.9,level:i===2?2:1,range:def.range});});
    const p=level.points[2];drawSprite('enemy_normal',p.x,p.y,31,31,'#8fb36a','circle',g);
  }
  g.restore();
}
function renderMenuMap(){drawPreview($('menuMap'),LEVELS[0],true);}
function gameLoop(timestamp){
  const dt=state.lastTime?Math.min((timestamp-state.lastTime)/1000,.065):0;
  state.lastTime=timestamp;
  if(screen==='game'){for(let i=0;i<state.speed;i++)update(dt);render();}
  requestAnimationFrame(gameLoop);
}

function init(){
  const click=(id,fn)=>$(id).addEventListener('click',fn);
  // Один жест пользователя активирует звук; без Web Audio игра остаётся рабочей.
  document.addEventListener('pointerdown',()=>audio.unlock(),{passive:true});
  document.addEventListener('keydown',()=>audio.unlock());
  click('playBtn',()=>resetGame(0));click('levelsBtn',()=>showScreen('levels'));
  click('researchBtn',()=>showScreen('research'));click('researchBackBtn',goMenu);click('resumeCheckpointBtn',resumeCheckpoint);
  click('resetResearchBtn',()=>{saveData.progress.research=[];persist();renderResearch();});
  for(const btn of document.querySelectorAll('.speed-btn'))btn.addEventListener('click',()=>setSpeed(Number(btn.dataset.speed)));
  click('specA',()=>upgradeTower(0));click('specB',()=>upgradeTower(1));
  $('targetPriority').addEventListener('change',()=>{const t=getSelectedTower();if(canPlay()&&t&&PRIORITIES.includes($('targetPriority').value)){t.priority=$('targetPriority').value;saveCheckpoint();}});
  click('strikeBtn',()=>selectAim('strike'));click('empBtn',()=>selectAim('emp'));click('droneBtn',()=>selectAim('drone'));
  for(const id of ['reducedEffects','waveDialogs'])$(id).addEventListener('change',()=>{saveData.settings[id]=$(id).checked;persist();reportSave();});
  canvas.addEventListener('contextmenu',e=>{e.preventDefault();cancelBuildSelection();});
  click('settingsBtn',()=>openSettings('menu'));click('exitBtn',exitGame);
  click('exitBackBtn',()=>{audio.start();showScreen('menu');});
  click('levelsBackBtn',goMenu);click('pauseBtn',pauseGame);click('resumeBtn',resumeGame);
  click('pauseSettingsBtn',()=>openSettings('pause'));click('pauseMenuBtn',goMenu);
  click('settingsBackBtn',closeSettings);click('exportBtn',exportSave);click('importBtn',()=>$('importFile').click());
  $('importFile').addEventListener('change',importSave);
  for(const [id,key] of [['musicVolume','music'],['soundVolume','sound']]){
    $(id).addEventListener('input',()=>{
      saveData.settings[key]=Number($(id).value);persist();updateSettingsUI();audio.apply();reportSave();
    });
  }
  $('soundVolume').addEventListener('change',()=>audio.fx('click'));
  $('difficulty').addEventListener('change',()=>{saveData.settings.difficulty=$('difficulty').value;persist();reportSave();});
  click('continueWaveBtn',()=>{if(modal==='wave')hideOverlay();});
  click('waveRestartBtn',()=>resetGame());click('waveMenuBtn',goMenu);click('restartBtn',()=>resetGame());click('resultMenuBtn',goMenu);
  click('nextLevelBtn',()=>{if(state.victory)resetGame(state.levelIndex+1);});
  buildButtons.forEach(btn=>btn.addEventListener('click',()=>selectBuildType(btn.dataset.type)));
  click('buildCancel',cancelBuildSelection);click('upgradeBtn',()=>upgradeTower());click('sellBtn',sellTower);click('startWaveBtn',startWave);
  canvas.addEventListener('click',handleCanvasClick);canvas.addEventListener('mousemove',handleMouseMove);canvas.addEventListener('mouseleave',handleMouseLeave);
  window.addEventListener('resize',()=>{if(screen==='game')resizeCanvas();});
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      event.preventDefault();
      if(event.repeat)return;
      if(modal==='settings')closeSettings();else if(modal==='pause')resumeGame();
      else if(modal==='wave')hideOverlay();else if(canPlay()){if(state.aim||state.selectedBuildType)cancelBuildSelection();else pauseGame();}
      else if((screen==='levels'||screen==='research')&&!modal)goMenu();
    }
    if(canPlay()&&!event.repeat&&!['INPUT','SELECT','TEXTAREA'].includes(event.target?.tagName)){
      const key=event.key.toLowerCase(),types=Object.keys(TOWER_TYPES);
      if(/^[1-6]$/.test(key)){event.preventDefault();selectBuildType(types[Number(key)-1]);}
      if(key==='q')selectAim('strike');if(key==='e')selectAim('emp');if(key==='r')selectAim('drone');
      if(key===' '&&event.target?.tagName!=='BUTTON'){event.preventDefault();startWave();}
      if(key==='f')setSpeed(state.speed===3?1:state.speed+1);
    }
    // Не позволяем Tab уйти за модальное окно.
    if(event.key==='Tab'&&modal){
      const items=Array.from($(modal+'Panel').querySelectorAll('button:not(:disabled),input:not([hidden]),select')).filter(el=>el.getClientRects().length);
      if(!items.length)return;
      const first=items[0],last=items.at(-1),active=document.activeElement;
      if(event.shiftKey&&(active===first||!items.includes(active))){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&(active===last||!items.includes(active))){event.preventDefault();first.focus();}
    }
  });
  // При уходе во вкладку не даём бою продолжаться незаметно.
  document.addEventListener('visibilitychange',()=>{state.lastTime=0;if(document.hidden&&canPlay())pauseGame();});
  persist();showScreen('menu');updateSettingsUI();
  loadAssets().then(()=>{renderMenuMap();if(screen==='levels')renderLevelList();if(screen==='research')renderResearch();if(screen==='game')render();});
  requestAnimationFrame(gameLoop);
}
// --- Тактический интерфейс, арсенал и безопасный снимок кампании ---
function totalMedals(){return saveData.progress.results.reduce((n,r)=>n+r.medals,0);}
function researchBalance(){return totalMedals()-RESEARCH.filter(r=>saveData.progress.research.includes(r.id)).reduce((n,r)=>n+r.cost,0);}
function renderResearch(){
  $('researchBalance').textContent='Доступно медалей: '+researchBalance()+' из '+totalMedals()+'. Медали выдаются за победы; повторное прохождение улучшает результат, но не суммирует его.';
  const list=$('researchList');list.replaceChildren();
  for(const item of RESEARCH){
    const owned=saveData.progress.research.includes(item.id),card=document.createElement('article');
    card.className='research-card'+(owned?' unlocked':'');
    card.innerHTML='<h3>'+item.name+'</h3><p class="hint">'+item.detail+'</p>';
    const b=document.createElement('button');b.className='btn '+(owned?'btn-secondary':'btn-primary');
    b.disabled=owned||researchBalance()<item.cost;b.textContent=owned?'Исследовано':'Исследовать · '+item.cost+' ★';
    b.addEventListener('click',()=>{if(!saveData.progress.research.includes(item.id)&&researchBalance()>=item.cost){saveData.progress.research.push(item.id);persist();renderResearch();}});
    card.append(b);list.append(card);
  }
  $('resetResearchBtn').disabled=!saveData.progress.research.length;
  const codex=$('codexList');codex.replaceChildren();
  for(const t of Object.values(TOWER_TYPES)){
    const card=document.createElement('article');card.className='codex-card';
    const img=ASSET_PATHS['tower_'+t.key]?'./assets/kenney-td/'+ASSET_PATHS['tower_'+t.key]:'./assets/kenney-td/base_octagon.png';
    card.innerHTML='<img src="'+img+'" alt=""><div><h3>'+t.name+'</h3><p>Цена '+t.cost+' · Урон '+t.damage+' · Радиус '+t.range+'</p><p>Специализации: '+SPECIALIZATIONS[t.key].map(s=>s.name).join(' / ')+'</p></div>';codex.append(card);
  }
  const notes={normal:'Базовая пехота',fast:'Быстро прорывает слабые участки',tank:'Броня снижает обычный урон',flyer:'Неуязвим для наземных орудий',shield:'Восстанавливающийся энергетический щит',repair:'Лечит ближайшие вражеские единицы',boss:'Тяжёлый командир: глушит башни, ускоряется при 50% HP'};
  for(const e of Object.values(ENEMY_TYPES)){
    const card=document.createElement('article');card.className='codex-card';
    card.innerHTML='<img src="./assets/kenney-td/'+ASSET_PATHS['enemy_'+e.key]+'" alt=""><div><h3>'+e.name+'</h3><p>'+notes[e.key]+'</p><p>Базовое HP '+e.hp+' · Награда '+e.reward+'</p></div>';codex.append(card);
  }
}
function saveCheckpoint(){
  if(screen!=='game'||state.waveInProgress||state.gameOver||state.victory)return;
  saveData.progress.checkpoint=normalizeCheckpoint({
    levelIndex:state.levelIndex,waves:state.wavesCompleted,difficulty:state.difficulty,coins:state.coins,lives:state.lives,initialLives:state.initialLives,kills:state.kills,score:state.score,earned:state.earned,research:state.research,
    towers:state.towers.map(t=>({type:t.type,col:t.col,row:t.row,level:t.level,specialization:t.specialization,priority:t.priority})),
    drone:{x:state.drone?.x,y:state.drone?.y},abilities:state.abilities
  },saveData.progress.unlocked);
  persist();
}
function resumeCheckpoint(){
  const c=normalizeCheckpoint(saveData.progress.checkpoint,saveData.progress.unlocked);
  if(!c)return;
  resetGame(c.levelIndex);
  Object.assign(state,{difficulty:c.difficulty,waveIndex:c.waves,wavesCompleted:c.waves,coins:c.coins,lives:c.lives,initialLives:c.initialLives,kills:c.kills,score:c.score,earned:c.earned,research:c.research,abilities:{...c.abilities},towers:[]});
  state.drone.x=c.drone.x;state.drone.y=c.drone.y;
  for(const t of c.towers){
    const tower=makeTower(t.type,t.col,t.row);
    for(let i=1;i<t.level;i++)applyUpgrade(tower,i===3?t.specialization:null);
    tower.priority=t.priority;state.towers.push(tower);
  }
  $('difficultyLabel').textContent='Сложность: '+DIFFICULTIES[c.difficulty].name;
  setStatus('Контрольная точка восстановлена. Подготовь оборону к следующей волне.');updateHUD();saveCheckpoint();render();
}
function setSpeed(speed){
  if(!canPlay()||![1,2,3].includes(speed))return;
  state.speed=speed;updateBattleHUD();
}
function selectAim(mode){
  if(!canPlay()||(!Object.hasOwn(ABILITIES,mode)&&mode!=='drone'))return;
  if(mode!=='drone'&&state.abilities[mode]>0)return;
  state.aim=state.aim===mode?null:mode;state.selectedBuildType=null;state.selectedTowerId=null;state.selectedCell=null;
  setStatus(state.aim?(mode==='drone'?'Укажи новую точку для дрона.':'Укажи область применения: '+ABILITIES[mode].name+'.'):'Команда отменена.');
  updateHUD();
}
function executeAim(pos){
  if(!canPlay()||!state.aim)return;
  const mode=state.aim;state.aim=null;
  if(mode==='drone'){
    state.drone.dest={x:Math.min(945,Math.max(15,pos.x)),y:Math.min(585,Math.max(15,pos.y))};
    setStatus('Дрон направляется к позиции.');audio.fx('click');
  }else if(state.abilities[mode]<=0){
    const a=ABILITIES[mode];state.abilities[mode]=a.cooldown*(state.research.includes('support')?.8:1);
    state.pending.push({mode,x:pos.x,y:pos.y,time:a.delay});
    setStatus(a.name+' запрошен.');audio.fx('pulse');
  }
  updateHUD();
}
function updateAbilities(dt){
  for(const key of Object.keys(ABILITIES))state.abilities[key]=Math.max(0,state.abilities[key]-dt);
  for(const hit of state.pending){
    hit.time-=dt;if(hit.time>0||hit.done)continue;hit.done=true;
    const a=ABILITIES[hit.mode];
    for(const enemy of state.enemies){
      if(enemy.dead||distance(hit,enemy)>a.radius)continue;
      if(hit.mode==='emp'){enemy.shield=0;enemy.shieldDelay=5;enemy.specialTimer+=2;damageEnemy(enemy,a.damage,.22,3,.8);}
      else damageEnemy(enemy,a.damage,1,0,.7);
    }
    state.effects.push({kind:'ring',x:hit.x,y:hit.y,radius:a.radius,color:a.color,life:.65,maxLife:.65},
      {kind:'burst',x:hit.x,y:hit.y,radius:a.radius*.7,color:a.color,life:.6,maxLife:.6});audio.fx(hit.mode==='strike'?'shot':'pulse');
  }
  state.pending=state.pending.filter(h=>!h.done);
}
let previewKey='';
function updateBattleHUD(){
  const active=canPlay();
  $('battlePhase').textContent=state.waveInProgress?'БОЙ · ВОЛНА '+state.waveIndex:'ПОДГОТОВКА';
  for(const btn of document.querySelectorAll('.speed-btn')){
    const selected=Number(btn.dataset.speed)===state.speed;btn.classList.toggle('active',selected);btn.setAttribute('aria-pressed',String(selected));btn.disabled=!active;
  }
  const boss=state.enemies.find(e=>e.def.boss&&!e.dead);$('bossBox').classList.toggle('hidden',!boss);
  if(boss){$('bossHealth').value=Math.max(0,boss.hp/boss.maxHp*100);$('bossHealthText').textContent=Math.ceil(boss.hp)+' / '+boss.maxHp;}
  const remaining=state.spawnQueue.length+state.enemies.filter(e=>!e.dead).length;
  $('waveProgress').max=Math.max(1,state.waveTotal);$('waveProgress').value=state.waveInProgress?Math.max(0,state.waveTotal-remaining):state.waveTotal;
  $('waveRemaining').textContent=state.waveInProgress?'Осталось врагов: '+remaining+' / '+state.waveTotal:state.waveIndex<WAVES.length?'Состав следующей волны:':'Все волны завершены';
  const wIndex=state.waveInProgress?Math.max(0,state.waveIndex-1):state.waveIndex,key=state.levelIndex+':'+wIndex+':'+state.waveInProgress;
  if(key!==previewKey){
    previewKey=key;const wave=WAVES[wIndex], target=$('wavePreview');
    const counts={};if(wave)for(const g of wave.groups)counts[g.type]=(counts[g.type]||0)+g.count;
    target.innerHTML=Object.entries(counts).map(([type,count])=>'<span class="wave-chip" title="'+ENEMY_TYPES[type].name+'"><img src="./assets/kenney-td/'+ASSET_PATHS['enemy_'+type]+'" alt="'+ENEMY_TYPES[type].name+'">×'+count+'</span>').join('');
  }
  for(const key of ['strike','emp']){
    const b=$(key+'Btn'),timer=state.abilities[key]||0;
    b.disabled=!active||timer>0;b.classList.toggle('selected',state.aim===key);b.setAttribute('aria-pressed',String(state.aim===key));
    $(key+'Timer').textContent=timer>0?Math.ceil(timer)+' с':'Готов · '+(key==='strike'?'Q':'E');
  }
  $('droneBtn').disabled=!active;$('droneBtn').classList.toggle('selected',state.aim==='drone');
  $('droneStatus').textContent=state.drone?.dest?'В пути':'Переместить · R';
  $('aimHint').textContent=state.aim?(state.aim==='drone'?'Укажи позицию':'Укажи область удара'):'Q / E / R';
}

init();
