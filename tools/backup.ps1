# ============================================================
#  一键备份：把当前项目文件复制到 备份\<时间戳>\ 下
#  用法：右键本文件 →「使用 PowerShell 运行」
# ============================================================
$ErrorActionPreference = 'Stop'

$toolDir    = $PSScriptRoot
$root       = Split-Path -Parent $toolDir
$backupRoot = Join-Path $root '备份'

if (-not (Test-Path $backupRoot)) {
    New-Item -ItemType Directory -Path $backupRoot | Out-Null
}

$stamp = Get-Date -Format 'yyyy-MM-dd_HHmmss'
$dest  = Join-Path $backupRoot $stamp
New-Item -ItemType Directory -Path $dest -Force | Out-Null

# 所有网页和文档（以后新增页面会自动包含，不用改脚本）
$files = Get-ChildItem -Path $root -File |
         Where-Object { $_.Extension -eq '.html' -or $_.Extension -eq '.md' }

# 图片文件夹
$dirs  = @()
$imgDir = Join-Path $root 'images'
if (Test-Path $imgDir) { $dirs += $imgDir }

$copied = 0
foreach ($f in $files) {
    Copy-Item -LiteralPath $f.FullName -Destination $dest -Force
    $copied++
}
foreach ($d in $dirs) {
    Copy-Item -LiteralPath $d -Destination $dest -Recurse -Force
    $copied++
}

if ($copied -eq 0) {
    Write-Host '没有找到要备份的文件，请确认脚本放在项目的 tools 文件夹里。' -ForegroundColor Red
    exit 1
}

# 只保留最近 10 份，旧的自动清理
$all = Get-ChildItem $backupRoot -Directory | Sort-Object Name -Descending
$old = $all | Select-Object -Skip 10
foreach ($d in $old) {
    # 安全闸：只删 备份 目录里的东西
    if ($d.FullName.StartsWith($backupRoot)) {
        Remove-Item -LiteralPath $d.FullName -Recurse -Force
        Write-Host ("已清理旧备份：" + $d.Name) -ForegroundColor DarkGray
    }
}

$snapFiles = Get-ChildItem $dest -Recurse -File
$kb = [math]::Round((($snapFiles | Measure-Object Length -Sum).Sum / 1KB), 0)

Write-Host ''
Write-Host '  ✓ 备份完成' -ForegroundColor Green
Write-Host ("    位置  " + $dest)
Write-Host ("    内容  " + $snapFiles.Count + " 个文件, 共 " + $kb + " KB")
Write-Host ("    保留  最近 " + (Get-ChildItem $backupRoot -Directory).Count + " 份")
Write-Host ''
