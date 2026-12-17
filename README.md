# mellow. — MessageAPP

A modern React + TypeScript messaging workspace evolved from the original iOS Swift / MessageKit project, with browser-local persistence, rich media attachments, contact management, and customizable themes.

---

## Screenshots

### Desktop Chat Workspace (Light Theme)
![Desktop chat workspace showing pinned messages, emoji reactions, and read receipts](docs/media/desktop-chat.png)

### Rich Media, Voice Notes & Custom Chat Wallpaper
![Conversation with simulated photo attachment, voice note waveform player, and Soft Aurora wallpaper](docs/media/wallpaper-media.png)

### Contact Search, Management & Private Notes (Dark Theme)
![Contacts management dialog in dark mode showing contact search, profile details, private notes, and blocking](docs/media/dark-contacts-dialog.png)

### Mobile Layout
![Responsive mobile conversation list view](docs/media/mobile-chat.png)

---

## Messaging Demo Videos

### 1. Real-Time Messaging Flow (Reactions, Pinning, Read Receipts & Typing Indicator)
<video src="docs/media/messaging-flow.webm" controls muted playsinline width="100%">
  Your browser does not support embedded WebM video.
</video>

- Direct file: [docs/media/messaging-flow.webm](docs/media/messaging-flow.webm)

### 2. Photo Attachments, Voice Note Recording & Wallpaper Customization
<video src="docs/media/media-voice-messaging.webm" controls muted playsinline width="100%">
  Your browser does not support embedded WebM video.
</video>

- Direct file: [docs/media/media-voice-messaging.webm](docs/media/media-voice-messaging.webm)

---

## Features

- **Messaging & Status Indicators**: Send messages with `Enter` (`Shift + Enter` for a new line), view live `Sent` → `Delivered` → `Read` status updates, and see an animated three-dot typing indicator when contacts respond.
- **Reactions & Message Pinning**: Add emoji reactions (`👍`, `❤️`, `😂`, `😮`, `😢`, `🎉`) to any message and pin important messages to a persistent header bar with one-click jump-to-message highlighting.
- **Simulated Photos & Voice Notes**: Attach preset sample photos or local image files with a full-screen lightbox preview, and record/play back simulated voice notes with live animated waveforms.
- **Conversation Filtering & Organization**: Filter chats by `All`, `Unread`, `Pinned`, or `Archived`; pin, archive, mark as unread, or export any conversation as `.txt` or `.json`.
- **Contact Search & Management**: Search and filter contacts, inspect profile details, set custom nicknames, record searchable private notes/reminders, and block or unblock users.
- **Appearance & Workspace Controls**: Switch between light and dark themes, customize the chat background with preset colors and patterns, or reset demo data and clear history from the sidebar header.

---

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Checks

```bash
npm run lint
npm run build
```

## Storage & Architecture Note

This project currently runs as a client-side local workspace backed by browser `localStorage` (`mymessages.conversations.v1`, `mymessages.theme.v1`, and `mymessages.wallpaper.v1`). Simulated replies, read status transitions, and voice notes are handled locally in the browser without external network calls.

## Origin

Originally built as an iOS Swift app (`IsmayilOfficial/MessageAPP`) using `MessageKit` and `InputBarAccessoryView`, then migrated and expanded into a React, TypeScript, and Vite web application.
