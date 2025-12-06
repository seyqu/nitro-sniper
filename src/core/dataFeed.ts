import { AxiomWatcher } from '../integrations/axiomWatcher.js';
import { FeatureEngine } from './featureEngine.js';
import { TokenState } from '../utils/types.js';

export class DataFeed {
  constructor(private watcher: AxiomWatcher, private featureEngine: FeatureEngine) {}

  getTokenStates(): TokenState[] {
    return this.watcher.getActiveTokenStates();
  }
}
