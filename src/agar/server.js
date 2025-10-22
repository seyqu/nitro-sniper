const path = require('path');
const express = require('express');
const GameRoom = require('./gameRoom');
const authRouter = require('./routes/auth');
const walletRouter = require('./routes/wallets');
const createGameRouter = require('./routes/game');
const { tickRateMs } = require('./config');
const { purgeExpiredSessions } = require('./store');

const app = express();
const httpPort = process.env.PORT || 3000;

app.use(express.json());

const gameRoom = new GameRoom();

app.get('/healthz', (_req, res) => res.json({ ok: true }));

app.use('/api/auth', authRouter);
app.use('/api/wallets', walletRouter);
app.use('/api/game', createGameRouter(gameRoom));

const publicDir = path.join(__dirname, '..', '..', 'public', 'agar');
app.use('/', express.static(publicDir));

setInterval(() => {
   gameRoom.tick();
   purgeExpiredSessions();
}, tickRateMs);

app.listen(httpPort, () => {
   // eslint-disable-next-line no-console
   console.log(`Agar Solana server listening on :${httpPort}`);
});
