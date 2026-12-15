function Find-Typora([string]$Directory) {
    if ($Directory) { $candidates = @($Directory) }
    else {
        $candidates = @(
            Get-Process Typora -ErrorAction SilentlyContinue | Where-Object Path | ForEach-Object { Split-Path $_.Path }
            foreach ($hive in 'HKCU:\Software','HKLM:\Software','HKLM:\Software\WOW6432Node') {
                $key = "$hive\Microsoft\Windows\CurrentVersion"
                Get-ItemProperty "$key\Uninstall\*" -ErrorAction SilentlyContinue |
                    Where-Object DisplayName -Like 'Typora*' | ForEach-Object {
                        if ($_.InstallLocation) { $_.InstallLocation }
                        elseif ($_.DisplayIcon) { Split-Path (($_.DisplayIcon -replace ',\d+$','').Trim('"')) }
                    }
                $appKey = Get-ItemProperty "$key\App Paths\Typora.exe" -ErrorAction SilentlyContinue
                if ($appKey.'(default)') { Split-Path $appKey.'(default)' }
            }
            "$env:ProgramFiles\Typora"
            "$env:LOCALAPPDATA\Programs\Typora"
            Get-Command Typora.exe -CommandType Application -ErrorAction SilentlyContinue | ForEach-Object { Split-Path $_.Source }
        )
    }
    $found = @($candidates | Where-Object { $_ -and (Test-Path -LiteralPath (Join-Path $_ 'Typora.exe') -PathType Leaf) } |
        ForEach-Object { (Get-Item -LiteralPath $_).FullName.TrimEnd('\') } | Sort-Object -Unique)
    if ($found.Count -ne 1) {
        throw "Specify -TyporaDir with the folder containing Typora.exe. Found: $($found -join ', ')"
    }
    $dir = $found[0]
    [pscustomobject]@{ Directory=$dir; Version=(Get-Item -LiteralPath "$dir\Typora.exe").VersionInfo.ProductVersion }
}
