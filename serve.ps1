param([switch]$NoOpen)
# Serves index.html from this folder at http://localhost:8642/ and opens it.
# YouTube will not play inside a page opened straight from a file (Error 153),
# so the page has to come from a web address. Close this window to stop.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$page = [IO.File]::ReadAllBytes((Join-Path $here 'index.html'))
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
  if ($ctx.Request.Url.AbsolutePath -eq '/' -or $ctx.Request.Url.AbsolutePath -eq '/index.html') {
    $res.ContentType = 'text/html; charset=utf-8'
    $res.OutputStream.Write($page, 0, $page.Length)
  } else { $res.StatusCode = 404 }
  $res.Close()
}
