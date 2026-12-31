param(
  [string]$OutDir = (Join-Path $PSScriptRoot "..\assets\sprites\icons"),
  [int]$Scale = 4
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$OutDir = (Resolve-Path $OutDir).Path

$palette = New-Object 'System.Collections.Generic.Dictionary[string,string]'
$palette.Add('.', $null)
# Ink outline
$palette.Add('K', '#2D221C')
# Temple Gold
$palette.Add('Y', '#FFE98C')
$palette.Add('G', '#F5BE3D')
$palette.Add('O', '#E6A82E')
$palette.Add('B', '#B87A18')
$palette.Add('D', '#7D4E0E')
# Lotus Pink
$palette.Add('p', '#FFC4D6')
$palette.Add('P', '#F0789C')
$palette.Add('m', '#D44E78')
$palette.Add('M', '#9E2E52')
# Vermilion Red
$palette.Add('r', '#F2846E')
$palette.Add('R', '#E05A45')
$palette.Add('V', '#C94A38')
$palette.Add('v', '#8E2E22')
# Mekong Blue
$palette.Add('l', '#93D7EE')
$palette.Add('L', '#5EB5D4')
$palette.Add('U', '#3E7CA6')
$palette.Add('u', '#285478')
# Cream / Steel
$palette.Add('W', '#FFFDF5')
$palette.Add('C', '#FBF4E4')
$palette.Add('S', '#DCE2E8')
$palette.Add('s', '#9BA4B0')
$palette.Add('a', '#68717D')
# Chrono Cyan
$palette.Add('q', '#D8FAFF')
$palette.Add('Q', '#7AEBFF')
$palette.Add('c', '#3AC4E0')

function Render-PixelGrid {
  param(
    [string[]]$Grid,
    [string]$OutPath,
    [int]$Scale = 4,
    [switch]$AutoOutline
  )
  $h = $Grid.Count
  $w = $Grid[0].Length
  foreach ($row in $Grid) {
    if ($row.Length -ne $w) {
      throw "Row width mismatch in ${OutPath}: expected $w, got $($row.Length) ('$row')"
    }
  }

  $raw = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $opaque = New-Object 'bool[,]' $w, $h
  for ($y = 0; $y -lt $h; $y++) {
    $line = $Grid[$y]
    for ($x = 0; $x -lt $w; $x++) {
      $ch = $line[$x].ToString()
      if (-not $palette.ContainsKey($ch)) {
        throw "Unknown palette char '$ch' at ($x,$y) in $OutPath"
      }
      $hex = $palette[$ch]
      if ($null -ne $hex) {
        $col = [System.Drawing.ColorTranslator]::FromHtml($hex)
        $raw.SetPixel($x, $y, $col)
        $opaque[$x, $y] = $true
      }
    }
  }

  if ($AutoOutline) {
    $ink = [System.Drawing.ColorTranslator]::FromHtml('#2D221C')
    for ($y = 0; $y -lt $h; $y++) {
      for ($x = 0; $x -lt $w; $x++) {
        if ($opaque[$x, $y]) { continue }
        $adj = $false
        if ($x -gt 0 -and $opaque[$x - 1, $y]) { $adj = $true }
        elseif ($x -lt $w - 1 -and $opaque[$x + 1, $y]) { $adj = $true }
        elseif ($y -gt 0 -and $opaque[$x, $y - 1]) { $adj = $true }
        elseif ($y -lt $h - 1 -and $opaque[$x, $y + 1]) { $adj = $true }
        if ($adj) { $raw.SetPixel($x, $y, $ink) }
      }
    }
  }

  $outBmp = New-Object System.Drawing.Bitmap(($w * $Scale), ($h * $Scale), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($outBmp)
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
  $g.DrawImage($raw, 0, 0, $w * $Scale, $h * $Scale)
  $g.Dispose()
  $raw.Dispose()
  $outBmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
  return $outBmp
}

# 1. powerup_shield.png — Ornate Golden Angkor Lotus Shield (32x32)
$shieldGrid = @(
  '................................',
  '...............YY...............',
  '..............YGOB..............',
  '............YYGGGGYY............',
  '.........YYYGGGYYGGGBBB.........',
  '......YYYGGYYYYOOYYYYGGBBB......',
  '.....YGGYOOOVVVVVVVVOOOBGBB.....',
  '.....YGOOOVVrrrrrrVVVOOOGBB.....',
  '.....YGOOVVrRRRRRRRRVVOOOBB..W..',
  '.....YGOOVVRRRRpRRRRVVOOOBB.WCW.',
  '.....YGOOVVRRRppPRRRVVOOOBB..W..',
  '.....YGOOVVRRpPPPmRRVVOOOBB.....',
  '.....YGOOVVpPpPWPpPmVOOOBBB.....',
  '.....YGOOVpPPPWYWPPPmVOOBBB.....',
  '.....YGOOVpPmPmYmmPmMVOOBBB.....',
  '.....YGOOVVmPPmGPmPMvVOOBBB.....',
  '.....BGOOVVvmPPmmPMvvVOOBBB.....',
  '......BGOOVVvvmmMMvvVOOBBB......',
  '......BGOOVVVvvGGvvVVOOBBB......',
  '..W....BGOOVVVvvvvVVVOOBB.......',
  '.WCW...BBOOVVVVvvVVVOOOBB.......',
  '..W.....BBOOVVVVVVVOOOBB........',
  '.........BBOOVVVVVOOOBB.........',
  '..........BBOOVVVOOOBB..........',
  '...........BBOOVOOOBB...........',
  '............BBOOOOBB............',
  '.............BBOBBB.............',
  '..............BBBB..............',
  '...............BD...............',
  '................................',
  '................................',
  '................................'
)

# 2. powerup_magnet.png — Chunky Cambodian Vermilion & Mekong-Blue Horseshoe Magnet (32x32)
$magnetGrid = @(
  '................................',
  '...............W................',
  '........W.....WYW.....W.........',
  '.......WCW.....Y.....WCW........',
  '........W...Y..W..Y...W.........',
  '............YY...YY.............',
  '.....WWWSSS.........WWWSSS......',
  '....WWWWSSsa.......WWWWSSsa.....',
  '....SSSSSSaa.......SSSSSSaa.....',
  '....Sssssaaa.......Sssssaaa.....',
  '....rrRRVVvv.......lLLUUUuu.....',
  '....rRRRRVvv.......LLUUUUuu.....',
  '....rRRRRVvv.......LLUUUUuu.....',
  '....rRRRRVvv.......LLUUUUuu.....',
  '....rRRRRVvv.......LLUUUUuu.....',
  '....rRRRRVvv.......LLUUUUuu.....',
  '....rRRRRVvv.......LLUUUUuu.....',
  '....rRRRRVVvv.....lLLUUUUuu.....',
  '....rRRRRVVvv.....LLUUUUUuu.....',
  '.....YYGGGBBB.....YYGGGBBB......',
  '.....OGGGGOBB.....OGGGGOBB......',
  '......rRRRRVVvv.LLUUUUUuu.......',
  '......vRRRRRVVVUUUUUUUUu........',
  '.......vvRRRVVVUUUUUUuu.........',
  '........vvvGGYYYOOGuuu..........',
  '.........vvGGGGOBBBuu...........',
  '...........BBGGOBBB.............',
  '.............DDDD...............',
  '................................',
  '................................',
  '................................',
  '................................'
)

# 3. powerup_slowmo.png — Golden Temple Bell / Chrono Lotus (32x32)
$slowmoGrid = @(
  '................................',
  '...............YY...............',
  '..............YGGD..............',
  '..............Y..D..............',
  '..............YGGD..............',
  '.............YYGGOB.............',
  '............YYGGYOBB............',
  '...........YYGGGGOBBB...........',
  '.....q....YYGGGGGOBBBB....q.....',
  '....qQq..YYGGGGYGGOBBBB..qQq....',
  '.....q...YGGGGGYGGOBBBB...q.....',
  '........YGGGGGGYGGOBBBBB........',
  '........YGGGGGGYGGOBBBBB........',
  '.......YGGGGGGYGGGOBBBBB........',
  '.......YGqQQQQQQQQQQqGBB...c....',
  '...c...YGGYOOOOOOOGGGGBB..cQc...',
  '..cQc..YGGGOOOOOOOGGGGBB...c....',
  '...c...YGqQQQQQQQQQQqGBB........',
  '......YGGGGGGYGGGGOBBBBBB.......',
  '......YGGGGGGYGGGGOBBBBBB.......',
  '.....YYGGGGGYGGGGGOBBBBBBB......',
  '....YYGGGGGGYGGGGGOBBBBBBBB.....',
  '....YGGGGGGGYGGGGGOOBBBBBBB.....',
  '...YYGGGGYYGGYGGYOOOBBBBBBBB....',
  '...YGGYGGGOOOOOOOBBBBBBBBBBD....',
  '...BBOOOBBDDDDDDDDBBBBBBBDDD....',
  '....BBDDDD..DGGGDD..DDDDDDD.....',
  '............DGGOBD..............',
  '.............DDDD...............',
  '....q......................q....',
  '...qQq....................qQq...',
  '....q......................q....'
)

$items = @(
  @{ Name = "powerup_shield"; Label = "Golden Lotus Shield"; Grid = $shieldGrid },
  @{ Name = "powerup_magnet"; Label = "Cambodian Magnet";    Grid = $magnetGrid },
  @{ Name = "powerup_slowmo"; Label = "Temple Bell Slow-Mo"; Grid = $slowmoGrid }
)

$bitmaps = @()
foreach ($it in $items) {
  $p = Join-Path $OutDir ($it.Name + ".png")
  $bmp = Render-PixelGrid -Grid $it.Grid -OutPath $p -Scale $Scale -AutoOutline
  $bitmaps += @{ Name = $it.Name; Label = $it.Label; Bmp = $bmp }
  Write-Output ("Saved {0} ({1}x{2})" -f $p, $bmp.Width, $bmp.Height)
}

# Build crisp contact sheet _icons_sheet.png on dark slate checkerboard + warm cream preview!
$sheetW = 860; $sheetH = 380
$sheet = New-Object System.Drawing.Bitmap($sheetW, $sheetH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($sheet)
$g.Clear([System.Drawing.Color]::FromArgb(24, 28, 36))
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit

$titleFont = New-Object System.Drawing.Font("Segoe UI", 14, [System.Drawing.FontStyle]::Bold)
$lblFont = New-Object System.Drawing.Font("Consolas", 10, [System.Drawing.FontStyle]::Bold)
$subFont = New-Object System.Drawing.Font("Segoe UI", 8.5)
$whiteBr = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(240, 244, 248))
$mutedBr = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(148, 163, 184))
$c1 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(50, 58, 72))
$c2 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(72, 82, 98))
$creamBr = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(251, 244, 228))
$inkPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(95, 110, 130), 1)

$g.DrawString("Steav Street — Epic V3 Power-Up Pixel Icons (128x128)", $titleFont, $whiteBr, 20, 12)
$g.DrawString("Crisp 32x32 pixel grid scaled 4x nearest-neighbor with #2D221C espresso outlines (checkerboard + HUD 32px preview)", $subFont, $mutedBr, 20, 38)

for ($i = 0; $i -lt $bitmaps.Count; $i++) {
  $it = $bitmaps[$i]
  $x = 20 + $i * 276
  $y = 66
  $bw = 256; $bh = 216
  for ($cy = 0; $cy -lt $bh; $cy += 12) {
    for ($cx = 0; $cx -lt $bw; $cx += 12) {
      $br = if ((([int]($cx / 12)) + ([int]($cy / 12))) % 2 -eq 0) { $c1 } else { $c2 }
      $g.FillRectangle($br, $x + $cx, $y + $cy, [Math]::Min(12, $bw - $cx), [Math]::Min(12, $bh - $cy))
    }
  }
  $g.DrawImage($it.Bmp, $x + 64, $y + 24, 128, 128)
  # Cream pill preview at HUD scale (32x32)
  $g.FillRectangle($creamBr, $x + 12, $y + 166, 42, 42)
  $g.DrawImage($it.Bmp, $x + 17, $y + 171, 32, 32)
  $g.DrawString("32px HUD", $subFont, $mutedBr, $x + 62, $y + 180)
  $g.DrawRectangle($inkPen, $x, $y, $bw, $bh)
  $g.DrawString($it.Name + ".png", $lblFont, $whiteBr, $x + 2, $y + $bh + 8)
  $g.DrawString($it.Label, $subFont, $mutedBr, $x + 2, $y + $bh + 28)
}

$sheetPath = Join-Path $OutDir "_icons_sheet.png"
$sheet.Save($sheetPath, [System.Drawing.Imaging.ImageFormat]::Png)
foreach ($it in $bitmaps) { $it.Bmp.Dispose() }
$sheet.Dispose(); $g.Dispose()
Write-Output "Saved contact sheet: $sheetPath"
