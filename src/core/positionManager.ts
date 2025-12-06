import fs from 'fs';
import path from 'path';
import { Position } from '../utils/types.js';

const STATE_PATH = path.resolve('positions.json');

export class PositionManager {
  private positions: Map<string, Position> = new Map();

  constructor() {
    this.load();
  }

  openPosition(position: Position) {
    this.positions.set(position.tokenMint, position);
    this.persist();
  }

  closePosition(tokenMint: string) {
    this.positions.delete(tokenMint);
    this.persist();
  }

  getOpenPositions(): Position[] {
    return Array.from(this.positions.values());
  }

  getPosition(tokenMint: string): Position | undefined {
    return this.positions.get(tokenMint);
  }

  updatePositionMarketState(tokenMint: string, currentPrice: number) {
    const position = this.positions.get(tokenMint);
    if (position) {
      position.lastPnl = (currentPrice - position.entryPrice) / position.entryPrice;
      this.positions.set(tokenMint, position);
      this.persist();
    }
  }

  private persist() {
    fs.writeFileSync(STATE_PATH, JSON.stringify(Array.from(this.positions.values()), null, 2));
  }

  private load() {
    if (fs.existsSync(STATE_PATH)) {
      try {
        const arr: Position[] = JSON.parse(fs.readFileSync(STATE_PATH, 'utf-8'));
        arr.forEach((p) => this.positions.set(p.tokenMint, p));
      } catch (e) {
        // ignore
      }
    }
  }
}
