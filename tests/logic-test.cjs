const vm=require('vm'),fs=require('fs'),assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const fakeCtx=new Proxy({}, {get:(obj,key)=>obj[key]??(()=>{}),set:(obj,key,v)=>(obj[key]=v,true)});
class Element{
 constructor(id){this.id=id;this.textContent='';this.value='';this.children=[];this.classes=new Set();this.classList={toggle:(k,on)=>on?this.classes.add(k):this.classes.delete(k),add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),contains:k=>this.classes.has(k)};this.dataset={};this.isConnected=true;this.disabled=false;this.width=960;this.height=600;this.listeners={};this.inert=false;}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f)} setAttribute(k,v){this[k]=v} append(...c){this.children.push(...c)} replaceChildren(){this.children=[];}
 querySelector(k){return this[k]??(this[k]=new Element(k))}
 querySelectorAll(){return []} getContext(){return fakeCtx} closest(){return null} focus(){} getClientRects(){return [1]} remove(){} click(){for(let f of this.listeners.click||[])f({target:this})}
 getBoundingClientRect(){return {left:0,top:0,width:960,height:600}}
}
const ids={};for(const m of html.matchAll(/id="([^"]+)"/g))ids[m[1]]=new Element(m[1]);
const build=['cannon','frost','mortar','pulse','aa','rail'].map(type=>{const el=new Element(type);el.dataset.type=type;return el});
const storage=new Map();
const doc={getElementById:id=>ids[id]||null,querySelectorAll:s=>s==='.btn-build'?build:s==='.modal-panel'?['pause','settings','wave','result'].map(v=>ids[v+'Panel']):[],createElement:t=>new Element(t),addEventListener(){},activeElement:null,body:new Element('body'),hidden:false};
const sandbox={document:doc,window:{scrollTo(){},addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},Image:class{set src(v){this.onload()}},console,requestAnimationFrame:()=>{},setInterval:()=>1,clearInterval(){},setTimeout(){},Blob,URL};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(root,'visuals.js'),'utf8'),sandbox);vm.runInContext(fs.readFileSync(path.join(root,'game.js'),'utf8'),sandbox);
const run=x=>vm.runInContext(x,sandbox);
assert.equal(run('screen'),'menu');assert.equal(run('LEVELS.length'),5);
assert.equal(run('saveData.progress.unlocked'),1);
run('resetGame(1)');assert.equal(run('screen'),'menu');
run('resetGame(0)');assert.equal(run('state.coins'),175);
assert.equal(run('placeTower("cannon",3,3)'),true);assert.equal(run('state.coins'),125);
assert.equal(run('upgradeTower()'),true);assert.equal(run('state.coins'),92);
assert.equal(run('sellTower()'),true);assert.equal(run('state.coins'),145);
assert.equal(run('placeTower("frost",2,4)'),false);
run('placeTower("frost",1,2);placeTower("cannon",5,4);startWave();update(.1);pauseGame()');
const before=run('JSON.stringify(state)');run('for(let i=0;i<100;i++)update(.05)');
assert.equal(run('JSON.stringify(state)'),before);
run('openSettings("pause");saveData.settings.difficulty="hard";persist();closeSettings()');assert.equal(run('modal'),'pause');assert.equal(run('state.difficulty'),'normal');
run('resumeGame();for(let i=0;i<10000&&canPlay();i++) update(.025)');
assert.equal(run('modal'),'wave');console.log('First wave:',run('JSON.stringify({lives:state.lives,kills:state.kills,coins:state.coins})'));
for (const difficulty of ['easy','normal','hard']) {
const campaign=run(`(()=>{
const logs=[];saveData=defaults();saveData.settings.difficulty='${difficulty}';
for(let level=0;level<LEVELS.length;level++){
resetGame(level);if(state.levelIndex!==level) throw Error('Level not unlocked');
for(let w=0;w<WAVES.length;w++){
if(modal==='wave')hideOverlay();
const order=level===4?[4,6,8,2,1,5,9,10,3,7,0,11,12,13]:[2,4,0,3,6,1,5,7,8,9];
for(const idx of order){
const p=BUILD_PLOTS[idx];if(!p||getTowerAt(p.col,p.row))continue;
let type=idx===4||idx===12?'rail':idx===6||idx===9||idx===13?'aa':idx===3||idx===8?'frost':idx===5?'mortar':idx===7?'pulse':'cannon';
if(state.coins<TOWER_TYPES[type].cost)type='cannon';
if(state.coins>=TOWER_TYPES[type].cost)placeTower(type,p.col,p.row);
}
for(const tower of state.towers){state.selectedTowerId=tower.id;if(state.coins>=upgradeCost(tower))upgradeTower(0);}
startWave();for(let i=0;i<20000&&canPlay()&&state.waveInProgress;i++){
 if(i%40===0&&state.enemies.length){const target=state.enemies.filter(e=>!e.dead&&e.x>20&&e.x<940).sort((a,b)=>a.remainingPath-b.remainingPath)[0];
   if(target){for(const mode of ['strike','emp'])if(state.abilities[mode]<=0){selectAim(mode);executeAim(target);}state.drone.dest={x:Math.min(945,Math.max(15,target.x)),y:Math.min(585,Math.max(15,target.y))};}}
 update(.025);
}
logs.push({level:level+1,wave:w+1,lives:state.lives,coins:state.coins,kills:state.kills,victory:state.victory,modal});
if(state.gameOver)break;
}
if(!state.victory)break;
if(saveData.settings.difficulty==='hard'){
 for(const id of ['reserve','munitions','support','logistics']){
   const perk=RESEARCH.find(r=>r.id===id);
   if(!saveData.progress.research.includes(id)&&researchBalance()>=perk.cost)saveData.progress.research.push(id);
 }
 persist();
}
}
return JSON.stringify({logs,unlocked:saveData.progress.unlocked,victory:state.victory});
})()`);
const c=JSON.parse(campaign);console.log(difficulty, c.logs.filter(x=>x.victory||x.lives===0));assert.equal(c.unlocked,5);assert.equal(c.victory,true);
}
run('resetGame(0);state.lives=1;startWave();for(let i=0;i<10000&&canPlay();i++)update(.025)');
assert.equal(run('state.gameOver'),true);assert.equal(run('state.victory'),false);assert.equal(ids.nextLevelBtn.classes.has('hidden'),true);
run('resetGame(0)');assert.equal(run('state.kills'),0);
run('goMenu();exitGame()');assert.equal(run('screen'),'exit');assert.equal(run('audio.enabled'),false);
const saved=run('JSON.stringify(loadSave())');assert.equal(JSON.parse(saved).progress.unlocked,5);
// Дополнительные тесты: броня, воздушная цель, импульс, возврат монет.
run('resetGame(0);state.coins=1000;placeTower("pulse",1,2);spawnEnemy("normal");spawnEnemy("flyer");for(const e of state.enemies){e.x=state.towers[0].x+40;e.y=state.towers[0].y;}updateTowers(.1)');
assert.equal(run('state.enemies[0].slowFactor'),.48);
assert.equal(run('state.enemies[1].slowFactor'),1);
assert.equal(run('state.enemies[1].hp===state.enemies[1].maxHp'),true);
run('state.enemies=[];spawnEnemy("tank");damageEnemy(state.enemies[0],100)');
assert.equal(run('state.enemies[0].maxHp-state.enemies[0].hp'),78);
run('saveData.settings.music=12;saveData.settings.sound=83;persist()');
assert.equal(run('loadSave().settings.music'),12);assert.equal(run('loadSave().settings.sound'),83);
assert.equal(run('normalizeSave({settings:{music:999,sound:-12,difficulty:"unknown"}}).settings.music'),100);
assert.equal(run('normalizeSave({settings:{music:999,sound:-12,difficulty:"unknown"}}).settings.sound'),0);
run('resetGame(0);state.coins=1000;placeTower("rail",3,3);upgradeTower();upgradeTower();upgradeTower(1)');
assert.equal(run('getSelectedTower().specialization'),1);assert.equal(run('getSelectedTower().level'),4);
assert.ok(run('getSelectedTower().fireRate')>.5);
run('getSelectedTower().priority="strong";saveCheckpoint();goMenu();resumeCheckpoint()');
assert.equal(run('state.towers[0].priority'),'strong');assert.equal(run('state.towers[0].specialization'),1);
run('state.enemies=[];spawnEnemy("shield");damageEnemy(state.enemies[0],20)');assert.ok(run('state.enemies[0].shield<state.enemies[0].maxShield'));assert.equal(run('state.enemies[0].hp'),run('state.enemies[0].maxHp'));
run('selectAim("emp");executeAim(state.enemies[0]);updateAbilities(.2)');assert.equal(run('state.enemies[0].shield'),0);assert.ok(run('state.abilities.emp')>0);
run('resetGame(4);spawnEnemy("normal",0);spawnEnemy("normal",1)');assert.notEqual(run('state.enemies[0].y'),run('state.enemies[1].y'));
console.log('Все тесты логики пройдены.');
