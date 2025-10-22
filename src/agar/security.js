const crypto = require('crypto');

const SALT_LENGTH = 16;
const ITERATIONS = 120000;
const KEY_LENGTH = 64;
const DIGEST = 'sha512';

function hashPassword(password) {
   const salt = crypto.randomBytes(SALT_LENGTH).toString('hex');
   const derived = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, DIGEST).toString('hex');
   return `${ITERATIONS}:${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
   const [iterations, salt, hash] = storedHash.split(':');
   const derived = crypto.pbkdf2Sync(password, salt, Number(iterations), KEY_LENGTH, DIGEST).toString('hex');
   return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
}

module.exports = {
   hashPassword,
   verifyPassword
};
