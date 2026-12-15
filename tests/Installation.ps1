#requires -Version 7.2
# Synthetic app and user directories only. Never launch the help tool or touch real startup.
$ErrorActionPreference='Stop'
$root = Split-Path $PSScriptRoot
$testRoot = "$root\build\install-$([guid]::NewGuid().ToString('N'))"
$mock = "$testRoot\Typora App"
$dest = "$testRoot\Profile"
New-Item -ItemType Directory "$mock\resources","$dest\themes","$dest\codex-tools" -Force | Out-Null
New-Item -ItemType File "$mock\Typora.exe" | Out-Null
$pagePath = "$mock\resources\window.html"
$profileFile = "$dest\profile.data"
$stateFile = "$dest\codex-suite.json"
$linkPath = "$dest\Startup\CodexPaste.lnk"
Set-Content "$dest\themes\personal.css" 'personal'
Set-Content "$dest\codex-tools\notes.md" 'personal'
$initial = '{"version":"1.8.10","theme":"personal.css","enable_inline_math":false,"enable_diagram":false,"other":{"text":"测试","int":321}}'
function Save-Profile([string]$Text) {
    [IO.File]::WriteAllText($profileFile,[Convert]::ToHexString([Text.Encoding]::UTF8.GetBytes($Text)))
}
function Load-Profile {
    [Text.Encoding]::UTF8.GetString([Convert]::FromHexString([IO.File]::ReadAllText($profileFile))) | ConvertFrom-Json -AsHashtable
}
Save-Profile $initial
$firstHash = (Get-FileHash $profileFile).Hash
$full = @{Recommended=$true;TyporaDir=$mock;Destination=$dest}
$check = @{TyporaDir=$mock;Destination=$dest}
Set-Content $pagePath '<html>invalid</html>'
$failed = $false
try { & "$root\Install.ps1" @full } catch {
    if ($_.Exception.Message -notlike '*Rolled back*Unknown Typora page layout*') { throw }
    $failed = $true
}
if (!$failed -or (Test-Path $linkPath) -or (Test-Path $stateFile) -or (Test-Path "$dest\themes\codex-light.css") -or
    (Get-FileHash $profileFile).Hash -ne $firstHash) { throw 'Initial rollback failed.' }

Set-Content $pagePath '<html><body>Test</body></html>' -Encoding utf8BOM
$originalPage = (Get-FileHash $pagePath).Hash
& "$root\Install.ps1" @full
& "$root\Verify.ps1" @check
$profileData = Load-Profile
if ($profileData.theme -ne 'codex-light.css' -or !$profileData.enable_diagram -or !$profileData.enable_inline_math -or
    $profileData.other.text -ne '测试' -or $profileData.other.int -ne 321) { throw 'Profile mismatch' }
& "$root\Install.ps1" @full
if ([regex]::Matches((Get-Content $pagePath -Raw),'codex-mermaid-viewer.js').Count -ne 1) { throw 'Duplicate viewer' }
$record = Get-Content $stateFile -Raw | ConvertFrom-Json -AsHashtable
$record.version = '1.1.0'
Set-Content $stateFile ($record | ConvertTo-Json -Depth 8)
& "$root\Install.ps1" @full
& "$root\Verify.ps1" @check
Add-Content "$dest\themes\codex-dark.css" '/* custom */'
$detected = $false
try { & "$root\Verify.ps1" @check } catch {
    if ($_.Exception.Message -notlike '*Installed file changed*') { throw }
    $detected = $true
}
if (!$detected) { throw 'Modified file not detected' }
$profileData.other.int = 800
Save-Profile ($profileData | ConvertTo-Json)
& "$root\Uninstall.ps1" @check
$after = Load-Profile
if ((Test-Path $stateFile) -or (Test-Path $linkPath) -or (Test-Path "$dest\themes\codex-light.css") -or
    $after.theme -ne 'personal.css' -or $after.enable_inline_math -or $after.enable_diagram -or $after.other.int -ne 800 -or
    (Get-FileHash $pagePath).Hash -ne $originalPage -or !(Test-Path "$dest\themes\codex-dark.css") -or
    !(Test-Path "$dest\themes\personal.css") -or !(Test-Path "$dest\codex-tools\notes.md")) { throw 'Uninstall mismatch' }

Set-Content "$dest\themes\codex-light.css" 'legacy'
Set-Content "$dest\codex-tools\CodexPaste.exe" 'old version'
Set-Content $pagePath 'incompatible'
$oldHash = (Get-FileHash $profileFile).Hash
$failed = $false
try { & "$root\Install.ps1" @full } catch {
    if ($_.Exception.Message -notlike '*Rolled back*Unknown Typora page layout*') { throw }
    $failed = $true
}
if (!$failed -or (Get-Content "$dest\themes\codex-light.css") -ne 'legacy' -or
    (Get-Content "$dest\codex-tools\CodexPaste.exe") -ne 'old version' -or
    (Get-FileHash $profileFile).Hash -ne $oldHash) { throw 'Upgrade rollback failed' }
& "$root\Install.ps1" @full -SkipViewer
& "$root\Verify.ps1" @check
& "$root\Uninstall.ps1" @check
if ((Get-Content $pagePath) -ne 'incompatible') { throw 'Unexpected viewer update' }
Write-Host 'Installation tests passed.'
