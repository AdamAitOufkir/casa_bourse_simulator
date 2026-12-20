# CasaSim

CasaSim simulates buying and selling stocks listed on the Casablanca Stock Exchange. It breaks down the purchase cost, sale proceeds, and net result in Moroccan dirhams using an adjustable fee schedule.

## Try a simulation

1. Enter the purchase price and number of shares, or enter a budget to calculate the maximum number of shares including fees.
2. Enter a sale price or an expected percentage change. The simulator calculates the other value.
3. Add dividends and a holding period if needed. Open **Barème** (Fee schedule) to adjust the fees and tax assumptions for the scenario.
4. Compare the purchase, sale, and net result breakdowns.

The browser stores the form and fee settings locally. The simulator never places an actual order. The preset comes from the Attijariwafa bank / Wafa Bourse example supplied with the project and may differ from current terms.

## Run locally

With Node.js and npm installed, run these commands from the repository root:

```bash
npm ci
npm run dev
```

Open the URL printed by Vite.

## Code and tests

- [src/App.jsx](src/App.jsx) contains the interface, settings, and results breakdown.
- [src/lib/calculations.js](src/lib/calculations.js) contains the default fee schedule and calculation logic.
- [tests/calculations.test.js](tests/calculations.test.js) covers the maximum quantity for a budget, VAT on commissions, dividends, and custody fees.

```bash
npm test
npm run build
```

Vite writes the static build to `dist/`.
