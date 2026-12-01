# dsh-retry

DeepSeek Harness 插件：**每条用户消息一键「从此重试」或「编辑并重发」**。<br />回退到该消息（图片一并还原），⟳ 原样自动重发，✏ 带着原文回到输入框修改后发送——Codex / Claude Code 风格的消息级重试。

[English](README.md) | 中文

[![npm version](https://img.shields.io/npm/v/dsh-retry.svg)](https://www.npmjs.com/package/dsh-retry)
[![npm downloads](https://img.shields.io/npm/dt/dsh-retry.svg)](https://www.npmjs.com/package/dsh-retry)
[![tests](https://github.com/TyroneXie/dsh-retry/actions/workflows/ci.yml/badge.svg)](https://github.com/TyroneXie/dsh-retry/actions/workflows/ci.yml)

## 功能

每条用户消息的操作行有两个快捷按钮：

- **⟳ 从此重试**——一键回退到这条消息并**自动原样重发**：撤回该消息及其后的全部内容（模型上下文与界面同时回退），原文和**图片**自动回到输入框后立即发送。全程无弹窗。
- **✏ 编辑并重发**——回退到这条消息，原文和图片回到输入框并聚焦光标；你修改内容后自己发送。

**进阶用法**：`/rewind`（别名 `/undo`）命令保留完整回退流程——可选「**回退对话和文件**」，把 DSH 文件编辑工具造成的工作区改动一并还原（Claude Code 检查点语义）。

### 特性一览

| 能力 | 说明 |
| --- | --- |
| 一键重试 | 回退 + 图片回填 + 自动重发，一次点击 |
| 原地编辑 | 回退 + 回填输入框，改完自己发 |
| 图片不丢 | 撤回消息的图片完整还原到输入框 |
| 就地回退 | 同一窗口完成，不新建分支、不残留副本 |
| 文件还原 | `/rewind` 可选同时还原工作区文件改动 |
| 安全模型 | 会话日志仅追加标记、从不删改，可审计 |

## 效果预览

每条用户消息的操作行：复制 · **⟳ 从此重试** · **✏ 编辑并重发**

![消息行的两个快捷操作](assets/screenshots/quick-actions.png)

<p align="center"><img src="assets/screenshots/quick-actions-closeup.png" width="260" alt="⟳ 与 ✏ 按钮特写"></p>

## 安装

**命令行**：

```sh
dsh plugin --profile <name> add dsh-retry
```

**图形界面**：**插件**页 → **添加插件** → 填入 `dsh-retry` → 安装。

适配 DSH `>=0.2.2-rc.1 <0.3.0-0`。

## 使用

1. 找到要重试的那条用户消息。
2. 点 **⟳** 直接重发；或点 **✏** 在输入框里改完再发。
3. 需要连文件一起回退时，用 `/rewind` 命令选择「回退对话和文件」。

## 原理

对话回退沿用 dsh-rewind 的「只遮蔽、不删除」设计：往会话日志追加一条规范标记，把目标消息之后的内容从上下文与界面中撤回，日志本身保持 append-only、可审计。文件还原由局部检查点驱动，只追踪 DSH 文件编辑造成的改动。

## 快照管理

文件检查点保存在 `<dsh home>/rewind-snapshots/`，每个会话保留最近 100 个检查点。不用文件还原的话，可在插件配置卡片关闭「快照备份」。详见上游文档：[快照自动清理](docs/snapshot-auto-cleanup.zh.md)。

## 致谢

基于 [SiriLee/dsh-rewind](https://github.com/SiriLee/dsh-rewind)（MIT）改造，回退引擎与检查点机制均来自上游项目，本仓库在此基础上增加消息级重试/编辑交互。上游继续独立维护，欢迎去给原作者点个 star。

## License

[MIT](LICENSE)