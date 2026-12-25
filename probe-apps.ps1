param([string]$Names = '')

$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$result = @{}
if (-not $Names) {
  Write-Output '{}'
  exit 0
}

$list = $Names.Split(',') | ForEach-Object { $_.Trim() } | Where-Object { $_ -match '^[A-Za-z0-9._ -]{1,64}$' } | Select-Object -Unique -First 16
foreach ($name in $list) {
  $proc = Get-Process -Name $name -ErrorAction SilentlyContinue | Where-Object { $_.Path } | Select-Object -First 1
  if ($proc) {
    try {
      $vi = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($proc.Path)
      $result[$name.ToLowerInvariant()] = @{
        desc = if ($vi.FileDescription) { $vi.FileDescription.Trim() } else { '' }
        prod = if ($vi.ProductName) { $vi.ProductName.Trim() } else { '' }
      }
    } catch {}
  }
}

$result | ConvertTo-Json -Compress
