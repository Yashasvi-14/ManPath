# Changelog

## Phase 4: History, Analytics, What-if and Assistant

### Added
- **History** (`/history`, `/history/:id`): paginated list (10 per page, page kept in the address), change since the
  previous assessment, biggest factor per row, and a full detail view that reuses the result screen.
- **Analytics** (`/analytics`): summary, score-over-time chart with the model baseline, one small chart per habit
  (each on its own scale), answer distributions and recent sequences, latest profile, and the backend's insights.
- **What-if** (`/what-if`): starts from the latest assessment, edits habits and behavioural answers (demographics are held
  constant), simulates live after typing pauses, and compares the hypothetical score with both the latest assessment
  (worked out in the app) and the model baseline (from the backend). Never calls `/predict`; nothing is saved.
- **Assistant** (`/assistant`, `/assistant/:id`): saved conversations, a message thread with safe Markdown rendering,
  suggested questions, a visible informational-not-clinical notice, delete with confirmation, a mobile conversation
  drawer, and recovery from failed replies.
- Shared pieces: `Pagination`, `Markdown`, `railScale`, `useDebouncedValue`, a chat test stand-in, and live tests for the
  new backend assumptions.

### Changed
- `assistant/:conversationId?` is one route, so creating a conversation with a first message does not remount the page.
- Query retries reduced to one; the placeholder component was removed now that every screen is real.
- `HabitControl`, `Pagination` and other new controls follow the Phase 2 tokens and light/dark themes.

### Fixed along the way
- The in-flight chat message is kept out of the query cache, so a background refetch can't make it disappear.
- Sending before a conversation's history has loaded is blocked, and a repeated message is not mistaken for its own copy.
- Accessible names for icon-plus-text buttons ("Reset Sleep", "Edit About you") no longer depend on whitespace inside a
  visually hidden span.

### Not changed
Backend, database, migrations, ML artifacts and API contracts. No new dependencies.
