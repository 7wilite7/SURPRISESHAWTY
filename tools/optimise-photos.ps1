# The Cinema of Us - photo optimiser (Windows, nothing to install)
# Resizes photos to a sensible size for the web, fixes phone rotation,
# and saves them as high-quality JPEGs. Your originals are kept.
#
#   powershell -ExecutionPolicy Bypass -File tools\optimise-photos.ps1
#   powershell -ExecutionPolicy Bypass -File tools\optimise-photos.ps1 -MaxSize 2048 -Quality 80
#
# Reads:   media\photos\*.jpg|jpeg|png
# Backup:  media\_originals\   (first run only, never overwritten)
# HEIC (iPhone) files: convert first - iPhone Settings > Camera > Formats > Most Compatible,
# or open in the Windows Photos app and "Save as" JPG.
param([int]$MaxSize = 2560, [int]$Quality = 84)

Add-Type -AssemblyName System.Drawing
$root    = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$photos  = Join-Path $root 'media\photos'
$backup  = Join-Path $root 'media\_originals'
New-Item -ItemType Directory -Force $backup | Out-Null

$codec  = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]$Quality)

$files = Get-ChildItem -LiteralPath $photos -File | Where-Object { $_.Extension -match '^\.(jpe?g|png)$' }
if (-not $files) { Write-Host "No photos found in $photos"; exit }

foreach ($f in $files) {
  $orig = Join-Path $backup $f.Name
  if (-not (Test-Path -LiteralPath $orig)) { Copy-Item -LiteralPath $f.FullName $orig }
  $img = [System.Drawing.Image]::FromFile($orig)
  try {
    # honour the camera's rotation flag
    if ($img.PropertyIdList -contains 0x0112) {
      switch ([int]$img.GetPropertyItem(0x0112).Value[0]) {
        2 { $img.RotateFlip('RotateNoneFlipX') } 3 { $img.RotateFlip('Rotate180FlipNone') }
        4 { $img.RotateFlip('Rotate180FlipX') }  5 { $img.RotateFlip('Rotate90FlipX') }
        6 { $img.RotateFlip('Rotate90FlipNone') } 7 { $img.RotateFlip('Rotate270FlipX') }
        8 { $img.RotateFlip('Rotate270FlipNone') }
      }
    }
    $scale = [Math]::Min(1.0, $MaxSize / [Math]::Max($img.Width, $img.Height))
    $w = [int][Math]::Round($img.Width * $scale); $h = [int][Math]::Round($img.Height * $scale)
    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'HighQuality'; $g.PixelOffsetMode = 'HighQuality'
    $g.Clear([System.Drawing.Color]::Black)
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose()
    $outName = [IO.Path]::ChangeExtension($f.Name, '.jpg')
    $out = Join-Path $photos $outName
    $img.Dispose(); $img = $null
    if ($f.Extension -ne '.jpg') { Remove-Item -LiteralPath $f.FullName }
    $bmp.Save($out, $codec, $params); $bmp.Dispose()
    $kb = [Math]::Round((Get-Item -LiteralPath $out).Length / 1KB)
    Write-Host ("{0,-34} {1,5} x {2,-5} {3,6} KB" -f $outName, $w, $h, $kb)
    if ($outName -ne $f.Name) { Write-Host "   note: renamed to .jpg - update the path in content/config.js" -ForegroundColor Yellow }
  } finally { if ($img) { $img.Dispose() } }
}
Write-Host "`nDone. Originals are in media\_originals"
