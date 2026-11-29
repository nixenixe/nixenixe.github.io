# React + TypeScript + Vite

## Workouts

Signed-in users can open `/workouts` and select **Add workout** to record a
workout date and intervals with time in minutes, incline in percent, and speed in
km/h. Time and speed must be greater than zero; incline can be zero.
The form starts with one interval; intervals can be added and removed, but
at least one is required. Successful saves refresh the workouts, and failed saves
show an error without clearing the form.
All workouts appear in a table below the heading. Each summary row shows the date,
average interval time, and duration-weighted average incline and speed (rounded
to two decimal places). Click a row or its date button to expand or collapse all
intervals. Each workout expands independently; edit and delete do not toggle it.
The workout score sums `speed (km/h) * minutes * (1 + incline / 10)` for every
interval, rounding only the displayed total to two decimal places.
Stats above the table show:

- Overall average score, calculated from unrounded workout scores.
- Recent score change: the latest five workouts versus the previous five
  (requires ten workouts; no percentage is shown for a zero baseline).
- Average intensity: total score divided by total training minutes.
- Weekly training minutes and workout counts, compared with the previous week.
  Weeks run Monday to Sunday in local time; the current week is still in progress.
- Personal best score, total workout duration, and score per minute.
- A chronological score chart with a five-workout rolling average. Each point
  represents one workout; the rolling average starts at the fifth workout.

Stats and the compact chart sit side by side on large screens and stack on
smaller screens.
Progress is independent of table sorting and refreshes after saves and deletions.
Run the calculation tests with `node --test src/scenes/Workouts/utils.test.ts`.

Click the date, average, or score column headers to sort ascending or descending.
The default is newest workout first; unavailable averages sort last in either
direction. Sorting preserves expanded workouts and does not affect the overall
average score.
The Actions column includes edit and delete buttons for each workout. Editing
opens the same form with the existing date and intervals prefilled. Successful
updates and deletions refresh the table, and failures show an error.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
