// Отрисовка новой версии: оригинальные спрайты Kenney из архива пользователя.
// Статический фон карты кешируется, а динамические объекты рисуются отдельно.
let battlefieldCache=new WeakMap();
function invalidateBattlefieldCache(){battlefieldCache=new WeakMap();}
function seeded(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function circle(g,x,y,r,fill,stroke=null,width=1){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
}
function shadow(g,x,y,w,h,alpha=.27){
  g.fillStyle='rgba(20,29,25,'+alpha+')';g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();
}
function roadLine(g,route){g.beginPath();g.moveTo(route[0].x,route[0].y);for(const p of route.slice(1))g.lineTo(p.x,p.y);}
function drawGate(g,x,y,entry){
  g.save();g.translate(x,y);
  g.fillStyle='#182a24';g.fillRect(-21,-37,42,74);
  g.fillStyle='#62736b';g.fillRect(-17,-34,34,14);g.fillRect(-17,20,34,14);
  g.fillStyle='#a5b0a3';g.fillRect(-17,-34,34,3);g.fillRect(-17,20,34,3);
  g.fillStyle=entry?'#dca36e':'#8de1a6';g.fillRect(-12,-19,4,38);g.fillRect(8,-19,4,38);
  g.fillStyle='#19241e';g.fillRect(-15,-12,30,24);
  g.fillStyle=entry?'#ffbf6f':'#a7f1a9';g.font='bold 11px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(entry?'››':'◆',0,0);
  g.restore();
}
function paintMap(g,level){
  const rand=seeded(9921+LEVELS.indexOf(level)*137);
  const ground=level.terrain==='sand'?'#9d8760':level.terrain==='stone'?'#657b79':'#5f9469';
  g.fillStyle=ground;g.fillRect(0,0,BASE_WIDTH,BASE_HEIGHT);
  // Мягкая текстура оригинальных тайлов вместо яркой шахматной сетки.
  for(let row=0;row<ROWS;row++)for(let col=0;col<COLS;col++){
    const {x,y}=cellToCenter(col,row);
    g.save();g.globalAlpha=.5;
    drawSprite(level.terrain||'tile',x,y,60,60,ground,'rect',g);g.restore();
    g.fillStyle=rand()>.5?'#162b2211':'#ffffff09';g.fillRect(x-30,y-30,60,60);
  }
  g.fillStyle=level.tint;g.globalAlpha=.22;g.fillRect(0,0,BASE_WIDTH,BASE_HEIGHT);g.globalAlpha=1;
  // Плавно скруглённая дорога: тень, бортик, полотно, осевая.
  g.lineCap='round';g.lineJoin='round';
  for(const [w,color] of [[58,'#283d3355'],[53,'#544f3f'],[49,level.pathColor],[42,'#e1d6b12a']]){
    for(const route of level.routes){roadLine(g,route);g.strokeStyle=color;g.lineWidth=w;g.stroke();}
  }
  for(const route of level.routes){
    roadLine(g,route);g.setLineDash([12,17]);g.strokeStyle='#e7e8d260';g.lineWidth=1.6;g.stroke();g.setLineDash([]);
    for(let i=1;i<route.length;i++){
      const a=route[i-1],b=route[i],dist=Math.hypot(b.x-a.x,b.y-a.y);
      if(dist<95)continue;
      for(let d=65;d<dist-30;d+=120){
        const t=d/dist,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
        if(x<18||x>BASE_WIDTH-18)continue;
        g.save();g.translate(x,y);g.rotate(Math.atan2(b.y-a.y,b.x-a.x));g.strokeStyle='#f9ebce75';g.lineWidth=2;
        g.beginPath();g.moveTo(-5,-6);g.lineTo(3,0);g.lineTo(-5,6);g.stroke();g.restore();
      }
    }
  }
  const plots=new Set(level.plots.map(p=>p.col+','+p.row));
  // Декор только на клетках вне маршрутов и площадок. Сохраняет читаемость карты.
  for(let row=0;row<ROWS;row++)for(let col=0;col<COLS;col++){
    if(level.pathCells.has(col+','+row)||plots.has(col+','+row)||rand()>.43)continue;
    const c=cellToCenter(col,row),x=c.x+(rand()-.5)*18,y=c.y+(rand()-.5)*18;
    const asset=level.terrain==='sand'||level.terrain==='stone'?(rand()>.4?'rocks':'rock'):(rand()>.6?'tree':rand()>.45?'bush':'grass');
    const size=asset==='tree'?34+rand()*12:17+rand()*15;
    shadow(g,x+3,y+8,size*.43,size*.24);
    g.save();g.translate(x,y);g.rotate(rand()*Math.PI*2);g.globalAlpha=.83;
    drawSprite(asset,0,0,size,size,ground,'circle',g);g.restore();
  }
  for(const p of level.plots){
    const c=cellToCenter(p.col,p.row),x=c.x,y=c.y;
    shadow(g,x+2,y+5,28,21,.36);
    g.fillStyle='#233a30';g.fillRect(x-25,y-24,50,48);
    g.fillStyle='#63776a';g.fillRect(x-23,y-23,46,46);
    g.fillStyle='#434f45';g.fillRect(x-17,y-17,34,34);
    g.strokeStyle='#c9d7bb88';g.lineWidth=1.5;g.strokeRect(x-21,y-20,42,40);
    for(const a of [-1,1])for(const b of [-1,1])circle(g,x+a*20,y+b*19,2,'#b2c1a6');
    circle(g,x,y,12,'#293b31','#a8d1a291',1.5);
    g.strokeStyle='#d2e7c7';g.lineWidth=2;g.beginPath();g.moveTo(x-5,y);g.lineTo(x+5,y);g.moveTo(x,y-5);g.lineTo(x,y+5);g.stroke();
  }
  for(const route of level.routes)drawGate(g,5,route[0].y,true);
  drawGate(g,BASE_WIDTH-5,level.points.at(-1).y,false);
  g.strokeStyle='#203b3166';g.lineWidth=6;g.strokeRect(0,0,BASE_WIDTH,BASE_HEIGHT);
}
function getBattlefield(level){
  let sheet=battlefieldCache.get(level);
  if(!sheet){
    sheet=document.createElement('canvas');sheet.width=BASE_WIDTH;sheet.height=BASE_HEIGHT;
    paintMap(sheet.getContext('2d'),level);battlefieldCache.set(level,sheet);
  }
  return sheet;
}
function paintTower(g,t,selected=false){
  g.save();g.translate(t.x,t.y);
  if(selected){circle(g,0,0,t.range,'#e0ffce13','#d8ffd5aa',1.4);circle(g,0,0,30,null,'#f9d879',2);}
  shadow(g,4,8,27,19,.4);
  drawSprite('towerBase',0,0,51,51,'#617d74','rect',g);
  if(t.type==='pulse'){
    circle(g,0,0,18,'#2c403e','#82ede2',2);
    circle(g,0,0,12,'#467874','#a7fff5',2);
    circle(g,0,0,5,'#c7fff8');
    for(let i=0;i<4;i++){const a=i*Math.PI/2;circle(g,Math.cos(a)*15,Math.sin(a)*15,2,'#c9ffff');}
  }else{
    // Оригинальные орудия направлены вверх: +90° приводит их к направлению выстрела.
    g.save();g.rotate(t.angle+Math.PI/2);g.translate(0,(t.recoil||0)*5);
    drawSprite('tower_'+t.type,0,-1,t.type==='rail'?36:39,t.type==='rail'?49:43,t.def.barrelColor,'rect',g);g.restore();
  }
  if(t.level>1){
    const width=t.level*7;
    for(let i=0;i<t.level;i++)g.fillStyle=t.level===4?'#f0c269':'#cee7c4',g.fillRect(-width/2+i*7,24,5,3);
  }
  if(t.jam>0){circle(g,0,0,27,'#ed854f22','#f7a16b',2);g.font='bold 13px sans-serif';g.textAlign='center';g.fillStyle='#ffd2a3';g.fillText('!',0,-25);}
  g.restore();
}
function paintDrone(g,d){
  if(!d)return;
  g.save();g.translate(d.x,d.y);
  const bob=Math.sin(state.simTime*4)*2;
  shadow(g,4,12,22,10,.4);
  if(state.aim==='drone'){circle(g,0,0,d.range,'#9bffe313','#a8ead2',1.5);}
  g.save();g.translate(0,bob-6);g.rotate(d.angle);
  drawSprite('drone',0,0,38,27,'#91d5b9','rect',g);g.restore();
  g.fillStyle='#d4ffde';g.font='bold 10px sans-serif';g.textAlign='center';g.fillText('ДРОН',0,25);
  g.restore();
  if(d.dest){g.save();g.setLineDash([5,6]);g.strokeStyle='#bcffcf88';g.beginPath();g.moveTo(d.x,d.y);g.lineTo(d.dest.x,d.dest.y);g.stroke();g.setLineDash([]);circle(g,d.dest.x,d.dest.y,9,null,'#c8ffdc',2);g.restore();}
}
function paintEnemy(g,e){
  g.save();g.translate(e.x,e.y);
  const air=e.def.air, boss=e.def.boss, size=boss?52:e.type==='tank'?37:air?38:29;
  shadow(g,air?9:3,air?12:5,size*.45,size*.29,air?.24:.36);
  if(e.slowTime)circle(g,0,0,e.radius+6,'#a5eaff25','#afe9ffb0',1.5);
  if(e.shield>0)circle(g,0,0,e.radius+7,'#75e4ff1b','#8feeff',2);
  g.save();const up=!['flyer','tank','boss'].includes(e.type);
  g.translate(0,air?-7:0);g.rotate(e.angle+(up?Math.PI/2:0));
  if(e.hitFlash>0&&!saveData.settings.reducedEffects)g.filter='brightness(1.7)';
  drawSprite('enemy_'+e.type,0,0,size,size,e.def.color,'circle',g);g.restore();
  if(e.def.healer){g.strokeStyle='#93ffd1';g.lineWidth=2;g.beginPath();g.moveTo(-4,-e.radius-7);g.lineTo(4,-e.radius-7);g.moveTo(0,-e.radius-11);g.lineTo(0,-e.radius-3);g.stroke();}
  const width=boss?55:33,by=-e.radius-10,ratio=Math.max(0,e.hp/e.maxHp);
  g.fillStyle='#16231ed9';g.fillRect(-width/2,by,width,5);
  g.fillStyle=ratio>.5?'#a1eb8c':ratio>.22?'#f5cb6d':'#fa876e';g.fillRect(-width/2+1,by+1,(width-2)*ratio,3);
  if(e.maxShield){g.fillStyle='#1b3240';g.fillRect(-width/2,by-4,width,3);g.fillStyle='#7edff5';g.fillRect(-width/2,by-4,width*e.shield/e.maxShield,3);}
  g.restore();
}
function paintAim(g){
  for(const h of state.pending){const a=ABILITIES[h.mode];g.save();g.setLineDash([8,6]);circle(g,h.x,h.y,a.radius,a.color+'18',a.color,2);g.setLineDash([]);g.restore();}
  if(!state.aim||!state.aimPos)return;
  const a=ABILITIES[state.aim],p=state.aimPos,r=a?.radius||20;
  g.save();g.setLineDash([7,5]);circle(g,p.x,p.y,r,'#ffeeaa1c','#ffe59d',2);g.setLineDash([]);
  g.strokeStyle='#fff0bb';g.beginPath();g.moveTo(p.x-12,p.y);g.lineTo(p.x+12,p.y);g.moveTo(p.x,p.y-12);g.lineTo(p.x,p.y+12);g.stroke();g.restore();
}
function paintEffects(g){
  const reduced=saveData.settings.reducedEffects;
  for(const fx of state.effects){
    const t=Math.max(0,fx.life/fx.maxLife);g.save();g.globalAlpha=t;
    if(fx.kind==='text'){
      g.font='bold 14px sans-serif';g.textAlign='center';g.lineWidth=3;g.strokeStyle='#1b2b20';g.strokeText(fx.text,fx.x,fx.y-(1-t)*28);
      g.fillStyle=fx.color;g.fillText(fx.text,fx.x,fx.y-(1-t)*28);
    }else if(fx.kind==='beam'){
      g.lineWidth=7*t;g.strokeStyle='#6fcce0';g.beginPath();g.moveTo(fx.x,fx.y);g.lineTo(fx.x2,fx.y2);g.stroke();
      g.lineWidth=2;g.strokeStyle=fx.color;g.stroke();
    }else if(fx.kind==='ring')circle(g,fx.x,fx.y,fx.radius*(.25+.75*(1-t)),null,fx.color,Math.max(1,4*t));
    else if(fx.kind==='flash'&&!reduced){circle(g,fx.x,fx.y,4+7*(1-t),'#ffdf84');circle(g,fx.x,fx.y,3,'#fff5cf');}
    else if(fx.kind==='burst'){
      circle(g,fx.x,fx.y,fx.radius*(.4+.6*(1-t)),null,fx.color,3*t+1);
      if(!reduced)for(let i=0;i<8;i++){const a=i*Math.PI/4,dist=fx.radius*(.15+.9*(1-t));circle(g,fx.x+Math.cos(a)*dist,fx.y+Math.sin(a)*dist,2.5*t,fx.color);}
    }
    g.restore();
  }
}
