const { getSession, getUserById } = require('./store');

function requireSession(req, res, next) {
   const token = extractToken(req);
   const session = getSession(token);
   if (!session) return res.status(401).json({ error: 'UNAUTHENTICATED' });
   const user = getUserById(session.userId);
   if (!user) return res.status(401).json({ error: 'UNAUTHENTICATED' });
   req.session = session;
   req.user = user;
   next();
}

function extractToken(req) {
   if (req.headers.authorization?.startsWith('Bearer ')) {
      return req.headers.authorization.slice('Bearer '.length).trim();
   }
   return req.headers['x-session-token'] || req.query.sessionToken || req.body?.sessionToken || null;
}

module.exports = {
   requireSession,
   extractToken
};
