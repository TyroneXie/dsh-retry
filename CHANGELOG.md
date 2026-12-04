# Changelog

All notable, user-visible changes, newest first. The entry format, the categories,
[docs/release/notes-template.md](docs/release/notes-template.md).

<!-- Release notes for v0.15.0 and earlier live in the GitHub Releases. -->


## [1.2.0] - 2026-12-04

> 适配 DSH `>=0.2.2-rc.1 <0.3.0-0`

### 新增功能

- **卡住自动重试。** 插件设置新增三项：开关（默认关闭）、超时判定（默认 60 秒）、最多重试次数（默认 2 次）。判定依据是会话事件序号：一整段时间内没有任何新事件、且回合仍在运行，才算卡住——模型只是思考得慢不会误触发。
- **插件说明重写为三条能力**，截图移到功能列表之后，进市场一眼能看清做什么。

**Full Changelog**: https://github.com/TyroneXie/dsh-retry/compare/v1.1.0...v1.2.0

## [1.1.0] - 2026-12-04

> 适配 DSH `>=0.2.2-rc.1 <0.3.0-0`

### 新增功能

- **重试改为宿主侧直接重发。** 回退完成后由宿主把原消息直接投递为新的一轮，不再回填输入框再模拟发送：页面不再跳动，图片也不再重新上传。
- **两个行内操作新增两行悬浮提示。** 悬停显示动作名与一行说明（重试＝回退并原样重发；编辑＝回退后可选编辑重发或还原文件）。

### 问题修复

- **带图片的消息重试不再报「文件尚未上传完成」。** 直接重发复用消息自身的图片引用，绕开了上传与发送之间的竞态。
- **重试不再把图片残留在输入框。** 直接重发的分支现在早于回填逻辑返回，输入框保持原样。

**Full Changelog**: https://github.com/TyroneXie/dsh-retry/compare/v1.0.1...v1.1.0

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