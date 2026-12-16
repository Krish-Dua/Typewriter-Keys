$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$stageRoot = Join-Path $env:TEMP 'typewriter-keys-build'
$stage = Join-Path $stageRoot 'app'

try {
    if (Test-Path $stageRoot) { Remove-Item $stageRoot -Recurse -Force }
    New-Item -ItemType Directory -Path $stage -Force | Out-Null

    # Copy app files + portable node.exe
    foreach ($f in @('main.js', 'package.json', 'Typewriter.vbs', 'typewriter.ico')) {
        Copy-Item (Join-Path $root $f) $stage
    }
    Copy-Item (Get-Command node).Source (Join-Path $stage 'node.exe')

    # Copy node_modules and strip non-win32-x64 binaries & C/C++ build sources
    $nmDest = Join-Path $stage 'node_modules'
    Copy-Item (Join-Path $root 'node_modules') $nmDest -Recurse

    $stripDirs = @(
        'node_modules\.bin',
        'node_modules\uiohook-napi\libuiohook',
        'node_modules\uiohook-napi\src',
        'node_modules\uiohook-napi\prebuilds\darwin-arm64',
        'node_modules\uiohook-napi\prebuilds\darwin-x64',
        'node_modules\uiohook-napi\prebuilds\linux-arm64',
        'node_modules\uiohook-napi\prebuilds\linux-loong64',
        'node_modules\uiohook-napi\prebuilds\linux-x64',
        'node_modules\uiohook-napi\prebuilds\win32-arm64'
    )
    foreach ($rel in $stripDirs) {
        $p = Join-Path $stage $rel
        if (Test-Path $p) { Remove-Item $p -Recurse -Force }
    }

    Get-ChildItem $nmDest -Recurse -File | Where-Object {
        $_.Name -match '\.(darwin|linux)-|win32-arm64|tray_(darwin|linux)|\.map$'
    } | Remove-Item -Force

    $mb = [math]::Round(((Get-ChildItem $stage -Recurse -File | Measure-Object Length -Sum).Sum / 1MB), 1)
    Write-Output "Staged portable app in $stage ($mb MB)"

    # Compile Inno Setup installer if ISCC.exe is installed
    $iscc = Get-Command iscc -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1
    if (-not $iscc) {
        foreach ($candidate in @(
            "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
            "$env:ProgramFiles\Inno Setup 6\ISCC.exe",
            "$env:LocalAppData\Programs\Inno Setup 6\ISCC.exe"
        )) {
            if (Test-Path $candidate) { $iscc = $candidate; break }
        }
    }

    if ($iscc) {
        & $iscc "/DStageDir=$stage" (Join-Path $root 'installer.iss')
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        Write-Output "Created dist\TypewriterKeysSetup.exe"
    } else {
        Write-Output "Inno Setup (ISCC.exe) not found. Install it once with:"
        Write-Output "  winget install JRSoftware.InnoSetup --source winget --accept-source-agreements --accept-package-agreements"
        Write-Output "Then re-run .\build-installer.ps1"
    }
} finally {
    if (Test-Path $stageRoot) { Remove-Item $stageRoot -Recurse -Force -ErrorAction SilentlyContinue }
}
