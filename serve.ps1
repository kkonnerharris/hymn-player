param([switch]$NoOpen)
# Serves index.html (and its hymns.js and player.js) from this folder at http://localhost:8642/ and opens it.
# YouTube will not play inside a page opened straight from a file (Error 153),
# so the page has to come from a web address. Close this window to stop.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8' }
$port = 8642
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
try { $listener.Start() } catch {
  Write-Host "Port $port is busy - the player may already be running. Opening it anyway."
  Start-Process "http://localhost:$port/"; Start-Sleep 5; exit
}
Write-Host "Hymn player is running at http://localhost:$port/"
Write-Host "Keep this window open during the service. Close it when you are done."
if (-not $NoOpen) { Start-Process "http://localhost:$port/" }
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $res = $ctx.Response
  $name = $ctx.Request.Url.AbsolutePath.TrimStart('/')
  if ($name -eq '') { $name = 'index.html' }
  # Only plain file names in this folder (index.html, hymns.js, player.js ...), nothing else.
  $file = Join-Path $here $name
  $ext = [IO.Path]::GetExtension($name).ToLower()
  if ($name -match '^[\w.-]+$' -and $types.ContainsKey($ext) -and (Test-Path -LiteralPath $file -PathType Leaf)) {
    $bytes = [IO.File]::ReadAllBytes($file)
    $res.ContentType = $types[$ext]
    $res.Headers.Add('Cache-Control', 'no-cache')
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
  } else { $res.StatusCode = 404 }
  $res.Close()
}
