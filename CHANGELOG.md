# Changelog

All notable, user-visible changes, newest first. The entry format, the categories,
[docs/release/notes-template.md](docs/release/notes-template.md).

<!-- Release notes for v0.15.0 and earlier live in the GitHub Releases. -->


## [1.0.1] - 2026-12-02

> 适配 DSH `>=0.2.2-rc.1 <0.3.0-0`

### 新增功能

- **每条用户消息两个快捷操作。** ⟳ 从此重试：一键回退并自动原样重发（图片一并回填）；✏ 编辑：确认卡提供「编辑重发」（回退并把原文和图片带回输入框）与「回退并还原文件」（同上，并先展示文件影响清单再还原工作区文件）。
- **移除 `/rewind`、`/undo` 命令。** 行内操作已覆盖全部回退模式；第三方 `ctx.dshRewind` 服务改为仅按钮面。

### 问题修复

- **「回退并还原文件」不再被可用性探测顶回模式浮层。** 影响清单现在稳定直开。

**Full Changelog**: https://github.com/TyroneXie/dsh-retry/compare/v1.0.0...v1.0.1

## [1.0.0] - 2026-12-01

> 适配 DSH `>=0.2.2-rc.1 <0.3.0-0`

### 新增功能

- **每条用户消息两个快捷操作。** ⟳ 从此重试：一键回退到该消息并自动原样重发（图片一并回填）；✏ 编辑并重发：回退并把原文带回输入框，改完自己发送。
- **发布为 dsh-retry。** 基于 SiriLee/dsh-rewind（MIT）改造，原插件继续由原作者维护。

**Full Changelog**: https://github.com/TyroneXie/dsh-retry/compare/v0.26.0...v1.0.0

---

上游 dsh-rewind 的历史变更见原仓库：https://github.com/SiriLee/dsh-rewind/blob/main/CHANGELOG.md