param([float]$Tracking = 0, [string]$OutputName = 'dofida-sora-semibold-specimen.png')
Add-Type -AssemblyName System.Drawing
$fontCollection = New-Object System.Drawing.Text.PrivateFontCollection
$fontCollection.AddFontFile((Join-Path $PSScriptRoot 'fonts/Sora-SemiBold.ttf'))
$family = $fontCollection.Families[0]
$font = New-Object System.Drawing.Font($family, 190, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$bitmap = New-Object System.Drawing.Bitmap(1800, 820)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.Clear([System.Drawing.Color]::White)
$graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$format = [System.Drawing.StringFormat]::GenericTypographic.Clone()
$format.Alignment = [System.Drawing.StringAlignment]::Center
$format.LineAlignment = [System.Drawing.StringAlignment]::Center
if ($Tracking -eq 0) {
    $graphics.DrawString('Dofida', $font, [System.Drawing.Brushes]::Black, (New-Object System.Drawing.RectangleF(0, 0, 1800, 740)), $format)
} else {
    $glyphFormat = [System.Drawing.StringFormat]::GenericTypographic.Clone()
    $glyphFormat.LineAlignment = [System.Drawing.StringAlignment]::Center
    $text = 'Dofida'
    $widths = @($text.ToCharArray() | ForEach-Object { $graphics.MeasureString([string]$_, $font, 1800, $glyphFormat).Width })
    $gaps = @(0..($text.Length - 2) | ForEach-Object { if ($text[$_] -eq 'f' -and $text[$_ + 1] -eq 'i') { [Math]::Max($Tracking, -2) } else { $Tracking } })
    $totalWidth = ($widths | Measure-Object -Sum).Sum + ($gaps | Measure-Object -Sum).Sum
    $cursorX = (1800 - $totalWidth) / 2
    for ($i = 0; $i -lt $text.Length; $i++) {
        $graphics.DrawString([string]$text[$i], $font, [System.Drawing.Brushes]::Black, (New-Object System.Drawing.RectangleF($cursorX, 0, 400, 740)), $glyphFormat)
        $cursorX += $widths[$i]
        if ($i -lt $gaps.Length) { $cursorX += $gaps[$i] }
    }
    $glyphFormat.Dispose()
}
$label = New-Object System.Drawing.Font('Segoe UI', 23, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$caption = if ($Tracking -eq 0) { 'SORA SEMIBOLD / ORIGINAL TYPEFACE' } else { 'SORA SEMIBOLD / TIGHTER SPACING' }
$graphics.DrawString($caption, $label, [System.Drawing.Brushes]::DimGray, (New-Object System.Drawing.RectangleF(0, 680, 1800, 80)), $format)
$bitmap.Save((Join-Path $PSScriptRoot $OutputName), [System.Drawing.Imaging.ImageFormat]::Png)
Write-Output "Rendered actual font: $($family.Name)"
$graphics.Dispose()
$bitmap.Dispose()
$font.Dispose()
$label.Dispose()
$fontCollection.Dispose()
