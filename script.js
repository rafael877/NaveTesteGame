// =====================
// Utilidades de UI
// =====================
const $ = sel => document.querySelector(sel);
const show = el => el.classList.add('visible');
const hide = el => el.classList.remove('visible');

const screens = {
  menu: $('#menu'),
  game: $('#gameScreen'),
  records: $('#recordes'),
  help: $('#help'),
};

// =====================
// DOM refs
// =====================
const selectDifficulty = $('#selectDifficulty');
const selectColor = $('#selectColor');

const startButton = $('#startButton');
const showRecordsButton = $('#showRecordsButton');
const showHelpButton = $('#showHelpButton');
const backToMenuFromRecords = $('#backToMenuFromRecords');
const backToMenuFromHelp = $('#backToMenuFromHelp');
const resetRecordsBtn = $('#resetRecords');

const canvas = $('#gameCanvas');
const ctx = canvas.getContext('2d');

const hudScore = $('#hudScore');
const hudTime = $('#hudTime');
const hudDiff = $('#hudDiff');

const overlay = $('#gameOverOverlay');
const finalScoreEl = $('#finalScore');
const playerNameInput = $('#playerName');
const submitScoreButton = $('#submitScore');
const btnBackToMenu = $('#btnBackToMenu');
const btnReplay = $('#btnReplay');

const listaRecordesEl = $('#listaRecordes');

// =====================
// Armazenamento local
// =====================
function getRecordes(){
  try{
    return JSON.parse(localStorage.getItem('recordesNave') || '[]');
  }catch(e){ return []; }
}
function saveRecordes(list){
  localStorage.setItem('recordesNave', JSON.stringify(list));
}

function renderRecords(){
  const recs = getRecordes().sort((a,b)=>b.score-a.score).slice(0,10);
  listaRecordesEl.innerHTML = '';
  if (recs.length === 0){
    const tr = document.createElement('tr');
    tr.innerHTML = `<td colspan="4" class="muted">(nenhum ainda)</td>`;
    listaRecordesEl.appendChild(tr);
    return;
  }
  recs.forEach((r, i)=>{
    const tr = document.createElement('tr');
    const date = new Date(r.when || Date.now()).toLocaleDateString();
    tr.innerHTML = `<td>${i+1}</td><td>${(r.name||'---').substring(0,10)}</td><td>${r.score}</td><td>${date}</td>`;
    listaRecordesEl.appendChild(tr);
  });
}

// =====================
// Estado do jogo
// =====================
let currentSettings = { difficulty: 'easy', shipColor: '#00ff88' };

let player, bullets, enemies, coins;
let score, gameOver, keys, startTime;
let enemySpawnProb, enemySpeedBase, coinSpawnProb;

function applyDifficulty(diff){
  // Probabilidade e velocidade base variam por dificuldade
  if (diff === 'easy'){
    enemySpawnProb = 0.02;
    enemySpeedBase = 2.0;
    coinSpawnProb = 0.02;
    hudDiff.textContent = 'Dif.: Fácil';
  } else if (diff === 'medium'){
    enemySpawnProb = 0.03;
    enemySpeedBase = 3.0;
    coinSpawnProb = 0.018;
    hudDiff.textContent = 'Dif.: Médio';
  } else {
    enemySpawnProb = 0.04;
    enemySpeedBase = 4.0;
    coinSpawnProb = 0.015;
    hudDiff.textContent = 'Dif.: Difícil';
  }
}

function startGame(){
  player = { x: canvas.width/2 - 16, y: canvas.height - 70, w: 32, h: 32, speed: 5 };
  bullets = [];
  enemies = [];
  coins = [];
  score = 0;
  gameOver = false;
  keys = {};
  startTime = performance.now();

  applyDifficulty(currentSettings.difficulty);
  hudScore.textContent = 'Score: 0';

  // Loops
  requestAnimationFrame(gameLoop);
  requestAnimationFrame(inputLoop);
}

function spawnEnemy(){
  const size = 22;
  const x = Math.random() * (canvas.width - size);
  enemies.push({ x, y: -size, w: size, h: size, speed: enemySpeedBase + Math.random()*1.6 });
}

function spawnCoin(){
  const size = 12;
  const x = Math.random() * (canvas.width - size);
  coins.push({ x, y: -size, w: size, h: size, speed: 2.5 + Math.random()*1.5, value: 5 });
}

function drawPlayer(){
  ctx.fillStyle = currentSettings.shipColor;
  // Nave em formato de triângulo para “cara de nave”
  ctx.beginPath();
  ctx.moveTo(player.x + player.w/2, player.y);
  ctx.lineTo(player.x, player.y + player.h);
  ctx.lineTo(player.x + player.w, player.y + player.h);
  ctx.closePath();
  ctx.fill();
}

function drawBullets(){
  ctx.fillStyle = currentSettings.shipColor;
  bullets.forEach(b=>{
    ctx.fillRect(b.x, b.y, b.w, b.h);
  });
}

function drawEnemies(){
  ctx.fillStyle = '#ff5b5b';
  enemies.forEach(e=>{
    ctx.fillRect(e.x, e.y, e.w, e.h);
  });
}

function drawCoins(){
  ctx.fillStyle = '#ffec99';
  coins.forEach(c=>{
    ctx.beginPath();
    ctx.arc(c.x + c.w/2, c.y + c.h/2, c.w/2, 0, Math.PI*2);
    ctx.fill();
  });
}

function update(){
  if (gameOver) return;

  // Tempo/HUD
  const secs = Math.floor((performance.now() - startTime)/1000);
  hudTime.textContent = 'Tempo: ' + secs + 's';

  // Spawns
  if (Math.random() < enemySpawnProb) spawnEnemy();
  if (Math.random() < coinSpawnProb) spawnCoin();

  // Movimentos
  enemies.forEach(e=> e.y += e.speed);
  coins.forEach(c=> c.y += c.speed);
  bullets.forEach(b=> b.y -= b.speed);

  // Limpeza fora de tela
  enemies = enemies.filter(e=> e.y < canvas.height + e.h);
  coins = coins.filter(c=> c.y < canvas.height + c.h);
  bullets = bullets.filter(b=> b.y > -b.h);

  // Colisões: balas x inimigos
  bullets.forEach((b, bi)=>{
    enemies.forEach((e, ei)=>{
      if (b.x < e.x + e.w && b.x + b.w > e.x && b.y < e.y + e.h && b.y + b.h > e.y){
        score += 10;
        hudScore.textContent = 'Score: ' + score;
        enemies.splice(ei, 1);
        bullets.splice(bi, 1);
      }
    });
  });

  // Colisão: player x inimigos
  enemies.forEach(e=>{
    if (rectIntersect(player, e)){
      endGame();
    }
  });

  // Colisão: player x coins (coletar)
  coins = coins.filter(c=>{
    if (rectIntersect(player, c)){
      score += c.value; // moeda vale 5
      hudScore.textContent = 'Score: ' + score;
      return false; // remove coletada
    }
    return true;
  });

  // Dificuldade incremental leve com o tempo
  if (secs % 20 === 0 && secs > 0){
    enemies.forEach(e=> e.speed *= 1.001);
  }
}

function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawPlayer();
  drawBullets();
  drawEnemies();
  drawCoins();
}

function gameLoop(){
  update();
  draw();
  if (!gameOver) requestAnimationFrame(gameLoop);
}

function inputLoop(){
  handleInput();
  if (!gameOver) requestAnimationFrame(inputLoop);
}

function handleInput(){
  if (keys['ArrowLeft'] || keys['a']) player.x = Math.max(0, player.x - player.speed);
  if (keys['ArrowRight'] || keys['d']) player.x = Math.min(canvas.width - player.w, player.x + player.speed);
  if (keys['ArrowUp'] || keys['w']) player.y = Math.max(0, player.y - player.speed);
  if (keys['ArrowDown'] || keys['s']) player.y = Math.min(canvas.height - player.h, player.y + player.speed);

  // Tiro – fire rate simples
  if (keys[' '] && !keys._fired){
    bullets.push({ x: player.x + player.w/2 - 2, y: player.y - 8, w: 4, h: 10, speed: 8 });
    keys._fired = true;
    setTimeout(()=>{ keys._fired = false; }, 140);
  }
}

function rectIntersect(a, b){
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function endGame(){
  gameOver = true;
  finalScoreEl.textContent = score;
  overlay.style.display = 'flex';
}

// =====================
// Navegação entre telas
// =====================
function goTo(screen){
  Object.values(screens).forEach(hide);
  show(screen);
}

startButton.addEventListener('click', ()=>{
  currentSettings.difficulty = selectDifficulty.value;
  currentSettings.shipColor = selectColor.value;
  goTo(screens.game);
  startGame();
});
showRecordsButton.addEventListener('click', ()=>{
  renderRecords();
  goTo(screens.records);
});
showHelpButton.addEventListener('click', ()=>{
  goTo(screens.help);
});
backToMenuFromRecords.addEventListener('click', ()=> goTo(screens.menu));
backToMenuFromHelp.addEventListener('click', ()=> goTo(screens.menu));

resetRecordsBtn.addEventListener('click', ()=>{
  if (confirm('Tem certeza que deseja zerar os recordes neste navegador?')){
    saveRecordes([]);
    renderRecords();
  }
});

btnBackToMenu.addEventListener('click', ()=> location.reload());
btnReplay.addEventListener('click', ()=> {
  overlay.style.display = 'none';
  goTo(screens.menu);
});

submitScoreButton.addEventListener('click', ()=>{
  const name = (playerNameInput.value || '---').substring(0,10);
  const recs = getRecordes();
  recs.push({ name, score, when: Date.now() });
  saveRecordes(recs);
  alert('Salvo: ' + name + ' — ' + score);
  location.reload();
});

// Teclado
window.addEventListener('keydown', e => { keys = keys || {}; keys[e.key] = true; });
window.addEventListener('keyup', e => { keys = keys || {}; keys[e.key] = false; });

// Iniciar no menu
goTo(screens.menu);
