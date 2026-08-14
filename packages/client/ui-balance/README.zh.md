# @deepseek-ai/dsh-client-ui-balance

[English](README.md) | 中文

余额控件插件（浏览器端部分）：`sidebar.footer.action` 槽位的入驻者（order 0，位于侧边栏底部的「设置」旁），展示当前配置 API key 对应的 DeepSeek 账号余额。控件在挂载时调用 `host.balance` 拉取余额，点击可刷新；展开态渲染为胶囊按钮并显示金额（如 `余额 ¥11.51`），折叠成窄栏时只显示货币符号图标，悬浮提示展示完整明细（总额 / 充值 / 赠送）。读取失败时显示失败文案并保留刷新入口，网关返回的诊断信息显示在悬浮提示中。

快照生命周期属于组件局部状态；注入面只携带一次网络读取（`loadBalance`），它负责解包 RPC，组件本身不接触传输层。服务端通过凭据 seam 按默认引用 `DEEPSEEK_API_KEY`（回退：环境变量）解析 key——与 DeepSeek LLM provider 使用的数据源一致。

`/client` 的导出接口包括插件本体（`apply`/`inject`）、`BalanceChip` 组件与注入读取面类型。

## 模型体验

无。该插件渲染的是服务端账号读取结果，不会触达任何模型请求。

#### KV Cache 影响

无；本插件既不组装也不发送 provider 请求。

## 已知限制与待办

- **仅限 DeepSeek 账号**——读取固定指向 DeepSeek 余额接口，并使用默认的 `DEEPSEEK_API_KEY` 引用；若部署将 LLM 路由到其他 provider 或其他凭据引用，控件会显示失败文案。
- **仅手动刷新**——控件在挂载时与点击时拉取，不轮询；页面保持打开期间余额发生变化时，需刷新后才显示最新值。
