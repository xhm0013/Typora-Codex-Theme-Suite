function Get-PasteLink {
    $shell = New-Object -ComObject WScript.Shell
    $link = $shell.CreateShortcut($shortcut)
    if ((Test-Path -LiteralPath $shortcut) -and $link.TargetPath -ne $exe) {
        throw "Unrelated startup shortcut already exists: $shortcut"
    }
    return $link
}
function Set-PasteStartup {
    $link = Get-PasteLink
    $link.TargetPath = $exe
    $link.WorkingDirectory = Split-Path $exe
    $link.Arguments = ''
    $link.WindowStyle = 7
    $link.Description = 'Typora Codex Paste'
    $link.Save()
}
function Test-PasteStartup {
    if (!(Test-Path -LiteralPath $shortcut)) { throw 'Missing startup shortcut.' }
    $link = Get-PasteLink
    if ($link.Arguments -or $link.WorkingDirectory -ne (Split-Path $exe) -or $link.WindowStyle -ne 7) {
        throw 'Startup shortcut settings differ.'
    }
}
function Get-SuiteProcess {
    Get-Process -Name CodexPaste -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }
}
function Start-SuiteProcess {
    if (!(Get-SuiteProcess)) {
        Start-Process -FilePath $exe -WorkingDirectory (Split-Path $exe) -WindowStyle Hidden
        Start-Sleep -Milliseconds 900
    }
    if (@(Get-SuiteProcess).Count -ne 1) { throw 'Codex Paste did not stay running.' }
}
