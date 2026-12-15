# Manipulate individual JSON nodes to preserve unrelated settings and data types.
$preferences = [ordered]@{
    theme = '"codex-light.css"'
    isDarkMode = 'false'
    backgroundColor = '"#FFFFFF"'
    enable_inline_math = 'true'
    enable_diagram = 'true'
}
function Read-TyporaProfile {
    if (!(Test-Path -LiteralPath $profilePath -PathType Leaf)) {
        throw 'Open Typora once, then save your work and quit it before installation.'
    }
    $utf = [Text.UTF8Encoding]::new($false,$true)
    $json = $utf.GetString([Convert]::FromHexString([IO.File]::ReadAllText($profilePath).Trim()))
    $doc = [System.Text.Json.Nodes.JsonNode]::Parse($json)
    if ($doc -isnot [System.Text.Json.Nodes.JsonObject] -or !$doc.ContainsKey('version')) {
        throw 'Unsupported Typora profile.'
    }
    return ,$doc
}
function Get-OriginalSettings($Doc) {
    $saved = @{}
    foreach ($key in $preferences.Keys) {
        if ($Doc.ContainsKey($key)) {
            $saved[$key] = if ($null -eq $Doc[$key]) {'null'} else {$Doc[$key].ToJsonString()}
        }
    }
    # Legacy manual installation did not record a previous theme.
    if ($saved.theme -in '"codex-light.css"','"codex-dark.css"') {
        $saved.theme = '"github.css"'
        $saved.isDarkMode = 'false'
        $saved.backgroundColor = '"#FFFFFF"'
    }
    return $saved
}
function Set-TyporaSettings($Doc,$Saved,[switch]$Restore) {
    $suiteTheme = $null -ne $Doc['theme'] -and $Doc['theme'].ToJsonString() -in '"codex-light.css"','"codex-dark.css"'
    foreach ($key in $preferences.Keys) {
        if ($Restore) {
            # Preserve settings changed independently since installation.
            if ($key -in 'theme','isDarkMode','backgroundColor') {
                if (!$suiteTheme) { continue }
            } elseif ($null -eq $Doc[$key] -or $Doc[$key].ToJsonString() -ne $preferences[$key]) { continue }
            if (!$Saved.Contains($key)) { [void]$Doc.Remove($key); continue }
            $value = $Saved[$key]
        } else { $value = $preferences[$key] }
        $Doc[$key] = [System.Text.Json.Nodes.JsonNode]::Parse([string]$value)
    }
    $hex = [Convert]::ToHexString([Text.Encoding]::UTF8.GetBytes($Doc.ToJsonString())).ToLowerInvariant()
    Write-SuiteText $profilePath $hex
}
function Test-TyporaSettings {
    $doc = Read-TyporaProfile
    foreach ($key in $preferences.Keys) {
        if ($null -eq $doc[$key] -or $doc[$key].ToJsonString() -cne $preferences[$key]) {
            throw "Recommended preference mismatch: $key"
        }
    }
}
