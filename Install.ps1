# Windows PowerShell 5.1 or PowerShell 7 on Windows
[CmdletBinding()]
param(
    [switch]$AutoStart,
    [switch]$ThemesOnly,
    [string]$Destination = (Join-Path $env:APPDATA 'Typora')
)
$ErrorActionPreference = 'Stop'
if ($AutoStart -and ($ThemesOnly -or $Destination -ne (Join-Path $env:APPDATA 'Typora'))) {
    throw 'AutoStart requires the full installation in the default location.'
}
$themeDir = Join-Path $Destination 'themes'
$tools = Join-Path $Destination 'codex-tools'
$exe = Join-Path $tools 'CodexPaste.exe'
$shortcut = Join-Path ([Environment]::GetFolderPath('Startup')) 'CodexPaste.lnk'
$files = @(Get-ChildItem "$PSScriptRoot\themes" -Recurse -File -Filter '*.css')
if (!$ThemesOnly) {
    $files += @(Get-ChildItem "$PSScriptRoot\codex-tools" -Recurse -File | Where-Object Extension -In '.cs','.md')
    if (Get-Process CodexPaste -ErrorAction SilentlyContinue | Where-Object Path -EQ $exe) {
        throw 'Exit Codex Paste from the tray before updating.'
    }
    if ($AutoStart) {
        $shell = New-Object -ComObject WScript.Shell
        $link = $shell.CreateShortcut($shortcut)
        if ((Test-Path $shortcut) -and $link.TargetPath -ne $exe) { throw 'Startup shortcut name in use.' }
    }
}
# Back up only the files being replaced. Other themes and personal notes stay untouched.
$backup = Join-Path $Destination ('codex-backups\' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
function Save-PreviousFile([string]$Relative) {
    $target = Join-Path $Destination $Relative
    if (Test-Path -LiteralPath $target -PathType Leaf) {
        $copy = Join-Path $backup $Relative
        New-Item -ItemType Directory -Path (Split-Path $copy) -Force | Out-Null
        Copy-Item -LiteralPath $target -Destination $copy
    }
}
if (!$ThemesOnly) {
    $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
    if (!(Test-Path $compiler)) { throw 'Install .NET Framework 4.x (64-bit) or use -ThemesOnly.' }
    $build = Join-Path $PSScriptRoot 'build'
    New-Item -ItemType Directory -Path $build -Force | Out-Null
    & $compiler /nologo /target:winexe /codepage:65001 "/out:$build\CodexPaste.exe" "$PSScriptRoot\codex-tools\CodexPaste.cs"
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
    Save-PreviousFile 'codex-tools\CodexPaste.exe'
}
foreach ($file in $files) {
    $relative = $file.FullName.Substring($PSScriptRoot.Length + 1)
    $target = Join-Path $Destination $relative
    Save-PreviousFile $relative
    New-Item -ItemType Directory -Path (Split-Path $target) -Force | Out-Null
    Copy-Item -LiteralPath $file.FullName -Destination $target
}
if (!$ThemesOnly) {
    Copy-Item "$build\CodexPaste.exe" -Destination $exe
    if ($AutoStart) {
        $link.TargetPath = $exe
        $link.WorkingDirectory = $tools
        $link.Arguments = ''
        $link.WindowStyle = 7
        $link.Save()
    }
    Write-Host "Launch $exe to enable Ctrl+Alt+V."
}
if (Test-Path $backup) { Write-Host "Backup: $backup" }
Write-Host "Restart Typora and choose Codex Light or Codex Dark. Themes: $themeDir"
