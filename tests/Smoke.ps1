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
Write-Host 'Smoke tests passed.'
