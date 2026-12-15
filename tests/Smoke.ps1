$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$dest = Join-Path $root ('build\test-' + [guid]::NewGuid().ToString('N'))
& "$root\Install.ps1" -Destination $dest
$asm = [Reflection.Assembly]::LoadFile("$dest\codex-tools\CodexPaste.exe")
$md = $asm.GetType('Markdown')
$cases = @(
    @('\(K_i\)', '$K_i$'),
    @('\[a+b\]', ('$$' + "`n" + 'a+b' + "`n" + '$$')),
    @('`\(x\)`', '`\(x\)`'),
    @('C:\docs\file.md', 'C:\docs\file.md'),
    @('$x$', '$x$')
)
foreach ($pair in $cases) {
    if ($md::Convert($pair[0],$true) -cne $pair[1]) { throw $pair[0] }
}
foreach ($item in Get-ChildItem "$dest\codex-tools\示例\*.md") {
    $text = Get-Content -Raw -Encoding UTF8 $item.FullName
    if ($md::Convert($text,$true) -cne $text) { throw $item.Name }
}
$inputFile = Join-Path $dest 'example.md'
Set-Content $inputFile '\(x\)' -Encoding UTF8
$a = $md::FileCopy($inputFile,$true)
$b = $md::FileCopy($inputFile,$true)
if ($a -eq $b -or (Get-Content $inputFile) -ne '\(x\)' -or (Get-Content $b) -ne '$x$') { throw 'Copy failure' }
if (@(Get-ChildItem "$dest\themes" -Recurse -Filter '*.css').Count -ne 5) { throw 'Missing themes' }
# Use a disposable Typora layout. Never change the installed editor in a smoke test.
$mock = Join-Path $dest 'Mock Typora'
$resources = New-Item -ItemType Directory -Path "$mock\resources" -Force
New-Item -ItemType File "$mock\Typora.exe" | Out-Null
$page = Join-Path $resources.FullName 'window.html'
Set-Content $page '<html><body>Demo</body></html>' -Encoding UTF8
$before = (Get-FileHash $page).Hash
$viewer = Join-Path $root 'viewer\Viewer.ps1'
& $viewer -TyporaDir $mock
& $viewer -TyporaDir $mock
if ([regex]::Matches((Get-Content $page -Raw),'codex-mermaid-viewer\.js').Count -ne 1) { throw 'Viewer load count' }
$js = Join-Path $resources.FullName 'codex-mermaid-viewer.js'
if ((Get-FileHash $js).Hash -ne (Get-FileHash "$root\viewer\codex-mermaid-viewer.js").Hash) { throw 'Viewer mismatch' }
& $viewer -TyporaDir $mock -Remove
if ((Test-Path $js) -or (Get-FileHash $page).Hash -ne $before) { throw 'Restore failed' }
Write-Host 'Smoke tests passed.'
