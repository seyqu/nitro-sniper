import { EventEmitter } from 'events';
import { TokenEvent, TokenState, Config } from '../utils/types.js';
import { logger } from '../utils/logger.js';

const WINDOW_MS = 10_000;

export class AxiomWatcher extends EventEmitter {
  private eventsByToken: Map<string, TokenEvent[]> = new Map();
  private tokenStates: Map<string, TokenState> = new Map();

  constructor(private config: Config) {
    super();
  }

  start() {
    logger.info('Axiom watcher initialized (stub). Connect to Axiom websocket here.');
  }

  ingestEvent(event: TokenEvent) {
    const list = this.eventsByToken.get(event.tokenMint) || [];
    list.push(event);
    this.eventsByToken.set(event.tokenMint, list);
    this.pruneEvents(event.tokenMint);
    this.emit('event', event);
  }

  getActiveTokenStates(): TokenState[] {
    return Array.from(this.tokenStates.values());
  }

  updateTokenState(tokenState: TokenState) {
    this.tokenStates.set(tokenState.tokenMint, tokenState);
  }

  getRecentEvents(tokenMint: string): TokenEvent[] {
    this.pruneEvents(tokenMint);
    return this.eventsByToken.get(tokenMint) || [];
  }

  private pruneEvents(tokenMint: string) {
    const now = Date.now();
    const list = this.eventsByToken.get(tokenMint) || [];
    const filtered = list.filter((e) => now - e.timestamp <= WINDOW_MS);
    this.eventsByToken.set(tokenMint, filtered);
  }
}
