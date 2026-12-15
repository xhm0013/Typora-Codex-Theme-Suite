#requires -Version 7.2
[CmdletBinding()]
param([string]$TyporaDir,[string]$Destination = (Join-Path $env:APPDATA 'Typora'),[switch]$RequireRunning)
$ErrorActionPreference = 'Stop'
$operation = 'Verify'
. "$PSScriptRoot\scripts\Suite.ps1"
