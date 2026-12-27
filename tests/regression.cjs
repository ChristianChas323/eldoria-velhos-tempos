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
  assert.match(modal.innerHTML,/↑ \+5,8%/);
  assert.match(modal.innerHTML,/10,8%/);
  const plan=sys.equipPlan(h,it);
  assert(!sys.equipBagItem(h,h.bag,h.bag.length-1,plan.index,"outdated"));
  assert(sys.equipBagItem(h,h.bag,h.bag.length-1,plan.index,plan.old.uid));
  g.modals.inspectUid=plan.old.uid;g.modals.render();
  assert.match(modal.innerHTML,/↓ -5,8%/);
  g.modals.close();g.gold=5000;g.tavernUnlockedThisSector=true;
  const price=sys.getUpgradeCost(it);
  for(let i=0;i<2;i++)g.requestTrade("forge",{uid:it.uid,level:2});
  assert.equal(it.upgradeLevel,3);assert.equal(g.gold,5000-price);
  console.log("OK | comparação, troca com item antigo, forja e custo único");
}
function collapse(){
  const {g}=start(26);
  const a=g.heroes[0];
  a.invuln=200;
  assert(g.collapseEvent.active);
  for(let i=0;i<3610 && g.collapseEvent.active;i++){
    a.x=150+i*5;g.camX=a.x-145;g.collapseEvent.update(.05,g);
  }
  assert(!g.collapseEvent.active && g.stairsOpen);
  assert(g.floorCfg.stairsX<g.floorCfg.worldLen-24);
  a.x=g.floorCfg.stairsX;g.update(.016);assert.equal(g.floor,27);
  console.log("OK | desmoronamento de 180 s e passagem ao andar 27");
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
  const {g,w,key}=gameContext();
  for(const id of ["dravok","kirk","nayel","dravok2","irk","kingdra","thalion"]){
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
  console.log("OK | sete heróis em sala e 56 relíquias compatíveis");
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
    await until(()=>host.heroes.every((h,i)=>JSON.stringify(ids(host,i))===JSON.stringify(ids(guest,i))) &&
      host.gold===guest.gold,"guest "+label);
  }
  await join(guest);
  assert.equal(guest.activeIdx,1);
  host.collapseEvent.update(.05,host);a.tick(.1);
  await until(()=>guest.collapseEvent.obstacles.length>0,"obstacles");
  assert.equal(guest.collapseEvent.obstacles[0].kind,host.collapseEvent.obstacles[0].kind);
  assert(guest.hasTavernAccess());
  guest.modals.open("tavern");guest.modals.tavernTab="shop";guest.modals.render();
  assert(guest.modals.tavernStock.length);
  const hostStart=ids(host,0);
  const it=host.shopStock(3).find(it=>it.templateId==="helm_guarda");
  const has=(g,n)=>g.getHeroBag(n).some(i=>i.templateId===it.templateId);
  for(let i=0;i<2;i++)guest.requestTrade("buy",{id:it.templateId});
  await sync(()=>has(host,1),"compra");
  assert.deepEqual(ids(guest,0),hostStart);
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
  const gold=host.gold,price=w.ItemSystem.getSellPrice(guest.getHeroBag(1)[bagIdx()]);
  assert(price>0);
  const index=bagIdx(), remaining=ids(guest,1).filter(id=>id!==uid).sort();
  host.getHeroBag(1).reverse();
  b.sendRpc("sell-bag",{bIdx:index});b.sendRpc("sell-bag",{bIdx:index});
  await sync(()=>!ids(host,1).includes(uid),"venda");
  assert.equal(host.gold,gold+price);
  assert.deepEqual(ids(guest,0),hostStart);
  assert.deepEqual(ids(guest,1).sort(),remaining);
  assert(!host.transferBagItem(1,0,0,0).ok);
  console.log("OK | andar 26 online, compra, presente, equipamento, forja, venda, repetição e índice desatualizado");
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
  b._sendToHost=send;
  const latest=b.lastSnapshot;
  b._handleGuestMsg({...b.guestSnap,seq:latest-1,floor:1});assert.equal(b.lastSnapshot,latest);assert.equal(guest.floor,26);
  console.log("OK | "+idle+" pacotes de entrada em 10 s ocioso a 60 FPS, ordem e tecla E remota");
  host.loadFloor(3);host.roomScene.enter("s1_catacomb",{});a.tick(.1);
  await until(()=>guest.state==="ROOM","room scene");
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
  // Compare the same four-player payload with and without negotiated item packing.
  const broadcast=a._broadcastToGuests.bind(a);
  let raw;
  a._broadcastToGuests=obj=>{raw=JSON.stringify(obj);};
  a.broadcastFullRpgSync();
  assert.equal(JSON.parse(raw).itemFormat,1);
  const packed=Buffer.byteLength(raw);
  a.players[1].itemFormat=0;a.broadcastFullRpgSync();
  const full=Buffer.byteLength(raw);
  a.players[1].itemFormat=1;a._broadcastToGuests=broadcast;
  assert(packed<full*0.5);
  console.log("OK | sincronização de quatro inventários "+full+" B → "+packed+" B");
  const saved=host._buildSaveDataObject();
  const {g:restored}=gameContext();restored.loadSavedRun(saved);
  assert.equal(restored.heroes.length,4);assert(ids(restored,2).includes(item4));
  console.log("OK | entrada no interior, quatro jogadores, transferência P4 para P3 e salvamento");
  host.roomScene.active=false;host._setState("PLAYING");host.loadFloor(20);
  const boss=host.spawnEnemy("baronBoss",280,210);boss._castGuardian(host,host.heroes[0]);
  const x=host.spawnEnemy("anomalyBoss",230,210),y=host.spawnEnemy("anomalyBoss",310,210);
  y.hp-=100;
  a.tick(.1);
  await until(()=>guest.enemies.some(e=>e.guardianZones?.length),"boss warning");
  const anoms=guest.enemies.filter(e=>e.def.isAnomaly);
  assert.equal(anoms.length,2);assert(anoms[0].hp!==anoms[1].hp);
  host.killEnemy(x,host.heroes[0]);host.killEnemy(y,host.heroes[0]);
  await sync(()=>host.heroes.every(h=>h.anomalyHistory?.length===2),"recompensas individuais");
  assert(guest.heroes.every(h=>new Set(h.anomalyHistory).size===2));
  console.log("OK | efeitos de chefe, vida e recompensas por jogador sincronizados");
  const kept=ids(host,3);
  a._removeGuest(fourth.netCoop.peerId);
  assert(host.heroes[3].isAI);
  fourth.netCoop._resumeGuest();
  await until(()=>a.players.length===4 && !host.heroes[3].isAI,"reconexão");
  assert.deepEqual(ids(host,3),kept);
  assert.equal(host.heroes[3].anomalyHistory.length,2);
  host.enterTavern();a.tick(.1);
  await until(()=>guest.state==="TAVERN","entrada na taverna");
  guest.tavern._openNpcPanel("bramShop",{name:"Bram",accent:"#ffe4aa"});
  const stock=guest.tavern.bramStock[0];
  guest.requestTrade("buy",{id:stock.templateId,learn:true});
  await sync(()=>host.soldStock[2]?.includes(stock.templateId),"NPC");
  assert.equal(guest.getHeroBag(1).at(-1).templateId,stock.templateId);
  assert(!guest.tavern.bramStock.some(i=>i.templateId===stock.templateId));
  host.tavern.leave(false);a.tick(.1);
  await until(()=>guest.state==="PLAYING","saída da taverna");
  assert(!guest.tavern.subPanel);
  console.log("OK | reconexão na sessão, compra em NPC, saída durante comércio");
  for(const g of [fourth,third,guest,host])g.netCoop.leaveRoom(true,true);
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
async function run(){
  buttonsAndRoom();heroRoster();equipment();collapse();anomalies();bosses();routing();await online();
}
run().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
