import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type Car,
  filterCars,
  hashDatasetVersion,
  parseCarCsv,
  selectTargetCar,
  type CarTypeFilter,
} from '@gtguessr/shared';

const __dirname = dirname(fileURLToPath(import.meta.url));
const csvPath = join(__dirname, '..', 'data', 'gt6_year_updated.csv');

const csvText = readFileSync(csvPath, 'utf-8');
const allCars = parseCarCsv(csvText);
const datasetVersion = hashDatasetVersion(csvText);

const carById = new Map<string, Car>();
for (const c of allCars) {
  carById.set(c.id, c);
}

export function getCarDb(): {
  allCars: Car[];
  carById: Map<string, Car>;
  datasetVersion: string;
} {
  return { allCars, carById, datasetVersion };
}

export function getFilteredCars(filter: CarTypeFilter): Car[] {
  return filterCars(allCars, filter);
}

export function pickTarget(filter: CarTypeFilter, seed: string): Car {
  const pool = getFilteredCars(filter);
  if (pool.length === 0) {
    throw new Error('No cars match filter');
  }
  return selectTargetCar(pool, seed);
}
