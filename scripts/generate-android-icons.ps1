# Generates Android launcher icons from the Feishin source icon.
# Requires Windows PowerShell 5.1 with System.Drawing (built in).
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root 'assets\icons\512x512.png'
$res = Join-Path $root 'android\app\src\main\res'

$sizes = @{
    'mdpi'    = 48
    'hdpi'    = 72
    'xhdpi'   = 96
    'xxhdpi'  = 144
    'xxxhdpi' = 192
}

$src = [System.Drawing.Image]::FromFile($source)
try {
    foreach ($density in $sizes.Keys) {
        $size = $sizes[$density]
        $bmp = New-Object System.Drawing.Bitmap($size, $size)
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $g.Clear([System.Drawing.Color]::Transparent)
        $g.DrawImage($src, 0, 0, $size, $size)
        $g.Dispose()

        $dir = Join-Path $res "mipmap-$density"
        $bmp.Save((Join-Path $dir 'ic_launcher.png'), [System.Drawing.Imaging.ImageFormat]::Png)
        $bmp.Save((Join-Path $dir 'ic_launcher_round.png'), [System.Drawing.Imaging.ImageFormat]::Png)
        $bmp.Dispose()
    }
}
finally {
    $src.Dispose()
}

# Remove the adaptive-icon XML so the generated legacy bitmaps are used on all API levels.
$adaptive = Join-Path $res 'mipmap-anydpi-v26'
if (Test-Path $adaptive) {
    Remove-Item (Join-Path $adaptive 'ic_launcher.xml') -ErrorAction SilentlyContinue
    Remove-Item (Join-Path $adaptive 'ic_launcher_round.xml') -ErrorAction SilentlyContinue
}

Write-Host 'Android launcher icons generated.'
