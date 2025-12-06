import { AxiomWatcher } from '../integrations/axiomWatcher.js';
import { Config, TokenState, TokenEvent } from '../utils/types.js';
import { logger } from '../utils/logger.js';

const EPS = 1e-6;

export class FeatureEngine {
  constructor(private watcher: AxiomWatcher, private config: Config) {}

  computeFeatures(baseState: Omit<TokenState, keyof TokenState>): TokenState {
    // placeholder typing helper
    return baseState as TokenState;
  }

  buildTokenState(tokenMint: string, poolAddress: string, price: number, marketCap: number, liquidity: number, createdAt: number): TokenState {
    const events = this.watcher.getRecentEvents(tokenMint);
    const now = Date.now();
    const windowSeconds = 5;
    const recent = events.filter((e) => now - e.timestamp <= windowSeconds * 1000);

    const buyVolume = recent.filter((e) => e.type === 'buy').reduce((acc, e) => acc + e.amount * e.price, 0);
    const sellVolume = recent.filter((e) => e.type === 'sell').reduce((acc, e) => acc + e.amount * e.price, 0);
    const buySpeed = buyVolume > 0 ? recent.filter((e) => e.type === 'buy').length / windowSeconds : 0;

    const ruggerEvents = recent.filter((e) => this.config.ruggers.includes(e.wallet));
    const rugVolume = ruggerEvents.reduce((acc, e) => acc + e.amount * e.price, 0);
    const betaRugVolume = rugVolume / Math.max(buyVolume + sellVolume, EPS);

    const rugSupplyShare = Math.min(1, rugVolume / Math.max(marketCap, EPS));
    const previousRugShare = this.estimatePreviousRugShare(tokenMint, rugSupplyShare);
    const rugSupplyDelta = rugSupplyShare - previousRugShare;

    const concentrationTop3 = Math.min(1, 0.1 * 3); // placeholder until on-chain holdings implemented
    const liqToMcRatio = liquidity / Math.max(marketCap, EPS);
    const ageSeconds = Math.max(0, (now - createdAt) / 1000);

    const flashPatternScore = this.computeFlashPatternScore(ageSeconds, liquidity, ruggerEvents, buyVolume, sellVolume);
    const multiWalletScore = this.computeMultiWalletScore(ruggerEvents, windowSeconds);

    const state: TokenState = {
      tokenMint,
      poolAddress,
      price,
      liquidity,
      marketCap,
      ageSeconds,
      lastUpdated: now,
      rugSupplyShare,
      rugSupplyDelta,
      concentrationTop3,
      liqToMcRatio,
      betaRugVolume,
      buyVolume,
      sellVolume,
      buySpeed,
      flashPatternScore,
      multiWalletScore,
    };

    this.watcher.updateTokenState(state);
    return state;
  }

  private estimatePreviousRugShare(tokenMint: string, current: number): number {
    const events = this.watcher.getRecentEvents(tokenMint);
    if (!events.length) return current;
    const earlier = events.filter((e) => Date.now() - e.timestamp > 5000);
    if (!earlier.length) return current;
    const volume = earlier.reduce((acc, e) => acc + e.amount * e.price, 0);
    const total = events.reduce((acc, e) => acc + e.amount * e.price, 0);
    return total === 0 ? current : volume / total;
  }

  private computeFlashPatternScore(ageSeconds: number, liquidity: number, ruggerEvents: TokenEvent[], buyVolume: number, sellVolume: number): number {
    let score = 0;
    if (ageSeconds < 10) score += 0.4;
    if (liquidity < this.config.minLiquidity) score += 0.3;
    if (ruggerEvents.some((e) => e.amount * e.price > buyVolume * 0.3)) score += 0.3;
    if (sellVolume === 0 && buyVolume > 0) score += 0.1;
    return Math.min(1, score);
  }

  private computeMultiWalletScore(ruggerEvents: TokenEvent[], windowSeconds: number): number {
    if (!ruggerEvents.length) return 0;
    const uniqueWallets = new Set(ruggerEvents.map((e) => e.wallet)).size;
    const bursts = ruggerEvents.filter((e) => Date.now() - e.timestamp < windowSeconds * 1000).length;
    return Math.min(1, (uniqueWallets / 3) * 0.5 + (bursts / 5) * 0.5);
  }
}
