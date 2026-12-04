# dsh-retry

A DeepSeek Harness plugin: **one-click retry or edit-and-resend for any earlier user message**.<br />Rewinds to that message (images restored too); ⟳ resends it as-is automatically, ✏ brings the original text back to the composer for editing — Codex / Claude Code style message-level retry.

English | [中文](README.zh.md)

[![npm version](https://img.shields.io/npm/v/dsh-retry.svg)](https://www.npmjs.com/package/dsh-retry)
[![npm downloads](https://img.shields.io/npm/dt/dsh-retry.svg)](https://www.npmjs.com/package/dsh-retry)
[![tests](https://github.com/TyroneXie/dsh-retry/actions/workflows/ci.yml/badge.svg)](https://github.com/TyroneXie/dsh-retry/actions/workflows/ci.yml)

## Three capabilities

1. **Auto-retry a stalled turn** — with it enabled in the plugin settings, a turn that produces no new output for the configured window (60s by default) is rewound and resent. The retry count is configurable (2 by default).
2. **One-click retry** — a ⟳ button on every user message rewinds and resends it as-is, text and images included, without touching the composer.
3. **Rewind conversation or files** — ✏ offers "edit and resend" (rewind and refill the composer) or "rewind and restore files" (lists affected files, then restores the workspace).

## Install

**CLI**:

```sh
dsh plugin --profile <name> add dsh-retry
```

**GUI**: **Plugins** page → **Add plugin** → enter `dsh-retry` → Install.

Requires DSH `>=0.2.2-rc.1 <0.3.0-0`.

## Usage

1. Find the user message to retry.
2. Click **⟳** to resend as-is; or **✏** to edit it in the composer first.
3. To rewind files along with the conversation, use `/rewind` and pick "Rewind conversation and files".

## How it works

Conversation rewind follows dsh-rewind's "mask, never delete" design: a standard marker is appended to the session log, withdrawing everything after the target from both context and UI, while the log stays append-only and auditable. File restore is driven by lightweight local checkpoints that track only DSH file-edit changes.

## Snapshot management

File checkpoints live under `<dsh home>/rewind-snapshots/`, keeping the latest 100 checkpoints per session. Turn off "Snapshot backups" in the plugin's settings card if you don't need file restore. See upstream docs: [Snapshot auto cleanup](docs/snapshot-auto-cleanup.md).

## Credits

Built on [SiriLee/dsh-rewind](https://github.com/SiriLee/dsh-rewind) (MIT) — the rewind engine and checkpoint mechanism come from upstream; this repo adds the message-level retry/edit interactions. Upstream continues to be maintained independently; give the original a star.

## License

[MIT](LICENSE)