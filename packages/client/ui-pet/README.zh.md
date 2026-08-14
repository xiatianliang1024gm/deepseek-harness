# @deepseek-ai/dsh-client-ui-pet

English | [中文](README.md)

宠物浮层插件：一个浮在工作区上方的动画 petdex 伙伴，可切换宠物并响应代理活动。宠物是布局插件 shell.overlay 列表槽的一个条目——附加式、帧级、位于所有列之上——因此不会遮挡下层应用，并随条目一起卸载。

宠物精灵遵循 [petdex 宠物包格式](https://github.com/crafter-station/petdex)（外部规范）：每只宠物由 pet.json 加精灵表图集组成，192×208 帧、8 列宽、每行一个动画。九个标准状态（idle、running-left/right、waving、jumping、failed、waiting、running、review）用纯 CSS background-position 关键帧在图集上渲染，与 petdex 画廊同款手法。经典 8×9 与 v2 8×11 图集均可直接使用，因为尺寸只按宽度计算。

图鉴来自公开端点 petdex.dev/api/manifest（外部协议常量），首次打开面板时惰性拉取并缓存在非持久化 store 中（manifest 约 1.6 MB；全值持久化会撑爆 localStorage 配额）。拉取之前（或失败时），内置 12 只宠物（带固定精灵表 URL）作为图鉴与离线兜底。所选 slug 与宠物位置持久化在 dsh.ui.pet localStorage 键下。

交互：单击挥手，双击跳跃，拖动移动（带速度投掷，碰撞视口边缘反弹，空中播放奔跑状态），爪印按钮打开切换面板——面板包含当前宠物身份、一次性动画按钮与可搜索宠物网格。当前会话代理工作时宠物等待（waiting）；有待处理交互时它挥手。

组合：apply 注册字典（pet 语言命名空间）、创建一个图鉴 store 实例，并通过 ctx.slots.inject 注册浮层条目——声明属于 ui-layout，因此贡献等待声明建立并随其卸载。图鉴 store 经注入 hooks 舱（渲染器绑定为 useCatalog 的裸可观察源）进入条目；持久化的选择/位置 store 是注册的专属 store 席位。

## Model Experience

无：宠物只渲染本地浮层；不触及任何模型请求，也不改变模型所见。

#### KV Cache effect

无；本包既不组装也不发送任何 provider 请求。

## Known Limitations and Deferred Work

- **图鉴仅在面板打开时加载** —— 首次网格渲染要等 manifest 拉取；内置名单覆盖等待期。
- **反应是固定时长的一次性动画** —— 除 idle/running 环境态外没有持续手动状态。
- **不展示每只宠物的 pet.json 描述** —— manifest 行只有名称/类别/提交者；描述需要每只宠物二次拉取。
