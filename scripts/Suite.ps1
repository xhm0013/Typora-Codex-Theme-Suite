# Shared entry point for install, verification and removal. All target filenames
# are declared here, never taken from an old receipt or enumerated in user data.
$root = Split-Path $PSScriptRoot
$version = '1.2.0'
$app = $null
$saved = $null
if ($operation -ne 'Verify') { $RequireRunning = $false }
. "$PSScriptRoot\Find-Typora.ps1"
. "$PSScriptRoot\Configure-Typora.ps1"
. "$PSScriptRoot\Configure-Startup.ps1"
. "$PSScriptRoot\Install-Viewer.ps1"

$Destination = [IO.Path]::GetFullPath($Destination).TrimEnd('\')
$isolated = $Destination -ne [IO.Path]::GetFullPath("$env:APPDATA\Typora").TrimEnd('\')
$startup = if ($isolated) { "$Destination\Startup" } else { [Environment]::GetFolderPath('Startup') }
$shortcut = Join-Path $startup 'CodexPaste.lnk'
$exe = "$Destination\codex-tools\CodexPaste.exe"
$profilePath = "$Destination\profile.data"
$receipt = "$Destination\codex-suite.json"
$themeFiles = @('themes\codex-light.css','themes\codex-dark.css','themes\codex\base.css',
    'themes\codex\mermaid.css','themes\codex\print.css')
$toolFiles = @('codex-tools\CodexPaste.cs','codex-tools\使用说明.md',
    'codex-tools\示例\Flowchart.md','codex-tools\示例\Math.md','codex-tools\CodexPaste.exe')
$previous = if (Test-Path -LiteralPath $receipt) { Get-Content -LiteralPath $receipt -Raw | ConvertFrom-Json -AsHashtable }
if ($previous -and [version]$previous.version -gt [version]$version) { throw 'Use the newer suite to manage this installation.' }
$install = $operation -eq 'Install'
if (!$install) {
    if (!$previous) { throw 'No managed installation found. Run Install.ps1 -Recommended first.' }
    $Recommended = $previous.recommended
    $ThemesOnly = $previous.themesOnly
    $AutoStart = $previous.startup
    $SkipViewer = !$previous.viewer
} elseif ($previous -and (($previous.recommended -and !$Recommended) -or
    (!$previous.themesOnly -and $ThemesOnly) -or ($previous.viewer -and $SkipViewer))) {
    throw 'This would drop a managed component. Repeat the previous installation mode or uninstall first.'
}
$useViewer = $Recommended -and !$SkipViewer
$useStartup = $Recommended -or $AutoStart -or $previous.startup
if ($Recommended) {
    if ($isolated -and !$TyporaDir) { throw 'An isolated setup must specify its own -TyporaDir.' }
    $app = Find-Typora $TyporaDir
    Write-Host "Typora $($app.Version) at $($app.Directory)"
    if ($app.Version -ne '1.8.10') { Write-Warning 'Tested with Typora 1.8.10. Check rendering on this version.' }
    if ($previous.viewer -and $previous.directory -ne $app.Directory) { throw 'Viewer installation path changed. Check the previous installation first.' }
    $page = Join-Path $app.Directory 'resources\window.html'
    $viewer = Join-Path $app.Directory 'resources\codex-mermaid-viewer.js'
}
$files = $themeFiles
if (!$ThemesOnly) { $files += $toolFiles }

function Write-SuiteText($Path,$Value) {
    $temp = $Path + '.' + [guid]::NewGuid().ToString('N') + '.tmp'
    try {
        [IO.File]::WriteAllText($temp,$Value,[Text.UTF8Encoding]::new($false))
        [IO.File]::Move($temp,$Path,$true)
    } finally {
        if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp }
    }
}
function Test-InstalledSuite($State) {
    if ($State.version -ne $version) { throw "Expected $version, found $($State.version)" }
    foreach ($relative in $files) {
        $actual = (Get-FileHash -LiteralPath "$Destination\$relative").Hash
        if ($actual -ne $State.hashes[$relative]) { throw "Installed file changed: $relative" }
    }
    if ($Recommended) { Test-TyporaSettings }
    if ($useStartup) { Test-PasteStartup }
    if ($useViewer) { Test-SuiteViewer }
    if (!$ThemesOnly) {
        $count = @(Get-SuiteProcess).Count
        Write-Host "Codex Paste processes: $count"
        if ($RequireRunning -and $count -ne 1) { throw 'Expected one Codex Paste process.' }
    }
    Write-Host "Verified $version ($($files.Count) files). Preferences=$Recommended Viewer=$useViewer Startup=$useStartup"
}
if ($operation -eq 'Verify') {
    Write-Host "Installed suite $($previous.version) at $Destination"
    Test-InstalledSuite $previous
    return
}

if ($Recommended) {
    if (!$isolated -and (Get-Process Typora -ErrorAction SilentlyContinue)) {
        throw 'Save your documents and exit Typora before changing its preferences.'
    }
    $doc = Read-TyporaProfile
    $saved = if ($previous.recommended) { $previous.original } else { Get-OriginalSettings $doc }
}
if ($useStartup) {
    if ($install) { New-Item -ItemType Directory -Path $startup -Force | Out-Null }
    if (Test-Path -LiteralPath $shortcut) { $null = Get-PasteLink }
}
$mode = if ($previous) {
    if ($previous.version -eq $version) {'Reinstall'} else {'Upgrade from ' + $previous.version}
} elseif (Test-Path -LiteralPath "$Destination\themes\codex-light.css") {
    if ($useViewer -and (Test-Path -LiteralPath $viewer) -and
        (Get-Content -LiteralPath $viewer -First 1) -match 'Codex Mermaid Viewer (\d+\.\d+\.\d+)') {
        'Upgrade legacy installation, viewer ' + $Matches[1]
    } else { 'Upgrade legacy theme installation (version not recorded)' }
} else { 'First install' }

$hashes = @{}
$sources = @{}
if ($install) {
    Write-Host "$mode -> $version"
    foreach ($relative in $files) {
        $source = "$root\$relative"
        if ($relative -eq 'codex-tools\CodexPaste.exe' -and !(Test-Path -LiteralPath $source)) {
            $compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
            $source = "$root\build\CodexPaste.exe"
            New-Item -ItemType Directory -Path "$root\build" -Force | Out-Null
            & $compiler /nologo /target:winexe /codepage:65001 "/out:$source" "$root\codex-tools\CodexPaste.cs"
            if ($LASTEXITCODE) { throw 'Compilation failed.' }
        }
        $hashes[$relative] = (Get-FileHash -LiteralPath $source).Hash
        $sources[$relative] = $source
    }
}
$changes = [ordered]@{}
foreach ($relative in $files) {
    $target = "$Destination\$relative"
    if (Test-Path -LiteralPath $target -PathType Leaf) {
        $current = (Get-FileHash -LiteralPath $target).Hash
        if ($install -and $current -eq $hashes[$relative]) { continue }
        if (!$install -and $current -ne $previous.hashes[$relative]) {
            Write-Warning "Keeping modified file: $relative"
            continue
        }
    }
    $changes[$relative] = $target
}
if ($changes.Contains('codex-tools\CodexPaste.exe') -and (Get-SuiteProcess)) {
    throw 'Exit Codex Paste from its tray menu before replacing or removing it.'
}
$paths = @($changes.Values) + @($receipt)
if ($Recommended) { $paths += $profilePath }
if ($useStartup) { $paths += $shortcut }
if ($useViewer) { $paths += @($page,$viewer) }
$backup = Join-Path $Destination ('codex-backups\' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory -Path $backup -Force | Out-Null
$journal = @()
foreach ($path in $paths) {
    $copy = $null
    if (Test-Path -LiteralPath $path) {
        if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Expected file: $path" }
        $copy = "$backup\$($journal.Count)-$(Split-Path $path -Leaf)"
        Copy-Item -LiteralPath $path -Destination $copy
    }
    $journal += [pscustomobject]@{Path=$path;Copy=$copy}
}
Write-SuiteText "$backup\files.json" (ConvertTo-Json -InputObject $journal)
Write-Host "Backup: $backup"
try {
    foreach ($relative in $changes.Keys) {
        $target = $changes[$relative]
        if ($install) {
            New-Item -ItemType Directory -Path (Split-Path $target) -Force | Out-Null
            Copy-Item -LiteralPath $sources[$relative] -Destination $target
        } elseif (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target }
    }
    if ($Recommended) { Set-TyporaSettings $doc $saved -Restore:(!$install) }
    if ($useStartup) {
        if ($install) { Set-PasteStartup }
        elseif (Test-Path -LiteralPath $shortcut) { Remove-Item -LiteralPath $shortcut }
    }
    if ($useViewer) {
        Update-SuiteViewer -Remove:(!$install)
        if (!$install -and [IO.File]::ReadAllText($page).Contains('codex-mermaid-viewer.js')) {
            throw 'Viewer removal failed.'
        }
    }
    if ($install) {
        $state = @{version=$version; recommended=[bool]$Recommended; themesOnly=[bool]$ThemesOnly
            startup=[bool]$useStartup; viewer=[bool]$useViewer; directory=$app.Directory
            original=$saved; hashes=$hashes; typoraVersion=$app.Version}
        Write-SuiteText $receipt ($state | ConvertTo-Json -Depth 8)
        Test-InstalledSuite (Get-Content -LiteralPath $receipt -Raw | ConvertFrom-Json -AsHashtable)
        if ($Recommended -and !$isolated) { Start-SuiteProcess }
    } else {
        Remove-Item -LiteralPath $receipt
        Write-Host 'Managed components removed. Backups retained.'
    }
} catch {
    $failure = $_
    [array]::Reverse($journal)
    $errors = @()
    foreach ($entry in $journal) {
        try {
            if ($entry.Copy) {
                if ((Test-Path -LiteralPath $entry.Path) -and
                    (Get-FileHash -LiteralPath $entry.Path).Hash -eq (Get-FileHash -LiteralPath $entry.Copy).Hash) { continue }
                Copy-Item -LiteralPath $entry.Copy -Destination $entry.Path -Force
            } elseif (Test-Path -LiteralPath $entry.Path -PathType Leaf) {
                Remove-Item -LiteralPath $entry.Path
            }
        } catch { $errors += $_.Exception.Message }
    }
    if ($errors.Count) { throw "Rollback incomplete. See $backup. $failure $errors" }
    throw "Rolled back: $failure"
}
