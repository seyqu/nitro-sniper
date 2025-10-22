module.exports = {
   entryFeeLamports: 1_000_000, // ≈ 1 € with mocked rate
   startingMass: 25,
   pelletMass: 1,
   pelletCount: 150,
   boardSize: 4000,
   tickRateMs: 50,
   maxVelocity: 7,
   friction: 0.92,
   sessionTtlMs: 1000 * 60 * 60 * 6,
   worldBounds() {
      const half = this.boardSize / 2;
      return { minX: -half, maxX: half, minY: -half, maxY: half };
   }
};
