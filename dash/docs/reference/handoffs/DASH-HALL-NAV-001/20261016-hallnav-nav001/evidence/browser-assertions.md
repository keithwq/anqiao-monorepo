# DASH-HALL-NAV-001 浏览器程序化断言

- 前端：http://localhost:5173（Vite 仅监听 localhost）
- 视口：1920×1080 与 1280×720；停留时隙缩短为 1000ms（?cruiseDwell=，产品默认仍 30s）
- 结果：60/60 通过，0 失败

| 编号 | 断言 | 结果 | 明细 |
| --- | --- | --- | --- |
| OPS-001a | 底部导航栏常驻且恰 4 项，标签与顺序符合冻结序列 | PASS | labels=["全局","房间","位置","画像"] |
| OPS-001b | 导航项页位 ID 与冻结序列一致 | PASS | pages=["hall-ops-overview","hall-rooms","hall-plan","hall-profile"] |
| OPS-001c | aria-current="page" 有且仅一项，且等于当前巡航页位 | PASS | current=["hall-rooms"] cruise=hall-rooms |
| OPS-001d | 无上一页/下一页步进控件、无倒计时/剩余时长/暂停时长读数 | PASS | steps=0 |
| OPS-001e | 巡航开关 role="switch"、aria-checked="true"、文字「巡航 开」 | PASS | switch/true/巡航 开 |
| OPS-002a | 巡航开：满一个停留时隙自动前进一页 | PASS | hall-rooms -> hall-profile |
| OPS-002b | 自动前进后 aria-current 高亮同步到新页 | PASS | current=["hall-profile"] |
| OPS-002c | 点开关转关：aria-checked="false"、文字「巡航 关」 | PASS | false/巡航 关 |
| OPS-002d | 关状态推进 ≥3 个时隙页位不变 | PASS | hall-profile -> hall-profile |
| OPS-002e | 转开后开关回到 aria-checked="true"、文字「巡航 开」 | PASS |  |
| OPS-002f | 转开后未满一个时隙仍停当前页（重新计时） | PASS | hall-profile -> hall-profile |
| OPS-002g | 转开后满一个时隙前进到序列下一页 | PASS | hall-profile -> hall-ops-overview |
| OPS-003a | 点「画像」立即显示该页且巡航转关 | PASS | page=hall-profile switch=false |
| OPS-003b | 点选后 aria-current 唯一且为被选页 | PASS |  |
| OPS-003c | 连续点选「房间」生效且巡航保持关 | PASS | page=hall-rooms |
| OPS-003d | 点当前项：页不变、巡航保持关 | PASS |  |
| OPS-004a | localStorage/sessionStorage 无新增键 | PASS | ls=[] ss=[] |
| OPS-004b | URL 仅含既有 ?perspective=/?cruiseDwell= 语义 | PASS | search=?perspective=operations&cruiseDwell=1000 |
| OPS-004c | 导航与开关未产生任何 /api 写请求（无 POST/PUT/PATCH/DELETE） | PASS | [] |
| OPS-004d | 点选导航项与开关后静默窗口内 /api 请求增量为 0（导航/开关自身不发数据请求） | PASS | before=6 afterClicks=7 after1500ms=7 |
| OPS-003e | 连续自动前进 3 次，每次高亮与页位一致 | PASS | [{"page":"hall-profile","current":"hall-profile"},{"page":"hall-ops-overview","current":"hall-ops-overview"},{"page":"hall-plan","current":"hall-plan"}] |
| OPS-005a | 导航栏与页脚只读声明/验证场景按钮/演示标识/快照元/维度切换入口互不相交 | PASS | clash=[] |
| OPS-005b | 全部 4 个导航项与开关可点击命中（不被页面层遮挡） | PASS | [true,true,true,true] |
| OPS-005c | 1920×1080 舞台无溢出（document 滚动尺寸不超视口） | PASS | doc=1920x1080 viewport=1920x1080 |
| OPS-005d | 导航栏无持续动画（无 infinite 动画） | PASS | [] |
| OPS-005e | 导航栏为可点击覆盖层（position/pointer-events 恢复） | PASS | {"position":"absolute","pointerEvents":"auto","zIndex":"3"} |
| OPS-005f | 1280×720：导航栏完整可见（包围盒在视口内） | PASS | {"x":26.666667938232422,"y":674.6666870117188,"right":1253.3334159851074,"bottom":705.3333740234375,"w":1226.666748046875,"h":30.66668701171875} |
| OPS-005g | 1280×720：导航项与开关仍可点击命中 | PASS | [true,true,true,true] |
| OPS-005h | 1280×720：无溢出 | PASS | doc=1280x720 |
| NAV-001f | 护士台（?perspective=nurse）无巡航导航栏 | PASS | {"navbar":false,"navItems":0,"hasNurse":true,"path":"?perspective=nurse&bed=201"} |
| DEV-001a | 底部导航栏常驻且恰 4 项，标签与顺序符合冻结序列 | PASS | labels=["全局","房间","设备","画像"] |
| DEV-001b | 导航项页位 ID 与冻结序列一致 | PASS | pages=["hall-device-overview","hall-rooms","hall-device-plan","hall-profile"] |
| DEV-001c | aria-current="page" 有且仅一项，且等于当前巡航页位 | PASS | current=["hall-rooms"] cruise=hall-rooms |
| DEV-001d | 无上一页/下一页步进控件、无倒计时/剩余时长/暂停时长读数 | PASS | steps=0 |
| DEV-001e | 巡航开关 role="switch"、aria-checked="true"、文字「巡航 开」 | PASS | switch/true/巡航 开 |
| DEV-002a | 巡航开：满一个停留时隙自动前进一页 | PASS | hall-rooms -> hall-profile |
| DEV-002b | 自动前进后 aria-current 高亮同步到新页 | PASS | current=["hall-profile"] |
| DEV-002c | 点开关转关：aria-checked="false"、文字「巡航 关」 | PASS | false/巡航 关 |
| DEV-002d | 关状态推进 ≥3 个时隙页位不变 | PASS | hall-profile -> hall-profile |
| DEV-002e | 转开后开关回到 aria-checked="true"、文字「巡航 开」 | PASS |  |
| DEV-002f | 转开后未满一个时隙仍停当前页（重新计时） | PASS | hall-profile -> hall-profile |
| DEV-002g | 转开后满一个时隙前进到序列下一页 | PASS | hall-profile -> hall-device-overview |
| DEV-003a | 点「画像」立即显示该页且巡航转关 | PASS | page=hall-profile switch=false |
| DEV-003b | 点选后 aria-current 唯一且为被选页 | PASS |  |
| DEV-003c | 连续点选「房间」生效且巡航保持关 | PASS | page=hall-rooms |
| DEV-003d | 点当前项：页不变、巡航保持关 | PASS |  |
| DEV-004a | localStorage/sessionStorage 无新增键 | PASS | ls=[] ss=[] |
| DEV-004b | URL 仅含既有 ?perspective=/?cruiseDwell= 语义 | PASS | search=?perspective=device&cruiseDwell=1000 |
| DEV-004c | 导航与开关未产生任何 /api 写请求（无 POST/PUT/PATCH/DELETE） | PASS | [] |
| DEV-004d | 点选导航项与开关后静默窗口内 /api 请求增量为 0（导航/开关自身不发数据请求） | PASS | before=7 afterClicks=8 after1500ms=8 |
| DEV-003e | 连续自动前进 3 次，每次高亮与页位一致 | PASS | [{"page":"hall-profile","current":"hall-profile"},{"page":"hall-device-overview","current":"hall-device-overview"},{"page":"hall-device-plan","current":"hall-device-plan"}] |
| DEV-005a | 导航栏与页脚只读声明/验证场景按钮/演示标识/快照元/维度切换入口互不相交 | PASS | clash=[] |
| DEV-005b | 全部 4 个导航项与开关可点击命中（不被页面层遮挡） | PASS | [true,true,true,true] |
| DEV-005c | 1920×1080 舞台无溢出（document 滚动尺寸不超视口） | PASS | doc=1920x1080 viewport=1920x1080 |
| DEV-005d | 导航栏无持续动画（无 infinite 动画） | PASS | [] |
| DEV-005e | 导航栏为可点击覆盖层（position/pointer-events 恢复） | PASS | {"position":"absolute","pointerEvents":"auto","zIndex":"3"} |
| DEV-005f | 1280×720：导航栏完整可见（包围盒在视口内） | PASS | {"x":26.666667938232422,"y":674.6666870117188,"right":1253.3334159851074,"bottom":705.3333740234375,"w":1226.666748046875,"h":30.66668701171875} |
| DEV-005g | 1280×720：导航项与开关仍可点击命中 | PASS | [true,true,true,true] |
| DEV-005h | 1280×720：无溢出 | PASS | doc=1280x720 |
| NAV-001f | 护士台（?perspective=nurse）无巡航导航栏 | PASS | {"navbar":false,"navItems":0,"hasNurse":true,"path":"?perspective=nurse&bed=201"} |
