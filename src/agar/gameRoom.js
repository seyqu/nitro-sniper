const { boardSize, pelletCount, pelletMass, startingMass, maxVelocity, friction, worldBounds } = require('./config');
const { rewardWinner, refundReservation } = require('./solana');

function randomBetween(min, max) {
   return Math.random() * (max - min) + min;
}

function distance(a, b) {
   const dx = a.x - b.x;
   const dy = a.y - b.y;
   return Math.sqrt(dx * dx + dy * dy);
}

function radiusFromMass(mass) {
   return Math.max(5, Math.sqrt(mass) * 4);
}

class GameRoom {
   constructor() {
      this.players = new Map();
      this.pellets = [];
      this.bounds = worldBounds();
      this.spawnPellets(pelletCount);
   }

   spawnPellets(target) {
      while (this.pellets.length < target) {
         this.pellets.push({
            id: `plt_${Math.random().toString(36).slice(2, 8)}`,
            x: randomBetween(this.bounds.minX, this.bounds.maxX),
            y: randomBetween(this.bounds.minY, this.bounds.maxY)
         });
      }
   }

   addPlayer({ user, walletId, reservationId }) {
      if (this.players.has(user.id)) return this.players.get(user.id);
      const spawnX = randomBetween(this.bounds.minX + 200, this.bounds.maxX - 200);
      const spawnY = randomBetween(this.bounds.minY + 200, this.bounds.maxY - 200);
      const color = `hsl(${Math.floor(Math.random() * 360)}, 70%, 55%)`;
      const player = {
         id: user.id,
         username: user.username,
         walletId,
         reservationId,
         x: spawnX,
         y: spawnY,
         targetX: spawnX,
         targetY: spawnY,
         velocityX: 0,
         velocityY: 0,
         mass: startingMass,
         radius: radiusFromMass(startingMass),
         color,
         score: 0,
         alive: true,
         joinedAt: Date.now()
      };
      this.players.set(player.id, player);
      this.spawnPellets(pelletCount);
      return player;
   }

   removePlayer(playerId, { eliminate = false, winnerId = null } = {}) {
      const player = this.players.get(playerId);
      if (!player) return false;
      this.players.delete(playerId);

      if (!player.reservationId) return true;
      if (eliminate && winnerId && rewardWinner(player.reservationId, winnerId)) return true;
      refundReservation(player.reservationId);
      return true;
   }

   hasPlayer(playerId) {
      return this.players.has(playerId);
   }

   getPlayer(playerId) {
      return this.players.get(playerId) || null;
   }

   updateTarget(playerId, { x, y }) {
      const player = this.players.get(playerId);
      if (!player || !player.alive) return;
      player.targetX = x;
      player.targetY = y;
   }

   tick() {
      this.spawnPellets(pelletCount);

      for (const player of this.players.values()) {
         if (!player.alive) continue;
         const dx = player.targetX - player.x;
         const dy = player.targetY - player.y;
         const distanceToTarget = Math.sqrt(dx * dx + dy * dy) || 1;
         const normX = dx / distanceToTarget;
         const normY = dy / distanceToTarget;
         const speedFactor = Math.max(2, maxVelocity - Math.log(player.mass));

         player.velocityX = player.velocityX * friction + normX * speedFactor * (1 - friction);
         player.velocityY = player.velocityY * friction + normY * speedFactor * (1 - friction);

         player.x += player.velocityX;
         player.y += player.velocityY;

         player.x = Math.max(this.bounds.minX, Math.min(player.x, this.bounds.maxX));
         player.y = Math.max(this.bounds.minY, Math.min(player.y, this.bounds.maxY));

         this.consumePellets(player);
      }

      this.resolveCombats();
   }

   consumePellets(player) {
      const radiusSq = player.radius * player.radius;
      this.pellets = this.pellets.filter((pellet) => {
         const dx = pellet.x - player.x;
         const dy = pellet.y - player.y;
         const distSq = dx * dx + dy * dy;
         if (distSq < radiusSq) {
            player.mass += pelletMass;
            player.radius = radiusFromMass(player.mass);
            player.score += pelletMass;
            return false;
         }
         return true;
      });
   }

   resolveCombats() {
      const players = Array.from(this.players.values()).filter((p) => p.alive);
      for (let i = 0; i < players.length; i++) {
         for (let j = i + 1; j < players.length; j++) {
            const a = players[i];
            const b = players[j];
            const dist = distance(a, b);
            if (dist > Math.max(a.radius, b.radius)) continue;

            const larger = a.mass > b.mass ? a : b;
            const smaller = larger === a ? b : a;

            if (larger.mass < smaller.mass * 1.15) continue;

            larger.mass += smaller.mass * 0.9;
            larger.radius = radiusFromMass(larger.mass);
            larger.score += Math.floor(smaller.score + entryBonus());
            smaller.alive = false;
            this.removePlayer(smaller.id, { eliminate: true, winnerId: larger.walletId });
         }
      }
   }

   getStateSnapshot() {
      const players = Array.from(this.players.values()).map((player) => ({
         id: player.id,
         username: player.username,
         x: player.x,
         y: player.y,
         radius: player.radius,
         color: player.color,
         score: player.score,
         alive: player.alive
      }));

      const leaderboard = players
         .slice()
         .sort((a, b) => b.score - a.score)
         .slice(0, 10)
         .map(({ id, username, score }) => ({ id, username, score }));

      return {
         boardSize,
         pellets: this.pellets,
         players,
         leaderboard
      };
   }
}

function entryBonus() {
   return 10;
}

module.exports = GameRoom;
