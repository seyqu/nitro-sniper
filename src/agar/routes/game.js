const express = require('express');
const { requireSession } = require('../middleware');
const { getWallet } = require('../store');
const { reserveEntry } = require('../solana');

function createGameRouter(gameRoom) {
   const router = express.Router();

   router.use(requireSession);

   router.post('/join', (req, res) => {
      const { walletId } = req.body || {};
      if (!walletId) return res.status(400).json({ error: 'MISSING_WALLET' });

      const wallet = getWallet(walletId);
      if (!wallet || wallet.ownerId !== req.user.id) {
         return res.status(403).json({ error: 'WALLET_NOT_OWNED' });
      }

      if (gameRoom.hasPlayer(req.user.id)) {
         return res.status(409).json({ error: 'ALREADY_IN_GAME' });
      }

      try {
         const reservation = reserveEntry({ walletId, userId: req.user.id });
         const player = gameRoom.addPlayer({ user: req.user, walletId, reservationId: reservation.reservationId });
         return res.status(201).json({ player, state: gameRoom.getStateSnapshot() });
      } catch (error) {
         return res.status(400).json({ error: error.message });
      }
   });

   router.post('/input', (req, res) => {
      const { targetX, targetY } = req.body || {};
      if (typeof targetX !== 'number' || typeof targetY !== 'number') {
         return res.status(400).json({ error: 'INVALID_INPUT' });
      }
      if (!gameRoom.hasPlayer(req.user.id)) {
         return res.status(403).json({ error: 'NOT_IN_GAME' });
      }
      gameRoom.updateTarget(req.user.id, { x: targetX, y: targetY });
      return res.json({ ok: true });
   });

   router.get('/state', (req, res) => {
      res.json(gameRoom.getStateSnapshot());
   });

   router.post('/leave', (req, res) => {
      if (!gameRoom.hasPlayer(req.user.id)) {
         return res.status(400).json({ error: 'NOT_IN_GAME' });
      }
      gameRoom.removePlayer(req.user.id, { eliminate: false });
      res.json({ ok: true });
   });

   return router;
}

module.exports = createGameRouter;
