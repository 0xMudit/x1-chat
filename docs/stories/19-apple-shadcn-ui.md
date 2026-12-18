# Story 19: Apple-style dark UI with shadcn/ui components

**Size:** Medium
**Depends on:** 18
**Status:** Done

## User story

As a user, I want X1 Chat to use a clean Apple-style dark interface built from shadcn/ui components, so that every screen feels consistent and native.

## Acceptance criteria

- [x] `components.json` is present and the app uses shadcn/ui conventions (CSS variables, `cn` helper, `components/ui` primitives).
- [x] shadcn/ui components exist under `components/ui`: button, input, textarea, label, badge, card, separator, switch, tooltip, kbd, dialog, alert-dialog, select, and dropdown-menu.
- [x] The dark theme uses a black canvas, graphite translucent surfaces, system blue accent, hairline borders, and SF-style system fonts.
- [x] The light theme uses matching macOS light tokens.
- [x] Sidebar uses Button, Input, DropdownMenu, AlertDialog, and Separator.
- [x] Header uses Select for the model picker, DropdownMenu for export, Tooltip for icon buttons, and Badge for status and speed.
- [x] Welcome cards use Card-style glass tiles with icon buttons.
- [x] User messages use an Apple Messages-style blue bubble; assistant replies use plain text with icon action buttons.
- [x] Composer is a floating glass bar with a circular send button and Kbd hints.
- [x] Settings uses Dialog, Label, Input, Textarea, and Switch. Shortcuts and model info use Dialog.
- [x] All existing behavior and selectors still work (`#promptInput`, `#chatForm`, `qq-perf`, shortcuts, import/export, themes).
- [x] Typecheck and unit tests pass.

## Files touched

- `components/ui/*` (new shadcn/ui primitives)
- `components/Sidebar.tsx`, `Header.tsx`, `MessageList.tsx`, `Composer.tsx`, `Dialogs.tsx`, `ErrorBoundary.tsx`
- `app/page.tsx`, `app/layout.tsx`, `app/globals.css`
- `tailwind.config.ts`, `components.json`, `postcss.config.js`, `package.json`
- `desktop/main.cjs`, `public/manifest.json`

## Testing

- `npm run typecheck`
- `npm test`
- `npm run build`
- Open the desktop app and check the sidebar, welcome screen, composer, dropdowns, dialogs, and light theme.
