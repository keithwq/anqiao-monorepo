# DASH-UI-SIGNAL-RAIL-001 截图像素抽查（System.Drawing）
# 1) 21 张截图尺寸/非空白有效性检查；2) 按 dot-rects.json 对 5 态截图采样状态点像素，比对 tokens.css 令牌色（±40/通道）。
# 用法（仓库根目录）：pwsh -File docs/reference/handoffs/DASH-UI-SIGNAL-RAIL-001/20261015-213904/evidence/scripts/pixel-check.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$runDir = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
$shotsDir = Join-Path $runDir 'screenshots'
$rectsFile = Join-Path $runDir 'dot-rects.json'
$tolerance = 40

$results = @()

# --- 1) 截图有效性：尺寸 + 亮度多样性（非空白/非全黑） ---
Get-ChildItem $shotsDir -Filter *.png | ForEach-Object {
    $bmp = [System.Drawing.Bitmap]::FromFile($_.FullName)
    try {
        $w = $bmp.Width; $h = $bmp.Height
        $minL = 1.0; $maxL = 0.0; $sum = 0.0; $n = 0
        $stepX = [Math]::Max(1, [Math]::Floor($w / 64)); $stepY = [Math]::Max(1, [Math]::Floor($h / 64))
        for ($x = 0; $x -lt $w; $x += $stepX) {
            for ($y = 0; $y -lt $h; $y += $stepY) {
                $c = $bmp.GetPixel($x, $y)
                $l = ($c.R + $c.G + $c.B) / 765.0
                if ($l -lt $minL) { $minL = $l }
                if ($l -gt $maxL) { $maxL = $l }
                $sum += $l; $n++
            }
        }
        $meanL = if ($n -gt 0) { $sum / $n } else { 0 }
        $ok = ($w -gt 0) -and ($h -gt 0) -and (($maxL - $minL) -ge 0.05)
        $results += [pscustomobject]@{ check = "image-valid:$($_.Name)"; passed = $ok; detail = "size=${w}x${h} lumaRange=$([Math]::Round(($maxL - $minL), 3)) mean=$([Math]::Round($meanL, 3))" }
    }
    finally { $bmp.Dispose() }
}

# --- 2) 状态点像素采样：dot 中心 vs 令牌色 ---
$rects = Get-Content $rectsFile -Raw | ConvertFrom-Json
foreach ($d in $rects.dots) {
    $shotRel = $d.shot -replace '^evidence/', ''
    $shotPath = Join-Path $runDir $shotRel
    if (-not (Test-Path $shotPath)) {
        $results += [pscustomobject]@{ check = "dot:$($d.state):$($d.tone)"; passed = $false; detail = "screenshot not found: $shotRel" }
        continue
    }
    $bmp = [System.Drawing.Bitmap]::FromFile($shotPath)
    try {
        $c = $bmp.GetPixel([int]$d.cx, [int]$d.cy)
        $exp = $d.expected
        $dr = [Math]::Abs([int]$c.R - [int]$exp.r); $dg = [Math]::Abs([int]$c.G - [int]$exp.g); $db = [Math]::Abs([int]$c.B - [int]$exp.b)
        $ok = ($dr -le $tolerance) -and ($dg -le $tolerance) -and ($db -le $tolerance)
        $results += [pscustomobject]@{ check = "dot:$($d.state):$($d.tone):$($d.itemText)"; passed = $ok; detail = "sampled=RGB($($c.R),$($c.G),$($c.B)) expected=RGB($($exp.r),$($exp.g),$($exp.b)) delta=($dr,$dg,$db) @$($d.cx),$($d.cy) in $shotRel" }
    }
    finally { $bmp.Dispose() }
}

# --- 汇总输出 ---
$failed = @($results | Where-Object { -not $_.passed })
$lines = @()
$lines += "COMMAND: pwsh -File docs/reference/handoffs/DASH-UI-SIGNAL-RAIL-001/20261015-213904/evidence/scripts/pixel-check.ps1"
$lines += "TIMESTAMP: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
$lines += "TOLERANCE: +/-$tolerance per channel (dot 6px 中心纯色，抗锯齿边缘不采样)"
$lines += "--- RESULTS ---"
foreach ($r in $results) {
    $lines += ("[{0}] {1} :: {2}" -f ($(if ($r.passed) { 'PASS' } else { 'FAIL' })), $r.check, $r.detail)
}
$lines += "--- CONCLUSION ---"
$lines += "pixel-check: $($results.Count - $failed.Count)/$($results.Count) passed; failures=$(if ($failed.Count) { ($failed.check -join ', ') } else { 'none' })"
$outFile = Join-Path $runDir 'pixel-check.txt'
$lines | Set-Content -Path $outFile -Encoding UTF8
$lines | ForEach-Object { Write-Output $_ }
if ($failed.Count -gt 0) { exit 1 } else { exit 0 }
