const crypto = require('crypto');
const { sessionTtlMs } = require('./config');

const users = new Map();
const wallets = new Map();
const sessions = new Map();

function createId(prefix) {
   return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function createUser({ username, email, passwordHash }) {
   const id = createId('usr');
   const createdAt = new Date().toISOString();
   const user = { id, username, email, passwordHash, walletIds: [], createdAt };
   users.set(id, user);
   return user;
}

function findUserByUsername(username) {
   for (const user of users.values()) {
      if (user.username.toLowerCase() === username.toLowerCase()) return user;
   }
   return null;
}

function findUserByEmail(email) {
   for (const user of users.values()) {
      if (user.email.toLowerCase() === email.toLowerCase()) return user;
   }
   return null;
}

function getUserById(id) {
   return users.get(id) || null;
}

function createWallet({ ownerId, label, kind = 'custodial' }) {
   const id = createId('wlt');
   const wallet = {
      id,
      ownerId,
      label,
      kind,
      balanceLamports: 0,
      createdAt: new Date().toISOString()
   };
   wallets.set(id, wallet);
   const owner = getUserById(ownerId);
   if (owner) owner.walletIds.push(id);
   return wallet;
}

function linkExternalWallet({ ownerId, address }) {
   const existing = Array.from(wallets.values()).find(
      (wallet) => wallet.kind === 'external' && wallet.ownerId === ownerId && wallet.address === address
   );
   if (existing) return existing;

   const wallet = {
      id: createId('wlt'),
      ownerId,
      label: 'External wallet',
      kind: 'external',
      address,
      balanceLamports: 0,
      createdAt: new Date().toISOString()
   };
   wallets.set(wallet.id, wallet);
   const owner = getUserById(ownerId);
   if (owner && !owner.walletIds.includes(wallet.id)) owner.walletIds.push(wallet.id);
   return wallet;
}

function getWallet(id) {
   return wallets.get(id) || null;
}

function listWallets(ownerId) {
   return Array.from(wallets.values()).filter((wallet) => wallet.ownerId === ownerId);
}

function adjustWalletBalance(id, lamportsDelta) {
   const wallet = wallets.get(id);
   if (!wallet) return null;
   const next = wallet.balanceLamports + lamportsDelta;
   if (next < 0) return null;
   wallet.balanceLamports = next;
   wallet.updatedAt = new Date().toISOString();
   return wallet;
}

function createSession(userId) {
   const token = crypto.randomBytes(32).toString('hex');
   const expiresAt = Date.now() + sessionTtlMs;
   const session = { token, userId, expiresAt };
   sessions.set(token, session);
   return session;
}

function getSession(token) {
   if (!token) return null;
   const session = sessions.get(token);
   if (!session) return null;
   if (session.expiresAt < Date.now()) {
      sessions.delete(token);
      return null;
   }
   session.expiresAt = Date.now() + sessionTtlMs;
   return session;
}

function purgeExpiredSessions() {
   const now = Date.now();
   for (const [token, session] of sessions.entries()) {
      if (session.expiresAt < now) sessions.delete(token);
   }
}

module.exports = {
   createUser,
   findUserByUsername,
   findUserByEmail,
   getUserById,
   createWallet,
   linkExternalWallet,
   getWallet,
   listWallets,
   adjustWalletBalance,
   createSession,
   getSession,
   purgeExpiredSessions
};
