const express = require('express');
const { requireSession } = require('../middleware');
const { createWallet, linkExternalWallet, listWallets, getWallet } = require('../store');
const { topUpWallet } = require('../solana');

const router = express.Router();

router.use(requireSession);

router.get('/', (req, res) => {
   res.json({ wallets: listWallets(req.user.id) });
});

router.post('/', (req, res) => {
   const { label } = req.body || {};
   const wallet = createWallet({ ownerId: req.user.id, label: label || 'Custodial wallet' });
   res.status(201).json({ wallet });
});

router.post('/connect', (req, res) => {
   const { address } = req.body || {};
   if (!address) return res.status(400).json({ error: 'MISSING_ADDRESS' });
   const wallet = linkExternalWallet({ ownerId: req.user.id, address });
   res.status(201).json({ wallet });
});

router.post('/:walletId/deposit', (req, res) => {
   const { walletId } = req.params;
   const { eurAmount } = req.body || {};
   if (typeof eurAmount !== 'number' || eurAmount <= 0) {
      return res.status(400).json({ error: 'INVALID_AMOUNT' });
   }
   const wallet = getWallet(walletId);
   if (!wallet || wallet.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'WALLET_NOT_OWNED' });
   }
   try {
      const updated = topUpWallet(walletId, eurAmount);
      res.json({ wallet: updated });
   } catch (error) {
      res.status(400).json({ error: error.message });
   }
});

module.exports = router;
