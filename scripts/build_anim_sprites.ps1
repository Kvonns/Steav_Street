param(
  [string]$SpritesDir  = (Join-Path $PSScriptRoot "..\assets\sprites"),
  [string]$RigsPath    = (Join-Path $PSScriptRoot "..\assets\sprites\vehicle_rigs.json"),
  [string]$ManifestPath = (Join-Path $PSScriptRoot "..\assets\sprites\manifest.json"),
  [string]$AnimDir     = (Join-Path $PSScriptRoot "..\assets\sprites\anim")
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

if (!(Test-Path $RigsPath)) {
  throw "vehicle_rigs.json not found at $RigsPath — run rig calibration first."
}
if (!(Test-Path $ManifestPath)) {
  throw "manifest.json not found at $ManifestPath"
}

$SpritesDir = (Resolve-Path $SpritesDir).Path
New-Item -ItemType Directory -Force -Path $AnimDir | Out-Null
$AnimDir = (Resolve-Path $AnimDir).Path

$rigsJson = Get-Content -Raw $RigsPath | ConvertFrom-Json
$manifestJson = Get-Content -Raw $ManifestPath | ConvertFrom-Json

$csharp = @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

public class WheelRig {
    public double Cx, Cy, Rx, Ry, AngleDeg;
    public string Style;
    public Color HubColor, RimColor;
    public int Spokes;
}

public class PointRig {
    public double X, Y, R;
}

public class RectRig {
    public bool Has;
    public double X1, Y1, X2, Y2;
}

public class SwordRig {
    public bool Has;
    public double PivotX, PivotY, TipX, TipY;
}

public class VehicleRigData {
    public string Key;
    public int W, H;
    public double AnchorX, AnchorY;
    public string Facing;
    public int Fps;
    public List<WheelRig> Wheels = new List<WheelRig>();
    public List<PointRig> Headlights = new List<PointRig>();
    public List<PointRig> Taillights = new List<PointRig>();
    public RectRig Windshield = new RectRig();
    public double HitchX = -1;
    public SwordRig Sword = new SwordRig();
}

public class AnimBuilder {
    private static byte[] GetRgba(Bitmap bmp) {
        int w = bmp.Width, h = bmp.Height;
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        byte[] buf = new byte[w * h * 4];
        Marshal.Copy(data.Scan0, buf, 0, buf.Length);
        bmp.UnlockBits(data);
        return buf;
    }

    private static Bitmap FromRgba(byte[] buf, int w, int h) {
        var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
        Marshal.Copy(buf, 0, data.Scan0, buf.Length);
        bmp.UnlockBits(data);
        return bmp;
    }

    private static byte ClampByte(double v) {
        if (v < 0) return 0;
        if (v > 255) return 255;
        return (byte)Math.Round(v);
    }

    private static void BlendPixel(byte[] buf, int w, int h, int x, int y, double r, double g, double b, double a, bool onlyOpaque) {
        if (x < 0 || y < 0 || x >= w || y >= h || a <= 0.001) return;
        int i = (y * w + x) * 4;
        byte dstA = buf[i + 3];
        if (onlyOpaque && dstA < 100) return;
        if (a > 1) a = 1;
        if (dstA == 0) {
            buf[i] = ClampByte(b);
            buf[i + 1] = ClampByte(g);
            buf[i + 2] = ClampByte(r);
            buf[i + 3] = ClampByte(a * 255.0);
        } else {
            double da = dstA / 255.0;
            double outA = a + da * (1.0 - a);
            buf[i]     = ClampByte((b * a + buf[i]     * da * (1.0 - a)) / outA);
            buf[i + 1] = ClampByte((g * a + buf[i + 1] * da * (1.0 - a)) / outA);
            buf[i + 2] = ClampByte((r * a + buf[i + 2] * da * (1.0 - a)) / outA);
            buf[i + 3] = onlyOpaque ? dstA : ClampByte(outA * 255.0);
        }
    }

    // Return true if pixel (x,y) on romork belongs to the trailer (canopy, passengers, blue/red box, hitch plate)
    // vs false for the front motorbike (handlebars, wheels, engine, seat).
    private static bool IsRomorkTrailer(int x, int y, int hitchPx) {
        if (y <= 193) return x >= 100;
        if (y <= 211) {
            double splitX = 114.0 + (y - 193.0) * 2.55;
            return x >= splitX;
        }
        return x >= hitchPx;
    }

    // Apply chassis vertical bounce using inverse (backward) mapping so zero 1px horizontal seams ever appear
    // while keeping tire contact region grounded cleanly.
    private static byte[] ApplySuspensionBounce(byte[] src, int srcW, int srcH, int outW, int outH, int padL, int padT,
        int bodyDy, int bodyDx, double groundTransitionY, double hitchSplitX, int trailerDy) {
        byte[] dst = new byte[outW * outH * 4];
        for (int oy = 0; oy < outH; oy++) {
            int dyBase = oy - padT;
            for (int ox = 0; ox < outW; ox++) {
                int sxGuess = ox - padL;
                if (sxGuess < 0 || sxGuess >= srcW) continue;

                // Estimate vertical shift at this column (using approximate source row)
                int syEst = dyBase;
                if (syEst < 0) syEst = 0;
                if (syEst >= srcH) syEst = srcH - 1;

                double dy = bodyDy;
                double dx = bodyDx;
                if (hitchSplitX > 0) {
                    bool isTrl = IsRomorkTrailer(sxGuess, syEst, (int)Math.Round(hitchSplitX));
                    dy = isTrl ? trailerDy : bodyDy;
                }
                double vFactor = 1.0;
                if (syEst > groundTransitionY) {
                    vFactor = 1.0 - (syEst - groundTransitionY) / Math.Max(10.0, srcH * 0.14);
                    if (vFactor < 0) vFactor = 0;
                }
                int sy = (int)Math.Round(dyBase - dy * vFactor);
                int sx = (int)Math.Round(sxGuess - dx * vFactor);
                if (sx < 0 || sy < 0 || sx >= srcW || sy >= srcH) continue;

                int si = (sy * srcW + sx) * 4;
                if (src[si + 3] == 0) continue;
                int di = (oy * outW + ox) * 4;
                dst[di] = src[si];
                dst[di + 1] = src[si + 1];
                dst[di + 2] = src[si + 2];
                dst[di + 3] = src[si + 3];
            }
        }
        return dst;
    }

    // Draw crisp isometric rotating wheel spokes/lugs/tread inside calibrated wheel ellipse
    private static void DrawSpinningWheel(byte[] buf, int w, int h, WheelRig wr, int padL, int padT,
        int origW, int origH, int frameIdx, int numFrames, bool isMotoFast) {
        double cx = wr.Cx * origW + padL;
        double cy = wr.Cy * origH + padT;
        double rx = wr.Rx * origW;
        double ry = wr.Ry * origH;
        if (rx < 4 || ry < 4) return;

        double ang = wr.AngleDeg * Math.PI / 180.0;
        double cosA = Math.Cos(-ang);
        double sinA = Math.Sin(-ang);

        int spokes = wr.Spokes > 0 ? wr.Spokes : 5;
        // Facing left -> wheel rotates CCW (angle decreases with frame)
        double stepPerFrame = (Math.PI * 2.0) / (spokes * numFrames);
        double phase = -frameIdx * stepPerFrame * (isMotoFast ? 2.0 : 1.0);
        // Asymmetric glint cycles visibly around full 360 across 4 frames
        double glintPhase = -frameIdx * (Math.PI * 2.0 / numFrames) - 0.6;

        int minX = Math.Max(0, (int)Math.Floor(cx - Math.Max(rx, ry) - 2));
        int maxX = Math.Min(w - 1, (int)Math.Ceiling(cx + Math.Max(rx, ry) + 2));
        int minY = Math.Max(0, (int)Math.Floor(cy - Math.Max(rx, ry) - 2));
        int maxY = Math.Min(h - 1, (int)Math.Ceiling(cy + Math.Max(rx, ry) + 2));

        double hubR = wr.HubColor.R, hubG = wr.HubColor.G, hubB = wr.HubColor.B;
        double rimR = wr.RimColor.R, rimG = wr.RimColor.G, rimB = wr.RimColor.B;
        string style = (wr.Style ?? "rim").ToLowerInvariant();

        for (int y = minY; y <= maxY; y++) {
            for (int x = minX; x <= maxX; x++) {
                int bi = (y * w + x) * 4;
                if (buf[bi + 3] < 180) continue; // stay strictly inside opaque wheel pixels

                double px = x - cx;
                double py = y - cy;
                double u = (px * cosA - py * sinA) / rx;
                double v = (px * sinA + py * cosA) / ry;
                double r = Math.Sqrt(u * u + v * v);
                if (r > 0.96) continue;

                // Protect very dark outer outline pixels so tire edges remain razor sharp
                int pr = buf[bi + 2], pg = buf[bi + 1], pb = buf[bi];
                int lum = (pr * 299 + pg * 587 + pb * 114) / 1000;
                if (r > 0.86 && lum < 30) continue;

                double theta = Math.Atan2(v, u);

                if (style == "spoke") {
                    // Tire tread notches on outer ring
                    if (r >= 0.78 && r <= 0.94) {
                        double tread = Math.Cos((theta - phase * 1.5) * 10.0);
                        if (tread > 0.55) {
                            BlendPixel(buf, w, h, x, y, pr + 26, pg + 26, pb + 28, 0.36, true);
                        } else if (tread < -0.55) {
                            BlendPixel(buf, w, h, x, y, pr * 0.6, pg * 0.6, pb * 0.62, 0.32, true);
                        }
                    } else if (r >= 0.16 && r < 0.78) {
                        double spVal = Math.Cos((theta - phase) * spokes);
                        double spHighlight = Math.Max(0.0, spVal);
                        double spShadow = Math.Max(0.0, -spVal);
                        if (spHighlight > 0.68) {
                            BlendPixel(buf, w, h, x, y, Math.Min(255, hubR + 55), Math.Min(255, hubG + 55), Math.Min(255, hubB + 58), 0.72, true);
                        } else if (spShadow > 0.55) {
                            BlendPixel(buf, w, h, x, y, rimR * 0.55, rimG * 0.55, rimB * 0.58, 0.42, true);
                        }
                        // Crisp asymmetric glint traveling around wheel
                        double gDiff = Math.Cos(theta - glintPhase);
                        if (gDiff > 0.90 && r > 0.36 && r < 0.74) {
                            BlendPixel(buf, w, h, x, y, 255, 252, 240, 0.58, true);
                        }
                    } else if (r < 0.16) {
                        BlendPixel(buf, w, h, x, y, hubR, hubG, hubB, 0.45, true);
                    }
                } else if (style == "lug") {
                    // Truck heavy lugged rim + outer tread blocks
                    if (r >= 0.74 && r <= 0.94) {
                        double tread = Math.Cos((theta - phase * 1.2) * 12.0);
                        if (tread > 0.50) BlendPixel(buf, w, h, x, y, pr + 24, pg + 24, pb + 24, 0.38, true);
                        else if (tread < -0.50) BlendPixel(buf, w, h, x, y, pr * 0.58, pg * 0.58, pb * 0.60, 0.36, true);
                    } else if (r >= 0.30 && r <= 0.64) {
                        double lug = Math.Cos((theta - phase) * spokes);
                        if (lug > 0.72) {
                            BlendPixel(buf, w, h, x, y, 226, 230, 235, 0.70, true);
                        } else if (lug < -0.60) {
                            BlendPixel(buf, w, h, x, y, 36, 40, 46, 0.55, true);
                        }
                        double gDiff = Math.Cos(theta - glintPhase);
                        if (gDiff > 0.88 && r > 0.40) {
                            BlendPixel(buf, w, h, x, y, 255, 248, 225, 0.48, true);
                        }
                    }
                } else {
                    // Alloy rim (Camry / TukTuk)
                    if (r >= 0.75 && r <= 0.94) {
                        double tread = Math.Cos((theta - phase * 1.5) * 10.0);
                        if (tread > 0.58) BlendPixel(buf, w, h, x, y, pr + 22, pg + 22, pb + 24, 0.32, true);
                        else if (tread < -0.58) BlendPixel(buf, w, h, x, y, pr * 0.62, pg * 0.62, pb * 0.64, 0.30, true);
                    } else if (r >= 0.22 && r < 0.74) {
                        double blade = Math.Cos((theta - phase) * spokes);
                        if (blade > 0.62) {
                            BlendPixel(buf, w, h, x, y, Math.Min(255, hubR + 50), Math.Min(255, hubG + 52), Math.Min(255, hubB + 55), 0.64, true);
                        } else if (blade < -0.52) {
                            BlendPixel(buf, w, h, x, y, rimR * 0.62, rimG * 0.62, rimB * 0.65, 0.46, true);
                        }
                        double gDiff = Math.Cos(theta - glintPhase);
                        if (gDiff > 0.88 && r > 0.32) {
                            BlendPixel(buf, w, h, x, y, 255, 255, 248, 0.52, true);
                        }
                    }
                }
            }
        }
    }

    private static void DrawHeadlightPulse(byte[] buf, int w, int h, PointRig hl, int padL, int padT, int origW, int origH, double intensity) {
        if (intensity <= 0.01) return;
        double cx = hl.X * origW + padL;
        double cy = hl.Y * origH + padT;
        double rad = Math.Max(6.0, hl.R * Math.Max(origW, origH) * 1.15);
        int x0 = Math.Max(0, (int)(cx - rad));
        int x1 = Math.Min(w - 1, (int)(cx + rad));
        int y0 = Math.Max(0, (int)(cy - rad));
        int y1 = Math.Min(h - 1, (int)(cy + rad));
        for (int y = y0; y <= y1; y++) {
            for (int x = x0; x <= x1; x++) {
                double d = Math.Sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
                if (d > rad) continue;
                double f = 1.0 - d / rad;
                double a = f * f * intensity;
                // Only add subtle warm highlight over lamp pixels + gentle edge halo
                int bi = (y * w + x) * 4;
                if (buf[bi + 3] < 40 && d > rad * 0.55) continue;
                BlendPixel(buf, w, h, x, y, 255, 244, 185, a, buf[bi + 3] < 120 ? false : true);
            }
        }
    }

    // Crisp diagonal windshield specular sheen masked strictly to glass-like pixels
    private static void DrawWindshieldSheen(byte[] buf, int w, int h, RectRig ws, int padL, int padT, int origW, int origH, int frameIdx, int numFrames) {
        if (!ws.Has) return;
        int x1 = Math.Max(0, (int)(ws.X1 * origW + padL));
        int y1 = Math.Max(0, (int)(ws.Y1 * origH + padT));
        int x2 = Math.Min(w - 1, (int)(ws.X2 * origW + padL));
        int y2 = Math.Min(h - 1, (int)(ws.Y2 * origH + padT));
        double spanW = Math.Max(1, x2 - x1);
        double spanH = Math.Max(1, y2 - y1);
        double t = (frameIdx + 0.5) / numFrames; // 0.125, 0.375, 0.625, 0.875
        double bandPos = t * 1.45 - 0.22;

        for (int y = y1; y <= y2; y++) {
            for (int x = x1; x <= x2; x++) {
                int bi = (y * w + x) * 4;
                if (buf[bi + 3] < 200) continue;
                int pr = buf[bi + 2], pg = buf[bi + 1], pb = buf[bi];
                int lum = (pr * 299 + pg * 587 + pb * 114) / 1000;
                int sat = Math.Max(pr, Math.Max(pg, pb)) - Math.Min(pr, Math.Min(pg, pb));
                // Glass pixels: not dark outline, not warm yellow/red paint, cool-ish neutral/teal/gray
                if (lum < 48 || lum > 225) continue;
                if (pr > pb + 28 && sat > 38) continue;

                double nx = (x - x1) / spanW;
                double ny = (y - y1) / spanH;
                double diag = nx * 0.78 + ny * 0.45;
                double dist = Math.Abs(diag - bandPos);
                if (dist < 0.085) {
                    double a = (1.0 - dist / 0.085) * 0.40;
                    BlendPixel(buf, w, h, x, y, 232, 248, 255, a, true);
                } else if (dist > 0.11 && dist < 0.15) {
                    double a = (1.0 - Math.Abs(dist - 0.13) / 0.02) * 0.22;
                    BlendPixel(buf, w, h, x, y, 245, 252, 255, a, true);
                }
            }
        }
    }

    // Distance from point P to segment AB
    private static double DistToSegment(double px, double py, double ax, double ay, double bx, double by, out double projT) {
        double dx = bx - ax, dy = by - ay;
        double len2 = dx * dx + dy * dy;
        if (len2 < 1e-6) { projT = 0; return Math.Sqrt((px - ax) * (px - ax) + (py - ay) * (py - ay)); }
        projT = ((px - ax) * dx + (py - ay) * dy) / len2;
        if (projT < 0) projT = 0; if (projT > 1) projT = 1;
        double qx = ax + projT * dx, qy = ay + projT * dy;
        return Math.Sqrt((px - qx) * (px - qx) + (py - qy) * (py - qy));
    }

    // Extract & animate Steav's samurai sword blade around calibrated pivot!
    private static byte[] AnimateSamuraiSword(byte[] baseBuf, int w, int h, SwordRig sw, int padL, int padT,
        int origW, int origH, int frameIdx, int bodyDy) {
        if (!sw.Has) return baseBuf;
        double px = sw.PivotX * origW + padL;
        double py = sw.PivotY * origH + padT + bodyDy;
        double tx = sw.TipX * origW + padL;
        double ty = sw.TipY * origH + padT + bodyDy;

        // Collect strictly sword-blade pixels (along segment from t=0.05..1.05, within 14px width,
        // cool-neutral silver blade OR dark sword outline pixels NOT touching skin/cap!)
        byte[] bodyOut = (byte[])baseBuf.Clone();
        byte[] bladeBuf = new byte[w * h * 4];
        double minX = Math.Min(px, tx) - 22, maxX = Math.Max(px, tx) + 22;
        double minY = Math.Min(py, ty) - 22, maxY = Math.Max(py, ty) + 22;
        int ix0 = Math.Max(0, (int)minX), ix1 = Math.Min(w - 1, (int)maxX);
        int iy0 = Math.Max(0, (int)minY), iy1 = Math.Min(h - 1, (int)maxY);

        for (int y = iy0; y <= iy1; y++) {
            for (int x = ix0; x <= ix1; x++) {
                int bi = (y * w + x) * 4;
                if (baseBuf[bi + 3] < 40) continue;
                double t;
                double d = DistToSegment(x, y, px, py, tx, ty, out t);
                if (d > 14.5 || t < 0.04) continue;
                int pr = baseBuf[bi + 2], pg = baseBuf[bi + 1], pb = baseBuf[bi];
                int sat = Math.Max(pr, Math.Max(pg, pb)) - Math.Min(pr, Math.Min(pg, pb));
                int lum = (pr * 299 + pg * 587 + pb * 114) / 1000;
                // Exclude warm skin/hand pixels near pivot (warm tan has high R-B and higher sat)
                bool isWarmSkin = (pr - pb > 28 && pr > 110 && t < 0.25);
                if (isWarmSkin) continue;
                // Keep blade silver/white + dark outline + sword guard (near t<0.15)
                bool isBlade = (sat <= 45) || (lum < 85) || (t < 0.16 && d < 12.0 && pr - pb > 10 && lum < 170);
                if (isBlade && (t > 0.10 || d < 11.0)) {
                    bladeBuf[bi] = baseBuf[bi];
                    bladeBuf[bi + 1] = baseBuf[bi + 1];
                    bladeBuf[bi + 2] = baseBuf[bi + 2];
                    bladeBuf[bi + 3] = baseBuf[bi + 3];
                    bodyOut[bi] = 0; bodyOut[bi + 1] = 0; bodyOut[bi + 2] = 0; bodyOut[bi + 3] = 0;
                }
            }
        }

        // Sword wave angles across 4 frames: raised back -> neutral -> forward slash -> recovery
        double[] angles = new double[] { -13.0, -3.0, 11.0, 1.0 };
        double rotDeg = angles[frameIdx % angles.Length];

        using (var baseBmp = FromRgba(bodyOut, w, h))
        using (var bladeBmp = FromRgba(bladeBuf, w, h))
        using (var g = Graphics.FromImage(baseBmp)) {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.TranslateTransform((float)px, (float)py);
            g.RotateTransform((float)rotDeg);
            g.TranslateTransform((float)(-px), (float)(-py));
            g.DrawImage(bladeBmp, 0, 0, w, h);
            g.ResetTransform();

            // Subtle crisp katana glint spark on frames 2 & 3!
            if (frameIdx == 2 || frameIdx == 3) {
                double rad = rotDeg * Math.PI / 180.0;
                double vx = tx - px, vy = ty - py;
                double frac = (frameIdx == 2) ? 0.78 : 0.94;
                float gx = (float)(px + (vx * Math.Cos(rad) - vy * Math.Sin(rad)) * frac);
                float gy = (float)(py + (vx * Math.Sin(rad) + vy * Math.Cos(rad)) * frac);
                using (var gp = new Pen(Color.FromArgb(frameIdx == 2 ? 220 : 165, 255, 255, 255), frameIdx == 2 ? 2.2f : 1.5f)) {
                    g.DrawLine(gp, gx - 9, gy, gx + 9, gy);
                    g.DrawLine(gp, gx, gy - 9, gx, gy + 9);
                }
                using (var gp2 = new Pen(Color.FromArgb(140, 224, 245, 255), 1.3f)) {
                    g.DrawLine(gp2, gx - 5, gy - 5, gx + 5, gy + 5);
                    g.DrawLine(gp2, gx + 5, gy - 5, gx - 5, gy + 5);
                }
            }
            return GetRgba(baseBmp);
        }
    }

    private static Bitmap TightCrop(byte[] buf, int w, int h, int pad, out int outW, out int outH, out int ox0, out int oy0) {
        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
                if (buf[(y * w + x) * 4 + 3] >= 20) {
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                }
        if (maxX < minX) { ox0 = 0; oy0 = 0; outW = 1; outH = 1; return new Bitmap(1, 1, PixelFormat.Format32bppArgb); }
        minX = Math.Max(0, minX - pad);
        minY = Math.Max(0, minY - pad);
        maxX = Math.Min(w - 1, maxX + pad);
        maxY = Math.Min(h - 1, maxY + pad);
        ox0 = minX; oy0 = minY;
        outW = maxX - minX + 1;
        outH = maxY - minY + 1;
        byte[] dst = new byte[outW * outH * 4];
        for (int y = 0; y < outH; y++)
            Buffer.BlockCopy(buf, ((minY + y) * w + minX) * 4, dst, y * outW * 4, outW * 4);
        return FromRgba(dst, outW, outH);
    }

    private static Color ParseHex(string hex, Color fallback) {
        if (string.IsNullOrEmpty(hex)) return fallback;
        try { return ColorTranslator.FromHtml(hex); } catch { return fallback; }
    }

    public static void BuildAll(string spritesDir, string animDir, VehicleRigData[] rigs) {
        int numFrames = 4;
        var sb = new StringBuilder();
        sb.AppendLine("{");
        sb.AppendLine("  \"version\": 1,");
        sb.AppendLine("  \"vehicles\": {");

        var sheetRows = new List<KeyValuePair<string, Bitmap[]>>();
        Bitmap romorkMotoBmp = null, romorkTrailerBmp = null;
        int rmW = 0, rmH = 0, rtW = 0, rtH = 0;
        double rmAx = 0.5, rmAy = 0.9, rtAx = 0.5, rtAy = 0.9;
        double romorkHitchNorm = 0.43;

        for (int ri = 0; ri < rigs.Length; ri++) {
            var rig = rigs[ri];
            string srcPath = Path.Combine(spritesDir, rig.Key + ".png");
            using (var srcBmp = new Bitmap(srcPath)) {
                int sw = srcBmp.Width, sh = srcBmp.Height;
                byte[] srcBuf = GetRgba(srcBmp);

                // Safe canvas padding so sword wave & suspension bounce never clip
                int padL = 6, padR = 6, padT = 8, padB = 4;
                if (rig.Key == "youngster_samurai") { padL = 22; padT = 22; padR = 14; padB = 4; }
                int outW = sw + padL + padR;
                int outH = sh + padT + padB;
                double newAx = (rig.AnchorX * sw + padL) / outW;
                double newAy = (rig.AnchorY * sh + padT) / outH;

                // Zero baked vertical/horizontal chassis bounce: wheels stay 100% locked flat on the road
                // while spokes/alloy blades/lugged treads, windshield sheen, headlamps & sword wave smoothly!
                int[] bodyDy = new int[] { 0, 0, 0, 0 };
                int[] bodyDx = new int[] { 0, 0, 0, 0 };
                int[] trailerDy = new int[] { 0, 0, 0, 0 };
                bool isMotoFast = false;
                double groundTrans = sh * 0.80;

                switch (rig.Key) {
                    case "tuktuk":
                        groundTrans = sh * 0.78;
                        break;
                    case "romork":
                        groundTrans = sh * 0.78;
                        romorkHitchNorm = rig.HitchX > 0 ? rig.HitchX : 0.43;
                        break;
                    case "camry":
                        groundTrans = sh * 0.72;
                        break;
                    case "truck":
                        groundTrans = sh * 0.74;
                        break;
                    case "honda_dream":
                        isMotoFast = true;
                        groundTrans = sh * 0.76;
                        break;
                    case "youngster_samurai":
                        isMotoFast = true;
                        groundTrans = sh * 0.78;
                        break;
                    default:
                        break;
                }

                // Split romork_moto.png and romork_trailer.png cleanly along hitchX + canopy overhang mask
                if (rig.Key == "romork") {
                    int hx = (int)Math.Round(romorkHitchNorm * sw);
                    byte[] motoBuf = new byte[sw * sh * 4];
                    byte[] trlBuf = new byte[sw * sh * 4];
                    for (int y = 0; y < sh; y++) {
                        for (int x = 0; x < sw; x++) {
                            int i = (y * sw + x) * 4;
                            if (srcBuf[i + 3] == 0) continue;
                            bool isTrl = IsRomorkTrailer(x, y, hx);
                            // 1px overlap near the hitch plate seam so ±2px bounce NEVER leaves a crack!
                            bool nearHitchSeam = (y >= 194 && y <= 215 && (IsRomorkTrailer(x + 2, y, hx) != IsRomorkTrailer(x - 2, y, hx)));
                            if (!isTrl || nearHitchSeam) {
                                motoBuf[i] = srcBuf[i]; motoBuf[i + 1] = srcBuf[i + 1]; motoBuf[i + 2] = srcBuf[i + 2]; motoBuf[i + 3] = srcBuf[i + 3];
                            }
                            if (isTrl || nearHitchSeam) {
                                trlBuf[i] = srcBuf[i]; trlBuf[i + 1] = srcBuf[i + 1]; trlBuf[i + 2] = srcBuf[i + 2]; trlBuf[i + 3] = srcBuf[i + 3];
                            }
                        }
                    }
                    // Save on SHARED canvas bounds (sw x sh) with identical anchor (rig.AnchorX, rig.AnchorY)
                    // so moto & trailer align pixel-for-pixel around hitchX with zero offset math drift!
                    romorkMotoBmp = FromRgba(motoBuf, sw, sh);
                    romorkTrailerBmp = FromRgba(trlBuf, sw, sh);
                    rmW = sw; rmH = sh; rtW = sw; rtH = sh;
                    rmAx = rig.AnchorX; rmAy = rig.AnchorY;
                    rtAx = rig.AnchorX; rtAy = rig.AnchorY;

                    romorkMotoBmp.Save(Path.Combine(animDir, "romork_moto.png"), ImageFormat.Png);
                    romorkTrailerBmp.Save(Path.Combine(animDir, "romork_trailer.png"), ImageFormat.Png);
                    Console.WriteLine(string.Format("  split romork: hitchX={0:F3} ({1}px) -> shared canvas {2}x{3} a=({4:F3},{5:F3})",
                        romorkHitchNorm, hx, sw, sh, rig.AnchorX, rig.AnchorY));
                }

                var framesList = new Bitmap[numFrames];
                var framePaths = new List<string>();
                for (int f = 0; f < numFrames; f++) {
                    double hitchPx = (rig.Key == "romork") ? (romorkHitchNorm * sw) : -1;
                    byte[] fBuf = ApplySuspensionBounce(srcBuf, sw, sh, outW, outH, padL, padT,
                        bodyDy[f], bodyDx[f], groundTrans, hitchPx, trailerDy[f]);

                    // Rotate wheels
                    foreach (var wr in rig.Wheels) {
                        DrawSpinningWheel(fBuf, outW, outH, wr, padL, padT, sw, sh, f, numFrames, isMotoFast);
                    }

                    // Windshield specular sweep on Camry, Truck, TukTuk
                    if (rig.Windshield.Has && (rig.Key == "camry" || rig.Key == "truck" || rig.Key == "tuktuk")) {
                        DrawWindshieldSheen(fBuf, outW, outH, rig.Windshield, padL, padT, sw, sh, f, numFrames);
                    }

                    // Warm headlamp micro-pulse
                    double hlPulse = (f == 1 || f == 2) ? 0.30 : 0.14;
                    if (rig.Key == "tuktuk") hlPulse *= 1.15;
                    foreach (var hl in rig.Headlights) {
                        DrawHeadlightPulse(fBuf, outW, outH, hl, padL, padT, sw, sh, hlPulse);
                    }

                    // Steav animated sword wave/slash!
                    if (rig.Key == "youngster_samurai" && rig.Sword.Has) {
                        fBuf = AnimateSamuraiSword(fBuf, outW, outH, rig.Sword, padL, padT, sw, sh, f, bodyDy[f]);
                    }

                    string fname = string.Format("{0}_{1}.png", rig.Key, f);
                    var fBmp = FromRgba(fBuf, outW, outH);
                    fBmp.Save(Path.Combine(animDir, fname), ImageFormat.Png);
                    framesList[f] = fBmp;
                    framePaths.Add("\"assets/sprites/anim/" + fname + "\"");
                }

                sheetRows.Add(new KeyValuePair<string, Bitmap[]>(rig.Key, framesList));
                string comma = (ri < rigs.Length - 1) ? "," : "";
                sb.AppendLine(string.Format(CultureInfo.InvariantCulture,
                    "    \"{0}\": {{ \"frames\": [{1}], \"fps\": {2}, \"w\": {3}, \"h\": {4}, \"anchorX\": {5:0.###}, \"anchorY\": {6:0.###}, \"facing\": \"left\" }}{7}",
                    rig.Key, string.Join(", ", framePaths), rig.Fps, outW, outH, newAx, newAy, comma));
                Console.WriteLine(string.Format("  {0,-20} 4 frames {1}x{2}  fps={3}  anchor=({4:F3},{5:F3})", rig.Key, outW, outH, rig.Fps, newAx, newAy));
            }
        }

        sb.AppendLine("  },");
        sb.AppendLine("  \"split\": {");
        sb.AppendLine("    \"romork\": {");
        sb.AppendLine(string.Format(CultureInfo.InvariantCulture,
            "      \"hitchX\": {0:0.###},", romorkHitchNorm));
        sb.AppendLine(string.Format(CultureInfo.InvariantCulture,
            "      \"moto\": {{ \"src\": \"assets/sprites/anim/romork_moto.png\", \"w\": {0}, \"h\": {1}, \"anchorX\": {2:0.###}, \"anchorY\": {3:0.###}, \"facing\": \"left\" }},",
            rmW, rmH, rmAx, rmAy));
        sb.AppendLine(string.Format(CultureInfo.InvariantCulture,
            "      \"trailer\": {{ \"src\": \"assets/sprites/anim/romork_trailer.png\", \"w\": {0}, \"h\": {1}, \"anchorX\": {2:0.###}, \"anchorY\": {3:0.###}, \"facing\": \"left\" }}",
            rtW, rtH, rtAx, rtAy));
        sb.AppendLine("    }");
        sb.AppendLine("  }");
        sb.AppendLine("}");
        File.WriteAllText(Path.Combine(animDir, "anim_manifest.json"), sb.ToString(), new UTF8Encoding(false));

        // Render _anim_sheet.png (all 6 vehicles x 4 frames + split romork preview row!)
        int cols = 4;
        int cellW = 260, cellH = 220, padTop = 58, padOuter = 18, lblColW = 168;
        int totalRows = sheetRows.Count + (romorkMotoBmp != null ? 1 : 0);
        int sheetW = cols * cellW + padOuter * 2 + lblColW;
        int sheetH = totalRows * cellH + padTop + padOuter;
        using (var sheet = new Bitmap(sheetW, sheetH, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(sheet)) {
            g.Clear(Color.FromArgb(22, 26, 34));
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;

            using (var titleFont = new Font("Segoe UI", 16, FontStyle.Bold))
            using (var subFont = new Font("Segoe UI", 9.5f))
            using (var lblFont = new Font("Consolas", 10.5f, FontStyle.Bold))
            using (var dimFont = new Font("Consolas", 8.5f))
            using (var whiteBr = new SolidBrush(Color.FromArgb(238, 242, 248)))
            using (var mutedBr = new SolidBrush(Color.FromArgb(148, 163, 184)))
            using (var c1 = new SolidBrush(Color.FromArgb(48, 56, 70)))
            using (var c2 = new SolidBrush(Color.FromArgb(68, 78, 94)))
            using (var borderPen = new Pen(Color.FromArgb(95, 110, 130), 1f)) {
                g.DrawString("Steav Street — 4-Frame Animated Vehicle Sprites Sheet", titleFont, whiteBr, padOuter, 12);
                g.DrawString("Spinning wheels, suspension bounce, windshield sheen, headlamp pulse, articulated romork split & Steav sword wave", subFont, mutedBr, padOuter, 38);

                for (int r = 0; r < sheetRows.Count; r++) {
                    var row = sheetRows[r];
                    int ry = padTop + r * cellH;
                    g.DrawString(row.Key, lblFont, whiteBr, padOuter, ry + cellH / 2 - 14);
                    g.DrawString("4 frames", dimFont, mutedBr, padOuter, ry + cellH / 2 + 4);

                    for (int c = 0; c < cols; c++) {
                        int x = padOuter + lblColW + c * cellW + 5;
                        int y = ry + 6;
                        int bw = cellW - 10, bh = cellH - 28;
                        int chk = 12;
                        for (int cy = 0; cy < bh; cy += chk)
                            for (int cx = 0; cx < bw; cx += chk)
                                g.FillRectangle((((cx / chk) + (cy / chk)) % 2 == 0) ? c1 : c2, x + cx, y + cy, Math.Min(chk, bw - cx), Math.Min(chk, bh - cy));
                        var img = row.Value[c];
                        float sc = Math.Min(1.0f, Math.Min((bw - 14f) / img.Width, (bh - 14f) / img.Height));
                        float dw = img.Width * sc, dh = img.Height * sc;
                        g.DrawImage(img, x + (bw - dw) / 2f, y + (bh - dh) / 2f, dw, dh);
                        g.DrawRectangle(borderPen, x, y, bw, bh);
                        g.DrawString("f" + c, dimFont, mutedBr, x + 4, y + bh + 3);
                    }
                }

                if (romorkMotoBmp != null && romorkTrailerBmp != null) {
                    int ry = padTop + sheetRows.Count * cellH;
                    g.DrawString("romork split", lblFont, whiteBr, padOuter, ry + cellH / 2 - 14);
                    g.DrawString("hitch pivot", dimFont, mutedBr, padOuter, ry + cellH / 2 + 4);
                    string[] sLabels = new string[] { "romork_moto.png", "romork_trailer.png" };
                    Bitmap[] sBmps = new Bitmap[] { romorkMotoBmp, romorkTrailerBmp };
                    for (int i = 0; i < 2; i++) {
                        int x = padOuter + lblColW + i * cellW + 5;
                        int y = ry + 6;
                        int bw = cellW - 10, bh = cellH - 28;
                        int chk = 12;
                        for (int cy = 0; cy < bh; cy += chk)
                            for (int cx = 0; cx < bw; cx += chk)
                                g.FillRectangle((((cx / chk) + (cy / chk)) % 2 == 0) ? c1 : c2, x + cx, y + cy, Math.Min(chk, bw - cx), Math.Min(chk, bh - cy));
                        var img = sBmps[i];
                        float sc = Math.Min(1.0f, Math.Min((bw - 16f) / img.Width, (bh - 16f) / img.Height));
                        float dw = img.Width * sc, dh = img.Height * sc;
                        g.DrawImage(img, x + (bw - dw) / 2f, y + (bh - dh) / 2f, dw, dh);
                        g.DrawRectangle(borderPen, x, y, bw, bh);
                        g.DrawString(sLabels[i], dimFont, mutedBr, x + 4, y + bh + 3);
                    }
                }
            }
            sheet.Save(Path.Combine(spritesDir, "_anim_sheet.png"), ImageFormat.Png);
        }

        foreach (var row in sheetRows)
            foreach (var bmp in row.Value) bmp.Dispose();
        if (romorkMotoBmp != null) romorkMotoBmp.Dispose();
        if (romorkTrailerBmp != null) romorkTrailerBmp.Dispose();
    }
}
'@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

function Convert-Color($hex, $fallback) {
  if ([string]::IsNullOrEmpty($hex)) { return [System.Drawing.ColorTranslator]::FromHtml($fallback) }
  try { return [System.Drawing.ColorTranslator]::FromHtml($hex) }
  catch { return [System.Drawing.ColorTranslator]::FromHtml($fallback) }
}

$fpsMap = @{
  tuktuk = 10
  romork = 9
  camry = 12
  truck = 8
  honda_dream = 14
  youngster_samurai = 14
}

$rigList = New-Object System.Collections.Generic.List[VehicleRigData]
$keysOrder = @("tuktuk", "romork", "camry", "truck", "honda_dream", "youngster_samurai")
foreach ($k in $keysOrder) {
  $rv = $rigsJson.vehicles.$k
  $mv = $manifestJson.sprites.$k
  if ($null -eq $rv -or $null -eq $mv) { throw "Missing rig or manifest entry for $k" }

  $rd = New-Object VehicleRigData
  $rd.Key = $k
  $rd.W = [int]$mv.w
  $rd.H = [int]$mv.h
  $rd.AnchorX = [double]$mv.anchorX
  $rd.AnchorY = [double]$mv.anchorY
  $rd.Facing = [string]$mv.facing
  $rd.Fps = $fpsMap[$k]

  if ($null -ne $rv.wheels) {
    foreach ($w in $rv.wheels) {
      $wr = New-Object WheelRig
      $wr.Cx = [double]$w.cx; $wr.Cy = [double]$w.cy
      $wr.Rx = [double]$w.rx; $wr.Ry = [double]$w.ry
      $wr.AngleDeg = if ($null -ne $w.angleDeg) { [double]$w.angleDeg } else { 0 }
      $wr.Style = if ($null -ne $w.style) { [string]$w.style } else { "rim" }
      $wr.HubColor = Convert-Color $w.hubColor "#9AA0A6"
      $wr.RimColor = Convert-Color $w.rimColor "#454A54"
      $wr.Spokes = if ($null -ne $w.spokes) { [int]$w.spokes } else { 5 }
      $rd.Wheels.Add($wr)
    }
  }
  if ($null -ne $rv.headlights) {
    foreach ($hl in $rv.headlights) {
      $pt = New-Object PointRig
      $pt.X = [double]$hl.x; $pt.Y = [double]$hl.y
      $pt.R = if ($null -ne $hl.r) { [double]$hl.r } else { 0.035 }
      $rd.Headlights.Add($pt)
    }
  }
  if ($null -ne $rv.windshield) {
    $rd.Windshield.Has = $true
    $rd.Windshield.X1 = [double]$rv.windshield.x1; $rd.Windshield.Y1 = [double]$rv.windshield.y1
    $rd.Windshield.X2 = [double]$rv.windshield.x2; $rd.Windshield.Y2 = [double]$rv.windshield.y2
  }
  if ($null -ne $rv.hitchX) {
    $rd.HitchX = [double]$rv.hitchX
  }
  if ($null -ne $rv.sword) {
    $rd.Sword.Has = $true
    $rd.Sword.PivotX = [double]$rv.sword.pivotX; $rd.Sword.PivotY = [double]$rv.sword.pivotY
    $rd.Sword.TipX = [double]$rv.sword.tipX; $rd.Sword.TipY = [double]$rv.sword.tipY
  }
  $rigList.Add($rd)
}

[AnimBuilder]::BuildAll($SpritesDir, $AnimDir, $rigList.ToArray())
Write-Output "Done. Animated sprites & anim_manifest.json written to $AnimDir"
