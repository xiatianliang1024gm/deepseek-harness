# `@deepseek-ai/dsh-tui-app`

[English](README.md) | 中文

dsh 终端界面组合包。[`cordis.patch.yml`](cordis.patch.yml) 直接叠加在 [`dsh-base`](../base/README.md) 之上：提供编码 persona 和工具模式、禁用 HMR（热模块替换）、禁用 base 中进程级 agent-plane 行、挂载 [`dsh-agent-presets`](../../preset/agent-presets/README.md) 名册（随附默认 `standard`）以及仅终端需要的行（`/resume` 投影栈、终端复用器上下文、键盘 ask-user 提供方），并插入本包的 `tui-app` 胶水插件与 [`dsh-tui`](../../tui/tui/README.md) 界面。它不挂载任何 Host、HTTP server、Web runtime 或浏览器插件。

Loader 结算后，胶水插件通过 `ctx.agents` 创建（或恢复）唯一的 `main` 会话，并由名册的默认 agent preset 组合：preset 的 standing scope 提供模型可见的工具、提示词段落与委派后端，与 Web 会话的组合方式完全一致。启动器提供的身份（[`MAIN_SESSION_ID_KEY`](../../tui/tui/src/index.ts)）固定会话 id；恢复时按会话历史记录的 preset 重新组合。随后 `dsh-tui` 拾取已发布的 agent 并打开终端通道。

## 模型体验

persona 与工具目录来自 main 会话组合的 agent preset（默认 `standard`）；本包不贡献任何自己的提示词段落。

#### KV Cache 影响

无；胶水插件不向请求前缀添加任何内容。

## 已知限制与暂缓事项

- **只有一个 main 会话**：终端界面只渲染启动器绑定的 `main` agent；多会话选择不在范围内。
- **必须有名册**：本包禁用了 base 的 agent-plane 行，因此移除 `agent-presets` 行的 profile 会启动一个没有工具的 agent；随附组合始终携带名册。
- **`dsh tui` 才是完整入口**：通过 `dsh --profile tui`（不经过启动器的 TUI 子命令）启动 tui profile 仍然可用，但缺少启动器提供的身份、恢复交接与告别语，因此 `/resume` 的就地交接与恢复命令不可用。
