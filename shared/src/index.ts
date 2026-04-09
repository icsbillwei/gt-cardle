export type { Car, CarTypeFilter, ComparisonResult, Guess } from './types.js';
export type { ParsedRow } from './game.js';
export {
  buildGuess,
  carsFromParseResult,
  compareGuessToTarget,
  filterCars,
  hashDatasetVersion,
  isWinningComparison,
  parseCarCsv,
  selectTargetCar,
} from './game.js';

export { GameRoomState, LaneState } from './schema/GameRoomState.js';
