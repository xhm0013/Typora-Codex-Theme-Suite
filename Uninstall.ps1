#requires -Version 7.2
[CmdletBinding()]
param([string]$TyporaDir,[string]$Destination = (Join-Path $env:APPDATA 'Typora'))
$ErrorActionPreference = 'Stop'
$operation = 'Uninstall'
. "$PSScriptRoot\scripts\Suite.ps1"
