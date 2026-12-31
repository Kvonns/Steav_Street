# Render diagnostic rig overlay sheet for all 6 vehicle PNGs.
# Reads assets/sprites/vehicle_rigs.json and outputs assets/sprites/_rig_check.png.
param(
    [string]$RigsPath = "assets/sprites/vehicle_rigs.json",
    [string]$SpriteDir = "assets/sprites",
    [string]$OutPath = "assets/sprites/_rig_check.png",
    [double]$Zoom = 2.0
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

if (-not (Test-Path $RigsPath)) {
    throw "Rigs file not found: $RigsPath"
}

$rigs = Get-Content -Raw $RigsPath | ConvertFrom-Json
$order = @('tuktuk', 'romork', 'camry', 'truck', 'honda_dream', 'youngster_samurai')

$cols = 3
$rows = 2
$cellPad = 26
$headerH = 34
$maxCellW = 0
$maxCellH = 0

foreach ($key in $order) {
    $v = $rigs.vehicles.$key
    $cw = [int][Math]::Ceiling($v.w * $Zoom) + $cellPad * 2
    $ch = [int][Math]::Ceiling($v.h * $Zoom) + $cellPad * 2 + $headerH
    if ($cw -gt $maxCellW) { $maxCellW = $cw }
    if ($ch -gt $maxCellH) { $maxCellH = $ch }
}

$sheetW = $maxCellW * $cols
$sheetH = $maxCellH * $rows

$sheet = New-Object System.Drawing.Bitmap($sheetW, $sheetH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($sheet)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit

$g.Clear([System.Drawing.Color]::FromArgb(255, 22, 24, 30))

$titleFont = New-Object System.Drawing.Font("Consolas", 13, [System.Drawing.FontStyle]::Bold)
$smallFont = New-Object System.Drawing.Font("Consolas", 9, [System.Drawing.FontStyle]::Regular)
$whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 238, 242, 250))
$dimBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(200, 165, 175, 195))
$checkA = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 38, 42, 52))
$checkB = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 50, 55, 68))
$gridPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(48, 255, 255, 255), 1)
$borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 78, 86, 108), 2)

$cyanPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 0, 245, 255), 2.5)
$cyanFill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(45, 0, 245, 255))
$redBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 45, 45))
$redPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 255, 255, 255), 1.5)
$yellowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(230, 255, 230, 0))
$yellowCone = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(65, 255, 235, 70))
$yellowPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 255, 220, 0), 2)
$orangeBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(245, 255, 92, 24))
$greenPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 40, 255, 110), 2.5)
$greenPen.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
$magentaPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 255, 40, 225), 2.5)
$magentaPen.DashStyle = [System.Drawing.Drawing2D.DashStyle]::DashDot
$purplePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 195, 95, 255), 3.0)
$purpleBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 210, 120, 255))

function Draw-Cross {
    param($gfx, $pen, [float]$x, [float]$y, [float]$s)
    $gfx.DrawLine($pen, $x - $s, $y, $x + $s, $y)
    $gfx.DrawLine($pen, $x, $y - $s, $x, $y + $s)
}

for ($i = 0; $i -lt $order.Count; $i++) {
    $key = $order[$i]
    $v = $rigs.vehicles.$key
    $col = $i % $cols
    $row = [int][Math]::Floor($i / $cols)

    $cellX = $col * $maxCellW
    $cellY = $row * $maxCellH

    $drawW = [int][Math]::Round($v.w * $Zoom)
    $drawH = [int][Math]::Round($v.h * $Zoom)
    $ox = $cellX + [int][Math]::Floor(($maxCellW - $drawW) / 2)
    $oy = $cellY + $headerH + [int][Math]::Floor(($maxCellH - $headerH - $drawH) / 2)

    # Cell frame
    $g.DrawRectangle($borderPen, $cellX + 2, $cellY + 2, $maxCellW - 4, $maxCellH - 4)
    $header = "$key  ($($v.w)x$($v.h))  wheels:$($v.wheels.Count)"
    $g.DrawString($header, $titleFont, $whiteBrush, [float]($cellX + 12), [float]($cellY + 8))

    # Checkerboard behind sprite
    $tile = 16
    for ($cy = 0; $cy -lt $drawH; $cy += $tile) {
        for ($cx = 0; $cx -lt $drawW; $cx += $tile) {
            $tw = [Math]::Min($tile, $drawW - $cx)
            $th = [Math]::Min($tile, $drawH - $cy)
            $b = if ((([int]($cx / $tile) + [int]($cy / $tile)) % 2) -eq 0) { $checkA } else { $checkB }
            $g.FillRectangle($b, $ox + $cx, $oy + $cy, $tw, $th)
        }
    }

    # Draw sprite
    $imgPath = Join-Path $SpriteDir "$key.png"
    $bmp = New-Object System.Drawing.Bitmap($imgPath)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
    $g.DrawImage($bmp, (New-Object System.Drawing.Rectangle($ox, $oy, $drawW, $drawH)))
    $bmp.Dispose()

    # Subtle 40px native-pixel grid overlay
    for ($px = 0; $px -le $v.w; $px += 40) {
        $sx = [float]($ox + $px * $Zoom)
        $g.DrawLine($gridPen, $sx, [float]$oy, $sx, [float]($oy + $drawH))
        $g.DrawString("$px", $smallFont, $dimBrush, $sx + 1, [float]($oy + 2))
    }
    for ($py = 0; $py -le $v.h; $py += 40) {
        $sy = [float]($oy + $py * $Zoom)
        $g.DrawLine($gridPen, [float]$ox, $sy, [float]($ox + $drawW), $sy)
        $g.DrawString("$py", $smallFont, $dimBrush, [float]($ox + 2), $sy + 1)
    }

    # Green dashed windshield box
    if ($v.PSObject.Properties['windshield']) {
        $ws = $v.windshield
        $x1 = [float]($ox + $ws.x1 * $drawW)
        $y1 = [float]($oy + $ws.y1 * $drawH)
        $ww = [float](($ws.x2 - $ws.x1) * $drawW)
        $wh = [float](($ws.y2 - $ws.y1) * $drawH)
        $g.DrawRectangle($greenPen, $x1, $y1, $ww, $wh)
        $g.DrawString("WS", $smallFont, (New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 60, 255, 130))), $x1 + 3, $y1 + 2)
    }

    # Magenta vertical hitchX split (romork)
    if ($v.PSObject.Properties['hitchX']) {
        $hx = [float]($ox + $v.hitchX * $drawW)
        $g.DrawLine($magentaPen, $hx, [float]($oy - 10), $hx, [float]($oy + $drawH + 10))
        $hxPx = [int][Math]::Round($v.hitchX * $v.w)
        $g.DrawString("HITCH x=$hxPx", $smallFont, (New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 80, 235))), $hx + 4, [float]($oy + 14))
    }

    # Cyan wheel ellipses
    foreach ($wh in $v.wheels) {
        $wcx = [float]($ox + $wh.cx * $drawW)
        $wcy = [float]($oy + $wh.cy * $drawH)
        $wrx = [float]($wh.rx * $drawW)
        $wry = [float]($wh.ry * $drawH)
        $state = $g.Save()
        $g.TranslateTransform($wcx, $wcy)
        $g.RotateTransform([float]$wh.angleDeg)
        $g.FillEllipse($cyanFill, -$wrx, -$wry, $wrx * 2, $wry * 2)
        $g.DrawEllipse($cyanPen, -$wrx, -$wry, $wrx * 2, $wry * 2)
        # Draw axis ticks
        $g.DrawLine($cyanPen, -$wrx * 0.45, 0, $wrx * 0.45, 0)
        $g.DrawLine($cyanPen, 0, -$wry * 0.45, 0, $wry * 0.45)
        $g.Restore($state)
        $lbl = "$([int][Math]::Round($wh.cx*$v.w)),$([int][Math]::Round($wh.cy*$v.h)) $($wh.angleDeg)d"
        $g.DrawString($lbl, $smallFont, (New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 130, 255, 255))), $wcx - 32, $wcy + $wry + 2)
    }

    # Yellow headlights + subtle forward cone
    foreach ($hl in $v.headlights) {
        $hx = [float]($ox + $hl.x * $drawW)
        $hy = [float]($oy + $hl.y * $drawH)
        $hr = [float]($hl.r * $drawW * 0.48)
        $conePts = [System.Drawing.PointF[]]@(
            (New-Object System.Drawing.PointF($hx, $hy)),
            (New-Object System.Drawing.PointF(($hx - 54), ($hy - 6))),
            (New-Object System.Drawing.PointF(($hx - 44), ($hy + 28)))
        )
        $g.FillPolygon($yellowCone, $conePts)
        $g.FillEllipse($yellowBrush, $hx - $hr, $hy - $hr, $hr * 2, $hr * 2)
        $g.DrawEllipse($yellowPen, $hx - $hr, $hy - $hr, $hr * 2, $hr * 2)
    }

    # Orange-red taillights
    foreach ($tl in $v.taillights) {
        $tx = [float]($ox + $tl.x * $drawW)
        $ty = [float]($oy + $tl.y * $drawH)
        $tr = [float]($tl.r * $drawW * 0.5)
        $g.FillEllipse($orangeBrush, $tx - $tr, $ty - $tr, $tr * 2, $tr * 2)
        $g.DrawEllipse($redPen, $tx - $tr, $ty - $tr, $tr * 2, $tr * 2)
    }

    # Red exhaust dots + exhaustDir arrow
    foreach ($ex in $v.exhaust) {
        $exx = [float]($ox + $ex.x * $drawW)
        $exy = [float]($oy + $ex.y * $drawH)
        if ($v.PSObject.Properties['exhaustDir']) {
            $ed = $v.exhaustDir
            $arrowPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 255, 85, 85), 2.5)
            $arrowPen.EndCap = [System.Drawing.Drawing2D.LineCap]::ArrowAnchor
            $g.DrawLine($arrowPen, $exx, $exy, [float]($exx + $ed.dx * 34), [float]($exy + $ed.dy * 34))
            $arrowPen.Dispose()
        }
        $g.FillEllipse($redBrush, $exx - 7, $exy - 7, 14, 14)
        $g.DrawEllipse($redPen, $exx - 7, $exy - 7, 14, 14)
        Draw-Cross $g $redPen $exx $exy 9
    }

    # Lime grounded tire contact markers
    if ($v.PSObject.Properties['tireContacts']) {
        $limePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 160, 255, 45), 2.5)
        $limeBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 160, 255, 45))
        foreach ($tc in $v.tireContacts) {
            $tcx = [float]($ox + $tc.x * $drawW)
            $tcy = [float]($oy + $tc.y * $drawH)
            $g.DrawLine($limePen, $tcx - 10, $tcy, $tcx + 10, $tcy)
            $g.FillEllipse($limeBrush, $tcx - 4, $tcy - 4, 8, 8)
            $g.DrawEllipse($redPen, $tcx - 4, $tcy - 4, 8, 8)
        }
        $limePen.Dispose()
        $limeBrush.Dispose()
    }

    # Amber front-side turn blinker marker
    if ($v.PSObject.Properties['blinker']) {
        $bl = $v.blinker
        $bx = [float]($ox + $bl.x * $drawW)
        $by = [float]($oy + $bl.y * $drawH)
        $amberBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 155, 20))
        $bPts = [System.Drawing.PointF[]]@(
            (New-Object System.Drawing.PointF($bx, ($by - 8))),
            (New-Object System.Drawing.PointF(($bx + 8), $by)),
            (New-Object System.Drawing.PointF($bx, ($by + 8))),
            (New-Object System.Drawing.PointF(($bx - 8), $by))
        )
        $g.FillPolygon($amberBrush, $bPts)
        $g.DrawPolygon($redPen, $bPts)
        $amberBrush.Dispose()
    }

    # Purple sword line (youngster_samurai)
    if ($v.PSObject.Properties['sword']) {
        $sw = $v.sword
        $px = [float]($ox + $sw.pivotX * $drawW)
        $py = [float]($oy + $sw.pivotY * $drawH)
        $tx = [float]($ox + $sw.tipX * $drawW)
        $ty = [float]($oy + $sw.tipY * $drawH)
        $g.DrawLine($purplePen, $px, $py, $tx, $ty)
        $g.FillEllipse($purpleBrush, $px - 7, $py - 7, 14, 14)
        $g.DrawEllipse($redPen, $px - 7, $py - 7, 14, 14)
        $tipPts = [System.Drawing.PointF[]]@(
            (New-Object System.Drawing.PointF($tx, ($ty - 8))),
            (New-Object System.Drawing.PointF(($tx + 8), $ty)),
            (New-Object System.Drawing.PointF($tx, ($ty + 8))),
            (New-Object System.Drawing.PointF(($tx - 8), $ty))
        )
        $g.FillPolygon($purpleBrush, $tipPts)
        $g.DrawPolygon($redPen, $tipPts)
        $g.DrawString("PIVOT", $smallFont, $purpleBrush, $px - 42, $py + 8)
        $g.DrawString("TIP", $smallFont, $purpleBrush, $tx + 10, $ty - 6)
    }
}

# Bottom legend bar
$legend = "CYAN=wheel ellipse  LIME=tireContacts  YELLOW=headlight+cone  AMBER=blinker  ORANGE=taillight  RED=exhaust+dir  GREEN=windshield  MAGENTA=hitchX  PURPLE=sword"
$g.DrawString($legend, $smallFont, $dimBrush, 14, [float]($sheetH - 18))

$g.Dispose()
$sheet.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
$sheet.Dispose()

Write-Output "Saved rig check sheet: $OutPath ($($sheetW)x$($sheetH))"
