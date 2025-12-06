import { Config, TokenState } from '../utils/types.js';
import { sigmoid, clamp } from '../utils/mathUtils.js';

export const computeRugProbability = (tokenState: TokenState, config: Config): number => {
  const c = config.riskCoefficients;
  const x =
    c.a0 +
    c.a1 * tokenState.rugSupplyShare +
    c.a2 * tokenState.rugSupplyDelta +
    c.a3 * tokenState.concentrationTop3 +
    c.a4 * (1 / (tokenState.liqToMcRatio + 1e-6)) +
    c.a5 * tokenState.betaRugVolume +
    c.a6 * (1 / (tokenState.ageSeconds + 1)) +
    c.a7 * tokenState.buySpeed +
    c.a8 * tokenState.flashPatternScore +
    c.a9 * tokenState.multiWalletScore;
  return clamp(sigmoid(x), 0, 1);
};
