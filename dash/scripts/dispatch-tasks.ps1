# 任务派发脚本 - DASH-HALL-CRUISE-001 与 DASH-DEMO-SIM-001
# 使用 DeepSeek-V4.1-Flash 在 Harness GUI 中自动分派

param(
    [string]$Task = "cruise", # cruise 或 sim
    [string]$HarnessUrl = "http://127.0.0.1:19387"
)

$ErrorActionPreference = "Stop"

# 颜色输出
function Write-Success { Write-Host "[✅]" -ForegroundColor Green -NoNewline; Write-Host " $($args -join ' ')" }
function Write-Error { Write-Host "[❌]" -ForegroundColor Red -NoNewline; Write-Host " $($args -join ' ')" }
function Write-Info { Write-Host "[ℹ️ ]" -ForegroundColor Cyan -NoNewline; Write-Host " $($args -join ' ')" }
function Write-Warn { Write-Host "[⚠️ ]" -ForegroundColor Yellow -NoNewline; Write-Host " $($args -join ' ')" }

Write-Info "Harness 任务派发脚本 v1.0"
Write-Info "工作目录：$((Get-Location).Path)"

# ==================== 验证文件 ====================
function Verify-TaskFiles {
    param([string]$TaskType)
    
    $files = @()
    if ($TaskType -eq "cruise") {
        $files = @(
            "docs/engineering/task-packages/DASH-HALL-CRUISE-001.md",
            "docs/engineering/task-packages/DASH-HALL-CRUISE-001.inputs.json"
        )
    } elseif ($TaskType -eq "sim") {
        $files = @(
            "docs/engineering/task-packages/DASH-DEMO-SIM-001.md",
            "docs/engineering/task-packages/DASH-DEMO-SIM-001.inputs.json"
        )
    }
    
    foreach ($file in $files) {
        if (Test-Path $file) {
            Write-Success "文件存在：$file"
        } else {
            Write-Error "文件不存在：$file"
            return $false
        }
    }
    return $true
}

# ==================== 生成派发指令 ====================
function Generate-DispatchInstruction {
    param([string]$TaskType)
    
    if ($TaskType -eq "cruise") {
        @"
【任务】DASH-HALL-CRUISE-001 大厅巡航引擎实施

工作目录：D:\Project\中科安樵\dash
任务包：docs/engineering/task-packages/DASH-HALL-CRUISE-001.md

🎯 目标：实施大厅自动巡航（两维度 30秒/页轮播 + 占位页）

【执行清单】
□ 1. 读取 AGENTS.md 交接协议
□ 2. 核对 inputs.json SHA256 哈希一致
□ 3. 声明执行信息（模型：DeepSeek-V4.1-Flash、编辑范围、禁改清单）
□ 4. 写测试先行 tests/hall-cruise.test.ts（6项验收失败测试）
□ 5. 最小实现（src/features/hall-cruise/ + Perspective 文件修改）
□ 6. npm test/lint/build/progress 全绿
□ 7. 浏览器验证（占位页「页面建设中」、两维度循环）
□ 8. 交付：docs/reference/handoffs/DASH-HALL-CRUISE-001/<run-id>/

【关键验收】
✓ DASH-HALL-CRUISE-001：序列常量恰为冻结值
✓ DASH-HALL-CRUISE-002：30秒轮播、三轮无跳页
✓ DASH-HALL-CRUISE-003：维度切换流程不变、401回到默认维度
✓ DASH-HALL-CRUISE-004：占位页「页面建设中」、网络零请求
✓ DASH-HALL-CRUISE-005：护士台无巡航
✓ DASH-HALL-CRUISE-006：npm命令全绿、浏览器走查通过

【禁改】server/零改 | SignalRail导出保留 | 占位文案如实 | 序列不可变

【交回格式】
DASH-HALL-CRUISE-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-HALL-CRUISE-001/<run-id>/report.md
状态：implemented（待独立审计）
"@
    } elseif ($TaskType -eq "sim") {
        @"
【任务】DASH-DEMO-SIM-001 演示仿真引擎实施

工作目录：D:\Project\中科安樵\dash
任务包：docs/engineering/task-packages/DASH-DEMO-SIM-001.md

🎯 目标：演示数据真实化·本地（仿真引擎 + 床位对齐40/24/12/4）

【执行清单】
□ 1. 读取 AGENTS.md 交接协议
□ 2. 核对 inputs.json SHA256 哈希一致
□ 3. 声明执行信息（模型：DeepSeek-V4.1-Flash、编辑范围、禁改清单）
□ 4. 写测试先行 tests/nurse-demo-sim.test.ts（6项验收失败测试）
□ 5. 最小实现（server/sim/纯函数 + 数据扩展 + nurse-api.mjs接入）
□ 6. npm test/lint/build/progress 全绿
□ 7. 浏览器验证（40床列表、24h昼夜趋势、当前观察一致）
□ 8. 交付：docs/reference/handoffs/DASH-DEMO-SIM-001/<run-id>/

【关键验收】
✓ DASH-DEMO-SIM-001：40床、四数24/12/4与大厅一致
✓ DASH-DEMO-SIM-002：P021–P025档案一致
✓ DASH-DEMO-SIM-003：固定时刻/种子重现、夜间心率<晨间−3
✓ DASH-DEMO-SIM-004：历史最新点与当前观察一致
✓ DASH-DEMO-SIM-005：告警显示/清除、并发≤2
✓ DASH-DEMO-SIM-006：space=real返503、npm全绿

【禁改】src/零改 | 7名特征夹具零改 | package.json零新依赖 | 血压约束不放宽

【交回格式】
DASH-DEMO-SIM-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-DEMO-SIM-001/<run-id>/report.md
状态：implemented（待独立审计）
"@
    }
}

# ==================== 主流程 ====================
Write-Info "验证文件..."
if (!(Verify-TaskFiles $Task)) {
    Write-Error "文件验证失败"
    exit 1
}

Write-Info "生成派发指令..."
$instruction = Generate-DispatchInstruction $Task

# 保存到临时文件便于复制
$tempFile = "$env:TEMP\harness-dispatch-$Task.txt"
$instruction | Set-Content -Path $tempFile -Encoding UTF8

Write-Success "派发指令已生成"
Write-Info "👉 请复制以下内容到 Harness GUI（新窗口，选择 DeepSeek-V4.1-Flash）："
Write-Host "`n$instruction`n"

Write-Info "💾 指令也已保存到：$tempFile"
Write-Info "可以用 Ctrl+C 复制上面的文本，然后粘贴到 Harness"

# 尝试打开 Harness GUI
Write-Warn "现在请："
Write-Warn "1. 打开浏览器访问 $HarnessUrl"
Write-Warn "2. 点击「新对话」，选择 DeepSeek-V4.1-Flash"
Write-Warn "3. 复制粘贴上面的派发指令"
Write-Warn "4. DeepSeek 会自动执行任务"

Write-Success "派发脚本完成"
