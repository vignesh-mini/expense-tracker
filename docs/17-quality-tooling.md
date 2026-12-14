# 17 · Quality tooling: lint, format, tests, error boundary

Files covered: `eslint.config.js`, `.prettierrc`, `package.json` (scripts, jest), `src/**/__tests__/*.test.ts`, `src/features/accounts/balances.ts`, `src/components/ErrorBoundary.tsx`, `App.tsx`

## What this lesson adds

An audit pass over the whole app, and the tools that keep it audited:

| Command | What it does |
|---|---|
| `npm run lint` | ESLint with Expo's rules plus Prettier. Flags real bugs (hooks misuse, unused code) and formatting. |
| `npm run lint:fix` | The same, applying every automatic fix (most formatting). |
| `npm run format` | Prettier over everything, for files ESLint does not cover (docs, JSON). |
| `npm test` | Jest over the pure modules: parser, classifier, balances, date helpers. |
| `npm run typecheck` | Unchanged: TypeScript, zero errors. |

Run `lint`, `typecheck` and `test` before calling any change done. `AGENTS.md` says so too.

## ESLint found four real problems

Formatting aside (545 Prettier nits, all auto-fixed), the first lint run found four things worth understanding.

**1. `setState` inside an effect** (`react-hooks/set-state-in-effect`). The list screen reset its search and collapse state in an effect that watched `month`. That renders the stale state once, then renders again with the reset: a wasted frame and a brief flash. The fix is to reset in the *event* instead:

```ts
const changeMonth = (next: string) => {
  setMonth(next);
  setQuery('');
  setOverrides({});
  setAllMode(null);
};
```

Rule of thumb from the React docs: if something should happen *because the user did X*, do it in X's handler. Effects are for synchronising with things outside React.

**2. Reading a ref during render** (`react-hooks/refs`). The dialog kept its `Animated.Value` in `useRef(...).current`. The React Compiler rules forbid touching `.current` while rendering, because a ref is allowed to change without a re-render. A lazy `useState` initializer gives the same "create once, keep forever" behaviour and is render-safe:

```ts
const [progress] = useState(() => new Animated.Value(0));
```

**3. A false positive worth knowing** (`import/namespace`). `Notifications.AndroidImportance` tripped the import plugin, which could not see the enum through the namespace import. A named import is both clearer and lint-clean.

**4. Small style rules** (`readonly T[]` over `ReadonlyArray<T>`, escaped quotes in JSX). Auto-fixed or trivial; the point is that they are now enforced rather than remembered.

## Tests for the pure parts

The test suite has 31 cases and no mocks, because every module under test is a pure function: text in, data out.

- `importParser.test.ts`: the notes grammar, sums, titles with extra `--`, Total mismatches, year inference, junk lines, and `planImport`'s add-or-replace pairing.
- `categorize.test.ts`: a table of titles and expected categories (`it.each`), custom-category priority, the padding trick.
- `balances.test.ts`: opening balances, expense/income/transfer arithmetic, credit cards going negative, unknown accounts ignored.
- `format.test.ts`: month arithmetic, leap years, date validation, amount sanitising, relative times.

One refactor made this possible: the balance arithmetic moved out of the selector into `accounts/balances.ts`. The selector only memoizes it. That is the general recipe for testable Redux code: **selectors memoize, pure functions compute**. When a selector is hard to test, extract the computation.

Jest runs through `jest-expo`, with `moduleNameMapper` translating the `@/` alias and `"types": ["jest"]` in `tsconfig.json` so `describe`/`it`/`expect` type-check. Test files live in `__tests__` folders next to the code they test.

## The error boundary

`ErrorBoundary.tsx` is the app's only class component, because React still offers no hook for catching render errors. It wraps the navigator in `App.tsx`: if any screen throws while rendering, the user sees "Something went wrong" with a Try again button instead of a blank screen, and in development the error message. A shipped app would report the error to a crash service from `componentDidCatch`; that line is marked.

## Smaller fixes from the audit

- The category detail screen showed ₹0 for income sources because day groups keep spent and received apart; it now adds both (a category is always one kind).
- Two selectors nobody used (`selectExpensesForDate`, `selectDateTotal`) were deleted. Dead code is a maintenance cost with no return.
- `coverage/` is git-ignored; `design/` and `.github/` are lint-ignored.

## Self-test

1. Move the reset back into a `useEffect` and watch the list with the React DevTools profiler. How many renders does a month change cause now versus before?
2. Why can `balances.test.ts` import `computeBalances` but not `selectAccountBalances` without mocking Firebase?
3. Throw an error on purpose in `HomeScreen`'s render. What does the user see in a release build without the boundary?
4. Write the test for `selectMonthCashFlow`'s `savingsRate` being `null` with no income. What has to be extracted first?
