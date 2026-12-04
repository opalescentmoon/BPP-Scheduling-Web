---
name: frontend-react-vite
description: Use when creating, editing, refactoring, or debugging React components, hooks, API clients, routing, styling, or Vite/Oxlint configurations inside frontend/.
---

# Frontend Development Rules (`frontend/`)

## Stack & Tooling
- **Framework:** React with Vite (TypeScript)
- **Linter:** Oxlint (`npm --prefix frontend run lint` or `npx oxlint` inside `frontend/`) — do NOT introduce ESLint configs, plugins, or dependencies.
- **Environment Variables:** Vite exposes only variables prefixed with `VITE_` via `import.meta.env.VITE_*`. Never reference `process.env` in frontend source code.

## Project Structure & Conventions
- Keep components modular and single-purpose; colocate component-specific types and styles/utilities cleanly.
- Centralize backend API calls in a dedicated `src/api/` or `src/services/` layer rather than scattering raw `fetch` calls inside UI components.
- Use TypeScript strict typing for component props, API request/response payloads, and state—avoid `any`.
- Handle loading, empty, and error states explicitly on all async data views.

## Backend Integration
- Align frontend TypeScript DTOs/interfaces with the NestJS backend response shapes.
- Never hardcode backend URLs; read the base URL from `import.meta.env.VITE_API_URL` (documented in `frontend/.env.example`).

## Verification Before Finishing
- Run Oxlint and TypeScript type-checking from `frontend/` after code changes:
  - `npm --prefix frontend run lint`
  - `npm --prefix frontend run build` (or `npx tsc --noEmit` inside `frontend/`)
- Fix all Oxlint warnings/errors before concluding a task.