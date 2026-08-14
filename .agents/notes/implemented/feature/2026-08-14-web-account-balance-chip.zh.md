# Agent Note：Web 账户余额控件

Status: implemented

[English](2026-08-14-web-account-balance-chip.md) | 中文

## 问题

Web GUI 没有展示 DeepSeek 账户余额的入口，用户只能离开应用去平台控制台查看。余额位于需要 API key 鉴权的接口之后，而 API key 绝不能进入浏览器。

## 决策

**在既有网关上新增一个 `host.balance` RPC**，由服务端请求 DeepSeek 余额接口。契约（`BalanceView`/`BalanceEntry`）与上游响应 1:1 对应，并走标准四象限 wire：方法表、请求/响应 value schema、unary 路由、`IApiClient` 面与 `AbstractApiClient` 实现——编译期锁定的各张表强制每个位置同步补齐。key 在每次调用时通过凭据 seam 按默认引用 `DEEPSEEK_API_KEY` 解析，回退到环境变量——与 `llm-deepseek` provider 使用的数据源一致。缺少凭据以及一切上游失败（非 2xx、载荷畸形、端点不可达）都归入 `internal` 错误码并携带诊断信息；该方法不会抛出异常。

**新增客户端插件 `@deepseek-ai/dsh-client-ui-balance` 渲染该读取**，作为 `sidebar.footer.action` 槽位入驻者（order 0，位于侧边栏底部「设置」旁）。展开态渲染为胶囊并显示金额（`余额 ¥11.51`）；折叠窄栏只显示货币符号图标；悬浮提示展示完整明细（总额 / 充值 / 赠送）。快照生命周期属于组件局部状态；注入面只携带 `loadBalance`，由它解包 RPC，组件不接触传输层。

## 备选方案

**浏览器端直接请求。** 否决：会把 API key 带进浏览器；key 是 `.credentials.yaml` 中的只写密钥。

**在 RPC 网关之外开一条普通 HTTP 路由。** 否决：网关是带 schema 校验、信任围栏与编译期锁定方法表的类型化 client↔host 契约；新表面会绕过这三者。

**复用既有 domain 提供余额**（`credentials.describe` 只报告已配置状态，不返回值）。否决：没有现成方法携带余额，把读取塞进 settings 类 domain 会误导其语义。

## 影响

控件展示默认 DeepSeek 引用对应的账户余额，在挂载与点击时刷新；不轮询，因此页面保持打开期间余额发生变化时需刷新才显示最新值；若部署将 LLM 路由到其他 provider 或其他凭据引用，控件显示失败文案。fixture API client 返回确定性余额，键无关（keyless）的测试通道渲染同一控件。不涉及 session event 或 projection——这是服务端账号读取，回放与会话日志不受影响。
