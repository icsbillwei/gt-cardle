export interface Car {
  id: string;
  brand: string;
  model: string;
  drive: 'FF' | 'FR' | 'MR' | 'RR' | '4WD';
  hp: number;
  weight: number;
  torque: number;
  year: number;
  imgUrl: string;
  carType: 'Street' | 'Race' | 'Tuned';
  country: string;
}

export interface Guess extends Car {
  comparison: ComparisonResult;
}

export type ComparisonResult = {
  brand: 'match' | 'mismatch';
  country: 'match' | 'mismatch';
  drive: 'match' | 'mismatch';
  type: 'match' | 'mismatch';
  year: { status: 'match' | 'close' | 'far'; direction: 'up' | 'down' | null };
  hp: { status: 'match' | 'close' | 'far'; direction: 'up' | 'down' | null };
  torque: { status: 'match' | 'close' | 'far'; direction: 'up' | 'down' | null };
  weight: { status: 'match' | 'close' | 'far'; direction: 'up' | 'down' | null };
};

export type CarTypeFilter = 'Road' | 'Race' | 'Tuner' | 'All';
