# Only copy the named X1 outputs. Third-party runtimes stay outside signing requests.
param(
  [Parameter(Mandatory)][ValidateSet('stage','accept','installed','preflight')][string]$Mode,
  [ValidateSet('app','installers')][string]$Group='app',
  [string]$InstalledRoot
)
$ErrorActionPreference = 'Stop'
if ($Mode -eq 'preflight') {
  foreach ($key in 'SIGNPATH_API_TOKEN','SIGNPATH_ORGANIZATION_ID','SIGNPATH_PROJECT_SLUG','SIGNPATH_POLICY_SLUG','SIGNPATH_APP_CONFIG','SIGNPATH_INSTALLERS_CONFIG') {
    if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($key))) { throw "Missing $key. No unsigned release will be published." }
  }
  if ($env:SIGNPATH_APP_CONFIG -eq $env:SIGNPATH_INSTALLERS_CONFIG) { throw 'Use separate artifact configurations' }
  return
}

$v = (Get-Content package.json -Raw | ConvertFrom-Json).version
if ($v -notmatch '^\d+\.\d+\.\d+-beta\.\d+$') { throw 'Expected a Windows beta' }
$root = "dist-electron/$v"
$appRoot = "$root/update/win-unpacked"
if ($Mode -eq 'installed') {
  if (!$InstalledRoot -or $Group -ne 'app') { throw 'Expected an installed app' }
  $appRoot = $InstalledRoot
}
$files = [ordered]@{}
if ($Group -eq 'app') {
  $files['X1 Chat.exe'] = "$appRoot/X1 Chat.exe"
  foreach ($name in 'X1Loader.exe','YuriWindow.exe','YuriPractice.exe') {
    $files[$name] = "$appRoot/resources/engine/$name"
  }
} else {
  $files["X1-Chat-Setup-$v.exe"] = "$root/setup/X1-Chat-Setup-$v.exe"
  $files["X1-Chat-Update-$v.exe"] = "$root/update/X1-Chat-Update-$v.exe"
}
$staging = "signpath-input/$Group"
$signed = "signpath-output/$Group"
if ($Mode -eq 'stage') {
  if (Test-Path -LiteralPath $staging) { throw "Stale staging directory $staging" }
  New-Item -ItemType Directory -Path $staging | Out-Null
}
if ($Mode -eq 'accept') {
  $entries = @(Get-ChildItem -LiteralPath $signed -Force)
  if ($entries.Count -ne $files.Count) { throw 'Unexpected SignPath output count' }
  foreach ($entry in $entries) {
    if ($entry.PSIsContainer -or ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) -or !$files.Contains($entry.Name)) {
      throw 'Unexpected SignPath output'
    }
  }
}
foreach ($name in $files.Keys) {
  $file = if ($Mode -eq 'accept') { "$signed/$name" } else { $files[$name] }
  $item = Get-Item -LiteralPath $file
  $meta = $item.VersionInfo
  if (!$item.Length -or $meta.ProductName -cne 'X1 Chat' -or $meta.ProductVersion -cne $v -or $meta.FileVersion -cne $v) {
    throw "Unexpected product name or version for $name"
  }
  $sig = Get-AuthenticodeSignature -LiteralPath $item.FullName
  if ($Mode -eq 'stage') {
    if ($sig.Status -ne 'NotSigned') { throw "Unexpected input signature for $name" }
    Copy-Item -LiteralPath $file -Destination "$staging/$name"
  } else {
    if ($sig.Status -ne 'Valid' -or $sig.SignatureType -ne 'Authenticode' -or !$sig.TimeStamperCertificate -or
        $sig.SignerCertificate.GetNameInfo([System.Security.Cryptography.X509Certificates.X509NameType]::SimpleName,$false) -cne 'SignPath Foundation') {
      throw "Invalid or unexpected Windows signature for $name"
    }
    Write-Output "Verified $name with SignPath Foundation"
  }
}
# Never replace even one binary until every returned member passes verification.
if ($Mode -eq 'accept') {
  foreach ($name in $files.Keys) {
    Copy-Item -LiteralPath "$signed/$name" -Destination $files[$name] -Force
  }
}
