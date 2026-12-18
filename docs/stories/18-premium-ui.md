# Story 18: Premium UI refresh

**Size:** Medium
**Depends on:** 15
**Status:** Done

## User story

As a user, I want X1 Chat to look polished and modern, so that the app feels like a premium desktop product.

## Acceptance criteria

- [x] Dark theme uses a deep aurora background, glass surfaces, and an indigo-to-violet accent gradient.
- [x] Light theme uses matching soft glass surfaces and a readable indigo-violet accent.
- [x] Sidebar has a brand block, filled gradient New chat button, focused search field, active chat highlight, and icon menu actions.
- [x] Empty state has a gradient headline and glass prompt cards with hover lift.
- [x] User messages use a gradient bubble; assistant replies sit in a soft glass card with a Local badge.
- [x] Composer is a glass surface with a focus glow and a gradient send button.
- [x] Header uses a translucent bar, a model pill, and a status pill.
- [x] Dialogs and menus use blurred backdrops and soft shadows.
- [x] Existing behavior, shortcuts, selectors (`#promptInput`, `#chatForm`), and both themes still work.
- [x] Typecheck and unit tests pass.

## Files touched

- `app/globals.css`
- `components/Sidebar.tsx`
- `components/MessageList.tsx`
- `components/Composer.tsx`
- `components/Header.tsx`
- `components/Dialogs.tsx`
- `desktop/main.cjs` (window background color)

## Testing

- `npm run typecheck`
- `npm test`
- Open the desktop app and check the welcome screen, sidebar, composer, settings dialog, and light theme.
