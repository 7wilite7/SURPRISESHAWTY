# The Cinema of Us - local preview server (no installs needed)
# Usage:  powershell -ExecutionPolicy Bypass -File serve.ps1        then open http://localhost:8080/
#         powershell -ExecutionPolicy Bypass -File serve.ps1 -Port 9000
param([int]$Port = 8080)

$root = [IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$mime = @{
  '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'
  '.json'='application/json'; '.svg'='image/svg+xml'; '.ico'='image/x-icon'; '.txt'='text/plain; charset=utf-8'; '.md'='text/plain; charset=utf-8'
  '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.png'='image/png'; '.webp'='image/webp'; '.gif'='image/gif'; '.avif'='image/avif'
  '.mp4'='video/mp4'; '.m4v'='video/mp4'; '.webm'='video/webm'; '.mov'='video/quicktime'
  '.mp3'='audio/mpeg'; '.m4a'='audio/mp4'; '.aac'='audio/aac'; '.wav'='audio/wav'; '.ogg'='audio/ogg'
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "The Cinema of Us is showing at http://localhost:$Port/   (Ctrl+C to stop)"

while ($listener.IsListening) {
  $ctx = $listener.GetContext(); $req = $ctx.Request; $res = $ctx.Response
  try {
    $rel = [Uri]::UnescapeDataString($req.Url.AbsolutePath.TrimStart('/'))
    if (-not $rel) { $rel = 'index.html' }
    $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if (-not $file.StartsWith($root) -or -not (Test-Path -LiteralPath $file -PathType Leaf)) {
      $res.StatusCode = 404; continue
    }
    $ext = [IO.Path]::GetExtension($file).ToLower()
    $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
    $res.AddHeader('Accept-Ranges', 'bytes')
    $res.AddHeader('Cache-Control', 'no-cache')
    $fs = [IO.File]::Open($file, 'Open', 'Read', 'ReadWrite')
    try {
      $len = $fs.Length; $start = 0; $end = $len - 1
      $range = $req.Headers['Range']
      if ($range -and $range -match 'bytes=(\d*)-(\d*)') {
        if ($matches[1] -ne '') { $start = [int64]$matches[1]; if ($matches[2] -ne '') { $end = [Math]::Min([int64]$matches[2], $len - 1) } }
        elseif ($matches[2] -ne '') { $start = [Math]::Max(0, $len - [int64]$matches[2]) }
        $res.StatusCode = 206
        $res.AddHeader('Content-Range', "bytes $start-$end/$len")
      }
      $count = $end - $start + 1
      $res.ContentLength64 = [Math]::Max(0, $count)
      if ($req.HttpMethod -ne 'HEAD' -and $count -gt 0) {
        [void]$fs.Seek($start, 'Begin')
        $buf = New-Object byte[] 262144
        $left = $count
        while ($left -gt 0) {
          $n = $fs.Read($buf, 0, [int][Math]::Min($buf.Length, $left))
          if ($n -le 0) { break }
          $res.OutputStream.Write($buf, 0, $n); $left -= $n
        }
      }
    } finally { $fs.Close() }
  } catch {
    # client closed the connection (normal when video seeks) - ignore
  } finally {
    try { $res.Close() } catch {}
  }
}
