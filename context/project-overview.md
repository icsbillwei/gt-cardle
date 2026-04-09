# GTGuessr - Project Overview

## Project Summary

**GTGuessr** is a car guessing game inspired by Wordle, built with React + TypeScript + Vite. Players try to guess a target car from the Gran Turismo 6 car database by making guesses and receiving color-coded feedback on various car attributes.

---

## Tech Stack

| Technology | Purpose |
|------------|---------|
| **React 18** | UI framework |
| **TypeScript** | Type safety |
| **Vite** | Build tool & dev server |
| **Tailwind CSS** | Styling |
| **PapaParse** | CSV parsing |
| **seedrandom** | Seeded random number generation |
| **lucide-react** | Icon library |

---

## Project Structure

```
gt-cardle/
├── public/                    # Static assets
│   ├── bg.png                 # Background image
│   ├── gt_logo.png            # Gran Turismo logo
│   ├── gt6_year.csv           # Car database (original)
│   └── gt6_year_updated.csv   # Car database (used by app)
├── src/
│   ├── components/            # React components
│   │   ├── GameHeader.tsx     # Timer & tries display
│   │   ├── GuessGrid.tsx      # Guess results grid
│   │   ├── Navbar.tsx         # Top navigation bar
│   │   ├── RevealAnswer.tsx   # Answer reveal panel
│   │   ├── SearchBar.tsx      # Car search with autocomplete
│   │   └── SettingsModal.tsx  # Game settings modal
│   ├── hooks/
│   │   └── useGameState.ts    # Main game state management hook
│   ├── types.ts               # TypeScript type definitions
│   ├── App.tsx                # Main application component
│   ├── App.css                # App-specific styles
│   ├── index.css              # Global styles (Tailwind)
│   └── main.tsx               # Entry point
├── context/                   # Documentation (this directory)
└── package.json
```

---

## Core Types

### Car
```typescript
interface Car {
  id: string;                  // Unique identifier
  brand: string;               // Manufacturer
  model: string;               // Model name
  drive: 'FF' | 'FR' | 'MR' | 'RR' | '4WD';  // Drivetrain
  hp: number;                  // Horsepower
  weight: number;              // Weight in kg
  torque: number;              // Torque
  year: number;                // Model year
  imgUrl: string;              // Car image URL
  carType: 'Street' | 'Race' | 'Tuned';  // Car category
  country: string;             // Country flag emoji
}
```

### Guess
Extends `Car` with comparison results against the target car:
```typescript
interface Guess extends Car {
  comparison: {
    brand: 'match' | 'mismatch';
    country: 'match' | 'mismatch';
    drive: 'match' | 'mismatch';
    type: 'match' | 'mismatch';
    year: { status: 'match' | 'close' | 'far'; direction: 'up' | 'down' | null };
    hp: { status: 'match' | 'close' | 'far'; direction: 'up' | 'down' | null };
    torque: { status: 'match' | 'close' | 'far'; direction: 'up' | 'down' | null };
    weight: { status: 'match' | 'close' | 'far'; direction: 'up' | 'down' | null };
  };
}
```

### GameSettings
```typescript
interface GameSettings {
  seed: string;                // Random seed for target car selection
  carTypeFilter: 'Road' | 'Race' | 'Tuner' | 'All';
}
```

---

## Game Mechanics

### How to Play
1. Players search and select a car from the database
2. After each guess, the game shows color-coded feedback:
   - **Green (match)**: Attribute matches the target exactly
   - **Yellow (close)**: Numeric value is within threshold
   - **Red (mismatch/far)**: Attribute doesn't match or numeric value is far off
3. Arrows indicate if the target value is higher (↑) or lower (↓)

### Comparison Thresholds
| Attribute | Close Threshold | Match Condition |
|-----------|-----------------|-----------------|
| Year      | ±2 years        | Exact match     |
| HP        | ±20 HP          | Exact match     |
| Torque    | ±20             | Exact match     |
| Weight    | ±50 kg          | Exact match     |

### Win Condition
All attributes must be exact matches:
- Brand, Country, Drive, Type: exact match
- Year, HP, Torque, Weight: exact match (not just "close")

---

## Key Components

### useGameState Hook (`src/hooks/useGameState.ts`)
Central state management for the game:
- **Data loading**: Fetches and parses CSV car data
- **Car filtering**: Filters by car type (Road/Race/Tuner/All)
- **Target selection**: Uses seeded RNG to pick target car
- **Guess comparison**: Compares guesses to target and generates feedback
- **Timer**: Tracks elapsed time
- **Settings management**: Handles seed and filter changes

### SearchBar (`src/components/SearchBar.tsx`)
- Autocomplete search with smart scoring
- Keyboard navigation (Arrow keys, Enter, Escape)
- Highlights matching text
- Shows car thumbnails and specs in dropdown

### GuessGrid (`src/components/GuessGrid.tsx`)
- 10-column grid showing all guess attributes
- Color-coded cells with icons
- Scrollable on mobile

### SettingsModal (`src/components/SettingsModal.tsx`)
- Configure game seed (for shared games)
- Filter by car type
- Copy seed to clipboard
- Apply changes resets the game

---

## Data Source

The game uses a CSV file (`/gt6_year_updated.csv`) containing Gran Turismo 6 car data with columns:
- `brand` - Car manufacturer
- `model` - Model name
- `drive` - Drivetrain type
- `hp` - Horsepower
- `weight` - Weight in kg
- `torque` - Torque value
- `year` - Model year
- `img_url` - Image URL
- `car_type` - Street/Race/Tuned
- `country` - Country code for flag emoji

---

## Styling

- **Tailwind CSS** for utility-first styling
- **Glassmorphism** effect: `glass` class with backdrop blur
- **Dark theme** with blue/purple accents
- **Responsive design** for mobile and desktop

---

## Build Scripts

```bash
npm run dev       # Start development server
npm run build     # Build for production
npm run preview   # Preview production build
npm run lint      # Run ESLint
```

---

## Features Summary

| Feature | Description |
|---------|-------------|
| 🎮 Gameplay | Wordle-style car guessing |
| 🔍 Search | Smart autocomplete with scoring |
| ⏱️ Timer | Tracks game duration |
| 🎯 Categories | Filter by Road/Race/Tuner/All |
| 🔗 Shareable | Seed system for same target car |
| 🏳️ Country Flags | Visual country indicators |
| 📱 Responsive | Mobile-friendly design |
| 👁️ Reveal | Give up and show answer |
