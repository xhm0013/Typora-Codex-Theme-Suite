function Update-SuiteViewer([switch]$Remove) {
    & "$root\viewer\Viewer.ps1" -TyporaDir $app.Directory -Remove:$Remove
}
function Test-SuiteViewer {
    $html = [IO.File]::ReadAllText($page)
    $tag = '<script defer src="./codex-mermaid-viewer.js"></script>'
    if ([regex]::Matches($html,[regex]::Escape($tag)).Count -ne 1) { throw 'Expected one viewer reference.' }
    if ((Get-FileHash -LiteralPath $viewer).Hash -ne (Get-FileHash "$root\viewer\codex-mermaid-viewer.js").Hash) {
        throw 'Viewer script mismatch.'
    }
}
