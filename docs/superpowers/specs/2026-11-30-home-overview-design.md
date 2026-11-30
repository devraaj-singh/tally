# Tally — Home overview (design)

**Date:** 2026-11-30. **Status:** approved by Devraaj in conversation ("yes this is fine") after a text sketch. They declined the visual-mockup offer, so this stays text-only.

## Intent
Home should give an at-a-glance overview of each area of the app (spending, categories, savings, recent activity), as cards that open the matching tab. Today Home is a month total + add form + list.

## Layout
- **Month switcher** at the top (‹ November ›). It updates every month-based card. "Next" is disabled on the current month. Driven by `?month=YYYY-MM`, defaulting through `getActiveMonth`.
- **First screen: a 2×2 grid** of square cards, as the user described (two on top, two below).
  - **Spent:** month total (count-up) and the change vs the previous month (▲/▼ %). If the previous month is 0, show no percentage.
  - **Top category:** a ring showing that category's share of the month total, with emoji, name and amount.
  - **Savings:** total saved across active goals and a progress ring for the goal closest to done. Not month-based; goals are cumulative.
  - **Recent:** the latest 3 transactions in the selected month.
- **Below the grid, scrolling:** wider cards. Spending by category (top 5 bars, rest rolled into "Other"), Daily spending (a bar per day of the month). A Budgets card is added later, only once Budgets exists.
- **Interactions:** tapping a card opens its tab (Spent and Recent go to History for that month, the category cards to Insights, Savings to Savings). Numbers count up and bars grow on load (Framer Motion). A large **+** button opens the add-transaction form in a sheet.

## Goals / non-goals / anti-goals
- Goals: each area visible at a glance; every card is a shortcut; feels quick and responsive.
- Non-goals: no chart library (small hand-drawn SVG/div charts), no new tables, no customizing or reordering cards, no sixth nav tab.
- Anti-goals: logging a transaction becoming noticeably harder than today; a slow page (queries run in parallel; a dashboard-shaped loading skeleton is added).

## Approaches considered
1. **Home becomes the overview, logging behind a + sheet (chosen).** Clean Home; logging costs one extra tap.
2. Keep a compact add form at the top of Home with the cards below. No extra tap, but a long scroll on a phone.
3. A separate Summary tab. Rejected: it crowds the nav to six tabs.

## Data (all existing; builder's calls)
`monthlyTotalCents(month)` and `monthlyTotalCents(prevMonth)`; `breakdownByCategory(month)` (reuse the Uncategorized merge Insights already does, extracted to a shared helper rather than duplicated); `listTransactions({ month })` for Recent and for per-day totals computed in memory; `listGoals()` for Savings. Edge cases: empty month, previous month 0, a single category, no goals, rounding of percentages.

## Sequencing
Built after the nav-speed fix and the multi-user work, because multi-user changes every data function's signature (a `userId` first parameter). The implementation plan is written once multi-user lands so it matches the real signatures.
