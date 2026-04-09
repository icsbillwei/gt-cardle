import Papa from 'papaparse';
import seedrandom from 'seedrandom';
import type { Car, CarTypeFilter, ComparisonResult, Guess } from './types.js';

const VALID_DRIVES = ['FF', 'FR', 'MR', 'RR', '4WD'] as const;

export interface ParsedRow {
  brand: string;
  model: string;
  drive: string;
  hp: string;
  weight: string;
  torque: string;
  year: string;
  img_url: string;
  car_type: string;
  country: string;
}

function normalizeDrive(drive: string): Car['drive'] | null {
  const normalized = drive.toUpperCase().trim();
  if (VALID_DRIVES.includes(normalized as Car['drive'])) {
    return normalized as Car['drive'];
  }
  return null;
}

/** Build car list from PapaParse result (browser or server). */
export function carsFromParseResult(results: Papa.ParseResult<ParsedRow>): Car[] {
  const cars: Car[] = [];

  for (let i = 0; i < results.data.length; i++) {
    const row = results.data[i];

    if (
      !row.brand ||
      !row.model ||
      !row.drive ||
      !row.hp ||
      !row.weight ||
      !row.torque ||
      !row.year ||
      !row.img_url ||
      !row.car_type
    ) {
      continue;
    }

    const drive = normalizeDrive(row.drive);
    if (!drive) continue;

    const hp = parseInt(row.hp, 10);
    const weight = parseInt(row.weight, 10);
    const torque = parseInt(row.torque, 10);
    const year = parseInt(row.year, 10);

    if (isNaN(hp) || isNaN(weight) || isNaN(torque) || isNaN(year)) continue;

    const carTypeUpper = row.car_type.trim();
    let carType: Car['carType'];
    if (carTypeUpper === 'Street' || carTypeUpper === 'Race' || carTypeUpper === 'Tuned') {
      carType = carTypeUpper;
    } else {
      continue;
    }

    cars.push({
      id: `${row.brand}-${row.model}-${row.year}-${i}`,
      brand: row.brand.trim(),
      model: row.model.trim(),
      drive,
      hp,
      weight,
      torque,
      year,
      imgUrl: row.img_url.trim(),
      carType,
      country: row.country?.trim() || '🏳️',
    });
  }

  return cars;
}

/** Parse CSV text (Node or browser). */
export function parseCarCsv(csvText: string): Car[] {
  const results = Papa.parse<ParsedRow>(csvText, {
    header: true,
    skipEmptyLines: true,
  });
  return carsFromParseResult(results);
}

export function filterCars(cars: Car[], filter: CarTypeFilter): Car[] {
  switch (filter) {
    case 'Road':
      return cars.filter((car) => car.carType === 'Street');
    case 'Race':
      return cars.filter((car) => car.carType === 'Race');
    case 'Tuner':
      return cars.filter((car) => car.carType === 'Tuned');
    case 'All':
    default:
      return cars;
  }
}

export function selectTargetCar(cars: Car[], seed: string): Car {
  const rng = seedrandom(seed);
  const index = Math.floor(rng() * cars.length);
  return cars[index]!;
}

export function compareGuessToTarget(guess: Car, target: Car): ComparisonResult {
  const yearDelta = guess.year - target.year;
  const hpDelta = guess.hp - target.hp;
  const torqueDelta = guess.torque - target.torque;
  const weightDelta = guess.weight - target.weight;

  const getNumericComparison = (
    delta: number,
    closeThreshold: number
  ):
    | { status: 'match'; direction: null }
    | { status: 'close' | 'far'; direction: 'up' | 'down' } => {
    if (delta === 0) {
      return { status: 'match', direction: null };
    }
    if (Math.abs(delta) <= closeThreshold) {
      return {
        status: 'close',
        direction: delta > 0 ? 'down' : 'up',
      };
    }
    return {
      status: 'far',
      direction: delta > 0 ? 'down' : 'up',
    };
  };

  return {
    brand: guess.brand === target.brand ? 'match' : 'mismatch',
    country: guess.country === target.country ? 'match' : 'mismatch',
    drive: guess.drive === target.drive ? 'match' : 'mismatch',
    type: guess.carType === target.carType ? 'match' : 'mismatch',
    year: getNumericComparison(yearDelta, 2),
    hp: getNumericComparison(hpDelta, 20),
    torque: getNumericComparison(torqueDelta, 20),
    weight: getNumericComparison(weightDelta, 50),
  };
}

export function isWinningComparison(c: ComparisonResult): boolean {
  return (
    c.brand === 'match' &&
    c.drive === 'match' &&
    c.type === 'match' &&
    c.year.status === 'match' &&
    c.hp.status === 'match' &&
    c.torque.status === 'match' &&
    c.weight.status === 'match'
  );
}

export function buildGuess(car: Car, target: Car): Guess {
  const comparison = compareGuessToTarget(car, target);
  return { ...car, comparison };
}

export function hashDatasetVersion(csvText: string): string {
  let h = 0;
  for (let i = 0; i < csvText.length; i++) {
    h = (Math.imul(31, h) + csvText.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(16);
}
