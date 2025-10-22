const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authFeedback = document.getElementById('auth-feedback');
const authSection = document.getElementById('auth-section');
const dashboard = document.getElementById('dashboard');
const walletList = document.getElementById('wallet-list');
const createWalletBtn = document.getElementById('create-wallet');
const connectWalletForm = document.getElementById('connect-wallet');
const joinForm = document.getElementById('join-form');
const joinWalletSelect = document.getElementById('join-wallet');
const topUpButton = document.getElementById('topup-button');
const topUpAmount = document.getElementById('topup-amount');
const joinFeedback = document.getElementById('join-feedback');
const gameSection = document.getElementById('game-section');
const leaveGameButton = document.getElementById('leave-game');
const userNameDisplay = document.getElementById('user-name');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const leaderboardList = document.getElementById('leaderboard-list');

let sessionToken = localStorage.getItem('agarSessionToken') || null;
let currentUser = JSON.parse(localStorage.getItem('agarUser') || 'null');
let isPlaying = false;
let lastInput = 0;
let pollHandle = null;
let gameState = { boardSize: 4000, pellets: [], players: [], leaderboard: [] };

const apiBase = '';

async function api(path, { method = 'GET', body } = {}) {
   const headers = {};
   if (body) headers['Content-Type'] = 'application/json';
   if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;
   const res = await fetch(`${apiBase}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
   });
   if (res.status === 204) return null;
   const data = await res.json().catch(() => ({}));
   if (!res.ok) throw new Error(data.error || 'REQUEST_FAILED');
   return data;
}

function setSession(token, user) {
   sessionToken = token;
   currentUser = user;
   if (token) {
      localStorage.setItem('agarSessionToken', token);
      localStorage.setItem('agarUser', JSON.stringify(user));
   } else {
      localStorage.removeItem('agarSessionToken');
      localStorage.removeItem('agarUser');
   }
   updateUiState();
}

function updateUiState() {
   if (sessionToken && currentUser) {
      authSection.classList.add('hidden');
      dashboard.classList.remove('hidden');
      userNameDisplay.textContent = currentUser.username;
      refreshWallets().catch(console.error);
   } else {
      authSection.classList.remove('hidden');
      dashboard.classList.add('hidden');
      gameSection.classList.add('hidden');
      stopPolling();
      isPlaying = false;
   }
}

function displayAuthError(message) {
   authFeedback.textContent = message || '';
}

loginForm.addEventListener('submit', async (event) => {
   event.preventDefault();
   const formData = new FormData(loginForm);
   try {
   const data = await api('/api/auth/login', {
      method: 'POST',
      body: Object.fromEntries(formData.entries())
   });
      setSession(data.sessionToken, data.user);
      loginForm.reset();
      displayAuthError('Connecté !');
   } catch (error) {
      displayAuthError("Connexion impossible : " + error.message);
   }
});

registerForm.addEventListener('submit', async (event) => {
   event.preventDefault();
   const formData = new FormData(registerForm);
   try {
   const data = await api('/api/auth/register', {
      method: 'POST',
      body: Object.fromEntries(formData.entries())
   });
      setSession(data.sessionToken, data.user);
      registerForm.reset();
      displayAuthError('Compte créé, vous êtes connecté.');
   } catch (error) {
      displayAuthError("Création impossible : " + error.message);
   }
});

createWalletBtn.addEventListener('click', async () => {
   try {
      await api('/api/wallets', { method: 'POST', body: {} });
      await refreshWallets();
   } catch (error) {
      joinFeedback.textContent = error.message;
   }
});

connectWalletForm.addEventListener('submit', async (event) => {
   event.preventDefault();
   const formData = new FormData(connectWalletForm);
   const address = formData.get('address');
   if (!address) return;
   try {
      await api('/api/wallets/connect', { method: 'POST', body: { address } });
      connectWalletForm.reset();
      await refreshWallets();
   } catch (error) {
      joinFeedback.textContent = error.message;
   }
});

topUpButton.addEventListener('click', async () => {
   const walletId = joinWalletSelect.value;
   const amount = Number(topUpAmount.value || '0');
   if (!walletId || amount <= 0) return;
   try {
      await api(`/api/wallets/${walletId}/deposit`, { method: 'POST', body: { eurAmount: amount } });
      joinFeedback.textContent = `+${amount} € simulés sur le wallet.`;
      await refreshWallets();
   } catch (error) {
      joinFeedback.textContent = error.message;
   }
});

joinForm.addEventListener('submit', async (event) => {
   event.preventDefault();
   if (!joinWalletSelect.value) return;
   try {
      const data = await api('/api/game/join', {
         method: 'POST',
         body: { walletId: joinWalletSelect.value }
      });
      isPlaying = true;
      gameSection.classList.remove('hidden');
      joinFeedback.textContent = 'Bonne chance !';
      gameState = data.state;
      startPolling();
   } catch (error) {
      joinFeedback.textContent = error.message;
   }
});

leaveGameButton.addEventListener('click', async () => {
   if (!isPlaying) return;
   try {
      await api('/api/game/leave', { method: 'POST', body: {} });
   } catch (error) {
      console.warn(error);
   }
   isPlaying = false;
   gameSection.classList.add('hidden');
   stopPolling();
   joinFeedback.textContent = 'Partie quittée.';
});

async function refreshWallets() {
   if (!sessionToken) return;
   try {
      const data = await api('/api/wallets');
      renderWallets(data.wallets || []);
   } catch (error) {
      if (error.message === 'UNAUTHENTICATED') {
         setSession(null, null);
      }
   }
}

function renderWallets(wallets) {
   walletList.innerHTML = '';
   joinWalletSelect.innerHTML = '';
   wallets.forEach((wallet) => {
      const item = document.createElement('li');
      const balance = (wallet.balanceLamports / 1_000_000).toFixed(2);
      item.innerHTML = `
         <div><strong>${wallet.label || wallet.kind}</strong></div>
         <div>ID : ${wallet.id}</div>
         <div>Solde (démo) : ${balance} €</div>
      `;
      walletList.appendChild(item);

      const option = document.createElement('option');
      option.value = wallet.id;
      option.textContent = `${wallet.label || wallet.kind} – ${balance} €`;
      joinWalletSelect.appendChild(option);
   });

   if (!wallets.length) {
      walletList.innerHTML = '<li>Aucun wallet pour le moment.</li>';
   }
}

canvas.addEventListener('mousemove', (event) => {
   if (!isPlaying) return;
   const rect = canvas.getBoundingClientRect();
   const x = event.clientX - rect.left;
   const y = event.clientY - rect.top;
   const worldPoint = screenToWorld(x, y);
   const now = performance.now();
   if (now - lastInput < 60) return;
   lastInput = now;
   api('/api/game/input', {
      method: 'POST',
      body: { targetX: worldPoint.x, targetY: worldPoint.y }
   }).catch(() => {});
});

function startPolling() {
   stopPolling();
   pollHandle = setInterval(async () => {
      try {
         const data = await api('/api/game/state');
         gameState = data;
      } catch (error) {
         if (error.message === 'UNAUTHENTICATED') {
            setSession(null, null);
         }
      }
   }, 150);
}

function stopPolling() {
   if (pollHandle) clearInterval(pollHandle);
   pollHandle = null;
}

function render() {
   const { boardSize, pellets, players, leaderboard } = gameState;
   ctx.setTransform(1, 0, 0, 1, 0, 0);
   ctx.clearRect(0, 0, canvas.width, canvas.height);

   const currentPlayer = players.find((p) => p.id === currentUser?.id);
   const cameraX = currentPlayer ? currentPlayer.x : 0;
   const cameraY = currentPlayer ? currentPlayer.y : 0;
   const scale = canvas.width / Math.max(boardSize, 1200);

   drawBackground(boardSize, cameraX, cameraY, scale);
   pellets.forEach((pellet) => drawCircle(pellet.x, pellet.y, 6, 'rgba(0, 255, 180, 0.75)', cameraX, cameraY, scale));

   players.forEach((player) => {
      const radius = player.radius * scale;
      const isSelf = player.id === currentUser?.id;
      drawCircle(player.x, player.y, radius, player.color, cameraX, cameraY, scale, isSelf);
      drawLabel(player.x, player.y, `${player.username} (${Math.round(player.score)})`, cameraX, cameraY, scale);
   });

   renderLeaderboard(leaderboard);

   requestAnimationFrame(render);
}

function drawBackground(boardSize, cameraX, cameraY, scale) {
   ctx.fillStyle = 'rgba(8, 12, 24, 0.95)';
   ctx.fillRect(0, 0, canvas.width, canvas.height);

   const gridSize = 120;
   ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
   ctx.lineWidth = 1;
   const offsetX = ((-boardSize / 2 - cameraX) * scale) % gridSize;
   const offsetY = ((-boardSize / 2 - cameraY) * scale) % gridSize;

   for (let x = offsetX; x < canvas.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
   }

   for (let y = offsetY; y < canvas.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
   }
}

function drawCircle(x, y, radius, color, cameraX, cameraY, scale, highlight = false) {
   const screen = worldToScreen(x, y, cameraX, cameraY, scale);
   ctx.beginPath();
   ctx.fillStyle = color;
   ctx.arc(screen.x, screen.y, Math.max(radius, 6), 0, Math.PI * 2);
   ctx.fill();
   if (highlight) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.stroke();
   }
}

function drawLabel(x, y, text, cameraX, cameraY, scale) {
   const screen = worldToScreen(x, y, cameraX, cameraY, scale);
   ctx.font = '14px Segoe UI';
   ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
   ctx.textAlign = 'center';
   ctx.fillText(text, screen.x, screen.y - 10);
}

function worldToScreen(x, y, cameraX, cameraY, scale) {
   return {
      x: canvas.width / 2 + (x - cameraX) * scale,
      y: canvas.height / 2 + (y - cameraY) * scale
   };
}

function screenToWorld(x, y) {
   const currentPlayer = gameState.players.find((p) => p.id === currentUser?.id);
   const cameraX = currentPlayer ? currentPlayer.x : 0;
   const cameraY = currentPlayer ? currentPlayer.y : 0;
   const scale = canvas.width / Math.max(gameState.boardSize, 1200);
   return {
      x: cameraX + (x - canvas.width / 2) / scale,
      y: cameraY + (y - canvas.height / 2) / scale
   };
}

function renderLeaderboard(entries) {
   leaderboardList.innerHTML = '';
   entries.forEach((entry) => {
      const li = document.createElement('li');
      li.innerHTML = `<span>${entry.username}</span><span>${entry.score}</span>`;
      leaderboardList.appendChild(li);
   });
}

window.addEventListener('resize', () => {
   const cssWidth = canvas.clientWidth || canvas.width;
   const cssHeight = canvas.clientHeight || canvas.height;
   canvas.width = cssWidth * window.devicePixelRatio;
   canvas.height = cssHeight * window.devicePixelRatio;
   ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
});

window.dispatchEvent(new Event('resize'));
updateUiState();
requestAnimationFrame(render);
