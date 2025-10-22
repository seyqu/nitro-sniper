const { entryFeeLamports } = require('./config');
const { adjustWalletBalance, getWallet } = require('./store');

const reservations = new Map();

function getLamportsFromEur(eurAmount) {
   const lamportsPerEuro = entryFeeLamports; // Placeholder conversion for demo purposes
   return Math.floor(eurAmount * lamportsPerEuro);
}

function topUpWallet(walletId, eurAmount) {
   const lamports = getLamportsFromEur(eurAmount);
   const wallet = adjustWalletBalance(walletId, lamports);
   if (!wallet) throw new Error('WALLET_NOT_FOUND_OR_FUNDS');
   return wallet;
}

function reserveEntry({ walletId, userId }) {
   const wallet = getWallet(walletId);
   if (!wallet) throw new Error('WALLET_NOT_FOUND');
   if (!adjustWalletBalance(walletId, -entryFeeLamports)) throw new Error('INSUFFICIENT_FUNDS');
   const reservationId = `${userId}:${Date.now()}`;
   const reservation = { reservationId, walletId, userId, lamports: entryFeeLamports };
   reservations.set(reservationId, reservation);
   return reservation;
}

function refundReservation(reservationId) {
   const reservation = reservations.get(reservationId);
   if (!reservation) return false;
   adjustWalletBalance(reservation.walletId, reservation.lamports);
   reservations.delete(reservationId);
   return true;
}

function rewardWinner(reservationId, winnerWalletId) {
   const reservation = reservations.get(reservationId);
   if (!reservation) return false;
   adjustWalletBalance(winnerWalletId, reservation.lamports);
   reservations.delete(reservationId);
   return true;
}

module.exports = {
   entryFeeLamports,
   topUpWallet,
   reserveEntry,
   refundReservation,
   rewardWinner
};
