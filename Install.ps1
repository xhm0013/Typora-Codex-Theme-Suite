#requires -Version 7.2
[CmdletBinding()]
param(
    [switch]$Recommended, [string]$TyporaDir, [switch]$SkipViewer,
    [switch]$AutoStart, [switch]$ThemesOnly,
    [string]$Destination = (Join-Path $env:APPDATA 'Typora')
)
$ErrorActionPreference = 'Stop'
if ($ThemesOnly -and ($Recommended -or $AutoStart)) { throw 'ThemesOnly cannot enable tools.' }
if (!$Recommended -and ($SkipViewer -or $TyporaDir)) { throw 'Use -Recommended with viewer options.' }
$operation = 'Install'
. "$PSScriptRoot\scripts\Suite.ps1"
