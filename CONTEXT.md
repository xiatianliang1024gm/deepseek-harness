# CONTEXT.md — DeepSeek Harness (dsh) 领域词汇表

本文件是术语表,不是规格说明书。只记录已与用户达成一致的领域术语,不含实现细节。

## interaction surface(交互方式 / 交互面)

用户与 agent 核心交互的形态之一。当前存在的 surface:web(浏览器 GUI)、headless(一次性任务)、acp(自动化协议);本会话正在为仓库重新引入 tui。每个 surface 共享同一套 agent 核心(会话、工具、循环),差异只在呈现与输入方式。

## TUI

全屏交互式终端聊天界面,是 interaction surface 的一种:用户在一个终端进程里以对话方式驱动 agent,实时看到流式转录、工具调用卡片和提问对话框。历史上曾作为默认 front door 存在,后被移除,现正被重新引入。

## front door(前门)

用户默认进入的 surface。历史上是 TUI;现在是 web。front door 可以随产品策略变化,不改变 surface 的并列关系。

## profile

`dsh` 启动的组成单元:`$DSH_HOME/profiles/<name>` 下的一组 patch 层(内置模板 `web`、`headless`,本会话新增 `tui`)。profile 只承载 host 平面(注册表、沙箱、持久化、surface 呈现),不决定 agent 组合。

## agent preset(agent 组合)

per-session 的 agent 平面组成:persona、工具、指令在 `dsh-agent-presets` 的 standing scope 下挂载,会话按 scope 父级加入。内置 `standard`/`code`/`minimal`/`cordis`。web 和 TUI 会话都加入某个 preset(默认 `standard`),因此"surface 是什么"与"agent 用什么工具"是两个正交的维度。

## surface 的职责

surface 负责呈现与输入:转录渲染、工具调用卡片、向用户提问的对话框、斜杠命令。它不拥有 agent 生命周期(agent-loop 在 host 平面)。这是旧 TUI 与 rc.5 共同遵守的边界。
