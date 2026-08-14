# Agent Note: Petdex 宠物浮层 —— Web GUI 中的浮动动画伙伴

Status: implemented

English | [中文](2026-08-14-petdex-pet-overlay.md)

## Problem

[petdex](https://github.com/crafter-station/petdex) 桌面应用会浮动一只响应编码代理活动的动画宠物，其公开画廊把每只宠物发布为精灵表图集。dsh web GUI 此前没有伙伴形象承载面：ui-layout 的 `shell.overlay` 列表槽正是为帧级附加条目（徽标、提示条）而存在，但从未有条目入驻，会话界面也没有生动的动画形象。

## Decision

新增客户端插件包 `@deepseek-ai/dsh-client-ui-pet`，向 ui-layout 的 `shell.overlay` 列表槽注册一个附加条目（`ui-pet.floater`）。条目用纯 CSS background-position 关键帧在 petdex 图集几何（192×208 帧、8 列、每行一个动画状态）上渲染所选宠物的精灵表，经典 8×9 与 v2 8×11 图集均可直接使用。九个标准 petdex 状态（idle、running-left/right、waving、jumping、failed、waiting、running、review）构成共享状态表。

图鉴由插件的 host 半部预下载：node 半部声明 `webServer` 注入，在 webserver 上注册同源路由 `/petdex/manifest.json`，并在启动时拉取公开端点 `petdex.dev/api/manifest`（外部协议常量；Node fetch，无浏览器跨域），把缓存 JSON 提供给 GUI。选择器优先取同源镜像，仅在路由缺失时才回退到 petdex 的跨域 URL——完整约 4.5k 只宠物无需从浏览器跨越 CDN 即可加载（其 CORS 头因来源与边缘节点而异）。下载落地前，内置精选宠物（带固定精灵表 URL）作为图鉴与离线兜底。拉取到的图鉴放入非持久化图鉴 store（全值持久化会撑爆 localStorage 配额），经注入 `hooks` 舱交给条目，选择器通过框架唯一的绑定机制（`useCatalog`）订阅。所选 slug 与宠物位置持久化在条目专属 store 的 `dsh.ui.pet` localStorage 键下。

精灵走同一条 host 通道：CDN 通过防盗链（检查 Referer）对浏览器请求返回 403，因此浏览器绝不直接访问 `assets.petdex.dev`。node 半部注册第二条路由 `/petdex/sprites`：优先提供随包分发的本地资源（`assets/` 下 Boba 的 v2 图集），其余由服务端代理 CDN 并带内存缓存。客户端通过 `spriteUrlOf` 解析每个精灵 URL：本地资源优先，CDN URL 改写为代理路径。

交互：单击挥手，双击跳跃，拖动移动（带速度投掷，碰撞视口边缘反弹，空中播放奔跑状态），爪印按钮打开切换面板——展示宠物身份、一次性动画按钮与可搜索宠物网格。宠物通过全局 `useSessions` 席位响应当前会话：代理工作时它等待，有待处理交互时它挥手。

注册走 `ctx.slots.inject('shell.overlay', ...)`：槽声明属于 ui-layout，其激活顺序不受约束，因此贡献等待声明建立并随其一起卸载。

## Alternatives considered

- **专用侧边栏区块**：拒绝——`shell.overlay` 按契约是帧级附加席位；侧边栏条目会与工作区浏览器竞争，而非浮动其上。
- **内置本地宠物精灵**：拒绝——manifest 是外部服务的文档化稳定表面；本地拷贝会腐化并违背画廊的初衷。
- **图鉴放进持久化 store**：拒绝——全值持久化会被约 1.6 MB 的 manifest 撑爆 localStorage 配额；图鉴刻意放在注入 `hooks` 舱的非持久化 store 中。
- **直接 `slots.register` 进 `shell.overlay`**：拒绝——向未声明槽注册会在加载期失败，而 ui-layout 的 apply 顺序不受约束；`slots.inject` 等待实际声明并在重新声明后重跑。
- **浏览器直接拉取 petdex CDN（惰性 manifest）**：拒绝——`petdex.dev` 对浏览器来源不提供可靠的 `Access-Control-Allow-Origin`（`assets.petdex.dev` 的重定向目标因来源与边缘节点而异），惰性浏览器拉取会被 CORS 拦截；改为 host 预下载一次并同源提供。
- **把 manifest 快照内联进客户端 bundle**：拒绝——裁剪后的快照约 850 KB，几乎翻倍 GUI 初始 JS 加载量，且会随数据源腐化直到重新生成；host 预下载保持 bundle 小巧、名单常新。
- **让浏览器直接从 CDN 加载精灵**：拒绝——`assets.petdex.dev` 启用防盗链，对浏览器请求（Referer 检查）返回 403，因此精灵也需要同源路径；host 提供随包本地资源并服务端代理其余部分。

## Consequences

- GUI 获得一个趣味性的帧级伙伴，无需触碰任何列表面：条目是附加的、按层契约点击穿透，并随其 fiber 卸载。
- 宠物内容始终最新且无跨域：host 在启动时预下载公开 manifest 并同源提供，附带的精选离线兜底保证无网络也能使用。
- 预下载依赖 host webserver：node 半部声明 `webServer` 注入，因此同源路由只存在于 web 组合中（缺失时浏览器回退跨域 URL，再回退精选名单）。
- 精灵渲染器是 petdex 图集格式上的纯展示组件，任何 petdex 宠物——现有或未来的——无需改代码即可渲染。
- 实现遵循槽系统的数据边界纪律（共享/存活状态用 store，插件私有的图鉴用注入 hooks，反应与拖动用本地状态），所有几何/物理/状态辅助函数都是带直接单测覆盖的纯导出函数。
