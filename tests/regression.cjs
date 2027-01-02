// Run from the project root with node tests/regression.cjs.
// Exercise the actual game bundle with synthetic DOM and local multiplayer.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const {BroadcastChannel} = require("node:worker_threads");
const source = fs.readFileSync("index.html","utf8").split("/*ELDORIA_BUNDLE_START*/")[1].split("// === boot ===")[0];
const script = new vm.Script(source, {filename:"eldoria.js"});
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
async function until(test, label) {
  for(let count=0;count<120;count++) {
    if(test()) return;
    await sleep(15);
  }
  throw Error(label);
}
function element() {
  return {classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},dataset:{},setAttribute(){},focus(){},
    querySelectorAll(){return []},querySelector(){return null},addEventListener(){},innerHTML:""};
}
function gameContext() {
  const storage = new Map(), listeners = {};
  const modal = element();
  const nodes={"[data-trade-note]": element(), "[data-stock]":element()};
  modal.querySelector=k=>nodes[k] || null;
  const noop = ()=>{};
  const ctx = new Proxy({},{get:(o,k)=>o[k] || noop});
  const canvas = ()=>({...element(),getContext:()=>ctx});
  const env = {
    console, setInterval, clearInterval, setTimeout, clearTimeout, performance, URLSearchParams,
    BroadcastChannel, TextEncoder, TextDecoder, atob, btoa,
    navigator:{},location:{hostname:"localhost",search:"?net=local",protocol:"http:"},
    document:{getElementById:id=>id==="modal-root"?modal:null, createElement:k=>k==="canvas"?canvas():element(),
      querySelectorAll:()=>[],querySelector:()=>null, documentElement:element(),body:element(),addEventListener:noop},
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    addEventListener:(key,fn)=>{(listeners[key] ||= []).push(fn)}
  };
  env.window=env;
  script.runInNewContext(env);
  const game=new env.EldoriaGame(canvas(),env.ELDORIA_ASSETS);
  game.canvas.focus=noop;
  game.audio=new Proxy({},{get:()=>noop});
  game.input.aimKeys=()=>game.heroes[game.activeIdx]?.aimTime>0;
  game.input.bind(null,()=>game.state,()=>game.coopEnabled);
  const key=(code,down=true)=>listeners[down?"keydown":"keyup"].forEach(fn=>fn({code,preventDefault:noop}));
  return {g:game,w:env,key,modal};
}

function start(floor=1) {
  const context=gameContext();
  context.g.startNewRun();
  context.g.loadFloor(floor);
  return context;
}
const ids = (g,n)=> Array.from(g.getHeroBag(n),it=>it.uid);
function buttonsAndRoom(){
  const {g,key}=start(3);
  const h=g.heroes[0];
  h.rage=100;
  key("KeyE"); assert(g.input.justPressed("confirm")); assert(!g.input.justPressed("sup"));
  g.update(.016);key("KeyE",false);g.input.endFrame();
  assert.equal(h.rage,100); assert.equal(h.dragonTimer,0);
  key("KeyP");g.update(.016);key("KeyP",false);g.input.endFrame();
  assert(h.dragonTimer>0);
  const {g:t,key:k}=start(3);
  const a=t.heroes[0];
  t.roomScene.enter("s1_catacomb",{});
  const y=a.y;
  k("KeyW"); t.update(.02);
  assert(a.y<y && a.roomAim[1]===-1);
  assert(a.inStrike(t,{x:a.x,y:a.y-48},55,22,12));
  assert(!a.inStrike(t,{x:a.x,y:a.y+48},55,22,12));
  const ob=t.roomScene.def.obstacles[0];
  assert(!t.roomScene.clearPath(ob.x-12,ob.y+8,ob.x+ob.w+12,ob.y+8));
  t.spawnHeroProjectile({owner:a,x:a.x+12,y:a.y,vx:300,vy:0,life:1,z:18,dmg:20});
  const shot=t.heroProjectiles.at(-1);
  assert(shot.vy===-300 && shot.vx===0 && shot.y<a.y);
  k("KeyD");t.update(.02);
  assert(Math.abs(a.roomAim[0]-Math.SQRT1_2)<1e-5);
  const target=t.roomScene.enemies[0];
  target.x=a.x+28;target.y=a.y-28;
  const hp=target.hp;
  k("KeyJ");t.update(.02);k("KeyJ",false);k("KeyW",false);k("KeyD",false);
  for(let i=0;i<16;i++){ t.input.endFrame();t.update(.02); }
  assert(target.hp<hp,"diagonal strike");
  console.log("OK | E e P, movimento diagonal, combate, obstáculos e projéteis");
}
function equipment(){
  const {g,w,modal}=start(26);
  const sys=w.ItemSystem, h=g.heroes[0];
  const it=sys.createItemInstance("helm_ferro",2);
  h.bag.push(it);
  g.modals.open("equip");g.modals.inspectUid=it.uid;g.modals.render();
  assert.match(modal.innerHTML,/↑ \+1,45%/);
  assert.match(modal.innerHTML,/2,7%/);
  const plan=sys.equipPlan(h,it);
  assert(!sys.equipBagItem(h,h.bag,h.bag.length-1,plan.index,"outdated"));
  assert(sys.equipBagItem(h,h.bag,h.bag.length-1,plan.index,plan.old.uid));
  g.modals.inspectUid=plan.old.uid;g.modals.render();
  assert.match(modal.innerHTML,/↓ -1,45%/);
  g.modals.close();g.gold=5000;g.tavernUnlockedThisSector=true;
  g._setState("TAVERN");
  const price=sys.getUpgradeCost(it);
  for(let i=0;i<2;i++)g.requestTrade("forge",{uid:it.uid,level:2});
  assert.equal(it.upgradeLevel,3);assert.equal(g.gold,5000-price);
  console.log("OK | comparação, troca com item antigo, forja e custo único");
}
function collapse(){
  const {g,key}=start(26),h=g.heroes[0],ev=g.collapseEvent;
  g.heroes[1].hidden=true;h.invuln=999;key("KeyD");
  assert(ev.active);
  for(let f=0;f<4900&&g.floor===26;f++){
    const wall=ev.obstacles.find(p=>p.kind==="gate"&&p.x+p.w+13>h.x);
    key("KeyS",!!(wall&&wall.y<210&&h.y<238));key("KeyW",!!(wall&&wall.y>210&&h.y>179));
    key("Space",ev.obstacles.some(p=>p.kind!=="gate"&&p.x>h.x&&p.x<h.x+28));
    g.update(.04);g.input.endFrame();
    if(g.floor===26&&g.stairsOpen)assert(g.floorCfg.stairsX<g.floorCfg.worldLen-24);
  }
  assert(!ev.active && ev.passages===3 && ev.elapsed>=180);
  assert.equal(g.floor,27);
  console.log("OK | desmoronamento de 180 s, travessias, saltos e passagem ao andar 27 com WASD");
}
function anomalies(){
  const {g}=start(10);
  const h=g.heroes[0];
  const wave=Array.from({length:4},(_,i)=>g.spawnEnemy("anomalyBoss",220+i*45,210));
  assert.deepEqual(wave.map(b=>b.anomalyNo),[1,2,3,4]);
  g.damageEnemy(wave[1],120,h,{});
  assert(wave[1].hp<wave[1].maxHp && wave[0].hp===wave[0].maxHp);
  for(const b of wave)g.killEnemy(b,h);
  assert.equal(h.anomalyHistory.length,4);
  const pos=h.bag.findIndex(it=>it.source==="anomaly");
  assert(pos>=0 && g.transferBagItem(0,pos,1).ok);
  const {g:t}=gameContext();t.loadSavedRun(g._buildSaveDataObject());
  const restored=t.heroes[0];
  assert.equal(restored.anomalyHistory.length,4);
  for(let i=0;i<4;i++) t.killEnemy(t.spawnEnemy("anomalyBoss",235,204),restored);
  assert.equal(new Set(restored.anomalyHistory).size,8);
  const prev=restored.skills.points, count=restored.bag.length;
  t.killEnemy(t.spawnEnemy("anomalyBoss",235,204),restored);
  assert.equal(restored.bag.length,count);assert.equal(restored.skills.points,prev+1);
  console.log("OK | quatro vidas, oito relíquias únicas, transferência, salvamento e coleção completa");
}
function bosses(){
  for(const floor of [10,20]){
    const {g}=start(floor);
    const boss=g.spawnEnemy(floor===10?"boss":"baronBoss",280,192);
    g.heroes[1].hidden=true;
    const h=g.heroes[0];
    h.invuln=0;h.stats.dodgePct=0;h.x=180;h.y=200;
    boss.hp-=100;boss.castCd=0;
    const hp=h.hp, enemyHp=boss.hp;
    boss.update(.01,g);
    assert.equal(boss.guardianZones[0].kind,floor===10?"ash":"tithe");
    assert(g.buildOnlineSnapshot([]).e.some(e=>e.gz?.length));
    boss._tickGuardian(.88,g);assert.equal(h.hp,hp);
    boss._tickGuardian(.50,g);assert(h.hp<hp);
    if(floor===20) assert(boss.hp>enemyHp);
    h.invuln=0;boss.phase=2;boss._castGuardian(g,h);
    assert.equal(boss.guardianZones.length,2);
    assert.equal(boss.guardianZones[0].kind,floor===10?"crown":"blade");
    const after=h.hp;
    if(floor===10){h.x=boss.x;h.y=boss.y;}else h.z=32;
    boss._tickGuardian(1.2,g);assert.equal(h.hp,after);
    boss._tickGuardian(.9,g);assert.equal(boss.guardianZones.length,0);
    if(floor===10)assert(h.hp<after);else assert.equal(h.hp,after);
  }
  console.log("OK | Malakor e Barão, avisos, dano, drenagem, esquiva e segunda fase");
}

function heroRoster() {
  const {g,w,key}=gameContext();w.RosterV7.unlock("emilia");
  for(const id of ["dravok","kirk","nayel","dravok2","irk","kingdra","thalion","tyler","noctoris","alien","rendall","emilia"]){
    g.selectedHeroId=id;g.startNewRun();g.loadFloor(3);g.roomScene.enter("s1_catacomb",{});
    const h=g.heroes[0],sys=w.ItemSystem,seen=new Set();
    assert.equal(h.id,id);
    for(let n=0;n<8;n++){
      const item=sys.rollAnomalyArtifact(id,seen);
      assert(item && sys.equipPlan(h,item),id+" reward "+n);
      seen.add(item.templateId);
    }
    assert.equal(seen.size,8);assert(!sys.rollAnomalyArtifact(id,seen));
    h.invuln=100;
    for(const code of ["KeyJ","KeyU","KeyI","KeyO","KeyP","KeyQ"]){
      h.rage=100;h.energy=h.stats.maxMana;
      key("KeyW");key(code);g.update(.016);key("KeyW",false);key(code,false);
      for(let n=0;n<38;n++){g.input.endFrame();g.update(.025);}
      assert(Number.isFinite(h.x) && Number.isFinite(h.y) && g.roomScene.isWalkable(h.x,h.y,2),id+" "+code);
    }
    g.roomScene.active=false;
  }
  console.log("OK | doze heróis em sala e 96 relíquias compatíveis");
}

function mapsAndSettings(){
  const {g,w,key,modal}=start(21);
  const player=g.heroes[0];
  g.modals.open("account");assert.match(modal.innerHTML,/my-phrase/);g.modals.close();
  g.applyAccountState({phrase:{at:1,line:"Avancem comigo!"}});
  assert.equal(g.exportAccountState().phrase.line,"Avancem comigo!");
  key("KeyG");g.update(.01);key("KeyG",false);g.input.endFrame();assert.equal(player.banterText,"Avancem comigo!");
  key("KeyT");g.update(.01);key("KeyT",false);g.input.endFrame();assert(!g.modals.isOpen()&&!player.outing);g.loadFloor(27);assert(!g.tavernDoor());
  g.loadFloor(25);g.tavernUnlockedThisSector=g.stairsOpen=true;
  Object.assign(player,g.tavernDoor());g.enterTavern();g.update(5.3);g.annexMenu();
  assert.equal(g.modals.openType,"tavern");assert.match(modal.innerHTML,/Sala do mestre/);g.modals.close();
  for(const kind of ["practice","trial","storm","master"]){
    g.requestVisit(kind);assert.equal(player.outing.kind,kind);
    const x=player.outing.x;
    key("KeyD");g.update(.02);key("KeyD",false);g.input.endFrame();
    assert(player.outing.x>x);g.requestVisit("leave");assert(!player.hidden);
  }
  g.netCoop.roomCode="ABC123";assert(!g.netCoop.getShareText().includes("github.io"));
  const rooms=new Set(Object.values(w.ROOM_DEFS_V11));
  assert.equal(rooms.size,7);
  for(const def of rooms){
    g.roomScene.enter(def.id,{});
    const room=g.roomScene, p=room.entryPos;
    const cells=new Set(),queue=[[Math.round(p.x),Math.round(p.y)]];
    for(let i=0;i<queue.length;i++){
      const [x,y]=queue[i];
      for(const [a,b] of [[x-12,y],[x+12,y],[x,y-12],[x,y+12]]){
        const k=b*3000+a;
        if(!cells.has(k)&&room.isWalkable(a,b,10)){cells.add(k);queue.push([a,b]);}
      }
    }
    for(const q of [def.exitGate,...def.objectives,...def.hidingSpots,...def.enemies,def.terminal].filter(Boolean)){
      assert(queue.some(([x,y])=>Math.hypot(q.x-x,q.y-y)<30),def.id+" "+(q.id||q.type));
    }
  }
  console.log("OK | G por conta, convite local, acesso à taverna, deslocamento e caminhos nos sete mapas");
}

function expansion(){
  for(const id of ["dravok","kirk","nayel","dravok2","irk","kingdra","thalion","tyler","noctoris","alien","rendall"]){
    const {g,w,modal}=gameContext();g.selectedHeroId=id;g.startNewRun();
    const h=g.heroes[0],ss=w.SkillSystem;
    h.skills.points=100;
    const branch=ss.PERSONAL_NODES.filter(n=>n.hero===id);
    assert.equal(branch.length,15);
    assert(!ss.canUnlockNode(h,branch[4].id).ok);assert(!ss.canUnlockNode(h,ss.PERSONAL_NODES.find(n=>n.hero!==id).id).ok);
    g.modals.open("skills");assert(modal.innerHTML.includes(branch[4].name));g.modals.close();
    const before=h.stats.atk;
    for(const n of branch)assert(ss.unlockNode(h,n.id,[]).ok,id+" "+n.name);
    assert(h.stats.atk>before);
    const foe=g.spawnEnemy("skeleton",h.x+38,h.y);
    foe.hp=foe.maxHp=50000;
    for(let i=0;i<9;i++)g.damageEnemy(foe,10,h,{});
    assert(foe.hp<50000);
    for(const element of ["tide","bloom","void"]){
      g.unlockedElements.push(element);
      for(let tier=1;tier<=5;tier++)assert(ss.unlockNode(h,"el_"+element+"_"+tier,g.unlockedElements).ok);
      h.skills.activeElement=element;h.elemSpellCd=0;h.state="idle";h.energy=h.stats.maxMana;
      h.resetSkillRepeats();assert(h.tryElementalSpell(g),id+" "+element+" "+h.canAct());assert(Number.isFinite(foe.hp));
    }
  }
  const {g,w,modal}=start(21),h=g.heroes[0],partner=g.heroes[1],sys=w.ItemSystem;
  h.skills.points=20;
  const item=sys.createItemInstance("helm_ferro",4),ref=sys.createItemInstance("helm_ferro",1);
  h.bag.push(ref,item);
  g.modals.open("equip");g.modals.inspectUid=item.uid;g.modals.pinnedUid=ref.uid;g.modals.render();
  assert.match(modal.innerHTML,/Comparação fixa/);assert.match(modal.innerHTML,/Fixo/);g.modals.close();
  g.preference(0,{kind:"swap",value:"armorPct",auto:true});
  assert(sys.tryAutoEquip(h,h.bag,item));assert.equal(h.equip.helmet.uid,item.uid);assert(!sys.tryAutoEquip(h,h.bag,ref));
  g.specialCoins=5;const before=g.gold;
  g._setState("TAVERN");
  for(let i=0;i<4;i++)g.visit(h,"learn","power");
  assert.equal(h.skills.master.power,3);assert.equal(g.specialCoins,2);assert.equal(g.gold,before);
  for(const kind of ["azure","ember","jade","mist"]){g.visit(h,"brew",kind);assert.equal(h.bag.at(-1).consumableKind,kind);g.drink(h,h.bag,h.bag.length-1);}
  assert.equal(g.gold,before-140);
  g._setState("PLAYING");
  g.roomScene.enter("s3_frost_manor",{});
  const boss=g.roomScene.enemies.find(e=>e.type==="condemnedBoss");
  assert(boss.firstJudgment&&g.roomScene.isWalkable(boss.x,boss.y));
  assert(g.roomScene.entryPos.y>1000);
  boss.introTimer=0;boss.chainCd=0;h.hidingInAlcove=true;h.hidingSpotId=301;
  boss.update(.1,g);assert(h.hidingInAlcove);boss.update(1.4,g);assert(!h.hidingInAlcove);
  g.roomScene.active=false;g._setState("PLAYING");g.loadFloor(22);
  for(let i=0;i<8;i++)g.killEnemy(g.spawnEnemy("anomalyBoss",235,220),partner);
  assert.equal(g.specialCoins,2);assert.equal(g.purse(partner).specialCoins,5);
  g.floor=11;g.killEnemy(g.spawnEnemy("anomalyBoss",235,220),partner);
  assert(g.purse(partner).specialCoins>5);
  console.log("OK | 165 técnicas, três elementos, comparação fixa e automática, quatro elixires, Condenado e moedas por setor");
}
function ultimates(){
  const {g,w}=gameContext();g.selectedHeroId="kingdra";g.selectedPartnerId="kirk";g.startNewRun();
  const [k,r]=g.heroes;
  g.killEnemy(g.spawnEnemy("guardBoss",205,198),r);
  assert(!k.skills.forms?.length);
  g.killEnemy(g.spawnEnemy("guardBoss",205,198),k);
  g.killEnemy(g.spawnEnemy("guardBoss",205,198),k);
  assert.equal(k.skills.forms.length,1);
  k.rage=100;assert(k.trySuper(g));assert.equal(k.skills.activeForm,"guardBoss");
  g.loadFloor(2);assert.equal(k.dopplerMorphType,"guardBoss");
  k.curseHeadless=true;k.curseHalfBody=true;
  const data=g._buildSaveDataObject();const {g:restored}=gameContext();restored.loadSavedRun(data);
  assert.equal(restored.heroes[0].dopplerMorphType,"guardBoss");assert(restored.heroes[0].curseHeadless);
  k._handleDeath(30,g,{});assert(!k.skills.activeForm&&!k.curseHalfBody&&!k.curseHeadless);assert.equal(k.skills.forms.length,1);
  r.rage=100;r.equip.orbs.fill(null);r.state="idle";r.isAI=false;
  assert(r.trySuper(g));assert.equal(r.assassin,30);
  const target=g.spawnEnemy("skeleton",r.x+90,r.y);target.facing=-1;
  for(let i=0;i<4;i++){r.state="idle";r.attackCooldown=0;assert(r.tryAttack(g));assert.equal(r.attackCooldown,.5);}
  assert(r.x>target.x&&r.facing===-1);
  const balance=g.purse(r).gold;
  g.withPayer(r,()=>g.addGold(20,{kill:r}));
  assert.equal(g.purse(r).gold,balance+30);
  console.log("OK | último golpe, transformação persistente, morte, maldições, teleporte e ouro do Kirk");
}

async function online(){
  const {g:host,w}=start(26), {g:guest,key}=gameContext();
  host.gold=5000;
  const a=host.netCoop,b=guest.netCoop;
  await a.createRoom({isPublic:false});
  await until(()=>a.status==="playing","host ready");
  async function join(client){
    await client.netCoop.joinRoom(a.roomCode);
    await until(()=>client.netCoop.status==="playing","guest ready");
    a.tick(.1);
    await until(()=>client.floor===host.floor && client.heroes.length===host.heroes.length,"guest state");
  }
  async function sync(test,label) {
    await until(test,"host "+label);
    a.tick(.1);
    await until(()=>JSON.stringify(ids(host,1))===JSON.stringify(ids(guest,1))&&
      guest.heroes.every((h,i)=>i===1||!h.bag.length&&!Object.values(h.equip).flat().some(Boolean))&&
      host.purse(host.heroes[1]).gold===guest.gold,"guest "+label);
  }
  await join(guest);
  assert.equal(guest.activeIdx,1);
  host.purse(host.heroes[1]).gold=5000;
  assert.equal(host.gold,5000);
  host.collapseEvent.update(.05,host);a.tick(.1);
  await until(()=>guest.collapseEvent.obstacles.length>0,"obstacles");
  assert.equal(guest.collapseEvent.obstacles[0].kind,host.collapseEvent.obstacles[0].kind);
  assert(!guest.hasTavernAccess());guest.requestVisit("hall");assert(!host.heroes[1].outing);
  host.collapseEvent.active=false;host.floorCfg.stairsX=640;host.stairsOpen=true;
  assert(!host.tavernDoor(),"a fuga não permite visitar a taverna");
  host.loadFloor(25);host.tavernUnlockedThisSector=host.stairsOpen=true;
  Object.assign(host.heroes[1],host.tavernDoor(host.heroes[1]));
  a.tick(.1);await until(()=>guest.stairsOpen,"término da fuga");
  guest.requestVisit("hall");await until(()=>host.heroes[1].outing,"entrada depois da fuga");a.tick(.1);
  await until(()=>guest.heroes[1].outing?.kind==="arrival","abertura");
  assert.match(host.applyTrade(1,"buy",{id:"helm_guarda"}),/Aguarde/);
  host.stepAnnex(5.3);a.tick(.1);guest.update(5.3);
  await until(()=>guest.heroes[1].outing?.kind==="hall","salão");
  guest.modals.open("tavern");guest.modals.tavernTab="shop";guest.modals.render();
  assert(guest.modals.tavernStock.length);
  const hostStart=ids(host,0);
  const it=host.shopStock(3).find(it=>it.templateId==="helm_guarda");
  const has=(g,n)=>g.getHeroBag(n).some(i=>i.templateId===it.templateId);
  for(let i=0;i<2;i++)guest.requestTrade("buy",{id:it.templateId});
  await sync(()=>has(host,1),"compra");
  assert.deepEqual(ids(host,0),hostStart);assert.deepEqual(ids(guest,0),[]);
  assert.equal(guest.gold,5000-it.price);
  guest.modals.close();
  const helm=guest.getHeroBag(1).find(t=>t.templateId===it.templateId);
  const uid=helm.uid, bagIdx=()=>ids(guest,1).indexOf(uid);
  const before=guest.getHeroBag(1).length;
  b.sendRpc("transfer-item",{fromIdx:1,bIdx:bagIdx(),targetIdx:0});
  await sync(()=>ids(host,0).includes(uid),"transferência");
  assert.equal(guest.getHeroBag(1).length,before-1);
  assert(host.transferBagItem(0,ids(host,0).indexOf(uid),1).ok);
  await sync(()=>ids(host,1).includes(uid),"devolução");
  const plan=w.ItemSystem.equipPlan(guest.heroes[1],helm);
  b.sendRpc("equip-bag",{bIdx:bagIdx(),index:plan.index,expectedUid:plan.old?.uid||null});
  const findEquipped=g=>w.ItemSystem.getEquippedList(g.heroes[1].equip).find(i=>i.uid===uid);
  await sync(()=>!!findEquipped(host),"equipar");
  const oldLevel=findEquipped(guest).upgradeLevel;
  for(let i=0;i<2;i++)guest.requestTrade("forge",{uid,level:oldLevel});
  await sync(()=>findEquipped(host).upgradeLevel===oldLevel+1,"forja");
  assert.equal(findEquipped(guest).upgradeLevel,oldLevel+1);
  b.sendRpc("unequip",{slot:helm.slot,idx:0});
  await sync(()=>bagIdx()>=0 || ids(host,1).includes(uid),"desequipar");
  const gold=guest.gold,price=w.ItemSystem.getSellPrice(guest.getHeroBag(1)[bagIdx()]);
  assert(price>0);
  const index=bagIdx(), remaining=ids(guest,1).filter(id=>id!==uid).sort();
  host.getHeroBag(1).reverse();
  b.sendRpc("sell-bag",{bIdx:index});b.sendRpc("sell-bag",{bIdx:index});
  await sync(()=>!ids(host,1).includes(uid),"venda");
  assert.equal(guest.gold,gold+price);assert.equal(host.gold,5000);
  assert.deepEqual(ids(host,0),hostStart);assert.deepEqual(ids(guest,0),[]);
  assert.deepEqual(ids(guest,1).sort(),remaining);
  assert(!host.transferBagItem(1,0,0,0).ok);
  console.log("OK | andar 26 online, compra, presente, equipamento, forja, venda, repetição e índice desatualizado");
  guest.requestVisit("leave");await until(()=>!host.heroes[1].outing,"saída da taverna");a.tick(.1);
  const send=b._sendToHost.bind(b);
  const packets=[];
  b._sendToHost=(m,r)=>{if(m.t==="inp")packets.push({m,r});else return send(m,r);};
  for(let f=0;f<600;f++) b.tick(1/60);
  const idle=packets.length;
  assert(idle>20 && idle<=30);
  key("KeyE");b.tick(1/60);
  const press=packets.at(-1);assert(press.r && press.m.p);
  key("KeyE",false);guest.input.endFrame();b.tick(1/60);
  const release=packets.at(-1);
  for(const p of [release,press])a._handleHostMsg({...p.m,from:b.peerId});
  const input=a.remoteInputs[1];
  assert(!input.held("confirm") && input.justPressed("confirm") && !input.justPressed("sup"));
  input.endFrame();a._handleHostMsg({...press.m,from:b.peerId});assert(!input.justPressed("confirm"));
  guest.heroes[guest.activeIdx].aimTime=3;guest.input.pointerAim=1.23;
  key("ArrowDown");b.tick(.1);const aim=packets.at(-1);
  a._handleHostMsg({...aim.m,from:b.peerId});
  assert(input.held("aimdown")&&!input.held("down"));assert.equal(input.pointerAim,1.23);
  key("ArrowDown",false);guest.input.pointerAim=null;b.tick(.1);
  a._handleHostMsg({...packets.at(-1).m,from:b.peerId});assert(!input.held("aimdown"));
  console.log("OK | mira das setas e do mouse chega ao anfitrião sem acionar caminhada");
  b._sendToHost=send;
  const latest=b.lastSnapshot;
  b._handleGuestMsg({...b.guestSnap,seq:latest-1,floor:1});assert.equal(b.lastSnapshot,latest);assert.equal(guest.floor,25);
  console.log("OK | "+idle+" pacotes de entrada em 10 s ocioso a 60 FPS, ordem e tecla E remota");
  host.loadFloor(3);host.roomScene.enter("s1_catacomb",{});a.tick(.1);
  await until(()=>guest.state==="ROOM","room scene");
  const marked=host.roomScene.enemies[0];
  marked.zones=[{x:127,y:216,r:54,t:.562,dur:1.35,col:"#ff2508",label:"JUÍZO"}];
  marked.state="windup";marked.stateTimer=.25;marked.atkDidHit=false;
  a.tick(.1);
  await until(()=>guest.roomScene.enemies.some(e=>e.zones?.[0]?.label==="JUÍZO"),"aviso de sala");
  const replica=guest.roomScene.enemies.find(e=>e.uid===marked.uid);
  assert.equal(replica.zones[0].t,.562);assert.equal(replica.stateTimer,.25);
  marked.zones=[];a.tick(.1);
  await until(()=>!guest.roomScene.enemies.some(e=>e.zones?.length),"fim da marca de sala");
  console.log("OK | convidado recebe e remove o alerta dentro da sala");
  const {g:third}=gameContext(),{g:fourth}=gameContext();
  await join(third);await join(fourth);a.tick(.1);
  await until(()=>fourth.state==="ROOM" && third.heroes.length===4 && guest.heroes.length===4,"entrada na sala");
  assert(host.heroes.every(h=>Number.isFinite(h.x)&&Number.isFinite(h.y)));
  assert.equal(fourth.activeIdx,3);
  const item4=ids(fourth,3)[0];
  fourth.netCoop.sendRpc("transfer-item",{fromIdx:3,bIdx:0,targetIdx:2});
  await sync(()=>ids(host,2).includes(item4),"P4 para P3");
  await until(()=>ids(third,2).includes(item4),"P3 recebeu");
  assert(!ids(host,3).includes(item4));
  // Every recipient gets one inventory, including after transfer.
  const sendPrivate=a._sendToPeer;
  const receivedRpg=new Map();
  a._sendToPeer=(peer,msg)=>receivedRpg.set(peer,JSON.stringify(msg));
  a.broadcastFullRpgSync();
  assert.equal(receivedRpg.size,3);
  for(const pl of a.players.filter(p=>!p.isHost)){
    const raw=receivedRpg.get(pl.peerId),packet=JSON.parse(raw);
    assert.equal(packet.itemFormat,1);
    assert.equal(packet.recipient,pl.slotIdx);
    for(const [i,row] of packet.heroes.entries()){
      if(row.slotIdx===pl.slotIdx){
        assert(row.equip&&row.bag);assert.deepEqual(row.bag.map(it=>it[1]||it.uid),ids(host,i));
      }else{
        assert(!row.equip&&!row.bag&&!row.anomalyHistory);
        for(const id of ids(host,i))assert(!raw.includes(id));
      }
    }
    assert.equal(raw.includes(item4),pl.slotIdx===2);
  }
  const peer=a.players[1],packed=JSON.parse(receivedRpg.get(peer.peerId));
  peer.itemFormat=0;receivedRpg.clear();a.broadcastFullRpgSync(peer.peerId);
  assert.equal(receivedRpg.size,1);
  const full=JSON.parse(receivedRpg.get(peer.peerId));
  assert.equal(full.itemFormat,0);assert(!full.heroes[0].bag&&!full.heroes[0].equip);
  const size=p=>Buffer.byteLength(JSON.stringify(p.heroes.map(h=>[h.bag,h.equip])));
  assert(size(packed)<size(full)*.5);
  peer.itemFormat=1;a._sendToPeer=sendPrivate;
  console.log("OK | quatro jogadores, entrega privada por dono, transferência e compactação "+size(full)+" B → "+size(packed)+" B");
  const saved=host._buildSaveDataObject();
  const {g:restored}=gameContext();restored.loadSavedRun(saved);
  assert.equal(restored.heroes.length,4);assert(ids(restored,2).includes(item4));
  console.log("OK | entrada no interior, quatro jogadores, transferência P4 para P3 e salvamento");
  host.roomScene.active=false;host._setState("PLAYING");host.loadFloor(20);
  const randall=host.spawnEnemy("dwarfBoss",280,212);randall._startSpecial("exec",host.heroes[1],host);
  const chain=host.spawnEnemy("chainWraith",210,210);chain.zones=[{x:215,y:194,r:46,t:.25,dur:1.9,col:"#38bdf8",label:"CORRENTES!"}];
  const fire=host.spawnEnemy("maskedArsonist",245,210);fire.state="windup";fire.stateTimer=.24;fire.facing=-1;
  const guard=host.spawnEnemy("skeleton",185,202);guard.state="windup";guard.stateTimer=.21;
  host.spawnEnemyProjectile({kind:"bomb",x:110,y:234,tx:310,ty:205,t:.33,dur:.77,alive:true});
  host.spawnHazardPillar(202,198,1,10);
  a.tick(.1);
  await until(()=>[guest,third,fourth].every(c=>c.enemies.some(e=>e.telegraphs?.[0]?.shape==="exec")),"aviso de execução para P2 a P4");
  for(const client of [guest,third,fourth]){
    const find=src=>client.enemies.find(e=>e.uid===src.uid);
    const shapes=[];
    const c=new Proxy({},{get:(_,k)=>(...args)=>shapes.push([k,...args])});
    const cx=client.activeIdx*19;
    const spec=find(randall);
    assert.equal(spec.specialDur,randall.specialDur);assert.equal(spec.specialState,"exec");
    assert.equal(find(fire).stateTimer,.24);assert.equal(find(chain).zones[0].t,.25);
    spec.drawGroundEffects(c,cx,{},.2);
    find(chain).draw(c,cx,{},.2);find(fire).draw(c,cx,{},.2);
    w.Danger42.ground(find(guard),c,cx,.2);
    w.Danger42.bombs(client,c,cx);
    const check=(x,y,r,aspect)=>assert(shapes.some(a=>a[0]==="ellipse"&&a[1]===x-cx&&a[2]===y&&a[3]===r&&Math.abs(a[4]-r/aspect)<.01),"área "+[x,y,r]);
    const exec=randall.telegraphs[0];
    check(exec.x,exec.y,84,1.45);check(215,194,46,1.55);check(310,205,42,1.45);check(202,198,34,1.4);
    assert(shapes.some(a=>a[0]==="rect"&&a[3]===guard.def.reach+34));
    assert(shapes.some(a=>a[0]==="strokeRect"&&a[3]===fire.def.reach+34));
  }
  randall.telegraphs=[];randall.specialState=null;chain.zones=[];host.enemyProjectiles=[];host.hazardPillars=[];
  a.tick(.1);
  await until(()=>[guest,third,fourth].every(c=>!c.enemyProjectiles.length&&!c.enemies.some(e=>e.telegraphs?.length||e.zones?.length)),"limpeza de avisos");
  console.log("OK | P2, P3 e P4 desenham execução, correntes, bomba, pilar, golpe e lança-chamas com câmeras diferentes");
  const boss=host.spawnEnemy("baronBoss",280,210);boss._castGuardian(host,host.heroes[0]);
  const x=host.spawnEnemy("anomalyBoss",230,210),y=host.spawnEnemy("anomalyBoss",310,210);
  y.hp-=100;
  a.tick(.1);
  await until(()=>guest.enemies.some(e=>e.guardianZones?.length),"boss warning");
  const anoms=guest.enemies.filter(e=>e.def.isAnomaly);
  assert.equal(anoms.length,2);assert(anoms[0].hp!==anoms[1].hp);
  boss.guardianZones=[];boss.state="walk";boss.duel.cd=0;
  w.Fights.tick(boss,.25,host);
  x.emergence=y.emergence=0;x.update(.04,host);y.update(.04,host);
  const guests=[guest,third,fourth];
  const received=c=>c.enemies.find(e=>e.uid===boss.uid);
  a.tick(.1);
  await until(()=>guests.every(c=>received(c)?.duel?.cast?.id==="drain"),"Cálice Rubro no grupo");
  for(const client of guests){
    const copy=received(client),cx=client.activeIdx*53,ellipses=[];
    const ctx=new Proxy({ellipse:(...args)=>ellipses.push(args)},{get:(obj,k)=>obj[k]||(()=>{})});
    w.Fights.ground(copy,ctx,cx,.25,{});
    const mark=boss.duel.cast.z[0];
    assert(ellipses.some(([x,y,r,s])=>x===mark.x-cx&&y===mark.y&&r===mark.rx&&s===mark.ry));
    assert.equal(client.enemies.filter(e=>e.def.isAnomaly&&e.duel?.cast).length,1);
  }
  host.damageEnemy(boss,1e7,null,{});a.tick(.1);
  await until(()=>guests.every(c=>received(c)?.duel?.bar===2&&!received(c).duel.cast),"troca de barra");
  console.log("OK | P2 a P4 recebem o Cálice Rubro na posição certa, a única anomalia ativa e a troca de barra");
  host.killEnemy(x,host.heroes[0]);host.killEnemy(y,host.heroes[0]);
  await sync(()=>host.heroes.every(h=>h.anomalyHistory?.length===2),"recompensas individuais");
  await until(()=>guests.every(c=>c.heroes.every((h,i)=>new Set(h.anomalyHistory).size===(i===c.activeIdx?2:0))),"histórico privado de prêmios");
  console.log("OK | efeitos de chefe, vida e recompensas por jogador sincronizados");
  const kept=ids(host,3);
  a._removeGuest(fourth.netCoop.peerId);
  assert(host.heroes[3].isAI);
  fourth.netCoop._resumeGuest();
  await until(()=>a.players.length===4 && !host.heroes[3].isAI,"reconexão");
  assert.deepEqual(ids(host,3),kept);
  assert.equal(host.heroes[3].anomalyHistory.length,2);
  const captain=host.heroes[0],client=host.heroes[1];
  host.loadFloor(15);host.tavernUnlockedThisSector=host.stairsOpen=true;
  for(const h of host.heroes)Object.assign(h,host.tavernDoor(h));a.tick(.1);
  await until(()=>guest.floor===15,"porta no setor 2");
  host.enterTavern();
  assert.equal(host.state,"PLAYING");
  assert.equal(captain.outing.kind,"arrival");assert(!client.hidden);
  assert(!host.tavernDoor(captain)&&host.tavernDoor(client));host.stepAnnex(5.3);
  host.update(.02);a.tick(.1);
  await until(()=>guest.heroes[0].outing?.kind==="hall","taverna isolada");
  assert.equal(guest.state,"PLAYING");
  host.modals.close();
  guest.requestVisit("hall");await until(()=>client.outing?.kind==="arrival","entrada do convidado");
  host.stepAnnex(5.3);a.tick(.1);
  await until(()=>client.outing?.kind==="hall","entrada completa");
  host.purse(client).specialCoins=6;
  for(let i=0;i<2;i++)b.sendRpc("soul",{slot:0,level:0,equip:false});
  await sync(()=>client.skills.soulRanks?.[0]===1,"aprendizado individual");
  assert.equal(host.purse(client).specialCoins,5);assert(!captain.skills.soulRanks);
  await until(()=>guest.heroes[1].skills.soulRanks?.[0]===1,"técnica replicada");
  guest.requestVisit("trial");
  await until(()=>client.outing?.kind==="trial","visita pessoal");
  host.requestVisit("master");a.tick(.1);
  await until(()=>guest.heroes[0].outing?.kind==="master" && guest.heroes[1].outing?.kind==="trial","locais distintos");
  host.purse(client).specialCoins=3;
  guest.requestVisit("learn","power");
  await sync(()=>client.skills.master?.power===1,"treino");
  assert.equal(host.purse(client).specialCoins,2);
  const balance=host.purse(client).gold;
  guest.requestVisit("brew","mist");
  await sync(()=>client.bag.at(-1)?.consumableKind==="mist","elixir");
  assert.equal(guest.gold,balance-35);
  const lives=[captain.lives,client.lives],hp=[captain.hp,client.hp];
  const funds=[host.gold,guest.gold];
  host.requestVisit("arena",25);guest.requestVisit("arena",10);
  await until(()=>client.outing?.kind==="arena","fila");
  assert.equal(captain.outing.peer,undefined);
  guest.requestVisit("arena",25);
  await until(()=>captain.outing.peer===1&&client.outing.peer===0,"duelo aceito");
  assert.equal(host.gold,funds[0]);
  for(let i=0;i<160;i++)host.stepAnnex(.025);
  client.outing.x=captain.outing.x+32;client.outing.hp=10;
  host.input.pressVirtual("atk");host.stepAnnex(.02);host.stepAnnex(.02);host.input.releaseVirtual("atk");
  assert.equal(captain.outing.kind,"result");assert.equal(client.outing.kind,"result");
  assert.equal(host.gold,funds[0]+25);assert.equal(host.purse(client).gold,funds[1]-25);
  assert.deepEqual([captain.lives,client.lives],lives);assert.deepEqual([captain.hp,client.hp],hp);
  host.requestVisit("leave");guest.requestVisit("leave");
  await until(()=>client.outing?.kind==="hall","retorno à loja sem nova entrada");
  assert(captain.hidden&&client.hidden);
  const stock=host.shopStock(2).find(it=>it.slot==="helmet");
  guest.requestTrade("buy",{id:stock.templateId});
  await sync(()=>host.soldStock[2]?.includes(stock.templateId),"NPC");
  assert.equal(guest.getHeroBag(1).at(-1).templateId,stock.templateId);
  console.log("OK | reconexão, taverna individual, eventos paralelos, mestre, aposta consentida, PvP sem mortes, NPC");
  const ending=host.gold;
  host.requestVisit("arena",25);guest.requestVisit("arena",25);
  await until(()=>captain.outing.peer===1,"desconexão durante aposta");
  a._removeGuest(b.peerId);assert.equal(host.gold,ending);assert.equal(captain.outing.kind,"result");
  for(const g of [fourth,third,guest,host])g.netCoop.leaveRoom(true,true);
}
function fallback400(){
  const {g,w,modal}=gameContext(),nc=g.netCoop;
  g.modals.open("multiplayer");assert.match(modal.innerHTML,/Vença o andar 20/);g.modals.close();
  nc._forcedLocal=false;
  const servers=w.ELDORIA_MQTT_BROKERS;
  nc.lastDiag={ts:Date.now(),okCount:2,brokers:servers.map((url,i)=>({url,ok:i!==1,ms:[100,0,30][i]}))};
  assert.deepEqual(Array.from(nc._rankedServers()),[servers[2],servers[0],servers[1]]);
  nc.lastDiag.ts-=301000;
  assert.deepEqual(Array.from(nc._rankedServers()),Array.from(servers));
  const tested=[];
  nc._makeTransportInstance=(msg,status,urls)=>({kind:"mqtt",client:{
    connect(){tested.push(urls[0]);status("error","WSS");},close(){}
  }});
  nc.joinRoom("ABC123");
  assert.equal(nc.status,"error");assert.deepEqual(tested,Array.from(servers));
  nc.leaveRoom(true);
  console.log("OK | busca por código continua após falha WSS e prioriza o servidor com menor ping recente");
}
function routing(){
  const {g}=gameContext();
  const net=g.netCoop;
  let sends=0;
  const topics=[];
  net.players=[{isHost:true},{peerId:"direct"},{peerId:"relay"}];
  const rt={readyState:"open",bufferedAmount:0,send:()=>sends++};
  net.peers.set("direct",{rt});
  net.transport={connected:true,publish:topic=>topics.push(topic)};
  net._broadcastToGuests({t:"snap"},false);
  assert.equal(sends,1);assert.equal(topics.length,1);assert(topics[0].endsWith("/to/relay"));
  rt.bufferedAmount=65536;net.transport.ws={bufferedAmount:65536};
  net._broadcastToGuests({t:"snap"},false);
  assert.equal(sends,1);assert.equal(topics.length,1);
  console.log("OK | envio misto direto/servidor e controle de fila");
}
function heroes400(){
  function pick(id){
    const c=gameContext(),{g,w}=c;
    g.selectedHeroId=id;g.startNewRun();g.enemies.length=0;
    const h=g.heroes[0];h.x=240;h.y=210;h.invuln=0;h.stats.critChance=0;
    return {...c,h,foe:(dx,dy=0)=>{const e=g.spawnEnemy("skeleton",240+dx,210+dy);e.hp=e.maxHp=10000;return e;}};
  }
  {
    const {w,g,h,foe}=pick("tyler"),rear=foe(130),left=foe(-28),off=foe(90,-61);
    assert(h.trySecondary(g,true));assert(h.tryAttack(g));
    assert.equal(rear.hp,10000);assert.equal(off.hp,10000);
    h.attackCooldown=0;
    const main=foe(36);assert(h.tryAttack(g));
    assert(main.hp<10000&&rear.hp<10000&&left.hp===10000);
    const max=h.stats.maxHp;h.wind=0;const before=main.hp;g.damageEnemy(main,20,h,{isCrit:false});
    const hp=main.hp;h.rage=100;assert(h.trySuper(g));assert(h.stats.maxHp>max);
    g.damageEnemy(main,20,h,{isCrit:false});assert(Math.abs(hp-main.hp-2*(before-hp))<=1);
    h.hp-=50;const hurt=h.hp;w.V4.tick(h,g,null,1.1);assert(h.hp>hurt);
    w.V4.tick(h,g,null,30);assert.equal(h.stats.maxHp,max);assert(!h.ultTime);
  }
  {
    const {w,g,h,foe}=pick("noctoris"),e=foe(50);
    h.rage=100;h.energy=0;assert(h.trySuper(g));assert.equal(h.getSkillSlotMeta("sp1").cost,0);
    for(let i=0;i<4;i++){assert(h.trySpecial1(g));assert(h.trySecondary(g,true));}
    assert.equal(h.energy,0);assert(!h.trySpecial1(g));assert.equal(h.runes.length,4);
    assert(h.trySpecial2(g));w.V4.tick(h,g,null,.1);assert(h.spell.x>h.x);
    assert(h.trySpecial2(g));const x=h.spell.x;w.V4.tick(h,g,null,.5);assert.equal(x,h.spell.x);assert(h.spell.power>1);
    assert(h.trySpecial2(g));assert(!h.spell&&h.flame&&h.water&&h.earth&&e.hp<10000);
    w.V4.tick(h,g,null,31);assert(!h.trySpecial1(g));
  }
  {
    const {g,w,h,foe}=pick("alien");
    assert(!w.RosterV7.isUnlocked("alien"));g._recordFloorConquered(19);assert(!w.RosterV7.isUnlocked("alien"));g._recordFloorConquered(20);assert(w.RosterV7.isUnlocked("alien"));
    const e=foe(64);assert(h.tryAttack(g));assert.equal(h.attackCooldown,.8);
    assert(h.trySpecial2(g));h.attackCooldown=0;const hp=e.hp;assert(h.tryAttack(g));
    assert(Math.abs((hp-e.hp)/(10000-hp)-1.5)<.09);
    assert(h.trySecondary(g,true));w.V4.tick(h,g,null,.9);assert(!e.captor&&e.sonde);
    const old=e.hp;g.damageEnemy(e,20,g.heroes[1],{});assert(e.hp<old);
    w.V4.tick(h,g,null,.91);assert.equal(e.captor,h);w.V4.tick(h,g,null,1.98);
    w.V4.tick(h,g,{held:k=>k==="left"},.03);assert(!e.captor&&e.x<h.x);
    const a=g.heroes[1];a.x=h.x+35;a.y=h.y;
    h.hp=10;assert(h.trySpecial1(g));assert.equal(h.carrier,a);
    w.V4.tick(h,g,null,10);assert.equal(a.x,h.x);assert.equal(h.hp,10+Math.floor(h.stats.maxHp*.1));w.V4.tick(h,g,null,100);assert.equal(h.hp,Math.floor(h.stats.maxHp*.5));
    w.V4.tick(h,g,{held:()=>false,justPressed:k=>k==="sp1"},.05);assert(!h.carrier&&!a.carry);
    h.rage=100;assert(h.trySuper(g));const target=foe(h.ship.x-h.x,h.ship.y-h.y);
    assert(h.trySuper(g));w.V4.tick(h,g,null,2.1);assert(target.hp<10000);
  }
  console.log("OK | Tyler acerta em cone após o impacto, quatro runas de Noctoris, abdução, soltura, nave e desbloqueio no andar 20");
  for(const id of gameContext().w.RosterV7.ORDER.filter(id=>id!=="emilia")){ // timed damage ultimates
    const {w,g,h}=pick(id);g.tavernUnlockedThisSector=true;g.specialCoins=1;
    g._setState("TAVERN");
    g.requestVisit("learn","ultimate");assert.equal(g.specialCoins,1);assert(!h.skills.master?.ultimate);
    g.specialCoins=8;
    for(let rank=0;rank<4;rank++){
      if(rank)g.requestVisit("learn","ultimate");
      assert.equal(g.specialCoins,8-rank*2);h.rage=100;
      assert(h.trySuper(g),id+" suprema");assert.equal(h.ultTime,30+rank*5);
      if(id==="kirk")assert.equal(h.assassin,h.ultTime);
      if(id==="dravok")assert.equal(h.dragonTimer,h.ultTime);
      if(id==="dravok2")assert.equal(h.fairiesUltTimer,h.ultTime);
      assert(!h.trySuper(g)||id==="alien");
      w.V4.tick(h,g,null,h.ultTime);assert.equal(h.ultTime,0);
    }
    g.requestVisit("learn","ultimate");assert.equal(g.specialCoins,2);
    g.requestVisit("learn","power");assert.equal(g.specialCoins,1);
  }
  console.log("OK | onze supremas nos níveis 0, 1, 2 e 3, limites e custos de 1 e 2 moedas");
}
function account400(){
  const {w,g}=gameContext(),account=w.EldoriaAccount;
  account._session={mode:"guest",displayName:"Hooster323"};g.startNewRun();
  assert(!w.RosterV7.isUnlocked("alien"));assert(g.gold<99999);
  account._session={mode:"account",username:"visitante",displayName:"Hooster323",keyHex:"fixture"};
  assert(!w.RosterV7.isUnlocked("alien"));
  account._session={mode:"account",username:"hooster323",keyHex:"fixture"};
  assert.equal(w.RosterV7.getUnlockedIds().length,13);
  g.selectedHeroId="kingdra";g.startNewRun();const h=g.heroes[0];
  assert.equal(g.gold,99999);assert.equal(g.specialCoins,500);assert.equal(g.unlockedElements.length,8);
  assert(h.skills.forms.includes("baronBoss"));assert(h.bag.length>50);
  assert(h.bag.every(i=>w.ItemSystem.canHeroEquipItem(h.id,i)));assert(g.purse(g.heroes[1]).gold<99999);
  const size=h.bag.length;g.loadFloor(2);assert.equal(h.bag.length,size);
  account._session={mode:"guest"};assert(!w.RosterV7.isUnlocked("alien"));
  console.log("OK | Hooster323 em sessão simulada, recursos sem duplicação e sem acesso por apelido");
}
function spectator400(){
  const {g,w,key}=start(3);g.onlineRole="host";
  g.heroes.push(new w.Hero("alien",412,210,false));
  const [me,a,b]=g.heroes;g.heroes.forEach((h,i)=>{h.onlineSlotIdx=i;h.isAI=false;});
  me.permDead=true;me.hp=0;me.lives=0;
  assert.equal(g.viewIndex(),1);g._handleCanvasClick(350,229);assert.equal(g.viewIndex(),2);
  g.roomScene.enter("s1_catacomb",{});assert.equal(g.viewIndex(),2);
  b.x=1260;b.y=861;
  const old=[g.camX,g.roomScene.camX,g.roomScene.camY];
  const draw=g.renderWorld;let pos;
  g.renderWorld=()=>{pos=[g.roomScene.camX,g.roomScene.camY];};g.render();
  assert.equal(pos[0],1020);assert(Math.abs(pos[1]-715.2)<.1);
  assert.equal(g.activeIdx,0);assert.deepEqual([g.camX,g.roomScene.camX,g.roomScene.camY],old);
  const guest=start(3).g;guest.onlineRole="guest";guest.netCoop.mySlotIdx=1;
  a.permDead=true;a.hp=0;a.lives=0;const snap=g.buildOnlineSnapshot([]);
  guest.applyOnlineSnapshot(snap);assert.equal(guest.activeIdx,1);assert.equal(guest.state,"ROOM");assert.equal(guest.viewIndex(),2);
  guest.renderWorld=()=>{pos=[guest.roomScene.camX,guest.roomScene.camY];};guest.render();assert.equal(pos[0],1020);
  a.permDead=false;a.hp=100;b.permDead=true;assert.equal(g.viewIndex(),1);
  a.hidden=true;a.outing={kind:"master",x:640,y:420};assert.equal(g.viewIndex(),1);
  me.permDead=false;me.hp=100;assert.equal(g.viewIndex(),0);
  g.renderWorld=draw;
  console.log("OK | câmera do anfitrião e convidado em sala, escolha e troca ao morrer, retorno ao reviver");
}

function update410(){
  const {g,w,key}=start(6),I=w.ItemSystem,F=w.Fauno,h=g.heroes[0];
  for(const id of ["tyler","noctoris","alien","rendall"]){
    const c=start(6),a=new c.w.Hero(id,122,201,false);
    c.g.heroes[0]=a;c.g.enemies=[];
    const chest={type:"chest",x:170,y:201,hp:1,alive:true,drop:"none"};
    c.g.props=[chest];assert(a.tryAttack(c.g));assert(!chest.alive,id+" ao ar livre");
    c.g.roomScene.enter("s1_catacomb",{});
    const room=c.g.roomScene,p=room.props.find(p=>p.type==="chest");
    a.x=p.x;a.y=p.y-45;a.roomAim=[0,1];a.attackCooldown=0;p.hp=1;
    assert(room.isWalkable(a.x,a.y));assert(a.tryAttack({...c.g,state:"ROOM",enemies:[],props:room.props,damageProp:c.g.damageProp.bind(c.g)}));
    assert(!p.alive,id+" na sala");
    a.attackCooldown=0;p.alive=true;room.clearPath=()=>false;
    a.tryAttack({...c.g,state:"ROOM",enemies:[],props:room.props,damageProp:c.g.damageProp.bind(c.g)});
    assert(p.alive);
  }
  console.log("OK | quatro kits acertam baús na rua e na sala, sem atacar através de paredes");
  const armor=I.createItemInstance("arm_ferro");
  h.hp=47;
  for(let i=0;i<6;i++){
    const bag=[armor];const prev=h.equip.armor;
    assert(I.equipBagItem(h,bag,0));assert.equal(h.hp,47);
    h.equip.armor=prev;h.recalcStats();assert.equal(h.hp,47);
  }
  for(const id of Object.keys(w.HERO_DEFS)){
    assert(I.acceptsDrop(id,I.ITEM_CATALOG.faca_veneno_drop));
    assert(I.acceptsDrop(id,I.ITEM_CATALOG.arma_machado_drop));
    assert.equal(I.acceptsDrop(id,I.ITEM_CATALOG.boss_tyler),id==="tyler");
    assert(!I.acceptsDrop(id,I.ITEM_CATALOG.fauno_0));
  }
  console.log("OK | trocas repetidas sem cura, armas genéricas e itens de assinatura");
  key("KeyH");g.update(.04);g.input.endFrame();key("KeyH",false);
  assert(h.skills.flight&&h.wingSpan>0);assert(w.V4.pack(h).wingSpan>0);
  key("KeyH");g.update(.05);g.input.endFrame();key("KeyH",false);assert(!h.skills.flight&&!h.wingSpan);
  assert.equal(w.ENEMY_DEFS.boss.maxHp,1800);assert.equal(w.ENEMY_DEFS.baronBoss.maxHp,1840);
  const f=g.spawnEnemy("maskedArsonist",100,200);f.enteringCenter=false;
  h.x=100+195;h.y=232;h.invuln=0;h.stats.dodgePct=0;
  g.heroes[1].hidden=true;
  f.state="attack";f.stateTimer=.21;f.facing=1;f.update(.01,g);assert(h.hp<47);
  h.invuln=0;h.x++;const hp=h.hp;f.state="attack";f.atkDidHit=false;f.update(.01,g);assert.equal(h.hp,hp);
  console.log("OK | animação H sincronizada, vida dos guardiões e borda do lança-chamas");
  const other=start(7),a=other.g.heroes[0];
  a.permDead=true;a.lives=0;a.resurrectForNewSector(other.g);assert.equal(other.g.returns,1);
  assert(F.chance(1)>F.chance(0)&&F.chance(10)<1);
  other.g.enemies=[];other.g.airship={type:"oozer",x:a.x+90,y:a.y,left:.2};
  F.surface(other.g,.1);assert.equal(other.g.enemies.length,0);F.surface(other.g,.12);
  const sludge=other.g.enemies[0];sludge.special=0;sludge.update(.04,other.g);assert(sludge.cast);
  for(let n=0;n<24;n++)sludge.update(.04,other.g);
  assert(other.g.mud.length);F.surface(other.g,.04);
  a.coldChill=1;other.key("KeyW");other.key("KeyD");const x=a.x,y=a.y;
  a.update(.05,other.g.input,other.g,a);
  assert(Math.abs(Math.hypot(a.x-x,a.y-y)-1.8)<.01);
  F.surface(other.g,6);assert(!a.inMud);
  const medic=other.g.spawnEnemy("medicX",sludge.x+40,sludge.y);
  sludge.hp=3;medic.special=0;medic.update(.01,other.g);assert.equal(medic.cast.id,sludge.uid);
  for(let n=0;n<24;n++)medic.update(.04,other.g);
  assert(sludge.hp>3&&sludge.hp<=sludge.maxHp);
  console.log("OK | retornos após cinco vidas, nave, lodo a velocidade fixa e cura de aliado");
  const samples=new Set();
  for(let n=0;n<40;n++){
    const m=new F.Maze(n*104729);
    assert(m.toExit.order.length>1100);assert.equal(m.toExit.order.length,m.grid.reduce((a,b)=>a+b));
    assert(m.length>70);assert.equal(new Set(m.cages.map(c=>c.i)).size,6);
    assert(m.nests.length>=2);
    samples.add(m.grid.join(""));
    for(const p of m.cages)assert(m.toExit.prev[p.i]>=0);
  }
  assert.equal(samples.size,40);
  console.log("OK | 40 labirintos diferentes, rotas completas e seis gaiolas alcançáveis por mapa");
  const run=start(7),host=run.g;host.faunFloor=7;host.faunSeed=42;
  host.enemies=[];host.zones.forEach(z=>z.cleared=true);
  host.floorCfg.roomDoor=null;host.stairsOpen=true;host.camX=host.floorCfg.stairsX-240;
  host.heroes[0].x=host.floorCfg.stairsX;
  host.update(.016);
  const m=host.maze;assert(m&&m.intro>5);
  const hero=host.heroes[0];host.heroes[1].hidden=true;
  for(let i=0;i<148;i++)host.update(.04);
  assert(!m.intro);assert.equal(host.state,"PLAYING");
  const startX=hero.x;run.key("KeyA");
  for(let i=0;i<28;i++)host.update(.02);
  assert(hero.x<startX&&hero.x>=115);run.key("KeyA",false);
  assert(!m.clearPath(156,156,35,156));
  const count=hero.bag.length;
  Object.assign(hero,{x:m.cages[0].x,y:m.cages[0].y});
  run.key("KeyE");host.update(.02);host.input.endFrame();run.key("KeyE",false);
  assert(m.open&1);assert.equal(hero.bag.length,count+1);assert.equal(hero.bag.at(-1).templateId,"fauno_0");assert(!m.rescue(host,hero));
  const restored=gameContext().g;
  assert(restored.loadSavedRun(JSON.parse(JSON.stringify(host._buildSaveDataObject()))));assert.equal(restored.maze.open,1);
  assert.equal(restored.maze.grid.join(""),m.grid.join(""));
  const guest=gameContext().g;guest.onlineRole="guest";guest.netCoop.mySlotIdx=1;
  host.onlineRole="host";host.heroes.forEach((h,i)=>{h.onlineSlotIdx=i;h.isAI=false;});
  guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(host.buildOnlineSnapshot([]))));
  assert(guest.maze);assert.equal(guest.maze.open,1);assert.equal(guest.maze.end,m.end);
  assert.equal(guest.maze.grid.join(""),m.grid.join(""));
  console.log("OK | entrada pela escada, recompensa única, retomada e mapa idêntico no convidado");
  const q=m.nests[0];Object.assign(hero,{x:q.x,y:q.y});host.update(.02);assert(host.enemies.length);
  assert(!host.enemies.includes(m.hunter));
  Object.assign(m.hunter,{x:q.x,y:q.y,cool:0,wind:0,hit:0});
  hero.hp=hero.stats.maxHp;hero.invuln=0;hero.stats.dodgePct=0;
  m.chase(host,.02,[hero]);assert(m.hunter.wind>0);m.chase(host,.9,[hero]);assert(hero.hp<hero.stats.maxHp);
  Object.assign(hero,F.center(m.end));run.key("KeyE");host.update(.02);run.key("KeyE",false);
  assert(!host.maze);assert.equal(host.floor,8);
  guest.applyOnlineSnapshot(host.buildOnlineSnapshot([]));assert(!guest.maze&&guest.floor===8);
  console.log("OK | guardiões, aviso de machado, dano e saída cooperativa para o próximo andar");
}

async function onlineFaun(){
  const {g:host,w}=start(7),{g:guest,key,w:wg}=gameContext();
  const a=host.netCoop,b=guest.netCoop;
  await a.createRoom({isPublic:false});
  await until(()=>a.status==="playing","sala do bosque");
  await b.joinRoom(a.roomCode);await until(()=>b.status==="playing","entrada do convidado");
  host.faunFloor=7;host.faunSeed=157;
  const maze=w.Fauno.enter(host);maze.intro=0;
  const actor=host.heroes.find(h=>h.onlineSlotIdx===1);
  Object.assign(actor,{x:maze.cages[1].x,y:maze.cages[1].y});
  a.tick(.1);
  await until(()=>guest.maze?.seed===157&&guest.activeIdx===1,"sincronização da rota");
  key("KeyE");b.tick(.06);guest.input.endFrame();key("KeyE",false);
  await until(()=>a.remoteInputs[1].justPressed("confirm"),"resgate remoto");
  host.update(.02);a.endHostFrame();a.tick(.1);
  await until(()=>guest.maze?.open===2&&guest.getHeroBag(1).some(it=>it.templateId==="fauno_1"),"resgate chega ao dono");
  assert(!host.getHeroBag(0).some(it=>it.templateId==="fauno_1"));
  assert.equal(guest.maze.end,maze.end);
  for(const prison of maze.cages.filter(c=>c.n!==1)){
    assert(!w.RosterV7.isUnlocked("emilia"));
    Object.assign(actor,{x:prison.x,y:prison.y});assert(maze.rescue(host,actor));
  }
  assert(w.RosterV7.rescued());a.tick(.1);
  await until(()=>wg.RosterV7.rescued(),"sexto resgate desbloqueia Emília para o convidado");
  console.log("OK | sexto resgate libera Emília para quem hospeda e para quem entra na sala");
  Object.assign(actor,w.Fauno.center(maze.end));
  key("KeyE");b.tick(.1);guest.input.endFrame();key("KeyE",false);
  await until(()=>a.remoteInputs[1].justPressed("confirm"),"portal remoto");
  host.update(.02);a.tick(.1);
  await until(()=>guest.floor===8&&!guest.maze,"saída em grupo");
  b.leaveRoom(true,true);a.leaveRoom(true,true);
  console.log("OK | convidado abre gaiola, recebe o item e leva o grupo ao próximo andar via BroadcastChannel");
}

function route410(){
  const {g,w,key}=start(6),F=w.Fauno;
  const h=g.heroes[0];g.heroes[1].hidden=true;g.faunSeed=8361;g.faunFloor=6;
  const m=F.enter(g);m.intro=0;h.invuln=99999;
  let index=F.cell(h.x,h.y),close=0;
  for(let i=0;i<30000&&index!==m.end;i++){
    const cur=F.cell(h.x,h.y);
    const q=F.center(cur===index?m.toExit.prev[index]:cur),dx=q.x-h.x,dy=q.y-h.y;
    if(Math.abs(dx)<4&&Math.abs(dy)<4){index=cur;continue;}
    const k=Math.abs(dx)>=Math.abs(dy)?dx>0?"KeyD":"KeyA":dy>0?"KeyS":"KeyW";
    key(k);g.update(.04);g.input.endFrame();key(k,false);
    const p=m.hunter;
    assert(m.isWalkable(p.x,p.y,1)&&m.isWalkable(h.x,h.y,8));
    if(Math.hypot(p.x-h.x,p.y-h.y)<120)close++;
  }
  assert.equal(index,m.end);assert(close>0);
  key("KeyE");g.update(.02);assert.equal(g.floor,7);
  console.log("OK | percurso completo com WASD, "+m.length+" trechos, perseguição e portal");
}

function sector420(){
  for(const edge of [166,254]){
    const {g}=start(26),h=g.heroes[0];g.heroes[1].hidden=true;h.invuln=999;
    for(let i=0;i<3650;i++){h.y=edge;h.x+=5;g.camX=h.x-125;g.collapseEvent.update(.05,g);}
    assert(g.collapseEvent.active&&!g.stairsOpen);
    assert.notEqual(g.collapseEvent.passages,3);
  }
  console.log("OK | as duas bordas do andar 26 continuam bloqueadas após os três minutos");
  for(const attacked of [true,false]){
    const {g}=start(21);g.roomScene.enter("s3_frost_manor",{});
    const e=g.roomScene.enemies.find(t=>t.firstJudgment);
    if(attacked)g.damageEnemy(e,100,g.heroes[0],{});
    g.roomScene._saveToCache();
    const cache=g.roomScene.importCacheMap(g.roomScene.exportCacheMap(g.floorRoomCache));
    assert.equal(cache["21_s3_frost_manor"].enemies.find(t=>t.firstJudgment).wasHitByPlayer,attacked);
    g.floorRoomCache=cache;
    if(!attacked){e.introTimer=0;e.pacificTimer=19.97;e.update(.04,g);e.update(1.5,g);assert(g.condemnedPeace);}
    g._setState("PLAYING");g.loadFloor(23);
    g._spawnWave(g.zones[1],0);
    assert.equal(g.enemies.some(t=>t.type==="condemnedBoss"),attacked);
    const {g:copy}=gameContext();copy.loadSavedRun(g._buildSaveDataObject());
    assert.equal(copy.condemnedPeace,!attacked);
    copy.loadFloor(28);copy._spawnWave(copy.zones[1],0);
    assert.equal(copy.enemies.some(t=>t.type==="condemnedBoss"),attacked);
  }
  console.log("OK | Condenado com e sem dano, salas salvas e encontros dos andares 23 e 28");
}
function rendall420(){
  const {g,w}=start(30),[h,other]=g.heroes;
  const e=g.spawnEnemy("dwarfBoss",350,215),max=e.maxHp;
  assert(!w.RosterV7.isUnlocked("rendall"));e.laughCd=0;e.update(.05,g);
  assert(e.laugh>0);const x=e.x;
  g.damageEnemy(e,100,null,{});assert.equal(max-e.hp,10);e.update(.25,g);assert.equal(e.x,x);
  const gold=g.gold;
  g.damageEnemy(e,1e7,h,{});
  assert(e.formX&&e.alive&&!e.laugh&&e.hp===2*max&&e.maxHp===2*max);
  assert(!w.RosterV7.isUnlocked("rendall"));assert.equal(gold,g.gold);
  e.update(1.9,g);assert.equal(g.enemies.filter(t=>t.echo).length,2);
  e.update(.2,g);assert.equal(e.plot.kind,"swap");
  const before=h.x;e.update(1.1,g);assert.equal(e.x,before);assert.equal(h.x,x);
  other.hidden=false;other.invuln=0;other.stats.dodgePct=0;other.isAI=false;
  e.plot={kind:"link",dur:1,t:.96};e.update(.05,g);const hp=other.hp;
  g.damageEnemy(e,70,h,{});assert(other.hp<hp);
  assert(!w.RosterV7.isUnlocked("rendall"));g.damageEnemy(e,1e7,h,{});
  assert(!e.alive&&w.RosterV7.isUnlocked("rendall")&&g.rendallWon);
  const c=start(30);c.g.onlineRole="guest";g.onlineRole="host";
  c.g.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
  assert(c.w.RosterV7.isUnlocked("rendall"));
  console.log("OK | Rendall ri, resiste, renasce com 2× PV, invoca, troca, liga e desbloqueia para a equipe");
}
function captain420(){
  const {g,w,key}=gameContext();
  g.selectedHeroId="alien";g.startNewRun();g.enemies=[];g.props=[];
  const h=g.heroes[0];h.x=208;h.y=210;h.rage=100;
  function press(k){key(k);g.update(.04);g.input.endFrame();key(k,false);}
  press("KeyP");assert(h.aimTime>0);
  for(const [k,axis,sign] of [["Up","y",-1],["Left","x",-1],["Down","y",1],["Right","x",1]]){
    const v=h.ship[axis];press("Arrow"+k);assert((h.ship[axis]-v)*sign>0,"mira "+k);
    assert.equal(h.x,208);assert.equal(h.y,210);
  }
  press("KeyP");assert(!h.aimTime);assert(h.blast>0);
  const [a,b,d]=[[-64,-30],[-65,8],[-135,-62]].map(([x,y])=>g.spawnEnemy("skeleton",h.x+x,h.y+y));
  g.input.pointerAim=Math.atan2(-30,-64);h.attackCooldown=0;w.V4.tick(h,g,g.input,.01);
  w.Tek42.bolt(h,g);assert(a.hp<a.maxHp&&b.hp<b.maxHp&&d.hp===d.maxHp);
  assert(h.arc.impact&&h.arc.tx===a.x);
  const m=g.heroes[1];m.hidden=false;m.x=h.x+35;m.y=h.y;
  h.hp=h.stats.maxHp-9;const hp=h.hp;
  assert(h.trySpecial1(g));w.V4.tick(h,g,null,3);assert.equal(h.hp,hp);
  console.log("OK | Von Tek usa P e as quatro setas, impacto oblíquo com explosão, simbiose sem reduzir PV acima de 50%");
}
function tavern420(){
  for(const floor of [5,15,25]){
    const {g,key,w}=start(floor),h=g.heroes[0];assert(!g.tavernDoor());
    g.stairsOpen=true;g.tavernUnlockedThisSector=true;
    g.enterTavern();assert.equal(g.state,"PLAYING");assert(!h.outing);
    g.visit(h,"hall");assert(!h.outing);
    Object.assign(h,g.tavernDoor());h.z=0;key("KeyE");g.update(.03);key("KeyE",false);g.input.endFrame();
    assert.equal(g.state,"INN_LOADING");g.update(4.99);assert.equal(g.state,"INN_LOADING");
    g.modals.open("tavern");assert(!g.modals.isOpen());g.update(.32);assert.equal(g.state,"TAVERN");
    const saved=g._buildSaveDataObject();
    const {g:again}=gameContext();again.loadSavedRun(saved);assert.equal(again.state,"TAVERN");
    again.tavern.leave(false);assert(!again.tavernDoor());again.enterTavern();assert.equal(again.state,"PLAYING");
    g.tavern.leave(false);assert(!g.tavernDoor());
    const {g:outside}=gameContext();outside.loadSavedRun(g._buildSaveDataObject());assert(!outside.tavernDoor());
    assert.equal(w.TavernPlan.npcs.length,4);
    for(const n of w.TavernPlan.npcs){
      assert.equal(g.serviceNear({x:n.x*8/3,y:n.y*8/3}).id,n.id);
    }
  }
  const {g,w,modal}=start(6),h=g.heroes[0];
  h.equip.armor=w.ItemSystem.createItemInstance("arm_ferro");
  h.equip.armor.stats={armorPct:240};h.recalcStats();const base=h.stats.maxHp;
  h.hp=37;h.equip.armor.stats.armorPct+=40;h.recalcStats();
  assert.equal(h.stats.maxHp,base+30);assert.equal(h.stats.armorPct,55);assert.equal(h.hp,37);
  g.modals.open("codex");g.modals.codexTab="attributes";g.modals.render();assert(modal.innerHTML.includes("3 de vida máxima"));
  console.log("OK | porta após os chefes 5, 15 e 25, quatro serviços, excedente de armadura e Codex");
  g.heroes[1].hidden=true;h.x=80;h.y=201;g.camX=420;g.props=[];
  const e=g.spawnEnemy("skeleton",550,201);
  for(let i=0;i<120;i++)e.update(.05,g);
  assert(e.x<350&&e.x>=70);
  console.log("OK | perseguição para trás fora da câmera do anfitrião");
}

function mimic430(){
  const guest=start(1).g;guest.onlineRole="guest";
  for(const id of ["tyler","noctoris","alien","rendall","dravok","kirk","nayel","dravok2","irk","thalion"]){
    const {g,w}=gameContext();g.selectedHeroId="kingdra";g.selectedPartnerId=id;g.startNewRun();
    const [h,ally]=g.heroes,base=h.stats.maxHp;
    h.skills.forms=["guardBoss"];h.skills.master={ultimate:2};h.energy=h.stats.maxMana;
    h.x=162;h.facing=1;h.y=210;ally.hidden=false;ally.x=150;
    const foe=g.spawnEnemy("guard",196,210);foe.hp=foe.maxHp=50000;
    assert(h.trySpecial2(g));assert.equal(h.getEffectiveHeroId(),id);
    assert.equal(h.mimicTimer,14);assert.equal(h.id,"kingdra");
    h.rage=100;assert(h.trySuper(g));assert(!h.skills.activeForm);
    assert.equal(h.ultTime,40);assert.equal(h.mimicTimer,40);
    const step=dt=>w.V4.tick(h,g,g.input,dt);
    if(id==="tyler"){
      assert(h.stats.maxHp>base);h.hp-=35;const before=h.hp;step(1.1);assert(h.hp>before);
      assert(h.trySecondary(g,true)&&h.wind>0);assert(h.trySpecial1(g));assert(h.trySpecial2(g)&&h.parry>0);
      assert(h.tryAttack(g));assert.equal(w.V4.frame(h,0,0,0)[0],5);assert.equal(h.attackCooldown,.4);
    }else if(id==="noctoris"){
      h.energy=0;assert.equal(h.getSkillSlotMeta("sp1").cost,0);
      for(let i=0;i<4;i++){assert(h.trySecondary(g,true));assert(h.trySpecial1(g));}
      assert.equal(h.runes.length,4);assert.equal(h.energy,0);
    }else if(id==="alien"){
      const x=h.ship.x;
      w.V4.tick(h,g,{held:k=>k==="aimright",pointerAim:.61},.1);
      assert(h.gunAim[1]>.5&&h.ship.x>x);
      assert(h.trySuper(g));step(.03);assert(h.blast>0);
      assert(h.tryAttack(g)&&h.arc);assert(h.trySpecial2(g)&&h.melee);
      assert(h.trySecondary(g,true));assert.equal(foe.sonde,h);step(1.84);assert.equal(foe.captor,h);
    }else if(id==="rendall"){
      assert(h.tryAttack(g));assert.equal(h.attackCooldown,.42);
      assert(h.trySecondary(g,true));assert(h.trySpecial1(g));assert(h.trySpecial2(g));
      assert.equal(w.V4.frame(h,0,0,0)[0],6);const before=foe.hp;step(4.1);assert(foe.hp<before);
    }
    g.onlineRole="host";
    const sync=()=>guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
    sync();
    const copy=guest.heroes[0];assert.equal(copy.getEffectiveHeroId(),id);assert.equal(copy.mimicDuration,40);
    if(id==="noctoris"){
      assert.deepEqual([...copy.runes],[1,2,3,0]);assert(h.trySpecial2(g));assert(h.spell);
      assert(h.trySpecial2(g));assert(h.trySpecial2(g));assert(!h.spell);
    }
    if(id==="alien")assert(copy.melee&&copy.ship);
    step(42);sync();
    for(const p of [h,guest.heroes[0]]){
      assert.equal(p.getEffectiveHeroId(),"kingdra");assert(!p.ultTime&&!p.ship&&!p.melee&&!p.spell&&!p.wind&&!p.chuckle);
      assert(!p.runes?.length&&!p.gunAim);assert.equal(p.stats.maxHp,base);
    }
    assert(!foe.captor&&!foe.sonde&&!h.victim);assert.equal(h.skills.forms[0],"guardBoss");
    if(id==="alien"){
      h.mimicCd=h.mimicCycleIdx=0;assert(h.trySpecial2(g));assert(h.trySpecial1(g));
      assert.equal(ally.carry,h);step(14.01);assert(!h.carrier&&!ally.carry&&!h.mimicId);
    }
  }
  console.log("OK | Kingdra copia os dez parceiros, usa a suprema, solta a presa ou o aliado e restaura o corpo no convidado");
}

function pack430(){
  const {g,w}=start(6),h=g.heroes[0];h.invuln=1e7;h.x=237;h.y=210;g.heroes[1].hidden=true;
  for(const n of [2,3,4,5]){
    g.enemies=[];
    const gang=Array.from({length:n},(_,i)=>g.spawnEnemy("anomalyBoss",300+i*30,198));
    let last=null,interrupt=false,seen=new Set(),attacks=new Set(),spread=false;
    for(let k=0;k<1100;k++){
      for(const e of gang)e.update(.033,g);
      const casting=gang.filter(e=>e.alive&&e.duel?.cast);
      assert(casting.length<=1,"Duas anomalias em ataque simultâneo");
      for(const e of gang)assert(Number.isFinite(e.x+e.y));
      if(Math.abs(gang[0].y-gang[1].y)>20)spread=true;
      if(!casting.length)continue;
      const e=casting[0],a=e.duel.cast;
      if(a===last)continue;
      last=a;seen.add(e.anomalyNo);attacks.add(a.id);
      const s=w.Danger42.write(e),replica={};
      w.Danger42.read(replica,JSON.parse(JSON.stringify(s)));assert.equal(replica.duel.cast.z[0].x,a.z[0].x);
      if(!interrupt&&seen.size===n){e.gravityTimer=1.9;interrupt=true;}
    }
    assert.equal(seen.size,n);assert.equal(attacks.size,3);assert(spread&&interrupt);
    for(const e of gang.slice(1))g.killEnemy(e,h);
    for(let t=0;t<170;t++)gang[0].update(.04,g);
    assert(!gang[0].duel&&gang[0].alive);
  }
  console.log("OK | grupos de 2 a 5 anomalias, revezamento, dispersão, paralisia, morte e último sobrevivente");
}

function duels430(){
  const {g,w}=start(5),c=start(5),f=w.Fights;
  const names=["irkBoss","boss","guardBoss","baronBoss","iceBoss","dwarfBoss"];
  const totals=[],kit=new Set();
  for(const [i,name] of names.entries()){
    const floor=5*i+5;
    g.onlineRole="offline";g.loadFloor(floor);g.enemies=[];g.camX=380;
    const h=g.heroes[0];h.x=560;h.y=211;h.invuln=1e8;g.heroes[1].hidden=true;
    g._spawnWave(g.zones[0],0);
    const e=g.enemies[0],d=e.duel;assert.equal(e.type,name);
    assert.equal(d.total,[2,3,2,3,2,2][i]);
    let total=0;
    const step=()=>{if(!f.tick(e,.033,g))e.update(.033,g);};
    const wallet=g.purse(h),money=wallet.gold,coins=wallet.specialCoins;
    const got=new Set();
    for(let bar=1;bar<=d.total;bar++){
      assert.equal(d.bar,bar);assert(e.alive&&e.hp===e.maxHp);total+=e.maxHp;
      assert.equal(wallet.gold,money);assert.equal(wallet.specialCoins,coins);
      let first=true;
      for(let j=0;j<1030;j++){
        step();const a=d.cast;if(!a)continue;
        if(a.id==="sky"){
          const prev=e.hp;g.damageEnemy(e,500,h,{});assert.equal(e.hp,prev);
        }
        if(got.has(a.id))continue;
        got.add(a.id);kit.add(a.id);
        assert(a.z.length>0);
        for(const z of a.z)assert(z.at>a.t&&z.power>0&&z.rx>0&&z.ry>0);
        if(first||a.id==="sky"||a.id==="fault"){
          first=false;
          g.onlineRole="host";c.g.onlineRole="guest";
          const snap=JSON.parse(JSON.stringify(g.buildOnlineSnapshot([])));
          c.g.applyOnlineSnapshot(snap);
          const remote=c.g.enemies.find(q=>q.type===name);
          assert.equal(remote.duel.bar,bar);assert.equal(remote.duel.cast.id,a.id);
          assert.equal(remote.duel.cast.z[0].x,a.z[0].x);
          assert.deepEqual(JSON.parse(JSON.stringify(c.w.Fights.pack(remote))),JSON.parse(JSON.stringify(f.pack(e))));
          g.onlineRole="offline";
        }
      }
      for(let k=0;f.shield(e)&&k<155;k++)step();
      g.damageEnemy(e,1e8,h,{});
      if(bar<d.total){
        assert.equal(d.bar,bar+1);const hp=e.hp;
        g.damageEnemy(e,1e8,h,{});assert.equal(hp,e.hp);
        assert(e.alive&&!d.cast);
      }
    }
    assert(!e.alive&&got.size>=3,name);totals.push(total);
    if(i%2)assert(total>totals[i-1]);
  }
  assert.equal(kit.size,20);
  console.log("OK | seis encontros, 14 barras, 20 técnicas, chefes finais mais fortes, avisos sincronizados e recompensa só na vitória");
}

function fissures430(){
  const {g,w}=start(25);
  const [a,b]=g.heroes,e=g.spawnEnemy("iceBoss",337,210);
  for(const h of [a,b]){h.hidden=false;h.x=210;h.y=210;h.invuln=0;h.stats.dodgePct=0;h.stats.maxHp=h.hp=9999;}
  const step=dt=>{if(!w.Fights.tick(e,dt,g))e.update(dt,g);};
  g.damageEnemy(e,1e7,a,{});assert.equal(w.Fights.title(e),"IGNIS-CRYO");
  for(let j=0;j<60;j++)step(.04);
  assert.equal(e.duel.cast.id,"sky");const z=e.duel.cast.z[0],lock=z.x;
  a.x=b.x=85;step(.18);assert.equal(z.x,lock);
  while(e.duel.cast?.id==="sky")step(.04);
  const hp=e.hp;g.damageEnemy(e,20,a,{});assert(e.hp<hp);
  for(let j=0;j<150&&e.duel.cast?.id!=="fault";j++)step(.04);
  assert.equal(e.duel.cast.id,"fault");
  a.x=160;b.x=420;a.z=b.z=0;
  for(const h of [a,b]){h.state="idle";h.hp=9999;h.invuln=0;h.shieldOrbs=0;}
  while(e.duel.cast.t<1.21)step(.02);
  assert(a.tryJump(g));
  for(let k=0;k<23;k++){a.update(.02,g.input,g,b);step(.02);}
  assert.equal(a.hp,9999);assert(b.hp<9999);
  console.log("OK | Ignis-Cryo alterna intangibilidade e vulnerabilidade, fixa a mira e permite saltar o magma");
}


function soul450(){
  const {g,w}=start(1),A=w.SoulArts;
  for(let f=1;f<=30;f++){
    g.loadFloor(f);assert(!g.tavernDoor());
    g.tavernUnlockedThisSector=g.stairsOpen=true;
    assert.equal(!!g.tavernDoor(),[5,15,25].includes(f));
  }
  let last=[];
  for(let sec=1;sec<=3;sec++){
    const stock=g.shopStock(sec).filter(it=>it.templateId.startsWith("inn_"));
    assert.equal(stock.length,6);
    for(const [i,item] of stock.entries()){
      assert.equal(item.tier,sec);assert(item.desc.includes(" · "));
      assert.equal(item.icon,64+(sec-1)*6+i);
      if(last.length)for(const k of Object.keys(item.stats))assert(item.stats[k]>last[i].stats[k]);
    }
    last=stock;
  }
  assert.equal(A.heroes.length,11);
  for(const id of A.heroes){
    const {w,g,key}=gameContext();g.selectedHeroId=id;g.soloNoAlly=true;g.startNewRun();
    const h=g.heroes[0],a=w.SoulArts;assert.equal(h.id,id);
    g.state="PLAYING";
    g.specialCoins=10;assert(!a.learn(g,h,0,0,false));assert(!a.cast(h,g));
    g._recordFloorConquered(1);g._recordFloorConquered(1);g._recordFloorConquered(5);
    assert(!("fragments" in h.skills));assert(!/fragmento|FRAG\. DE ALMA/i.test(g._lastConquestMsg||""));
    g.specialCoins=15;
    for(const s of [0,1]){
      for(let r=0;r<3;r++){
        g.state="TAVERN";
        assert(a.learn(g,h,s,r,false));assert(!a.learn(g,h,s,r,false));
        assert.equal(a.rank(h,s),r+1);
        g.state="PLAYING";
        g.enemies=[];const e=g.spawnEnemy("skeleton",h.x+50,h.y);e.hp=e.maxHp=5000;
        h.state="idle";h.soulCd=0;
        assert(a.cast(h,g),id+" "+s);assert(!a.cast(h,g));
        if(!s)assert(e.hp<5000,id);assert.equal(h.soulCd,10-r);
        assert.equal(g.buildOnlineSnapshot([]).h[0].soulFx.s,s);
      }
      g.state="TAVERN";
      assert(!a.learn(g,h,s,3,false));
    }
    assert.equal(g.specialCoins,3);assert(!("fragments" in h.skills));
    assert(a.learn(g,h,0,3,true));assert.equal(h.soulCd,8);
    g.modals.skillTab="personal";
    const skHtml=g.modals._renderSkills();
    assert(!/Alma \[L\]|Fragmentos de Alma/i.test(skHtml));
    g.modals.tavernTab="annex";
    const tvHtml=g.modals._renderTavern();
    assert(tvHtml.includes("[L]")&&tvHtml.includes("◆"));
    const {g:back}=gameContext();const saveObj=g._buildSaveDataObject();
    saveObj.heroes[0].skills.fragments=99;
    back.loadSavedRun(saveObj);
    assert.equal(back.heroes[0].skills.soulRanks.join(","),"3,3");assert.equal(back.heroes[0].soulCd,8);
    assert(!("fragments" in back.heroes[0].skills));
    g.state="PLAYING";
    h.soulFx=null;h.soulCd=0;key("KeyL");g.update(.016);assert(h.soulFx,id+" L");
  }
  console.log("OK | 30 andares, 18 itens, 22 técnicas [L] na Taverna com moedas especiais (1/2/3 ◆), sem fragmentos e salvamento");
}

function sprites451(){
  const {w,g}=start(1),A=w.SoulArts, c=g.ctx;
  const sheets=Object.fromEntries(A.heroes.map(id=>[id,{id,width:id==="rendall"?1152:1536}]));
  const casts=[{}, {}, {}],calls=[];
  const sprites={...sheets,casts};
  c.drawImage=(...args)=>calls.push(args);
  function draw(h){
    calls.length=0;
    h.draw(c,0,sprites,.2,false,false);
    return calls.filter(([s])=>s.id);
  }
  for(const [i,id] of A.heroes.entries()){
    const h=new w.Hero(id,210,190,false);
    const [base]=draw(h);
    assert.equal(base[0],sheets[id]);
    for(const facing of [-1,1]){
      h.facing=facing;
      for(const kind of ["combo","attack","tactic"]){
        const steps=new Set();
        for(let f=0;f<6;f++){
          h.comboPose=kind==="combo"?.36-(f+.5)*.06:0;
          h.soulFx=kind==="combo"?null:{t:(f+.5)*.11,x:h.x,y:h.y,points:[],s:+(kind==="tactic"),r:1};
          const action=A.pose(h);
          assert.equal(action.kind,kind);
          assert.equal(action.phase,f);
          const body=draw(h);
          assert.equal(body.length,1,id+" usa só um corpo");
          const [frame]=body;
          assert.equal(frame[0],sheets[id],id+" manteve a folha original");
          assert.deepEqual(frame.slice(2),base.slice(2),id+" manteve o tamanho e a âncora originais");
          assert(frame[1]>=0&&frame[1]+frame[3]<=frame[0].width);
          steps.add(frame[1]);
          const particle=calls.find(call=>call[0]===casts[i>>2]&&call[2]===i%4*192);
          assert(particle&&particle[1]===f*192&&calls.indexOf(particle)<calls.indexOf(frame),id+" efeito atrás do corpo");
        }
        assert(steps.size>=3,id+" "+kind+" alterna as poses");
      }
    }
    h.state="hurt";assert.equal(A.pose(h),null);
    h.state="idle";h.soulFx.t=.66;assert.equal(A.pose(h),null);
  }
  const king=new w.Hero("kingdra",200,190,false);
  king.mimicTimer=10;king.mimicId="kirk";king.comboPose=.2;
  assert.equal(draw(king)[0][0],sheets.kirk);
  assert(!calls.some(([s])=>casts.includes(s)));
  const dwarf=new w.Hero("rendall",200,190,false);
  dwarf.ultTime=1;dwarf.comboPose=.16;
  assert.equal(draw(dwarf)[0][1],8*128);
  const alien=new w.Hero("alien",200,190,false);
  alien.melee=true;alien.soulFx={t:.255,s:0,points:[],x:200,y:190};
  assert.equal(draw(alien)[0][1],8*128);
  console.log("OK | 11 sprites originais em 198 quadros, nos dois sentidos, cópia, máscara X e garras");
}

function arena460(id){
  const ctx=gameContext(),{g}=ctx;
  g.selectedHeroId=id;g.soloNoAlly=true;g.startNewRun();
  const h=g.heroes[0];assert.equal(h.id,id);
  Object.assign(h,{x:155,y:207,facing:1,invuln:0});
  h.stats.critChance=0;h.stats.dodgePct=0;h.stats.armorPct=0;h.stats.orbPower=0;h.stats.comboDmgPct=0;
  g.enemies=[];g.props=[];
  const spawn=dx=>{
    const e=g.spawnEnemy("skeleton",h.x+dx,h.y);
    e.hp=e.maxHp=50000;
    e.update=()=>{};
    return e;
  };
  const step=(n=1,dt=.016)=>{
    while(n--){g.time+=dt;g.update(dt);g.input.endFrame();g.input2.endFrame();}
  };
  return {...ctx,h,spawn,step};
}

function combos460(){
  const ids=gameContext().w.SoulArts.heroes;
  const expected=[3,5,3,6,5,4,3,3,3,3,3];
  for(const [row,id] of ids.entries()){
    const {w,g,h,spawn,step}=arena460(id),C=w.BaseCombat;
    const e=spawn(40),second=spawn(112);
    const impacts=()=>g.vfx.spriteAnims.filter(a=>a.sheetKey==="impact");
    const n=expected[row];
    assert.equal(C.kits[id].n,n);
    for(let i=1;i<=n;i++){
      assert.equal(C.info(h).next,i,id+" próximo ataque");
      h.x=155;h.state="idle";h.attackCooldown=0;h.energy=0;h.facing=1;
      g.vfx.spriteAnims=[];g.heroProjectiles=[];
      e.z=0;e.vz=0;e.hurtStreak=0;e.poiseTimer=0;
      const hp=e.hp;
      assert(h.tryAttack(g),id+" ataque "+i);
      const b=h.basicStrike;
      assert.equal(b.step,i,id+" contador");
      assert.equal(b.last,i===n);
      if(i===1){
        assert(h.lightSwing,id);
        for(let f=0;f<6;f++){
          h.lightSwing=1-(f+.5)/6;
          const p=w.SoulArts.pose(h);
          assert.equal(p.kind,"light");assert.equal(p.phase,f);
          assert(p.frame>=0&&p.frame<(id==="rendall"?9:12));
        }
        h.lightSwing=1;
      }
      if(id==="nayel")assert(g.heroProjectiles.every(p=>p.basic===b));
      for(let ticks=0;!b.hit&&ticks<36;ticks++)step();
      assert(b.hit&&hp>e.hp,id+" acerto "+i);
      const fx=impacts();
      assert.equal(fx.length,1,id+" um impacto por golpe");
      assert.equal(fx[0].row,row);assert.equal(fx[0].frameCount,6);assert.equal(fx[0].fps,20);
      assert.equal(h.basicFlash>0,i===n);
      if(i===n)assert.equal(C.info(h).next,1);
    }
    if(id==="dravok"){
      assert(h.brace>0);const hp=h.hp;h.takeDamage(20,h.x+5,g,false);
      assert.equal(hp-h.hp,14);assert(!h.brace);assert.equal(impacts().at(-1).row,11);
    }
    if(id==="kirk")assert(h.attackCooldown<=.45&&h.attackCooldown>.35);
    if(id==="nayel")assert(e.slowTimer>1.9);
    if(id==="dravok2")assert(second.hp<second.maxHp);
    if(id==="irk")assert(e.weakenTimer>1.5);
    if(id==="kingdra")assert(second.slowTimer>1.9);
    if(id==="thalion")assert(e.burnTimer>2.5);
    if(id==="tyler"){
      assert(h.gust>1);assert.equal(second.hp,second.maxHp);
      h.attackCooldown=0;assert(h.tryAttack(g));assert(!h.gust);assert(second.hp<second.maxHp);
    }
    if(id==="noctoris"){
      assert.equal(h.energy,12);
      g.damageEnemy(second,1,h,{basic:h.basicStrike});assert.equal(h.energy,12);
    }
    if(id==="alien"){
      assert.equal(h.markUid,e.uid);assert(h.markTime>2.9);const hp=e.hp;
      h.attackCooldown=0;assert(h.trySpecial2(g)&&h.melee);assert(h.tryAttack(g));assert(!h.markTime);
      assert.equal(hp-e.hp,Math.round(h.stats.atk*1.5*1.35));
    }
    if(id==="rendall"){assert.equal(e.state,"stun");assert.equal(e.stateTimer,.45);assert(e.vz>0);}
    g.loadFloor(2);assert(!h.basicStrike&&!h.markTime&&!h.gust&&!h.brace);
  }
  console.log("OK | acertos reais dos 11 combos, 66 fases de ataque, 12 animações e bônus individuais");
}

function input460(){
  const {g,w,h,key,step,spawn}=arena460("kingdra");
  const foe=spawn(-41);
  key("KeyA");key("KeyJ");step();key("KeyA",false);
  assert.equal(h.facing,-1);assert(foe.hp<foe.maxHp);
  step(64);assert.equal(h.basicStrike.step,2,"J mantido");
  key("KeyJ",false);step(68);assert.equal(h.basicStrike.step,2,"soltou");
  h.attackCooldown=.12;g.input.pressVirtual("atk");g.input.releaseVirtual("atk");step(9);
  assert.equal(h.basicStrike.step,3,"toque antes da recarga");
  h.attackCooldown=.3;key("KeyJ");key("KeyJ",false);step(23);assert.equal(h.basicStrike.step,3,"toque expirou");
  step(125);assert.equal(w.BaseCombat.info(h).next,1);
  Object.assign(h,{state:"jump",z:3,vz:-90,jumpsLeft:0});
  key("Space");key("Space",false);step(5);assert(h.z>0&&h.vz>0,"pulo ao tocar o solo");
  Object.assign(h,{z:0,vz:0,state:"idle",attackCooldown:.1});
  key("KeyJ");step();g.modals.open("skills");g.modals.close();step(14);
  assert(!h.repeatBasic&&!h.atkBuffer&&!h.attackCooldown);
  key("KeyJ",false);key("KeyJ");key("KeyJ",false);
  w.requestAnimationFrame=()=>{};g.render=()=>{};g.hitstop=.03;
  const time=g._lastTs;g.loop(time+35);assert(g.input.justPressed("atk"));
  g.loop(time+51);assert(!g.input.justPressed("atk"));assert(h.attackCooldown>0);
  const b=arena460("dravok");
  b.key("KeyJ");b.step(28);b.key("KeyU");b.step(50);
  assert(b.h.guarding&&b.h.state==="guard","segurar ATQ não cancela a guarda");
  b.key("KeyJ",false);b.key("KeyJ");b.step();assert.equal(b.h.state,"shieldBash");
  console.log("OK | direção, J mantido e solto, ATQ por toque, expiração, pulo, menu, pausa de impacto e guarda");
}

function contact460(){
  const {w,g,h,spawn}=arena460("kingdra"), C=w.BaseCombat;
  const e=spawn(44),other=spawn(94);
  g.state="ROOM";g.roomScene.clearPath=(x,y,tx)=>tx!==other.x;
  h.comboStep=3;h.comboReset=1;assert(h.tryAttack(g));
  const b=h.basicStrike;
  assert(!b.hit&&!h.basicFlash);
  e.duel={change:1};g.damageEnemy(e,10,h,{basic:b});assert(!b.hit);
  e.duel=null;e.rebirth=.2;g.damageEnemy(e,10,h,{basic:b});assert(!b.hit);
  e.rebirth=0;g.damageEnemy(e,10,h,{});assert(!b.hit);
  g.damageEnemy(e,10,h,{basic:b});assert(b.hit&&h.basicFlash>0);
  assert(!other.slowTimer,"a maré não atravessa a parede");
  const a=arena460("tyler");a.h.parry=1;a.h.takeDamage(12,0,a.g,false);
  assert(a.g.vfx.spriteAnims.some(f=>f.sheetKey==="impact"&&f.row===11));
  const actual=[],atlas={};g.vfx.sheets.impact=atlas;
  g.ctx.drawImage=(s,x,y)=>{if(s===atlas)actual.push([x,y]);};
  for(let i=0;i<6;i++){g.vfx.spriteAnims.find(a=>a.sheetKey==="impact").elapsed=(i+.25)/20;g.vfx.drawSpriteAnims(g.ctx,0);}
  assert.deepEqual(actual,Array.from({length:6},(_,i)=>[i*96,5*96]));
  const host=arena460("alien"),guest=gameContext().g;
  guest.onlineRole="guest";guest.netCoop.mySlotIdx=0;
  host.g.onlineRole=host.g.netCoop.role="host";host.g.netCoop.status="playing";host.h.onlineSlotIdx=0;
  const target=host.spawn(39);
  for(let i=0;i<3;i++){host.h.attackCooldown=0;assert(host.h.tryAttack(host.g));}
  const ev=host.g.netCoop.pendingEvents.filter(a=>a[0]==="spr"&&a[1]==="impact");
  assert.equal(ev.length,3);
  guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(host.g.buildOnlineSnapshot(ev))));
  const copy=guest.heroes[0];
  assert.equal(copy.markUid,target.uid);assert.equal(copy.basicStrike.step,3);
  assert.equal(C.info(copy).name,C.info(host.h).name);
  assert(guest.vfx.spriteAnims.some(a=>a.sheetKey==="impact"&&a.row===9));
  console.log("OK | paredes, escudos, renascimento, seis recortes de Kingdra e sincronização de mira e impactos");
}

function cadence460(){
  for(const id of gameContext().w.SoulArts.heroes){
    const {w,g,h,spawn,step}=arena460(id);
    spawn(53);
    const observed=[];
    const attack=h.tryAttack.bind(h);
    h.tryAttack=game=>{
      const fired=attack(game);
      if(fired)observed.push(h.basicStrike);
      return fired;
    };
    g.input.pressVirtual("atk");
    for(let t=0;t<420&&!h.basicFlash;t++)step();
    g.input.releaseVirtual("atk");
    step(90);
    const n=w.BaseCombat.kits[id].n;
    assert.deepEqual(observed.map(b=>b.step),Array.from({length:n},(_,i)=>i+1),id+" segurando ATQ");
    assert(observed.at(-1).hit,id+" finalizou");
  }
  const b=arena460("noctoris");
  b.h.energy=0;b.h.comboReset=1;b.w.BaseCombat.begin(b.h,2);
  assert(b.h.tryAttack(b.g));assert(!b.h.basicStrike.hit&&!b.h.basicFlash&&!b.h.energy,"errar não recupera MP");
  const p=arena460("kingdra");
  p.g.coopEnabled=true;
  const h2=new p.w.Hero("tyler",178,206,false);p.g.heroes.push(h2);
  p.g.input2.pressVirtual("atk");p.step(32);p.g.input2.releaseVirtual("atk");
  assert.equal(h2.basicStrike.step,2);assert(!p.h.basicStrike);
  const a=arena460("thalion");
  const wall=a.spawn(77);a.g.state="ROOM";a.g.roomScene.clearPath=(x,y,tx)=>tx<200;
  a.h.roomAim=[1,0];a.h.comboStep=2;a.h.comboReset=1;
  assert(a.h.tryAttack(a.g));a.w.HeroKits.thalion.update(a.h,.46,a.g);
  assert.equal(wall.hp,wall.maxHp);assert(!a.h.basicFlash);
  const m=arena460("kingdra");
  m.h.mimicTimer=5;m.h.mimicId="kirk";m.h.tryAttack(m.g);
  assert(!m.h.basicStrike&&!m.w.BaseCombat.info(m.h));
  console.log("OK | sequências completas com ATQ mantido, erro sem mana, P2, portal bloqueado e cópia");
}

function guardians431(){
  const {w,g,key}=gameContext(),account=w.EldoriaAccount;
  const owner={mode:"account",username:"Hooster323",keyHex:"fixture"};
  account._session={mode:"guest",displayName:"Hooster323"};
  w.RosterV7.setUnlockedIds(["adm"]);
  assert(!w.RosterV7.isUnlocked("adm"));g.selectedHeroId="adm";g.startNewRun();
  assert.notEqual(g.heroes[0].id,"adm");
  account._session=owner;g.selectedHeroId="adm";g.selectedPartnerId="kingdra";g.startNewRun();
  const [h,k]=g.heroes;assert.equal(h.id,"adm");assert(g.practice);
  g.enemies=[];g.props=[];h.facing=1;h.invuln=0;const life=h.hp,mana=h.energy;
  h.takeDamage(999999,h.x,g,true,{lethal:true,ignoreInvuln:true,wipeAllLives:true});
  h._handleDeath(h.x,g,{wipeAllLives:true});assert.equal(h.lives,5);assert.equal(h.hp,life);
  const cash=g.gold,coins=g.specialCoins;g.gold-=36000;g.specialCoins-=40;
  assert.equal(g.gold,cash);assert.equal(g.specialCoins,coins);assert(cash>1e10&&g.purse(k).gold<1000);
  const wave=[43,87,135,200].map(d=>g.spawnEnemy("guard",h.x+d,h.y));
  assert(h.tryAttack(g));assert(!wave[0].alive&&wave[1].alive);assert.equal(h.robe,0);
  assert(h.trySecondary(g,true));assert(!wave[1].alive&&!wave[2].alive&&wave[3].alive);assert.equal(h.robe,2);
  const boss=g.spawnEnemy("iceBoss",h.x+55,h.y);assert(h.trySuper(g));assert(!wave[3].alive&&!boss.alive);
  assert(h.energy>=mana&&h.energy===h.stats.maxMana);assert.equal(g.score,0);
  for(let i=0;i<16;i++){
    k.energy=k.stats.maxMana;k.mimicCd=0;assert(k.trySpecial2(g));assert.notEqual(k.mimicId,"adm");w.V4.finishCopy(k);
  }
  const rec=w.EldoriaRecords;rec.resetForTests();g.runElapsedSec=35;g._commitPlayTimeDelta();g._recordFloorConquered(2);
  assert.equal(rec.recordRun(g,"victory"),null);assert.equal(rec.recordFloorConquest(g,2,2,2),null);
  assert.equal(rec.getState().totalRuns,0);assert.equal(rec.getState().totalPlayTimeSec,0);
  assert.equal(rec.getState().globalRuns.length,0);assert.equal(g.floorSplits.length,0);
  const data=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  assert(!gameContext().g.loadSavedRun(data));
  const restored=gameContext();restored.w.EldoriaAccount._session=owner;
  assert(restored.g.loadSavedRun(data));assert(restored.g.practice);assert.equal(restored.g.gold,cash);
  g.roomScene.enter("s1_catacomb",{});key("KeyI");g.update(.03);key("KeyI",false);g.input.endFrame();
  assert(g.roomScene.getMissionProgress().complete);assert.equal(h.robe,1);
  assert(h.trySpecial2(g));assert(h.veil);h.x=h.y=45;g.roomScene.clampEntityPos(h);assert.equal(h.x,45);
  h.seals.sp2=0;assert(h.trySpecial2(g));assert(!h.veil&&g.roomScene.isWalkable(h.x,h.y,11));
  g.loadFloor(13);g.roomScene.enter("s2_metro",{});h.seals.sp1=0;
  assert(h.trySpecial1(g));assert(g.roomScene.terminalDone&&g.roomScene.getMissionProgress().complete);
  g.loadFloor(26);const ev=g.collapseEvent;
  assert(ev.active);h.invuln=0;h.x=125;h.z=0;const before=h.hp;
  ev.obstacles=[{kind:"pit",x:121,y:h.y,w:50,h:60,hitIds:new Set()}];
  ev.update(.03,g);assert.equal(h.hp,before);assert(!h.downed);
  ev.collapseEdgeX=h.x+1;ev.update(.03,g);assert.equal(h.hp,before);assert.equal(h.lives,5);
  account._session={mode:"guest"};g.update(.02);assert.equal(g.state,"TITLE");
  const host=gameContext();host.w.EldoriaAccount._session=owner;
  host.g.startOnlineHostRun([{slotIdx:0,heroId:"adm"},{slotIdx:1,heroId:"adm",name:"Hooster323"}]);
  assert(host.g.practice&&host.g.heroes[0].id==="adm"&&host.g.heroes[1].id!=="adm");
  host.g.addOnlineHeroMidRun({slotIdx:2,heroId:"adm",peerId:"fake",name:"Hooster323"});
  assert(!host.g.heroes.slice(1).some(hero=>hero.id==="adm"));
  const guest=gameContext().g;guest.onlineRole="guest";guest.netCoop.mySlotIdx=1;
  host.g.heroes[0].trySpecial2(host.g);guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(host.g.buildOnlineSnapshot([]))));
  assert(guest.practice&&guest.heroes[0].veil&&guest.heroes[0].robe===1);
  console.log("OK | ADM, conta, formas, execução, moedas, chaves, colisão, Kingdra, salas e placares");
}

function labyrinth431(){
  const {w,g,key}=start(7),F=w.Fauno,h=g.heroes[0];g.heroes[1].hidden=true;
  assert.equal(g.spawnEnemy("watcher",120,170),null);
  g.faunFloor=7;g.faunSeed=82;
  const m=F.enter(g);m.intro=0;Object.assign(h,F.center(56));h.invuln=0;
  const before=m.grid.join(""),p=m.planShift(g,h);assert(p&&m.applyShift(g,p));
  assert.notEqual(before,m.grid.join(""));assert.equal(m.toExit.order.length,m.grid.reduce((a,b)=>a+b));
  for(const c of m.cages)assert(m.toExit.prev[c.i]>=0);
  const sample=m.pack(true);assert.equal(new F.Maze(m.seed).read(sample).grid.join(""),m.grid.join(""));
  m.handCD=0;m.structures(g,.02,[h]);assert(m.hands.length);
  m.structures(g,.92,[h]);assert(h.bound>2);
  const x=h.x;key("KeyD");g.update(.03);key("KeyD",false);assert.equal(h.x,x);
  for(let i=0;i<47;i++)g.update(.05);assert.equal(h.bound,0);
  m.age=179.9;g.update(.04);assert.equal(m.heads.length,0);
  g.update(.07);assert.equal(m.heads.length,1);
  for(let i=0;i<100&&!h.rat;i++)g.update(.04);
  assert(h.rat);assert.equal(h.stats.maxHp,12);assert.equal(h.hp,12);
  for(const fn of ["tryAttack","trySpecial1","trySpecial2","trySuper","tryElementalSpell","tryArtifactSkill"])assert.equal(h[fn](g),false);
  const e=g.spawnEnemy("watcher",h.x+20,h.y);g.damageEnemy(e,500,h,{});assert(e.alive);g.enemies=[];
  const startCell=F.cell(h.x,h.y);
  key("KeyU");g.update(.01);g.input.endFrame();key("KeyU",false);assert.equal(h.rat.cd,120);
  for(let i=0;i<32;i++)g.update(.05);
  assert.equal(m.toExit.steps[F.cell(h.x,h.y)],m.toExit.steps[startCell]-5);
  key("KeyI");key("KeyU");g.update(.03);g.input.endFrame();key("KeyI",false);key("KeyU",false);
  assert(h.rat.scan>6&&!h.rat.under&&h.rat.cd>118);
  const saved=JSON.parse(JSON.stringify(g._buildSaveDataObject())),c=gameContext();
  assert(c.g.loadSavedRun(saved));const recovered=c.g.heroes[0];
  assert.equal(recovered.rat.cd,h.rat.cd);assert.equal(recovered.stats.maxHp,12);assert.equal(c.g.maze.grid.join(""),m.grid.join(""));
  g.onlineRole="host";g.heroes.forEach((a,i)=>a.onlineSlotIdx=i);
  const guest=gameContext().g;guest.onlineRole="guest";guest.netCoop.mySlotIdx=1;
  guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
  assert.equal(guest.heroes[0].rat.cd,+h.rat.cd.toFixed(1));assert.equal(guest.maze.grid.join(""),m.grid.join(""));
  h.invuln=0;h.takeDamage(30,h.x,g,false);assert(h.downed&&h.rat);
  for(let i=0;i<37;i++)g.update(.05);assert(!h.downed&&h.rat&&h.hp===12);
  Object.assign(h,F.center(m.end));key("KeyE");g.update(.02);key("KeyE",false);
  assert(!g.maze&&!h.rat&&h.stats.maxHp>12&&h.hp>12);
  console.log("OK | machado, alcance das gaiolas, mãos, 180 s, mordida, toca, faro, salvamento, rede, morte e portal");
}

function axe431(){
  const {g,w}=start(6),F=w.Fauno,h=g.heroes[0];g.enemies=[];
  let shifts=0;
  for(let n=1;n<=60;n++){
    const m=new F.Maze(n*227),count=m.toExit.order.length,replica=new F.Maze(m.seed);
    for(let j=0;j<10;j++){
      Object.assign(h,F.center(m.toExit.order[30+93*j]));
      const p=m.planShift(g,h);
      if(p&&m.applyShift(g,p))shifts++;
      assert.equal(m.toExit.order.length,count);
      assert.equal(m.grid.reduce((a,b)=>a+b),count);
      assert(m.isWalkable(h.x,h.y)&&m.isWalkable(m.hunter.x,m.hunter.y));
      for(const c of m.cages)assert(m.toExit.prev[c.i]>=0);
      replica.read(JSON.parse(JSON.stringify(m.pack())));
      assert.equal(replica.grid.join(""),m.grid.join(""));
    }
  }
  assert(shifts>400);
  const maze=F.enter(g);maze.intro=0;maze.axeCD=0;maze.shiftNext=false;
  h.invuln=0;const hp=h.hp;maze.structures(g,.04,[h]);assert(maze.quake&&!maze.quake.struck);
  maze.structures(g,1,[h]);assert.equal(h.hp,hp);maze.structures(g,.7,[h]);assert(h.hp<hp);
  console.log("OK | "+shifts+" mudanças de paredes em 60 mapas, dano só após o aviso e sincronização de rotas");
}

function media431(){
  const {w}=gameContext(),sound=new w.SoundEngine();
  w.Audio=class{
    constructor(src){this.src=src;assert(fs.statSync(src.split("?")[0]).size>1024);}
    play(){this.paused=false;return Promise.resolve();}
    pause(){this.paused=true;}
  };
  sound.unlocked=true;sound.ctx={state:"running",currentTime:0};
  sound.startBGM("maze");sound.sfx("rat");
  assert(sound.mazeTrack.loop&&!sound.mazeTrack.paused&&!sound.squeak.paused);
  sound.toggleMute();assert.equal(sound.mazeTrack.volume,0);assert.equal(sound.squeak.volume,0);
  sound.setVolumes(60,40,false);assert(sound.mazeTrack.volume>0&&sound.squeak.volume>0);
  sound.stopBGM();assert(sound.mazeTrack.paused&&sound.squeak.paused);
  for(const k of ["adm","sombras","prisioneiros"])assert(fs.statSync(w.ELDORIA_ASSETS[k].split("?")[0]).size>1000);
  console.log("OK | arquivos de arte, trilha em repetição, som de rato, volume e mudo");
}

// Hunter and cage use world coordinates. Hero and keeper sprites subtract
// the horizontal camera offset internally. Check their shared depth pass.
function mazeCamera431(){
  const {w,g}=start(7),F=w.Fauno,h=g.heroes[0],frame={};
  g.faunSeed=87;g.heroes[1].hidden=true;
  const m=F.enter(g);m.intro=0;g.sprites={fauno:frame};
  h.draw=()=>{};
  for(const i of [56,640]){
    const p=F.center(i);
    Object.assign(h,p);Object.assign(m.hunter,{x:p.x+23,y:p.y});
    m.cages=[{n:0,x:p.x-25,y:p.y,i}];
    let offset=0,beast,prisoner;
    const stack=[],noop=()=>{},gradient=()=>({addColorStop:noop});
    const c=new Proxy({
      save(){stack.push(offset)},restore(){offset=stack.pop()},translate(x){offset+=x},
      createRadialGradient:gradient,createLinearGradient:gradient,
      drawImage(sheet){if(sheet===frame)beast=offset},
      fillText(s,x){if(s==="Mira"&&prisoner===undefined)prisoner=offset+x}
    },{get:(o,k)=>o[k]??noop});
    F.render(g,c);assert.equal(beast,263);assert.equal(prisoner,215);
    assert.equal(offset,0);assert.equal(stack.length,0);
  }
  console.log("OK | posições do Minotauro e da gaiola com a câmera perto e longe da entrada");
}

function admAndMinimap480(){
  const {w,g,key}=gameContext(),account=w.EldoriaAccount,T=w.Trinity,F=w.Fauno;
  const owner={mode:"account",username:"Hooster323",keyHex:"fixture"};
  // Non-ADM cannot teleport
  g.selectedHeroId="dravok";g.startNewRun();
  assert(!g.modals._renderMap().includes("adm-tp-floor"));
  assert.equal(T.teleportFloor(g,26),false);
  assert.equal(T.teleportRoom(g,"fauno"),false);

  // ADM [L] Dízimo deals exact 25% of target maxHp without skipping boss bars
  account._session=owner;g.selectedHeroId="adm";g.selectedPartnerId="kingdra";g.startNewRun();
  const h=g.heroes[0];assert.equal(h.id,"adm");
  assert(!w.SoulArts.hasKit(h));assert(!w.SoulArts.cast(h,g));
  g.enemies=[];h.facing=1;
  const foe=g.spawnEnemy("guard",h.x+60,h.y);const fMax=foe.maxHp;const fStep=Math.ceil(fMax*0.25);
  assert(T.cast(h,g,"pct"));
  assert.equal(foe.hp,Math.max(0,fMax-fStep));
  assert(h.seals.pct>1.0);
  // Cooldown blocks immediate recast; KeyL works after cooldown
  assert.equal(T.cast(h,g,"pct"),false);
  h.seals.pct=0;key("KeyL");g.update(.02);key("KeyL",false);g.input.endFrame();
  assert.equal(foe.hp,Math.max(0,fMax-2*fStep));
  // Multi-bar boss: 4 hits of 25% drop bar 1 -> bar 2 instead of executing
  g.enemies=[];g.loadFloor(25);
  const boss=g.spawnEnemy("iceBoss",h.x+55,h.y);
  assert(boss.duel&&boss.duel.total>=2);const startBar=boss.duel.bar;const bStep=Math.ceil(boss.maxHp*0.25);
  for(let n=0;n<3;n++){h.seals.pct=0;assert(T.cast(h,g,"pct"));}
  assert.equal(boss.duel.bar,startBar);assert.equal(boss.hp,Math.max(0,boss.maxHp-3*bStep));
  h.seals.pct=0;assert(T.cast(h,g,"pct"));
  assert(boss.alive&&boss.duel.bar>startBar,"Dízimo must advance boss bar without executing");
  // [P] Trindade still executes multi-bar boss completely
  h.seals.sup=0;assert(h.trySuper(g));assert(!boss.alive);

  // ADM Teleporter ([R] opens map, floors, 7 rooms, fauno, taverns, city)
  assert(h.tryElementalSpell(g));assert.equal(g.modals.openType,"map");
  const mapHtml=g.modals._renderMap();
  assert(mapHtml.includes("adm-tp-floor")&&mapHtml.includes("adm-tp-room"));
  const uniqRooms=[...new Set(Object.values(w.ROOM_DEFS_V11||{}).map(r=>r.id))];
  assert.equal(uniqRooms.length,7);
  for(const rid of uniqRooms)assert(mapHtml.includes(`data-room="${rid}"`),rid+" missing in teleporter");
  assert(T.teleportFloor(g,26));assert.equal(g.floor,26);assert(g.collapseEvent.active);
  assert(T.teleportFloor(g,30));assert.equal(g.floor,30);
  assert(T.teleportRoom(g,"s3_frost_manor"));assert.equal(g.state,"ROOM");assert.equal(g.roomScene.activeRoomId,"s3_frost_manor");
  assert(T.teleportRoom(g,"tavern_2"));assert.equal(g.state,"TAVERN");assert.equal(g.floor,15);
  assert.match(g.visit(h,"arena",0),/ADM/);
  assert(T.teleportRoom(g,"city"));assert.equal(g.modals.openType,"city");
  assert(T.teleportRoom(g,"fauno"));assert(g.maze&&g.maze.intro===0);

  // Minimap stays hidden during Fauno unless hint (m.hint > 0) or FARO (rat.scan > 0) is active
  const checkHud=(labelWanted,heroObj,expectSeen=true)=>{
    let seen=false,depth=0;const noop=()=>{},grad=()=>({addColorStop:noop});
    const ctx=new Proxy({
      save(){depth++},restore(){depth--},createRadialGradient:grad,createLinearGradient:grad,
      fillText(s){if(String(s).includes(labelWanted))seen=true;}
    },{get:(o,k)=>o[k]??noop});
    const prev=g.heroes[0];g.heroes[0]=heroObj;
    F.render(g,ctx);
    g.heroes[0]=prev;
    assert.equal(seen,expectSeen,`expected HUD label ${labelWanted} visible=${expectSeen}`);
    assert.equal(depth,0,"unbalanced canvas save/restore");
  };
  g.maze.hint=0;
  checkHud("MINIMAPA",h,false);
  g.maze.hint=3.5;
  checkHud("MINIMAPA",h,true);
  g.maze.hint=0;
  const ratHero=new w.Hero("dravok",h.x,h.y,false);ratHero.rat={hp:100,cd:0,scan:5,under:0,step:0};
  checkHud("FARO",ratHero,true);

  // Safe UI rendering for ADM (skills, equip, tavern annex, codex, DragonInn)
  g.maze=null;g.modals.skillTab="personal";g.modals.skillHeroIdx=0;assert(g.modals._renderSkills().includes("ADM"));
  g.modals.equipHeroIdx=0;g.modals.open("equip");g.modals.close();
  g.modals.tavernTab="annex";assert(g.modals._renderTavern().includes("ADM"));
  g.modals.open("codex");assert(g.modals._renderCodex().includes("Dízimo"));g.modals.close();
  g.sprites.inns=[{width:1536,height:1024},{width:1536,height:1024}];
  const oldGrad=g.ctx.createLinearGradient;g.ctx.createLinearGradient=()=>({addColorStop(){}});
  g.state="INN_LOADING";g.innClock=2.0;g.renderWorld();g.state="PLAYING";
  g.ctx.createLinearGradient=oldGrad;
  console.log("OK | 4.8.0: ADM [L] Dízimo 25%, [R]/[M] Teleporte (andares/salas/Fauno/tavernas/cidade), minimapa/faro e modais seguros");
}

function collapse490(){
  // 1. Bottom corridor actively guarded across 80 spawns + top gates guard bottom exit
  {
    const {g}=start(26),ev=g.collapseEvent;
    ev.obstacles=[];ev.nextObstacleX=400;ev.spawnIdx=0;
    for(let i=0;i<80;i++)ev._spawnNextObstacle(Math.floor(i/14)%6);
    const botHazards=ev.obstacles.filter(o=>["iceSpike","steamGeyser","boulder","fallingPillar"].includes(o.kind)&&o.y>=236&&Math.abs(246-o.y)<o.h*0.52);
    assert(botHazards.length>=15,"expected >=15 bottom-lane hazards, got "+botHazards.length);
    const topGates=ev.obstacles.filter(o=>o.kind==="gate"&&o.y<210);
    assert(topGates.length>=6,"expected top gates");
    for(const gate of topGates){
      assert(ev.obstacles.some(o=>o.kind!=="gate"&&o.x>gate.x&&o.x<=gate.x+70&&o.y>=236),"missing bottom guard hazard after top gate @"+gate.x);
    }
    assert(ev.obstacles.some(o=>o.kind==="boostPad"),"missing boostPads");
    assert(ev.obstacles.some(o=>o.kind==="lavaWave"&&o.safeY>=166&&o.safeY<=254),"missing lavaWave safeY bridge");
  }

  // 2. Single-jump clears every pit width (34, 39, 44) with >=18px safe takeoff window for slowest & fastest heroes
  for(const id of ["dravok","rendall","kirk","dravok2"]){
    const {g,key}=start(26);
    g.selectedHeroId=id;g.soloNoAlly=true;g.startNewRun();g.loadFloor(26);
    const h=g.heroes[0],ev=g.collapseEvent;
    for(const w of [34,39,44]){
      let safeCount=0;
      for(let tx=250;tx<=296;tx++){
        h.x=tx;h.y=210;h.z=0;h.vz=0;h.vx=h.stats.speed;h.state="walk";h.invuln=0;h.coldChill=0;
        h.jumpsLeft=h.def.canDoubleJump?2:1;
        ev.collapseEdgeX=0;
        ev.obstacles=[{kind:"pit",x:300,y:166,w,h:88,hitIds:new Set()}];
        let hit=false;h.takeDamage=()=>{hit=true;};
        key("KeyD",true);key("Space",true);
        for(let f=0;f<80;f++){
          g.update(1/60);g.input.endFrame();
          if(f===0)key("Space",false);
          if(h.x>300+w+16&&h.z===0)break;
        }
        key("KeyD",false);
        if(!hit)safeCount++;
      }
      assert(safeCount>=18,`${id} pit(${w}) window too narrow: ${safeCount}px`);
    }
  }

  // 3. boostPad launches heroes over wide pits & lavaWaves with zero damage
  {
    const {g,key}=start(26),h=g.heroes[0],ev=g.collapseEvent;
    g.heroes[1].hidden=true;h.x=240;h.y=210;h.z=0;h.vz=0;h.invuln=0;h.state="walk";
    ev.collapseEdgeX=0;
    ev.obstacles=[
      {kind:"boostPad",x:258,y:170,w:24,h:80,hitIds:new Set()},
      {kind:"pit",x:300,y:166,w:44,h:88,hitIds:new Set()},
    ];
    let hit=false,launched=false;h.takeDamage=()=>{hit=true;};
    key("KeyD",true);
    for(let f=0;f<90;f++){
      g.update(1/60);g.input.endFrame();
      if(h.z>10&&h.vz>200)launched=true;
      if(h.x>360&&h.z===0)break;
    }
    key("KeyD",false);
    assert(launched,"boostPad must launch hero");
    assert(!hit,"boostPad must clear wide pit without damage");
  }

  // 4. lavaWave Basalt Bridge (safeY) crosses cleanly without jumping; off-bridge at z=0 takes damage
  {
    const {g,key}=start(26),h=g.heroes[0],ev=g.collapseEvent;
    g.heroes[1].hidden=true;ev.collapseEdgeX=0;
    const wave={kind:"lavaWave",x:300,y:166,w:26,h:88,safeY:244,hitIds:new Set()};
    ev.obstacles=[wave];
    h.x=286;h.y=244;h.z=0;h.invuln=0;let hit=false;h.takeDamage=()=>{hit=true;};
    key("KeyD",true);for(let f=0;f<35;f++){g.update(1/60);g.input.endFrame();}key("KeyD",false);
    assert(!hit&&h.x>326,"walking on lavaWave safeY bridge must not damage");

    wave.hitIds.clear();h.x=312;h.y=180;h.z=0;h.invuln=0;hit=false;
    ev.update(0.02,g);
    assert(hit,"off-bridge lavaWave at z=0 must damage");
  }

  // 5. fallingPillar damages during crush window, harmless once crumbled
  {
    const {g}=start(26),h=g.heroes[0],ev=g.collapseEvent;
    g.heroes[1].hidden=true;ev.collapseEdgeX=0;
    const pil={kind:"fallingPillar",x:300,y:210,w:28,h:48,fallZ:0,fell:true,impactTimer:0.35,hitIds:new Set()};
    ev.obstacles=[pil];h.x=312;h.y=210;h.z=0;h.invuln=0;
    let hits=0;h.takeDamage=()=>{hits++;};
    ev.update(0.02,g);assert.equal(hits,1);
    pil.hitIds.clear();pil.impactTimer=0;h.invuln=0;
    ev.update(0.02,g);assert.equal(hits,1,"crumbled pillar must not damage");
  }

  // 6. boulder shatters when hitting a gate
  {
    const {g}=start(26),h=g.heroes[0],ev=g.collapseEvent;
    g.heroes[1].hidden=true;ev.collapseEdgeX=0;h.x=120;h.y=210;
    ev.obstacles=[
      {kind:"gate",x:300,y:192,w:28,h:56,hitIds:new Set()},
      {kind:"boulder",x:334,y:192,w:34,h:28,speed:100,hitIds:new Set()},
    ];
    ev.update(0.05,g);
    assert(!ev.obstacles.some(o=>o.kind==="boulder"),"boulder must shatter against gate");
  }

  // 7. Online collapse snapshot preserves safeY and boostPad on guest
  {
    const {g:host}=start(26),{g:guest}=gameContext();
    host.heroes[1].hidden=true;host.heroes[0].x=300;
    host.collapseEvent.obstacles=[
      {kind:"boostPad",x:258,y:170,w:24,h:80,hitIds:new Set()},
      {kind:"lavaWave",x:300,y:166,w:26,h:88,safeY:244,hitIds:new Set()},
    ];
    guest.onlineRole="guest";
    guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(host.buildOnlineSnapshot([]))));
    assert(guest.collapseEvent.obstacles.some(o=>o.kind==="boostPad"),"guest missing boostPad");
    const lw=guest.collapseEvent.obstacles.find(o=>o.kind==="lavaWave");
    assert(lw&&lw.safeY===244,"guest missing lavaWave safeY");
  }

  // 8. NetCoopManager.setMyHero("adm") blocked for guest/non-owner
  {
    const {g,w}=gameContext();
    w.EldoriaAccount._session={mode:"guest",displayName:"Hooster323"};
    g.netCoop.myHeroId="dravok";g.netCoop.setMyHero("adm");
    assert.equal(g.netCoop.myHeroId,"dravok");
    w.EldoriaAccount._session={mode:"account",username:"Hooster323",keyHex:"fixture"};
    g.netCoop.role="guest";g.netCoop.setMyHero("adm");
    assert.equal(g.netCoop.myHeroId,"dravok");
    g.netCoop.role="host";g.netCoop.setMyHero("adm");
    assert.equal(g.netCoop.myHeroId,"adm");
  }

  console.log("OK | 4.9.0: Andar 26 canto inferior desafiado, saltos justos, Runas de Impulso, Pontes de Basalto, pilar/pedra, rede e setMyHero ADM");
}

function boticaria(user="Kim1003"){
  const ctx=gameContext(),{g,w}=ctx;
  w.EldoriaAccount.scheduleSave=()=>{};
  w.EldoriaAccount._session={mode:"account",username:user,hasChosen:true,keyHex:"fixture"};
  Object.assign(g,{selectedHeroId:"emilia",selectedPartnerId:"kirk",aiEnabled:false,coopEnabled:true});
  g.startNewRun();
  return ctx;
}
function catRoster(){
  const {g,w}=boticaria("OutraConta"),r=w.RosterV7,account=w.EldoriaAccount;
  assert.notEqual(g.heroes[0].id,"emilia");
  for(const user of ["Kim1003","hooster323","KIM1003"]){
    account._session.username=user;
    assert(r.isUnlocked("emilia")&&!r.earned().includes("emilia"));
    g._selectRosterHero("emilia");
    assert.equal(g.selectedHeroId,"emilia");
  }
  account._session={mode:"guest",displayName:"Kim1003"};
  assert(!r.isUnlocked("emilia"));
  g.netCoop.myHeroId="kirk";g.netCoop.setMyHero("emilia");
  assert.equal(g.netCoop.myHeroId,"kirk");
  r.unlock("emilia");assert(r.earned().includes("emilia"));
  account._session={mode:"account",username:"OutraConta",keyHex:"fixture"};
  assert(!r.isUnlocked("emilia"));r.setUnlockedIds(["emilia"]);assert(r.rescued());
  r._rescues.clear();assert(r.rescued());
  account._session.username="TerceiraConta";assert(!r.isUnlocked("emilia"));
  console.log("OK | Emília liberada nas duas contas, com resgates persistentes e sem acesso por apelido ou troca de conta");
}
function catBond(){
  const {g,w}=boticaria(),E=w.Emilia;
  g.startOnlineHostRun(["emilia","dravok","kirk","nayel"].map((heroId,slotIdx)=>({heroId,slotIdx})));
  const [h,a,b,c]=g.heroes;
  g.heroes.forEach((p,i)=>Object.assign(p,{x:100+i*22,y:204,invuln:0}));
  assert(E.pending(g,h));assert(!h.tryAttack(g));g._handleCanvasClick(5,4);assert(E.pending(g,h));
  g._handleCanvasClick(135,133);assert.equal(h.clinic.bond,1);assert(h.clinic.chosen);
  assert(!E.bind(g,h,2));assert(!E.pending(g,h));assert(E.safe(h));
  assert.notEqual(g.pickTargetHero(100,204),h);
  const hit=()=>h.takeDamage(30,99,g,0,{ignoreArmor:true,ignoreHide:true,ignoreInvuln:true});
  const hp=h.hp;hit();assert.equal(h.hp,hp);
  h.takeDamage(9999,100,g,0,{lethal:true,ignoreInvuln:true});assert.equal(h.hp,hp);
  a.x=265;E.refresh(g,h);assert.equal(h.mood,2);assert.equal(h.clinic.guard,1);
  hit();assert.equal(h.hp,hp-15);
  b.x=c.x=275;E.refresh(g,h);assert.equal(h.mood,3);assert.equal(g.pickTargetHero(h.x,h.y),h);
  hit();assert.equal(h.hp,hp-45);
  a.x=114;g.maze={clearPath:()=>false};assert.equal(E.protection(h),0);g.maze=null;
  a.downed=true;assert(!E.safe(h));a.downed=false;
  a.hp=20;b.hp=11;c.hp=13;assert.equal(E.triage(g,h),b);
  h.state="idle";h.tryElementalSpell(g);assert.equal(E.triage(g,h),a);
  assert.equal(h.clinic.bond,1);
  console.log("OK | vínculo por retrato, triagem, obstáculos, aliado caído, proteção, foco inimigo e dano 0/50/100%");
}
function catHealing(){
  const {g,w,key}=boticaria(),[h,a]=g.heroes;
  g.enemies=[];h.x=118;a.x=160;h.y=a.y=212;a.hp=a.stats.maxHp;
  assert.equal(h.clinic.bond,1);assert(!w.Emilia.pending(g,h));assert.equal(h.clinic.guard,2);
  const mp=h.energy;
  assert(!h.tryAttack(g));assert.equal(h.energy,mp);
  const advance=n=>{for(let j=0;j<n;j++){g.input.endFrame();h.update(.04,g.input,g,h);a.update(.04,g.input2,g,h);}};
  a.hp=32;
  key("KeyJ");g.update(.018);key("KeyJ",false);
  assert.equal(h.clinic.fx.kind,"near");assert.equal(a.hp,32);assert.equal(g.heroProjectiles.length,0);
  advance(18);assert.equal(a.hp,32+Math.min(18,Math.round(.06*a.stats.maxHp)));
  assert.equal(h.clinic.doses,4);assert(!h.tryAttack(g));assert(a.dressing>0);
  advance(80);
  const near=a.hp;
  a.x=h.x+149;assert(h.tryAttack(g));assert.equal(h.clinic.fx.kind,"far");
  advance(11);assert.equal(a.hp,near);advance(8);
  assert.equal(a.hp,near+Math.min(12,Math.round(.04*a.stats.maxHp)));
  assert.equal(h.clinic.doses,3);assert.equal(h.clinic.guard,0);
  const data=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  const other=boticaria().g;assert(other.loadSavedRun(data));assert.equal(other.heroes[0].clinic.doses,3);
  other.loadFloor(1);assert.equal(other.heroes[0].clinic.doses,3);
  other.loadFloor(2);assert.equal(other.heroes[0].clinic.doses,5);
  advance(85);a.x=h.x+260;assert(!h.tryAttack(g));assert(!h.trySpecial2(g));a.x=h.x+190;
  assert(h.tryAttack(g));a.hp=a.stats.maxHp;advance(22);assert.equal(h.clinic.doses,3);
  a.x=h.x+24;a.hp=20;a.stats.maxHp=2400;
  for(let n=0;n<3;n++){
    h.energy=h.stats.maxMana;assert(h.tryAttack(g));advance(99);
  }
  assert.equal(a.hp,74);assert.equal(h.clinic.doses,0);assert(!h.tryAttack(g));
  console.log("OK | J cura um aliado, duas animações, limites de PV, recarga, reembolso e cinco doses sem recarga ao retomar");
}
function nineLives(){
  const {g}=boticaria(),[h,a]=g.heroes;
  h.rage=100;a.hp=a.stats.maxHp;assert(!h.trySuper(g));assert.equal(h.rage,100);
  Object.assign(a,{hp:0,lives:0,downed:true,permDead:true});const ownHp=h.hp;
  assert(h.trySuper(g));assert.equal(h.hp,ownHp);assert.equal(h.rage,0);
  assert.equal(a.hp,a.stats.maxHp);assert.equal(a.lives,1);assert(a.isAlive());
  assert.equal(h.clinic.gesture.kind,"joy");
  const data=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  const next=boticaria().g;assert(next.loadSavedRun(data));assert(next.heroes[0].clinic.spent);
  g.loadFloor(3);a.hp=1;h.rage=100;assert(!h.trySuper(g));assert.equal(a.hp,1);
  g.loadFloor(11);a.hp=1;h.rage=100;assert(h.trySuper(g));assert.equal(a.hp,a.stats.maxHp);assert.equal(a.lives,1);
  console.log("OK | Nove vidas cura até o máximo, reanima com uma vida e respeita o limite de uma vez por setor");
}
function catGear(){
  const {g,w}=boticaria(),I=w.ItemSystem,[h,a]=g.heroes;
  for(let t=1;t<=3;t++){
    const item=g.shopStock(t).find(it=>it.templateId==="emilia_"+t);
    assert(item);assert(I.canHeroEquipItem(h.id,item));assert(!I.canHeroEquipItem(a.id,item));
    g._collectLootDrop({item,ownerHeroIdx:0},a);
    assert(I.getEquippedList(h.equip).includes(item));
  }
  for(const id of ["agua_mineral","fauno_0"])g._collectLootDrop({item:I.createItemInstance(id),ownerHeroIdx:0},a);
  assert(h.bag.some(it=>it.templateId==="agua_mineral"));
  assert([...h.bag,...I.getEquippedList(h.equip)].some(it=>it.templateId==="fauno_0"));
  const gold=g.purse(h).gold,gold2=g.purse(a).gold;
  const weaker=I.createItemInstance("emilia_3");
  g._collectLootDrop({item:weaker,ownerHeroIdx:0},a);
  assert(!h.bag.includes(weaker));assert.equal(g.purse(h).gold,gold+I.getSellPrice(weaker));
  assert.equal(g.purse(a).gold,gold2);
  assert(!start().g.shopStock(1).some(it=>it.hero==="emilia"));
  console.log("OK | equipamentos exclusivos nas três tavernas, revenda, carteira individual, consumíveis e prêmios de Fauno");
}
async function onlineCat(){
  const {g:host}=start(2),p=boticaria(),{g:guest,key}=p,{g:third}=gameContext();
  const a=host.netCoop,b=guest.netCoop,c=third.netCoop;
  try{
    await a.createRoom({isPublic:false});await until(()=>a.status==="playing","sala da boticária");
    b.setMyHero("emilia");await b.joinRoom(a.roomCode);await until(()=>b.status==="playing","entrada de Emília");
    c.setMyHero("nayel");await c.joinRoom(a.roomCode);await until(()=>c.status==="playing","entrada da terceira pessoa");
    a.tick(.1);await until(()=>guest.heroes.length===3&&guest.activeIdx===1,"equipe completa");
    const [captain,h,ally]=host.heroes;
    assert.equal(h.id,"emilia");assert(p.w.Emilia.pending(guest,guest.heroes[1]));
    guest._handleCanvasClick(295,135);
    await until(()=>h.clinic.chosen&&h.clinic.bond===2,"vínculo por RPC");
    host.enemies=[];host.heroes.forEach((a,i)=>Object.assign(a,{x:120+35*i,y:204,invuln:0}));
    ally.hp=30;captain.hp=captain.stats.maxHp;
    a.tick(.1);await until(()=>guest.heroes[1].clinic.bond===2,"vínculo sincronizado");
    guest._handleCanvasClick(40,71);
    await until(()=>h.clinic.focus===2,"prioridade por toque");
    a.tick(.1);await until(()=>guest.heroes[1].clinic.focus===2,"prioridade sincronizada");
    assert.equal(p.w.Emilia.privateHero(guest),guest.heroes[1]);
    assert(!p.w.Emilia.privateHero(host)&&!p.w.Emilia.privateHero(third));
    key("KeyJ");b.tick(.07);guest.input.endFrame();key("KeyJ",false);
    await until(()=>a.remoteInputs[1].justPressed("atk"),"pedido de cura");
    host.update(.025);a.endHostFrame();a.tick(.1);
    await until(()=>third.heroes[1]?.clinic?.fx?.kind==="near","animação em P3");
    for(let i=0;i<20;i++){host.update(.035);a.endHostFrame();}
    a.tick(.1);
    await until(()=>guest.heroes[1].clinic.doses===4&&third.heroes[2].hp>30,"cura sincronizada");
    assert.equal(ally.hp,guest.heroes[2].hp);
    const oldCoins=host.purse(h).gold,oldFav=host.purse(ally).gold;
    host.killEnemy(host.spawnEnemy("skeleton",352,202),ally);
    a.tick(.1);
    await until(()=>guest.privateVials?.d?.length===1&&third.heroes[1].clinic.doses===4,"frasco particular");
    assert(!third.privateVials&&!captain.vials&&!ally.vials);
    assert.equal(host.purse(h).gold-oldCoins,host.purse(ally).gold-oldFav);
    captain.x=352;host._tickHazardsAndLoot(.5);assert.equal(h.clinic.doses,4);
    h.x=352;host._tickHazardsAndLoot(.02);a.tick(.1);
    await until(()=>guest.heroes[1].clinic.doses===5&&guest.privateVials?.n===1,"coleta do convidado");
    assert(!third.privateVials);h.x=155;captain.x=120;
    console.log("OK | P2 recebe o frasco exclusivamente no próprio pacote, P1 passa sem coletar e P3 não vê");
    key("KeyI");b.tick(.07);guest.input.endFrame();key("KeyI",false);
    await until(()=>a.remoteInputs[1].justPressed("sp1"),"pedido de escudo");
    host.update(.03);a.endHostFrame();a.tick(.1);
    await until(()=>guest.heroes[2].remedy?.points>0&&third.heroes[2].remedy?.points>0,"escudo sincronizado");
    assert.equal(ally.remedy.points,third.heroes[2].remedy.points);
    for(let i=0;i<12;i++){host.update(.035);a.endHostFrame();}
    assert.equal(h.clinic.focus,2);
    console.log("OK | prioridade e área privadas de P2, escudo de P3 confirmado nos três clientes");
    Object.assign(captain,{lives:0,downed:true,permDead:true,hp:0});h.rage=100;
    assert(h.trySuper(host));a.tick(.1);
    await until(()=>guest.heroes[0].lives===1&&third.heroes[1].clinic.spent,"ressurreição sincronizada");
    assert.equal(ally.hp,ally.stats.maxHp);assert.equal(captain.hp,captain.stats.maxHp);
    console.log("OK | P2 vincula P3 por toque, cura pela rede e ressuscita P1 enquanto cura P3");
    host.loadFloor(15);host.tavernUnlockedThisSector=host.stairsOpen=true;
    Object.assign(h,host.tavernDoor(h));a.tick(.1);
    await until(()=>guest.floor===15,"porta da taverna");
    guest.requestVisit("hall");await until(()=>h.outing?.kind==="arrival","chegada da curandeira");
    host.stepAnnex(5.3);a.tick(.1);
    await until(()=>guest.heroes[1].outing?.kind==="hall","taverna da Emília");
    host.purse(h).specialCoins=3;
    const purse=host.purse(captain).specialCoins;
    guest.requestVisit("learn","dose");
    await until(()=>h.skills.master?.dose===1,"cura por RPC");
    guest.requestVisit("learn","ultimate");
    await until(()=>h.skills.master?.ultimate===1,"suprema por RPC");
    a.tick(.1);
    await until(()=>guest.heroes[1].skills.master?.ultimate===1&&guest.heroes[1].skills.master?.dose===1,"níveis sincronizados");
    assert.equal(host.purse(h).specialCoins,0);assert.equal(guest.specialCoins,0);
    assert.equal(host.purse(captain).specialCoins,purse);assert(!captain.skills.master?.dose);
    console.log("OK | convidada melhora a cura básica e Nove Vidas na taverna com as próprias moedas");
  }finally{c.leaveRoom(true,true);b.leaveRoom(true,true);a.leaveRoom(true,true);}
}

function catSupport(){
  const {g,w}=boticaria();
  g.coopEnabled=false;g.soloNoAlly=true;g.aiEnabled=false;g.selectSlot=0;
  g._selectRosterHero("emilia");assert(g.aiEnabled&&!g.soloNoAlly);
  g.startNewRun();assert.equal(g.heroes.length,2);assert(g.heroes[1].isAI);
  g.selectedHeroId="kirk";g.selectedPartnerId="emilia";g.startNewRun();
  const [p,a]=g.heroes;assert(a.isAI);p.hp=23;
  for(let frame=0;frame<29;frame++){g.update(.035);g.input.endFrame();}
  assert(p.hp>23);assert.equal(a.clinic.doses,4);
  const {g:t}=boticaria();t.loadFloor(5);t._setState("TAVERN");t.gold=900;
  t.tavern._refreshStock(1);assert(t.tavern.morganaStock.some(i=>i.templateId==="emilia_1"));
  assert.match(t.applyTrade(1,"buy",{id:"emilia_1"}),/exclusivo/);
  assert.match(t.applyTrade(0,"buy",{id:"emilia_1"}),/Sino/);
  assert(!t.shopStock(1).some(it=>it.templateId==="emilia_1"));assert.equal(t.gold,765);
  assert(t.heroes[0].equip.accessories.some(i=>i?.templateId==="emilia_1"));
  const {g:o}=boticaria("Hooster323");assert.equal(o.heroes[0].id,"emilia");
  o.loadFloor(2);assert(o.heroes[0].bag.every(it=>w.ItemSystem.canHeroEquipItem("emilia",it)));
  console.log("OK | solo com IA, parceira que usa a mala, compra de Morgana, itens e inventário da conta padrão");
}
function sharedHealing(){
  const {g,w}=boticaria();
  g.startOnlineHostRun(["emilia","emilia","kirk"].map((heroId,slotIdx)=>({heroId,slotIdx})));
  const [h,b,a]=g.heroes;
  for(const p of [h,b]){w.Emilia.bind(g,p,2);p.hp=p.stats.maxHp;p.energy=p.stats.maxMana;}
  a.hp=32;
  assert(h.tryAttack(g));assert(b.tryAttack(g));
  for(const p of [h,b])w.Emilia.tick(g,p,.5);
  assert.equal(a.hp,32+Math.round(.06*a.stats.maxHp));assert.equal(h.clinic.doses+b.clinic.doses,9);
  for(const p of [h,b]){p.rage=100;p.state="idle";}
  assert(b.trySuper(g));a.hp=30;assert(!h.trySuper(g));assert.equal(a.hp,30);
  console.log("OK | duas Emílias não acumulam a mesma dose nem repetem a suprema no mesmo setor");
}

function allySupport(){
  const {w,g}=boticaria(),E=w.Emilia,[h,a]=g.heroes;
  g.enemies=[];h.x=125;a.x=163;h.y=a.y=196;
  const tick=n=>{for(let i=0;i<n;++i){g.input.endFrame();h.update(.04,g.input,g,h);E.stepBuff(a,.04);}};
  assert.equal(E.privateHero(g),h);
  assert(!h.trySecondary(g,true));
  a.energy=22;a.coldChill=2;
  const amount=Math.min(Math.ceil(a.stats.maxMana*.16),24);
  const mp=h.energy;
  assert(h.trySecondary(g,true));assert.equal(a.energy,22+amount);assert.equal(a.coldChill,0);
  assert(!h.remedy&&h.energy===mp-24&&h.clinic.cool.mana===12*.97);
  assert.equal(h.clinic.gesture.kind,"love");
  tick(19);assert.equal(E.expression(h),4);assert(E.frame(h,1)[0]>=32);
  assert(!h.trySecondary(g,true));assert(h.trySpecial1(g));
  const size=Math.min(22,Math.round(a.stats.maxHp*.08));
  assert.equal(a.remedy.points,size);assert(!h.remedy);assert.equal(a.remedy.ward,4);
  assert.equal(h.clinic.cool.ward,12*.97);assert(!h.trySpecial1(g));
  const dmg=n=>a.takeDamage(n,120,g,0,{ignoreArmor:true,ignoreInvuln:true,ignoreHide:true});
  const hp=a.hp;dmg(3);assert.equal(a.hp,hp);assert.equal(a.remedy.points,size-3);
  dmg(size);assert.equal(a.hp,hp-3);assert.equal(a.remedy.ward,0);
  tick(24);assert(h.trySpecial2(g));assert.equal(a.remedy.haste,4);
  assert.equal(h.clinic.cool.haste,10*.97);assert(!h.remedy);
  const step=()=>{
    a.state="idle";a.stateTimer=0;a.invuln=0;a.x=179;
    const input={held:k=>k==="right",justPressed:()=>false,justReleased:()=>false};
    a.update(.04,input,g,h);
    return a.x-179;
  };
  const fast=step();tick(104);assert.equal(a.remedy.haste,0);
  const normal=step();assert(normal>0&&Math.abs(fast/normal-1.25)<.0001);
  assert.equal(h.clinic.doses,5);
  tick(220);assert.equal(E.expression(h),7);assert(E.frame(h,4)[0]>=16&&E.frame(h,4)[0]<32);
  g.input.pressVirtual("right");h.update(.04,g.input,g,h);assert.equal(h.clinic.idle,0);
  g.input.releaseVirtual("right");tick(2);
  assert(h.trySpecial1(g));E.stepBuff(a,4.1);
  assert(!a.remedy.points&&!a.remedy.ward);
  console.log("OK | Infusão, escudo parcial, quebra e expiração, +25% de deslocamento, carinho, leitura e interrupção");
}
function focusAndStock(){
  const {w,g}=boticaria(),E=w.Emilia;
  g.startOnlineHostRun(["emilia","dravok","kirk"].map((heroId,slotIdx)=>({heroId,slotIdx})));
  const [h,a,b]=g.heroes;
  g.heroes.forEach((p,i)=>Object.assign(p,{x:110+25*i,y:195,hp:40}));
  E.bind(g,h,1);
  g._handleCanvasClick(39,70);
  assert.equal(h.clinic.focus,2);assert.equal(h.clinic.bond,1);
  assert(h.trySpecial1(g));assert(!a.remedy&&b.remedy.ward);assert.equal(h.clinic.gesture.kind,"ew");
  E.tick(g,h,.8);assert.equal(E.expression(h),5);
  h.state="idle";assert(h.tryAttack(g));assert.equal(h.clinic.fx.ix,2);
  assert.equal(h.attackCooldown,2);
  E.tick(g,h,.4);assert.equal(h.clinic.gesture.kind,"ew");
  for(let j=0;j<5;j++)g.killEnemy(g.spawnEnemy("skeleton",265,209),a);
  assert.equal(h.clinic.doses,4);assert.equal(h.vials.length,5);
  h.x=265;E.collect(g,.4);assert.equal(h.clinic.doses,5);assert.equal(h.vials.length,4);
  b.dressing=0;b.hp=25;h.state="idle";h.attackCooldown=0;
  assert(h.tryAttack(g));E.tick(g,h,.65);assert.equal(h.clinic.doses,4);
  g.loadFloor(1);assert.equal(h.clinic.doses,4);
  assert.equal(h.clinic.focus,2);
  h.state="idle";b.x=h.x+300;const mp=h.energy;
  assert(!h.trySpecial2(g));assert.equal(h.energy,mp);
  a.x=h.x+30;a.hp=10;assert.equal(E.triage(g,h),a);
  assert.equal(h.clinic.focus,2);
  g._handleCanvasClick(39,70);assert.equal(h.clinic.focus,-1);
  assert(h.tryElementalSpell(g));assert.equal(h.clinic.focus,1);
  assert(!E.setFocus(g,h,0));assert(!E.setFocus(g,h,20));
  assert.equal(h.clinic.bond,1);
  console.log("OK | toque e R preservam vínculo, nojinho, triagem reserva e reposição ao passar sobre o frasco");
}
function healingTempo(){
  for(const dx of [52,173]){
    const {g,key}=boticaria(),[h,a]=g.heroes;
    g.enemies=[];h.x=110;a.x=h.x+dx;h.y=a.y=209;
    a.hp=11;h.energy=h.stats.maxMana;
    const casts=[];
    key("KeyJ");
    for(let i=0;i<255;i++){
      h.update(1/60,g.input,g,h);
      if(h.clinic.fx?.age===0)casts.push(i);
      g.input.endFrame();
      a.update(1/60,g.input2,g,h);
    }
    key("KeyJ",false);
    assert.equal(casts.length,3);
    for(let i=1;i<casts.length;i++)assert(casts[i]-casts[i-1]>=120&&casts[i]-casts[i-1]<=121);
  }
  console.log("OK | segurar J mantém a cadência de 2 s de perto e de longe a 60 quadros por segundo");
}
function supportLimits(){
  const {g,w}=boticaria(),E=w.Emilia;
  g.startOnlineHostRun(["emilia","emilia","kirk"].map((heroId,slotIdx)=>({heroId,slotIdx})));
  const [h,b,a]=g.heroes;
  for(const p of [h,b]){E.bind(g,p,2);E.setFocus(g,p,2);p.energy=p.stats.maxMana;}
  const mana=b.energy;
  a.stats.maxHp=1400;a.hp=1200;
  g.maze={clearPath:()=>false};assert(!h.trySpecial1(g));assert(!h.trySpecial2(g));g.maze=null;
  assert(h.trySpecial1(g));assert.equal(a.remedy.points,22);assert(!b.trySpecial1(g));
  h.state="idle";assert(h.trySpecial2(g));assert(!b.trySpecial2(g));
  assert.equal(b.energy,mana);assert(!b.clinic.cool.ward&&!b.clinic.cool.haste);
  assert(!h.remedy&&!b.remedy);assert.equal(a.remedy.haste,4);
  a.takeDamage(100,80,g,0,{guardBreak:true,ignoreInvuln:true,ignoreArmor:true,ignoreHide:true});
  assert.equal(a.hp,1100);
  a.takeDamage(1100,80,g,0,{lethal:true,ignoreInvuln:true});
  assert(!a.isAlive()&&!a.remedy);
  console.log("OK | paredes bloqueiam suporte, duas curandeiras não empilham bônus, quebra de guarda e golpes letais atravessam o escudo");
}

function bottleTests(){
  const {g,w}=boticaria(),[h,a]=g.heroes,E=w.Emilia;
  g.enemies=[];Object.assign(h,{x:90,y:200});Object.assign(a,{x:275,y:200});
  h.skills.usedDoses={1:4};E.prepare(g,h);
  const foe=g.spawnEnemy("skeleton",275,200);
  g.killEnemy(foe,a);g.killEnemy(foe,a);
  assert.equal(h.vials.length,1);assert.equal(h.vials[0].amount,1);
  assert.equal(h.clinic.doses,1);assert(!a.vials);
  g._tickHazardsAndLoot(.45);assert.equal(h.clinic.doses,1,"outro jogador não coleta");
  h.x=275;g._tickHazardsAndLoot(.02);assert.equal(h.clinic.doses,2);assert(!h.vials.length);
  for(const type of ["crate","chest"]){
    const prop={type,x:327,y:201,hp:10,alive:true,drop:type==="chest"?"itemDrop":"coin"};
    g.damageProp(prop,5,a);assert.equal(prop.alive,true);
    g.damageProp(prop,5,a);g.damageProp(prop,20,a);
    assert.equal(h.vials.at(-1).amount,2);
  }
  assert.equal(h.vials.length,2);
  g._collectAllFloorLoot();
  assert.equal(h.vials.length,2,"a coleta geral ignora os frascos");
  h.x=326;E.collect(g,.4);assert.equal(h.clinic.doses,5);
  assert.equal(h.vials.length,1);assert.equal(h.vials[0].amount,1);
  const save=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  const other=boticaria();assert(other.g.loadSavedRun(save));
  const hero=other.g.heroes[0];assert.equal(hero.clinic.doses,5);assert.equal(hero.vials[0].amount,1);
  hero.skills.usedDoses[1]++;other.w.Emilia.prepare(other.g,hero);
  hero.x=327;hero.y=201;other.w.Emilia.collect(other.g,.1);
  assert.equal(hero.clinic.doses,5);assert(!hero.vials.length);
  E.collect(g,18);assert(!h.vials.length);
  g.damageProp({type:"barrel",hp:1,x:400,y:200,alive:true,explosive:true},5,a);
  assert(!h.vials.length);
  g.killEnemy(g.spawnEnemy("irkClone",215,205),a);assert(!h.vials.length);
  g.killEnemy(g.spawnEnemy("skeleton",205,205),null);assert.equal(h.vials.length,1);
  g.loadFloor(2);assert.equal(h.clinic.doses,5);assert(!h.vials.length);
  console.log("OK | frascos pessoais, coleta física, caixas e baús em dobro, sobra na mala cheia, salvamento e expiração");
}
function bottlePlaces(){
  const {g,w}=boticaria(),[h,a]=g.heroes,E=w.Emilia;
  h.skills.usedDoses={1:5};E.prepare(g,h);Object.assign(h,{x:110,y:192});a.x=360;
  E.drop(g,h);g.roomScene.enter("s1_catacomb",{});
  Object.assign(h,{x:110,y:192});
  E.collect(g,.5);assert.equal(h.clinic.doses,0);
  E.drop(g,h);let open=false;
  g.roomScene.clearPath=()=>open;
  E.collect(g,.5);assert.equal(h.clinic.doses,0);
  open=true;E.collect(g,.1);assert.equal(h.clinic.doses,1);
  g.maze={seed:1234,clearPath:()=>true};
  E.drop(g,h);E.collect(g,.5);assert.equal(h.clinic.doses,2);
  g.maze=null;g._setState("PLAYING");E.collect(g,.45);assert.equal(h.clinic.doses,3);
  console.log("OK | frascos isolados por sala, corredor e labirinto, sem coleta através de parede");
}
function favoriteCredit(){
  const {g,w}=boticaria(),E=w.Emilia;
  g.startOnlineHostRun(["emilia","kirk","dravok","emilia"].map((heroId,slotIdx)=>({heroId,slotIdx})));
  const [h,a,b,d]=g.heroes;
  E.bind(g,h,1);E.bind(g,d,2);E.setFocus(g,h,2);
  g.heroes.forEach((p,i)=>Object.assign(p,{x:[61,352,124,193][i],y:204}));
  const gold=p=>g.purse(p).gold,coins=p=>g.purse(p).specialCoins;
  const startH=gold(h),startA=gold(a),startD=gold(d),startB=gold(b);
  const mob=g.spawnEnemy("skeleton",280,204);
  g.killEnemy(mob,a);g.killEnemy(mob,a);
  assert(gold(a)>startA&&gold(a)-startA===gold(h)-startH);assert.equal(gold(d),startD);
  assert.equal(gold(b),startB);assert.equal(h.vials.length,1);assert.equal(d.vials.length,1);
  assert.equal(g.enemiesSlain,1);
  g.killEnemy(g.spawnEnemy("guardBoss",270,201),a);
  assert.equal(coins(h),coins(a));assert(coins(h)>0);assert.equal(coins(d),0);
  assert(h.skills.coreEarned&&a.skills.coreEarned&&!d.skills.coreEarned);
  const cores=p=>[...w.ItemSystem.getEquippedList(p.equip),...p.bag].filter(it=>it?.templateId==="core_emilia");
  assert.equal(cores(h).length,1);assert.equal(cores(d).length,0);
  const prior=coins(h);g.purse(a).sectorSpecialCoins[1]=5;
  const held=coins(a);g.killEnemy(g.spawnEnemy("guardBoss",280,204),a);
  assert(coins(h)>prior&&coins(a)===held);assert.equal(cores(h).length,1);
  const before=coins(h),history=h.anomalyHistory?.length||0;
  g.killEnemy(g.spawnEnemy("anomalyBoss",225,215),b);
  assert.equal(coins(h),before);assert(coins(d)>0&&coins(b)===coins(d));
  assert.equal(h.anomalyHistory.length,history+1);
  g.purse(h).sectorSpecialCoins[1]=5;
  g.killEnemy(g.spawnEnemy("anomalyBoss",225,215),a);assert.equal(coins(h),before);
  assert.equal(g.enemiesSlain,5);
  console.log("OK | o favorito compartilha ouro, núcleo e moedas sem repetir XP, histórico, abates ou ignorar o limite individual");
}
function tremble(){
  const {g,w}=boticaria(),E=w.Emilia;
  g.startOnlineHostRun(["emilia","kirk","dravok"].map((heroId,slotIdx)=>({heroId,slotIdx})));
  const [h,a,b]=g.heroes;E.bind(g,h,1);
  g.enemies=[];h.y=a.y=b.y=190;h.x=110;a.x=301;b.x=329;h.emoteTimer=0;
  const tick=n=>{for(let i=0;i<n;i++){g.input.endFrame();h.update(.025,g.input,g,h);}};
  tick(195);assert(E.frame(h,2)[0]<16);tick(9);assert(E.frame(h,4)[0]>=48);
  tick(93);assert.equal(E.expression(h),3);assert(E.frame(h,6)[0]>=60);
  b.x=160;tick(1);assert.equal(h.clinic.guard,1);assert.equal(E.expression(h),3);
  a.x=141;tick(71);assert.equal(E.expression(h),7);assert(E.frame(h,1)[0]<32);
  a.x=260;tick(3);assert(E.frame(h,1)[0]>=48);
  h.trySpecial1(g);assert(!h.clinic.idle&&E.frame(h,1)[0]<48);
  console.log("OK | medo e encolhimento após 5 s, leitura com o favorito, transição sem movimento e interrupção imediata");
}
function academy(){
  const {g,w,modal}=boticaria(),[h,a]=g.heroes,E=w.Emilia;
  const keys=["dose","mana","ward","haste","ultimate"];
  g.specialCoins=20;const gold=g.gold;
  assert(g.requestVisit("learn","dose"));assert(!h.skills.master?.dose);
  g._setState("TAVERN");g.modals.open("tavern");g.modals.tavernTab="annex";g.modals.render();
  assert(modal.innerHTML.includes("Treino da mala"));
  for(const id of keys)assert(modal.innerHTML.includes('data-v="'+id+'"'));
  g.modals.close();
  const samples=Object.fromEntries(["near","far","mana","ward","haste","ult"].map(k=>[k,new Set()]));
  for(let n=0;n<=3;n++){
    g._setState("TAVERN");
    if(n)for(const id of keys)g.requestVisit("learn",id);
    assert.equal(g.specialCoins,20-n*6);
    g._setState("PLAYING");
    const reset=()=>{
      h.state="idle";h.clinic.fx=null;h.clinic.gesture=null;h.energy=h.stats.maxMana;
      h.attackCooldown=0;h.clinic.cool={mana:0,ward:0,haste:0};a.dressing=0;a.remedy=null;
      a.stats.maxHp=620;a.hp=25;h.x=80;a.x=125;h.y=a.y=205;a.stats.maxMana=200;a.energy=0;
    };
    const frames=()=>{
      const fx=h.clinic.fx,seq=[];
      assert.equal(fx.rank,n);
      for(let i=0;i<32;i++){fx.age=fx.dur*i/32;seq.push(E.frame(h,i/30)[0]);}
      fx.age=0;samples[fx.kind].add(seq.join(","));
      assert.equal(seq.some(f=>f>=64&&f<80),!!n,fx.kind);
    };
    for(const far of [false,true]){
      reset();h.skills.usedDoses={};if(far)a.x=240;
      assert(h.tryAttack(g));frames();E.tick(g,h,.6);assert.equal(a.hp,25+(far?12:18)+n);
    }
    reset();assert(h.trySecondary(g,true));frames();assert.equal(a.energy,24+2*n);
    reset();assert(h.trySpecial1(g));frames();assert.equal(a.remedy.points,22+2*n);
    reset();assert(h.trySpecial2(g));frames();assert.equal(a.remedy.haste,4+n*.5);
    reset();g.emiliaSupremes={};h.rage=100;assert(h.trySuper(g));frames();
    assert.equal(a.hp,620);assert.equal(a.energy,n*20);assert(h.clinic.spent);
  }
  for(const set of Object.values(samples))assert.equal(set.size,4);
  g._setState("TAVERN");for(const id of keys)g.requestVisit("learn",id);
  g.requestVisit("learn","power");g.requestVisit("learn","__proto__");
  assert.equal(g.specialCoins,2);assert.equal(g.gold,gold);assert(!h.skills.master.power);
  g._setState("PLAYING");
  const data=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  const other=boticaria().g;assert(other.loadSavedRun(data));
  for(const id of keys)assert.equal(other.heroes[0].skills.master[id],3);
  const normal=start().g;normal._setState("TAVERN");normal.specialCoins=3;normal.requestVisit("learn","dose");
  assert.equal(normal.specialCoins,3);assert(!normal.heroes[0].skills.master?.dose);
  console.log("OK | Mestre, 15 melhorias, 24 sequências de quadros, cura e apoio por nível, preços, salvamento e restrições");
}

function separateVials(){
  const {g,w}=boticaria(),E=w.Emilia;
  g.startOnlineHostRun(["kirk","emilia","emilia","dravok"].map((heroId,slotIdx)=>({heroId,slotIdx})));
  const [a,b,c,d]=g.heroes;
  g.enemies=[];g.heroes.forEach((h,i)=>Object.assign(h,{x:[140,108,268,377][i],y:187}));
  for(const h of [b,c]){E.bind(g,h,0);h.skills.usedDoses={1:h===b?2:3};E.prepare(g,h);}
  g.damageProp({type:"crate",alive:true,hp:1,x:108,y:187},1,a);
  assert.notEqual(b.vials[0],c.vials[0]);
  E.collect(g,.61);
  assert.equal(b.clinic.doses,5);assert.equal(c.clinic.doses,2);
  const net=g.netCoop,frames=[];
  net.players=g.heroes.map((p,i)=>({peerId:"p"+i,slotIdx:i,isHost:i===0}));
  for(const i of [1,2,3])net.peers.set("p"+i,{rt:{readyState:"open",bufferedAmount:0,send:raw=>frames[i]=JSON.parse(raw)}});
  const snap=g.buildOnlineSnapshot([]);
  net._broadcastToGuests(snap,false);
  assert(!snap.pharmacy&&!JSON.stringify(snap).includes('"vials"'));
  assert.equal(frames[1].pharmacy.n,2);assert.equal(frames[1].pharmacy.d.length,0);
  assert(!frames[2].pharmacy.n);assert.equal(frames[2].pharmacy.d[0][2],2);
  assert(!frames[3].pharmacy&&!d.vials);
  c.x=108;E.collect(g,.03);
  assert.equal(c.clinic.doses,4);assert.equal(b.clinic.doses,5);
  console.log("OK | duas Emílias recebem e recolhem os próprios frascos, sem vazamento no envio direto para P4");
}
function companionDose(){
  const {g,w}=boticaria(),E=w.Emilia,[h,a]=g.heroes;
  g.enemies=[];h.isAI=true;h.state=a.state="idle";h.emoteTimer=0;
  h.x=175;a.x=200;h.y=a.y=211;a.hp=a.stats.maxHp;a.energy=a.stats.maxMana;
  h.skills.usedDoses={1:2};E.prepare(g,h);E.refresh(g,h);assert.equal(h.clinic.guard,2);
  E.drop(g,{x:128,y:211});E.collect(g,.4);E.follow(g,h,a);assert.equal(h.vx,0);
  E.drop(g,{x:236,y:211});E.collect(g,.4);E.follow(g,h,a);assert(h.vx>0);
  h.x=224;E.collect(g,.08);assert.equal(h.clinic.doses,4);assert.equal(h.vials.length,1);
  console.log("OK | a companheira controlada pelo jogo busca uma dose próxima sem abandonar o favorito");
}

function checkStarterClinic(h){
  assert.equal(h.id,"emilia");
  assert.equal(h.hp,177);assert.equal(h.stats.maxHp,h.hp);
  assert.equal(h.energy,189);assert.equal(h.stats.maxMana,h.energy);
  assert.equal(h.stats.armorPct,6.75);assert.equal(h.stats.armorLife,0);
  assert.equal(h.equip.weapons[0].templateId,"start_emilia");
  assert(!Object.values(h.equip).flat().some(i=>i?.manualReserve));
}
function initialClinic(){
  for(const user of ["Kim1003","Hooster323","ResgatouFauno"]){
    const {g,w}=boticaria(user),I=w.ItemSystem;
    if(user==="ResgatouFauno")w.RosterV7.markRescue();
    Object.assign(g,{selectedHeroId:"emilia",selectedPartnerId:"kirk",coopEnabled:false,aiEnabled:true});
    g.lootDrops=[{item:I.createItemInstance("boss_couraca_tita"),ownerHeroIdx:0}];
    g.startNewRun();
    checkStarterClinic(g.heroes[0]);
    assert(g.heroes[1].isAI);assert.equal(g.heroes[1].stats.maxHp,180);
    assert.equal(g.heroes[0].clinic.doses,5);
    const save=g._buildSaveDataObject();assert.equal(save.heroes[0].hp,177);
    g.selectedHeroId="kirk";g.selectedPartnerId="emilia";g.startNewRun();
    checkStarterClinic(g.heroes[1]);
    assert.equal(g.heroes[0].hp,180);
  }
  console.log("OK | Emília inicia com 177/177 PV, 6,75% de armadura e mana cheia nas duas contas e após o resgate, sem saque da campanha anterior");
}
function reserveClinic(){
  const {g,w,modal}=boticaria("Hooster323"),I=w.ItemSystem,h=g.heroes[0];
  checkStarterClinic(h);
  assert.equal(g.gold,99999);assert.equal(g.specialCoins,500);assert.equal(h.skills.points,500);
  const extras=h.bag.filter(i=>i.manualReserve);assert(extras.length>50);
  const chestplate=extras.find(it=>it.templateId==="boss_couraca_tita");assert(chestplate);
  const savedIds=extras.map(it=>it.uid).sort().join();
  g.modals.open("equip");assert(modal.innerHTML.includes("Reserva da conta"));g.modals.close();
  h.hp=149;h.energy=71;
  g.loadFloor(1);assert.equal(h.hp,149);assert.equal(h.energy,71);
  const save=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  const next=boticaria("Hooster323").g;
  assert(next.loadSavedRun(save));
  const copy=next.heroes[0];assert.equal(copy.hp,149);assert.equal(copy.stats.maxHp,177);
  assert.equal(copy.energy,71);assert.equal(next.gold,99999);
  assert.equal(copy.bag.filter(i=>i.manualReserve).map(i=>i.uid).sort().join(),savedIds);
  const actual=I.createItemInstance("boss_couraca_tita");
  g.lootDrops=[{item:actual,ownerHeroIdx:0}];g.loadFloor(2);
  assert.equal(h.equip.armor.uid,actual.uid);assert(!actual.manualReserve);
  assert(h.stats.maxHp>177);assert.equal(h.hp,149);
  assert.equal(h.bag.filter(i=>i.manualReserve).length,extras.length);
  const reserveIndex=copy.bag.findIndex(it=>it.uid===chestplate.uid);
  assert(I.equipBagItem(copy,copy.bag,reserveIndex));
  assert.equal(copy.equip.armor.uid,chestplate.uid);
  assert.equal(copy.hp,149);assert.equal(copy.stats.maxHp,h.stats.maxHp);
  console.log("OK | reserva de Hooster323 preservada, uso manual, cópia conquistada automática e vida real mantida após troca, andar e retomada");
}
function onlineClinic(){
  const {g,w}=boticaria("Hooster323"),net=g.netCoop;
  g.lootDrops=[{item:w.ItemSystem.createItemInstance("boss_couraca_tita"),ownerHeroIdx:0}];
  const players=["emilia","kirk","emilia"].map((heroId,slotIdx)=>({slotIdx,heroId,isHost:slotIdx===0,itemFormat:1}));
  g.startOnlineHostRun(players);checkStarterClinic(g.heroes[0]);checkStarterClinic(g.heroes[2]);
  g.addOnlineHeroMidRun({slotIdx:3,peerId:"p4",heroId:"emilia",name:"P4"});
  checkStarterClinic(g.heroes[3]);
  net.role="host";net.players=players.map(p=>({...p,peerId:"p"+p.slotIdx}));
  let payload;
  net._sendToPeer=(id,data)=>{if(id==="p2")payload=JSON.parse(JSON.stringify(data));};net.broadcastFullRpgSync();
  assert.equal(payload.itemFormat,1);assert(payload.heroes[2].bag.every(Array.isArray));
  assert(!payload.heroes[0].bag&&!payload.heroes[0].equip);
  const {g:guest}=gameContext();
  guest.enterOnlineGuestMode(2,players,1,"PLAYING");
  guest.applyOnlineRpgSync(payload);guest.applyOnlineSnapshot(g.buildOnlineSnapshot([]));
  checkStarterClinic(guest.heroes[2]);
  for(const i of [0,3]){
    const h=guest.heroes[i];
    assert.equal(h.hp,177);assert.equal(h.stats.maxHp,177);assert.equal(h.stats.armorPct,6.75);
    assert.equal(h.energy,189);assert.equal(h.stats.maxMana,189);
    assert(!h.bag.length&&!Object.values(h.equip).flat().some(Boolean));
  }
  assert(g.heroes[0].bag.some(it=>it.manualReserve));
  console.log("OK | Emília sincroniza PV e mana dos aliados sem expor equipamento nem reserva da anfitriã");
}

function previousClinic(){
  const {g,w,modal}=boticaria("Hooster323"),h=g.heroes[0],E=w.Emilia;
  assert(!E.resetKit(g,h));
  // Reproduce the old catalogue behaviour without embedding a saved account.
  for(const it of h.bag)delete it.manualReserve;
  delete h.skills.catalogReserved;
  E.sort(g,h);h.hp=149;h.energy=188;
  assert(h.stats.maxHp>1000);
  const old=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  assert(g.loadSavedRun(old));const p=g.heroes[0];
  const ids=who=>[...Object.values(who.equip).flat(),...who.bag].filter(Boolean).map(it=>it.uid);
  const initial=ids(p),gold=g.gold;
  assert.equal(p.hp,149);assert(p.stats.maxHp>1000);
  g.modals.open("equip");assert(modal.innerHTML.includes("Usar conjunto inicial"));g.modals.close();
  p.level=2;assert(!E.resetKit(g,p));p.level=1;
  assert(E.resetKit(g,p));assert.equal(p.hp,149);assert.equal(p.stats.maxHp,177);
  assert.equal(p.energy,188);assert.equal(p.stats.armorPct,6.75);assert.equal(g.gold,gold);
  const after=ids(p);assert(initial.every(uid=>after.includes(uid)));assert.equal(after.length,new Set(after).size);
  assert(!E.resetKit(g,p));
  assert(g.loadSavedRun(JSON.parse(JSON.stringify(g._buildSaveDataObject()))));
  const restored=g.heroes[0];assert.equal(restored.stats.maxHp,177);assert.equal(restored.hp,149);
  assert.equal(ids(restored).sort().join(),after.sort().join());
  assert(!E.canResetKit(g,restored));
  console.log("OK | ajuste opcional do conjunto antigo mantém 149 PV, mana, ouro e todas as peças, sem repetição ao salvar e voltar");
}


function faunoEscalation4100(){
  const F=start(6).w.Fauno,END=(43-2)*55+(55-2);
  // 1. Farthest-corner exit across 30 seeds + BFS exact shortest path (even after wall shift)
  for(let n=1;n<=30;n++){
    const m=new F.Maze(n*7919);
    assert.equal(m.end,END,`seed ${n} exit must be farthest corner ${END}`);
    assert.equal(m.grid[m.end],1);
    assert(m.length>=92,`seed ${n} shortest path too short: ${m.length}`);
    let cur=56,steps=0;
    while(cur!==m.end&&steps<2500){cur=m.toExit.prev[cur];steps++;}
    assert.equal(cur,m.end);
    assert.equal(steps,m.toExit.steps[56]);
  }

  // 2. Hostages optional + [F] clue 2-min cooldown + save persistence + prisoner tokens + balanced save/restore
  {
    const webpBuf=fs.readFileSync("media/prisioneiros.webp");
    assert(webpBuf.length>10000,"media/prisioneiros.webp must be >10KB");
    assert.equal(webpBuf.subarray(0,4).toString("ascii"),"RIFF");
    assert.equal(webpBuf.subarray(8,12).toString("ascii"),"WEBP");
    const {g,w,key}=start(6),h=g.heroes[0];g.heroes[1].hidden=true;
    g.faunFloor=6;g.faunSeed=4242;
    const m=w.Fauno.enter(g);m.intro=0;m.open=0;
    key("KeyF");g.update(.02);g.input.endFrame();key("KeyF",false);
    assert(m.hint>3.9&&m.hint<=4&&m.cooldown>119.9&&m.cooldown<=120,"hint must be 4s/120s cd");
    // Cooldown persists across save/restore
    const packed=m.pack(true),reloaded=new F.Maze(m.seed).read(packed);
    assert(reloaded.cooldown>119.8&&reloaded.cooldown<=120,"cooldown must persist on save/restore");
    // Advance 60s -> blocked during cooldown
    w.Fauno.hint(g,60);
    assert(m.cooldown>59&&m.cooldown<61);
    key("KeyF");w.Fauno.hint(g,.02);g.input.endFrame();key("KeyF",false);
    assert.equal(m.hint,0,"clue must stay blocked after 60s");
    assert(m.cooldown>59,"cooldown must remain >59s after 60s");
    // Advance remaining 61s -> usable again
    w.Fauno.hint(g,61);
    assert.equal(m.cooldown,0);
    key("KeyF");w.Fauno.hint(g,.02);g.input.endFrame();key("KeyF",false);
    assert(m.hint>3.9&&m.cooldown>119.9,"clue must re-enable after 2 minutes");
    // Place hero near cage 0 with mock prisoner sheet and verify cage + medallion drawImage
    const pSheet={tag:"prisoners"};
    g.sprites={...g.sprites,prisioneiros:pSheet};
    Object.assign(h,{x:m.cages[0].x+20,y:m.cages[0].y});
    let depth=0,seenDist=false,prisonerDraws=0;const noop=()=>{},grad=()=>({addColorStop:noop});
    const ctx=new Proxy({
      save(){depth++},restore(){depth--},createRadialGradient:grad,createLinearGradient:grad,
      drawImage(img){if(img===pSheet)prisonerDraws++;},
      fillText(s){if(String(s).includes("SAÍDA"))seenDist=true;}
    },{get:(o,k)=>o[k]??noop});
    w.Fauno.render(g,ctx);
    assert.equal(depth,0,"unbalanced save/restore with clue ribbon and prisoner token");
    assert(seenDist,"HUD must display distance to exit while clue is active");
    assert(prisonerDraws>=2,`expected >=2 prisoner drawImage calls (cage + medallion), got ${prisonerDraws}`);
    // Shortest path stays exact after a wall shift
    const shift=m.planShift(g,h);
    if(shift&&m.applyShift(g,shift)){
      let c=w.Fauno.cell(h.x,h.y),cnt=0;
      while(c!==m.end&&cnt<2500){c=m.toExit.prev[c];cnt++;}
      assert.equal(c,m.end);
    }
    // Exit works with ZERO hostages rescued (open === 0)
    Object.assign(h,w.Fauno.center(m.end));
    key("KeyE");g.update(.02);key("KeyE",false);
    assert(!g.maze&&g.floor===7,"must exit labyrinth without rescuing hostages");
  }

  // 3. Minotaur sight-based speed stacking -> persistence -> standard speed reset -> restack
  {
    const {g,w}=start(6),h=g.heroes[0];g.heroes[1].hidden=true;g.enemies=[];
    g.faunFloor=6;g.faunSeed=1234;
    const m=w.Fauno.enter(g);m.intro=0;m.axeCD=999;m.quake=null;
    const a=m.hunter;a.cool=999;a.chargeCD=999;a.shockCD=999;a.stacks=0;a.persist=0;a.exhausted=0;a.tier=0;
    // Find a clear straight corridor segment with two walkable cells separated by ~180px
    let pA=null,pB=null;
    for(const i of m.toExit.order){
      if(m.toExit.steps[i]<10)continue;
      const pa=w.Fauno.center(i),pb={x:pa.x+170,y:pa.y};
      if(m.isWalkable(pa.x,pa.y,11)&&m.isWalkable(pb.x,pb.y,11)&&m.clearPath(pa.x,pa.y,pb.x,pb.y,11)){
        pA=pa;pB=pb;break;
      }
    }
    assert(pA&&pB,"expected straight corridor segment");
    // Out of sight: stacks climb
    Object.assign(h,w.Fauno.center(m.end));Object.assign(a,pA);
    for(let i=0;i<20;i++)m.chase(g,.2,[h]);
    assert(a.stacks>0.3,"expected stacks to build out of sight, got "+a.stacks);
    assert.equal(a.exhausted,0);assert.equal(a.persist,0);
    // Enter sight: persist starts, elevated speed while persisting
    Object.assign(a,pA);Object.assign(h,pB);
    m.chase(g,.05,[h]);
    assert(a.persist>5.0,"expected persist timer >=5s on entering sight");
    const stackedMoved=Math.hypot(a.x-pA.x,a.y-pA.y);
    // Exhaust persistence window in sight -> resets to standard speed
    for(let i=0;i<60&&!a.exhausted;i++){Object.assign(a,pA);m.chase(g,.12,[h]);}
    assert.equal(a.exhausted,1,"expected Minotaur to exhaust persistence");
    assert.equal(a.stacks,0,"expected stacks to reset when exhausted");
    Object.assign(a,pA);m.chase(g,.05,[h]);
    const stdMoved=Math.hypot(a.x-pA.x,a.y-pA.y);
    assert(stackedMoved>stdMoved,"stacked speed ("+stackedMoved+") must exceed standard speed ("+stdMoved+")");
    // Lose sight again -> exhausted clears and stacks accumulate again
    Object.assign(h,w.Fauno.center(m.end));
    m.chase(g,.5,[h]);
    assert.equal(a.exhausted,0,"expected exhausted reset on losing sight");
    assert(a.stacks>0,"expected restacking after losing sight");
  }

  // 4. Minute-by-minute abilities: Tier 1 Charge, Tier 2 Seismic Wave, Tier 3 Cross Spikes + pack/read round-trip
  {
    const {g,w}=start(6),h=g.heroes[0];g.heroes[1].hidden=true;g.enemies=[];
    g.faunFloor=6;g.faunSeed=1234;
    const m=w.Fauno.enter(g);m.intro=0;m.axeCD=999;m.quake=null;
    const a=m.hunter;a.cool=999;a.tier=0;
    let pA=null,pB=null;
    for(const i of m.toExit.order){
      const pa=w.Fauno.center(i),pb={x:pa.x+120,y:pa.y};
      if(m.isWalkable(pa.x,pa.y,11)&&m.isWalkable(pb.x,pb.y,11)&&m.clearPath(pa.x,pa.y,pb.x,pb.y,11)){
        pA=pa;pB=pb;break;
      }
    }
    assert(pA&&pB,"expected 120px straight corridor");
    // Tier 1 (60s): Charge triggers, winds up, dashes, damages grounded hero
    m.age=61;a.chargeCD=0;a.shockCD=999;Object.assign(a,pA);Object.assign(h,pB);h.z=0;h.invuln=0;h.hp=h.stats.maxHp;
    m.chase(g,.05,[h]);assert.equal(a.tier,1);assert(m.charge&&m.charge.wind>0,"tier 1 must trigger charge");
    for(let i=0;i<25&&m.charge;i++)m.chase(g,.05,[h]);
    assert(h.hp<h.stats.maxHp,"charge must damage grounded hero");
    // Tier 2 (120s): Seismic Wave triggers, hurts & slows grounded hero, dodged by jumping
    m.charge=null;m.age=121;a.chargeCD=999;a.shockCD=0;a.cool=999;
    Object.assign(a,pA);Object.assign(h,pB);h.z=0;h.invuln=0;h.slowTimer=0;h.hp=h.stats.maxHp;
    m.chase(g,.05,[h]);assert.equal(a.tier,2);assert(m.shock&&m.shock.left>0,"tier 2 must trigger shockwave");
    const packed=JSON.parse(JSON.stringify(m.pack()));
    const copy=new w.Fauno.Maze(m.seed).read(packed);
    assert.equal(copy.hunter.tier,2);assert(copy.shock&&copy.shock.r===145);
    for(let i=0;i<30&&m.shock;i++)m.chase(g,.05,[h]);
    assert(h.hp<h.stats.maxHp&&h.slowTimer>0,"shockwave must damage and slow grounded hero");
    // Jump dodges shockwave
    m.shock={left:.02,r:145,struck:0};h.z=24;h.invuln=0;h.hp=h.stats.maxHp;
    m.chase(g,.05,[h]);assert.equal(h.hp,h.stats.maxHp,"jumping must dodge shockwave");
    // Tier 3 (180s): Cross Spikes at a 4-way or 3-way intersection
    m.shock=null;m.age=185;m.shiftNext=false;m.axeCD=0;a.wind=0;a.hit=0;
    const hub=m.toExit.order.find(i=>m.neighbors(i).length>=3);
    Object.assign(h,w.Fauno.center(hub));
    m.structures(g,.05,[h]);
    assert(m.quake&&m.quake.tiles.length>=4,"tier 3 cross spikes must cover >=4 tiles at intersection");
  }
  console.log("OK | 4.14.0: saída no canto oposto, reféns opcionais, pista [F] 1×/2min, tokens prisioneiros, stacking/persistência/reset e evolução do Minotauro");
}

function sector4Phase1_500(){
  const {w,g}=start(31),I=w.ItemSystem,S4=w.Sector4,SS=w.SectorSystem;
  // 1. All 5 new WebP assets exist, >10KB, valid RIFF/WEBP headers, registered in ELDORIA_ASSETS
  for(const [key,file] of [
    ["s4BgPirate","media/s4_bg_pirate.webp"],
    ["s4BgDistorted","media/s4_bg_distorted.webp"],
    ["s4Enemies","media/s4_enemies.webp"],
    ["s4Kraken","media/s4_kraken.webp"],
    ["s4DoorsProps","media/s4_doors_props.webp"],
  ]){
    assert(w.ELDORIA_ASSETS[key]&&w.ELDORIA_ASSETS[key].includes(file),key+" missing in ELDORIA_ASSETS");
    const buf=fs.readFileSync(file);
    assert(buf.length>10000,file+" must be >10KB");
    assert.equal(buf.subarray(0,4).toString("ascii"),"RIFF");
    assert.equal(buf.subarray(8,12).toString("ascii"),"WEBP");
  }
  // 2. Unlock, door counts & zone geometry (Floor 31: 2 doors, 32-34/36-39: 3 doors)
  assert(!SS.SECTORS[3].locked,"Sector 4 must be unlocked");
  assert(g.maxUnlockedSector>=4);
  assert.equal(g.floorCfg.s4Doors.length,2,"Floor 31 must have 2 random doors");
  assert.equal(g.zones.length,3,"Floor 31 must have 3 zones");
  for(const fl of [32,33,34,36,37,38,39]){
    const cfg=SS.generateFloorConfig(fl);
    assert.equal(cfg.s4Doors.length,3,`Floor ${fl} must have 3 random doors`);
    assert.equal(cfg.zones.length,4,`Floor ${fl} must have 4 zones`);
    for(const z of cfg.zones)for(const sp of z.waves[0])assert(sp.x>=z.lockX+500,`Floor ${fl} enemy must spawn right of lockX`);
  }
  // Each route has distinct destinations and never repeats either of the two most recent rules.
  for(let seed=0;seed<200;seed++){
    const route=S4.routeFor(seed), rules=route.map(i=>S4.SCENES[i].rule);
    assert.deepEqual(route,S4.routeFor(seed));
    assert.equal(new Set(route).size,25);
    for(let i=0;i<route.length;i++){
      assert(S4.REALITIES[rules[i]]);
      assert(!rules.slice(Math.max(i-2,0),i).includes(rules[i]));
    }
    assert.equal(new Set(rules.slice(0,5)).size,5);
  }
  // 4. Door traversal gives 1.2s invuln, updates gravity / clockwork multipliers, preserves Emilia.safe
  g.enemies=[];g.zones[0].cleared=true;
  const door=S4.unpassedDoor(g);assert(door);
  assert(S4.traverseDoor(g,door));
  assert(door.passed);
  assert(g.heroes[0].invuln>=1.2,"Door warp must grant >=1.2s invulnerability");
  g.s4.realityId="spectral_sea";S4.tick(g,.1);assert.equal(g.s4GravityMult,0.65);
  g.s4.realityId="clockwork";g.s4.clockMode="fast";g.s4.clockT=0;S4.tick(g,.1);
  assert.equal(g.s4PaceMult,1.25);assert.equal(g.s4ProjMult,1);
  // The door is random. Each clockwork variant has a different period.
  const scene=S4.SCENES[g.s4.scene];
  const period=5+(scene?.rule==="clockwork"?scene.variant:2);
  S4.tick(g,period-.2);assert.equal(g.s4.clockMode,"fast");
  S4.tick(g,.2);assert.equal(g.s4.clockMode,"slow");assert.equal(g.s4ProjMult,0.75);
  // 5. All 6 new enemies spawn, execute behaviors (Mirror Wraith shield/backstab) & draw cleanly
  for(const type of ["drownedSailor","spectralCannoneer","mistBard","doorMimic","chronoCorsair","mirrorWraith"]){
    const e=g.spawnEnemy(type,g.camX+520,210);assert(e&&e.alive,type+" spawn failed");
    e.update(.05,g);
    let depth=0;const noop=()=>{},grad=()=>({addColorStop:noop});
    const ctx=new Proxy({save(){depth++},restore(){depth--},createRadialGradient:grad,createLinearGradient:grad},{get:(o,k)=>o[k]??noop});
    e.draw(ctx,g.camX,g.sprites,1);
    assert.equal(depth,0,type+" unbalanced save/restore");
  }
  const mw=g.enemies.find(e=>e.type==="mirrorWraith");
  mw.shieldTimer=2;mw.facing=-1;mw.hp=mw.maxHp=1000;
  const h=g.heroes[0];h.x=mw.x-60;g.damageEnemy(mw,100,h,{isCrit:false});const frontDmg=1000-mw.hp;
  mw.hp=1000;h.x=mw.x+60;g.damageEnemy(mw,100,h,{isCrit:false});const backDmg=1000-mw.hp;
  assert(backDmg>frontDmg*2,`Mirror Wraith backstab (${backDmg}) must greatly exceed shielded frontal (${frontDmg})`);
  // 6. Floor 35 Kraken Boss (2 bars, mutates to spectral_sea, Anchor Tentacle exposes +50% dmg)
  g.loadFloor(35);g.enemies=[];g._spawnWave(g.zones[0],0);
  const kb=g.enemies[0];assert.equal(kb.type,"krakenBoss");assert.equal(kb.duel.total,2);
  const at=g.spawnEnemy("anchorTentacle",kb.x-120,210);
  g.damageEnemy(at,99999,h,{});assert(!at.alive&&kb.krakenExposed>3);
  w.Fights.next(kb,g);assert.equal(kb.duel.bar,2);assert.equal(g.s4.realityId,"spectral_sea");assert(g.abyss&&!kb.alive);
  // 7. Tavern S4 (Âncora do Limiar), inn_4_* > inn_3_*, emilia_4 exclusive
  const inn3=g.shopStock(3).filter(it=>it.templateId.startsWith("inn_"));
  const inn4=g.shopStock(4).filter(it=>it.templateId.startsWith("inn_"));
  assert.equal(inn4.length,6);
  for(let i=0;i<6;i++)for(const k of Object.keys(inn4[i].stats))assert(inn4[i].stats[k]>inn3[i].stats[k],`inn_4[${i}].${k} must beat inn_3`);
  assert(!g.shopStock(4).some(it=>it.templateId==="emilia_4"),"emilia_4 must be filtered out without Emília");
  const {g:emG}=boticaria();
  const em4=emG.shopStock(4).find(it=>it.templateId==="emilia_4");
  assert(em4&&I.canHeroEquipItem("emilia",em4)&&!I.canHeroEquipItem("kirk",em4));
  // 8. Save/load & Online snapshot preserve Floor 31-40 + g.s4 state
  g.loadFloor(32);g.zones[0].cleared=true;S4.traverseDoor(g,S4.unpassedDoor(g));
  const saved=g._buildSaveDataObject(),{g:reloaded}=gameContext();
  assert(reloaded.loadSavedRun(saved));assert.equal(reloaded.floor,32);assert.equal(reloaded.s4.realityId,g.s4.realityId);
  assert(reloaded.s4.doors[0].passed);
  g.onlineRole="host";const {g:guest}=gameContext();guest.onlineRole="guest";guest.netCoop.mySlotIdx=1;
  guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
  assert.equal(guest.floor,32);assert.equal(guest.s4.realityId,g.s4.realityId);assert(guest.s4.doors[0].passed);
  // 9. ADM teleporter reaches Floors 31, 35, 40 & tavern_4
  const admCtx=gameContext();
  admCtx.w.EldoriaAccount._session={mode:"account",username:"Hooster323",hasChosen:true,keyHex:"fixture"};
  admCtx.g.selectedHeroId="adm";admCtx.g.startNewRun();
  assert(admCtx.w.Trinity.teleportFloor(admCtx.g,31)&&admCtx.g.floor===31);
  assert(admCtx.w.Trinity.teleportFloor(admCtx.g,40)&&admCtx.g.floor===40);
  assert(admCtx.w.Trinity.teleportRoom(admCtx.g,"tavern_4")&&admCtx.g.state==="TAVERN"&&admCtx.g.floor===35);
  console.log("OK | 5.0.0: Setor 4 Vale da Estranheza (Fase 1) — 5 WebP, 2/3 portas, 6 realidades, 6 inimigos, Kraken 35F, Taverna S4, sync e ADM 1–40");
}

function sector4MaritimeAndColossalBosses_510(){
  const {g,w}=start(31),S4=w.Sector4,F=w.Fights;
  const swText=fs.readFileSync("sw.js","utf8");
  // 1. All 8 Sector 4 WebP assets registered, valid RIFF/WEBP, exact expected dimensions & precached in sw.js
  for(const [key,file,minBytes] of [
    ["s4BgPirate","media/s4_bg_pirate.webp",10000],
    ["s4BgDistorted","media/s4_bg_distorted.webp",10000],
    ["s4MaritimeBgs","media/s4_maritime_bgs.webp",50000],
    ["s4Floors","media/s4_floors.webp",80000],
    ["s4Enemies","media/s4_enemies.webp",50000],
    ["s4Kraken","media/s4_kraken.webp",80000],
    ["s4Corsair","media/s4_corsair.webp",80000],
    ["s4DoorsProps","media/s4_doors_props.webp",20000],
  ]){
    assert(w.ELDORIA_ASSETS[key]&&w.ELDORIA_ASSETS[key].includes(file),key+" missing in ELDORIA_ASSETS");
    assert(swText.includes(file+"?v="+w.ELDORIA_BUILD.versionName),file+" missing in sw.js");
    const buf=fs.readFileSync(file);
    assert(buf.length>=minBytes,file+" unexpectedly small: "+buf.length);
    assert.equal(buf.subarray(0,4).toString("ascii"),"RIFF");
    assert.equal(buf.subarray(8,12).toString("ascii"),"WEBP");
  }
  // 2. 10 distinct maritime ground bands (Floors 31..40) + 5 distorted reality bands = 15 unique bands
  const startBands=new Set(), allBands=new Set();
  for(let fl=31;fl<=40;fl++){
    g.loadFloor(fl);
    const ti=S4.terrainInfo(g);
    assert.equal(ti.floorBand,fl-31,`Floor ${fl} must map to band ${fl-31}`);
    startBands.add(ti.floorBand);allBands.add(ti.floorBand);
  }
  assert.equal(startBands.size,10,"Expected 10 distinct maritime starting floor bands");
  g.loadFloor(31);
  for(const rid of ["spectral_sea","mirrored","clockwork","gunpowder","nightmare"]){
    g.s4.realityId=rid;
    allBands.add(S4.terrainInfo(g).floorBand);
  }
  assert.equal(allBands.size,15,"Expected 15 total distinct Sector 4 ground bands");
  // 3. Floor 35 tavern door unlocks after beating Kraken
  g.loadFloor(35);g.stairsOpen=true;g.tavernUnlockedThisSector=true;
  const td35=g.tavernDoor();
  assert(td35&&td35.x===650&&td35.y===182,"Floor 35 tavern door missing");
  // 4. Helper to verify colossal right-edge boss behavior, multi-frame animation & full-height hurtbox
  const checkColossal=(floor,type,expectedBars,sheetKey)=>{
    g.loadFloor(floor);g.onlineRole="offline";g.enemies=[];g.camX=380;
    const h=g.heroes[0];h.x=410;h.y=210;h.invuln=1e8;g.heroes[1].hidden=true;
    g.zones[0].active=true;g._spawnWave(g.zones[0],0);
    const b=g.enemies[0];
    assert.equal(b.type,type);assert.equal(b.duel.total,expectedBars);
    assert(b.def.isColossalRight,"isColossalRight missing on "+type);
    const frames=new Set(), seenAttacks=new Set();
    const recordDraw=(time)=>{
      let depth=0;const noop=()=>{},grad=()=>({addColorStop:noop});
      const ctx=new Proxy({
        save(){depth++;},restore(){depth--;},
        createRadialGradient:grad,createLinearGradient:grad,
        drawImage(img,sx,sy){if(img===g.sprites[sheetKey])frames.add(`${sx},${sy}`);}
      },{get:(o,k)=>o[k]??noop});
      b.draw(ctx,g.camX,g.sprites,time);
      assert.equal(depth,0,type+" unbalanced save/restore");
    };
    g.sprites[sheetKey]={tag:sheetKey};
    recordDraw(0.0);recordDraw(0.6);
    const lateralBars=type==="krakenBoss"?1:expectedBars;
    for(let bar=1;bar<=lateralBars;bar++){
      for(let i=0;i<190;i++){
        if(!F.tick(b,.05,g))b.update(.05,g);
        assert.equal(b.x,786,`${type} drifted from right edge at bar ${bar} step ${i}`);
        assert.equal(b.facing,-1,`${type} flipped away from left`);
        if(b.duel.cast)seenAttacks.add(b.duel.cast.id);
        recordDraw(i*0.05);
      }
      if(bar<lateralBars)assert(F.next(b,g));
    }
    recordDraw(12.0);
    // Test exposed pose frame too
    if(type==="krakenBoss")b.krakenExposed=2;else b.corsairExposed=2;
    recordDraw(12.5);
    assert(seenAttacks.size>=3,`${type} only launched ${seenAttacks.size} attacks`);
    assert(frames.size>=5,`${type} only rendered ${frames.size} distinct sprite frames: ${[...frames].join(" ")}`);
    // Verify full-height melee hurtbox across y=172 and y=248
    h.facing=1;h.x=b.x-70;
    h.y=172;assert(h.inStrike(g,b,62,32,20),`${type} missed melee at y=172`);
    h.y=248;assert(h.inStrike(g,b,62,32,20),`${type} missed melee at y=248`);
    return {b,h};
  };
  checkColossal(35,"krakenBoss",2,"s4Kraken");
  const {b:cb,h:ch}=checkColossal(40,"corsairBoss",3,"s4Corsair");
  // 5. Corsair Truth Doors (1 unmarked True Door exposes +50% dmg!) & Danger42 sync
  S4.spawnTruthDoors(g,cb);
  assert.equal(g.s4.truthDoors.length,3);
  const trueDoor=g.s4.truthDoors.find(d=>d.isTrue);assert(trueDoor);
  cb.corsairExposed=0;cb.hp=cb.maxHp=1000;
  assert(S4.hitTruthDoor(g,trueDoor.x,trueDoor.y,10,ch));
  assert(cb.corsairExposed>3&&g.s4.truthDoors.length===0,"True Door must expose Corsair");
  const s=w.Danger42.write(cb),rep={type:"corsairBoss"};w.Danger42.read(rep,JSON.parse(JSON.stringify(s)));
  assert(rep.corsairExposed>3,"Danger42 must sync corsairExposed");
  console.log("OK | 5.1.0: Setor 4 — 15 chãos/4 fundos marítimos, Taverna 35F, Leviatã & Corsário colossais (9 quadros, 3 barras, Porta da Verdade)");
}

function vale520(){
  const {g,w}=start(31), S=w.Sector4;
  const clone=o=>JSON.parse(JSON.stringify(o));
  const guest=gameContext().g;
  guest.onlineRole="guest";guest.netCoop.mySlotIdx=1;
  const sync=()=>guest.applyOnlineSnapshot(clone(g.buildOnlineSnapshot([])));
  for(const key of ["s4Vale","s4Ground"]){
    const url=w.ELDORIA_ASSETS[key];
    assert(fs.readFileSync("sw.js","utf8").includes("./"+url));
    const b=fs.readFileSync(url.split("?")[0]);
    assert.equal(b.toString("ascii",8,12),"WEBP");
    assert.deepEqual([b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383],key==="s4Vale"?[672,6720]:[512,5400]);
  }
  const walls=new Set(),grounds=new Set(),names=new Set(),formations=new Set();
  const visit=()=>{
    const t=S.terrainInfo(g);
    for(const [set,key] of [[walls,t.wallKind+t.wallBand],[grounds,t.floorBand],[names,t.label]]){
      assert(!set.has(key),"Cenário repetido: "+key);
      set.add(key);
    }
    sync();
    assert.deepEqual(clone(S.terrainInfo(guest)),clone(t));
    assert.equal(guest.s4.doors.length,g.s4.doors.length);
  };
  g.runId="Vale-fixture";
  for(let floor=31;floor<=40;floor++){
    g.loadFloor(floor);
    visit();
    g.enemies=[];
    if(floor===35||floor===40){
      const boss=g.spawnEnemy(floor===35?"krakenBoss":"corsairBoss",786,210);
      for(let phase=2;phase<=boss.duel.total;phase++){
        boss.duel.change=0;w.Fights.next(boss,g);visit();
      }
    }
    for(const d of g.s4.doors){
      g.zones[d.afterZone].cleared=true;g.currentZoneIdx++;
      assert(S.traverseDoor(g,d));assert(!S.traverseDoor(g,d));
      const z=g.zones[d.afterZone+1];
      formations.add(z.waves[0].map(p=>[p.x-z.lockX,p.y]).join("/"));
      visit();
      assert.equal(guest.props.length,g.props.length);
      assert.deepEqual(clone(guest.props.map(p=>[p.id,p.type,p.x,p.y])),clone(g.props.map(p=>[p.id,p.type,p.x,p.y])));
    }
  }
  assert.equal(walls.size,36);assert.equal(grounds.size,36);assert.equal(formations.size,23);
  assert.equal(names.size,36);
  // A change of secret must not change any rendering operation or network field.
  S.spawnTruthDoors(g,g.enemies[0]);
  const render=()=>{
    const ops=[];
    const ctx=new Proxy({},{
      get:(_,name)=>(...args)=>{ops.push([name,...args]);return {addColorStop:(...a)=>ops.push(a)}},
      set:(_,name,v)=>{ops.push([name,v]);return true;}
    });
    S.drawWorld(ctx,g);return JSON.stringify(ops);
  };
  g.camX=380;
  const draw=render(),net=JSON.stringify(S.pack(g.s4));
  assert.equal((draw.match(/PORTA \[E\]/g)||[]).length,3);
  for(let i=0;i<3;i++){
    g.s4.truthDoors.forEach((d,j)=>d.isTrue=j===i);
    assert.equal(render(),draw);assert.equal(JSON.stringify(S.pack(g.s4)),net);
    assert.equal(g._buildSaveDataObject().s4.td[i][3],1);
  }
  sync();assert(!guest.s4.truthDoors.some(d=>d.isTrue));
  const wrong=g.s4.truthDoors[0],h=g.heroes[0];h.invuln=0;h.stats.dodgePct=0;
  const hp=h.hp;assert(S.hitTruthDoor(g,wrong.x,wrong.y,10,h));assert(h.hp<hp);
  assert(!S.hitTruthDoor(g,wrong.x,wrong.y,10,h));
  console.log("OK | 5.2.0 • 36 fundos e pisos, 23 formações, troca de andar online, segredo das três portas");
}

function pacts520(){
  for(const sign of [1,-1]){
    const {g,w}=start(32), S=w.Sector4, [h,ally]=g.heroes;
    const max=h.stats.maxHp,gold=g.gold,base=ally.stats.maxHp;
    const sceneIds=S.SCENES.filter(s=>s.rule==="nightmare").map(s=>s.tile);
    const offer=(i)=>{
      g.s4.scene=sceneIds[i];g.s4.realityId="nightmare";
      g.s4.altar={x:400,y:190,used:false};h.x=400-sign*30;h.y=190;
    };
    const confirm=()=>S.tryInteract(g,h,g.input);
    offer(0);assert(confirm());assert(!g.s4.altar.used);assert.equal(h.stats.maxHp,max);
    h.x=530;S.tick(g,.01);assert(!h.pactPrompt);
    offer(0);confirm();confirm();assert(g.s4.altar.used);
    const after=Math.round(max*(1-sign*.1));
    assert.equal(h.stats.maxHp,after);assert.equal(h.hp,Math.min(max,after));
    assert.equal(g.gold,gold);assert.equal(ally.stats.maxHp,base);assert.equal(ally.stats.pactDamage,1);
    h.recalcStats();h.recalcStats();assert.equal(h.stats.maxHp,after);
    const e=g.spawnEnemy("drownedSailor",500,190),hp=e.hp;
    h.stats.critChance=0;h.stats.orbPower=0;g.damageEnemy(e,100,h,{isCrit:false});
    assert.equal(hp-e.hp,100+sign*10);
    const saved=JSON.parse(JSON.stringify(g._buildSaveDataObject())), next=gameContext().g;
    assert(next.loadSavedRun(saved));assert.equal(next.heroes[0].stats.maxHp,after);
    next.loadFloor(33);assert.equal(next.heroes[0].stats.pactDamage,1+sign*.1);
    next.startNewRun();assert.equal(next.heroes[0].stats.pactDamage,1);
    for(let i=1;i<=3;i++){offer(i);confirm();confirm();}
    assert.equal(Object.keys(h.skills.pacts).length,3);assert(!g.s4.altar.used);
    assert.equal(h.stats.maxHp,Math.round(max*(1-sign*.3)));
    const guest=gameContext().g;guest.onlineRole="guest";guest.netCoop.mySlotIdx=1;
    guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
    assert.equal(guest.heroes[0].stats.pactDamage,h.stats.pactDamage);
    assert.equal(guest.heroes[0].stats.maxHp,h.stats.maxHp);
  }
  console.log("OK | 5.2.0 • duas barganhas individuais, confirmação, limite, dano, PV, recálculo, campanha e co-op");
}

function powder520(){
  const {g,w}=start(31),S=w.Sector4;
  g.s4.route[0]=S.SCENES.findIndex(s=>s.rule==="gunpowder");
  g.enemies=[];g.zones[0].cleared=true;g.currentZoneIdx=1;
  S.traverseDoor(g,g.s4.doors[0]);
  const p=g.props.find(p=>p.s4Prop&&p.explosive);
  for(const b of g.props)if(b!==p&&b.explosive)b.alive=false; // isolate single-fuse timing
  const [h,ally]=g.heroes;
  const events=[];g.audio={sfx:n=>events.push(n)};
  for(const hero of [h,ally]){
    hero.x=p.x;hero.y=p.y;hero.stats.dodgePct=hero.invuln=0;hero.hidden=false;
  }
  const enemy=g.spawnEnemy("drownedSailor",p.x+82,p.y);
  const escape=g.spawnEnemy("drownedSailor",p.x,p.y);
  const before=[h.hp,ally.hp,enemy.hp,escape.hp];
  g.damageProp(p,1,h);assert.equal(p.fuse,3);
  g._tickHazardsAndLoot(1);assert.equal(p.fuse,2);
  g.damageProp(p,9999,ally);assert.equal(p.fuse,2);
  g._tickHazardsAndLoot(.5);
  const save=JSON.parse(JSON.stringify(g._buildSaveDataObject())), reload=gameContext().g;
  assert(reload.loadSavedRun(save));
  const restored=reload.props.find(o=>o.id===p.id);
  assert.equal(restored.fuse,1.5);reload._tickHazardsAndLoot(1.5);assert(!restored.alive);
  const guest=gameContext().g;guest.onlineRole="guest";guest.netCoop.mySlotIdx=1;
  guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
  const copy=guest.props.find(o=>o.id===p.id);
  guest._tickHazardsAndLoot(5);assert.equal(copy.fuse,1.5);assert(copy.alive);
  g._tickHazardsAndLoot(.5);g._tickHazardsAndLoot(.999);
  assert.deepEqual([h.hp,ally.hp,enemy.hp,escape.hp],before);
  assert(p.alive);escape.x+=83;
  g._tickHazardsAndLoot(.001);assert(!p.alive);
  assert(h.hp<before[0]&&ally.hp<before[1]&&enemy.hp<before[2]);assert.equal(escape.hp,before[3]);
  g._tickHazardsAndLoot(1);
  assert.deepEqual(events.filter(n=>/^fuse|powderBlast/.test(n)),["fuse3","fuse2","fuse1","powderBlast"]);
  guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
  assert(!guest.props.find(o=>o.id===p.id).alive);
  const room=start(3).g;room.roomScene.enter("s1_catacomb",{});
  const b=room.roomScene.props.find(o=>o.explosive);room.damageProp(b,1,room.heroes[0]);
  room.update(.05);assert(Math.abs(b.fuse-2.95)<.001);
  assert.equal(room.roomScene.serializeNetState().fuses[0][0],b.id);
  console.log("OK | 5.2.0 • pavio de 3 s, área, sons, aliados, inimigos, sala, saída no último instante, salvamento e rede");
}

function bestiary530(){
  const {g,w,key}=start(31), S=w.Sector4,V=w.Vale;
  const h=g.heroes[0], creatures=new Set(), skills=new Set(), fixtures=new Set(), mimic=new Set(), marks=new Set();
  const press=()=>{key("KeyE");g.update(.016);key("KeyE",false);g.input.endFrame();};
  for(const [name,rows] of [["s4Beasts",10],["s4Objects",7]]){
    const path=w.ELDORIA_ASSETS[name];
    assert(fs.readFileSync("sw.js","utf8").includes("./"+path));
    const b=fs.readFileSync(path.split("?")[0]);
    assert.equal(b.toString("ascii",12,16),"VP8X");
    assert(b[20]&16);
    assert.equal(b.readUIntLE(24,3)+1,8*224);assert.equal(b.readUIntLE(27,3)+1,rows*224);
  }
  function visit(n){
    const s=g.s4,p=s.fixture,r=V.rooms[n],chest=g.props.find(o=>o.type==="chest");
    assert.equal(s.room,n);assert.equal(p.art,n);fixtures.add(r.item);
    assert(p.x>0&&p.x<g.floorCfg.worldLen);
    const pair=g.enemies.filter(e=>e.alive&&e.def.valeIndex!=null);
    assert.deepEqual(Array.from(pair,e=>e.def.valeIndex).sort((a,b)=>a-b),[n*2,n*2+1]);
    h.invuln=0;h.x=p.x;h.y=p.y;h.vx=42;h.vy=0;
    g.camX=Math.max(0,p.x-175);
    for(const e of pair){
      creatures.add(e.def.name);skills.add(e.def.technique||e.def.valeSkill);
      e.x=h.x+54;e.y=h.y;
      V.cast(g,e,h);assert(e.valeGlow>0);
    }
    s.marks=[];s.flights=[];
    if(n===29)h.vx=0;
    V.environment(g,h);
    assert(s.marks.length>0,r.hint);
    marks.add(JSON.stringify(s.marks.map(m=>[m.kind,m.x-g.camX,m.y,m.rx,m.ry,m.duration])));
    for(const m of s.marks)assert([m.x,m.y,m.rx,m.ry,m.duration].every(Number.isFinite));
    h.invuln=60;
    V.tick(g,3.2);s.marks=[];
    assert(S.tryInteract(g,h,g.input),r.item);
    assert(p.used);assert(!S.tryInteract(g,h,g.input));
    if(chest){
      h.x=chest.x;h.y=chest.y;
      assert(S.tryInteract(g,h,g.input));assert(!chest.alive);
      if(r.chest===6){
        const e=g.enemies.at(-1);
        assert(e.def.valeIndex>=76);mimic.add(e.type);V.cast(g,e,h);
      }
    }
    V.tick(g,3.3);
    for(const e of g.enemies)assert(Number.isFinite(e.hp));
  }
  for(let floor=31;floor<=40;floor++){
    g.loadFloor(floor);
    const boss=g.zones[0].isBoss;
    if(boss)g._spawnWave(g.zones[0],0);
    visit(floor-31);
    if(boss){
      const e=g.enemies.find(e=>e.def.isBoss);
      for(let j=2;j<=e.duel.total;j++){e.duel.change=0;w.Fights.next(e,g);visit(floor===35?35:34+j);}
    }
  }
  for(let i=0;i<25;i++){
    g.loadFloor(33);g.enemies=[];g.zones[0].cleared=true;g.currentZoneIdx=1;
    g.s4.route[5]=i;assert(S.traverseDoor(g,g.s4.doors[0]));
    // A forced route uses the same grouping as layout() on a normal run.
    const z=g.zones[1];V.wave(z,i+10);z.waves[0].splice(2);g._spawnWave(z,0);
    visit(i+10);
  }
  assert.equal(creatures.size,76);assert.equal(skills.size,76);assert.equal(fixtures.size,38);
  assert.equal(mimic.size,4);assert.equal(marks.size,38);
  for(let floor=31;floor<=40;floor++){
    g.loadFloor(floor);
    for(const [i,z] of g.zones.entries()){
      if(i)S.traverseDoor(g,g.s4.doors[i-1]);
      const pair=new Set(z.waves.flat().map(e=>w.ENEMY_DEFS[e.type].valeIndex).filter(n=>n!=null));
      assert.equal(pair.size,2);assert([...pair].every(n=>Math.floor(n/2)===g.s4.room));
    }
  }
  g.loadFloor(31);g.enemies=[];h.x=g.s4.fixture.x;h.y=g.s4.fixture.y;press();
  assert(g.s4.fixture.used);
  const reload=gameContext().g;
  assert(reload.loadSavedRun(JSON.parse(JSON.stringify(g._buildSaveDataObject()))));assert(reload.s4.fixture.used);
  console.log("OK | 5.3.0 • 38 encontros, 76 moradores, 4 mímicos, artes, poderes, baús, uso único de móveis e retomada");
}

function chain530(){
  const {w,g}=start(39),V=w.Vale,S=w.Sector4,h=g.heroes[0];
  g.enemies=[];h.x=40;
  const [a,b,c]=g.props.filter(o=>o.explosive);
  a.x=420;b.x=562;c.x=686;a.y=b.y=c.y=201;
  g.damageProp(a,1,h);g._tickHazardsAndLoot(1.47);assert(!b.fuse);
  g._tickHazardsAndLoot(.02);assert.equal(b.fuse,3);assert(!c.fuse);
  g._tickHazardsAndLoot(1.31);assert.equal(c.fuse,3);
  g._tickHazardsAndLoot(.2);assert(!a.alive&&b.alive&&c.alive);
  const saved=JSON.parse(JSON.stringify(g._buildSaveDataObject())),reload=gameContext().g;
  assert(reload.loadSavedRun(saved));assert.equal(reload.props.find(o=>o.id===c.id).fuse,2.8);
  g._tickHazardsAndLoot(1.5);assert(!b.alive&&c.alive);
  g._tickHazardsAndLoot(1.3);assert(!c.alive);
  g.loadFloor(31);g.enemies=[];
  const [one,two]=g.props.filter(o=>o.explosive);
  one.x=250;two.x=393;one.y=two.y=200;
  g.damageProp(two,1,h);g._tickHazardsAndLoot(2.99);assert(!one.fuse);
  one.x=two.x-82;g._tickHazardsAndLoot(.01);assert.equal(one.fuse,3);assert(!two.alive);
  g.damageProp(one,1,h);assert.equal(one.fuse,3);
  const e=g.spawnEnemy("vale1",218,189);
  h.x=108;h.y=213;h.invuln=0;e.valeCd=0;e.update(.02,g);
  assert.equal(g.s4.flights.length,1);
  S.tick(g,.4);
  const guest=gameContext().g;guest.onlineRole="guest";guest.netCoop.mySlotIdx=1;
  const sync=()=>guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
  sync();
  assert.equal(guest.enemies[0].def.valeIndex,1);
  assert.equal(guest.s4.flights[0].t,.4);
  S.tick(guest,1);assert.equal(guest.s4.flights[0].t,.4);
  S.tick(g,.61);assert.equal(g.s4.flights.length,0);
  assert(g.props.some(p=>p.explosive&&p.alive&&p.x===108&&p.fuse===3));
  sync();assert(!guest.s4.flights.length);
  assert(guest.props.some(p=>p.alive&&p.x===108&&p.fuse===3));
  V.enter(g,20);const p=g.s4.fixture;h.x=p.x;h.y=p.y;
  for(const b of g.props)if(b.explosive)g.damageProp(b,1,h);
  assert(S.tryInteract(g,h,g.input));g._tickHazardsAndLoot(3.1);
  assert(g.props.every(b=>!b.explosive||b.alive&&!b.fuse));
  V.enter(g,32);h.x=g.s4.fixture.x;h.y=g.s4.fixture.y;
  V.environment(g,h);const rail=g.s4.marks[0],y=rail.y;
  S.tryInteract(g,h,g.input);assert.equal(rail.y,420-y);
  g.enemies=[];const caster=g.spawnEnemy("vale64",h.x+70,h.y);V.cast(g,caster,h);caster.alive=false;
  S.tick(g,.1);assert(!g.s4.marks.some(m=>m.uid===caster.uid));
  console.log("OK | 5.3.0 • propagação em três barris, limite de alcance, entrada na explosão, arremesso, desarme, trilho e rede");
}
function click54(ctx,act,attrs={}){
  const {g,modal}=ctx;
  const tag=modal.innerHTML.match(/<button\b[^>]*>/g)?.find(t=>t.includes('data-ui-act="'+act+'"')&&
    Object.entries(attrs).every(([k,v])=>t.includes('data-'+k+'="'+v+'"')));
  assert(tag&&!tag.includes("disabled"),"botão disponível "+act);
  const dataset=Object.fromEntries(Array.from(tag.matchAll(/data-([a-z-]+)="([^"]*)"/g),m=>[m[1],m[2]]));
  let handler;
  const el={dataset,getAttribute:k=>dataset[k.slice(5)],addEventListener:(k,f)=>{if(k==="click")handler=f;}};
  modal.querySelectorAll=k=>k==="[data-ui-act]"?[el]:[];
  g.modals._wireEvents();modal.querySelectorAll=()=>[];
  handler({stopPropagation(){}});
}

function armory540(){
  const ctx=start(),{g,w,modal}=ctx,I=w.ItemSystem,A=w.Arsenal,SS=w.SkillSystem;
  const make=(id,n)=>I.createItemInstance(id,n);
  const all=(h,game=g)=>[...Object.values(h.equip).flat(),...h.bag,...(game.getOverflowBag?.(0)||[])].filter(Boolean).map(o=>o.uid).sort().join(",");
  for(const id of Object.keys(w.HERO_DEFS)){
    const h=new w.Hero(id,200,200,false);
    g.heroes=[h];g.activeIdx=0;g.generalBag=[];
    const dup1=make("helm_ferro"),dup2=make("helm_ferro"),helm2=make("helm_ferro",2),ruby=make("acc_anel_rubi"),tele=make("art_anel_teleporte");
    h.bag=[dup1,dup2,helm2,ruby,tele];
    assert.equal(A.stacks(h.bag.map(it=>({it}))).length,4);
    const before=all(h);
    g.modals.open("equip");
    assert(modal.innerHTML.includes("Aplicar e equipar"),id);
    assert.equal(g.getOverflowBag(0).length,2,id+" excess duplicates routed to overflow");
    assert.equal(h.bag.length,3,id+" bag keeps 1 best copy per templateId");
    assert.equal(new Set(I.getEquippedList(h.equip).map(t=>t.templateId)).size,I.getEquippedList(h.equip).length);
    const p=A.preview(h,h.bag);
    if(id!=="adm")assert.equal(p.equip.helmet,helm2);
    assert.equal(before,all(h));assert.equal(new Set(p.moves.map(m=>m.item.templateId)).size,p.moves.length);
    if(id==="emilia"){
      assert(!p.moves.some(m=>m.item.templateId==="acc_anel_rubi"));
      click54(ctx,"inspect-item",{uid:ruby.uid});
      assert(modal.innerHTML.includes("não melhoram as curas")&&modal.innerHTML.includes("Sem efeito"));
      assert(!modal.innerHTML.includes('data-mode="offense"'));
    }
    g.modals.close();g.modals.open("skills");click54(ctx,"skill-tab",{tab:"martial"});
    assert(modal.innerHTML.includes(SS.adapt(h,SS.NODE_BY_ID.a_costas).name));
    const points=h.skills.points;
    click54(ctx,"skill-select",{id:"c_forca"});click54(ctx,"skill-select",{id:"c_forca"});
    assert.equal(h.skills.points,points);
    if(id==="adm")assert(!SS.canUnlockNode(h,"c_forca",[]).ok);
    else{
      click54(ctx,"skill-unlock",{id:"c_forca"});
      assert.equal(h.skills.points,points-1);
      assert(h.skills.unlocked.includes("c_forca"));
    }
    g.modals.close();
  }
  console.log("OK | Armaria, pilhas, alertas e compra consciente na árvore dos 12 protagonistas e do ADM");

  const t=start(),h=t.g.heroes[0],sys=t.w.ItemSystem,ar=t.w.Arsenal;
  t.g.generalBag=[];
  const hat=make("helm_ferro"),better=make("helm_ferro",3),reserve=make("boss_couraca_tita");
  reserve.manualReserve=true;h.equip.boots.cursed=true;
  const old=h.equip,active=h.equip.artifacts[0]=make("art_anel_teleporte");
  h.recalcStats();h.hp=37;h.energy=15;
  h.bag=[hat,better,reserve,...["agua_mineral","boss_orbe_sabedoria","acc_anel_rubi","acc_anel_rubi","emilia_4",
    "art_sino_chamas","boot_vulcao","acc_anel_safira","tome_fogo"].map(id=>make(id))];
  assert(h.bag.every(Boolean));
  const snapshot=all(h,t.g),money=t.g.gold,preview=ar.preview(h,h.bag,{mode:"guard"});
  assert(preview.moves.length>1);assert.equal(preview.equip.boots,old.boots);
  assert.equal(preview.equip.armor,old.armor);assert.equal(preview.equip.artifacts[0],active);
  assert(preview.equip.artifacts.filter(o=>o?.activeSkill).length>=2,"multiple active artifacts allowed in v5.7.0");
  assert.equal(preview.equip.accessories.filter(o=>o?.templateId==="acc_anel_rubi").length,1);
  assert(!preview.moves.some(m=>m.item.hero==="emilia"));
  t.g.modals.open("equip");click54(t,"ar-mode",{mode:"guard"});click54(t,"ar-apply");
  assert.equal(h.equip.helmet,better);assert.equal(h.skills.armoryFilter.mode,"guard");
  assert.equal(t.g.gold,money);assert.equal(all(h,t.g),snapshot);assert.equal(h.hp,37);
  assert(ar.canUndo(h,h.bag,t.g.getOverflowBag(0)));
  h.hp-=6;click54(t,"ar-undo");assert.equal(h.hp,31);assert.equal(h.energy,15);assert.equal(h.equip,old);
  assert.equal(all(h,t.g),snapshot);
  ar.apply(t.g,0,{category:"gear",rarity:"incomum",query:"ruinas",mode:"guard",priority:"maxHp",auto:true});
  assert.equal(h.equip.helmet,better);assert.equal(h.equip.accessories.filter(Boolean).length,old.accessories.filter(Boolean).length);
  const next=make("helm_ferro",4);h.bag.push(next);
  assert(sys.tryAutoEquip(h,h.bag,next));assert.equal(h.equip.helmet,next);
  assert(!ar.canUndo(h,h.bag));ar.apply(t.g,0,{undo:true});assert.equal(h.equip.helmet,next);
  const data=JSON.parse(JSON.stringify(t.g._buildSaveDataObject())),resume=start().g;
  assert(resume.loadSavedRun(data));assert.equal(resume.heroes[0].skills.armoryFilter.query,"ruinas");
  assert.equal(resume.heroes[0].equip.helmet.uid,next.uid);
  console.log("OK | prévia e aplicação imediata, reservas, vínculos, Q, cópias, desfazer sem curar, próximos saques e salvamento");

  const u=start(),[a,b]=u.g.heroes;
  a.onlineSlotIdx=0;b.onlineSlotIdx=1;a.bag=[make("helm_ferro")];b.bag=[make("helm_ferro",2)];
  const first=a.equip,second=b.equip;
  u.g.onlineRole="host";u.g.activeIdx=0;u.g.netCoop.players=[{slotIdx:1,peerId:"guest"}];
  let reply;u.g.netCoop._sendToPeer=(peer,msg)=>{if(peer==="guest")reply=msg;};
  u.g.handleOnlineGuestRpc(1,{act:"armory",data:{mode:"guard",heroIndex:0}});
  assert.equal(a.equip,first);assert.equal(b.equip.helmet.upgradeLevel,2);
  assert.equal(reply.t,"armory-result");
  u.g.modals.open("equip");click54(u,"tab-hero",{idx:1});
  assert(u.modal.innerHTML.includes("Inventário privado")&&!u.modal.innerHTML.includes("Aplicar e equipar"));
  u.g.handleOnlineGuestRpc(1,{act:"armory",data:{undo:true,heroIndex:0}});
  assert.equal(b.equip,second);
  console.log("OK | no online, o anfitrião só aplica e desfaz no inventário do remetente");
  const x=start(),p=x.g.heroes[0],planner=x.w.Arsenal;
  const defensive=make("helm_ferro"),damage=make("helm_cavaleiro");
  defensive.stats={maxHp:90,armorPct:6};damage.stats={atk:22,armorPct:6};
  p.bag=[damage,defensive];
  assert.equal(planner.preview(p,p.bag,{mode:"guard"}).equip.helmet,defensive);
  assert.equal(planner.preview(p,p.bag,{mode:"offense"}).equip.helmet,damage);
  assert.equal(planner.preview(p,p.bag,{mode:"offense",priority:"maxHp"}).equip.helmet,defensive);
  assert.equal(planner.preview(p,p.bag,{mode:"guard",priority:"atk"}).equip.helmet,damage);
  assert.equal(planner.preview(p,p.bag,{category:"weapons"}).moves.length,0);
  assert.equal(planner.preview(p,p.bag,{mode:"offense",priority:"stealthBonus"}).f.priority,"");
  console.log("OK | os focos alteram o conjunto, a prioridade explícita vence e a categoria limita a busca");
}


function martial540(){
  const {w,g}=boticaria(),[h,a]=g.heroes,E=w.Emilia,SS=w.SkillSystem;
  const baseRange=E.range(h);
  h.skills.unlocked=SS.MARTIAL_NODES.map(n=>n.id);h.recalcStats();
  assert.equal(E.range(h),baseRange+30);
  assert(E.help(h).includes("10 MP e uma dose a cada 1,7 s"));
  assert.equal(h.stats.critChance,0);assert(!h.stats.hasSupremeShockwave);
  g.enemies=[];h.x=120;a.x=295;h.y=a.y=202;a.hp=15;
  h.energy=h.stats.maxMana;h.rage=0;
  const initial=h.energy;
  assert(h.tryAttack(g));
  assert.equal(h.attackCooldown,1.7);assert.equal(h.energy,initial-10);
  E.tick(g,h,.65);
  assert.equal(a.hp,15+Math.min(12,Math.round(a.stats.maxHp*.04))+5);
  assert.equal(a.remedy.points,5);assert.equal(a.remedy.ward,2);
  assert.equal(h.rage,4*1.15);
  E.stepBuff(a,2.1);assert(!a.remedy);
  h.clinic.fx=null;h.state="idle";a.energy=0;
  assert(h.trySecondary(g,true));assert.equal(a.energy,Math.min(24,Math.ceil(a.stats.maxMana*.16))+4);
  assert.equal(h.clinic.cool.mana,12*(1-.15-.03));
  h.clinic.fx=null;h.state="idle";assert(h.trySpecial1(g));
  assert.equal(a.remedy.points,Math.min(22,Math.round(a.stats.maxHp*.08))+4);
  h.clinic.fx=null;h.state="idle";a.dressing=0;h.attackCooldown=0;
  const paid=h.energy,doses=h.clinic.doses;
  assert(h.tryAttack(g));a.hp=a.stats.maxHp;E.tick(g,h,.65);
  assert.equal(h.energy,paid);assert.equal(h.clinic.doses,doses);
  console.log("OK | Emília usa os talentos antigos para cura, custo, alcance, escudo, Infusão e devolução exata da mana");

  const t=start(),S=t.w.SkillSystem,game=t.g;
  for(const id of ["dravok","dravok2","nayel","thalion","kingdra","tyler","noctoris","rendall","alien"]){
    const hero=new t.w.Hero(id,200,200,false);
    hero.skills.unlocked=["a_costas"];hero.strikes=2;hero.energy=id==="noctoris"?0:hero.stats.maxMana;
    const e={def:{isBoss:true},burnTimer:2,slowTimer:1,x:170,facing:1};
    assert.equal(S.flankBonus(hero,e,id==="tyler"?30:180),1.12,id);
    e.facing=-1;assert.equal(S.flankBonus(hero,e,180),1.28,id);
  }
  const ranger=new t.w.Hero("nayel",210,200,false);
  game.heroes=[ranger];game.enemies=[];
  const foe=x=>{const e=game.spawnEnemy("skeleton",x,200);e.hp=e.maxHp=2000;return e;};
  const center=foe(380),near=foe(410),far=foe(520);
  ranger.skills.unlocked=["c_supremo","c_precisao"];
  const extra=t.w.ItemSystem.createItemInstance("acc_anel_rubi");extra.stats={critChance:65};
  ranger.equip.accessories[1]=extra;ranger.recalcStats();
  assert.equal(ranger.stats.critChance,40);assert.equal(ranger.stats.critAttack,7);
  ranger.strikes=3;
  game.damageEnemy(center,20,ranger,{isCrit:false});
  assert.equal(near.hp,2000);
  game.damageEnemy(center,20,ranger,{isCrit:false});
  assert(near.hp<2000);assert.equal(far.hp,2000);assert.equal(ranger.strikes,5);
  console.log("OK | nove estilos de flanco, limite de crítico e onda a distância sem reação infinita");
}


function armory550(){
  const ctx=start(),{w,g,modal}=ctx,[h,partner]=g.heroes,A=w.Arsenal,I=w.ItemSystem;
  const make=id=>I.createItemInstance(id);
  const ward=make("helm_ferro"),fire=make("helm_cavaleiro");
  ward.stats={maxHp:60,armorPct:6};fire.stats={atk:20,armorPct:6};
  h.bag=[ward,fire];
  const choose=(d={})=>A.preview(h,h.bag,{mode:"guard",...d});
  assert.equal(choose().equip.helmet,ward);
  assert.equal(choose({sub:"offense",weight:15}).equip.helmet,ward);
  assert.equal(choose({sub:"offense",weight:45}).equip.helmet,fire);
  assert.equal(choose({sub:"atk",weight:30}).equip.helmet,fire);
  assert.equal(choose({sub:"atk",weight:45,priority:"maxHp"}).equip.helmet,ward);
  assert.equal(choose({sub:"guard",weight:45}).f.weight,0);
  assert.equal(choose({sub:"unknown",weight:45}).f.sub,"");
  assert.equal(choose({sub:"offense",weight:99}).f.weight,30);
  const select=(id,value)=>{
    const old=modal.querySelector;
    let handler;
    const el={value,focus(){},addEventListener:(name,fn)=>{if(name==="change")handler=fn;}};
    modal.querySelector=key=>key==="#"+id?el:old(key);
    A.bind(g.modals);modal.querySelector=old;handler();
  };
  g.modals.open("equip");
  click54(ctx,"ar-mode",{mode:"guard"});select("ar-sub","offense");click54(ctx,"ar-weight",{weight:45});
  assert(modal.innerHTML.includes("Defesa 55%")&&modal.innerHTML.includes("Ataque 45%"));
  click54(ctx,"ar-apply");assert.equal(h.equip.helmet,fire);
  assert(modal.innerHTML.includes("ar-land")&&modal.innerHTML.includes("ar-temper"));
  assert.equal(h.skills.armoryFilter.sub,"offense");assert.equal(h.skills.armoryFilter.weight,45);
  g.modals.close();g.modals.open("equip");assert.equal(g.modals.arWeight,45);
  const save=()=>JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  const saved=start().g;assert(saved.loadSavedRun(save()));
  assert.equal(saved.heroes[0].skills.armoryFilter.sub,"offense");assert.equal(saved.heroes[0].skills.armoryFilter.weight,45);
  select("ar-sub","");click54(ctx,"ar-apply");assert.equal(h.skills.armoryFilter.weight,0);
  assert.equal(h.equip.helmet,ward);click54(ctx,"ar-undo");assert.equal(h.equip.helmet,fire);
  console.log("OK | subprioridade por foco ou atributo, intensidade, regra absoluta, remoção, desfazer e retomada");

  click54(ctx,"inspect-item",{uid:fire.uid});click54(ctx,"ar-keep");
  assert(A.held(h,fire));assert.equal(choose().equip.helmet,fire);
  A.apply(g,0,{mode:"guard",auto:true});assert.equal(h.equip.helmet,fire);
  const strong=make("helm_glacial");strong.stats={maxHp:500};
  h.bag.push(strong);assert(!I.tryAutoEquip(h,h.bag,strong));
  const protectedRun=start().g;assert(protectedRun.loadSavedRun(save()));
  assert(A.held(protectedRun.heroes[0],protectedRun.heroes[0].equip.helmet));
  click54(ctx,"ar-keep");assert(!A.held(h,fire));
  assert.equal(choose().equip.helmet,strong);
  click54(ctx,"ar-style",{manual:1});
  assert(h.skills.armoryManual&&!h.skills.autoSwap);
  assert(!modal.innerHTML.includes("ar-apply")&&!modal.innerHTML.includes("Sugestões primeiro"));
  assert(!modal.innerHTML.includes("ar-sub")&&!I.tryAutoEquip(h,h.bag,strong));
  assert.equal(choose().moves.length,0);
  A.apply(g,0,{mode:"guard",auto:true});assert.equal(h.equip.helmet,fire);
  click54(ctx,"inspect-item",{uid:ward.uid});click54(ctx,"equip-bag",{idx:h.bag.indexOf(ward)});
  assert.equal(h.equip.helmet,ward);
  const free=start().g;assert(free.loadSavedRun(save()));
  assert(free.heroes[0].skills.armoryManual&&!free.heroes[0].skills.autoSwap);
  assert(!partner.skills.armoryManual);
  click54(ctx,"ar-style",{manual:0});
  assert(!h.skills.armoryManual&&!h.skills.autoSwap);assert.equal(h.equip.helmet,ward);
  console.log("OK | peça protegida no saque e na montagem, modo manual persistente e volta sem troca automática");

  const c=boticaria(),doc=c.g.heroes[0];
  assert.equal(c.w.Arsenal.preview(doc,[],{sub:"atk"}).f.sub,"");
  c.w.Arsenal.apply(c.g,0,{manual:true});
  const gold=c.g.gold;
  const robe=make("emilia_3"),spare=make("helm_couro");
  for(const item of [robe,spare])c.g._collectLootDrop({item,ownerHeroIdx:0},doc);
  assert(doc.bag.includes(robe)&&!doc.bag.includes(spare)&&c.g.getOverflowBag(0).includes(spare));assert.equal(c.g.gold,gold);
  const clinic=boticaria().g;assert(clinic.loadSavedRun(JSON.parse(JSON.stringify(c.g._buildSaveDataObject()))));
  assert.equal(clinic.heroes[0].bag.length,1);
  assert(clinic.getOverflowBag(0).some(x=>x.templateId==="helm_couro"));
  assert.notEqual(clinic.heroes[0].equip.vestes.templateId,"emilia_3");
  console.log("OK | a mala manual de Emília guarda itens úteis e envia cópias repetidas ao Geral sem venda ao recarregar");

  const other=make("art_anel_teleporte");partner.equip.artifacts[0]=other;
  g.modals.inspectUid=g.modals.pinnedUid=other.uid;g.modals.render();
  assert(!modal.innerHTML.includes(other.uid)&&!modal.innerHTML.includes(other.name));
  g.onlineRole="host";g.activeIdx=0;
  click54(ctx,"tab-hero",{idx:1});g.modals.inspectUid=g.modals.pinnedUid=other.uid;g.modals.render();
  assert(!modal.innerHTML.includes(other.uid)&&!modal.innerHTML.includes(other.name)&&!modal.innerHTML.includes("ar-worn"));
  assert(modal.innerHTML.includes("Inventário privado"));
  const r=gameContext(),next=r.g;
  next.enterOnlineGuestMode(1,[{heroId:"kirk",slotIdx:0},{heroId:"dravok",slotIdx:1}],1,"PLAYING");
  next.modals.open("equip");assert(r.modal.innerHTML.includes("Sincronizando suas peças"));
  assert(!r.modal.innerHTML.includes("ar-worn")&&!r.modal.innerHTML.includes("ar-apply"));
  next.applyOnlineRpgSync({recipient:2,heroes:[{id:"kirk",slotIdx:0,equip:partner.equip,bag:[other]}]});
  assert(!r.modal.innerHTML.includes(other.uid)&&next.heroes.every(x=>!x.bag.length));
  console.log("OK | sem prévia de aliados, itens provisórios, comparações antigas ou pacotes alheios");
}

function armory560(){
  // 1. media/armory_ui.webp valid RIFF/WEBP 512x384 & precached in sw.js
  const swText=fs.readFileSync("sw.js","utf8");
  assert(/\.\/media\/armory_ui\.webp\?v=\d+\.\d+\.\d+/.test(swText),"armory_ui.webp missing in sw.js");
  const uiBuf=fs.readFileSync("media/armory_ui.webp");
  assert(uiBuf.length>15000,"armory_ui.webp too small");
  assert.equal(uiBuf.subarray(0,4).toString("ascii"),"RIFF");
  assert.equal(uiBuf.subarray(8,12).toString("ascii"),"WEBP");

  // 2. Baltazar Grayskin rename + inspector + search by "grayskin"
  const ctx=start(),{w,g,modal}=ctx,I=w.ItemSystem,A=w.Arsenal;
  const make=(id,n)=>I.createItemInstance(id,n);
  assert.equal(w.HERO_DEFS.dravok.name,"BALTAZAR GRAYSKIN");
  assert.equal(w.HERO_DEFS.dravok.shortName,"BALTAZAR");
  const h=g.heroes[0];assert.equal(h.id,"dravok");
  const baltWeapon=make("art_anom_dravok"),voltWeapon=make("volt_lamina_drop");
  g.generalBag=[];h.bag=[baltWeapon,voltWeapon];
  g.modals.open("equip");
  assert(modal.innerHTML.includes("BALTAZAR GRAYSKIN"));
  click54(ctx,"inspect-item",{uid:baltWeapon.uid});
  assert(modal.innerHTML.includes("Exclusivo: BALTAZAR GRAYSKIN"));
  assert(modal.innerHTML.includes("O que faz:")&&modal.innerHTML.includes("O que oferece:"));
  click54(ctx,"inspect-item",{uid:voltWeapon.uid});
  assert(modal.innerHTML.includes("Exclusivo: DRAVOK"));
  g.modals.inspectUid=null;g.modals.bagSearch="grayskin";g.modals.render();
  assert(modal.innerHTML.includes(baltWeapon.uid)&&!modal.innerHTML.includes(voltWeapon.uid));
  g.modals.bagSearch="";
  console.log("OK | 5.6.0: Baltazar Grayskin, selo Exclusivo, busca e atlas armory_ui.webp");

  // 3. Strict anti-duplicate rule across multi-slot groups + upgrade replacement routes old to overflow
  const r1=make("acc_anel_rubi"),r1dup=make("acc_anel_rubi"),r1up=make("acc_anel_rubi",2);
  const w1=make("faca_osso"),w1dup=make("faca_osso");
  const o1=make("orb_fogo"),o1dup=make("orb_fogo");
  const a1=make("art_grilhao"),a1dup=make("art_grilhao");
  const c1=make("card_nevoa"),c1dup=make("card_nevoa");
  h.equip=I.createEmptyEquipment("dravok");
  h.equip.accessories[0]=r1;h.equip.weapons[0]=w1;h.equip.orbs[0]=o1;h.equip.artifacts[0]=a1;h.equip.witchCards[0]=c1;
  assert.equal(I.equipPlan(h,r1dup,null),null,"equal ring duplicate must be blocked");
  assert.equal(I.equipPlan(h,r1dup,1),null,"equal ring in slot 2 must be blocked");
  assert.equal(I.equipPlan(h,r1up,1),null,"upgraded ring in slot 2 must be blocked");
  const upPlan=I.equipPlan(h,r1up,0);
  assert(upPlan&&upPlan.index===0&&upPlan.old===r1,"upgraded ring must replace slot 0");
  assert.equal(I.equipPlan(h,w1dup,1),null,"duplicate weapon blocked");
  assert.equal(I.equipPlan(h,o1dup,1),null,"duplicate orb blocked");
  assert.equal(I.equipPlan(h,a1dup,1),null,"duplicate artifact blocked");
  const dupCardPlan=I.equipPlan(h,c1dup,1);
  assert(dupCardPlan&&dupCardPlan.index===1,"duplicate witchCard consumable allowed in slot 1");
  h.bag=[r1up];
  g.modals.render();
  click54(ctx,"equip-bag",{uid:r1up.uid});
  assert.equal(h.equip.accessories[0],r1up);
  assert(g.getOverflowBag(0).includes(r1),"replaced lower copy must go to overflow");
  console.log("OK | 5.6.0: bloqueio estrito de itens repetidos e substituição enviando cópia inferior ao Geral");

  // 4. Loot/buy duplicate routing, salvage -> components -> forge+1 -> sell -> restore -> save/load + online privacy
  g.generalBag=[];g.scrapComponents=0;
  const lootDup=make("acc_anel_rubi");
  g._collectLootDrop({item:lootDup,ownerHeroIdx:0},h);
  assert(!h.bag.includes(lootDup)&&g.getOverflowBag(0).includes(lootDup));
  g.gold=5000;g.soldStock={};
  const bought=g.shopStock(1).find(it=>it.templateId==="orb_fogo");
  if(bought){
    g._setState("TAVERN");g.applyTrade(0,"buy",{id:"orb_fogo"});
    assert(g.getOverflowBag(0).some(x=>x.templateId==="orb_fogo"),"bought duplicate routed to overflow");
  }
  const restoreTarget=make("acc_anel_safira");
  g.generalBag.push(restoreTarget);
  g.modals.render();
  click54(ctx,"ar-tab",{tab:"scrap"});
  assert(modal.innerHTML.includes("Inventário Geral · Lixo &amp; Componentes"));
  click54(ctx,"ar-scrap-restore",{uid:restoreTarget.uid});
  assert(h.bag.includes(restoreTarget)&&!g.generalBag.includes(restoreTarget));
  const salvageCount=g.generalBag.length;assert(salvageCount>=1);
  click54(ctx,"ar-salvage-all");
  assert.equal(g.generalBag.length,0);
  const compAfter=g.getComponents(0);assert(compAfter>0);
  g.scrapComponents=100;
  const lvBefore=r1up.upgradeLevel||0;
  g.modals.render();
  click54(ctx,"ar-forge-comp",{uid:r1up.uid});
  assert.equal(r1up.upgradeLevel,lvBefore+1);assert(g.getComponents(0)<100);
  const sellJunk=make("helm_couro");g.generalBag.push(sellJunk);
  const goldBefore=g.gold;g.modals.render();
  click54(ctx,"ar-sell-scrap",{uid:sellJunk.uid});
  assert.equal(g.gold,goldBefore+I.getSellPrice(sellJunk));
  const junkKeep=make("boot_viajante");g.generalBag.push(junkKeep);
  const saved=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  const restored=start().g;assert(restored.loadSavedRun(saved));
  assert.equal(restored.getComponents(0),g.getComponents(0));
  assert(restored.getOverflowBag(0).some(x=>x.uid===junkKeep.uid));
  // Online privacy check for scrapBag/scrapComponents
  const on=start(),[p1,p2]=on.g.heroes,net=on.g.netCoop;
  p1.onlineSlotIdx=0;p2.onlineSlotIdx=1;
  on.g.onlineRole="host";net.role="host";
  const secret1=make("helm_ferro"),secret2=make("helm_cavaleiro");
  p1.scrapBag=[secret1];p2.scrapBag=[secret2];
  p1.skills.scrapComponents=17;p2.skills.scrapComponents=42;
  net.players=[{slotIdx:0,peerId:"p0",isHost:true,itemFormat:1},{slotIdx:1,peerId:"p1",itemFormat:1}];
  let pkt;net._sendToPeer=(id,msg)=>{if(id==="p1")pkt=JSON.parse(JSON.stringify(msg));};
  net.broadcastFullRpgSync();
  assert(!JSON.stringify(pkt).includes(secret1.uid),"P1 scrapBag leaked to P2");
  assert(pkt.heroes[1].scrapBag.some(x=>(Array.isArray(x)?x[1]:x.uid)===secret2.uid));
  assert.equal(pkt.heroes[0].skills.scrapComponents,undefined);
  assert.equal(pkt.heroes[1].skills.scrapComponents,42);
  console.log("OK | 5.6.0: Lixo & Componentes, desmontagem, forja por componentes, venda, resgate, save e privacidade online");

  // 5. Attribute build switching ignores visual bag filter + shows before→after preview + slot filter + sort by attribute
  const bCtx=start(),bh=bCtx.g.heroes[0];
  bCtx.g.generalBag=[];
  const hAtk=make("helm_cavaleiro"),hHp=make("helm_ferro"),hSpd=make("boot_vulcao"),hBasic=make("helm_couro",2);
  hAtk.stats={atk:30,armorPct:4};hHp.stats={maxHp:120,armorPct:4};hSpd.stats={speed:28,armorPct:2};
  bh.equip=I.createEmptyEquipment("dravok");
  bh.equip.helmet=hBasic;
  bh.bag=[hAtk,hHp,hSpd];
  bCtx.g.modals.open("equip");
  // Set a restrictive visual bag filter (weapons) — must NOT block Guided attribute build preview/apply!
  bCtx.g.modals.bagCat="weapons";bCtx.g.modals.render();
  click54(bCtx,"ar-attr-focus",{attr:"atk"});
  assert(bCtx.modal.innerHTML.includes("ar-diff-grid")&&bCtx.modal.innerHTML.includes("ar-swap-list"),"preview diff grid must be visible before applying");
  assert(bCtx.modal.innerHTML.includes(hAtk.name));
  click54(bCtx,"ar-apply");
  assert.equal(bh.equip.helmet,hAtk,"atk focus must equip hAtk even with visual filter active");
  click54(bCtx,"ar-attr-focus",{attr:"maxHp"});
  assert(bCtx.modal.innerHTML.includes("Prévia antes → depois"));
  click54(bCtx,"ar-apply");
  assert.equal(bh.equip.helmet,hHp,"maxHp focus must switch to hHp");
  click54(bCtx,"ar-attr-focus",{attr:"speed"});click54(bCtx,"ar-apply");
  assert.equal(bh.equip.boots,hSpd,"speed focus must equip hSpd");
  // Reset visual filter, test slot filtering (empty & occupied) + sort by attribute
  bCtx.g.modals.bagCat="all";
  const ringTest=make("acc_anel_rubi");
  bh.equip.helmet=hBasic;
  bh.bag=[hAtk,hHp,ringTest];
  bCtx.g.modals.render();
  click54(bCtx,"ar-slot",{slot:"helmet", "slot-idx":"0"});
  assert(bCtx.modal.innerHTML.includes(hAtk.uid)&&bCtx.modal.innerHTML.includes(hHp.uid));
  assert(!bCtx.modal.innerHTML.includes("Mostrando apenas: <b>Acessórios"));
  assert(bCtx.modal.innerHTML.includes("Mostrando apenas: <b>Capacete"));
  assert(!bCtx.modal.innerHTML.includes('data-ui-act="equip-bag" data-uid="'+ringTest.uid+'"'),"non-helmet item must be hidden when helmet slot selected");
  click54(bCtx,"ar-sort-attr",{attr:"atk"});
  assert(bCtx.modal.innerHTML.indexOf(hAtk.uid)<bCtx.modal.innerHTML.indexOf(hHp.uid),"sort attr:atk puts higher atk item first");
  click54(bCtx,"ar-slot-clear");
  // Empty slot filter (vestes is empty)
  click54(bCtx,"ar-slot",{slot:"vestes", "slot-idx":"0"});
  assert(bCtx.modal.innerHTML.includes("Mostrando apenas: <b>Vestes"));
  // Verify upgraded item keeps functional description + stats
  assert(I.itemFunctionText(make("art_anel_teleporte",2)).includes("[Q]"));
  assert(I.itemFunctionText(make("orb_gelo",2)).includes("lentidão"));
  console.log("OK | 5.6.0: troca entre atributos sem bloqueio por filtro, prévia aberta, filtro por slot, ordenação e prévias +N");
}


function gameplayHud570(){
  // 1. Asset integrity & SW precache
  const indexHtml=fs.readFileSync("index.html","utf8");
  const webpPath="media/hud_frames.webp";
  assert(fs.existsSync(webpPath),"media/hud_frames.webp must exist");
  const buf=fs.readFileSync(webpPath);
  assert.equal(buf.slice(0,4).toString("ascii"),"RIFF","hud_frames.webp RIFF header");
  assert.equal(buf.slice(8,12).toString("ascii"),"WEBP","hud_frames.webp WEBP header");
  const swTxt=fs.readFileSync("sw.js","utf8");
  assert(/hud_frames\.webp\?v=\d+\.\d+\.\d+/.test(swTxt),"sw.js must precache hud_frames.webp");
  assert(/eldoria-pwa-v\d+\.\d+\.\d+/.test(swTxt),"sw.js cache version tag present");
  assert(/"versionCode":\s*\d+,\s*"versionName":\s*"\d+\.\d+\.\d+"/.test(indexHtml),"versionCode / versionName present");

  // 2. Stackable consumables (witchCard): 3 identical cards equipped + 4th stays in bag; gear stays blocked
  const ctx=start(),{g,w,modal}=ctx,I=w.ItemSystem,ar=w.Arsenal,h=g.heroes[0];
  const make=(id,lv=0)=>I.createItemInstance(id,lv);
  assert.equal(I.isStackableEquip(make("card_nevoa")),true);
  assert.equal(I.isStackableEquip(make("helm_ferro")),false);
  g.generalBag=[];
  h.equip=I.createEmptyEquipment("dravok");
  const c1=make("card_nevoa"),c2=make("card_nevoa"),c3=make("card_nevoa"),c4=make("card_nevoa");
  const hf1=make("helm_ferro"),hf2=make("helm_ferro");
  h.bag=[c1,c2,c3,c4,hf1,hf2];
  assert(I.equipBagItem(h,h.bag,h.bag.indexOf(c1)),"equip card 1");
  assert(I.equipBagItem(h,h.bag,h.bag.indexOf(c2)),"equip card 2");
  assert(I.equipBagItem(h,h.bag,h.bag.indexOf(c3)),"equip card 3");
  assert.equal(h.equip.witchCards.filter(x=>x&&x.templateId==="card_nevoa").length,3,"all 3 witchCard slots allow same card");
  assert(I.equipBagItem(h,h.bag,h.bag.indexOf(hf1)),"equip helmet 1");
  assert.equal(I.equipPlan(h,hf2,null),null,"duplicate helmet still blocked");
  ar.routeExcess(g,0);
  assert(h.bag.includes(c4),"4th witchCard must stay in bag, not overflow");
  assert(!g.getOverflowBag(0).includes(c4),"4th witchCard must NOT be moved to Lixo & Componentes");
  assert(g.getOverflowBag(0).includes(hf2),"duplicate helmet must move to Lixo & Componentes");
  g.modals.open("equip");
  g.modals.inspectUid=c4.uid;g.modals.render();
  assert(!modal.innerHTML.includes("Cópia repetida já equipada — não pode equipar duas iguais."),"no duplicate warning for witchCard in inspector");
  g.modals.close();
  console.log("OK | 5.7.0: consumíveis (Cartas da Bruxa) empilháveis e equipamentos ainda sem duplicatas");

  // 3. All 3 active artifacts work simultaneously with independent cooldowns & mana repeat stacks + crimsonRift bugfix
  const a0=make("art_espelho_sombrio"),a1=make("art_ampulheta_cronos"),a2=make("art_sino_chamas");
  h.equip.artifacts=[a0,a1,a2];
  h.recalcStats();
  h.energy=h.stats.maxMana=500;h.hp=h.stats.maxHp=400;
  assert.equal(h.getEquippedActiveArtifacts().length,3,"3 active artifacts recognized");
  const m0=h.getSkillSlotMeta("art"),m1=h.getSkillSlotMeta("art2"),m2=h.getSkillSlotMeta("art3");
  assert(!m0.locked&&!m1.locked&&!m2.locked,"all 3 artifact metas unlocked");
  assert.equal(m0.keyHint,"Q");assert.equal(m1.keyHint,"5");assert.equal(m2.keyHint,"6");
  assert.notEqual(m0.label,m1.label);assert.notEqual(m1.label,m2.label);
  assert.equal(m0.icon,a0.icon);assert.equal(m1.icon,a1.icon);assert.equal(m2.icon,a2.icon);
  // Fire slot 0, slot 1, slot 2 independently
  assert(h.tryArtifactSkill(g,0),"cast active artifact 0 [Q/4]");
  assert(h.artSkillCds[0]>0&&h.artSkillCds[1]===0&&h.artSkillCds[2]===0,"independent CD on slot 0");
  assert(h.tryArtifactSkill(g,1),"cast active artifact 1 [5]");
  assert(h.artSkillCds[1]>0&&h.artSkillCds[2]===0,"independent CD on slot 1");
  assert(h.tryArtifactSkill(g,2),"cast active artifact 2 [6]");
  assert(h.artSkillCds[2]>0,"independent CD on slot 2");
  // Independent repeat mana multiplier keys ("art", "art2", "art3")
  assert.equal(h.getSkillSlotMeta("art").mult,2,"slot 0 repeat mult bumped to 2x");
  assert.equal(h.getSkillSlotMeta("art2").mult,2,"slot 1 repeat mult bumped to 2x");
  assert.equal(h.getSkillSlotMeta("art3").mult,2,"slot 2 repeat mult bumped to 2x");
  h.artSkillCds=[0,0,0];h.artSkillCd=0;
  assert(h.tryArtifactSkill(g,1),"second cast on slot 1");
  assert.equal(h.getSkillSlotMeta("art").mult,2,"slot 0 mult untouched");
  assert.equal(h.getSkillSlotMeta("art2").mult,4,"slot 1 mult independently climbed to 4x");
  assert.equal(h.getSkillSlotMeta("art3").mult,2,"slot 2 mult untouched");
  // Test crimsonRift bugfix (previously threw ReferenceError: h is not defined)
  const irkHero=new w.Hero("irk",120,180,false);
  irkHero.energy=300;irkHero.stats.maxMana=300;irkHero.stats.atk=20;
  irkHero.equip.artifacts=[make("art_anom_irk"),null,null];
  assert(irkHero.tryArtifactSkill(g,0),"crimsonRift must not throw undefined h.ultTime");
  assert(irkHero.shadowClones.length>=1&&irkHero.shadowClones[0].life>0);
  // Verify Emília also receives all 3 active artifact metas
  const emHero=new w.Hero("emilia",120,180,false);
  emHero.equip.artifacts=[make("art_espelho_sombrio"),make("art_ampulheta_cronos"),make("art_sino_chamas")];
  assert(!emHero.getSkillSlotMeta("art").locked&&!emHero.getSkillSlotMeta("art2").locked&&!emHero.getSkillSlotMeta("art3").locked,"Emilia must see all 3 active artifact metas");
  console.log("OK | 5.7.0: 3 artefatos ativos independentes, repeat mana isolado, crimsonRift corrigido e Emília ok");

  // 4. Armory UI dock & zero old 1-artifact warning
  g.modals.open("equip");
  assert(modal.innerHTML.includes("Habilidades de Artefatos Ativas (3/3)"),"Armory shows 3/3 active artifact dock");
  assert(modal.innerHTML.includes("[Q/4]")&&modal.innerHTML.includes("[5]")&&modal.innerHTML.includes("[6]"),"Armory dock keycaps");
  assert(modal.innerHTML.includes("[1][2][3] repete"),"Armory witchCards repeat badge");
  assert(!modal.innerHTML.includes("Só o primeiro artefato ativo responde ao [Q]"),"old single-artifact warning removed");
  g.modals.close();

  // 5. Keybindings & Online 7-slot skillMeta sync + privacy
  const on=start(),[p1,p2]=on.g.heroes,net=on.g.netCoop;
  p1.onlineSlotIdx=0;p2.onlineSlotIdx=1;
  on.g.onlineRole="host";net.role="host";
  p1.equip.artifacts=[make("art_espelho_sombrio"),make("art_ampulheta_cronos"),make("art_sino_chamas")];
  p2.equip.artifacts=[make("art_anel_teleporte"),make("art_bussola_abissal"),make("art_espelho_sombrio")];
  const snap=on.g.buildOnlineSnapshot([]);
  assert.equal(snap.h[0].sm.length,7,"packSkillMeta packs 7 slots");
  assert.equal(snap.h[0].sm[4][0],"ARTEF.");assert.equal(snap.h[0].sm[5][0],"ARTEF.");assert.equal(snap.h[0].sm[6][0],"ARTEF.");
  const guest=start();
  guest.g.onlineRole="guest";guest.g.netCoop.mySlotIdx=1;
  guest.g.applyOnlineSnapshot(JSON.parse(JSON.stringify(snap)));
  guest.g.heroes[1].equip.artifacts=p2.equip.artifacts.slice();
  guest.g.applyOnlineSnapshot(JSON.parse(JSON.stringify(snap)));
  assert.equal(guest.g.heroes[0].getSkillSlotMeta("art2").label,"ARTEF.","other player art2 stays private");
  assert.equal(guest.g.heroes[1].getSkillSlotMeta("art2").label,p2.equip.artifacts[1].activeSkill.name.slice(0,8).toUpperCase(),"local guest art2 hydrated");
  // Confirm PC keybindings
  assert.equal(g.input._resolveAction("KeyQ",false),"artSkill");
  assert.equal(g.input._resolveAction("Digit4",false),"artSkill");
  assert.equal(g.input._resolveAction("Digit5",false),"artSkill2");
  assert.equal(g.input._resolveAction("Digit6",false),"artSkill3");
  console.log("OK | 5.7.0: dock da Armaria, atalhos [Q/4][5][6] e sincronização online de 7 slots com privacidade");

  // 6. Combat feel (skillBuffer) + HUD clicks (PLAYING & ROOM) + _renderHUD dynamic states
  const cCtx=start(),ch=cCtx.g.heroes[0];
  ch.energy=ch.stats.maxMana=400;ch.hp=Math.floor(ch.stats.maxHp*0.2); // low-HP vignette active
  ch.equip.artifacts=[make("art_espelho_sombrio"),make("art_ampulheta_cronos"),make("art_sino_chamas")];
  ch.equip.witchCards=[make("card_nevoa"),make("card_nevoa"),make("card_nevoa")];
  ch.artSkillCds=[0,0,0];ch.artSkillCd=0;
  // Buffer sp1 while hero cannot act (mid-attack) — instant artifacts stay usable mid-combo!
  const manaBeforeBuf=ch.energy;
  ch.state="attack";ch.stateTimer=0.05;
  cCtx.g.input.pressVirtual("sp1");
  ch.update(0.016,cCtx.g.input,cCtx.g,ch);
  cCtx.g.input.endFrame();
  assert(ch.skillBuffer&&ch.skillBuffer.act==="sp1","skillBuffer captured during attack");
  assert.equal(ch.energy,manaBeforeBuf,"buffered skill did not fire before recovery ended");
  // Finish attack recovery (frame 1 transitions attack->idle; frame 2 fires buffered sp1 immediately)
  ch.stateTimer=0;
  ch.update(0.06,cCtx.g.input,cCtx.g,ch);
  ch.update(0.016,cCtx.g.input,cCtx.g,ch);
  assert(ch.energy<manaBeforeBuf,"buffered sp1 fired immediately after recovery");
  assert.equal(ch.skillBuffer,null,"skillBuffer cleared after firing");
  // Click HUD slots in PLAYING
  ch.artSkillCds=[0,0,0];ch.artSkillCd=0;
  cCtx.g._setState("PLAYING");
  cCtx.g._handleCanvasClick(165,250);assert(ch.artSkillCds[0]>0,"HUD click slot 0 in PLAYING");
  cCtx.g._handleCanvasClick(210,250);assert(ch.artSkillCds[1]>0,"HUD click slot 1 in PLAYING");
  cCtx.g._handleCanvasClick(252,250);assert(ch.artSkillCds[2]>0,"HUD click slot 2 in PLAYING");
  // Click HUD slots in ROOM
  ch.artSkillCds=[0,0,0];ch.artSkillCd=0;
  cCtx.g._setState("ROOM");
  cCtx.g._handleCanvasClick(165,250);assert(ch.artSkillCds[0]>0,"HUD click slot 0 in ROOM");
  cCtx.g._handleCanvasClick(210,250);assert(ch.artSkillCds[1]>0,"HUD click slot 1 in ROOM");
  cCtx.g._handleCanvasClick(252,250);assert(ch.artSkillCds[2]>0,"HUD click slot 2 in ROOM");
  // Dynamic _renderHUD smoke test with low HP, combo=12, hurt shake, 3 artifacts, 3 cards & boss
  cCtx.g._setState("PLAYING");
  cCtx.g.comboCount=12;cCtx.g.comboTimer=2.5;cCtx.g.comboPopTimer=0.2;cCtx.g.hudHurtShake=0.18;cCtx.g.hudHpTrail=0.85;
  cCtx.g.enemies=[{alive:true,type:"iceBoss",x:200,y:ch.y,hp:120,maxHp:200,def:{isBoss:true,name:"Chefe Teste"},duel:{bar:1,total:3,open:1}}];
  const rects=[];
  const mockCtx=new Proxy({fillStyle:"",strokeStyle:"",font:"",textAlign:"",textBaseline:"",lineWidth:1,globalAlpha:1},{
    get(target,prop){
      if(prop in target)return target[prop];
      if(prop==="measureText")return (s)=>({width:String(s).length*4.5});
      if(prop==="fillRect")return (x,y,w,h)=>{rects.push({x,y,w,h,fill:target.fillStyle});};
      return ()=>{};
    },
    set(target,prop,val){target[prop]=val;return true;}
  });
  cCtx.g._drawCombatReadability(mockCtx,ch);
  cCtx.g._renderHUD(mockCtx,0);
  // Confirm boss bar drawn cleanly above bottom dock (x>=235, w>=200 -> y=215..237, never touching y=241..265)
  const bossPanels=rects.filter(r=>r.x===236&&r.w===236&&r.h===22);
  assert(bossPanels.length>=1&&bossPanels.every(r=>r.y+r.h<=239),"boss HP panel must stay above bottom dock");
  assert(indexHtml.includes('id="pad-arts-row"')&&indexHtml.includes('id="pad-art2"')&&indexHtml.includes('id="pad-art3"'),"mobile dynamic 3-artifact pad buttons present");
  console.log("OK | 5.7.0: skillBuffer, cliques HUD (PLAYING/ROOM), _renderHUD dinâmico, retículo e pad mobile");
}

async function nayel580(){
  const {w,g,key}=gameContext(), N=w.Nayel;
  const sw=fs.readFileSync("sw.js","utf8");
  for(const [name,width,height] of [["nayelPoses",1536,1536],["nayelFaces",640,320],["nayelGravity",1152,768]]){
    const url=w.ELDORIA_ASSETS[name],buf=fs.readFileSync(url.split("?")[0]);
    assert(sw.includes("./"+url));
    assert.equal(buf.toString("ascii",8,12),"WEBP");
    const extended=buf.toString("ascii",12,16)==="VP8X";
    const dims=extended?[buf.readUIntLE(24,3)+1,buf.readUIntLE(27,3)+1]:[buf.readUInt16LE(26),buf.readUInt16LE(28)];
    assert.deepEqual(dims,[width,height],name);
  }
  g._setState("SELECT");g._selectRosterHero("nayel");
  assert.equal(g.nayelSkin,"young");
  key("KeyG");g.update(.016);g.input.endFrame();key("KeyG",false);
  assert.equal(g.nayelSkin,"adult");
  g._handleCanvasClick(50,160);assert.equal(g.nayelSkin,"young");
  g._handleCanvasClick(135,164);assert.equal(N.preference(),"adult");
  g.soloNoAlly=true;g.aiEnabled=false;g.startNewRun();
  const h=g.heroes[0], tick=(n=1,dt=1/60)=>{
    for(let i=0;i<n;i++){g.time+=dt;g.update(dt);g.input.endFrame();}
  };
  g.enemies=[];g.dhampirSpawnTimer=g.dhampiraSpawnTimer=99;
  assert.equal(h.nayel.skin,"adult");assert.equal(h.id,"nayel");
  const seen=new Set(),draw=()=>N.frame(h,g.time,w.SoulArts.pose(h));
  for(let i=0;i<149;i++){seen.add(draw());tick();}
  for(const n of [16,17,18,19])assert(seen.has(n),"encantamento "+n);
  assert.equal(h.nayel.awe,0);assert.equal(N.gardenTime(h),-1);
  const gold=g.gold, shots=g.heroProjectiles.length;
  const acting=new Set();
  for(let i=0;i<570;i++){tick();acting.add(draw());}
  for(const n of [20,21,22,23,24,25,26])assert(acting.has(n),"jardim "+n);
  assert.equal(g.gold,gold);assert.equal(g.heroProjectiles.length,shots);
  const walk=new Set();
  key("KeyD");
  for(let i=0;i<40;i++){tick();walk.add(draw());assert.equal(N.gardenTime(h),-1);}
  key("KeyD",false);tick();
  assert.deepEqual([...walk].sort(),[0,1,2,3,4,5,6,7]);
  assert(h.x>155);
  const save=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  const re=gameContext().g;assert(re.loadSavedRun(save));re.update(.016);
  assert.equal(re.heroes[0].nayel.skin,"adult");
  assert.equal(re.heroes[0].nayel.awe,0,"retomar não repete a primeira passagem");
  re.loadFloor(2);assert(re.heroes[0].nayel.awe>0);
  re.loadFloor(3);assert.equal(re.heroes[0].nayel.awe,0);
  re.loadFloor(11);assert(re.heroes[0].nayel.awe>0);
  re.loadFloor(31);const a=re.heroes[0];assert(a.nayel.awe>0);a.nayel.awe=0;
  re.s4.room=17;re.update(.016);assert(a.nayel.awe>0);
  delete save.heroes[0].nayel;
  const legacy=gameContext().g;assert(legacy.loadSavedRun(save));assert.equal(legacy.heroes[0].nayel.skin,"young");
  const pair=gameContext().g;pair._setState("SELECT");pair.selectSlot=1;pair._selectRosterHero("nayel");
  pair._handleCanvasClick(119,174);pair.startNewRun();assert.equal(pair.heroes[1].nayel.skin,"adult");
  console.log("OK | Nayel jovem e adulto, controle por toque e G, parceiro, jardim, caminhada, descoberta, campanha e versão anterior");

  for(const value of ["young","adult"]){
    const t=gameContext(),game=t.g,hero=t.w.Nayel;
    game.selectedHeroId="nayel";game.nayelSkin=value;game.startNewRun();
    const archer=game.heroes[0];game.heroes[1].hidden=true;game.enemies=[];
    const sprites={nayelPoses:{},companions:{},nayelFaces:{},nayelGravity:{}}, calls=[];
    const ctx=game.ctx;ctx.drawImage=(...args)=>calls.push(args);
    archer.invuln=0;
    const shotFrames=new Set();
    for(let k=1;k<=3;k++){
      archer.state="idle";archer.attackCooldown=0;game.heroProjectiles=[];
      assert(archer.tryAttack(game));assert.equal(game.heroProjectiles.length,k===3?3:1);
      assert(game.heroProjectiles.every(p=>p.kind==="spiritArrow"&&p.vx===390));
      for(let i=0;i<24;i++){
        calls.length=0;archer.draw(ctx,0,sprites,game.time,true,false);
        const cell=calls.find(c=>c[0]===sprites.nayelPoses);
        assert(cell);assert.equal(cell[2]>=768,value==="adult");
        assert.equal(calls.filter(c=>c[0]===sprites.companions).length,2);
        shotFrames.add(archer.displayFrame);
        game.update(1/60);game.time+=1/60;
      }
    }
    for(let i=8;i<16;i++)assert(shotFrames.has(i),"gesto do arco "+i);
    const balance=game.gold;game.addGold(20);assert.equal(game.gold,balance+30);
    const enemy=game.spawnEnemy("skeleton",archer.x+50,archer.y);
    enemy.hp=enemy.maxHp=5000;game.update(.02);
    assert(archer.starRepelledUids.has(enemy.uid));assert(enemy.x>archer.x+90);
    game.hitstop=0;archer.rage=100;archer.state="idle";
    assert(archer.trySuper(game));assert.equal(game.hitstop,0);
    assert.equal(game.vfx.cutIn,null);assert.equal(game.vfx.gravityScene.skin,value);
    assert.equal(enemy.gravityTimer,5);assert.equal(game.state,"PLAYING");
    assert(!archer.trySuper(game));
    game.sprites=sprites;
    const panels=new Set(),rects=[];ctx.translate=(x,y)=>rects.push([x,y]);
    const x=archer.x;t.key("KeyD");
    for(let i=0;i<89;i++){
      game.update(1/60);game.time+=1/60;
      calls.length=0;rects.length=0;hero.cinema(ctx,game);
      const panel=calls.find(c=>c[0]===sprites.nayelGravity);
      assert(panel);assert.equal(panel[1]<576,value==="adult");panels.add(panel[2]);
      assert(rects[0][1]>=135&&rects[0][1]+65<239);
    }
    assert(archer.x>x,"movimento após a conjuração, com animação ainda visível");
    assert.equal(panels.size,3);
    assert(enemy.gravityTimer<4&&enemy.gravityTimer>3);
    game.vfx.update(.2);assert.equal(game.vfx.gravityScene,null);
  }
  console.log("OK | As duas skins mantêm arco triplo, Estrelinha e +50% de ouro. Três cenas da gravidade sem pausa global");

  const host=gameContext(),guest=gameContext(),aNet=host.g.netCoop,bNet=guest.g.netCoop;
  try{
    host.g.selectedHeroId="nayel";host.g.startNewRun();
    await aNet.createRoom({isPublic:false});await until(()=>aNet.status==="playing","sala de Nayel");
    guest.w.Nayel.choose(guest.g,"adult");bNet.setMyHero("nayel");
    await bNet.joinRoom(aNet.roomCode);await until(()=>bNet.status==="playing","Nayel adulto em P2");
    const other=host.g.heroes[1];assert.equal(other.nayel.skin,"adult");
    assert.equal(host.g.heroes[0].nayel.skin,"young");
    host.g.enemies=[];host.g.update(.05);
    other.rage=100;assert(other.trySuper(host.g));aNet.tick(.1);
    await until(()=>guest.g.vfx.gravityScene?.skin==="adult","cinemática online");
    assert.equal(guest.g.heroes[0].nayel.skin,"young");
    assert.equal(guest.g.heroes[1].nayel.skin,"adult");
    assert(Math.abs(guest.g.heroes[1].piggyX-other.piggyX)<2);
    assert(Math.abs(guest.g.heroes[1].starX-other.starX)<2);
    assert(!JSON.stringify(host.g.buildOnlineSnapshot([]).h).includes('"visits"'));
  }finally{bNet.leaveRoom(true,true);aNet.leaveRoom(true,true);}
  console.log("OK | Dois Nayels na sala, visuais individuais, companheiros e cinemática para o convidado");
}

function rose590(){
  const {g,w}=start(1),h=g.heroes[0],a=w.DhampiraArt;
  const path=w.ELDORIA_ASSETS.dhampira_frames;
  assert(fs.readFileSync("sw.js","utf8").includes("./"+path));
  const art=fs.readFileSync(path.split("?")[0]);
  assert.equal(art.toString("ascii",12,16),"VP8X");
  assert.deepEqual([art.readUIntLE(24,3)+1,art.readUIntLE(27,3)+1],[768,1152]);
  const sprites=g.sprites={dhampira:{},dhampir:{},vfxDhampir:{}};
  const frames=new Set(),ctx=g.ctx;
  ctx.drawImage=(s,x,y,w,h,...dst)=>{
    assert.equal(s,sprites.dhampira);
    assert.equal(w,192);assert.equal(h,192);
    assert(dst.every(Number.isFinite));frames.add(y/192*4+x/192);
  };
  const d=g.dhampira=new w.DhampiraProwler(412,200);
  const draw=()=>d.draw(ctx,g.camX,sprites,g.time);
  Object.assign(h,{x:100,y:200,invuln:0});
  g.heroes[1].hidden=true;
  a.warning(ctx,sprites.dhampira,0,3.8,true);
  for(let i=0;i<31;i++){d.update(1/60,g);draw();}
  assert.equal(d.state,"search");assert(Math.abs(d.x-353.1)<.001);
  // The original sight range is exclusive at 225. Only an exposed hero is targeted.
  d.x=325;d.y=h.y;d.update(.001,g);assert.equal(d.state,"search");
  d.x=324;d.y=h.y;d.update(.001,g);
  assert.equal(d.state,"telegraph");assert.equal(d.telegraphTimer,.85);assert.equal(d.targetHero,h);
  const lives=h.lives;
  for(let i=0;i<84;i++){draw();d.update(.01,g);}
  assert.equal(d.state,"telegraph");assert.equal(d.x,324);
  d.update(.011,g);assert.equal(d.state,"lunge");assert.equal(d.diveGap,186);
  for(let i=0;i<38;i++){draw();d.update(.01,g);}
  assert(Math.abs(d.x-137.8)<.001);assert.equal(h.lives,lives);
  d.update(.01,g);assert.equal(h.lives,lives-1);assert(h.downed);
  assert(!d.active);assert.equal(g.vfx.rose.mode,"hit");
  assert(!g.vfx.spriteAnims.some(e=>e.sheetKey==="vfxDhampir"));
  assert.equal(g.vfx.bats.length,0);
  for(let i=0;i<90;i++){a.aftermath(ctx,g);g.vfx.update(.01);d.update(.01,g);}
  assert.equal(h.lives,lives-1);assert.equal(g.vfx.rose,null);
  for(let i=0;i<24;i++)assert(frames.has(i),"quadro "+i);
  console.log("OK | Dhampira, 16 poses e 8 efeitos, alcance, preparação de 0,85 s, avanço e um só acerto letal");

  for(const late of [false,true])for(const protection of ["hidingInAlcove","invisibleTimer"]){
    const c=start(1),game=c.g,hero=game.heroes[0],enemy=new c.w.DhampiraProwler(hero.x+140,hero.y);
    game.heroes[1].hidden=true;
    hero.invuln=0;const hp=hero.hp,balance=game.gold,xp=hero.xp;
    enemy.update(.01,game);enemy.update(late?.86:.84,game);
    assert.equal(enemy.state,late?"lunge":"telegraph");
    hero[protection]=protection==="invisibleTimer"?5:true;
    enemy.update(.02,game);
    assert.equal(enemy.active,!late);assert.equal(game.vfx.rose.mode,late?"retreat":"escape");
    assert.equal(hero.hp,hp);
    if(!late){
      assert.equal(enemy.state,"search");assert.equal(enemy.targetHero,null);
      for(let i=0;i<200;i++)enemy.update(.02,game);
      assert(!enemy.active);assert.equal(game.gold,balance+18);assert.equal(hero.xp,xp+30);
    }else assert.equal(game.gold,balance);
    game.vfx.reset();assert.equal(game.vfx.rose,null);
  }
  const male=start(1),man=new male.w.DhampirProwler(140,200);
  man.update(.02,male.g);
  assert(male.g.enemies.some(e=>e.type==="dhampirHunter"));assert(!male.g.vfx.rose);
  console.log("OK | Abrigo, invisibilidade, cancelamento no mergulho, recompensa única e combate do Dampiro");

  const host=gameContext(),guest=gameContext(),server=host.g,remote=guest.g;
  const players=["dravok","kirk"].map((heroId,slotIdx)=>({heroId,slotIdx}));
  server.onlineRole="host";server.startOnlineHostRun(players);
  remote.onlineRole="guest";remote.netCoop.mySlotIdx=1;
  const events=[];
  server.netCoop.recordEvent=ev=>events.push(ev);
  server.heroes[0].invisibleTimer=5;
  const victim=server.heroes[1];
  victim.invuln=0;
  const hunt=server.dhampira=new host.w.DhampiraProwler(victim.x+180,victim.y);
  const sync=()=>remote.applyOnlineSnapshot(JSON.parse(JSON.stringify(server.buildOnlineSnapshot(events.splice(0)))));
  hunt.update(.01,server);sync();
  assert.equal(remote.dhampira.targetHero,remote.heroes[1]);
  hunt.update(.86,server);hunt.update(.1,server);sync();
  assert.equal(remote.dhampira.diveGap,142);assert.equal(remote.dhampira.state,"lunge");
  for(let i=0;i<22;i++)hunt.update(.01,server);
  sync();assert.equal(remote.dhampira,null);
  assert.equal(remote.vfx.rose.mode,"hit");assert.equal(remote.vfx.rose.x,Math.round(victim.x));
  assert.equal(remote.heroes[1].lives,victim.lives);
  assert.equal(remote.heroes[0].lives,server.heroes[0].lives);
  console.log("OK | Rosa do Eclipse em P2, alvo, mergulho e impacto sincronizados com o convidado");
}

async function impostorMinigame5100(){
  // 1. Exclusive WebP assets, SW precache & version bump (v5.16.0 / versionCode 48)
  const indexHtml=fs.readFileSync("index.html","utf8");
  const swTxt=fs.readFileSync("sw.js","utf8");
  const manifestTxt=fs.readFileSync("manifest.webmanifest","utf8");
  for(const wp of ["media/impostor_ui.webp","media/impostor_cinematics.webp"]){
    assert(fs.existsSync(wp),`${wp} must exist`);
    const buf=fs.readFileSync(wp);
    assert.equal(buf.slice(0,4).toString("ascii"),"RIFF",`${wp} RIFF header`);
    assert.equal(buf.slice(8,12).toString("ascii"),"WEBP",`${wp} WEBP header`);
  }
  assert(/impostor_ui\.webp\?v=\d+\.\d+\.\d+/.test(swTxt),"sw.js lists impostor_ui.webp");
  assert(/impostor_cinematics\.webp\?v=\d+\.\d+\.\d+/.test(swTxt),"sw.js lists impostor_cinematics.webp");
  assert(/eldoria-pwa-v\d+\.\d+\.\d+/.test(swTxt),"sw.js cache version tag present");
  assert(/"versionCode":\s*\d+,\s*"versionName":\s*"\d+\.\d+\.\d+"/.test(indexHtml),"versionCode / versionName present");
  assert(/"version":\s*"\d+\.\d+\.\d+"/.test(manifestTxt),"manifest version present");
  assert(indexHtml.includes('id="btn-minigames"'),"header btn-minigames present");

  // 2. TITLE pill opens Minigames hub & campaign isolation on start/exit (+ owner ADM option)
  const ctx=start(),{g,w,modal}=ctx;
  g.gold=777;g.floor=3;
  const snapHeroes=JSON.stringify(g.heroes.map(h=>({id:h.id,hp:h.hp,lv:h.level||1})));
  const snapGold=g.gold,snapFloor=g.floor;
  g._setState("TITLE");
  g._handleCanvasClick(280,14);
  assert.equal(g.modals.openType,"minigames","TITLE top-bar click opens minigames modal");
  assert(modal.innerHTML.includes("Eldoria Impostor"),"minigames modal lists Eldoria Impostor");
  assert(modal.innerHTML.includes("Offline")&&modal.innerHTML.includes("Online"),"minigames modal shows Offline and Online options");
  assert(!modal.innerHTML.includes('data-id="adm"'),"non-owner does not see ADM in minigames modal");
  const origOwner=w.V4.owner;
  w.V4.owner=()=>true;
  g.modals.render();
  assert(modal.innerHTML.includes('data-id="adm"'),"owner sees ADM in minigames modal");
  w.V4.owner=origOwner;
  g.modals.close();
  g.startImpostorOffline("dravok",{difficulty:"normal"});
  assert.equal(g.state,"MINIGAME_IMPOSTOR","entered MINIGAME_IMPOSTOR");
  assert(g.impostor,"impostor engine instance created");
  // Complete task inside minigame, then exit and verify zero campaign mutation
  g.impostor.completeTask(g.impostor.tasks[0].id,0);
  g.exitImpostorMinigame();
  assert.equal(g.state,"TITLE","exited cleanly to TITLE");
  assert.equal(g.impostor,null,"impostor instance cleared");
  assert.equal(g.gold,snapGold,"campaign gold untouched");
  assert.equal(g.floor,snapFloor,"campaign floor untouched");
  assert.equal(JSON.stringify(g.heroes.map(h=>({id:h.id,hp:h.hp,lv:h.level||1}))),snapHeroes,"campaign heroes untouched");

  // 3. All 13 heroes (ROSTER_ORDER + adm) have unique skills & zero HP bars
  const all13=[...w.RosterV7.ORDER,"adm"];
  assert.equal(all13.length,13,"13 playable heroes expected");
  const Imp=w.EldoriaImpostor;
  for(const hid of all13){
    assert(Imp.SKILLS[hid],`missing impostor skill for ${hid}`);
    g.startImpostorOffline(hid,{difficulty:"normal"});
    const imp=g.impostor;
    imp.phase="PLAY";
    const me=imp.me();
    me.skillCd=0;
    assert.equal(me.hp,undefined,`no HP bar field on ${hid}`);
    assert.equal(me.maxHp,undefined,`no maxHp bar field on ${hid}`);
    imp.trySkill(me.slotIdx);
    g.exitImpostorMinigame();
  }

  // 4. Offline Silent Plague Mode mechanics
  g.startImpostorOffline("dravok",{difficulty:"normal"});
  const pl=g.impostor;
  pl.phase="PLAY";
  assert.equal(pl.players.length,8,"offline plague has 8 characters");
  assert.equal(pl.players.filter(p=>p.plagueState==="infected").length,1,"starts with 1 secret Patient Zero");
  assert.equal(pl.players.filter(p=>p.plagueState==="clean").length,7,"starts with 7 clean characters");
  assert.equal(pl.unlockedCells,0,"0 unlocked cells at start");
  // Contagion progresses: clean -> incubating -> infected
  const pz=pl.players.find(p=>p.plagueState==="infected");
  const nearClean=pl.players.find(p=>p!==pz&&!p.isHost&&p.plagueState==="clean");
  nearClean.x=pz.x+16;nearClean.y=pz.y;
  pz.spreadCd=0.05;
  pl._tickPlague(0.2);
  assert.equal(nearClean.plagueState,"incubating","nearby clean NPC becomes incubating");
  nearClean.incubateTimer=0.05;
  pl._tickPlague(0.2);
  assert.equal(nearClean.plagueState,"infected","incubating NPC transitions to infected");
  // Completing 2 tasks unlocks 1 Rune Cell
  pl.completeTask(pl.tasks[0].id,0);
  assert.equal(pl.unlockedCells,0,"1 task does not unlock cell yet");
  pl.completeTask(pl.tasks[1].id,0);
  assert.equal(pl.unlockedCells,1,"2 tasks unlock 1 Rune Cell");
  // Imprisoning an innocent triggers consequences & cold innocent cutscene
  const inn1=pl.players.find(p=>!p.isHost&&p.plagueState==="clean");
  const rateBefore=pl.plagueRateMult,tpcBefore=pl.tasksPerCell;
  pl._imprisonPlayer(inn1.slotIdx,"field");
  assert.equal(pl.phase,"JAIL_CUTSCENE","enters JAIL_CUTSCENE on imprison");
  assert.equal(pl.cutscene.wasInnocent,true,"innocent cutscene flagged");
  assert(pl.plagueRateMult>rateBefore,"plague accelerates after innocent jailed");
  assert(pl.tasksPerCell>tpcBefore,"tasksPerCell rises after innocent jailed");
  assert(pl.panicDarkTimer>0,"panic blackout triggered after innocent jailed");
  assert.equal(pl.innocentsJailed,1,"innocent mistake counter = 1");
  // 3 mistakes = defeat (COLAPSO DA CIDADELA)
  const cleanRem=pl.players.filter(p=>!p.isHost&&!p.jailed&&p.plagueState==="clean");
  pl._imprisonPlayer(cleanRem[0].slotIdx,"field");
  pl._imprisonPlayer(cleanRem[1].slotIdx,"field");
  pl._checkWin();
  assert.equal(pl.phase,"END","3 innocents jailed ends match");
  assert.equal(pl.winner.title,"COLAPSO DA CIDADELA","defeat title on 3 innocent mistakes");
  g.exitImpostorMinigame();

  // Fresh Offline Plague win: imprisoning Patient Zero triggers non-innocent cutscene & victory
  g.startImpostorOffline("emilia",{difficulty:"normal"});
  const pl2=g.impostor;
  pl2.phase="PLAY";
  const pz2=pl2.players.find(p=>p.plagueState==="infected");
  pl2._imprisonPlayer(pz2.slotIdx,"vote");
  assert.equal(pl2.phase,"JAIL_CUTSCENE","imprisoning infected enters JAIL_CUTSCENE");
  assert.equal(pl2.cutscene.wasInnocent,false,"infected cutscene flagged non-innocent");
  pl2._checkWin();
  assert.equal(pl2.phase,"END","0 active infected ends match");
  assert.equal(pl2.winner.title,"PRAGA CONTIDA!","victory title when all infected contained");
  g.exitImpostorMinigame();

  // 5. Meeting & Voting: modal stays live over MINIGAME_IMPOSTOR, chat, tie skip, majority jail
  g.startImpostorOffline("noctoris",{difficulty:"normal"});
  const mv=g.impostor;
  mv.phase="PLAY";
  mv.unlockedCells=1;
  mv.startMeeting(mv.me(),"emergency");
  assert.equal(mv.phase,"MEETING","meeting phase active");
  assert.equal(g.state,"MINIGAME_IMPOSTOR","game stays MINIGAME_IMPOSTOR during vote modal");
  assert.equal(g.modals.openType,"impostor_vote","impostor_vote modal open");
  mv.sendChat(0,"Suspeito na Forja!");
  assert(mv.meeting.chat.some(c=>c.text.includes("Forja")),"chat message recorded");
  // Tie test (1 vs 1 vote -> no jail)
  const candA=mv.players[1],candB=mv.players[2];
  mv.meeting.votes={[0]:candA.slotIdx,[1]:candB.slotIdx};
  mv._resolveVotes();
  assert.equal(mv.meeting.jailedSlot,"skip","tie results in skip / no jail");
  // Majority vote test -> JAIL_CUTSCENE
  mv.meeting.phase="vote";
  mv.meeting.votes={[0]:candA.slotIdx,[1]:candA.slotIdx,[2]:candA.slotIdx};
  mv._resolveVotes();
  assert.equal(mv.meeting.jailedSlot,candA.slotIdx,"majority selects target");
  mv.meeting.timer=0;
  mv._tickMeeting(0.1);
  assert.equal(mv.phase,"JAIL_CUTSCENE","majority vote transitions to JAIL_CUTSCENE");
  g.exitImpostorMinigame();

  // 6. Online Classic Mode via BroadcastChannel (room isolation, role secrecy, kill, report, vote RPC)
  const {g:host}=start(26),{g:guest}=gameContext();
  const ncH=host.netCoop,ncG=guest.netCoop;
  ncH.createRoom({roomMode:"impostor",isPublic:true,maxPlayers:8,roomName:"Sala Impostor Teste"});
  await until(()=>ncH.status==="lobby","impostor host lobby");
  ncG.startDiscovery();
  await until(()=>ncG.getPublicRooms("impostor").some(r=>r.roomCode===ncH.roomCode),"impostor room visible in impostor filter");
  assert(!ncG.getPublicRooms("dungeon").some(r=>r.roomCode===ncH.roomCode),"impostor room hidden from dungeon filter");
  ncG.joinRoom(ncH.roomCode);
  await until(()=>ncG.status==="lobby"&&ncH.players.length===2,"guest joined impostor lobby");
  ncH.startImpostorGame({impostorCount:1,fillBots:true,killCd:18});
  await until(()=>host.state==="MINIGAME_IMPOSTOR"&&guest.state==="MINIGAME_IMPOSTOR","both entered MINIGAME_IMPOSTOR");
  const hImp=host.impostor,gImp=guest.impostor;
  // Deterministic role assignment: Host (slot 0) = impostor, Guest (slot 1) = innocent crew
  hImp.players.forEach(p=>{p.role=p.slotIdx===0?"impostor":"crew";});
  hImp.phase="PLAY";
  ncH.sendImpostorSnapshots(true);
  await until(()=>gImp.phase==="PLAY","guest synced PLAY phase");
  // Strict role privacy: innocent guest snapshot MUST NEVER expose slot 0 as impostor
  const secretSnap=hImp.buildNetSnapshotFor(1,999);
  assert.equal(secretSnap.pl.find(x=>x.s===0).r,"crew","snapshot hides impostor role from innocent guest");
  assert.equal(gImp.players.find(x=>x.slotIdx===0).role,"crew","guest does not know who impostor is");
  // Impostor kill creates body & KILL_CUTSCENE
  const victimBot=hImp.players.find(p=>p.isBot&&p.alive);
  hImp.players[0].killCd=0;
  hImp.players[0].x=victimBot.x+10;hImp.players[0].y=victimBot.y;
  victimBot.cloakTimer=0;victimBot.wardTimer=0;
  hImp.tryKill(0);
  assert.equal(hImp.phase,"KILL_CUTSCENE","kill triggers KILL_CUTSCENE");
  assert.equal(hImp.bodies.length,1,"body spawned after kill");
  // Guest reports body & sends chat + vote via RPC
  hImp.phase="PLAY";
  hImp.players[1].x=victimBot.x+12;hImp.players[1].y=victimBot.y;
  ncH.sendImpostorSnapshots(true);
  await until(()=>gImp.bodies.length===1&&gImp.phase==="PLAY","guest sees body");
  gImp.tryReportOrJail(1);
  await until(()=>hImp.phase==="MEETING"&&gImp.phase==="MEETING","meeting synced on host and guest");
  hImp.meeting.phase="vote";hImp.meeting.timer=30;
  ncH.sendImpostorSnapshots(true);
  await until(()=>gImp.meeting&&gImp.meeting.phase==="vote","guest sees vote phase");
  gImp.sendChat(1,"Vi na cena do crime!");
  await until(()=>hImp.meeting.chat.some(c=>c.text.includes("crime")),"guest chat RPC received by host");
  // Guest votes Host (slot 0) via RPC; alive bots vote Host and host skips so all alive players voted
  hImp.players.filter(p=>p.isBot&&p.alive).forEach(b=>{hImp.meeting.votes[b.slotIdx]=0;});
  hImp.castVote(0,"skip");
  gImp.castVote(1,0);
  await until(()=>hImp.meeting&&hImp.meeting.phase==="tally","vote RPC resolved to tally");
  hImp.meeting.timer=0;
  hImp._tickMeeting(0.1);
  await until(()=>hImp.phase==="JAIL_CUTSCENE"&&gImp.phase==="JAIL_CUTSCENE","JAIL_CUTSCENE synced to guest");
  assert.equal(hImp.cutscene.wasInnocent,false,"voting impostor triggers impostor cutscene");
  ncG.stopDiscovery();ncH.stopDiscovery();
  ncG.leaveRoom(true);ncH.leaveRoom(true);
  host.exitImpostorMinigame();guest.exitImpostorMinigame();

  // 7. Canvas render smoke test across all phases & cam feed
  const mockCtx=new Proxy({fillStyle:"",strokeStyle:"",font:"",textAlign:"",textBaseline:"",lineWidth:1,globalAlpha:1},{
    get(target,prop){
      if(prop in target)return target[prop];
      if(prop==="measureText")return (s)=>({width:String(s).length*4.5});
      return ()=>{};
    },
    set(target,prop,val){target[prop]=val;return true;}
  });
  g.startImpostorOffline("adm",{difficulty:"normal"});
  const rImp=g.impostor;
  for(const ph of ["INTRO","PLAY","KILL_CUTSCENE","JAIL_CUTSCENE","END"]){
    rImp.phase=ph;
    if(ph==="KILL_CUTSCENE")rImp.cutscene={kind:"kill",killerName:"A",victimName:"B",title:"ABATIDO!",sub:"Teste"};
    if(ph==="JAIL_CUTSCENE"){
      rImp.cutscene={kind:"jail",wasInnocent:true,name:"B",heroId:"kirk",sub:"INOCENTE!",detail:"Penalidade"};
      rImp.render(mockCtx);
      rImp.cutscene={kind:"jail",wasInnocent:false,name:"C",heroId:"irk",sub:"IMPOSTOR!",detail:"Contido"};
    }
    if(ph==="END")rImp.winner={team:"crew",title:"PRAGA CONTIDA!",sub:"Teste"};
    rImp.render(mockCtx);
  }
  rImp.renderCamFeed(mockCtx,0);
  g.exitImpostorMinigame();
  console.log("OK | 5.10.0: hub Minigames, ADM dono, Eldoria Impostor (Offline Praga + Online Clássico, 13 skills, votação, sigilo e cinemáticas)");
}

async function kirk511(){
  const {g,w,key}=gameContext(),K=w.Kirk;
  const sw=fs.readFileSync("sw.js","utf8");
  for(const id of ["kirkFaces","kirkPoses"]){
    const url=w.ELDORIA_ASSETS[id];
    assert(sw.includes("./"+url)&&fs.existsSync(url.split("?")[0]));
  }
  g._setState("SELECT");g._selectRosterHero("kirk");
  assert.equal(g.kirkSkin,"classic");
  key("KeyG");g.update(.016);g.input.endFrame();key("KeyG",false);assert.equal(g.kirkSkin,"mantle");
  g._handleCanvasClick(44,169);assert.equal(g.kirkSkin,"classic");
  g._handleCanvasClick(135,164);assert.equal(K.preference(),"mantle");
  g.soloNoAlly=true;g.aiEnabled=false;g.startNewRun();
  const h=g.heroes[0],seen=new Set();
  assert.equal(h.kirk.skin,"mantle");
  g.enemies=[];g.currentZoneIdx=g.zones.length;g.props=[];g.dhampirSpawnTimer=g.dhampiraSpawnTimer=99;
  const tick=(n=1)=>{
    for(let i=0;i<n;i++){
      g.time+=1/60;g.update(1/60);g.input.endFrame();
      seen.add(K.frame(h,g.time,w.SoulArts.pose(h)));
    }
  };
  key("KeyD");tick(40);key("KeyD",false);
  assert.deepEqual([...seen].sort(),[0,1,2,3,4,5,6,7]);
  seen.clear();
  const foe=g.spawnEnemy("skeleton",h.x+36,h.y);foe.hp=1;
  g.input.pressVirtual("atk");tick();g.input.releaseVirtual("atk");tick(46);
  assert(!foe.alive);assert.equal(h.kirk.bodies.join(),"skeleton");
  assert([...seen].filter(n=>n>=8&&n<=15).length>=4);
  g.lootDrops=[];const gold=g.gold;
  tick(412);assert.equal(h.kirk.job?.kind,"body");assert.equal(g.gold,gold);
  key("KeyD");tick(3);key("KeyD",false);
  assert(!h.kirk.job);assert.equal(h.kirk.bodies.length,1);
  seen.clear();tick(545);
  assert(h.kirk.job?.t>3.6);assert.equal(g.gold,gold);
  const midway=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  assert(!midway.heroes[0].kirk.job);
  tick(45);assert(g.gold>gold&&g.gold<=gold+4);assert.equal(h.kirk.bodies.length,0);
  for(let i=16;i<=27;i++)assert(seen.has(i),"busca "+i);
  const paid=g.gold;
  tick(601);assert.equal(g.gold,paid);
  const re=gameContext().g;assert(re.loadSavedRun(midway));
  assert.equal(re.heroes[0].kirk.skin,"mantle");assert.equal(re.heroes[0].kirk.bodies.join(),"skeleton");
  assert(!re.heroes[0].kirk.job);
  delete midway.heroes[0].kirk;
  const legacy=gameContext().g;assert(legacy.loadSavedRun(midway));assert.equal(legacy.heroes[0].kirk.skin,"classic");
  console.log("OK | Kirk, escolha de traje, 8 passos, ataque, olhar, busca interrompida e 1–4 moedas por abate, campanha anterior");

  const chest={x:h.x+28,y:h.y,type:"chest",hp:2,alive:true};
  g.props=[chest];h.still=0;
  let loot=[];
  const collect=g._collectLootDrop.bind(g);
  g._collectLootDrop=(d,owner)=>{loot.push(d);return collect(d,owner);};
  tick(484);assert.equal(h.kirk.job?.kind,"chest");assert.equal(loot.length,0);
  chest.alive=false;tick();assert(!h.kirk.job);assert.equal(loot.length,0);
  chest.alive=true;tick(590);
  assert.equal(loot.length,1);assert.equal(chest.hp,2);assert(chest.alive);
  assert.equal(loot[0].ownerHeroIdx,0);assert(w.ItemSystem.acceptsDrop("kirk",loot[0].item));
  tick(610);assert.equal(loot.length,1);
  const saved=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
  const again=gameContext().g;assert(again.loadSavedRun(saved));
  assert.deepEqual([...again.heroes[0].kirk.used],[...h.kirk.used]);
  const pair=gameContext().g;pair._setState("SELECT");pair._selectRosterHero("nayel");
  pair.selectSlot=1;pair._selectRosterHero("kirk");pair._handleCanvasClick(119,174);pair.startNewRun();
  const [ally,rogue]=pair.heroes;assert.equal(rogue.kirk.skin,"mantle");
  for(const p of pair.heroes)Object.assign(p,{x:120,y:199,state:"idle",hidden:false,isAI:false,still:6});
  pair.enemies=[];pair.props=[];
  const aGold=pair.purse(ally).gold,original=JSON.stringify(ally.bag);
  K.tick(pair,.02);assert.equal(rogue.kirk.job?.kind,"ally");
  ally.still=0;K.tick(pair,.02);assert(!rogue.kirk.job);assert.equal(rogue.kirk.used.length,0);
  rogue.still=ally.still=6;K.tick(pair,.1);
  for(let i=0;i<44;i++)K.tick(pair,.1);
  assert.equal(rogue.kirk.used.length,1);assert.equal(JSON.stringify(ally.bag),original);assert.equal(pair.purse(ally).gold,aGold);
  const otherFoe=pair.spawnEnemy("skeleton",200,201);
  pair.killEnemy(otherFoe,ally);assert.equal(rogue.kirk.bodies.length,0);
  const own=pair.spawnEnemy("skeleton",200,201);pair.killEnemy(own,rogue);
  pair.enemies=[];rogue.still=6;for(let i=0;i<51;i++)K.tick(pair,.1);assert.equal(rogue.kirk.job?.kind,"body");
  rogue.hitFlash=.16;K.tick(pair,.05);assert(!rogue.kirk.job);assert.equal(rogue.kirk.bodies.length,1);
  console.log("OK | Kirk, baú intacto, um item extra por alvo, aliado AFK sem perdas, abate do parceiro e interrupção por dano");

  const host=gameContext(),guest=gameContext(),aNet=host.g.netCoop,bNet=guest.g.netCoop;
  try{
    host.g.selectedHeroId="kirk";host.g.startNewRun();
    await aNet.createRoom({isPublic:false});await until(()=>aNet.status==="playing","sala de Kirk");
    guest.w.Kirk.choose(guest.g,"mantle");bNet.setMyHero("kirk");
    await bNet.joinRoom(aNet.roomCode);await until(()=>bNet.status==="playing","Kirk em P2");
    const server=host.g,[p1,p2]=server.heroes;
    assert.equal(p1.kirk.skin,"classic");assert.equal(p2.kirk.skin,"mantle");
    server.props=[];server.enemies=[];p2.still=6;p1.still=0;
    p2.kirk.bodies.push("skeleton");host.w.Kirk.tick(server,.1);aNet.tick(.1);
    await until(()=>guest.g.heroes[1]?.kirk?.job?.kind==="body","animação de P2 no convidado");
    assert.equal(guest.g.heroes[1].kirk.skin,"mantle");assert.equal(guest.g.heroes[1].kirk.bodies.length,0);
    const b1=server.purse(p1).gold,b2=server.purse(p2).gold;
    for(let i=0;i<43;i++)host.w.Kirk.tick(server,.1);
    const delta=server.purse(p2).gold-b2;
    assert(delta>=1&&delta<=4);assert.equal(server.purse(p1).gold,b1);
    assert.equal(p2.kirk.bodies.length,0);
  }finally{bNet.leaveRoom(true,true);aNet.leaveRoom(true,true);}
  console.log("OK | Dois Kirks com trajes distintos, animação sincronizada e crédito exclusivo na carteira de P2");
}

async function astral512(){
  const {w,g}=start(),A=w.Astral,I=w.ItemSystem,catalog=Object.values(I.ITEM_CATALOG).filter(it=>A.info(it)&&!A.info(it).trio);
  const sw=fs.readFileSync("sw.js","utf8");
  for(const key of ["astral","astralFx","astralStats"]){
    const url=w.ELDORIA_ASSETS[key];assert(sw.includes("./"+url)&&fs.existsSync(url.split("?")[0]));
  }
  assert.equal(catalog.length,288);
  for(const k of ["id","name","icon"])assert.equal(new Set(catalog.map(it=>it[k])).size,288);
  assert.equal(new Set(catalog.map(it=>it.rarity)).size,6);
  assert.equal(new Set(catalog.map(it=>A.cell(it.icon))).size,96);
  for(const k of A.attributes)assert(catalog.some(it=>it.stats[k]>0),k);
  for(const [src,n] of Object.entries({drop:180,shop:96,boss:12}))assert.equal(catalog.filter(it=>it.source===src).length,n);
  const make=(i,path,s,rank=0)=>I.createItemInstance("ceu_"+i+"_"+path+"_"+s,rank);
  for(const tpl of catalog){
    const it=I.createItemInstance(tpl.id);
    assert(I.canForge(it),it.name);
    assert.equal(A.stars(it),tpl.tier);
    for(let l=1;l<=5;l++){
      I.upgradeItem(it);
      assert.equal(A.stars(it),tpl.tier+Number(l>=2)+Number(l>=5));
      for(const v of Object.values(I.itemScaledStats(it)))assert(v===true||Number.isFinite(v));
    }
    assert(!I.canForge(it));assert(!I.statSummary(it).includes("NaN"));
  }
  for(let tier=1;tier<=4;tier++){
    const stock=w.SectorSystem.getTavernStock(tier).filter(it=>A.info(it)&&!A.info(it).trio);
    assert.equal(stock.length,24);assert(stock.every(it=>it.tier===tier&&it.source==="shop"));
    assert.equal(new Set(stock.map(it=>A.info(it).f.name)).size,12);
    assert.equal(A.bosses[tier-1].length,3);
    const items=[],heroes=g.heroes;
    for(const floor of [tier*10-5,tier*10-1,tier*10]){
      const room={floor,heroes,spawnLootDrop:(it,x,y,opt)=>items.push({it,opt})};
      A.bossDrop(room,{def:{},x:25,y:150},heroes);
      A.bossDrop(room,{def:{isClone:true},x:25,y:150},heroes);
    }
    assert.equal(items.length,2*heroes.length);
    items.forEach(({it,opt},i)=>{
      assert(it.source==="boss"&&it.tier===tier&&opt.isBossDrop);
      assert.equal(opt.ownerHeroIdx,i%heroes.length);
    });
  }
  const loot=[];
  for(let i=0;i<80;i++)loot.push(I.rollEnemyLoot(33,false,false,{isElite:true,dropBonusPct:45,allowedHeroIds:["kirk"]}).item);
  assert(loot.some(it=>!A.info(it)));assert(loot.some(A.info));
  assert(loot.filter(A.info).every(it=>it.source==="drop"&&I.acceptsDrop("kirk",it)));
  console.log("OK | Constelações · 288 peças, 24 atributos, seis raridades, forja, tavernas e saque pessoal");
  const hero=(id="kirk",x=145)=>{
    const h=new w.Hero(id,x,200,false);h.equip=I.createEmptyEquipment(id);h.bag=[];
    h.recalcStats();h.facing=1;h.invuln=0;h.energy=0;h.elemSpellCd=8;h.rage=0;h.coldChill=3;return h;
  };
  const k=hero(),eq=k.equip;
  eq.accessories[0]=make(8,0,5);eq.accessories[1]=make(8,1,5);
  const baseline=()=>I.getEquippedList(eq).map(I.itemScaledStats);
  const sum=key=>baseline().reduce((a,it)=>a+(it[key]||0),0);
  k.recalcStats();assert.equal(k.stats.goldBonus,sum("goldBonus"));
  eq.helmet=make(8,1,0);k.recalcStats();assert.equal(k.stats.goldBonus,sum("goldBonus")+1);
  eq.vestes=make(8,0,2);eq.boots=make(8,0,3);k.recalcStats();
  assert.equal(k.stats.dropBonusPct,sum("dropBonusPct")+8);
  eq.armor=make(8,0,1);eq.weapons[0]=make(8,2,4);k.recalcStats();
  assert.equal(k.stats.xpBonusPct,Math.min(15,sum("xpBonusPct")+5));
  assert.equal(k.stats.lifeStealPct,0);assert.equal(k.stats.hpRegen,0);
  assert.equal(I.formatStat("parryWindowBonus",.046),"46 ms");
  assert(w.Arsenal.reason(k,"parryWindowBonus"));assert(!w.Arsenal.reason(hero("dravok"),"parryWindowBonus"));
  const support=hero("emilia");
  for(const [j,key] of ["helmet","armor","vestes","boots"].entries())support.equip[key]=make(5,0,j);
  support.equip.orbs[0]=make(5,0,6);support.equip.accessories[0]=make(5,0,5);support.recalcStats();
  assert(support.stats.dosePlus>=3&&support.stats.doseRange>=14&&support.stats.wardPlus>=6);
  console.log("OK | Conjuntos · 2/4/6 posições diferentes, proteção contra repetição e bônus da mala de Emília");
  const sample=hero(),pack=Array.from({length:8},(_,i)=>make(7,i%3,i));
  const plan=w.Arsenal.preview(sample,pack,{mode:"chain",family:"Tempestade",sub:"speed",weight:30});
  assert.equal(plan.f.family,"Tempestade");assert.equal(plan.f.sub,"speed");
  assert.equal(A.groups(I.getEquippedList(plan.equip)).get(A.families[7]).size,8);
  assert(plan.after.comboDmgPct>=4&&plan.after.elemPowerPct>=9);
  assert(A.preview(sample,plan.f.family,plan.equip).includes("0 → 8"));
  const saving=start(12).g,first=saving.heroes[0];
  first.equip.artifacts[0]=make(7,1,7,5);first.equip.helmet=make(7,0,0,2);
  first.skills.armoryFilter=plan.f;first.recalcStats();
  const restored=gameContext().g;
  assert(restored.loadSavedRun(JSON.parse(JSON.stringify(saving._buildSaveDataObject()))));
  const prev=restored.heroes[0];
  assert.equal(prev.skills.armoryFilter.family,"Tempestade");assert.equal(prev.equip.artifacts[0].upgradeLevel,5);
  assert.equal(prev.stats.comboDmgPct,first.stats.comboDmgPct);assert.equal(prev.equip.artifacts[0].activeSkill.name,"Arco Voltaico");
  console.log("OK | Armaria · subprioridade, preferência, prévia de conjunto, forja e restauração da campanha");
  g.activeIdx=0;g.props=[];g.maze=null;
  for(const f of A.families)for(let path=0;path<3;path++){
    const h=hero(),p=hero("nayel",170),far=hero("nayel",500);
    g.heroes=[h,p,far];g.enemies=[];g.vfx.reset();
    const i=f.i,it=make(i,path,7);h.equip.artifacts[0]=it;h.recalcStats();
    const e=g.spawnEnemy("skeleton",h.x+55,h.y);
    e.hp=e.maxHp=50000;e.isElite=i===8;
    assert(!h.tryArtifactSkill(g,0));assert(!h.artSkillCds[0]);
    const mp=h.energy=h.stats.maxMana;
    assert(h.tryArtifactSkill(g,0),it.name);
    assert.equal(h.artSkillCds[0],f.cd);
    assert(h.energy<mp,it.name);assert(!h.tryArtifactSkill(g,0));
    assert(g.vfx.spriteAnims.some(a=>a.sheetKey==="astralFx"&&a.row===i&&a.frameCount===8));
    assert(g.vfx.spriteAnims.some(a=>a.sheetKey==="astral"&&a.row===10&&a.startFrame===i));
    if(path===1)assert(h.invuln>=.6);
    assert.equal(p.energy,(i===3?16:0)+(path===2?7:0));assert.equal(far.energy,0);
    if(![3,5].includes(i)||path===0)assert(e.hp<50000,it.name);
    if(i===0)assert(e.burnTimer>0);
    if(i===1)assert(e.freezeTimer>=1.8);
    if(i===2)assert(e.vz>0&&h.invuln>=.55);
    if(i===3)assert(h.elemSpellCd===3&&p.elemSpellCd===3&&far.elemSpellCd===8);
    if(i===4)assert(h.invisibleTimer>=2.4);
    if(i===5)assert(p.invuln>=1.25&&p.coldChill===0&&far.coldChill===3);
    if(i===6)assert(h.invuln>=1&&e.state==="stun");
    if(i===8)assert(p.rage>=12);
    if(i===10)assert(e.gravityTimer>0&&e.gravityOwner===h);
    if(i===11)assert(h.rage>=2);
  }
  const healer=hero("emilia"),ally=hero("kirk",175);
  g.heroes=[healer,ally];g.enemies=[];
  const mob=g.spawnEnemy("skeleton",210,200),hp=mob.hp;
  healer.equip.artifacts[0]=make(0,0,7);healer.recalcStats();healer.energy=healer.stats.maxMana;
  assert(healer.tryArtifactSkill(g));assert.equal(mob.hp,hp);assert(ally.invuln>=.65&&ally.energy===8);
  const blade=hero();blade.equip.artifacts[0]=make(7,0,7);blade.recalcStats();blade.energy=blade.stats.maxMana;
  g.heroes=[blade];g.maze={clearPath:()=>false};assert(blade.tryArtifactSkill(g));assert.equal(mob.hp,hp);g.maze=null;
  console.log("OK | 36 artefatos · custo, recarga, alcance, 12 efeitos de 8 quadros, paredes e suporte");
  const host=gameContext(),guest=gameContext(),aNet=host.g.netCoop,bNet=guest.g.netCoop;
  try{
    host.g.selectedHeroId="kirk";host.g.startNewRun();
    await aNet.createRoom({isPublic:false});await until(()=>aNet.status==="playing","sala de artefatos");
    bNet.setMyHero("kirk");await bNet.joinRoom(aNet.roomCode);await until(()=>bNet.status==="playing","P2 equipado");
    const h=host.g.heroes[1],item=host.w.ItemSystem.createItemInstance("ceu_7_2_7",5);
    h.equip.artifacts[0]=item;h.equip.boots=host.w.ItemSystem.createItemInstance("ceu_7_0_3");
    h.bag.push(host.w.ItemSystem.createItemInstance("ceu_11_1_2",2));h.recalcStats();
    aNet.rpgDirty=true;aNet.tick(.1);
    await until(()=>guest.g.heroes[1]?.equip?.artifacts?.[0]?.templateId===item.templateId,"artefato no convidado");
    const remote=guest.g.heroes[1],art=remote.equip.artifacts[0];
    assert.equal(art.upgradeLevel,5);assert.equal(art.activeSkill.name,item.activeSkill.name);
    assert(remote.bag.some(it=>it.templateId==="ceu_11_1_2"&&it.upgradeLevel===2));
    assert.equal(remote.stats.comboDmgPct,h.stats.comboDmgPct);
  }finally{bNet.leaveRoom(true,true);aNet.leaveRoom(true,true);}
  console.log("OK | Constelações online · equipamento, mochila, poder e bônus da dupla no convidado");
}

async function triades513(){
  const {w,g,h,spawn,step}=arena460("kirk"),A=w.Astral,I=w.ItemSystem;
  const sw=fs.readFileSync("sw.js","utf8");
  for(const key of ["triads","triadsFx"]){
    const file=w.ELDORIA_ASSETS[key];assert(sw.includes("./"+file)&&fs.existsSync(file.split("?")[0]));
  }
  const catalog=Object.values(I.ITEM_CATALOG),all=catalog.filter(it=>A.info(it)?.trio);
  assert.equal(all.length,72);assert.equal(A.trios.length,24);
  for(const k of ["name","icon","id"])assert.equal(new Set(all.map(it=>it[k])).size,72);
  for(const [k,n] of Object.entries({armor:24,heavyWeapon:12,dagger:12,orb:24}))assert.equal(all.filter(it=>it.slot===k).length,n);
  assert.equal(all.filter(it=>it.source==="shop").length,24);
  assert.equal(all.filter(it=>it.source==="drop").length,48);
  for(const it of all){
    assert.equal(catalog.filter(other=>other.name===it.name).length,1,it.name);
    assert.equal(catalog.filter(other=>other.icon===it.icon).length,1,it.icon);
    assert(A.trioIcon(it.icon)&&A.isIcon(it.icon));assert(I.renderItemIconHtml(it.icon,42).includes("tr-tile"));
    const item=I.createItemInstance(it.id);
    assert(I.canForge(item)&&I.canHeroEquipItem(h.id,item));assert.equal(A.stars(item),it.tier);
    for(let i=0;i<5;i++)I.upgradeItem(item);
    assert(!I.canForge(item));assert.equal(A.stars(item),it.tier+2);
    assert(!I.statSummary(item).match(/NaN|undefined/));
    if(it.slot==="orb")assert(I.itemScaledStats(item).orbPower>=9);
  }
  console.log("OK | 72 ilustrações únicas, 24 armaduras, 12 armas pesadas, 12 adagas, 24 orbes e forja até +5");
  const make=(t,k,rank=0)=>I.createItemInstance(A.trios[t].ids[k],rank);
  for(const t of A.trios){
    const pieces=[0,1,2].map(part=>make(t.i,part));
    const first=pieces.findIndex(it=>it.source==="shop");
    assert.equal(first,t.i%3);assert.equal(pieces.filter(it=>it.source==="shop").length,1);
    const stock=w.SectorSystem.getTavernStock(t.tier);
    assert.equal(stock.filter(it=>A.info(it)?.trio).length,6);
    assert(stock.some(it=>it.templateId===pieces[first].templateId));
    const partial={bag:[pieces[first],make(t.i,first)],equip:I.createEmptyEquipment("kirk")};
    assert.equal(A.orders(partial,t.tier,[]).length,0);
    const leftover=pieces.filter(it=>it.source==="drop");
    partial.bag.push(leftover[0]);
    if(t.tier>1)assert.equal(A.orders(partial,t.tier-1,[]).length,0);
    const order=A.orders(partial,t.tier,stock).filter(it=>it.trioOrder);
    assert.equal(order.length,1);assert.equal(order[0].templateId,leftover[1].templateId);
    assert(A.lootPool(leftover,partial,false).every(it=>it.templateId===leftover[1].templateId));
    for(const seq of [[0,1,2],[0,2,1],[1,2,0]]){
      h.equip=I.createEmptyEquipment("kirk");h.bag=seq.map(j=>pieces[j]);
      for(let count=1;count<=3;count++){
        assert(I.equipBagItem(h,h.bag,0));const worn=I.getEquippedList(h.equip);
        assert.equal(A.groups(worn).get(t.f).size,count);
        assert.equal(A.trioPieces(worn).get(t).size,count);
        const expect={},actual={};
        const add=obj=>{for(let [k,v] of Object.entries(obj)){
          if(k==="backstabPct"){k="backstabMult";v/=100;}
          expect[k]=(expect[k]||0)+v;
        }};
        if(count>=2){add(t.f.bonus[0]);add(t.bonus[0]);}
        if(count>=3)add(t.bonus[1]);
        for(const key of Object.keys(expect))actual[key]=0;
        A.bonuses([...worn,worn[0]],h,actual);
        assert.deepEqual(actual,expect,t.name);
        assert(Object.values(h.stats).every(v=>typeof v!=="number"||Number.isFinite(v)));
      }
    }
    const same=I.createItemInstance("ceu_"+t.f.i+"_0_6");h.equip.orbs[1]=same;
    assert.equal(A.groups(I.getEquippedList(h.equip)).get(t.f).size,3);
    h.equip.armor=null;h.recalcStats();
    assert.equal(A.trioPieces(I.getEquippedList(h.equip)).get(t).size,2);
    assert.equal(A.orders(h,t.tier,[])[0].templateId,t.ids[0]);
  }
  console.log("OK | 24 tríades · todas as duplas e trios, posições sem repetição, estoque por setor e saques complementares");
  h.equip=I.createEmptyEquipment(h.id);h.equip.armor=make(4,0);h.equip.weapons[0]=make(4,1);
  h.recalcStats();const pair=h.stats.backstabMult;
  h.equip.orbs[0]=make(4,2);h.recalcStats();assert(Math.abs(h.stats.backstabMult-pair-.12)<.001);
  h.equip.orbs[0]=null;h.recalcStats();assert.equal(h.stats.backstabMult,pair);
  const e=spawn(33);h.facing=1;h.attackCooldown=0;h.state="idle";g.vfx.reset();
  assert(h.tryAttack(g));step(9);
  const seen=row=>g.vfx.spriteAnims.some(a=>a.sheetKey==="triadsFx"&&a.row===row&&a.frameCount===8);
  assert(seen(16));h.invuln=0;h.stats.dodgePct=0;h.takeDamage(15,e.x,g,false);assert(seen(4));
  const shop=start(1),sg=shop.g;sg._setState("TAVERN");sg.gold=900;
  const buyer=sg.heroes[0],target="trio_0_orbe";buyer.bag=[make(0,0),make(0,1)];buyer.skills.armoryManual=true;
  assert(!sg.shopStock(1,sg.heroes[1]).some(it=>it.templateId===target));
  const offered=sg.shopStock(1).find(it=>it.templateId===target);
  assert(offered?.trioOrder);const gold=sg.gold;
  sg.applyTrade(1,"buy",{id:target});assert.equal(sg.gold,gold);
  sg.applyTrade(0,"buy",{id:target});assert.equal(sg.gold,gold-offered.price);
  assert.equal(buyer.bag.filter(it=>it.templateId===target).length,1);
  sg.applyTrade(0,"buy",{id:target});assert.equal(sg.gold,gold-offered.price);
  const restored=gameContext().g;
  assert(restored.loadSavedRun(JSON.parse(JSON.stringify(sg._buildSaveDataObject()))));
  assert(restored.heroes[0].bag.some(it=>it.templateId===target));
  assert(!restored.shopStock(1).some(it=>it.templateId===target));
  console.log("OK | Tríades · oito quadros no ataque e na armadura, oferta da peça que falta, preço único e campanha recarregada");
  const host=gameContext(),guest=gameContext(),a=host.g.netCoop,b=guest.g.netCoop;
  try{
    host.g.selectedHeroId="kirk";host.g.startNewRun();await a.createRoom({isPublic:false});await until(()=>a.status==="playing","sala das tríades");
    b.setMyHero("kirk");await b.joinRoom(a.roomCode);await until(()=>b.status==="playing","convidado das tríades");
    const p=host.g.heroes[1],owner=host.g.heroes[0],mk=key=>host.w.ItemSystem.createItemInstance("trio_0_"+key,3);
    p.equip.armor=mk("arm");p.equip.weapons[0]=mk("arma");p.equip.orbs[0]=null;p.recalcStats();
    a.rpgDirty=true;a.tick(.1);
    await until(()=>guest.g.heroes[1]?.equip?.armor?.templateId===p.equip.armor.templateId,"armadura de P2");
    assert(!host.g.shopStock(1,owner).some(it=>it.templateId===target));
    assert(guest.g.shopStock(1,guest.g.heroes[1]).some(it=>it.templateId===target));
    host.g._setState("TAVERN");host.g.purse(p).gold=900;
    const g1=host.g.purse(owner).gold;
    host.g.applyTrade(0,"buy",{id:target});assert.equal(host.g.purse(owner).gold,g1);
    const stock=host.g.shopStock(1,p).find(it=>it.templateId===target);
    host.g.applyTrade(1,"buy",{id:target});assert.equal(host.g.purse(p).gold,900-stock.price);
    assert.equal(host.g.purse(owner).gold,g1);
    const slot=p.bag.findIndex(it=>it.templateId===target);
    if(slot>=0)assert(host.w.ItemSystem.equipBagItem(p,p.bag,slot,0));
    a.rpgDirty=true;a.tick(.1);
    await until(()=>guest.g.heroes[1]?.equip?.orbs?.[0]?.templateId===target,"orbe de P2");
    const copy=guest.g.heroes[1];assert.equal(copy.stats.executeDmgPct,p.stats.executeDmgPct);
    assert.equal(copy.equip.armor.upgradeLevel,3);
  }finally{b.leaveRoom(true,true);a.leaveRoom(true,true);}
  console.log("OK | Tríades online · compra de P2 com a carteira correta, equipamento, reforço e efeitos no convidado");
}

async function tesouros514(){
  const {g,w}=start(),I=w.ItemSystem,T=w.Treasure,h=g.heroes[0];
  const list=Object.values(I.ITEM_CATALOG),gear=list.filter(T.meta);
  const before=JSON.stringify(list);
  for(const key of ["treasures","tradeFx"]){
    const file=w.ELDORIA_ASSETS[key];
    assert(fs.readFileSync("sw.js","utf8").includes("./"+file)&&fs.existsSync(file.split("?")[0]));
  }
  assert.equal(gear.length,64);
  assert.equal(list.filter(it=>T.isIcon(it.icon)).length,68);
  for(const it of list.filter(o=>T.isIcon(o.icon))){
    assert.equal(list.filter(o=>o.name===it.name||o.icon===it.icon).length,1);
    assert(I.renderItemIconHtml(it.icon,34).includes("ts-fx"));
  }
  // Mesma sequência em cada execução para cobrir todas as peças e todos os limites de setor.
  vm.runInContext("Math.random=(()=>{let seed=514;return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})()",w);
  let previous=0;
  for(let t=1;t<=4;t++){
    const local=gear.filter(it=>T.meta(it)===t),seen=new Set();
    assert.equal(local.length,16);
    const stock=g.shopStock(t);
    assert(stock.every(it=>it.tier===t&&[t-1,t].includes(I.RARITY_RANK[it.rarity])));
    const plate=stock.find(it=>it.templateId==="arm_ferro");
    if(t===1){
      assert.equal(plate.stats.armorPct,11);assert.equal(plate.stats.maxHp,43);
      assert.equal(T.description(plate),I.statSummary(plate));assert(!I.itemFunctionText(plate).includes("+14%"));
    }
    g.tavern._refreshStock(t);
    for(const s of [g.tavern.bramStock,g.tavern.morganaStock]){
      assert.equal(s.filter(T.meta).length,4);
      assert(s.filter(T.meta).every(it=>T.meta(it)===t&&it.source==="shop"));
    }
    let price=0;
    for(let f=10*t-9;f<=10*t;f++){
      const rewards=I.rollBossLootFountain(f,"boss",[],{allowedHeroIds:["kirk"]});
      assert.equal(rewards[0].tier,t);assert(rewards.some(it=>it.slot==="tome")&&rewards.some(it=>it.slot==="skillPoint"));
      for(let i=0;i<80;i++){
        const isElite=i%2===0;
        const {item}=I.rollEnemyLoot(f,i%3===0,false,{isElite,allowedHeroIds:["kirk"],dropBonusPct:600});
        assert(item&&item.tier===t&&I.acceptsDrop("kirk",item));
        assert(!["boss","signature","anomaly","starter","fauno"].includes(item.source));
        if(!item.cursed)assert((isElite?[t]:[t-1,t]).includes(I.RARITY_RANK[item.rarity]),item.templateId);
        if(T.meta(item)){assert.equal(item.source,"drop");assert.equal(T.meta(item),t);seen.add(item.templateId);}
        price+=item.price;
      }
    }
    assert.equal(seen.size,8);assert(price>previous);previous=price;
    g.loadFloor(10*t-9);g._setState("TAVERN");g.gold=780;
    const key=T.recipes[t-1],drug=T.brew(key,t);
    assert.equal(drug.tier,t);assert.equal(drug.icon,563+t);
    for(const wrong of T.recipes.filter(v=>v!==key))g.visit(h,"brew",wrong);
    assert.equal(g.gold,780);g.visit(h,"brew",key);assert.equal(g.gold,780-drug.price);
    assert.equal(h.bag.at(-1).consumableKind,key);h.energy=h.rage=0;h.hp=12;
    g.drink(h,h.bag,h.bag.length-1);assert(t===2?h.rage===35&&h.shieldOrbs>=1:h.energy>0&&h.hp>12);
    if(t===4)assert(h.shieldOrbs>=3);
    const market=T.market(g,h);
    assert.equal(market.length,t===2?2:0);
    const gold=g.gold;
    g.applyTrade(0,"market-item",{id:"tesouro_4_6"});assert.equal(g.gold,gold);
    if(t===2){
      for(let j=0;j<2;j++)g.applyTrade(0,"market-item",{id:market[0].templateId});
      assert.equal(g.gold,gold-market[0].price);assert.equal(T.market(g,h).length,1);
    }
  }
  assert.equal(JSON.stringify(list),before);
  console.log("OK | Tesouros · 68 itens, lojas dos quatro setores, 3.200 saques, 40 andares e elixires locais");

  const ctx=start(11),game=ctx.g,W=ctx.w,s=game.heroes[0],other=game.heroes[1],J=W.ItemSystem;
  const id="tesouro_2_14",make=(key=id,n=0)=>J.createItemInstance(key,n);
  const mode=(mode,saleId=id)=>W.Arsenal.apply(game,0,{mode,saleId});
  s.bag=[];game.getOverflowBag(0).length=0;s.skills.armoryManual=true;
  for(const key of [id,"__proto__","sem_id"])mode("all",key);
  for(const key of ["pocao_sacrificio","elixir_vida","boss_orbe_sabedoria","tome_fogo","art_grilhao"]){
    s.bag.push(make(key));mode("all",key);
  }
  assert(!s.skills.saleRules);
  const first=make();s.bag=[first];const money=game.gold;
  mode("loot");assert.equal(s.skills.saleRules[id],"loot");assert.equal(game.gold,money);
  const second=make(id,4),credit=J.getSellPrice(second),p2=game.purse(other).gold;
  for(let i=0;i<2;i++)game._collectLootDrop({item:second,ownerHeroIdx:0},other);
  assert.equal(game.gold,money+credit);assert.equal(game.purse(other).gold,p2);
  assert.equal(game.lootToasts[0].item.soldFor,credit);
  assert(game.vfx.spriteAnims.some(a=>a.sheetKey==="tradeFx"&&a.row===4&&a.frameCount===12));
  assert.equal(s.bag.length,1);assert.equal(s.bag[0].uid,first.uid);assert(!game.getOverflowBag(0).length);
  game._collectLootDrop({item:make(),ownerHeroIdx:1},s);assert.equal(game.purse(other).gold,p2);
  const transfer=()=>{other.bag.push(make());assert(game.transferBagItem(1,other.bag.length-1,0).ok);};
  transfer();assert.equal(s.bag.length,2);mode("all");transfer();
  assert.equal(s.bag.length,2);assert.equal(game.gold,money+credit+J.getSellPrice(first));
  const gift=make();gift.manualReserve=true;
  assert.equal(W.AutoSell.receive(game,s,gift),0);
  s.bag=[];const data=JSON.parse(JSON.stringify(game._buildSaveDataObject()));
  const copy=gameContext();assert(copy.g.loadSavedRun(data));
  assert.equal(copy.g.heroes[0].skills.saleRules[id],"all");
  assert(copy.w.AutoSell.manager(copy.g.heroes[0]).includes(first.name));
  copy.w.Arsenal.apply(copy.g,0,{saleId:id,mode:"off"});assert(!copy.g.heroes[0].skills.saleRules[id]);
  game._setState("TAVERN");game.gold=1000;
  for(const [j,m] of [[0,"loot"],[1,"all"]]){
    const key="tesouro_2_"+j;const it=game.shopStock(2).find(o=>o.templateId===key);
    s.bag=[make(key)];mode(m,key);
    const start=game.gold;game.applyTrade(0,"buy",{id:key});
    assert.equal(game.gold,start-it.price+(j?J.getSellPrice(it):0));assert.equal([...s.bag,...game.getOverflowBag(0)].filter(o=>o.templateId===key).length,j?1:2);
  }
  console.log("OK | Venda automática · preço, créditos únicos, regras pessoais, compras, repasses, itens protegidos e retomada");

  const host=gameContext(),guest=gameContext(),a=host.g.netCoop,b=guest.g.netCoop;
  try{
    host.g.selectedHeroId="kirk";host.g.startNewRun();await a.createRoom({isPublic:false});await until(()=>a.status==="playing","sala de vendas");
    b.setMyHero("kirk");await b.joinRoom(a.roomCode);await until(()=>b.status==="playing","visita de P2");
    const p=host.g.heroes[1],owner=host.g.heroes[0],item=host.w.ItemSystem.createItemInstance("tesouro_1_14");
    p.bag=[item];a.rpgDirty=true;a.tick(.1);await until(()=>guest.g.heroes[1]?.bag?.some(it=>it.uid===item.uid),"cópia de P2");
    const saleId=item.templateId,amount=host.w.ItemSystem.getSellPrice(item);
    guest.w.Arsenal.apply(guest.g,1,{saleId,mode:"loot",gold:2000});
    await until(()=>p.skills.saleRules?.[saleId]==="loot","regra de P2");
    const first=host.g.purse(owner).gold,second=host.g.purse(p).gold;
    host.g._collectLootDrop({item:host.w.ItemSystem.createItemInstance(saleId),ownerHeroIdx:1},owner);
    a.rpgDirty=true;a.tick(.1);
    await until(()=>guest.g.heroes[1]?.skills?.saleRules?.[saleId]&&guest.g.gold===second+amount,"moedas do convidado");
    await until(()=>guest.g.lootToasts.some(o=>o.item.soldFor===amount),"aviso ao convidado");
    assert.equal(host.g.purse(owner).gold,first);assert.equal(p.bag.length,1);assert.equal(p.bag[0].uid,item.uid);
    assert(!host.g.lootToasts.some(o=>o.item.soldFor));assert(!owner.skills.saleRules);
  }finally{b.leaveRoom(true,true);a.leaveRoom(true,true);}
  console.log("OK | Venda online · regra de P2 no anfitrião, carteira, aviso e animação do convidado");
}

function abyss515(){
  const clone=x=>JSON.parse(JSON.stringify(x));
  const step=(g,n=1)=>{
    for(let i=0;i<n;i++){
      g.time+=1/60;g.update(1/60);g.input.endFrame();g.input2.endFrame();
    }
  };
  function fight(f){
    const {w,g}=start(f),h=g.heroes[0],finish=[];
    w.setTimeout=(fn,delay)=>{if(delay===2100)finish.push(fn);};
    g.aiEnabled=false;g.heroes[1].hidden=true;h.invuln=1e4;
    g.enemies=[];g.zones[0].active=true;g.camX=380;g._spawnWave(g.zones[0],0);
    const boss=g.enemies[0];
    for(let bar=0;bar<(f===35?1:boss.duel.total);bar++){
      assert(!g.abyss);boss.duel.change=0;g.damageEnemy(boss,1e6,h);
    }
    assert.equal(g.abyss.pair,f===40);assert(boss.offMap&&!boss.alive);
    assert(!g.enemies.includes(boss));assert.equal(finish.length,0);
    assert(g.heroes.every(a=>a.x>435&&a.x<805));
    h.x=-300;g.heroes[1].x=2000;g.stairsOpen=true;g.tavernUnlockedThisSector=true;
    step(g);
    assert(h.x>=402&&g.heroes[1].x<=838);assert.equal(g.camX,380);
    assert(!g.stairsOpen&&!g.tavernUnlockedThisSector);
    assert(!w.Trinity.teleportFloor(g,36));assert(!w.Trinity.teleportRoom(g,5));assert.equal(g.floor,f);
    h.x=620;h.y=204;h.facing=1;
    return {g,w,boss,h,finish};
  }
  function mirror(g){
    const peer=gameContext().g;peer.onlineRole="guest";peer.netCoop.mySlotIdx=1;
    peer.zoneBannerTimer=3;
    peer.applyOnlineSnapshot(clone(g.buildOnlineSnapshot([])));
    assert.equal(peer.zoneBannerTimer,0);
    assert.equal(peer.camX,380);assert.equal(peer.abyss.move?.kind,g.abyss.move?.kind);
    for(const [i,u] of g.abyss.units.entries()){
      assert.equal(peer.abyss.units[i].hp,u.hp);
      if(!u.uid)continue;
      const e=peer.enemies.find(e=>e.uid===u.uid);assert(e?.def.abyssPart);
      const hp=e.hp;peer.damageEnemy(e,1e6,peer.heroes[0]);assert.equal(e.hp,hp);
    }
  }
  function reload(g){
    const c=gameContext().g;assert(c.loadSavedRun(clone(g._buildSaveDataObject())));
    assert.equal(c.floor,g.floor);assert.equal(c.abyss.pair,g.abyss.pair);
    assert.deepEqual(clone(c.abyss.units.map(u=>u.hp)),clone(g.abyss.units.map(u=>u.hp)));
    assert(!c.stairsOpen);return c;
  }
  function victory(g,finish){
    assert(g.abyss.ended&&!g.abyss.paid);assert.equal(finish.length,0);
    step(g,95);assert(g.abyss.paid&&!g.stairsOpen);assert.equal(finish.length,1);
    step(g,32);assert.equal(finish.length,1);
    const prize=g.lootDrops.map(d=>d.item).concat(g.heroes.flatMap(h=>[...h.bag,...Object.values(h.equip).flat()])).filter(it=>it?.templateId?.startsWith("trophy_"));
    assert.equal(prize.length,1);
    if(g.floor===40)assert.equal(g.finalSpoils[0],prize[0].templateId);
    finish[0]();assert(!g.abyss);
    if(g.floor===35){
      assert(g.stairsOpen&&g.tavernDoor()&&g.state==="PLAYING");
      g.heroes[0].x=g.floorCfg.stairsX;g.input.pressVirtual("confirm");step(g);
      assert.equal(g.floor,36);
    }
    else assert.equal(g.state,"VICTORY");
  }
  {
    const {g,h,boss,finish}=fight(35),u=g.abyss.units[0],hp=u.hp;
    assert.equal(g.s4.room,35);assert.equal(g.s4.fixture.art,35);
    assert(!h.inStrike(g,boss,2000,2000,2000));g.damageEnemy(boss,1e6,h);
    assert.equal(boss.hp,hp);assert.equal(u.hp,hp);
    step(g,164);assert.equal(g.abyss.move.kind,"slam");assert(!u.uid);
    step(g,60);const arm=g.enemies.find(e=>e.uid===u.uid);
    assert(arm&&arm.type==="abyssArm");assert(h.inStrike(g,arm,55,32,10));
    g.spawnHeroProjectile({owner:h,kind:"spiritArrow",life:1,x:arm.x-5,y:arm.y,z:24,vx:230,vy:0,dmg:77});
    step(g,2);assert(u.hp<hp&&boss.hp===u.hp&&arm.hp===u.hp);
    mirror(g);const saved=reload(g);
    assert.equal(saved.enemies.filter(e=>e.def.valeIndex!=null).length,2);
    step(g,143);assert(!arm.alive&&!u.uid);
    const kept=u.hp;g.damageEnemy(arm,1e6,h);g.damageEnemy(boss,1e6,h);
    assert.equal(u.hp,kept);assert(!g.stairsOpen);
    const seen=new Set();
    for(let i=0;i<1650;i++){
      step(g);
      if(u.uid){
        seen.add(g.abyss.move.kind);
        if(g.abyss.move.kind==="tide")break;
      }
    }
    assert(["undertow","sweep","ink","tide"].every(kind=>seen.has(kind)));assert.equal(u.hp,kept);
    g.damageEnemy(g.enemies.find(e=>e.uid===u.uid),1e6,h);victory(g,finish);
    console.log("OK | Andar 35 · arena fechada, imunidade, cinco janelas, flecha, rede, retomada e taverna");
  }
  {
    const {g,h}=fight(35),ally=g.heroes[1];
    ally.hidden=false;ally.isAI=false;ally.x=h.x+44;ally.y=h.y;
    step(g,155);
    assert(g.abyss.move.x<h.x&&Math.abs(g.abyss.move.x-ally.x)>40);
  }
  // Um golpe por conjuração. Confira tanto o espaço seguro quanto a região anunciada.
  for(const [floor,turn,kind,inside,outside] of [
    [35,1,"undertow",[620,208],[420,215]],
    [35,3,"ink",[658,204],[440,240]],
    [40,1,"chains",[497,214],[620,209]],
    [40,2,"mortar",[660,207],[489,210]],
    [40,4,"scissors",[620,204],[620,244]]
  ]){
    for(const vulnerable of [false,true]){
      const {g,w,h}=fight(floor),s=g.abyss;
      g.enemies=[];s.turn=turn;s.wait=0;s.t=2.25;
      w.Abyss.tick(g,1/60);assert.equal(s.move.kind,kind);
      mirror(g);
      [h.x,h.y]=vulnerable?inside:outside;
      let count=0;h.takeDamage=()=>count++;
      for(let i=0;i<310&&s.move;i++){
        w.Abyss.tick(g,1/60);
        if(s.move?.t<0)assert.equal(count,0);
      }
      assert.equal(count,+vulnerable,kind);
      if(s.pair)assert(s.units[0].x===435&&s.units[1].x===805);
      else assert.equal(s.units[0].uid,0);
    }
  }
  for(const side of [0,1]){
    const {g,w,h}=fight(40),s=g.abyss;s.turn=4;s.t=2.3;s.wait=0;
    w.Abyss.tick(g,1/60);
    const caster=g.enemies[side];g.damageEnemy(caster,Math.ceil(caster.maxHp*.1),h);
    assert(s.move.broken);mirror(g);
  }
  {
    const {g,w,h}=fight(35),s=g.abyss;g.enemies=[];s.turn=1;s.t=2.3;s.wait=0;
    h.x=g.s4.fixture.x;h.y=g.s4.fixture.y;
    assert(w.Vale.interact(g,h,g.input));const before=h.x;
    for(let i=0;i<126;i++)w.Abyss.tick(g,1/60);
    assert.equal(h.x,before);assert(g.s4.rest>0);
  }
  console.log("OK | Cinco golpes · impacto e área segura, sincronização, interrupção por qualquer flanco e proteção da âncora");
  // A ground hit connects only once, and the same warned area can be jumped.
  for(const evade of [false,true]){
    const {g,h}=fight(35);step(g,183);
    h.invuln=0;const before=h.hp;
    if(evade)assert(h.tryJump(g));
    step(g,37);
    assert.equal(h.hp<before,!evade);
  }
  for(const side of [-1,1]){
    const {g,h,finish}=fight(40);step(g,145);
    const a=g.abyss.units;
    assert.equal(g.enemies.length,2);assert(a[0].x<h.x&&a[1].x>h.x);mirror(g);
    const [left,right]=g.enemies;
    assert.equal(g.abyss.move.kind,"salvo");
    g.damageEnemy(left,Math.ceil(left.maxHp*.1),h);assert(g.abyss.move.broken);
    const moves=new Set();
    for(let i=0;i<1480;i++){step(g);if(g.abyss.move)moves.add(g.abyss.move.kind);}
    for(const kind of ["hook","cross","cut","mortar","chains","scissors"])assert(moves.has(kind),kind);
    g.damageEnemy(side===-1?left:right,1e6,h);
    assert(!g.abyss.ended&&!g.stairsOpen);assert.equal(finish.length,0);assert.equal(g.enemies.length,1);
    const saved=reload(g);step(saved,100);
    assert.equal(saved.enemies.length,1);assert(saved.abyss.units.find(u=>!u.hp).down>1);
    step(g,96);assert.equal(g.abyss.move.kind,"salvo");
    assert.equal(a[g.abyss.move.owner].side,-side);assert.equal(g.state,"PLAYING");
    g.damageEnemy(g.enemies[0],1e6,h);victory(g,finish);
  }
  console.log("OK | Andar 40 · dois flancos, interrupção, sete ataques, ambos os sobreviventes e vitória única");
  {
    const {g}=fight(35);g.floorRestartTimer=.01;step(g);
    assert(!g.abyss&&g.floor===35&&!g.stairsOpen);
    const pair=fight(40).g;for(const h of pair.heroes)h.lives=0;
    step(pair);assert.equal(pair.state,"GAME_OVER");assert(!pair.abyss);
    console.log("OK | Abismo · reinício e derrota liberam as duas arenas sem conceder vitória");
  }
}

function relics516(){
  const {w,g}=start(5),I=w.ItemSystem,T=w.Trophies;
  const bosses=["irkBoss","boss","guardBoss","baronBoss","iceBoss","dwarfBoss","krakenBoss","corsairBoss"];
  const gears=Object.values(I.ITEM_CATALOG).filter(T.info);
  assert.equal(gears.length,32);assert.equal(new Set(gears.map(it=>it.icon)).size,32);
  const make=id=>I.createItemInstance(id,1);
  let lastPrice=0,lastPower=0;
  for(const [index,type] of bosses.entries()){
    const f=5*index+5,t=1+(index>>1),b=T.tables.get(type);
    assert.equal(w.SectorSystem.generateFloorConfig(f).zones[0].waves[0][0].type,type);
    assert.equal(b.floor,f);assert.equal(b.tier,t);assert.equal(b.ids.length,3);
    const own=[];
    for(let n=0;n<3;n++){
      const drops=I.rollBossLootFountain(f,type,[],{allowedHeroIds:["kirk"],owned:own});
      const item=drops[0];
      assert.equal(T.info(item),b);
      assert.equal(drops.filter(T.info).length,1);
      assert.equal(drops.filter(it=>it.slot==="tome").length,1);
      assert.equal(drops.filter(it=>it.slot==="skillPoint").length,1);
      assert.equal(item.rarity,"chefe");assert.equal(item.tier,t);
      assert.equal(w.Astral.stars(item),t+1+Number(f%10===0));
      assert(!own.includes(item.templateId));own.push(item.templateId);
      assert(T.origin(item).includes("Andar "+f));assert(I.itemFunctionText(item).includes(b.spell));
      assert(I.canForge(item)&&w.Astral.isIcon(item.icon));
      for(const id of ["kirk","emilia","nayel","dravok","irk","kingdra","noctoris","tyler"])assert(I.canHeroEquipItem(id,item));
      if(item.slot==="armor"){
        const power=I.itemScaledStats(item).maxHp;
        assert(power>lastPower&&item.price>lastPrice);
        lastPower=power;lastPrice=item.price;
      }
    }
    assert(!T.roll(f===40?35:f+5,type,{}));
    assert.equal(T.marks(b.ids.map(make)),1<<index);
    assert(!w.SectorSystem.getTavernStock(t).some(T.info));
    for(let i=0;i<60;i++){
      const it=I.rollEnemyLoot(f,!!(i%2),i%3===0,{dropBonusPct:500}).item;
      assert(!T.info(it));
      if(it)assert.notEqual(I.ITEM_CATALOG[it.templateId].source,"boss");
    }
  }
  for(const [type,f] of [["dhampirBoss",7],["waterDragon",13],["titanBoss",24],["condemnedBoss",21],["condemnedBoss",23],["condemnedBoss",28]]){
    const it=I.rollBossLootFountain(f,type,[],{allowedHeroIds:["emilia"]})[0];
    assert.equal(T.info(it).type,type);assert.equal(it.tier,Math.ceil(f/10));
    assert.equal(it.bossFloor,f);assert(T.origin(it).includes("Andar "+f));
  }
  assert(!I.rollBossLootFountain(40,"corsairEcho",[]).some(T.info));
  console.log("OK | 32 relíquias · oito andares, doze origens, progressão, forja, três peças distintas e exclusão de fontes comuns");
  const h=g.heroes[0],e=g.spawnEnemy("skeleton",180,201);
  h.isAI=false;h.id="kirk";e.maxHp=e.hp=20000;
  const arm=(type,dup=false)=>{
    const b=T.tables.get(type);
    h.equip.armor=make(b.ids[1]);h.equip.orbs=dup?[make(b.ids[0])]:[];
    h.equip.accessories=[];h.recalcStats();
    assert.equal(h.stats.trophies,1<<b.i);
    g.time+=20;
  };
  arm("irkBoss",true);
  assert.equal(T.strike(g,h,e,100,{}),120);
  arm("boss");g.damageEnemy(e,18,h);assert(e.burnTimer>2.5);
  arm("guardBoss");assert.equal(T.guard(g,h,100),65);assert.equal(T.guard(g,h,100),100);
  arm("baronBoss");h.rage=0;T.guard(g,h,100);assert(h.rage>0&&h.rage<=9);
  arm("iceBoss");h.invuln=0;h.shieldOrbs=0;h.stats.dodgePct=0;
  h.takeDamage(5,h.x-20,g,false);assert(h.invuln>1);
  arm("dwarfBoss");e.isElite=true;assert.equal(T.strike(g,h,e,100,{}),118);
  arm("krakenBoss",true);g.damageEnemy(e,12,h);assert(e.weakenTimer>2);
  e.weakenTimer=0;g.damageEnemy(e,12,h);assert.equal(e.weakenTimer,0);
  arm("corsairBoss");h.energy=0;h.elemSpellCd=7;h.artSkillCds=[8,1,4];
  g.damageEnemy(e,12,h);assert.equal(h.energy,12);assert.equal(h.elemSpellCd,5);
  assert.deepEqual(Array.from(h.artSkillCds),[6,0,2]);
  arm("dhampirBoss");e.hp=100;assert.equal(T.strike(g,h,e,100,{}),122);
  arm("waterDragon");h.energy=0;T.guard(g,h,10);assert.equal(h.energy,15);
  arm("titanBoss");e.burnTimer=e.slowTimer=0;g.damageEnemy(e,10,h);assert(e.burnTimer>0&&e.slowTimer>0);
  arm("condemnedBoss");h.hp=10;assert.equal(T.guard(g,h,100),75);
  console.log("OK | Passivas de chefe · doze efeitos, tempos de recarga e proteção contra acúmulo de efeitos iguais");
  for(const online of [false,true]){
    const {g,w}=start(10),scheduled=[];
    w.setTimeout=(cb,t)=>{if(t===2100)scheduled.push(cb);};
    g.coopEnabled=true;g.heroes.forEach((p,i)=>{p.isAI=p.hidden=false;p.onlineSlotIdx=i;});
    if(online)g.onlineRole="host";
    const boss=g.spawnEnemy("boss",700,210);
    boss.duel.change=0;boss.duel.bar=boss.duel.total;g.damageEnemy(boss,1e6,g.heroes[0]);
    const relics=g.lootDrops.filter(d=>w.Trophies.info(d.item));
    assert.equal(relics.length,2);assert.equal(scheduled.length,1);
    assert.deepEqual(Array.from(relics,d=>d.ownerHeroIdx).sort(),[0,1]);
    assert.equal(g.lootDrops.filter(d=>d.item.slot==="tome").length,1);
    assert.equal(g.lootDrops.filter(d=>d.item.slot==="skillPoint").length,1);
    g._collectAllFloorLoot();
    for(const d of relics){
      const h=g.heroes[d.ownerHeroIdx];
      assert([...h.bag,...w.ItemSystem.getEquippedList(h.equip)].some(it=>it.uid===d.item.uid));
    }
    const c=gameContext();assert(c.g.loadSavedRun(JSON.parse(JSON.stringify(g._buildSaveDataObject()))));
    const a=c.g.heroes[0];assert([...a.bag,...c.w.ItemSystem.getEquippedList(a.equip)].some(it=>c.w.Trophies.info(it)?.owner==="Malakor"));
  }
  console.log("OK | Espólios · saque pessoal local e online, tomo e sabedoria únicos, salvamento e retomada");
}

async function loadingScreen5170(){
  const indexHtml=fs.readFileSync("index.html","utf8");
  const swTxt=fs.readFileSync("sw.js","utf8");
  const manifestTxt=fs.readFileSync("manifest.webmanifest","utf8");

  // Helper to read dimensions from VP8X, VP8, or VP8L WebP buffers
  function webpDims(buf){
    assert.equal(buf.slice(0,4).toString("ascii"),"RIFF");
    assert.equal(buf.slice(8,12).toString("ascii"),"WEBP");
    const chunk=buf.slice(12,16).toString("ascii");
    if(chunk==="VP8X") return [buf.readUIntLE(24,3)+1, buf.readUIntLE(27,3)+1];
    if(chunk==="VP8 ") return [buf.readUInt16LE(26)&0x3fff, buf.readUInt16LE(28)&0x3fff];
    if(chunk==="VP8L"){
      const b=buf.readUInt32LE(21);
      return [(b&0x3fff)+1, ((b>>14)&0x3fff)+1];
    }
    throw new Error("Unknown WebP chunk: "+chunk);
  }

  // 1. Exclusive loading WebPs exist, valid RIFF/WEBP, exact dimensions, preloaded & versioned
  for(const [wp,dims] of [
    ["media/loading_scenes.webp",[1024,576]],
    ["media/loading_frames.webp",[512,384]],
    ["media/loading_hero_walk.webp",[512,256]],
  ]){
    assert(fs.existsSync(wp),`${wp} must exist`);
    const buf=fs.readFileSync(wp);
    assert.deepEqual(webpDims(buf),dims,`${wp} dimensions`);
    assert(new RegExp(`rel="preload" as="image" href="${wp.replace(".","\\.")}\\?v=\\d+\\.\\d+\\.\\d+"`).test(indexHtml),`${wp} preloaded in head`);
    assert(new RegExp(`${wp.replace(".","\\.")}\\?v=\\d+\\.\\d+\\.\\d+`).test(swTxt),`${wp} listed in sw.js`);
  }
  assert(/eldoria-pwa-v\d+\.\d+\.\d+/.test(swTxt),"sw.js cache version tag present");
  assert(/"versionCode":\s*\d+,\s*"versionName":\s*"\d+\.\d+\.\d+"/.test(indexHtml),"versionCode / versionName present");
  assert(/"version":\s*"\d+\.\d+\.\d+"/.test(manifestTxt),"manifest version present");

  // 2. Animated loading markup & pre-bundle script appear BEFORE ELDORIA_BUNDLE_START
  const prePos=indexHtml.indexOf('id="eldoria-preloader"');
  const bundlePos=indexHtml.indexOf("/*ELDORIA_BUNDLE_START*/");
  assert(prePos>0&&prePos<bundlePos,"preloader script must run BEFORE ELDORIA_BUNDLE_START");
  for(const marker of [
    'eld-load-scene-0','eld-load-scene-3','eld-load-corner','eld-load-brazier',
    'eld-load-ring-outer','eld-load-ring-inner','eld-load-portal',
    'id="ld-runner"','id="ld-familiar"','id="loading-fx-canvas"',
    'id="ld-skip-btn"','id="ld-retry-btn"','id="ld-reload-btn"',
  ]){
    assert(indexHtml.includes(marker),`loading markup missing ${marker}`);
  }

  // 3. Execute pre-bundle controller in synthetic DOM
  const preMatch=indexHtml.match(/<script id="eldoria-preloader">([\s\S]*?)<\/script>/);
  assert(preMatch,"preloader script tag matched");
  const verBadge={textContent:""};
  const mkNode=()=>{
    const cls=new Set();
    return {
      textContent:"",style:{},hidden:false,width:640,height:360,
      classList:{add:c=>cls.add(c),remove:c=>cls.delete(c),toggle:(c,on)=>on?cls.add(c):cls.delete(c),has:c=>cls.has(c)},
      addEventListener(){},querySelectorAll:()=>[],getContext:()=>new Proxy({},{get:()=>()=>{}}),
    };
  };
  const nodes={
    "loading-overlay":mkNode(),"ld-fill":mkNode(),"ld-runner":mkNode(),"ld-familiar":mkNode(),
    "ld-phase":mkNode(),"ld-pct":mkNode(),"ld-tip":mkNode(),"ld-actions":mkNode(),
    "ld-skip-btn":mkNode(),"ld-retry-btn":mkNode(),"ld-reload-btn":mkNode(),"loading-fx-canvas":mkNode(),
  };
  const preEnv={
    console,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},
    requestAnimationFrame:()=>1,cancelAnimationFrame(){},performance:{now:()=>0},
    matchMedia:()=>({matches:true}),location:{href:"https://christianchas323.github.io/eldoria-velhos-tempos/",reload(){},replace(){}},
    addEventListener(){},removeEventListener(){},
    document:{
      getElementById:id=>nodes[id]||null,
      querySelectorAll:sel=>sel==="[data-build-version]"?[verBadge]:[],
      addEventListener(){},
    },
  };
  preEnv.window=preEnv;
  vm.runInNewContext(preMatch[1],preEnv,{filename:"eldoria-preloader.js"});
  assert(/^v\d+\.\d+\.\d+$/.test(verBadge.textContent),"preloader stamps header version immediately");
  assert(preEnv.EldoriaLoader,"window.EldoriaLoader exposed");
  preEnv.EldoriaLoader.markBundleReady();
  preEnv.EldoriaLoader.setPhase("Teste de progresso",64);
  assert(preEnv.EldoriaLoader.getProgress()>=25,"progress advances on setPhase");
  assert.equal(nodes["ld-phase"].textContent,"Teste de progresso");
  let skipped=false;
  preEnv.EldoriaLoader.enableSkip(()=>skipped=true);
  assert.equal(nodes["ld-skip-btn"].hidden,false,"skip button revealed");
  preEnv.EldoriaLoader.showRecovery("Rede lenta",{onRetry:()=>{}});
  assert.equal(nodes["ld-reload-btn"].hidden,false,"reload button revealed");
  assert.equal(nodes["ld-retry-btn"].hidden,false,"retry button revealed");
  preEnv.EldoriaLoader.finish();
  assert.equal(preEnv.EldoriaLoader.isDone(),true,"finish marks loader done");
  assert.equal(nodes["loading-overlay"].style.display,"none","finish hides overlay");

  // 4. Service Worker split & AbortController timeout checks
  const coreMatch=swTxt.match(/const CORE_ASSETS = \[([\s\S]*?)\];/);
  assert(coreMatch,"sw.js CORE_ASSETS array present");
  const coreEntries=(coreMatch[1].match(/"\.\/[^"]+"/g)||[]);
  assert(coreEntries.length>0&&coreEntries.length<=12,`CORE_ASSETS must stay tiny (got ${coreEntries.length})`);
  assert(swTxt.includes("const MEDIA_ASSETS = ["),"sw.js MEDIA_ASSETS catalog present");
  assert(swTxt.includes("AbortController"),"sw.js uses AbortController timeouts");
  assert(swTxt.includes("Cache-First"),"sw.js uses Cache-First for static media");
  assert(swTxt.includes("Promise.allSettled"),"sw.js install uses resilient Promise.allSettled");

  // 5. Anti-infinite-loading test: hung image + erroring image + delayed Tier-2 hydration + null-safe sheets
  const {g,w}=gameContext();
  // Null-safe sheet builders must NEVER throw
  assert(w.Trinity.sheet(null),"Trinity.sheet(null) safe");
  assert(w.Trinity.sheet({naturalWidth:0}),"Trinity.sheet broken img safe");
  assert(w.Emilia.sheet(null,null,null,null,null),"Emilia.sheet(null) safe");

  let delayedCalls=0;
  w.Image=class MockImg {
    constructor(){this.naturalWidth=128;this.complete=false;this._src="";}
    set src(v){
      this._src=v;
      if(!v)return;
      if(v.includes("hud_frames.webp")) return; // Hangs forever (never fires onload or onerror)!
      if(v.includes("armory_ui.webp")){
        setTimeout(()=>{if(this.onerror)this.onerror(new Error("fail"));},5);
        return;
      }
      if(v.includes("s4_beasts.webp")){
        delayedCalls++;
        setTimeout(()=>{
          if(this.onload)this.onload();
        },140);
        return;
      }
      setTimeout(()=>{
        this.complete=true;
        if(this.onload)this.onload();
      },1);
    }
    get src(){return this._src;}
  };

  let maxPct=0;
  const t0=Date.now();
  await g.loadAssets({
    imgTimeoutMs:40,
    bgTimeoutMs:400,
    maxBootWaitMs:110,
    retryDelayMs:5,
    concurrency:8,
    onProgress:(info)=>{if(info.pct>maxPct)maxPct=info.pct;},
  });
  const elapsed=Date.now()-t0;
  assert.equal(g.loaded,true,"game enters loaded state despite hung/erroring images");
  assert.equal(maxPct,100,"progress reaches 100%");
  assert(elapsed<1200,`boot did not hang (took ${elapsed}ms)`);
  assert(g._failedAssets.includes("hudFrames")||!g.sprites.hudFrames,"hung hudFrames safely skipped");
  assert(!g.sprites.s4Beasts,"slow Tier-2 s4Beasts did not block initial boot");
  // Wait for background streaming to hydrate delayed s4Beasts
  await until(()=>!!g.sprites.s4Beasts,"background hydration attaches delayed s4Beasts");
  assert(delayedCalls>=1,"s4Beasts loaded in background");
  console.log("OK | 5.17.0: tela de carregamento animada (3 WebP, preloader, SW leve com timeout), sheets null-safe e fim do travamento infinito");
}

async function uiAndOnlineOverhaul5180(){
  const indexHtml=fs.readFileSync("index.html","utf8");
  const swTxt=fs.readFileSync("sw.js","utf8");
  const manifestTxt=fs.readFileSync("manifest.webmanifest","utf8");

  function webpDims(buf){
    assert.equal(buf.slice(0,4).toString("ascii"),"RIFF");
    assert.equal(buf.slice(8,12).toString("ascii"),"WEBP");
    const chunk=buf.slice(12,16).toString("ascii");
    if(chunk==="VP8X") return [buf.readUIntLE(24,3)+1, buf.readUIntLE(27,3)+1];
    if(chunk==="VP8 ") return [buf.readUInt16LE(26)&0x3fff, buf.readUInt16LE(28)&0x3fff];
    if(chunk==="VP8L"){
      const b=buf.readUInt32LE(21);
      return [(b&0x3fff)+1, ((b>>14)&0x3fff)+1];
    }
    throw new Error("Unknown WebP chunk: "+chunk);
  }

  // 1. New v5.18.0 WebPs exist, valid RIFF/WEBP, exact dimensions, registered & versioned
  for(const [wp,dims] of [
    ["media/ui_chrome.webp",[512,384]],
    ["media/online_banners.webp",[1024,576]],
    ["media/title_plates.webp",[1024,512]],
  ]){
    assert(fs.existsSync(wp),`${wp} must exist`);
    const buf=fs.readFileSync(wp);
    assert.deepEqual(webpDims(buf),dims,`${wp} dimensions`);
    assert(new RegExp(`${wp.replace(".","\\.")}\\?v=\\d+\\.\\d+\\.\\d+`).test(indexHtml),`${wp} referenced in index.html`);
    assert(new RegExp(`${wp.replace(".","\\.")}\\?v=\\d+\\.\\d+\\.\\d+`).test(swTxt),`${wp} listed in sw.js`);
  }
  const coreMatch=swTxt.match(/const CORE_ASSETS = \[([\s\S]*?)\];/);
  assert(coreMatch,"sw.js CORE_ASSETS present");
  const coreN=(coreMatch[1].match(/"\.\/[^"]+"/g)||[]).length;
  assert(coreN<=12,`CORE_ASSETS must remain <=12 (got ${coreN})`);
  assert(/eldoria-pwa-v\d+\.\d+\.\d+/.test(swTxt),"sw.js cache version tag present");
  assert(/"versionCode":\s*\d+,\s*"versionName":\s*"\d+\.\d+\.\d+"/.test(indexHtml),"versionCode / versionName present");
  assert(/"version":\s*"\d+\.\d+\.\d+"/.test(manifestTxt),"manifest version present");

  // 2. Header, stage frame, corner filigree, transition curtain & modal shell CSS/markup
  for(const marker of [
    'eld-header','eld-ui-ico','ico-crest','ico-online','ico-minigames','ico-records',
    'eld-stage-frame','eld-stage-corner','id="stage-transition"',
    'eld-modal-shell','eld-pane-enter','eld-online-hero','eld-online-lobby','eld-online-board',
    'eld-hero-card','eld-hero-av','eld-tab-rail','id="btn-online-lbl"',
  ]){
    assert(indexHtml.includes(marker),`missing v5.18.0 UI marker: ${marker}`);
  }
  assert(/rel="preload" as="image" href="media\/ui_chrome\.webp\?v=\d+\.\d+\.\d+"/.test(indexHtml),"ui_chrome.webp preloaded");

  // 3. Context-aware _updateHeaderButtons() hides combat buttons on TITLE and unhides on PLAYING
  const ctx=start(),{g,w,modal}=ctx;
  assert(w.ELDORIA_ASSETS.uiChrome&&w.ELDORIA_ASSETS.onlineBanners&&w.ELDORIA_ASSETS.titlePlates,"assets registered in ELDORIA_ASSETS");
  const fakeBtns={};
  for(const bid of ["btn-equip","btn-skills","btn-map","btn-pause","btn-minigames","btn-tavern","btn-city"]){
    const cls=new Set();
    fakeBtns[bid]={classList:{toggle:(c,on)=>on?cls.add(c):cls.delete(c),has:c=>cls.has(c)},textContent:""};
  }
  const origGetEl=w.document.getElementById;
  w.document.getElementById=(id)=>fakeBtns[id]||origGetEl(id);
  g._setState("TITLE");
  for(const bid of ["btn-equip","btn-skills","btn-map","btn-pause"]){
    assert(fakeBtns[bid].classList.has("hidden"),`${bid} must be hidden on TITLE`);
  }
  assert(!fakeBtns["btn-minigames"].classList.has("hidden"),"btn-minigames visible on TITLE");
  g._setState("PLAYING");
  for(const bid of ["btn-equip","btn-skills","btn-map","btn-pause"]){
    assert(!fakeBtns[bid].classList.has("hidden"),`${bid} must be visible on PLAYING`);
  }
  w.document.getElementById=origGetEl;

  // 4. _renderTitle(mockCtx) with titlePlates & uiChrome, "4 Setores" copy & hitboxes intact
  const grad={addColorStop(){}};
  const rects=[];
  const mockCtx=new Proxy({fillStyle:"",strokeStyle:"",font:"",textAlign:"",textBaseline:"",lineWidth:1,globalAlpha:1,shadowColor:"",shadowBlur:0},{
    get(target,prop){
      if(prop in target)return target[prop];
      if(prop==="createLinearGradient"||prop==="createRadialGradient")return ()=>grad;
      if(prop==="measureText")return (s)=>({width:String(s).length*4.5});
      if(prop==="fillRect")return (x,y,rw,rh)=>rects.push({x,y,w:rw,h:rh});
      return ()=>{};
    },
    set(target,prop,val){target[prop]=val;return true;}
  });
  const titleBtns=g._getTitleButtons();
  assert(titleBtns[0].sub.includes("4 Setores"),"JOGAR button subtitle updated to 4 Setores");
  g.sprites={...(g.sprites||{}),titlePlates:{},uiChrome:{},hudFrames:{}};
  g._setState("TITLE");
  g.titleHoverIdx=1;
  g._renderTitle(mockCtx);
  // Check top bar click hitboxes remain responsive
  g._handleCanvasClick(50,14);assert.equal(g.modals.openType,"records","RECORDES hitbox intact");g.modals.close();
  g._handleCanvasClick(280,14);assert.equal(g.modals.openType,"minigames","MINIGAMES hitbox intact");
  assert(modal.innerHTML.includes("eld-hero-av"),"Minigames renders framed hero avatars");
  assert(modal.innerHTML.includes("eld-pane-enter"),"Minigames wraps pane with transition");
  g.modals.close();

  // 5. _renderHUD(mockCtx) in Offline + simulated Online mode with teammates & intact Boss HP bounds
  g._setState("PLAYING");
  g.onlineRole="host";
  g.netCoop.roomCode="ELD123";
  g.netCoop.players=[{slotIdx:0,isHost:true,name:"Host",heroId:"dravok"},{slotIdx:1,isHost:false,name:"Amigo",heroId:"kirk"}];
  if(g.heroes[1]){g.heroes[1].onlineSlotIdx=1;g.heroes[1].isAI=false;g.heroes[1].playerName="Amigo";}
  g.comboCount=14;g.comboTimer=2.8;g.comboPopTimer=0.15;
  g.enemies=[{alive:true,type:"iceBoss",x:200,y:g.heroes[0].y,hp:120,maxHp:200,def:{isBoss:true,name:"Chefe Teste"},duel:{bar:1,total:3,open:1}}];
  rects.length=0;
  g._renderHUD(mockCtx,0);
  const bossPanels=rects.filter(r=>r.x===236&&r.w===236&&r.h===22);
  assert(bossPanels.length>=1&&bossPanels.every(r=>r.y+r.h<=239),"boss HP panel remains cleanly at y=215 above dock");

  // 6. Redesigned _renderMultiplayer(): guild banner, hero portrait cards, transition classes & Host/Guest lobbies
  g.onlineRole="offline";
  g.modals.open("multiplayer",{tab:"rooms"});
  assert(modal.innerHTML.includes("is-entering"),"fresh modal open applies is-entering transition");
  assert(modal.innerHTML.includes("eld-online-hero"),"Online modal renders illustrated guild banner hero");
  assert(modal.innerHTML.includes("eld-hero-card"),"Online modal renders framed hero portrait cards");
  assert(modal.innerHTML.includes("eld-hero-av"),"Online modal renders portrait avatar overlays");
  assert(modal.innerHTML.includes("eld-tab-rail"),"Online modal renders segmented guild tab rail");
  assert(modal.innerHTML.includes("eld-pane-enter"),"Online modal pane has smooth enter transition");
  assert(modal.innerHTML.includes("Vença o andar 20"),"Online unlock hint preserved");
  // Same-modal re-render must NOT replay is-entering flash
  g.modals.render();
  assert(!modal.innerHTML.includes("is-entering"),"same-modal re-render omits is-entering");
  // Host & Guest lobby warroom banners
  g.netCoop.role="host";g.netCoop.status="lobby";g.netCoop.roomCode="TEST99";
  g.netCoop.players=[{peerId:"p1",slotIdx:0,name:"Host",heroId:"dravok",isHost:true,p2p:true},{peerId:"p2",slotIdx:1,name:"Convidado",heroId:"kirk",isHost:false,p2p:false,pingMs:40}];
  g.modals.render();
  assert(modal.innerHTML.includes("eld-online-lobby"),"Host lobby uses warroom banner");
  assert(modal.innerHTML.includes("eld-hero-av"),"Host lobby displays player hero portraits");
  g.netCoop.role="guest";
  g.modals.render();
  assert(modal.innerHTML.includes("eld-online-lobby"),"Guest lobby uses warroom banner");
  g.netCoop.role="offline";
  g.netCoop?.stopDiscovery?.();
  g.modals.close();
  console.log("OK | 5.18.0: visual principal, placas/ícones exclusivos, header contextual, HUD online, Salão da Guilda com retratos e transições fluidas");
}

async function mobileAppAndGithubOta5190(){
  const crypto=require("node:crypto");
  const indexHtml=fs.readFileSync("index.html","utf8");
  const swTxt=fs.readFileSync("sw.js","utf8");
  const manifestTxt=fs.readFileSync("manifest.webmanifest","utf8");
  const manifest=JSON.parse(manifestTxt);
  const updateTxt=fs.readFileSync("app_update.json","utf8");
  const updateObj=JSON.parse(updateTxt);
  const javaTxt=fs.readFileSync("android_app/src/com/eldoria/velhostempos/MainActivity.java","utf8");

  // 1. New PNG icons exist, valid PNG signature, exact dimensions
  for(const [fn,dims] of [
    ["icon-512.png",[512,512]],
    ["icon-192.png",[192,192]],
    ["icon-maskable-512.png",[512,512]],
    ["apple-touch-icon.png",[180,180]],
  ]){
    assert(fs.existsSync(fn),`${fn} must exist`);
    const buf=fs.readFileSync(fn);
    assert.deepEqual([...buf.slice(0,4)],[0x89,0x50,0x4e,0x47],`${fn} PNG signature`);
    assert.deepEqual([buf.readUInt32BE(16),buf.readUInt32BE(20)],dims,`${fn} dimensions`);
  }

  // 2. Zero Google Drive URLs, GitHub-linked ELDORIA_BUILD & PUBLIC_APK_URL, slim <head> icons
  const ctx=start(),{g,w,modal}=ctx;
  const curCode=w.ELDORIA_BUILD.versionCode, curVer=w.ELDORIA_BUILD.versionName;
  assert(!indexHtml.includes("drive.google.com"),"no drive.google.com left in index.html");
  assert(!indexHtml.includes("drive.usercontent.google.com"),"no drive.usercontent.google.com left in index.html");
  assert(new RegExp(`"versionCode":\\s*${curCode},\\s*"versionName":\\s*"${curVer.replaceAll(".","\\.")}"`).test(indexHtml),"ELDORIA_BUILD matches current version");
  assert(indexHtml.includes("ChristianChas323/eldoria-velhos-tempos"),"GitHub repo linked in index.html");
  assert(indexHtml.includes("releases/latest/download/Eldoria_Velhos_Tempos.apk"),"GitHub Release APK linked");
  const headSlice=indexHtml.slice(0,indexHtml.indexOf("</head>"));
  assert(!headSlice.includes("data:image/png;base64,"),"inline base64 icon bloat removed from <head>");
  assert(headSlice.includes(`./icon-192.png?v=${curVer}`),"head links new icon-192.png");
  assert(headSlice.includes(`./apple-touch-icon.png?v=${curVer}`),"head links new apple-touch-icon.png");
  assert(!indexHtml.includes('id="install-help"'),"old install-help dialog removed");

  // 3. app_update.json matches current ELDORIA_BUILD & spot-checked SHA-256 hashes match disk
  assert.equal(updateObj.versionCode,curCode,"app_update.json versionCode");
  assert.equal(updateObj.versionName,curVer,"app_update.json versionName");
  assert(updateObj.totalFiles>=60,"app_update.json tracks full runtime file set");
  for(const rel of ["index.html","manifest.webmanifest","icon-512.png","media/ui_chrome.webp"]){
    const entry=updateObj.files[rel];
    assert(entry&&entry.sha256&&entry.sha256.length===64,`app_update.json hash present for ${rel}`);
    const got=crypto.createHash("sha256").update(fs.readFileSync(rel)).digest("hex");
    assert.equal(got,entry.sha256,`app_update.json SHA-256 mismatch for ${rel}`);
  }

  // 4. manifest.webmanifest & sw.js upgraded cleanly
  assert.equal(manifest.version,curVer,"manifest version matches ELDORIA_BUILD");
  assert(Array.isArray(manifest.display_override)&&manifest.display_override.includes("fullscreen"),"manifest display_override present");
  assert(Array.isArray(manifest.shortcuts)&&manifest.shortcuts.length>=2,"manifest shortcuts present");
  assert(manifest.icons.every(ic=>ic.src.includes(`?v=${curVer}`)),"manifest icons versioned");
  assert(swTxt.includes(`eldoria-pwa-v${curVer}`),"sw.js cache version matches");
  assert(swTxt.includes("SKIP_WAITING")&&swTxt.includes("CLEAR_CACHES"),"sw.js message handlers present");
  assert(swTxt.includes("app_update\\.json"),"sw.js bypasses cache for app_update.json");
  const coreMatch=swTxt.match(/const CORE_ASSETS = \[([\s\S]*?)\];/);
  assert(coreMatch,"sw.js CORE_ASSETS present");
  const coreN=(coreMatch[1].match(/"\.\/[^"]+"/g)||[]).length;
  assert(coreN<=12,`CORE_ASSETS must remain <=12 (got ${coreN})`);

  // 5. Android MainActivity.java GitHub delta OTA integrity
  assert(!javaTxt.includes("drive.google.com")&&!javaTxt.includes("drive.usercontent.google.com"),"no Google Drive URLs in MainActivity.java");
  assert(javaTxt.includes("christianchas323.github.io/eldoria-velhos-tempos/"),"MainActivity uses GitHub Pages base");
  assert(javaTxt.includes("raw.githubusercontent.com/ChristianChas323/eldoria-velhos-tempos/main/"),"MainActivity uses Raw GitHub fallback");
  assert(javaTxt.includes("app_update.json")&&javaTxt.includes("manifest.webmanifest"),"MainActivity checks app_update.json with manifest fallback");
  assert(javaTxt.includes("SHA-256"),"MainActivity verifies SHA-256");
  assert(javaTxt.includes("setPreferredOrientation"),"MainActivity exposes setPreferredOrientation");
  assert(fs.existsSync(".github/workflows/android-release.yml"),"Android release workflow present");

  // 6. Runtime UI checks: App Hub modal, Settings controls, padOpacity, dynamic NetCoop share text
  g.modals.open("app");
  assert(modal.innerHTML.includes(`./icon-192.png?v=${curVer}`),"App Hub renders new icon");
  assert(modal.innerHTML.includes("releases/latest/download/Eldoria_Velhos_Tempos.apk"),"App Hub links GitHub APK download");
  assert(modal.innerHTML.includes("Chrome / Edge / PC")&&modal.innerHTML.includes("iPhone / iPad"),"App Hub includes PWA & iOS guides");
  assert(modal.innerHTML.includes('data-ui-act="mp-check-ota"'),"App Hub exposes GitHub update check button");
  g.modals.open("settings");
  assert(modal.innerHTML.includes("padOpacity"),"Settings exposes padOpacity");
  assert(modal.innerHTML.includes("lockLandscape"),"Settings exposes lockLandscape");
  assert(modal.innerHTML.includes('data-ui-act="open-app-hub"'),"Settings exposes Central do App button");
  g.modals.close();

  const shareTxt=g.netCoop.getShareText();
  assert(shareTxt.includes(curVer),"NetCoop.getShareText() emits dynamic version");

  const shellCls=new Set();
  const origGetEl=w.document.getElementById;
  w.document.getElementById=(id)=>id==="game-shell"?{classList:{toggle:(c,on)=>on?shellCls.add(c):shellCls.delete(c)}}:origGetEl(id);
  w.EldoriaSettings.set("padOpacity","light");
  w.EldoriaSettings.applyToGame(g);
  assert(shellCls.has("pad-opacity-light"),"padOpacity=light toggles .pad-opacity-light");
  w.EldoriaSettings.set("padOpacity","full");
  w.EldoriaSettings.applyToGame(g);
  assert(!shellCls.has("pad-opacity-light"),"padOpacity=full removes .pad-opacity-light");
  w.document.getElementById=origGetEl;

  // 7. Real __eldoriaCheckWebUpdate detects newer app_update.json (9.99.0) & calls __eldoriaOtaReady
  const fnStart=indexHtml.indexOf("let lastWebCheckAt = 0;");
  const fnEnd=indexHtml.indexOf("if (otaApplyBtn) {");
  assert(fnStart>0&&fnEnd>fnStart,"located __eldoriaCheckWebUpdate block");
  const readyCalls=[];
  const updEnv={
    ELDORIA_BUILD:{versionCode:curCode,versionName:curVer},
    location:{protocol:"https:"},
    document:{querySelector:sel=>sel==='link[rel="manifest"]'?{}:null},
    navigator:{},
    AbortController:undefined,
    setTimeout,clearTimeout,Date,Math,String,parseInt,Promise,
    fetch:async()=>({ok:true,json:async()=>({versionCode:curCode+1,versionName:"9.99.0",notes:"Teste GitHub OTA"})}),
    __eldoriaOtaStatus:()=>{},
    __eldoriaOtaReady:(v,n,auto)=>readyCalls.push({v,n,auto}),
  };
  updEnv.window=updEnv;
  vm.runInNewContext(indexHtml.slice(fnStart,fnEnd),updEnv,{filename:"web-update-check.js"});
  const res=await updEnv.__eldoriaCheckWebUpdate(true);
  assert.equal(res.status,"update","__eldoriaCheckWebUpdate reports update");
  assert.equal(res.versionName,"9.99.0","detected 9.99.0");
  assert.equal(readyCalls.length,1,"__eldoriaOtaReady called once");
  assert.equal(readyCalls[0].v,"9.99.0","__eldoriaOtaReady received 9.99.0");
  assert.equal(readyCalls[0].auto,true,"autoApply enabled safely");

  g.netCoop?.stopDiscovery?.();
  console.log("OK | 5.19.0: novo ícone (4 PNGs), App Android + OTA delta GitHub, manifest/SW, Central do App, controles mobile e detecção automática");
}

async function attributeScaling5210(){
  const ctx=start(),{g,w,modal}=ctx;
  const SS=w.StatScaling, I=w.ItemSystem, A=w.Arsenal, S=w.SkillSystem;
  assert(SS&&typeof SS.applyBarriers==="function","StatScaling exposed");

  // 1. Unit-test piecewise barriers (1x -> 2x -> 4x -> 8x -> 16x -> cap)
  const b0=SS.applyBarriers(20,25,10,60);
  assert.equal(b0.effective,20);assert.equal(b0.tier,0);assert.equal(b0.cost,1);assert.equal(b0.capped,false);
  const b1=SS.applyBarriers(35,25,10,60); // +10 raw at 2x = +5 eff -> 30
  assert.equal(b1.effective,30);assert.equal(b1.tier,1);assert.equal(b1.cost,2);
  const b2=SS.applyBarriers(65,25,10,60); // 20 raw -> +10 (B1,35), 20 raw -> +5 (B2,40)
  assert.equal(b2.effective,40);assert.equal(b2.tier,2);assert.equal(b2.cost,4);
  const b3=SS.applyBarriers(125,25,10,60); // +40 B2 -> 45, +40 B3 -> 50
  assert.equal(b3.effective,50);assert.equal(b3.tier,3);assert.equal(b3.cost,8);
  const b4=SS.applyBarriers(245,25,10,60); // +40 B3 -> 55, +80 B4 -> 60
  assert.equal(b4.effective,60);assert.equal(b4.tier,4);
  const bCap=SS.applyBarriers(500,25,10,60);
  assert.equal(bCap.effective,60);assert.equal(bCap.capped,true);
  // Strict monotonicity before cap
  let prevEff=0;
  for(const raw of [10,25,35,45,65,85,125,165,245]){
    const r=SS.applyBarriers(raw,25,10,60).effective;
    assert(r>prevEff,`expected ${raw} -> ${r} > ${prevEff}`);
    prevEff=r;
  }

  // 2. All 10 barrier attributes grow past old hard caps with escalating cost
  const mkHero=(id="kirk")=>{
    const h=new w.Hero(id,160,200,false);
    h.equip=I.createEmptyEquipment(id);h.bag=[];h.skills.unlocked=[];h.recalcStats();
    return h;
  };
  const hBar=mkHero("kirk");
  const acc=I.createItemInstance("acc_anel_rubi");
  acc.stats={heavyDmgPct:55,executeDmgPct:55,comboDmgPct:50,elemPowerPct:100,fireBonus:80,backstabPct:260,dragonChargeMult:0.9,dropBonusPct:85,xpBonusPct:45,goldBonus:15};
  hBar.equip.accessories[0]=acc;hBar.recalcStats();
  assert(hBar.stats.heavyDmgPct>25&&hBar.stats.heavyDmgPct<=60,"heavyDmgPct barrier");
  assert(hBar.stats.executeDmgPct>25&&hBar.stats.executeDmgPct<=60,"executeDmgPct barrier");
  assert(hBar.stats.comboDmgPct>20&&hBar.stats.comboDmgPct<=55,"comboDmgPct barrier");
  assert(hBar.stats.elemPowerPct>60&&hBar.stats.elemPowerPct<=115,"elemPowerPct barrier");
  assert(hBar.stats.fireBonus>40&&hBar.stats.fireBonus<=80,"fireBonus barrier");
  assert(hBar.stats.backstabMult>3.4&&hBar.stats.backstabMult<=4.8,"backstabMult barrier");
  assert(hBar.stats.dragonChargeMult>1.5&&hBar.stats.dragonChargeMult<=2.0,"dragonChargeMult barrier");
  assert(hBar.stats.dropBonusPct>45&&hBar.stats.dropBonusPct<=100,"dropBonusPct barrier");
  assert(hBar.stats.xpBonusPct>15&&hBar.stats.xpBonusPct<=45,"xpBonusPct barrier");
  assert(hBar.stats.goldBonus>5&&hBar.stats.goldBonus<=15&&Number.isInteger(hBar.stats.goldBonus),"goldBonus integer barrier");
  assert(Object.keys(hBar.stats.barriers).length===10,"all 10 barriers recorded");

  // 3. All 8 overflow compensation attributes stay capped while granting complementary rewards
  const hBase=mkHero("kirk");
  const hOv=mkHero("kirk");
  const ovItem=I.createItemInstance("acc_anel_rubi");
  ovItem.stats={armorPct:260,critChance:60,dodgePct:35,elemResistPct:50,parryWindowBonus:0.28,cdReductionPct:45,manaCostRedPct:40,stealthBonus:4.0};
  hOv.equip.accessories[0]=ovItem;hOv.recalcStats();
  assert.equal(hOv.stats.armorPct,55);assert(hOv.stats.armorLife>=30,"armorLife >= 30");
  assert.equal(hOv.stats.critChance,40);assert(hOv.stats.critDmgBonusPct>25,"critDmgBonusPct > 25");
  assert.equal(hOv.stats.dodgePct,25);assert(hOv.stats.dodgeSpeed>=22&&hOv.stats.dodgeCombo>=8,"dodgeSpeed/Combo");
  assert.equal(hOv.stats.elemResistPct,40);assert(hOv.stats.elemResLife>=25&&hOv.stats.elemResPower>=6,"elemResLife/Power");
  assert.equal(hOv.stats.parryWindowBonus,0.18);assert(hOv.stats.parryLife>=25&&hOv.stats.parryAtk>=8,"parryLife/Atk");
  assert.equal(hOv.stats.cdReductionPct,35);assert(hOv.stats.cdrRegen>=1.5&&hOv.stats.cdrPower>=7.5,"cdrRegen/Power");
  assert.equal(hOv.stats.manaCostRedPct,30);assert(hOv.stats.manaRedPool>=30&&hOv.stats.manaRedRegen>=1.2,"manaRedPool/Regen");
  assert.equal(hOv.stats.stealthBonus,3);assert(hOv.stats.stealthSpeed>=8&&hOv.stats.stealthBackstab>=0.15&&hOv.stats.stealthAtk>=2,"stealthSpeed/Backstab/Atk");
  assert(hOv.stats.maxHp>hBase.stats.maxHp,"overflow boosts maxHp");
  assert(hOv.stats.speed>hBase.stats.speed,"overflow boosts speed");
  assert(hOv.stats.maxMana>hBase.stats.maxMana,"overflow boosts maxMana");
  assert(Object.keys(hOv.stats.overflow).length===8,"all 8 overflows recorded");

  // 4. Combat verification: excess Crit Chance boosts actual crit damage (>1.45x), elemMult breaks 1.85x with barrier
  const foe=g.spawnEnemy("skeleton",260,200);foe.hp=foe.maxHp=10000;
  hOv.stats.critChance=100;hOv.stats.critDmgBonusPct=40;hOv.assassin=0;hOv.stats.orbPower=0;
  const origRand=Math.random;Math.random=()=>0.01;
  g.damageEnemy(foe,100,hOv,{});
  const dealtCrit=10000-foe.hp;
  Math.random=origRand;
  assert(dealtCrit>170,`expected boosted crit damage >170 (1.85x minus armor), got ${dealtCrit}`);
  const elemScaled=SS.applyElemMultBarrier(2.6);
  assert(elemScaled>1.85&&elemScaled<=2.35,`elemMult barrier expected (1.85..2.35], got ${elemScaled}`);

  // 5. UI verification: Arsenal.header, Arsenal.warn, Arsenal.diffGrid, SkillSystem.advice, Codex -> Atributos
  g.heroes=[hOv];g.activeIdx=0;
  g.modals.open("equip");g.modals.equipHeroIdx=0;g.modals.render();
  assert(modal.innerHTML.includes("ar-ov-strip"),"Arsenal.header renders overflow/barrier strip");
  assert(modal.innerHTML.includes("Dano Crít.")||modal.innerHTML.includes("% · +"),"Arsenal.header displays Crit Damage");
  const warnTxt=A.warn(hOv,ovItem).join(" ");
  assert(warnTxt.includes("Dano Crítico")&&warnTxt.includes("Velocidade"),"Arsenal.warn describes overflow compensations");
  const warnBar=A.warn(hBar,acc).join(" ");
  assert(warnBar.includes("Barreira"),"Arsenal.warn describes progressive barrier");
  const hCritTest=mkHero("nayel");
  const c1=I.createItemInstance("acc_anel_rubi");c1.stats={critChance:45};
  const c2=I.createItemInstance("acc_anel_rubi");c2.templateId="acc_anel_extra";c2.stats={critChance:60};
  hCritTest.equip.accessories[0]=c1;hCritTest.recalcStats();
  const plan=A.preview(hCritTest,[c2],{mode:"offense"});
  const diffHtml=A.diffGrid(plan,hCritTest);
  assert(diffHtml.includes("Dano crítico"),"Arsenal.diffGrid highlights Dano crítico gain past 40%");
  const adv=S.advice(hOv,S.NODE_BY_ID["c_precisao"]);
  assert(adv.includes("Crítico no limite")&&adv.includes("Dano Crítico"),"SkillSystem.advice reports crit overflow");
  g.modals.open("codex");g.modals.codexTab="attributes";g.modals.render();
  assert(modal.innerHTML.includes("3 de vida máxima"),"Codex preserves Armor overflow copy");
  assert(modal.innerHTML.includes("Barreiras progressivas")&&modal.innerHTML.includes("Compensação de excedente"),"Codex documents both v5.21.0 systems");
  g.modals.close();

  console.log("OK | 5.21.0: barreiras progressivas (10 atributos, 2×/4×/8×/16×), compensação de excedentes (8 atributos), combate, Armaria, talentos e Codex");
}


function kingdra520(){
  const {w,g,h,key,step,spawn}=arena460("kingdra"),K=w.Kingdra;
  const sw=fs.readFileSync("sw.js","utf8"),ota=JSON.parse(fs.readFileSync("app_update.json","utf8"));
  const sprites={kingdraPoses:{},kingdraFaces:{},kirk:{},kingdra:{}};
  const calls=[],n=()=>K.frame(h,g.time,w.SoulArts.pose(h));
  g.ctx.drawImage=(...a)=>calls.push(a);
  const paint=()=>{
    calls.length=0;
    h.draw(g.ctx,0,sprites,g.time,true,false);
    return calls.filter(a=>a[0]===sprites.kingdraPoses);
  };
  for(const id of ["kingdraPoses","kingdraFaces"]){
    const url=w.ELDORIA_ASSETS[id],path=url.split("?")[0];
    assert(sw.includes("./"+url));assert.equal(fs.statSync(path).size,ota.files[path].size);
    const bytes=fs.readFileSync(path);
    assert.equal(bytes.toString("ascii",8,12),"WEBP");
    assert.equal(require("node:crypto").createHash("sha256").update(bytes).digest("hex"),ota.files[path].sha256);
  }
  g.currentZoneIdx=g.zones.length;
  g.dhampirSpawnTimer=g.dhampiraSpawnTimer=100;
  const advance=count=>step(count,1/60);
  key("KeyD");const walk=new Set();
  for(let j=0;j<47;j++){advance(1);walk.add(n());}
  assert.deepEqual([...walk].sort(),[0,1,2,3,4,5,6,7]);
  key("KeyD",false);advance(3);
  const stop=[h.x,h.y,h.hp,h.energy,g.heroes.length,g.enemies.length,g.gold];
  const frames=new Set(),heroP=new Set();
  for(let j=0;j<1340;j++){
    advance(1);
    const idle=K.rest(h);
    if(j<290)assert(!idle);
    if(!idle)continue;
    const f=n();frames.add(f);
    const painted=paint();
    assert.equal(h.displayFrame,f);
    assert(painted.length>=1&&painted.length<=2);
    for(const [,x,y,w,h] of painted)assert(x>=0&&x+w<=1536&&y>=0&&y+h<=1920);
    if(f>=48&&f<=53){
      assert.equal(painted.length,2);
      assert(painted.every(a=>a[3]===96&&a[7]===K.size/2));
    }
    if([46,53,57,62,79].includes(f)&&!heroP.has(f)){
      heroP.add(f);
      const guest=gameContext().g;
      guest.onlineRole="guest";guest.netCoop.mySlotIdx=0;
      guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
      const p=guest.heroes[0];
      assert.equal(K.frame(p,g.time,null),f,"repouso do convidado "+f);
      const before=p.gelIdle;K.guest(p,.016);assert(p.gelIdle>before);
    }
  }
  for(let j=32;j<64;j++)assert(frames.has(j),"repouso "+j);
  assert.equal(heroP.size,5);
  assert.deepEqual([h.x,h.y,h.hp,h.energy,g.heroes.length,g.enemies.length,g.gold],stop);
  assert(!K.rest(h));
  console.log("OK | Kingdra · oito passadas, poça, disputa entre metades, fusão, sincronização e nenhuma entidade ou recompensa extra");
  h.gelIdle=h.still=15;
  key("KeyA");advance(1);assert(!K.rest(h)&&n()<8);key("KeyA",false);advance(1);
  assert.equal(h.gelIdle,0);
  h.gelIdle=h.still=8;
  const enemy=spawn(46);
  advance(1);assert(!K.rest(h));assert.equal(h.gelIdle,0);
  for(let j=1;j<=4;j++){
    Object.assign(h,{x:enemy.x-46,y:enemy.y,facing:1,attackCooldown:0,gelIdle:16,still:16});
    assert(h.tryAttack(g));assert.equal(h.basicStrike.step,j);
    assert.equal(h.stateTimer,j===4 ? .34 : .26);
    const strikes=new Set(),hp=enemy.hp;
    for(let i=0;i<26;i++){
      assert(!K.rest(h));
      strikes.add(n());
      if(i===4){
        const p=gameContext().g;
        p.onlineRole="guest";p.netCoop.mySlotIdx=0;
        p.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
        const clone=p.heroes[0];
        assert.equal(K.frame(clone,g.time,w.SoulArts.pose(clone)),n());
      }
      advance(1);
    }
    for(let f=0;f<4;f++)assert(strikes.has(16+(j-1)*4+f),"golpe "+j+" pose "+f);
    assert(enemy.hp<hp);
  }
  assert(enemy.slowTimer>0);
  console.log("OK | Kingdra · quatro sequências de ataque, interrupção imediata, duração, dano e lentidão do combo");
  h.state="idle";h.lightSwing=h.comboPose=0;h.gelIdle=15;
  for(const k of ["emoteTimer","hitFlash","downed","curseHalfBody","curseHeadless","hidingInAlcove","z","dopplerMorphTimer","mimicTimer"]){
    h[k]=1;assert(!K.rest(h),k);h[k]=0;
  }
  h.mimicId="kirk";h.mimicTimer=9;
  assert.equal(paint().length,0);assert(calls.some(a=>a[0]===sprites.kirk));
  h.mimicTimer=0;h.mimicId=null;h.dopplerMorphType="skeleton";h.dopplerMorphTimer=4;
  const monster={};sprites[w.ENEMY_DEFS.skeleton.sheet]=monster;
  assert.equal(paint().length,0);assert(calls.some(a=>a[0]===monster));
  h.dopplerMorphTimer=0;h.dopplerMorphType=null;
  g.loadFloor(2);assert(!K.rest(h));
  const mouths=new Set();
  for(let i=0;i<4;i++){
    K.portrait(g.ctx,sprites,i,0,0,40,40);mouths.add(calls.at(-1)[1]);
  }
  assert.equal(mouths.size,4);
  console.log("OK | Kingdra · retratos, pausas, troca de andar, imitação de aliado e forma de criatura");
}


async function mapAndRoomFixes5220(){
  // 1. Eldoria Impostor: 8/8 rooms & 8/8 tasks reachable, bots leave council, door lock ejection & meeting anchor reset
  {
    const {g,w}=start(1);
    const Imp=w.EldoriaImpostor, M=Imp.MAP;
    assert(M&&M.ROOMS.length===8&&M.TASK_DEFS.length===8,"EldoriaImpostor.MAP exposed");
    const imp=new Imp(g,{mode:"offline",heroId:"thalion"});
    imp.phase="PLAY";
    const STEP=4, gw=Math.ceil(1200/STEP), gh=Math.ceil(760/STEP), vis=new Uint8Array(gw*gh);
    const p0=imp.players[0];
    assert(M.pointWalkable(p0.x,p0.y,imp.doors),"Impostor spawn walkable");
    const sx=Math.round(p0.x/STEP), sy=Math.round(p0.y/STEP);
    const q=[[sx,sy]]; vis[sy*gw+sx]=1;
    for(let qi=0;qi<q.length;qi++){
      const [cx,cy]=q[qi];
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=cx+dx, ny=cy+dy;
        if(nx<0||nx>=gw||ny<0||ny>=gh)continue;
        const idx=ny*gw+nx;
        if(vis[idx])continue;
        if(M.pointWalkable(nx*STEP,ny*STEP,imp.doors)){vis[idx]=1;q.push([nx,ny]);}
      }
    }
    for(const r of M.ROOMS){
      let any=false;
      for(let gy=Math.ceil(r.y/STEP);gy<=Math.floor((r.y+r.h)/STEP)&&!any;gy++)
        for(let gx=Math.ceil(r.x/STEP);gx<=Math.floor((r.x+r.w)/STEP)&&!any;gx++)
          if(vis[gy*gw+gx])any=true;
      assert(any,`Impostor room unreachable: ${r.id}`);
    }
    for(const t of M.TASK_DEFS){
      let best=1e9;
      for(let gy=0;gy<gh;gy++)for(let gx=0;gx<gw;gx++)
        if(vis[gy*gw+gx]){const d=Math.hypot(gx*STEP-t.x,gy*STEP-t.y);if(d<best)best=d;}
      assert(best<52,`Impostor task unreachable: ${t.id} (dist=${best.toFixed(1)})`);
    }
    // Simulate bots for 12s and verify at least 3 bots actually leave council!
    for(let i=0;i<360;i++)imp.update(1/30,null);
    const outside=imp.players.slice(1).filter(p=>p.x<455||p.x>745||p.y<260||p.y>490);
    assert(outside.length>=3,`expected >=3 bots to leave council, got ${outside.length}`);
    // Rendall door lock ejects player trapped in doorway
    const imp2=new Imp(g,{mode:"offline",heroId:"rendall"});
    imp2.phase="PLAY";
    const rp=imp2.players[0], targetDoor=imp2.doors.find(d=>d.id==="d_engine");
    const victim=imp2.players[1];
    victim.x=targetDoor.x+targetDoor.w/2; victim.y=targetDoor.y+targetDoor.h/2;
    rp.x=targetDoor.x+targetDoor.w+20; rp.y=victim.y; rp.skillCd=0;
    imp2.trySkill(rp.slotIdx);
    assert(targetDoor.lockTimer>0,"Rendall locked d_engine");
    assert(M.pointWalkable(victim.x,victim.y,imp2.doors),"player ejected from locked doorway");
    // Meeting & recenter clears Thalion anchor
    imp.players[0].anchor={x:100,y:100,t:10};
    imp.startMeeting(imp.players[0],"emergency");
    assert.equal(imp.players[0].anchor,null,"startMeeting clears anchor");
    imp.players[0].anchor={x:100,y:100,t:10};
    imp._recenterAlive();
    assert.equal(imp.players[0].anchor,null,"_recenterAlive clears anchor");
    g.exitImpostorMinigame();
  }

  // 2. Taverna: outer bounds block off-screen exit, Bram passage >= 6px, bounty board click
  {
    const {g,w}=start(5);
    g.tavern.enter();
    const downInp={held:k=>k==="down",justPressed:()=>false};
    for(let i=0;i<120;i++)g.tavern.update(1/30,downInp);
    assert(g.tavern.py<=250,`Tavern py escaped bottom bounds: ${g.tavern.py}`);
    let bramYs=[];
    for(let y=80;y<=120;y++)if(!g.tavern._collides(90,y))bramYs.push(y);
    assert(bramYs.length>=6,`Bram anvil passage too narrow: ${bramYs}`);
    g.tavern.handleClick(118,162);
    assert.equal(g.modals.openType,"city");
    assert.equal(g.modals.cityTab,"bounties");
    g.modals.close();
  }

  // 3. 2D Mini-Sandbox Rooms: AI partner no north drift, Penguin/Nayel/Thalion Y not clamped, radial rescue, leaveToCorridor reset
  {
    const {g}=start(1);
    g.roomScene.enter("s1_catacomb",{});
    const rs=g.roomScene, p0=g.heroes[0], p1=g.heroes[1];
    rs.enemies=[]; p0.x=rs.entryPos.x; p0.y=rs.entryPos.y;
    p1.x=rs.entryPos.x-20; p1.y=rs.entryPos.y; p1.isAI=true;
    for(let i=0;i<60;i++)rs.update(1/30);
    assert(Math.abs(p1.y-p0.y)<60,`AI partner drifted in room: p1.y=${p1.y} p0.y=${p0.y}`);
    // Penguin pet stays near hero in south of room
    p0.stats.hasPenguin=true; p0.petX=p0.x; p0.petY=p0.y;
    p0.update(1/30,null,g,p0);
    assert(p0.petY>900,`Penguin pet clamped near corridor Y: ${p0.petY}`);
    // Radial rescue when enemy placed deep inside obstacle with no prevX/prevY
    const ob=rs.def.obstacles[0];
    const stuck={x:ob.x+ob.w/2,y:ob.y+ob.h/2,isBoss:false};
    rs.clampEntityPos(stuck);
    assert(rs.isWalkable(stuck.x,stuck.y,10),`clampEntityPos failed radial rescue: (${stuck.x},${stuck.y})`);
    // leaveToCorridor resets z/vz/vx/vy
    p0.z=24; p0.vz=120; p0.vx=80; p0.vy=-60;
    rs.leaveToCorridor(false);
    assert.equal(p0.z,0); assert.equal(p0.vz,0); assert.equal(p0.vx,0); assert.equal(p0.vy,0);

    // Nayel Chuva de Repolhos & Thalion Chamas do Abismo respect ROOM Y (>800)
    const nCtx=gameContext(); nCtx.g.selectedHeroId="nayel"; nCtx.g.startNewRun(); nCtx.g.loadFloor(1);
    nCtx.g.roomScene.enter("s1_catacomb",{});
    const nh=nCtx.g.heroes[0]; nh.energy=nh.stats.maxMana; nh.state="idle"; nh.x=nCtx.g.roomScene.entryPos.x; nh.y=nCtx.g.roomScene.entryPos.y;
    nh.trySpecial1(nCtx.g);
    assert(nCtx.g.heroProjectiles.length>0&&nCtx.g.heroProjectiles.every(p=>p.y>800),"Nayel cabbages keep ROOM Y");

    const tCtx=gameContext(); tCtx.g.selectedHeroId="thalion"; tCtx.g.startNewRun(); tCtx.g.loadFloor(1);
    tCtx.g.roomScene.enter("s1_catacomb",{});
    const th=tCtx.g.heroes[0]; th.energy=th.stats.maxMana; th.state="idle"; th.x=tCtx.g.roomScene.entryPos.x; th.y=tCtx.g.roomScene.entryPos.y;
    const foe=tCtx.g.roomScene.enemies[0]; foe.x=th.x+60; foe.y=th.y; foe.hp=foe.maxHp=5000;
    const fhp=foe.hp;
    tCtx.g.enemies=tCtx.g.roomScene.enemies;
    th.trySpecial2(tCtx.g);
    assert(foe.hp<fhp,"Thalion Chamas do Abismo hits enemy at ROOM Y > 800");
  }

  // 4. Fauno Labyrinth clamp snaps nearby & ADM teleportRoom('fauno') clears collapse/S4
  {
    const {g,w}=start(7);
    const m=w.Fauno.enter(g); m.intro=0;
    // Find a walkable cell far from START (row > 20)
    let farCell=-1;
    for(let i=55*20;i<55*40;i++)if(m.grid[i]){farCell=i;break;}
    assert(farCell>0);
    const fc=w.Fauno.center(farCell);
    const ent={x:fc.x+30,y:fc.y+30};
    m.grid[farCell]=0; // simulate invalid tile around entity
    m.clampEntityPos(ent,ent.x,ent.y);
    m.grid[farCell]=1;
    const distFromStart=Math.hypot(ent.x-w.Fauno.center(56).x,ent.y-w.Fauno.center(56).y);
    assert(distFromStart>500,`Maze clampEntityPos warped back to START (dist=${distFromStart.toFixed(1)})`);

    // ADM teleportRoom('fauno') from F26 Collapse & F32 S4
    const admCtx=gameContext();
    admCtx.w.EldoriaAccount._session={mode:"account",username:"Hooster323",hasChosen:true,keyHex:"fixture"};
    admCtx.g.selectedHeroId="adm"; admCtx.g.startNewRun();
    admCtx.g.loadFloor(26); assert(admCtx.g.collapseEvent.active);
    assert(admCtx.w.Trinity.teleportRoom(admCtx.g,"fauno"));
    assert(!admCtx.g.collapseEvent.active,"teleportRoom(fauno) stops collapseEvent");
    admCtx.g.loadFloor(32); assert(admCtx.g.s4);
    assert(admCtx.w.Trinity.teleportRoom(admCtx.g,"fauno"));
    assert.equal(admCtx.g.s4,null,"teleportRoom(fauno) clears s4");
  }

  // 5. Boss Arenas props/hidingSpots in [380..860], Floor 26 victory stairsX<=worldLen-60, door Y tolerance y=230
  {
    const {g,w,key}=start(1);
    for(const fl of [5,10,15,20,25,30,35,40]){
      g.loadFloor(fl);
      for(const pr of g.floorCfg.props)assert(pr.x>=380&&pr.x<=860,`F${fl} prop#${pr.id} x=${pr.x} outside arena [380..860]`);
      for(const hs of g.floorCfg.hidingSpots)assert(hs.x>=380&&hs.x<=860,`F${fl} hidingSpot#${hs.id} x=${hs.x} outside arena [380..860]`);
    }
    // Collapse victory guarantees worldLen covers stairsX
    g.loadFloor(26); g.collapseEvent.elapsed=999; g.collapseEvent.passages=3;
    g.heroes[0].x=g.floorCfg.worldLen-40; g.camX=g.heroes[0].x-120;
    g.collapseEvent.update(0.05,g);
    assert(g.stairsOpen&&g.floorCfg.worldLen>=g.floorCfg.stairsX+60,"Collapse victory extends worldLen past stairsX");
    // roomDoor accepts [E] at y=230
    g.loadFloor(1); g.enemies=[];
    g.heroes[0].x=g.floorCfg.roomDoor.x; g.heroes[0].y=230;
    key("KeyE"); g.update(0.02); key("KeyE",false); g.input.endFrame();
    assert.equal(g.state,"ROOM","roomDoor accepts [E] at y=230");
    // s4Doors accept [E] at y=230
    g.loadFloor(32); g.enemies=[]; g.zones[0].cleared=true;
    g.heroes[0].x=g.s4.doors[0].x; g.heroes[0].y=230;
    key("KeyE"); g.update(0.02); key("KeyE",false); g.input.endFrame();
    assert(g.s4.doors[0].passed,"s4Door accepts [E] at y=230");
  }

  console.log("OK | 5.22.0: Eldoria Impostor (8/8 salas/tarefas, rotas BFS, ejeção, âncora), Taverna, salas 2D/IA/skills, Labirinto/ADM, arenas de chefes, Desmoronamento e portas");
}

async function keysAndCardsHardening5230(){
  // 1. All 7 unique rooms + all 20 roomDoor floors: walkable, BFS reachable, clear of obstacles, end-to-end completable
  {
    const {g,w}=start(1);
    const uniqueDefs=[...new Map(Object.values(w.ROOM_DEFS_V11).map(d=>[d.id,d])).values()];
    assert.equal(uniqueDefs.length,7);
    for(const def of uniqueDefs){
      const door={roomId:def.id,x:900,blockX:976,passed:false};
      g.loadFloor(def.sector===1?1:def.sector===2?12:22);
      g.roomScene.enter(def.id,door);
      const rs=g.roomScene;
      const step=12;
      const vis=new Set([[Math.round(rs.entryPos.x/step),Math.round(rs.entryPos.y/step)].join(",")]);
      const q=[[Math.round(rs.entryPos.x/step),Math.round(rs.entryPos.y/step)]];
      for(let i=0;i<q.length;i++){
        const [cx,cy]=q[i];
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const nx=cx+dx,ny=cy+dy,k=nx+","+ny;
          if(!vis.has(k)&&rs.isWalkable(nx*step,ny*step,10)){vis.add(k);q.push([nx,ny]);}
        }
      }
      for(const o of rs.objectives){
        assert(rs.isWalkable(o.x,o.y,10),`${def.id} objective ${o.id} not walkable`);
        assert(q.some(([x,y])=>Math.hypot(x*step-o.x,y*step-o.y)<40),`${def.id} objective ${o.id} unreachable`);
        rs._completeObjective(o,g.heroes[0]);
      }
      if(def.terminal){
        assert(rs.isWalkable(def.terminal.x,def.terminal.y,10),`${def.id} terminal not walkable`);
        assert(q.some(([x,y])=>Math.hypot(x*step-def.terminal.x,y*step-def.terminal.y)<56),`${def.id} terminal unreachable`);
        rs.terminalHacking=true;
        g.heroes[0].x=def.terminal.x; g.heroes[0].y=def.terminal.y;
        rs.update(3.2);
        assert(rs.terminalDone,`${def.id} terminal failed to complete`);
      }
      assert(rs.getMissionProgress().complete,`${def.id} mission incomplete after objectives+terminal`);
      rs.leaveToCorridor(true);
      assert(door.passed,`${def.id} leaveToCorridor(true) did not set door.passed`);
    }
    let doorFloors=0;
    for(let fl=1;fl<=40;fl++){
      g.loadFloor(fl);
      if(g.floorCfg.roomDoor){
        doorFloors++;
        const def=w.ROOM_DEFS_V11[g.floorCfg.roomDoor.roomId];
        assert(def&&def.objectives.length>=2,`F${fl} roomDoor invalid def`);
      }
    }
    assert.equal(doorFloors,20,`Expected 20 roomDoor floors, got ${doorFloors}`);
  }

  // 2. Self-healing save/load, no double-scale, alias cache normalization, hero clamp, immediate cache update
  {
    const {g,w}=start(12);
    g.roomScene.enter("s2_metro",g.floorCfg.roomDoor);
    const rs=g.roomScene;
    rs._completeObjective(rs.objectives[0],g.heroes[0]);
    assert(g.floorRoomCache["12_s2_metro"]?.objectives[0]?.done,"floorRoomCache updated immediately on _completeObjective");
    const snap=rs.exportSaveState();
    // Stripped mapScale on already-scaled coords must NOT double-scale!
    const noScale=JSON.parse(JSON.stringify(snap));
    delete noScale.mapScale;
    const c2=gameContext(); c2.g.startNewRun(); c2.g.loadFloor(12);
    c2.g.roomScene.restoreFromSave(noScale,c2.g.floorCfg.roomDoor);
    for(const o of c2.g.roomScene.objectives){
      assert(o.x<2240&&o.y<1260&&c2.g.roomScene.isWalkable(o.x,o.y,10),`double-scaled objective ${o.id}@(${o.x},${o.y})`);
    }
    assert.equal(c2.g.roomScene.objectives[0].done,true);
    assert.equal(c2.g.roomScene.objectives[1].done,false);

    // Missing objective (1 of 2), empty objectives [], and NaN coords self-heal
    const missing=JSON.parse(JSON.stringify(snap));
    missing.objectives=[missing.objectives[0]];
    c2.g.roomScene.restoreFromSave(missing,c2.g.floorCfg.roomDoor);
    assert.equal(c2.g.roomScene.objectives.length,2,"missing objective restored");
    assert.equal(c2.g.roomScene.objectives[0].done,true);

    const empty=JSON.parse(JSON.stringify(snap));
    empty.objectives=[];
    c2.g.roomScene.restoreFromSave(empty,c2.g.floorCfg.roomDoor);
    assert.equal(c2.g.roomScene.objectives.length,2,"empty objectives restored");
    assert.equal(c2.g.roomScene.getMissionProgress().complete,false);

    const nanObj=JSON.parse(JSON.stringify(snap));
    nanObj.objectives[0].x=NaN; nanObj.objectives[1].y=Infinity;
    c2.g.roomScene.restoreFromSave(nanObj,c2.g.floorCfg.roomDoor);
    assert(c2.g.roomScene.objectives.every(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)&&c2.g.roomScene.isWalkable(o.x,o.y,10)),"NaN coords restored");

    // Legacy alias key 12_s2_market normalizes to 12_s2_metro
    const aliasGame=gameContext(); aliasGame.g.startNewRun(); aliasGame.g.loadFloor(12);
    aliasGame.g.floorRoomCache=aliasGame.g.roomScene.importCacheMap({
      "12_s2_market":{roomId:"s2_market",objectives:[{id:"c1",kind:"keycard",x:1045,y:365,done:true},{id:"c2",kind:"keycard",x:220,y:538,done:false}],enemies:[],props:[],traps:[],terminalDone:false}
    });
    assert(aliasGame.g.floorRoomCache["12_s2_metro"],"alias cache key normalized to 12_s2_metro");
    aliasGame.g.roomScene.enter("s2_metro",aliasGame.g.floorCfg.roomDoor);
    assert.equal(aliasGame.g.roomScene.objectives[0].done,true,"alias cache preserved collected keycard");
    assert.equal(aliasGame.g.roomScene.objectives[1].done,false);

    // Out-of-bounds saved hero gets clamped back to walkable floor on restoreFromSave
    const oobGame=gameContext(); oobGame.g.startNewRun(); oobGame.g.loadFloor(13);
    oobGame.g.heroes[0].x=20; oobGame.g.heroes[0].y=20;
    oobGame.g.roomScene.restoreFromSave(snap,oobGame.g.floorCfg.roomDoor);
    assert(oobGame.g.roomScene.isWalkable(oobGame.g.heroes[0].x,oobGame.g.heroes[0].y,10),"restored hero clamped to walkable room floor");
  }

  // 3. Auto-collect (42px), terminal guard, auto-hack, ROOM wipe anti-softlock, Witch Card in ROOM
  {
    const {g,w}=start(12);
    g.roomScene.enter("s2_metro",g.floorCfg.roomDoor);
    const rs=g.roomScene, h=g.heroes[0], tm=rs.def.terminal;
    rs.enemies=[];
    // Terminal must NOT unlock before cards collected
    h.x=tm.x; h.y=tm.y;
    rs.update(3.5);
    assert(!rs.terminalDone,"terminal must not complete before cards");
    assert(rs.getNearPrompt(h).includes("0/2"),"terminal prompt shows 0/2 cards needed");

    // Auto-collect both keycards from 42px away
    h.x=rs.objectives[0].x+42; h.y=rs.objectives[0].y;
    rs.update(0.05);
    assert(rs.objectives[0].done,"keycard 1 auto-collected at 42px");
    h.x=rs.objectives[1].x; h.y=rs.objectives[1].y+42;
    rs.update(0.05);
    assert(rs.objectives[1].done,"keycard 2 auto-collected at 42px");
    assert(String(g.announceText).includes("TODOS OS CARTÕES COLETADOS"),"2nd card announces terminal instruction");

    // Walking near terminal auto-starts hack and completes in 3.0s
    h.x=tm.x+40; h.y=tm.y;
    rs.update(0.05);
    assert(rs.terminalHacking,"terminal auto-starts hacking when cards ready");
    rs.update(3.1);
    assert(rs.terminalDone&&rs.getMissionProgress().complete,"terminal completes and unlocks gate");
    assert.equal(g.floorRoomCache["12_s2_metro"].terminalDone,true,"terminalDone written to floorRoomCache immediately");

    // Witch Card (card_tempo) freezes roomScene.enemies
    const rs2=g.roomScene;
    rs2.enter("s1_catacomb",g.floorCfg.roomDoor);
    const foe=rs2.enemies[0]; foe.freezeTimer=0;
    h.equip.witchCards[0]=w.ItemSystem.createItemInstance("card_tempo",0);
    g.useWitchCard(0,0);
    assert(foe.freezeTimer>=4.9,"card_tempo freezes roomScene enemies");

    // Simultaneous wipe inside ROOM recovers via floorRestartTimer -> retryCurrentFloor
    g.floorRestartTimer=0.05;
    g.update(0.1);
    assert.equal(g.state,"PLAYING","ROOM floorRestartTimer recovers via retryCurrentFloor");
  }

  // 4. Asset hydration & procedural render fallback (missing sandboxObjectsV12, darkCone, minimap terminal, radar)
  {
    const {g,w}=start(12);
    const fakeImg={naturalWidth:512,naturalHeight:64,width:512,height:64};
    const map={};
    g._hydrateAsset("sandbox_objects_v12",fakeImg,map);
    g._hydrateAsset("map_s2_metro",fakeImg,map);
    assert.equal(g.sprites.sandboxObjectsV12,fakeImg,"_hydrateAsset hydrates sandboxObjectsV12");
    assert.equal(g.sprites.mapS2Metro,fakeImg,"_hydrateAsset hydrates mapS2Metro");

    const mkCtx=()=>new Proxy({},{get:(o,k)=>{
      if(k==="measureText")return ()=>({width:42});
      if(k==="createLinearGradient"||k==="createRadialGradient")return ()=>({addColorStop(){}});
      return o[k]||(()=>{});
    }});
    const rCtx=mkCtx();
    g.roomScene.enter("s2_metro",g.floorCfg.roomDoor);
    g.sprites.sandboxObjectsV12=null; // force procedural fallback
    g.roomScene.render(rCtx); // must not throw (off-screen radar + terminal minimap + procedural card)
    g.loadFloor(21);
    g.roomScene.enter("s3_frost_manor",g.floorCfg.roomDoor);
    const origDark=w.EventsV11.renderDarknessConeOverlay;
    let seenOpts=null;
    w.EventsV11.renderDarknessConeOverlay=(_c,_g,_h,_cx,_cy,opts)=>{seenOpts=opts;};
    try{
      g.roomScene.render(rCtx); // must not throw with darkCone=true + beacon lights
    }finally{
      w.EventsV11.renderDarknessConeOverlay=origDark;
    }
    assert(seenOpts&&seenOpts.lights&&seenOpts.lights.length>=3,"s3_frost_manor passes beacon lights for uncollected keys");
  }

  // 5. Online Co-op guest with MODAL open still syncs ROOM transition, keys, and terminal
  {
    const {g}=start(12);
    g.onlineRole="guest";
    g.state="MODAL";
    g.modals.prevState="PLAYING";
    g.applyOnlineSnapshot({
      g:{fl:12,st:"ROOM",sc:0,so:0,bx:null},
      h:[{id:"dravok",sl:0,x:1120,y:1150,hp:100,mhp:100,en:50,men:50,st:"idle",f:1,al:1}],
      e:[],bp:[],hpj:[],epj:[],hz:[],pk:[],ld:[],ev:[],
      rm:{id:"s2_metro",e:[],o:[1,0],p:[1,1,1,1,1],tr:[0,0,0],su:0,nt:0,tp:1.5,th:1,td:0},
    });
    assert.equal(g.modals.prevState,"ROOM","guest MODAL prevState updated to ROOM");
    assert(g.roomScene.active,"guest roomScene activated during MODAL");
    assert.equal(g.roomScene.objectives[0].done,true,"guest keycard synced during MODAL");
    assert.equal(g.roomScene.objectives[1].done,false);
  }

  console.log("OK | 5.23.0: Chaves/cartões blindados (7/7 salas, 20 portas, auto-cura cache/save, alias, auto-collect/hack, fallback/radar, ROOM wipe e sync modal online)");
}

function bossHpScaling5240(){
  const {g,w,modal}=start(1);
  const F=w.Fights;
  const cases=[
    [5,"irkBoss",1.5,1.06],
    [10,"boss",2.0,0.76],
    [15,"guardBoss",2.5,1.17],
    [20,"baronBoss",3.0,0.80],
    [25,"iceBoss",3.5,1.46],
    [30,"dwarfBoss",4.0,2.0],
    [35,"krakenBoss",4.5,1.45],
    [40,"corsairBoss",5.0,1.25],
  ];
  for(const [fl,,mult] of cases)assert.equal(F.bossHpMult(fl),mult,`bossHpMult(${fl})`);
  for(const fl of [1,2,11,26,31])assert.equal(F.bossHpMult(fl),1,`non-boss floor ${fl}`);

  for(const [fl,type,mult,bar2Ratio] of cases){
    g.loadFloor(fl);g.enemies=[];
    g._spawnWave(g.zones[0],0);
    const e=g.enemies[0];
    assert.equal(e.type,type);
    const rawBar1=Math.round(w.ENEMY_DEFS[type].maxHp*(1.25+g.floorCfg.scale*0.58));
    const expectedBar1=Math.round(rawBar1*mult);
    assert.equal(e.bossHpMult,mult,`${type} bossHpMult`);
    assert.equal(e.maxHp,expectedBar1,`${type} bar1 maxHp`);
    assert.equal(e.hp,expectedBar1,`${type} bar1 hp`);
    assert.equal(e.duel.base,expectedBar1,`${type} duel.base`);
    // Idempotency
    F.attach(e,g);
    assert.equal(e.maxHp,expectedBar1,`${type} attach idempotency`);

    // Escorts on floors 10/20/30/40 must NOT receive bossHpMult
    for(const other of g.enemies.slice(1)){
      assert.equal(other.bossHpMult,undefined,`${other.type} escort must not be scaled`);
    }

    // Multi-bar & Abyss scaling
    e.duel.change=0;
    assert(F.next(e,g),`${type} advance to bar 2`);
    if(type==="dwarfBoss"){
      assert.equal(e.maxHp,expectedBar1*2,"Rendall X doubles scaled bar1 HP");
    }else if(type==="krakenBoss"){
      assert(g.abyss,"krakenBoss enters Abyss on bar 2");
      const expectedAbyss=Math.round(expectedBar1*1.45);
      assert.equal(g.abyss.units[0].max,expectedAbyss,"krakenBoss Abyss HP");
      const saved=w.Abyss.checkpoint(g);
      w.Abyss.clear(g);g.enemies=[];
      w.Abyss.resume(g,saved);
      assert.equal(g.abyss.units[0].max,expectedAbyss,"krakenBoss Abyss resume HP");
    }else if(type==="corsairBoss"){
      assert.equal(e.maxHp,Math.round(expectedBar1*bar2Ratio),"corsairBoss bar 2 HP");
      e.duel.change=0;
      assert(F.next(e,g),"corsairBoss advance to bar 3");
      assert.equal(e.maxHp,Math.round(expectedBar1*1.4),"corsairBoss bar 3 HP");
      e.duel.change=0;
      assert(F.next(e,g),"corsairBoss enters Abyss from bar 3");
      const expectedUnit=Math.round(expectedBar1*0.68);
      assert.equal(g.abyss.units.length,2);
      assert.equal(g.abyss.units[0].max,expectedUnit,"corsairBoss Abyss unit 0 HP");
      assert.equal(g.abyss.units[1].max,expectedUnit,"corsairBoss Abyss unit 1 HP");
      const saved=w.Abyss.checkpoint(g);
      w.Abyss.clear(g);g.enemies=[];
      w.Abyss.resume(g,saved);
      assert.equal(g.abyss.units[0].max,expectedUnit,"corsairBoss Abyss resume HP");
    }else{
      assert.equal(e.maxHp,Math.round(expectedBar1*bar2Ratio),`${type} bar 2 HP`);
    }
  }

  // Non-target special enemies are never scaled by bossHpMult
  g.loadFloor(10);
  for(const type of ["irkClone","condemnedBoss","anomalyBoss"]){
    const x=g.spawnEnemy(type,280,200);
    assert.equal(x.bossHpMult,undefined,`${type} must not get bossHpMult`);
  }

  // Codex bosses tab shows all 8 multipliers
  g.modals.open("codex",{tab:"bosses"});
  for(const tag of ["PV ×1.5","PV ×2.0","PV ×2.5","PV ×3.0","PV ×3.5","PV ×4.0","PV ×4.5","PV ×5.0"]){
    assert(modal.innerHTML.includes(tag),`Codex missing ${tag}`);
  }
  g.modals.close();

  console.log("OK | 5.24.0: Vida dos chefes multiplicada por setor (F5..F40: ×1.5, ×2.0, ×2.5, ×3.0, ×3.5, ×4.0, ×4.5, ×5.0), barras/Abismo/resume, idempotência e Codex");
}

async function baltazar525(){
  const {g,w,key}=gameContext(),B=w.Baltazar;
  const sw=fs.readFileSync("sw.js","utf8"),ota=JSON.parse(fs.readFileSync("app_update.json","utf8"));
  for(const id of ["baltazarPoses","baltazarFaces","baltazarSpirits"]){
    const url=w.ELDORIA_ASSETS[id],path=url.split("?")[0],bytes=fs.readFileSync(path);
    assert(sw.includes("./"+url));assert.equal(bytes.length,ota.files[path].size);
    assert.equal(bytes.toString("ascii",8,12),"WEBP");
    assert.equal(require("node:crypto").createHash("sha256").update(bytes).digest("hex"),ota.files[path].sha256);
  }
  g._setState("SELECT");g._selectRosterHero("dravok");
  assert.equal(g.baltazarSkin,"classic");
  key("KeyG");g.update(.016);g.input.endFrame();key("KeyG",false);
  assert.equal(g.baltazarSkin,"obsidian");
  g._handleCanvasClick(46,165);assert.equal(g.baltazarSkin,"classic");
  g._handleCanvasClick(133,165);assert.equal(B.preference(),"obsidian");
  g.soloNoAlly=true;g.startNewRun();assert.equal(g.heroes[0].baltazar.skin,"obsidian");
  const data=JSON.parse(JSON.stringify(g._buildSaveDataObject())),re=gameContext().g,old=gameContext().g;
  assert(re.loadSavedRun(data));assert.equal(re.heroes[0].baltazar.skin,"obsidian");
  delete data.heroes[0].baltazarSkin;
  assert(old.loadSavedRun(data));assert.equal(old.heroes[0].baltazar.skin,"classic");
  assert(!arena460("dravok2").h.baltazar);
  console.log("OK | Baltazar · skins, atalhos, retratos, cache, salvamento, partida anterior e Dravok separado");
  for(const skin of ["classic","obsidian"]){
    const {w,g,h,key,step,spawn}=arena460("dravok"),B=w.Baltazar;
    B.init(h,skin);g.currentZoneIdx=g.zones.length;
    g.dhampirSpawnTimer=g.dhampiraSpawnTimer=100;
    const sprites={baltazarPoses:{},baltazarFaces:{},baltazarSpirits:{},dravok:{}};
    const calls=[],n=()=>B.frame(h,g.time,w.SoulArts.pose(h));
    g.ctx.measureText=t=>({width:t.length*4});
    g.ctx.createRadialGradient=()=>({addColorStop(){}});
    g.ctx.drawImage=(...a)=>calls.push(a);
    const paint=()=>{
      calls.length=0;h.draw(g.ctx,0,sprites,g.time,true,false);
      const c=calls.find(a=>a[0]===sprites.baltazarPoses),row=skin==="obsidian"?6:0;
      if(h.dragonTimer>0)return assert(calls.some(a=>a[0]===sprites.baltazarSpirits&&a[2]<896));
      assert(c);assert.equal(c[1],n()%8*192);assert.equal(c[2],(row+(n()>>3))*192);
    };
    const advance=(k=1)=>step(k,1/60);
    key("KeyD");const walk=new Set();
    for(let i=0;i<47;i++){advance();walk.add(n());paint();}
    assert.deepEqual([...walk].sort(),[0,1,2,3,4,5,6,7]);
    key("KeyD",false);advance(3);
    const before=[h.x,h.y,h.hp,h.energy,g.gold,g.heroes.length,g.enemies.length];
    const frames=new Set(),fx=new Set();
    for(let j=0;j<1277;j++){
      advance();const a=B.rest(h);
      if(j<290)assert(!a);
      if(!a)continue;
      paint();frames.add(n());
      for(const c of calls)if(c[0]===sprites.baltazarSpirits)fx.add(c[2]/224);
    }
    for(let j=32;j<=47;j++)assert(frames.has(j),"repouso "+j);
    assert.deepEqual([...fx].sort(),[4,5,6]);
    assert.deepEqual([h.x,h.y,h.hp,h.energy,g.gold,g.heroes.length,g.enemies.length],before);
    assert(!B.rest(h));
    h.still=h.baltazar.idle=16.5;key("KeyA");advance();key("KeyA",false);
    assert(!B.rest(h)&&n()<8);advance();
    h.still=h.baltazar.idle=7;const e=spawn(43);advance();assert(!B.rest(h));
    for(let j=1;j<=3;j++){
      Object.assign(h,{x:e.x-43,y:e.y,facing:1,attackCooldown:0});
      assert(h.tryAttack(g));assert.equal(h.basicStrike.step,j);
      assert.equal(h.stateTimer,j===3 ? .38 : .3);
      const seen=new Set(),hp=e.hp;
      for(let i=0;i<28;i++){seen.add(n());advance();assert(!h.baltazar.finish);}
      assert(e.hp<hp);
      assert(seen.size>=4,"gestos do golpe "+j);
    }
    g.damageEnemy(e,100000,h,{burn:true});assert(!e.alive&&!h.baltazar.finish);
    const victim=spawn(42),other=spawn(48);victim.hp=other.hp=1;
    h.attackCooldown=0;assert(h.tryAttack(g));advance(2);
    assert(!victim.alive&&!other.alive);assert.equal(h.baltazar.finish.marks.length,2);
    const rewards=[g.gold,g.totalKills,h.hp,h.energy],seen=new Set();
    const guest=gameContext().g;guest.onlineRole="guest";guest.netCoop.mySlotIdx=0;
    guest.applyOnlineSnapshot(JSON.parse(JSON.stringify(g.buildOnlineSnapshot([]))));
    assert.equal(guest.heroes[0].baltazar.finish.marks.length,2);
    assert.equal(guest.heroes[0].baltazar.skin,skin);
    for(let j=0;j<55;j++){seen.add(n());paint();advance();}
    for(let j=28;j<=31;j++)assert(seen.has(j),"finalização "+j);
    assert(!h.baltazar.finish);
    assert.deepEqual([g.gold,g.totalKills,h.hp,h.energy],rewards);
    console.log("OK | Baltazar · "+skin+" · 8 passadas, 16 poses AFK, interrupções, 3 golpes, morte dupla com uma pose e sem recompensa extra");
  }
  {
    const {g,h,spawn,step,key}=arena460("dravok");
    const boss=g.spawnEnemy("dwarfBoss",h.x+42,h.y);
    boss.hp=0;g.killEnemy(boss,h,true);
    assert(boss.alive&&boss.formX&&!h.baltazar.finish);
    g.enemies.length=0;
    const a=spawn(25);a.hp=1;
    h.z=23;h.state="jump";assert(h.tryAttack(g));assert.equal(h.state,"airSlam");
    step(10);assert(!a.alive&&h.baltazar.finish);
    key("KeyA");step(2);assert(!h.baltazar.finish.pose);key("KeyA",false);step(60);
    assert(!h.baltazar.finish);
    h.rage=100;assert(h.trySuper(g));assert(h.dragonTimer>0&&!h.baltazar.finish);
    h.attackCooldown=0;
    const b=spawn(23);b.hp=1;
    assert(h.tryAttack(g));assert.equal(h.state,"dragonSlash");
    assert(!b.alive&&h.baltazar.finish?.dragon);
    g.loadFloor(2);assert(!h.baltazar.finish);
    console.log("OK | Baltazar · fase intermediária, mergulho, movimento livre, garras de dragão e troca de andar");
  }
  const host=gameContext(),guest=gameContext(),aNet=host.g.netCoop,bNet=guest.g.netCoop;
  try{
    host.g.selectedHeroId="dravok";host.g.startNewRun();
    await aNet.createRoom({isPublic:false});await until(()=>aNet.status==="playing","sala de Baltazar");
    guest.w.Baltazar.choose(guest.g,"obsidian");bNet.setMyHero("dravok");
    await bNet.joinRoom(aNet.roomCode);await until(()=>bNet.status==="playing","Baltazar em P2");
    const [p1,p2]=host.g.heroes;
    assert.equal(p1.baltazar.skin,"classic");assert.equal(p2.baltazar.skin,"obsidian");
    p2.banterText="Ao combate!";p2.emoteTimer=p2.banterTimer=1;
    aNet.tick(.12);
    await until(()=>guest.g.heroes[1]?.emoteTimer>0,"gesto anterior ao ritual");
    p2.banterTimer=p2.emoteTimer=0;
    p2.state="idle";p2.still=p2.baltazar.idle=17;p2.z=p2.hitFlash=0;aNet.tick(.1);
    await until(()=>guest.g.heroes[1]?.baltazar?.idle>=17,"sede de P2");
    const p=guest.g.heroes[1];
    assert.equal(p.baltazar.skin,"obsidian");assert(guest.w.Baltazar.rest(p)?.blood);
    assert.equal(guest.g.heroes[0].baltazar.skin,"classic");
  }finally{bNet.leaveRoom(true,true);aNet.leaveRoom(true,true);}
  console.log("OK | Baltazar · dois trajes na mesma sala e transformação parcial de P2 sincronizada");
}

async function radar526(){
  const ctx=start(),{g,w,modal}=ctx,P=w.Progression,act=(...args)=>click54(ctx,...args);
  const blank=()=>Array(8).fill(0);
  const open=()=>{g.modals.open("equip");act("ar-page",{page:"stats"});};
  for(const id of Object.keys(w.HERO_DEFS)){
    const h=new w.Hero(id,210,200,false);
    g.heroes=[h];g.activeIdx=0;g.generalBag=[];
    h.bag=[];
    assert.equal(P.points(h),1);
    const initial=h.skills.points,oldHp=h.hp;
    h.gainXp(50000,g);
    assert.equal(h.level,25);assert.equal(h.hp,oldHp);assert.equal(h.skills.points,initial+24);
    open();
    const old=JSON.stringify(h.stats);
    assert(modal.innerHTML.includes("Ficha completa")&&!modal.innerHTML.includes("Aplicar e equipar"));
    assert(!/NaN|undefined|Infinity/.test(modal.innerHTML),id);
    act("ar-rd-step",{value:5});
    act("ar-rd-adjust",{idx:1,dir:1});
    assert.equal(P.points(h),25);assert.equal(g.modals.rdDraft[1],5);
    assert.equal(JSON.stringify(h.stats),old);
    act("ar-rd-back");assert.equal(g.modals.rdDraft[1],0);
    act("ar-rd-adjust",{idx:1,dir:1});
    act("ar-rd-confirm");
    assert.equal(P.points(h),20);assert.equal(h.skills.points,initial+24);
    assert.equal(h.hp,oldHp);
    if(id==="emilia"){assert.equal(h.stats.dosePlus,3);assert(modal.innerHTML.includes("Cura por dose"));}
    else assert(h.stats.atk>JSON.parse(old).atk,id);
    act("ar-rd-graph",{value:"stats"});
    assert(modal.innerHTML.includes("Radar de atributos totais"));
    act("ar-rd-clear");act("ar-rd-confirm");assert.equal(P.points(h),25);
    act("ar-page",{page:"gear"});assert(modal.innerHTML.includes("Aplicar e equipar"));
    g.modals.close();
  }
  console.log("OK | Atributos · radar, prévia, confirmação e redistribuição para todos os protagonistas, incluindo cura da Emília");
  {
    const t=arena460("dravok"),{g,h,w}=t;
    h.gainXp(50000,g);
    const a=[0,0,25,0,0,0,0,0],empty=blank().join(),before=h.hp;
    for(const bad of [[-1,1,0,0,0,0,0,0],[26,...a.slice(1)],[],[1.5,...blank().slice(1)],null,"0,0,1,0,0,0,0,0"]){
      assert(w.Arsenal.apply(g,0,{training:bad,previous:empty}).includes("inválida"));
      assert.equal(P.points(h),25);
    }
    assert.equal(P.effect(12),12);assert.equal(P.effect(24),18);assert.equal(P.effect(48),24);assert.equal(P.effect(56),25);
    w.Arsenal.apply(g,0,{training:a,previous:empty});assert.equal(P.points(h),0);
    assert.equal(h.stats.armorPct,15.3);assert.equal(h.stats.armorLife,0);
    h.equip.armor.stats.armorPct=200;h.recalcStats();
    assert(h.stats.armorPct===55&&h.stats.armorLife>0&&h.stats.overflow.armorPct);
    assert.equal(h.hp,before);
    assert(w.Arsenal.apply(g,0,{training:blank(),previous:empty}).includes("mudou"));
    assert.equal(P.points(h),0);
    g.modals.open("equip");click54(t,"ar-page",{page:"stats"});click54(t,"ar-rd-graph",{value:"stats"});
    assert(t.modal.innerHTML.includes("→ 55%"));assert(!/NaN|undefined|Infinity/.test(t.modal.innerHTML));
    g.modals.close();
    const save=JSON.parse(JSON.stringify(g._buildSaveDataObject()));
    const again=gameContext().g;assert(again.loadSavedRun(save));
    const resumed=again.heroes[0];
    assert.equal(P.allocation(resumed).join(),a.join());assert.equal(resumed.stats.maxHp,h.stats.maxHp);
    delete save.heroes[0].skills.training;delete save.heroes[0].skills.rankSector;
    Object.assign(save.heroes[0],{level:7,xp:300,xpNext:600});
    const legacy=gameContext().g;assert(legacy.loadSavedRun(save));
    assert.equal(legacy.heroes[0].skills.rankOrigin,7);
    assert.equal(P.growth(7,7),6);assert.equal(P.growth(100,7),P.growth(100));
    assert.equal(P.points(legacy.heroes[0]),7);assert.equal(legacy.heroes[0].xp,P.need(7)/2);
    console.log("OK | Atributos · limites, conversão de armadura em vida sem curar, orçamento, revisão, salvamento e XP legado");
  }
  {
    const {g,h}=arena460("kirk");
    let last=0,hp=0,dmg=0;
    for(let f=1;f<=40;f++){
      g.loadFloor(f);assert.equal(P.cap(h),Math.ceil(f/10)*25);
      const e=g.spawnEnemy("skeleton",300,210);
      assert(e.level>last&&e.maxHp>hp&&e.dmg>=dmg,"nível e escala do andar "+f);
      last=e.level;hp=e.maxHp;dmg=e.dmg;
      P.scale(e,40);assert.equal(e.maxHp,hp);assert.equal(e.dmg,dmg);
      for(const row of g.zones.flatMap(z=>z.waves.flat())){
        const def=w.ENEMY_DEFS[row.type];if(def?.noLoot)continue;
        h.gainXp(P.reward({def,isElite:!!row.elite},f),null);
      }
      if(!(f%10))assert.equal(h.level,f*2.5,"XP das ondas do setor "+f/10);
    }
    assert.equal(last,100);assert.equal(P.points(h),100);
    h.gainXp(300000,g);assert.equal(h.level,100);assert.equal(h.xp,0);
    assert(P.rank(15,false,true)>P.rank(15,true,false));assert(P.rank(15,true,false)>P.rank(15));
    console.log("OK | Campanha · ondas de 40 andares, tetos 25/50/75/100 e escala crescente de inimigos sem duplicação");
  }
  const host=gameContext(),guest=gameContext(),aNet=host.g.netCoop,bNet=guest.g.netCoop;
  try{
    host.g.selectedHeroId="dravok";host.g.startNewRun();
    await aNet.createRoom({isPublic:false});await until(()=>aNet.status==="playing","sala de atributos");
    bNet.setMyHero("kirk");await bNet.joinRoom(aNet.roomCode);await until(()=>bNet.status==="playing","P2 na ficha");
    const [h,p]=host.g.heroes;
    h.skills.training=[1,0,0,0,0,0,0,0];h.recalcStats();
    p.gainXp(5000,host.g);
    const enemy=host.g.spawnEnemy("skeleton",220,210);
    aNet.tick(.11);
    await until(()=>guest.g.heroes[1]?.level===25&&guest.g.heroes[1]?.xpNext===p.xpNext,"XP sincronizado");
    const {g,modal}=guest;
    assert(!g.heroes[0].skills.training);
    g.modals.open("equip");click54(guest,"tab-hero",{idx:1});click54(guest,"ar-page",{page:"stats"});
    click54(guest,"ar-rd-adjust",{idx:0,dir:1});click54(guest,"ar-rd-confirm");
    await until(()=>p.skills.training?.[0]===1,"confirmar no anfitrião");
    aNet.tick(.12);
    await until(()=>g.heroes[1]?.skills.training?.[0]===1,"confirmação no cliente");
    assert.equal(g.heroes[1].stats.maxHp,p.stats.maxHp);
    assert(modal.innerHTML.includes("24 PA livres"));
    const se=g.enemies.find(e=>e.uid===enemy.uid);assert(se&&se.level===enemy.level&&se.dmg===enemy.dmg);
    host.g.handleOnlineGuestRpc(1,{act:"armory",data:{training:[99,0,0,0,0,0,0,0],previous:p.skills.training.join()}});
    assert.equal(P.points(p),24);
    click54(guest,"tab-hero",{idx:0});assert(!modal.innerHTML.includes("Ficha completa"));
  }finally{bNet.leaveRoom(true,true);aNet.leaveRoom(true,true);}
  console.log("OK | Atributos online · confirmação no anfitrião, orçamento, privacidade de P1, sincronização de P2 e dos inimigos");
}

function bossEvolution5270(){
  const {g,w,key}=start(25);
  const F=w.Fights;
  const h=g.heroes[0];
  g.heroes[1].hidden=true;
  g.enemies=[];

  // 1. Tirano Glacial (iceBoss, 25F): faster stats, frostRain slows even coldResist, 4 escalating hailstorm thresholds
  assert.equal(w.ENEMY_DEFS.iceBoss.speed,68);
  assert.equal(w.ENEMY_DEFS.iceBoss.windup,0.36);
  assert.equal(w.ENEMY_DEFS.iceBoss.cd,1.18);
  g._spawnWave(g.zones[0],0);
  const ice=g.enemies[0];
  assert.equal(ice.type,"iceBoss");
  ice.duel.cd=0;ice.state="walk";h.x=ice.x-80;h.y=ice.y;h.invuln=0;h.shieldOrbs=0;h.stats.dodgePct=0;
  h.stats.coldResist=true;h.stats.maxHp=h.hp=2000;h.stats.armorPct=55;h.stats.elemResistPct=40;h.level=25;
  F.tick(ice,0.03,g);
  assert.equal(ice.duel.cast.id,"frostRain","iceBoss opener must be frostRain");
  for(let k=0;k<45;k++)F.tick(ice,0.04,g);
  assert(h.coldChill>0&&h.frostSlowTimer>0,"frostRain must apply coldChill and frostSlowTimer even with coldResist");
  // Reset hero HP and verify 4 escalating hailstorm thresholds (80/60/40/20%)
  const counts=[],intervals=[],bursts=[];
  ice.hp=ice.maxHp;ice.duel.cast=null;ice.duel.change=0;ice.duel.nextThresh=0.80;ice.duel.threshTier=0;ice._burstDmg=0;
  for(let tier=1;tier<=4;tier++){
    const targetHp=Math.ceil(ice.maxHp*[0.80,0.60,0.40,0.20][tier-1]);
    // Hit with realistic high burst (below 500k bypass) to clamp at threshold
    ice.hp=Math.min(ice.maxHp,targetHp+500);
    ice.duel.cast=null;ice._burstDmg=0;
    // Deal several capped hits until threshold triggers
    for(let hit=0;hit<12&&ice.duel.threshTier<tier;hit++){
      g.damageEnemy(ice,2000,h,{});
    }
    assert.equal(ice.duel.threshTier,tier,`iceBoss threshold tier ${tier}`);
    assert.equal(ice.hp,targetHp,`iceBoss clamped at ${targetHp}`);
    assert(F.shield(ice),"iceBoss must be IMUNE during hailstorm");
    assert.equal(ice.duel.cast.id,"hailstorm");
    assert.equal(ice.duel.cast.invuln,true);
    assert.equal(ice.duel.cast.tier,tier);
    counts.push(ice.duel.cast.track.count);
    intervals.push(ice.duel.cast.track.interval);
    bursts.push(ice.duel.cast.track.burst||1);
    const packed=JSON.parse(JSON.stringify(F.pack(ice)));
    const unpacked=F.unpack(packed);
    assert.equal(unpacked.cast.invuln,true);
    assert.equal(unpacked.cast.tier,tier);
    // Finish hailstorm cast before next threshold
    ice.duel.cast=null;
  }
  for(let i=1;i<4;i++){
    assert(counts[i]>counts[i-1],`hailstorm count escalates ${counts}`);
    assert(intervals[i]<intervals[i-1],`hailstorm interval decreases ${intervals}`);
  }
  assert(bursts[3]>bursts[0],`hailstorm burst escalates ${bursts}`);

  // 2. All other 7 duel bosses trigger unique invulnerable 20% HP thresholds & escalate on tier 2
  const otherBosses=[
    [5,"irkBoss","bloodStorm"],
    [10,"boss","cinderCataclysm"],
    [15,"guardBoss","royalBarrage"],
    [20,"baronBoss","crimsonDeluge"],
    [30,"dwarfBoss","maskTempest"],
    [35,"krakenBoss","abyssDeluge"],
    [40,"corsairBoss","phantomArmada"],
  ];
  for(const [fl,type,moveId] of otherBosses){
    g.loadFloor(fl);g.enemies=[];g._spawnWave(g.zones[0],0);
    const b=g.enemies[0];
    assert.equal(b.type,type);
    b.duel.change=0;b.duel.cast=null;b.hp=Math.ceil(b.maxHp*0.80)+200;b._burstDmg=0;
    for(let hit=0;hit<10&&b.duel.threshTier<1;hit++)g.damageEnemy(b,2000,h,{});
    assert.equal(b.duel.threshTier,1,`${type} tier 1`);
    assert(F.shield(b),`${type} shield active on threshold 1`);
    assert.equal(b.duel.cast.id,moveId,`${type} move id`);
    b.duel.cast=null;b.hp=Math.ceil(b.maxHp*0.60)+200;b._burstDmg=0;
    for(let hit=0;hit<10&&b.duel.threshTier<2;hit++)g.damageEnemy(b,2000,h,{});
    assert.equal(b.duel.threshTier,2,`${type} tier 2`);
    assert.equal(b.duel.cast.tier,2,`${type} cast tier 2`);
  }

  // 3. Anti-burst (mage delete prevention), anti-tank (~2000 HP), and hero level damage scaling
  g.loadFloor(10);g.enemies=[];
  const mal=g.spawnEnemy("boss",400,210);
  mal.maxHp=mal.hp=10000;mal.duel.base=10000;mal.duel.nextThresh=0.10;mal.duel.cast=null;mal.duel.change=0;mal._burstDmg=0;
  const h0=mal.hp;
  g.damageEnemy(mal,4000,h,{});
  const firstHit=h0-mal.hp;
  assert(firstHit<=1200,`single hit hard-capped <=12% maxHp (got ${firstHit})`);
  const prevHp=mal.hp;
  g.damageEnemy(mal,4000,h,{});
  const secondHit=prevHp-mal.hp;
  mal._burstDmg=mal.maxHp*0.45;
  const thirdBefore=mal.hp;
  g.damageEnemy(mal,4000,h,{});
  const thirdHit=thirdBefore-mal.hp;
  assert(thirdHit<firstHit,`adaptive burst ward reduces sustained burst (${thirdHit} < ${firstHit})`);
  assert(secondHit<=1200);

  const tank=new w.Hero("dravok",200,210,false);
  tank.stats.maxHp=tank.hp=2000;tank.stats.armorPct=55;tank.stats.elemResistPct=40;tank.stats.dodgePct=0;tank.level=25;
  tank.invuln=0;tank.shieldOrbs=0;
  const bp25=F.bossDamagePayload(mal,g,40,tank,{heavy:true});
  tank.takeDamage(bp25.dmg,mal.x,g,true,bp25.hitOpts);
  const tankDmg=2000-tank.hp;
  assert(tankDmg>=250,`2000-HP tank must take meaningful boss damage (got ${tankDmg})`);
  const lowHero=new w.Hero("dravok",200,210,false);
  lowHero.stats.maxHp=lowHero.hp=2000;lowHero.stats.armorPct=55;lowHero.stats.elemResistPct=40;lowHero.level=1;
  const bp1=F.bossDamagePayload(mal,g,40,lowHero,{heavy:true});
  assert(bp25.dmg>bp1.dmg,`level 25 boss payload (${bp25.dmg}) > level 1 (${bp1.dmg})`);

  // 4. O Condenado: sector adaptation S1 < S2 < S3 < S4, new abilities, 20% shield, 20s pacifist preserved
  const cStats=[];
  for(const fl of [3,13,23,33]){
    g.loadFloor(fl);g.enemies=[];
    const c=g.spawnEnemy("condemnedBoss",420,210);
    assert.equal(c.bossHpMult,undefined,"condemnedBoss must not get bossHpMult");
    assert.equal(c.adaptedSector,Math.ceil(fl/10));
    cStats.push({hp:c.maxHp,dmg:c.dmg,lvl:c.level,c});
  }
  for(let i=1;i<4;i++){
    assert(cStats[i].hp>cStats[i-1].hp,"condemned HP increases per sector");
    assert(cStats[i].dmg>cStats[i-1].dmg,"condemned dmg increases per sector");
    assert(cStats[i].lvl>cStats[i-1].lvl,"condemned level increases per sector");
  }
  g.loadFloor(23);g.enemies=[];
  const cond=g.spawnEnemy("condemnedBoss",360,210);
  cond.introTimer=0;cond.wasHitByPlayer=true;cond.crossCd=0;cond.blinkCd=0;cond.sectorSkillCd=0;h.x=260;h.y=210;
  cond.update(0.05,g);
  const labels=cond.zones.map(z=>z.label);
  assert(labels.includes("CRUZ!"),"Condemned must cast CRUZ!");
  assert(labels.includes("ASAS!"),"Condemned must cast ASAS!");
  assert(labels.some(l=>l.includes("S3")),"Condemned S3 must cast S3 skill");
  cond.hp=Math.ceil(cond.maxHp*0.80)+200;cond._burstDmg=0;
  for(let hit=0;hit<10&&cond.threshTier<1;hit++)g.damageEnemy(cond,2000,h,{});
  assert.equal(cond.threshTier,1);
  assert(F.shield(cond),"Condemned must be IMUNE during Sentença");
  // Pacifist 20s exit still works when untouched
  g.condemnedPeace=false;g.condemnedTouched=false;g.condemnedCurseActive=false;
  const pac=g.spawnEnemy("condemnedBoss",360,210);
  pac.introTimer=0;pac.pacificTimer=19.97;pac.update(0.04,g);pac.update(1.5,g);
  assert.equal(g.condemnedPeace,true);

  // 5. Fauno minimap hidden by default, shown only during 4s [F] clue, then hidden again
  g.loadFloor(6);g.faunFloor=6;g.faunSeed=777;g.condemnedPeace=false;
  const m=w.Fauno.enter(g);m.intro=0;m.open=0;m.hint=0;m.cooldown=0;
  const hasMinimap=()=>{
    let seen=false,noop=()=>{},grad=()=>({addColorStop:noop});
    const ctx=new Proxy({save:noop,restore:noop,createRadialGradient:grad,createLinearGradient:grad,fillText(s){if(String(s).includes("MINIMAPA"))seen=true;}},{get:(o,k)=>o[k]??noop});
    w.Fauno.render(g,ctx);return seen;
  };
  assert.equal(hasMinimap(),false,"Fauno minimap hidden when m.hint === 0");
  key("KeyF");w.Fauno.hint(g,0.02);g.input.endFrame();key("KeyF",false);
  assert(m.hint>3.9&&m.hint<=4&&m.cooldown>119.9,"Fauno hint lasts 4s with 120s cd");
  assert.equal(hasMinimap(),true,"Fauno minimap visible while clue is active");
  w.Fauno.hint(g,4.1);
  assert.equal(m.hint,0);
  assert.equal(hasMinimap(),false,"Fauno minimap hides again when clue expires");
  g.maze=null;

  // 6. Anomalies scale HP, level, dmg, speed, antiTank, and tear count by sector + glitch shield at 50%
  const aStats=[];
  for(const fl of [4,14,24,34]){
    g.loadFloor(fl);g.enemies=[];
    g.anomalyDirector.defeatedTotal=0;
    const ab=g.spawnEnemy("anomalyBoss",360,210);
    assert.equal(ab.bossHpMult,undefined,"anomalyBoss must not get bossHpMult");
    assert.equal(ab.anomalySectorMult,Math.ceil(fl/10)+0.5);
    ab.emergence=0;ab.tearCd=0;ab.update(0.02,g);
    aStats.push({hp:ab.maxHp,dmg:ab.dmg,lvl:ab.level,spd:ab.spdMult,tears:ab.tears.length,ab});
  }
  for(let i=1;i<4;i++){
    assert(aStats[i].hp>aStats[i-1].hp,"anomaly HP grows per sector");
    assert(aStats[i].dmg>aStats[i-1].dmg,"anomaly dmg grows per sector");
    assert(aStats[i].lvl>aStats[i-1].lvl,"anomaly level grows per sector");
    assert(aStats[i].spd>aStats[i-1].spd,"anomaly speed grows per sector");
  }
  assert(aStats[2].tears>=2&&aStats[3].tears>=3,"anomaly vertical tears scale in S3/S4");
  const ab3=aStats[2].ab;ab3.hp=Math.ceil(ab3.maxHp*0.50)+100;ab3._burstDmg=0;
  for(let hit=0;hit<10&&!(ab3.bossShieldTimer>0);hit++)g.damageEnemy(ab3,2000,h,{});
  assert(ab3.bossShieldTimer>0&&F.shield(ab3),"anomaly triggers IMUNE glitch shield at 50% HP");

  // 7. Noctoris anomaly drops: 8 items with zero maxMana/manaRegen + 2 unique 0 MP active artifacts working at energy=0
  const I=w.ItemSystem,seen=new Set(),drops=[];
  for(let n=0;n<8;n++){
    const it=I.rollAnomalyArtifact("noctoris",seen);
    assert(it,`Noctoris anomaly drop ${n}`);
    assert(!it.stats.maxMana&&!it.stats.manaRegen,`Noctoris drop ${it.templateId} must have zero wasted mana stats`);
    seen.add(it.templateId);drops.push(it);
  }
  assert.equal(drops[0].templateId,"art_anom_noctoris");
  assert.equal(drops[1].templateId,"anom_noctoris_seal");
  assert.equal(drops[0].activeSkill.mana,0);
  assert.equal(drops[1].activeSkill.mana,0);
  const bNoct=I.createItemInstance("boss_noctoris",0),cNoct=I.createItemInstance("core_noctoris",0);
  assert(!bNoct.stats.maxMana&&!bNoct.stats.manaRegen&&!cNoct.stats.maxMana&&!cNoct.stats.manaRegen);
  g.loadFloor(10);g.selectedHeroId="noctoris";g.startNewRun();g.enemies=[];
  const noct=g.heroes[0];
  noct.equip.artifacts=[drops[0],drops[1],null];noct.recalcStats();
  assert.equal(noct.getSkillSlotMeta("art").cost,0);
  assert.equal(noct.getSkillSlotMeta("art2").cost,0);
  const foe=g.spawnEnemy("skeleton",noct.x+50,noct.y);foe.maxHp=foe.hp=5000;
  noct.energy=0;noct.runes=[];noct.spell={x:noct.x+20,y:noct.y,dx:1,dy:0,stack:[0],held:false,life:1,power:1};
  assert(noct.tryArtifactSkill(g,0),"eclipseRuneNova fires at 0 MP");
  assert(noct.runes.length>=2,"eclipseRuneNova inscribes +2 runes");
  assert(foe.hp<5000,"eclipseRuneNova deals damage");
  const hpAfterFirst=foe.hp;
  assert(noct.tryArtifactSkill(g,1),"lunarRiftSeal fires at 0 MP");
  assert(foe.hp<hpAfterFirst&&foe.slowTimer>0,"lunarRiftSeal deals damage and slows");
  assert(noct.spell.power>1.2,"lunarRiftSeal amplifies active spell");

  console.log("OK | 5.27.0: Tirano Glacial (Chuva Gélida/Granizo 4 fases), 8 chefes 20% IMUNE, anti-burst/anti-tank/nível, Condenado S1-S4, minimapa Fauno 4s, Anomalias S1-S4 e Noctoris 0 MP");
}

async function classes528(){
  const ctx=start(),{w,g,modal}=ctx,P=w.Progression,I=w.ItemSystem;
  const groups={assassin:["kirk","irk","dravok2"],hybrid:["nayel","dravok","alien"],
    tank:["rendall","kingdra","tyler"],mage:["noctoris","thalion"],support:["emilia"]};
  const entry={assassin:[180,125,6],hybrid:[210,137,8],tank:[255,137,12],mage:[165,185,6],support:[177,189,6.75]};
  const blank=()=>Array(8).fill(0);
  assert(!P.profile({id:"adm"}));assert.equal(P.classes.length,5);
  for(const [id,members] of Object.entries(groups)){
    const c=P.classes.find(c=>c.id===id);
    assert.equal(c.members.join(),members.join());assert.equal(c.base.reduce((s,n)=>s+n,0),40);
    assert.equal(new Set(c.specialty).size,3);assert(c.base.every(n=>n>0));
    const reference=I.startingStats(members[0]);
    for(const name of members){
      const h=new w.Hero(name,200,200,false),s=h.stats;
      assert.equal(P.profile(h).id,id);assert.equal(h.def.baseClass,id);
      assert.deepEqual([h.hp,h.energy,s.armorPct],entry[id],name);
      assert.equal(P.points(h),1);
      for(const key of ["maxHp","maxMana","armorPct","speed","atk","critChance","elemPowerPct","manaRegen","cdReductionPct"]){
        assert.equal(I.startingStats(name)[key],s[key],name+" no seletor · "+key);
        assert.equal(s[key],reference[key],name+" · "+key);
      }
      const b=I.computeHeroStats({id:name,def:h.def,level:1});
      assert.equal(b.armorPct,c.base[2]);assert.equal(b.maxHp,h.def.maxHp);
      assert.equal(b.maxMana,h.def.maxEnergy);assert.equal(b.speed,h.def.speed);
      h.level=12;h.skills.training=blank();h.recalcStats();
      const neutral=h.stats;
      for(const [i,[label,key,rate]] of P.keys(h).entries()){
        const a=blank();a[i]=12;h.skills.training=a;h.recalcStats();
        const gain=(h.stats[key]||0)-(neutral[key]||0);
        assert(gain>0,name+" · "+label);
        assert(Math.abs(gain-12*rate)<.501,name+" · ganho em "+label);
      }
      assert.equal(h.hp,entry[id][0]);
    }
  }
  console.log("OK | Cinco classes · 40 pontos por ficha, kit, prévia e oito eixos nos 12 heróis, ADM separado");
  {
    const a=new w.Hero("kirk",200,200,false),b=new w.Hero("tyler",200,200,false);
    for(const h of [a,b]){h.gainXp(5000,null);h.skills.training=[0,0,10,0,0,0,0,0];h.recalcStats();}
    assert.equal(a.stats.armorPct,10);assert.equal(b.stats.armorPct,17);
    assert.equal(P.keys(a)[4][2],P.keys(b)[4][2]*1.25);
    assert.equal(P.keys(a)[4][4],P.keys(b)[4][4]*1.25);
    const king=new w.Hero("kingdra",100,100,false);
    king.mimicId="irk";king.mimicTimer=12;king.recalcStats();
    assert.equal(P.profile(king).name,"Tanque");assert.equal(king.stats.armorPct,12);
    g.heroes=[a,b];g.activeIdx=0;g.generalBag=[];
    g.modals.open("equip");click54(ctx,"ar-page",{page:"stats"});
    assert(modal.innerHTML.includes("Radar de classe Assassino")&&modal.innerHTML.includes("Fichas de classe"));
    assert.equal((modal.innerHTML.match(/class="rd-boost"/g)||[]).length,3);
    click54(ctx,"ar-rd-compare",{value:"tank"});assert(modal.innerHTML.includes("9 / 8")||modal.innerHTML.includes("Tanque · 40 pontos"));
    click54(ctx,"ar-rd-compare",{value:"support"});assert(modal.innerHTML.includes("Força / Cura"));
    assert.equal(P.profile(a).name,"Assassino");assert.equal(P.points(a),15);
    click54(ctx,"ar-rd-adjust",{idx:2,dir:1});assert(modal.innerHTML.includes("Radar de investimento"));
    assert.equal(a.stats.armorPct,10);
    click54(ctx,"tab-hero",{idx:1});
    assert(modal.innerHTML.includes("Radar de classe Tanque"));assert.equal(g.modals.rdDraft[2],10);
    g.modals.close();
    console.log("OK | Comparação de classe, afinidades de 25%, eixos de suporte, troca de herói e mimetismo");
  }
  {
    const h=new w.Hero("tyler",200,200,false);
    h.level=100;h.skills.training=[0,0,100,0,0,0,0,0];h.skills.unlocked=["f_pele","f_vigor"];
    h.recalcStats();assert.equal(h.stats.armorPct,34.25);
    for(const [slot,id] of Object.entries({helmet:"boss_coroa_barao",armor:"trophy_corsairBoss_armor",boots:"inn_4_boots",vestes:"trophy_dhampirBoss_vestes"})){
      const it=I.createItemInstance(id,5);assert(I.canHeroEquipItem(h.id,it));h.equip[slot]=it;
    }
    const hp=h.hp;
    h.skills.training[2]=40;h.recalcStats();assert(h.stats.armorPct<55);
    h.skills.training[2]=48;h.recalcStats();assert.equal(h.stats.armorPct,55);assert(h.stats.armorLife>0);
    assert.equal(h.hp,hp);
    const helm=I.createItemInstance("helm_ferro",2),copy=JSON.parse(JSON.stringify(helm));
    for(let i=0;i<3;i++)assert.equal(I.itemScaledStats(helm).armorPct,2.7);
    assert(I.itemFunctionText(helm).includes("2,7%"));assert.deepEqual(JSON.parse(JSON.stringify(helm)),copy);
    console.log("OK | Armadura · teto difícil com equipamento inicial e alcançável com quatro peças avançadas, sem duplicar reduções");
  }
  const host=gameContext(),guest=gameContext(),net=host.g.netCoop,client=guest.g.netCoop;
  try{
    host.g.selectedHeroId="dravok";host.g.startNewRun();
    await net.createRoom({isPublic:false});await until(()=>net.status==="playing","sala de classes");
    client.setMyHero("dravok2");await client.joinRoom(net.roomCode);await until(()=>client.status==="playing","Dravok em P2");
    const [lead,partner]=host.g.heroes;
    assert.equal(P.profile(lead).name,"Híbrido");assert.equal(P.profile(partner).name,"Assassino");
    partner.gainXp(4000,host.g);net.tick(.11);
    await until(()=>guest.g.heroes[1]?.equip?.weapons?.[1]?.templateId==="start_dravok2_1","kit no convidado");
    const remote=guest.g.heroes[1];
    assert.equal(remote.stats.armorPct,6);
    guest.w.Arsenal.apply(guest.g,1,{training:[0,8,0,0,0,0,0,0],previous:blank().join(),baseClass:"tank"});
    await until(()=>partner.skills.training?.[1]===8,"PA de classe");
    net.tick(.11);await until(()=>remote.skills.training?.[1]===8,"sincronizar afinidade");
    assert.equal(guest.w.Progression.profile(remote).name,"Assassino");
    assert.equal(remote.stats.atk,partner.stats.atk);assert.equal(remote.stats.speed,partner.stats.speed);
  }finally{client.leaveRoom(true,true);net.leaveRoom(true,true);}
  console.log("OK | Classe online · Baltazar e Dravok distintos, kit e afinidades de P2 conforme o personagem");
}

async function run(){
  await classes528();
  bossEvolution5270();
  await radar526();
  await baltazar525();
  bossHpScaling5240();
  await keysAndCardsHardening5230();
  await mapAndRoomFixes5220();
  await attributeScaling5210();
  kingdra520();
  await mobileAppAndGithubOta5190();
  await uiAndOnlineOverhaul5180();
  await loadingScreen5170();
  relics516();
  abyss515();
  await tesouros514();
  await triades513();
  await astral512();
  await kirk511();
  await impostorMinigame5100();
  rose590();
  await nayel580();
  gameplayHud570();
  armory560();
  armory550();
  armory540();martial540();
  bestiary530();chain530();
  vale520();pacts520();powder520();
  sector4MaritimeAndColossalBosses_510();
  sector4Phase1_500();
  faunoEscalation4100();
  initialClinic();reserveClinic();onlineClinic();previousClinic();
  bottleTests();bottlePlaces();favoriteCredit();tremble();academy();separateVials();companionDose();
  healingTempo();supportLimits();allySupport();focusAndStock();catRoster();catBond();catHealing();nineLives();catGear();catSupport();sharedHealing();await onlineCat();
  collapse490();
  cadence460();
  combos460();input460();contact460();
  sprites451();
  soul450();
  mazeCamera431();media431();axe431();guardians431();labyrinth431();admAndMinimap480();
  mimic430();pack430();duels430();fissures430();
  sector420();rendall420();captain420();tavern420();
  update410();route410();await onlineFaun();
  heroes400();account400();spectator400();fallback400();
  mapsAndSettings();expansion();ultimates();buttonsAndRoom();heroRoster();equipment();collapse();anomalies();bosses();routing();await online();
}
run().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
