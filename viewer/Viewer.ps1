[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$TyporaDir,[switch]$Remove)
$ErrorActionPreference='Stop'
$resources=Join-Path $TyporaDir 'resources'
$page=Join-Path $resources 'window.html'
$scriptName='codex-mermaid-viewer.js'
$target=Join-Path $resources $scriptName
$tag='<script defer src="./codex-mermaid-viewer.js"></script>'
$utf=[Text.UTF8Encoding]::new($false,$true)
if (!(Test-Path (Join-Path $TyporaDir 'Typora.exe'))) {throw 'Select the Typora application folder.'}
$bytes=[IO.File]::ReadAllBytes($page)
$html=$utf.GetString($bytes)
$clean=$html.Replace($tag,'')
if (!$clean.Contains('</body>') -or $clean.Contains($scriptName)) {throw 'Unknown Typora page layout.'}
if ($Remove) {
    if ($html -ne $clean) {[IO.File]::WriteAllText($page,$clean,$utf)}
    if ((Test-Path $target) -and (Get-Content $target -First 1) -like '// Codex Mermaid Viewer*') {
        Remove-Item -LiteralPath $target
    }
    Write-Host 'Viewer removed. Reopen Typora.'
    return
}
if ((Test-Path $target) -and (Get-Content $target -First 1) -notlike '// Codex Mermaid Viewer*') {throw 'Unrecognized file at viewer path.'}
if ($html -eq $clean) {
    $backup=$page+'.codex-'+(Get-FileHash -LiteralPath $page).Hash.Substring(0,12)+'.bak'
    if (!(Test-Path $backup)) {Copy-Item -LiteralPath $page -Destination $backup}
    if ((Get-FileHash $backup).Hash -ne (Get-FileHash $page).Hash) {throw 'Backup verification failed.'}
    Write-Host "Backup: $backup"
}
Copy-Item -LiteralPath (Join-Path $PSScriptRoot $scriptName) -Destination $target -Force
if ($html -eq $clean) {
    $pos=$html.LastIndexOf('</body>')
    try {[IO.File]::WriteAllText($page,$html.Insert($pos,$tag),$utf)}
    catch {[IO.File]::WriteAllBytes($page,$bytes);throw}
}
Write-Host 'Viewer installed. Open a new Typora window.'
