# mellow. — MessageAPP

A polished React + TypeScript messaging UI evolved from the original iOS Swift / MessageKit project.

## Current capabilities

- Responsive conversation list and chat workspace
- Search conversations by contact name or message text
- Create local demo conversations
- Send messages with Enter (Shift + Enter inserts a newline)
- Browser-local conversation persistence
- Persistent light and dark themes
- Keyboard focus states and reduced-motion support

## Run locally

```bash
npm install
npm run dev
```

## Checks

```bash
npm run lint
npm run build
```

## Important: messaging backend

This repository currently implements a local-only demo. Messages are stored in the current browser's `localStorage`; they are not delivered to another person or synchronized between devices. Real messaging requires a backend with authentication, authorization, message storage, and a real-time transport (for example, WebSockets or a managed messaging service). Do not put private credentials in client-side code.

## Origin

The project began as a Swift iOS app using MessageKit and was later migrated to React, TypeScript, and Vite.
