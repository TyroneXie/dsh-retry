# dsh-retry

DeepSeek Harness 插件：**每条用户消息一键「从此重试」或「编辑并重发」**。<br />回退到该消息（图片一并还原），⟳ 原样自动重发，✏ 带着原文回到输入框修改后发送——Codex / Claude Code 风格的消息级重试。

[English](README.md) | 中文

[![npm version](https://img.shields.io/npm/v/dsh-retry.svg)](https://www.npmjs.com/package/dsh-retry)
[![npm downloads](https://img.shields.io/npm/dt/dsh-retry.svg)](https://www.npmjs.com/package/dsh-retry)
[![tests](https://github.com/TyroneXie/dsh-retry/actions/workflows/ci.yml/badge.svg)](https://github.com/TyroneXie/dsh-retry/actions/workflows/ci.yml)

## 三条能力

1. **卡住自动重试** — 插件设置里开启后，一轮对话超过设定时长（默认 60 秒）没有任何新输出，自动回退并重发；重试次数可配（默认 2 次）。
2. **一键重试** — 每条用户消息旁的 ⟳ 按钮，点一下立即回退并原样重发，文字与图片一并带回，不经过输入框。
3. **回退会话与文件** — ✏ 可选「编辑重发」（回退并回填输入框）或「回退并还原文件」（先列出受影响文件，确认后还原工作区）。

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