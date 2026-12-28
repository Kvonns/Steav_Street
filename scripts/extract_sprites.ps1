param(
  [string]$SourcePath = (Join-Path $PSScriptRoot "..\Gemini_Generated_Image_63820b09d17e7c69.jpeg"),
  [string]$OutDir     = (Join-Path $PSScriptRoot "..\assets\sprites"),
  [int]$MaxDim        = 380,
  [switch]$DebugNoHoles
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$SourcePath = (Resolve-Path $SourcePath).Path
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$OutDir = (Resolve-Path $OutDir).Path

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

public class SpriteSpec {
    public string Key;
    public int X0, Y0, X1, Y1;
    public int MinComponentPx;
    public bool ClearInteriorCream;
    public bool ClearInteriorGrid;
    public bool DropShadowIslands;
    public int[][] InteriorSeeds;
    public double BgR, BgG, BgB;
    public double AnchorXOverride; // < 0 means auto
    public double AnchorYOverride; // < 0 means auto
    public string Facing;
    public bool IsSplitChild;
    public string SplitFrom;
    public string SplitSide; // "left" | "right"
    public double MaxDim;
    public string Notes;
}

public class ExtractedInfo {
    public string Key;
    public int W, H;
    public double AnchorX, AnchorY;
    public string Facing;
    public int SrcW, SrcH;
    public int OrigX0, OrigY0;
    public Bitmap Image;
}

public class SpriteExtractor {
    private static readonly int[] DX4 = new int[] { -1, 1, 0, 0 };
    private static readonly int[] DY4 = new int[] { 0, 0, -1, 1 };
    private static readonly int[] DX8 = new int[] { -1, 0, 1, -1, 1, -1, 0, 1 };
    private static readonly int[] DY8 = new int[] { -1, -1, -1, 0, 0, 1, 1, 1 };

    private static double ColorDist(int r, int g, int b, double br, double bg, double bb) {
        double dr = r - br, dg = g - bg, db = b - bb;
        return Math.Sqrt(dr * dr + dg * dg + db * db);
    }

    // Outer flood-fill predicate: matches cream background, faint diagonal grid lines,
    // and flat warm-neutral ground cast shadows (all OUTSIDE the dark sprite outline).
    private static bool IsOuterBgGridOrShadow(int r, int g, int b, double br, double bg, double bb) {
        double d = ColorDist(r, g, b, br, bg, bb);
        if (d <= 24.0) return true;

        int mx = Math.Max(r, Math.Max(g, b));
        int mn = Math.Min(r, Math.Min(g, b));
        int sat = mx - mn;

        // Warm-neutral cream/beige/gray shadow or faint grid line.
        // Handles both lighter soft shadows (R>=175) and darker under-vehicle cast shadows
        // (multiplied cream bg RGB(250,243,225) where R>G>B with warm offset R-B≈12..32).
        // Never matches dark outlines, colored parts, or cool gray tires/metal (R-B<=6).
        if (r >= 175 && g >= 168 && b >= 148 && sat <= 34 && r >= b - 8 && r >= g - 8) {
            return true;
        }
        int rb = r - b;
        int gb = g - b;
        int rg = r - g;
        if (r >= 140 && g >= 132 && b >= 112 && sat <= 34 && rb >= 10 && rb <= 32 && gb >= 5 && rg >= 2) {
            return true;
        }
        return false;
    }

    // Strict cream background predicate for enclosed interior holes
    // (between barrier slats, under umbrella, inside bike frames/baskets, between table/stool legs).
    // Requires strong closeness to the exact cream background RGB(250,243,225) and warm tint
    // so cool white painted stripes, km_stone white face, plates, and windshields stay 100% opaque.
    private static bool IsStrictInteriorBg(int r, int g, int b, double br, double bg, double bb, bool allowGrid) {
        double d = ColorDist(r, g, b, br, bg, bb);
        int warm = r - b;
        if (d <= 12.0 && warm >= 16) return true;
        if (allowGrid) {
            // Middle-row diagonal grid lines crossing inside open bike/umbrella/romork gaps
            int mx = Math.Max(r, Math.Max(g, b));
            int mn = Math.Min(r, Math.Min(g, b));
            int sat = mx - mn;
            if (r >= 218 && g >= 210 && b >= 192 && sat <= 30 && warm >= 18 && d <= 44.0) {
                return true;
            }
        }
        return false;
    }

    private static bool IsShadowOnlyColor(int r, int g, int b) {
        int mx = Math.Max(r, Math.Max(g, b));
        int mn = Math.Min(r, Math.Min(g, b));
        int sat = mx - mn;
        return r >= 150 && g >= 142 && b >= 122 && sat <= 35 && r >= b - 6 && r >= g - 6;
    }

    private static Bitmap CropRegion(byte[] srcBuf, int srcW, int srcH, int x0, int y0, int x1, int y1, out int outW, out int outH) {
        if (x0 < 0) x0 = 0;
        if (y0 < 0) y0 = 0;
        if (x1 >= srcW) x1 = srcW - 1;
        if (y1 >= srcH) y1 = srcH - 1;
        outW = x1 - x0 + 1;
        outH = y1 - y0 + 1;
        var bmp = new Bitmap(outW, outH, PixelFormat.Format32bppArgb);
        var data = bmp.LockBits(new Rectangle(0, 0, outW, outH), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
        byte[] dst = new byte[outW * outH * 4];
        for (int y = 0; y < outH; y++) {
            Buffer.BlockCopy(srcBuf, ((y0 + y) * srcW + x0) * 4, dst, y * outW * 4, outW * 4);
        }
        Marshal.Copy(dst, 0, data.Scan0, dst.Length);
        bmp.UnlockBits(data);
        return bmp;
    }

    private static void SavePng(Bitmap bmp, string path) {
        bmp.Save(path, ImageFormat.Png);
    }

    private static byte[] ExtractAlphaAndClean(Bitmap crop, SpriteSpec spec, out int outW, out int outH) {
        int w = crop.Width;
        int h = crop.Height;
        outW = w;
        outH = h;
        var data = crop.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        byte[] buf = new byte[w * h * 4];
        Marshal.Copy(data.Scan0, buf, 0, buf.Length);
        crop.UnlockBits(data);

        bool[] isBg = new bool[w * h];
        Queue<int> q = new Queue<int>();

        // 1. Border-seeded BFS flood-fill (non-recursive!)
        Action<int, int> trySeed = (sx, sy) => {
            if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
            int idx = sy * w + sx;
            if (isBg[idx]) return;
            int bi = idx * 4;
            int b = buf[bi], g = buf[bi + 1], r = buf[bi + 2];
            if (IsOuterBgGridOrShadow(r, g, b, spec.BgR, spec.BgG, spec.BgB)) {
                isBg[idx] = true;
                q.Enqueue(idx);
            }
        };

        for (int x = 0; x < w; x++) { trySeed(x, 0); trySeed(x, h - 1); }
        for (int y = 0; y < h; y++) { trySeed(0, y); trySeed(w - 1, y); }

        while (q.Count > 0) {
            int cur = q.Dequeue();
            int cx = cur % w;
            int cy = cur / w;
            for (int d = 0; d < 4; d++) {
                int nx = cx + DX4[d];
                int ny = cy + DY4[d];
                if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                int nidx = ny * w + nx;
                if (isBg[nidx]) continue;
                int bi = nidx * 4;
                int b = buf[bi], g = buf[bi + 1], r = buf[bi + 2];
                if (IsOuterBgGridOrShadow(r, g, b, spec.BgR, spec.BgG, spec.BgB)) {
                    isBg[nidx] = true;
                    q.Enqueue(nidx);
                }
            }
        }

        // 2. Clear explicit interior seeds (for known open gaps where grid/shadow touches dark outline)
        if (spec.InteriorSeeds != null) {
            foreach (var pt in spec.InteriorSeeds) {
                int sx = pt[0] - spec.X0;
                int sy = pt[1] - spec.Y0;
                if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
                int sidx = sy * w + sx;
                if (isBg[sidx]) continue;
                int sbi = sidx * 4;
                if (!IsOuterBgGridOrShadow(buf[sbi + 2], buf[sbi + 1], buf[sbi], spec.BgR, spec.BgG, spec.BgB)) continue;
                isBg[sidx] = true;
                q.Enqueue(sidx);
                while (q.Count > 0) {
                    int cur = q.Dequeue();
                    int cx = cur % w;
                    int cy = cur / w;
                    for (int d = 0; d < 4; d++) {
                        int nx = cx + DX4[d];
                        int ny = cy + DY4[d];
                        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                        int nidx = ny * w + nx;
                        if (isBg[nidx]) continue;
                        int bi = nidx * 4;
                        if (IsOuterBgGridOrShadow(buf[bi + 2], buf[bi + 1], buf[bi], spec.BgR, spec.BgG, spec.BgB)) {
                            isBg[nidx] = true;
                            q.Enqueue(nidx);
                        }
                    }
                }
            }
        }

        // 3. Clear large enclosed interior cream holes (for bikes, romork, food_cart, cafe_set, barrier, palm_trees).
        // Only removes enclosed pockets >= 18px whose pixels are overwhelmingly strict warm cream bg!
        if (spec.ClearInteriorCream) {
            bool[] vis = new bool[w * h];
            for (int i = 0; i < w * h; i++) {
                if (isBg[i] || vis[i]) continue;
                int bi = i * 4;
                if (!IsStrictInteriorBg(buf[bi + 2], buf[bi + 1], buf[bi], spec.BgR, spec.BgG, spec.BgB, spec.ClearInteriorGrid)) continue;
                var comp = new List<int>();
                var cq = new Queue<int>();
                vis[i] = true;
                cq.Enqueue(i);
                int exactBg = 0;
                while (cq.Count > 0) {
                    int cur = cq.Dequeue();
                    comp.Add(cur);
                    int cbi = cur * 4;
                    double dd = ColorDist(buf[cbi + 2], buf[cbi + 1], buf[cbi], spec.BgR, spec.BgG, spec.BgB);
                    if (dd <= 7.0) exactBg++;
                    int cx = cur % w, cy = cur / w;
                    for (int d = 0; d < 4; d++) {
                        int nx = cx + DX4[d], ny = cy + DY4[d];
                        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                        int nidx = ny * w + nx;
                        if (isBg[nidx] || vis[nidx]) continue;
                        int nbi = nidx * 4;
                        if (IsStrictInteriorBg(buf[nbi + 2], buf[nbi + 1], buf[nbi], spec.BgR, spec.BgG, spec.BgB, spec.ClearInteriorGrid)) {
                            vis[nidx] = true;
                            cq.Enqueue(nidx);
                        }
                    }
                }
                // Only remove if big enough AND genuinely background cream (has exact cream center pixels)
                if (comp.Count >= 12 && (exactBg >= 3 || (comp.Count >= 25 && (double)exactBg / comp.Count >= 0.25))) {
                    foreach (int idx in comp) isBg[idx] = true;
                    // Also expand 1-2px into adjacent anti-aliased cream/grid pixels inside the same hole
                    var eq = new Queue<int>(comp);
                    int steps = 0;
                    while (eq.Count > 0 && steps < comp.Count * 4) {
                        int cur = eq.Dequeue();
                        steps++;
                        int cx = cur % w, cy = cur / w;
                        for (int d = 0; d < 4; d++) {
                            int nx = cx + DX4[d], ny = cy + DY4[d];
                            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                            int nidx = ny * w + nx;
                            if (isBg[nidx]) continue;
                            int nbi = nidx * 4;
                            int nr = buf[nbi + 2], ng = buf[nbi + 1], nb = buf[nbi];
                            if (IsOuterBgGridOrShadow(nr, ng, nb, spec.BgR, spec.BgG, spec.BgB)) {
                                // Only eat if warm neutral fringe (not cool white stripe)
                                if (nr - nb >= 14) {
                                    isBg[nidx] = true;
                                    eq.Enqueue(nidx);
                                }
                            }
                        }
                    }
                }
            }
        }

        // 4. Connected component cleanup: remove tiny stray specks and disconnected shadow islands.
        bool[] cvis = new bool[w * h];
        for (int i = 0; i < w * h; i++) {
            if (isBg[i] || cvis[i]) continue;
            var comp = new List<int>();
            var cq = new Queue<int>();
            cvis[i] = true;
            cq.Enqueue(i);
            int shadowLike = 0;
            int darkPx = 0;
            while (cq.Count > 0) {
                int cur = cq.Dequeue();
                comp.Add(cur);
                int cbi = cur * 4;
                int cr = buf[cbi + 2], cg = buf[cbi + 1], cb = buf[cbi];
                if (IsShadowOnlyColor(cr, cg, cb)) shadowLike++;
                if (cr + cg + cb < 280) darkPx++;
                int cx = cur % w, cy = cur / w;
                for (int d = 0; d < 8; d++) {
                    int nx = cx + DX8[d], ny = cy + DY8[d];
                    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                    int nidx = ny * w + nx;
                    if (isBg[nidx] || cvis[nidx]) continue;
                    cvis[nidx] = true;
                    cq.Enqueue(nidx);
                }
            }
            bool drop = false;
            if (comp.Count < spec.MinComponentPx) drop = true;
            if (spec.DropShadowIslands && comp.Count < 1500 && (double)shadowLike / comp.Count > 0.72 && darkPx < 10) drop = true;
            if (drop) {
                foreach (int idx in comp) isBg[idx] = true;
            }
        }

        // 5. Anti-aliased cream halo fringe cleanup (1-2 passes of light cream edge pixels
        //    adjacent to transparency, NEVER touching dark outlines or colored/cool-white pixels).
        byte[] alpha = new byte[w * h];
        for (int i = 0; i < w * h; i++) alpha[i] = isBg[i] ? (byte)0 : (byte)255;

        for (int pass = 0; pass < 2; pass++) {
            var toClear = new List<int>();
            var toFade = new List<KeyValuePair<int, byte>>();
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    int idx = y * w + x;
                    if (alpha[idx] == 0) continue;
                    bool adjBg = false;
                    for (int d = 0; d < 4; d++) {
                        int nx = x + DX4[d], ny = y + DY4[d];
                        if (nx < 0 || ny < 0 || nx >= w || ny >= h || alpha[ny * w + nx] == 0) {
                            adjBg = true; break;
                        }
                    }
                    if (!adjBg) continue;
                    int bi = idx * 4;
                    int b = buf[bi], g = buf[bi + 1], r = buf[bi + 2];
                    int lum = (r * 299 + g * 587 + b * 114) / 1000;
                    int mx = Math.Max(r, Math.Max(g, b));
                    int mn = Math.Min(r, Math.Min(g, b));
                    int sat = mx - mn;
                    double dBg = ColorDist(r, g, b, spec.BgR, spec.BgG, spec.BgB);

                    // Clear bright warm-cream fringe strictly adjacent to transparency
                    if (pass == 0 && (dBg <= 42.0 && r - b >= 12 && sat <= 38)) {
                        toClear.Add(idx);
                    } else if (lum >= 165 && sat <= 35 && dBg <= 95.0 && r >= b - 4) {
                        // Gently soften gray-cream AA fringe bordering the dark outline
                        double t = (dBg - 22.0) / 73.0;
                        if (t < 0) t = 0; if (t > 1) t = 1;
                        if (pass == 0 && lum >= 195 && r - b >= 10) {
                            toClear.Add(idx);
                        } else {
                            // Decontaminate slight cream tint from surviving outline pixel
                            byte na = (byte)Math.Min(alpha[idx], (int)(60 + t * 195));
                            toFade.Add(new KeyValuePair<int, byte>(idx, na));
                        }
                    }
                }
            }
            foreach (int idx in toClear) alpha[idx] = 0;
            foreach (var kv in toFade) alpha[kv.Key] = kv.Value;
        }

        // Write final RGBA buffer with un-premultiplied/darkened edge decontamination on semi-transparent fringe pixels
        for (int i = 0; i < w * h; i++) {
            int bi = i * 4;
            byte a = alpha[i];
            if (a == 0) {
                buf[bi] = 0; buf[bi + 1] = 0; buf[bi + 2] = 0; buf[bi + 3] = 0;
            } else if (a < 255) {
                // Pull color slightly away from cream background so dark outlines stay crisp on dark asphalt
                double af = a / 255.0;
                int b = (int)Math.Max(0, Math.Min(255, (buf[bi] - spec.BgB * (1 - af)) / af));
                int g = (int)Math.Max(0, Math.Min(255, (buf[bi + 1] - spec.BgG * (1 - af)) / af));
                int r = (int)Math.Max(0, Math.Min(255, (buf[bi + 2] - spec.BgR * (1 - af)) / af));
                buf[bi] = (byte)b; buf[bi + 1] = (byte)g; buf[bi + 2] = (byte)r; buf[bi + 3] = a;
            } else {
                buf[bi + 3] = 255;
            }
        }
        return buf;
    }

    private static byte[] KeepOnlyComponent(byte[] buf, int w, int h, bool keepLeft) {
        // Label all foreground components (alpha > 10)
        int[] labels = new int[w * h];
        int nextLabel = 1;
        var counts = new Dictionary<int, int>();
        var sumX = new Dictionary<int, double>();
        for (int i = 0; i < w * h; i++) {
            if (buf[i * 4 + 3] <= 10 || labels[i] != 0) continue;
            int lbl = nextLabel++;
            int cnt = 0; double sx = 0;
            var q = new Queue<int>();
            labels[i] = lbl; q.Enqueue(i);
            while (q.Count > 0) {
                int cur = q.Dequeue();
                cnt++;
                int cx = cur % w, cy = cur / w;
                sx += cx;
                for (int d = 0; d < 8; d++) {
                    int nx = cx + DX8[d], ny = cy + DY8[d];
                    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                    int nidx = ny * w + nx;
                    if (buf[nidx * 4 + 3] <= 10 || labels[nidx] != 0) continue;
                    labels[nidx] = lbl;
                    q.Enqueue(nidx);
                }
            }
            counts[lbl] = cnt;
            sumX[lbl] = sx / cnt;
        }
        // Pick the two largest components and select left or right
        var major = new List<KeyValuePair<int, int>>(counts);
        major.Sort((a, b) => b.Value.CompareTo(a.Value));
        if (major.Count < 2) return (byte[])buf.Clone();
        int l1 = major[0].Key, l2 = major[1].Key;
        int targetLbl;
        if (keepLeft) targetLbl = (sumX[l1] <= sumX[l2]) ? l1 : l2;
        else targetLbl = (sumX[l1] >= sumX[l2]) ? l1 : l2;

        byte[] outBuf = (byte[])buf.Clone();
        for (int i = 0; i < w * h; i++) {
            if (labels[i] != targetLbl) {
                outBuf[i * 4] = 0; outBuf[i * 4 + 1] = 0; outBuf[i * 4 + 2] = 0; outBuf[i * 4 + 3] = 0;
            }
        }
        return outBuf;
    }

    private static Bitmap TightCropAndScale(byte[] buf, int w, int h, int pad, int maxDim,
        out int cropX0, out int cropY0, out int outW, out int outH) {
        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                if (buf[(y * w + x) * 4 + 3] >= 24) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }
        if (maxX < minX) {
            cropX0 = 0; cropY0 = 0; outW = 1; outH = 1;
            return new Bitmap(1, 1, PixelFormat.Format32bppArgb);
        }
        minX = Math.Max(0, minX - pad);
        minY = Math.Max(0, minY - pad);
        maxX = Math.Min(w - 1, maxX + pad);
        maxY = Math.Min(h - 1, maxY + pad);
        cropX0 = minX;
        cropY0 = minY;
        int cw = maxX - minX + 1;
        int ch = maxY - minY + 1;

        var cropped = new Bitmap(cw, ch, PixelFormat.Format32bppArgb);
        var data = cropped.LockBits(new Rectangle(0, 0, cw, ch), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
        byte[] dst = new byte[cw * ch * 4];
        for (int y = 0; y < ch; y++) {
            Buffer.BlockCopy(buf, ((minY + y) * w + minX) * 4, dst, y * cw * 4, cw * 4);
        }
        Marshal.Copy(dst, 0, data.Scan0, dst.Length);
        cropped.UnlockBits(data);

        if (maxDim > 0 && Math.Max(cw, ch) > maxDim) {
            double scale = (double)maxDim / Math.Max(cw, ch);
            outW = Math.Max(1, (int)Math.Round(cw * scale));
            outH = Math.Max(1, (int)Math.Round(ch * scale));
            var scaled = new Bitmap(outW, outH, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(scaled)) {
                g.Clear(Color.Transparent);
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.SmoothingMode = SmoothingMode.HighQuality;
                g.CompositingQuality = CompositingQuality.HighQuality;
                g.DrawImage(cropped, 0, 0, outW, outH);
            }
            cropped.Dispose();
            return scaled;
        }
        outW = cw; outH = ch;
        return cropped;
    }

    private static void ComputeAnchor(Bitmap bmp, SpriteSpec spec, out double ax, out double ay) {
        int w = bmp.Width, h = bmp.Height;
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        byte[] buf = new byte[w * h * 4];
        Marshal.Copy(data.Scan0, buf, 0, buf.Length);
        bmp.UnlockBits(data);

        int maxOpaqueY = 0;
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                if (buf[(y * w + x) * 4 + 3] >= 120) {
                    if (y > maxOpaqueY) maxOpaqueY = y;
                }
            }
        }
        // Bottom 14% band gives visual wheel/foot/pedestal horizontal ground center
        int bandTop = Math.Max(0, maxOpaqueY - Math.Max(4, (int)(h * 0.14)));
        double sumX = 0, sumW = 0;
        for (int y = bandTop; y <= maxOpaqueY; y++) {
            for (int x = 0; x < w; x++) {
                int a = buf[(y * w + x) * 4 + 3];
                if (a >= 120) {
                    sumX += x * a;
                    sumW += a;
                }
            }
        }
        ax = sumW > 0 ? (sumX / sumW) / w : 0.5;
        ay = Math.Min(0.98, Math.Max(0.85, (maxOpaqueY - 1.0) / h));
        if (spec.AnchorXOverride >= 0) ax = spec.AnchorXOverride;
        if (spec.AnchorYOverride >= 0) ay = spec.AnchorYOverride;
        ax = Math.Round(ax, 3);
        ay = Math.Round(ay, 3);
    }

    public static void Run(string sourcePath, string outDir, int maxDim, SpriteSpec[] specs) {
        byte[] srcBuf;
        int srcW, srcH;
        double bgR = 0, bgG = 0, bgB = 0;
        using (var srcBmp = new Bitmap(sourcePath)) {
            srcW = srcBmp.Width;
            srcH = srcBmp.Height;
            var sdata = srcBmp.LockBits(new Rectangle(0, 0, srcW, srcH), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            srcBuf = new byte[srcW * srcH * 4];
            Marshal.Copy(sdata.Scan0, srcBuf, 0, srcBuf.Length);
            srcBmp.UnlockBits(sdata);

            // Sample background from 4 clean corners
            int[][] corners = new int[][] {
                new int[]{ 12, 12 }, new int[]{ srcW - 13, 12 },
                new int[]{ 12, srcH - 13 }, new int[]{ srcW - 13, srcH - 13 }
            };
            int cnt = 0;
            foreach (var c in corners) {
                for (int dy = -3; dy <= 3; dy++)
                    for (int dx = -3; dx <= 3; dx++) {
                        int i = ((c[1] + dy) * srcW + (c[0] + dx)) * 4;
                        bgB += srcBuf[i]; bgG += srcBuf[i + 1]; bgR += srcBuf[i + 2]; cnt++;
                    }
            }
            bgR /= cnt; bgG /= cnt; bgB /= cnt;
            Console.WriteLine(string.Format("Source: {0}x{1}, sampled bg RGB=({2:F1},{3:F1},{4:F1})", srcW, srcH, bgR, bgG, bgB));
        }

        var rawBuffers = new Dictionary<string, byte[]>();
        var rawDims = new Dictionary<string, int[]>();
        var extracted = new List<ExtractedInfo>();

        foreach (var spec in specs) {
            spec.BgR = bgR; spec.BgG = bgG; spec.BgB = bgB;
            byte[] rgba;
            int rw, rh;

            if (!spec.IsSplitChild) {
                using (var crop = CropRegion(srcBuf, srcW, srcH, spec.X0, spec.Y0, spec.X1, spec.Y1, out rw, out rh)) {
                    rgba = ExtractAlphaAndClean(crop, spec, out rw, out rh);
                }
                rawBuffers[spec.Key] = rgba;
                rawDims[spec.Key] = new int[] { rw, rh };
            } else {
                var parentBuf = rawBuffers[spec.SplitFrom];
                var pd = rawDims[spec.SplitFrom];
                rw = pd[0]; rh = pd[1];
                rgba = KeepOnlyComponent(parentBuf, rw, rh, spec.SplitSide == "left");
            }

            int cx0, cy0, ow, oh;
            int cap = spec.MaxDim > 0 ? (int)spec.MaxDim : maxDim;
            var finalBmp = TightCropAndScale(rgba, rw, rh, 2, cap, out cx0, out cy0, out ow, out oh);
            double ax, ay;
            ComputeAnchor(finalBmp, spec, out ax, out ay);

            string outFile = Path.Combine(outDir, spec.Key + ".png");
            SavePng(finalBmp, outFile);

            extracted.Add(new ExtractedInfo {
                Key = spec.Key, W = ow, H = oh, AnchorX = ax, AnchorY = ay,
                Facing = spec.Facing, SrcW = rw, SrcH = rh, OrigX0 = spec.X0 + cx0, OrigY0 = spec.Y0 + cy0,
                Image = finalBmp
            });
            Console.WriteLine(string.Format("  {0,-20} {1,3}x{2,-3}  anchor=({3:F3},{4:F3})  facing={5}", spec.Key, ow, oh, ax, ay, spec.Facing));
        }

        // Write manifest.json
        var sb = new StringBuilder();
        sb.AppendLine("{");
        sb.AppendLine("  \"version\": 1,");
        sb.AppendLine("  \"sprites\": {");
        for (int i = 0; i < extracted.Count; i++) {
            var e = extracted[i];
            string comma = (i < extracted.Count - 1) ? "," : "";
            sb.AppendLine(string.Format(CultureInfo.InvariantCulture,
                "    \"{0}\": {{ \"src\": \"assets/sprites/{0}.png\", \"w\": {1}, \"h\": {2}, \"anchorX\": {3:0.###}, \"anchorY\": {4:0.###}, \"facing\": \"{5}\" }}{6}",
                e.Key, e.W, e.H, e.AnchorX, e.AnchorY, e.Facing, comma));
        }
        sb.AppendLine("  }");
        sb.AppendLine("}");
        File.WriteAllText(Path.Combine(outDir, "manifest.json"), sb.ToString(), new UTF8Encoding(false));

        // Render _contact_sheet.png on dark slate + checkerboard grid with red anchor crosshairs
        int cols = 6;
        int rows = (int)Math.Ceiling(extracted.Count / (double)cols);
        int cellW = 290, cellH = 300, padTop = 58, padOuter = 20;
        int sheetW = cols * cellW + padOuter * 2;
        int sheetH = rows * cellH + padTop + padOuter;
        using (var sheet = new Bitmap(sheetW, sheetH, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(sheet)) {
            g.Clear(Color.FromArgb(24, 28, 36));
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;

            using (var titleFont = new Font("Segoe UI", 16, FontStyle.Bold))
            using (var subFont = new Font("Segoe UI", 9.5f, FontStyle.Regular))
            using (var lblFont = new Font("Consolas", 10, FontStyle.Bold))
            using (var dimFont = new Font("Consolas", 8.5f, FontStyle.Regular))
            using (var whiteBrush = new SolidBrush(Color.FromArgb(236, 240, 246)))
            using (var mutedBrush = new SolidBrush(Color.FromArgb(148, 163, 184)))
            using (var cellBg1 = new SolidBrush(Color.FromArgb(52, 60, 74)))
            using (var cellBg2 = new SolidBrush(Color.FromArgb(72, 82, 98)))
            using (var borderPen = new Pen(Color.FromArgb(95, 110, 130), 1f))
            using (var crossPen = new Pen(Color.FromArgb(255, 59, 48), 2f))
            using (var dotBrush = new SolidBrush(Color.FromArgb(255, 59, 48))) {

                g.DrawString("Steav Street — Extracted Sprites Contact Sheet (" + extracted.Count + " sprites)", titleFont, whiteBrush, padOuter, 12);
                g.DrawString("Checkerboard verifies transparency, edge halos, opaque interior whites & red ground-contact anchors (anchorX, anchorY)", subFont, mutedBrush, padOuter, 38);

                for (int i = 0; i < extracted.Count; i++) {
                    var e = extracted[i];
                    int col = i % cols;
                    int row = i / cols;
                    int x = padOuter + col * cellW + 6;
                    int y = padTop + row * cellH + 6;
                    int boxW = cellW - 12;
                    int boxH = cellH - 52;

                    // Draw checkerboard
                    int chk = 12;
                    for (int cy = 0; cy < boxH; cy += chk) {
                        for (int cx = 0; cx < boxW; cx += chk) {
                            bool alt = ((cx / chk) + (cy / chk)) % 2 == 0;
                            int tw = Math.Min(chk, boxW - cx);
                            int th = Math.Min(chk, boxH - cy);
                            g.FillRectangle(alt ? cellBg1 : cellBg2, x + cx, y + cy, tw, th);
                        }
                    }

                    // Draw sprite scaled to fit comfortably inside cell
                    float maxSpriteW = boxW - 24;
                    float maxSpriteH = boxH - 24;
                    float sc = Math.Min(1.0f, Math.Min(maxSpriteW / e.W, maxSpriteH / e.H));
                    float dw = e.W * sc;
                    float dh = e.H * sc;
                    float dx = x + (boxW - dw) / 2f;
                    float dy = y + (boxH - dh) / 2f;
                    g.DrawImage(e.Image, dx, dy, dw, dh);

                    // Draw sprite bbox outline (faint cyan) and red anchor crosshair
                    using (var spPen = new Pen(Color.FromArgb(90, 56, 189, 248), 1f)) {
                        g.DrawRectangle(spPen, dx, dy, dw, dh);
                    }
                    float ax = dx + (float)(e.AnchorX * dw);
                    float ay = dy + (float)(e.AnchorY * dh);
                    g.DrawLine(crossPen, ax - 10, ay, ax + 10, ay);
                    g.DrawLine(crossPen, ax, ay - 10, ax, ay + 10);
                    g.FillEllipse(dotBrush, ax - 3.5f, ay - 3.5f, 7f, 7f);

                    g.DrawRectangle(borderPen, x, y, boxW, boxH);
                    g.DrawString(e.Key, lblFont, whiteBrush, x + 2, y + boxH + 5);
                    g.DrawString(string.Format(CultureInfo.InvariantCulture, "{0}x{1}  a=({2:0.00},{3:0.00})", e.W, e.H, e.AnchorX, e.AnchorY),
                        dimFont, mutedBrush, x + 2, y + boxH + 22);
                }
            }
            SavePng(sheet, Path.Combine(outDir, "_contact_sheet.png"));
        }

        foreach (var e in extracted) e.Image.Dispose();
    }
}
'@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

function New-Spec {
  param(
    [string]$Key, [int]$X0, [int]$Y0, [int]$X1, [int]$Y1,
    [int]$MinComponentPx = 180,
    [bool]$ClearInteriorCream = $true,
    [bool]$ClearInteriorGrid = $false,
    [bool]$DropShadowIslands = $true,
    [int[][]]$InteriorSeeds = $null,
    [double]$AnchorX = -1,
    [double]$AnchorY = -1,
    [string]$Facing = "left",
    [bool]$IsSplitChild = $false,
    [string]$SplitFrom = "",
    [string]$SplitSide = "",
    [int]$MaxDim = 0
  )
  $s = New-Object SpriteSpec
  $s.Key = $Key
  $s.X0 = $X0; $s.Y0 = $Y0; $s.X1 = $X1; $s.Y1 = $Y1
  $s.MinComponentPx = $MinComponentPx
  $s.ClearInteriorCream = $ClearInteriorCream
  $s.ClearInteriorGrid = $ClearInteriorGrid
  $s.DropShadowIslands = $DropShadowIslands
  $s.InteriorSeeds = $InteriorSeeds
  $s.AnchorXOverride = $AnchorX
  $s.AnchorYOverride = $AnchorY
  $s.Facing = $Facing
  $s.IsSplitChild = $IsSplitChild
  $s.SplitFrom = $SplitFrom
  $s.SplitSide = $SplitSide
  $s.MaxDim = $MaxDim
  return $s
}

$specs = @(
  # Row 1 (labels start at y=530)
  (New-Spec -Key "tuktuk"  -X0 165  -Y0 85   -X1 690  -Y1 522 -ClearInteriorCream $true  -ClearInteriorGrid $false -AnchorX 0.46 -AnchorY 0.90),
  (New-Spec -Key "romork"  -X0 740  -Y0 40   -X1 1386 -Y1 522 -ClearInteriorCream $true  -ClearInteriorGrid $false -AnchorX 0.49 -AnchorY 0.88),
  (New-Spec -Key "camry"   -X0 1390 -Y0 155  -X1 1995 -Y1 522 -ClearInteriorCream $false -ClearInteriorGrid $false -AnchorX 0.48 -AnchorY 0.87),
  (New-Spec -Key "truck"   -X0 2025 -Y0 45   -X1 2675 -Y1 524 -ClearInteriorCream $false -ClearInteriorGrid $false -AnchorX 0.48 -AnchorY 0.89),

  # Row 2 (labels start at y=999; faint diagonal grid crosses behind this row)
  (New-Spec -Key "youngster_samurai" -X0 205  -Y0 572 -X1 590  -Y1 990 -ClearInteriorCream $true  -ClearInteriorGrid $true -AnchorX 0.43 -AnchorY 0.92),
  (New-Spec -Key "honda_dream"       -X0 845  -Y0 650 -X1 1265 -Y1 990 -ClearInteriorCream $true  -ClearInteriorGrid $true -AnchorX 0.44 -AnchorY 0.92),
  (New-Spec -Key "monk"              -X0 1565 -Y0 620 -X1 1875 -Y1 990 -ClearInteriorCream $false -ClearInteriorGrid $true -AnchorX 0.48 -AnchorY 0.95),
  (New-Spec -Key "food_cart"         -X0 2120 -Y0 605 -X1 2565 -Y1 990 -ClearInteriorCream $true  -ClearInteriorGrid $true -AnchorX 0.49 -AnchorY 0.94),

  # Row 3 (labels start at y=1411; palm_trees starts below Row 2 label line 2 at y=1061!)
  (New-Spec -Key "palm_trees"      -X0 115  -Y0 1074 -X1 520  -Y1 1402 -MinComponentPx 250 -ClearInteriorCream $true  -AnchorX 0.48 -AnchorY 0.96),
  (New-Spec -Key "palm_tree_tall"  -X0 115  -Y0 1074 -X1 520  -Y1 1402 -IsSplitChild $true -SplitFrom "palm_trees" -SplitSide "left"  -AnchorX 0.48 -AnchorY 0.97),
  (New-Spec -Key "palm_tree_short" -X0 115  -Y0 1074 -X1 520  -Y1 1402 -IsSplitChild $true -SplitFrom "palm_trees" -SplitSide "right" -AnchorX 0.50 -AnchorY 0.97),
  (New-Spec -Key "spirit_house"    -X0 600  -Y0 1025 -X1 905  -Y1 1402 -MinComponentPx 250 -ClearInteriorCream $true  -AnchorX 0.50 -AnchorY 0.95),
  (New-Spec -Key "km_stone"        -X0 1040 -Y0 1155 -X1 1290 -Y1 1402 -MinComponentPx 250 -ClearInteriorCream $false -AnchorX 0.50 -AnchorY 0.95),
  (New-Spec -Key "cafe_set"        -X0 1395 -Y0 1145 -X1 1805 -Y1 1402 -MinComponentPx 250 -ClearInteriorCream $true  -AnchorX 0.49 -AnchorY 0.92),
  (New-Spec -Key "stray_dog"       -X0 1895 -Y0 1150 -X1 2140 -Y1 1402 -MinComponentPx 250 -ClearInteriorCream $false -AnchorX 0.48 -AnchorY 0.94),
  (New-Spec -Key "barrier_cone"    -X0 2265 -Y0 1150 -X1 2595 -Y1 1402 -MinComponentPx 400 -ClearInteriorCream $true  -AnchorX 0.50 -AnchorY 0.92),
  (New-Spec -Key "barrier"         -X0 2265 -Y0 1150 -X1 2595 -Y1 1402 -IsSplitChild $true -SplitFrom "barrier_cone" -SplitSide "left"  -AnchorX 0.49 -AnchorY 0.93),
  (New-Spec -Key "cone"            -X0 2265 -Y0 1150 -X1 2595 -Y1 1402 -IsSplitChild $true -SplitFrom "barrier_cone" -SplitSide "right" -AnchorX 0.50 -AnchorY 0.92)
)

[SpriteExtractor]::Run($SourcePath, $OutDir, $MaxDim, [SpriteSpec[]]$specs)
Write-Output "Done. Manifest and contact sheet written to $OutDir"
