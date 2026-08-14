# 使用终端界面

[English](tui.md) | 中文

终端界面（`dsh tui`）是运行在终端里的交互式编码 Agent：流式转录、工具调用卡片、ask-user 对话框与斜杠命令——无需浏览器。

## 启动

在项目目录中运行：

```sh
dsh tui
```

TUI 会开启一个新会话，其工作目录就是你启动它的目录。如果尚未配置模型，请在 Web UI 的 **Settings → Models** 中配置，或在环境中设置 `DEEPSEEK_API_KEY`；会话会采用默认模型路由。

`dsh tui` 要求 stdin 与 stdout 是交互式 TTY。管道与自动化请改用 headless profile：

```sh
dsh --profile headless "run the tests"
```

## 交互

- 输入提示词并按 **Enter** 发送。Agent 的流式回答、工具调用与结果会渲染为卡片；按 **Ctrl+O** 可折叠、展开或隐藏工具卡片。
- 回合运行中按 **Esc** 取消。
- 当 Agent 向你提问（`ask_user_question`）或请求审批时，TUI 会打开键盘对话框：方向键选择、**Tab** 多选、**Enter** 确认、**Esc** 中止。
- `/help` 列出全部斜杠命令；`/exit` 退出 TUI。

## 恢复会话

每个会话都持久化在 Harness home 下，因此可以跨工作目录存活。要恢复 TUI 刚离开的会话，请运行退出时打印的命令：

```sh
dsh tui --resume <session-id>
```

在 TUI 内，`/resume` 会打开一个可搜索的已持久化会话选择器；选中后终端会交接给该会话并进入其自己的工作目录。

## Agent preset

TUI 从 [agent preset](../../../packages/preset/agent-presets/README.md) 组合模型可见的工具集——随附默认是 `standard`，即完整编码 Agent。你可以在 `$DSH_HOME/.agent-presets` 下编写自己的 preset，并在 `tui` profile 的 `cordis.patch.yml` 中切换默认值。

## 继续阅读

- [配置模型](./providers.md)
- [使用 Web UI](./index.md)
- [其他 CLI 模式](../../../apps/cli/README.md)
- [开发插件](../develop/basic/)
