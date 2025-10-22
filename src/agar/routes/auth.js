const express = require('express');
const { createUser, findUserByEmail, findUserByUsername, createSession } = require('../store');
const { hashPassword, verifyPassword } = require('../security');

const router = express.Router();

router.post('/register', (req, res) => {
   const { username, email, password } = req.body || {};

   if (!username || !email || !password) {
      return res.status(400).json({ error: 'MISSING_FIELDS' });
   }
   if (findUserByUsername(username)) {
      return res.status(409).json({ error: 'USERNAME_TAKEN' });
   }
   if (findUserByEmail(email)) {
      return res.status(409).json({ error: 'EMAIL_TAKEN' });
   }

   const passwordHash = hashPassword(password);
   const user = createUser({ username, email, passwordHash });
   const session = createSession(user.id);

   return res.status(201).json({
      user: { id: user.id, username: user.username, email: user.email },
      sessionToken: session.token
   });
});

router.post('/login', (req, res) => {
   const { identifier, password } = req.body || {};
   if (!identifier || !password) {
      return res.status(400).json({ error: 'MISSING_FIELDS' });
   }

   const user = findUserByUsername(identifier) || findUserByEmail(identifier);
   if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
   }

   const session = createSession(user.id);
   return res.json({
      user: { id: user.id, username: user.username, email: user.email },
      sessionToken: session.token
   });
});

module.exports = router;
