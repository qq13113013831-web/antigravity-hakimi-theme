"""Hakimi Star-Orbit Dynamic Theme & File Context Menu for Google Antigravity Desktop.

Zero third-party dependencies required (Python 3.10+ standard library only).
Features:
- Hybrid HiDPI Velvet Night Backdrop + live devicePixelRatio crisp starfield & diamond trellis
- Animated copperplate celestial chart, floating hourglass, swaying pendant, warm lantern & hero astrolabe halo
- Full lightbox / modal / dialog compatibility & clean starry UI surfaces
- Right-click any file link or path in chat to reveal in File Explorer, copy absolute path, or copy filename
- Non-destructive ASAR patching with automatic backup and byte-exact uninstall
"""
import base64
import hashlib
import io
import json
import math
import os
import struct
import sys
import tempfile
from pathlib import Path

BEGIN = b"\n// === HAKIMI_THEME_SKIN_START ===\n"
END = b"\n// === HAKIMI_THEME_SKIN_END ===\n"
STICKER_MARKER = b"HAKIMI_MEME_STICKER_CSS_START"

SCRIPT_DIR = Path(__file__).resolve().parent
ASSETS_DIR = SCRIPT_DIR / "assets"


def load_assets() -> dict:
    """Load pre-encoded WebP assets from ./assets (zero third-party dependencies).
    If a user places a custom <key>.png (e.g. assets/hero.png) and Pillow is installed,
    it will automatically encode the custom PNG to lossless WebP.
    """
    manifest_path = ASSETS_DIR / "manifest.json"
    if not manifest_path.is_file():
        raise FileNotFoundError(f"找不到素材清单：{manifest_path}")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    assets = {}
    for key, info in manifest.items():
        custom_png = ASSETS_DIR / f"{key}.png"
        if custom_png.is_file():
            try:
                from PIL import Image
                im = Image.open(custom_png).convert("RGBA")
                max_h = 900 if key == "hero" else 360
                if im.height > max_h:
                    nw = max(1, int(round(im.width * max_h / im.height)))
                    im = im.resize((nw, max_h), Image.Resampling.LANCZOS)
                buf = io.BytesIO()
                im.save(buf, format="WEBP", lossless=(key == "hero"), quality=92, method=4)
                assets[key] = {
                    "w": im.width,
                    "h": im.height,
                    "b64": base64.b64encode(buf.getvalue()).decode("ascii"),
                }
                print(f"已加载自定义图片：assets/{key}.png ({im.width}x{im.height})")
                continue
            except ImportError:
                print(f"[提示] 检测到自定义 assets/{key}.png，但未安装 Pillow（pip install pillow），将继续使用默认 {info['file']}")
        webp_path = ASSETS_DIR / info["file"]
        if not webp_path.is_file():
            raise FileNotFoundError(f"缺少素材文件：{webp_path}")
        assets[key] = {
            "w": int(info["w"]),
            "h": int(info["h"]),
            "b64": base64.b64encode(webp_path.read_bytes()).decode("ascii"),
        }
    return assets


def _star_points(cx: float, cy: float, n_tips: int, r_out: float, r_in: float, rot_deg: float = 0.0) -> str:
    pts = []
    step = 180.0 / n_tips
    for i in range(n_tips * 2):
        ang = math.radians(rot_deg + i * step - 90.0)
        r = r_out if i % 2 == 0 else r_in
        pts.append(f"{cx + r * math.cos(ang):.1f},{cy + r * math.sin(ang):.1f}")
    return " ".join(pts)


def build_celestial_chart_svg() -> str:
    """Exact Xiaoke v10 fine copperplate celestial chart at (704, 460), R=290 (clean open center, no solid moon)."""
    cx, cy, r = 704.0, 460.0, 290.0
    r2, r3, r4 = r * 0.84, r * 0.72, r * 0.46

    outer_parts = [
        f'<circle cx="0" cy="0" r="{r:.1f}" fill="none" stroke="#8f8be8" stroke-opacity="0.46" stroke-width="0.95"/>',
        f'<circle cx="0" cy="0" r="{r-6:.1f}" fill="none" stroke="#8f8be8" stroke-opacity="0.18" stroke-width="0.75"/>',
        f'<circle cx="0" cy="0" r="{r2:.1f}" fill="none" stroke="#8f8be8" stroke-opacity="0.44" stroke-width="0.9"/>',
        f'<circle cx="0" cy="0" r="{r3:.1f}" fill="none" stroke="#8f8be8" stroke-opacity="0.22" stroke-width="0.8"/>',
    ]

    for k in range(72):
        a = 2 * math.pi * k / 72.0
        ln = 14.0 if k % 6 == 0 else 6.0
        outer_parts.append(
            f'<line x1="{r*math.cos(a):.1f}" y1="{r*math.sin(a):.1f}" '
            f'x2="{(r+ln)*math.cos(a):.1f}" y2="{(r+ln)*math.sin(a):.1f}" '
            f'stroke="#edd5a2" stroke-opacity="0.46" stroke-width="0.9"/>'
        )

    for k in range(4):
        a = k * math.pi / 2.0
        sx, sy = (r + 22.0) * math.cos(a), (r + 22.0) * math.sin(a)
        outer_parts.append(
            f'<polygon class="hk-twinkle" style="--dur:{4.5 + k*0.7:.1f}s;--delay:{k*0.6:.1f}s" '
            f'points="{_star_points(sx, sy, 4, 7.2, 2.0)}" fill="#edd5a2" fill-opacity="0.82"/>'
        )

    zodiac_parts = []
    for k in range(12):
        a = 2 * math.pi * k / 12.0
        zodiac_parts.append(
            f'<line x1="{r3*math.cos(a):.1f}" y1="{r3*math.sin(a):.1f}" '
            f'x2="{r2*math.cos(a):.1f}" y2="{r2*math.sin(a):.1f}" '
            f'stroke="#8f8be8" stroke-opacity="0.42" stroke-width="0.85"/>'
        )
        am = a + math.pi / 12.0
        rm = (r2 + r3) / 2.0
        sx, sy = rm * math.cos(am), rm * math.sin(am)
        g = k % 3
        if g == 0:
            zodiac_parts.append(
                f'<polygon points="{_star_points(sx, sy, 4, 7.0, 2.0)}" fill="#edd5a2" fill-opacity="0.46"/>'
            )
        elif g == 1:
            zodiac_parts.append(
                f'<g fill="#edd5a2" fill-opacity="0.44">'
                f'<ellipse cx="{sx:.1f}" cy="{sy+2.0:.1f}" rx="4.0" ry="3.4"/>'
                f'<circle cx="{sx-5.0:.1f}" cy="{sy-2.8:.1f}" r="1.6"/>'
                f'<circle cx="{sx-1.6:.1f}" cy="{sy-5.0:.1f}" r="1.6"/>'
                f'<circle cx="{sx+1.6:.1f}" cy="{sy-5.0:.1f}" r="1.6"/>'
                f'<circle cx="{sx+5.0:.1f}" cy="{sy-2.8:.1f}" r="1.6"/>'
                f'</g>'
            )
        else:
            zodiac_parts.append(
                f'<path d="M {sx+1.5:.1f},{sy-5.6:.1f} A 5.8,5.8 0 1,0 {sx+1.5:.1f},{sy+5.6:.1f} '
                f'A 4.3,4.3 0 1,1 {sx+1.5:.1f},{sy-5.6:.1f} Z" fill="#edd5a2" fill-opacity="0.44"/>'
            )

    inner_dash = (
        f'<g class="hk-spin-ccw-slow">'
        f'<circle cx="0" cy="0" r="{r4:.1f}" fill="none" stroke="#8f8be8" stroke-opacity="0.44" '
        f'stroke-width="0.95" stroke-dasharray="3.2 6.8"/>'
        f'</g>'
    )

    orbits_parts = []
    for idx, (rx, ry, rot, dur, col) in enumerate([
        (r * 0.95, r * 0.36, -18, 44, "#edd5a2"),
        (r * 0.80, r * 0.30, 24, 62, "#e896dc"),
    ]):
        path_d = f"M {-rx:.1f},0 A {rx:.1f},{ry:.1f} 0 1,0 {rx:.1f},0 A {rx:.1f},{ry:.1f} 0 1,0 {-rx:.1f},0"
        orbits_parts.append(
            f'<g transform="rotate({rot})">'
            f'<path d="{path_d}" fill="none" stroke="#8f8be8" stroke-opacity="0.34" stroke-width="0.9" stroke-dasharray="4.5 4.5"/>'
            f'<circle r="4.0" fill="{col}" fill-opacity="0.78">'
            f'  <animateMotion dur="{dur}s" begin="{-idx*17}s" repeatCount="indefinite" path="{path_d}"/>'
            f'</circle>'
            f'</g>'
        )

    # 7-phase moon arc along lower inner chart
    moon_phases = []
    rp = r * 0.60
    for i in range(7):
        a = math.radians(40.0 + i * 16.7)
        mx, my = rp * math.cos(a), rp * math.sin(a)
        rr = 8.0
        f = i / 6.0
        sh = (f * 2.0 - 1.0) * rr * 1.95
        clip_id = f"hk-mp-{i}"
        moon_phases.append(
            f'<defs><clipPath id="{clip_id}"><circle cx="{mx:.1f}" cy="{my:.1f}" r="{rr:.1f}"/></clipPath></defs>'
            f'<g opacity="0.84">'
            f'<circle cx="{mx:.1f}" cy="{my:.1f}" r="{rr:.1f}" fill="#f3e6c8" fill-opacity="0.54"/>'
            f'<circle cx="{mx+sh:.1f}" cy="{my:.1f}" r="{rr:.1f}" fill="#1a1836" clip-path="url(#{clip_id})"/>'
            f'<circle cx="{mx:.1f}" cy="{my:.1f}" r="{rr:.1f}" fill="none" stroke="#f3e6c8" stroke-opacity="0.48" stroke-width="0.85"/>'
            f'</g>'
        )

    # Ringed pink planet on upper-right orbit
    px, py = r * 0.62, -r * 0.42
    ringed_planet = (
        f'<g class="hk-planet-bob" transform="translate({px:.1f}, {py:.1f})">'
        f'<path d="M -25,0 A 25,6.8 0 0,1 25,0" transform="rotate(-14)" fill="none" stroke="#edd5a2" stroke-opacity="0.45" stroke-width="1.2"/>'
        f'<circle cx="0" cy="0" r="11.5" fill="#e896dc" fill-opacity="0.62"/>'
        f'<circle cx="-3.5" cy="-3.5" r="4.8" fill="#ffe6fa" fill-opacity="0.34"/>'
        f'<path d="M 25,0 A 25,6.8 0 0,1 -25,0" transform="rotate(-14)" fill="none" stroke="#edd5a2" stroke-opacity="0.80" stroke-width="1.45"/>'
        f'</g>'
    )

    return (
        f'<g transform="translate({cx:.0f}, {cy:.0f})">'
        f'<g class="hk-spin-cw-ultra">{"".join(outer_parts)}{"".join(zodiac_parts)}</g>'
        f'{inner_dash}'
        f'{"".join(orbits_parts)}'
        f'{"".join(moon_phases)}'
        f'{ringed_planet}'
        f'</g>'
    )


def build_astrolabe_svg_inner() -> str:
    """Original live architectural astrolabe halo centered at (0,0), radius ~310."""
    parts = [
        '<circle cx="0" cy="0" r="222" fill="#8a86dc" fill-opacity="0.10"/>',
        '<circle cx="0" cy="0" r="272" fill="none" stroke="#f4dca8" stroke-opacity="0.62" stroke-width="1.7"/>',
        '<circle cx="0" cy="0" r="294" fill="none" stroke="#98e0f5" stroke-opacity="0.48" stroke-width="2.1" stroke-dasharray="320 70 280 85"/>',
        '<circle cx="0" cy="0" r="318" fill="none" stroke="#eb96de" stroke-opacity="0.42" stroke-width="1.4" stroke-dasharray="420 90 200 70"/>',
        '<circle cx="0" cy="0" r="236" fill="none" stroke="#98e0f5" stroke-opacity="0.38" stroke-width="1.2" stroke-dasharray="280 95"/>',
    ]
    for i in range(72):
        ang = math.radians(i * 5.0)
        px, py = 283 * math.cos(ang), 283 * math.sin(ang)
        dr = 2.3 if i % 3 == 0 else 1.2
        col = "#f4dca8" if i % 2 == 0 else "#98e0f5"
        parts.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{dr}" fill="{col}" fill-opacity="0.76"/>')

    for i in range(72):
        ang = math.radians(i * 5.0)
        major = (i % 6 == 0)
        mid = (i % 3 == 0) and not major
        r0 = 324
        r1 = 398 if major else (368 if mid else 346)
        col = "#f4dca8" if (major or mid) else "#98e0f5"
        op = 0.72 if major else (0.50 if mid else 0.30)
        sw = 1.7 if major else (1.2 if mid else 0.9)
        parts.append(
            f'<line x1="{r0*math.cos(ang):.1f}" y1="{r0*math.sin(ang):.1f}" '
            f'x2="{r1*math.cos(ang):.1f}" y2="{r1*math.sin(ang):.1f}" '
            f'stroke="{col}" stroke-opacity="{op}" stroke-width="{sw}"/>'
        )
        if major:
            sx, sy = (r1 + 10) * math.cos(ang), (r1 + 10) * math.sin(ang)
            parts.append(f'<polygon points="{_star_points(sx, sy, 4, 7.8, 2.1)}" fill="#f4dca8" fill-opacity="0.86"/>')
    return "".join(parts)


def build_theme_css() -> str:
    return """/* Hakimi Star-Orbit v6.2: 1:1 Xiaoke 2x Velvet Backdrop + Live SVG + Unified Hero Lock */
html.hakimi-theme-on,
html.hakimi-theme-on body {
  background: #100f25 !important;
  background-color: #100f25 !important;
}

#hakimi-theme-stage {
  position: fixed !important;
  z-index: 0 !important;
  pointer-events: none !important;
  overflow: hidden !important;
  container-type: size;
  background: #100f25;
  opacity: 0;
  transition: opacity 0.32s ease;
}
html.hakimi-theme-on #hakimi-theme-stage {
  opacity: 1;
}

/* Smooth velvet base canvas + native HiDPI DPR crisp starfield/trellis canvas */
#hakimi-theme-stage .hk-bg-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
  z-index: 0;
}
#hakimi-theme-stage .hk-stars-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  z-index: 1;
}

#hakimi-theme-stage .hk-svg-bg,
#hakimi-theme-stage .hk-svg-frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
#hakimi-theme-stage .hk-svg-bg { z-index: 1; }
#hakimi-theme-stage .hk-props-layer {
  position: absolute;
  inset: 0;
  z-index: 2;
}
#hakimi-theme-stage .hk-bokeh-layer {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
}
/* Soft feather-edged starry reading veil under chat text column (clean velvet tint, zero murkiness) */
#hakimi-theme-stage .hk-reading-veil {
  position: absolute;
  left: 50%;
  top: 16px;
  bottom: 16px;
  width: min(850px, 66cqw);
  transform: translateX(-50%);
  z-index: 4;
  pointer-events: none;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(14, 13, 34, 0.34) 12%,
    rgba(14, 13, 34, 0.44) 50%,
    rgba(14, 13, 34, 0.34) 88%,
    transparent 100%
  );
  -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 5%, #000 94%, transparent 100%);
  mask-image: linear-gradient(180deg, transparent 0%, #000 5%, #000 94%, transparent 100%);
}
#hakimi-theme-stage .hk-svg-frame { z-index: 5; }

#hakimi-theme-stage .hk-prop {
  position: absolute;
  display: block;
  pointer-events: none;
}

/* Top-left ribbon */
#hakimi-theme-stage .hk-ribbon {
  left: 1.2cqw;
  top: 5.0cqh;
  height: min(19cqh, 13.5cqw);
  width: auto;
  filter: drop-shadow(0 0 8px rgba(146, 144, 236, 0.24));
}

/* Top-right pendant + gentle wind sway */
#hakimi-theme-stage .hk-pendant-wrap {
  position: absolute;
  right: 1.8cqw;
  top: 4.8cqh;
  transform-origin: 50% 0%;
  animation: hk-pendant-sway 6.8s ease-in-out infinite;
  will-change: transform;
}
#hakimi-theme-stage .hk-pendant-cord {
  position: absolute;
  left: 50%;
  top: -1.6cqh;
  width: 1.4px;
  height: 2.2cqh;
  margin-left: -0.7px;
  background: linear-gradient(180deg, rgba(242, 218, 166, 0.55), rgba(242, 218, 166, 0.92));
}
#hakimi-theme-stage .hk-pendant {
  position: relative;
  height: min(23cqh, 15.8cqw);
  width: auto;
  display: block;
  filter: drop-shadow(0 0 9px rgba(232, 150, 220, 0.22));
}

/* Left-middle floating hourglass vignette */
#hakimi-theme-stage .hk-hourglass-unit {
  position: absolute;
  left: 12.8cqw;
  top: 52cqh;
  width: min(21cqh, 14.5cqw);
  height: min(21cqh, 14.5cqw);
  transform: translate(-50%, -50%);
  pointer-events: none;
}
#hakimi-theme-stage .hk-hg-thread {
  position: absolute;
  left: 50%;
  bottom: 100%;
  width: 1px;
  height: min(11cqh, 8cqw);
  margin-left: -0.5px;
  background: linear-gradient(180deg, rgba(237, 213, 162, 0.20), rgba(237, 213, 162, 0.62));
}
#hakimi-theme-stage .hk-hg-anchor-star {
  position: absolute;
  left: 50%;
  bottom: calc(100% + min(11cqh, 8cqw) - 7px);
  width: 14px;
  height: 14px;
  transform: translateX(-50%);
}
#hakimi-theme-stage .hk-hg-glow {
  position: absolute;
  inset: -4%;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(143, 139, 232, 0.16) 0%, rgba(143, 139, 232, 0.04) 48%, transparent 72%);
  animation: hk-aura-breathe 6.0s ease-in-out infinite;
  will-change: opacity, transform;
}
#hakimi-theme-stage .hk-hg-ring {
  position: absolute;
  inset: -10%;
  width: 120%;
  height: 120%;
  overflow: visible;
}
#hakimi-theme-stage .hk-hourglass {
  position: absolute;
  left: 50%;
  top: 50%;
  height: 82%;
  width: auto;
  transform: translate(-50%, -50%);
  animation: hk-hg-float 6.2s ease-in-out infinite;
  filter: drop-shadow(0 0 7px rgba(232, 150, 220, 0.20));
  will-change: transform;
}

/* Bottom-left sleeping starry cat & warm breathing lantern (scaled down clear of composer) */
#hakimi-theme-stage .hk-bl-group {
  position: absolute;
  left: 1.5cqw;
  bottom: 1.8cqh;
  display: flex;
  align-items: flex-end;
  gap: 0.85cqw;
}
#hakimi-theme-stage .hk-cat {
  position: relative;
  height: min(18.2cqh, 12.0cqw);
  width: auto;
  transform-origin: 50% 85%;
  animation: hk-cat-breathe 5.6s ease-in-out infinite;
  filter: drop-shadow(0 0 8px rgba(156, 140, 224, 0.20));
  will-change: transform;
}
#hakimi-theme-stage .hk-lantern-wrap {
  position: relative;
  margin-bottom: 0.25cqh;
}
#hakimi-theme-stage .hk-lantern-glow {
  position: absolute;
  left: 50%;
  top: 56%;
  width: min(16cqh, 11cqw);
  height: min(16cqh, 11cqw);
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 232, 180, 0.30) 0%, rgba(237, 213, 162, 0.09) 45%, transparent 72%);
  animation: hk-lantern-breathe 5.4s ease-in-out infinite;
  will-change: opacity, transform;
}
#hakimi-theme-stage .hk-lantern {
  position: relative;
  height: min(14.2cqh, 9.4cqw);
  width: auto;
  filter: drop-shadow(0 0 7px rgba(244, 216, 156, 0.24));
}

/* Unified Hero Unit (L4): Hero + Back Astrolabe Halo + 3D Prism Satellite Rings share EXACT 714x828 viewBox */
#hakimi-theme-stage .hk-hero-unit {
  position: absolute;
  right: calc(-0.6cqw + 1.2cqw * var(--hk-right-open-p, 0));
  bottom: 0;
  height: min(calc(66cqh - 8cqh * var(--hk-right-open-p, 0)), calc(44cqw - 6cqw * var(--hk-right-open-p, 0)));
  aspect-ratio: 714 / 828;
  z-index: 3;
  overflow: visible;
  transform-origin: 60% 90%;
  animation: hk-hero-float 6.8s ease-in-out infinite;
  will-change: transform;
}
#hakimi-theme-stage .hk-hero-unit > svg,
#hakimi-theme-stage .hk-hero-unit > canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
#hakimi-theme-stage .hk-halo-back { z-index: 1; overflow: visible; }
#hakimi-theme-stage .hk-hero {
  z-index: 2;
  filter: saturate(1.09) contrast(1.04) drop-shadow(0 0 10px rgba(232, 150, 220, 0.24));
}
#hakimi-theme-stage .hk-halo-front { z-index: 3; overflow: visible; }

/* Foreground depth bokeh orbs (very subtle, clean) */
#hakimi-theme-stage .hk-bokeh {
  position: absolute;
  border-radius: 50%;
  filter: blur(6px);
  animation: hk-bokeh-drift var(--dur, 12s) ease-in-out var(--delay, 0s) infinite;
  will-change: transform, opacity;
}

/* Smooth GPU Animations */
#hakimi-theme-stage .hk-spin-cw-ultra {
  transform-box: fill-box;
  transform-origin: center;
  animation: hk-rot-cw 260s linear infinite;
}
#hakimi-theme-stage .hk-spin-ccw-slow {
  transform-box: fill-box;
  transform-origin: center;
  animation: hk-rot-ccw 170s linear infinite;
}
#hakimi-theme-stage .hk-spin-cw-mid {
  transform-box: fill-box;
  transform-origin: center;
  animation: hk-rot-cw 95s linear infinite;
}
#hakimi-theme-stage .hk-spin-ccw {
  transform-box: fill-box;
  transform-origin: center;
  animation: hk-rot-ccw 115s linear infinite;
}
#hakimi-theme-stage .hk-twinkle {
  animation: hk-star-twinkle var(--dur, 4.6s) ease-in-out var(--delay, 0s) infinite;
}
#hakimi-theme-stage .hk-planet-bob {
  animation: hk-planet-float 7.5s ease-in-out infinite;
}
#hakimi-theme-stage .hk-orbit-dash {
  animation: hk-dash-flow 15s linear infinite;
}
#hakimi-theme-stage .hk-orbit-sway {
  animation: hk-ring-pulse 7.2s ease-in-out infinite;
}
#hakimi-theme-stage .hk-hero-aura {
  animation: hk-hero-aura-pulse 6.4s ease-in-out infinite;
}
#hakimi-theme-stage .hk-meteor {
  position: absolute;
  top: 22%;
  left: 56%;
  z-index: 2;
  width: 170px;
  height: 1.8px;
  background: linear-gradient(90deg, transparent 0%, rgba(243, 230, 200, 0.72) 72%, #fffaf0 100%);
  border-radius: 999px;
  transform: rotate(-22deg) translate3d(120px, 0, 0);
  opacity: 0;
  animation: hk-meteor-fly 12s ease-in-out 2.2s infinite;
  will-change: transform, opacity;
}

@keyframes hk-rot-cw { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes hk-rot-ccw { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
@keyframes hk-hero-float {
  0%, 100% { transform: translate3d(0, 0px, 0) rotate(0deg); }
  50% { transform: translate3d(0, -6px, 0) rotate(-0.45deg); }
}
@keyframes hk-hg-float {
  0%, 100% { transform: translate(-50%, -50%) translateY(0px) rotate(-0.8deg); }
  50% { transform: translate(-50%, -50%) translateY(-6px) rotate(0.8deg); }
}
@keyframes hk-aura-breathe {
  0%, 100% { opacity: 0.65; transform: scale(0.95); }
  50% { opacity: 1.0; transform: scale(1.06); }
}
@keyframes hk-hero-aura-pulse {
  0%, 100% { opacity: 0.80; }
  50% { opacity: 1.0; }
}
@keyframes hk-cat-breathe {
  0%, 100% { transform: scaleY(1) scaleX(1); }
  50% { transform: scaleY(1.022) scaleX(0.992); }
}
@keyframes hk-pendant-sway {
  0%, 100% { transform: rotate(-2.2deg); }
  50% { transform: rotate(2.2deg); }
}
@keyframes hk-lantern-breathe {
  0%, 100% { opacity: 0.68; transform: translate(-50%, -50%) scale(0.94); }
  50% { opacity: 1.0; transform: translate(-50%, -50%) scale(1.08); }
}
@keyframes hk-star-twinkle {
  0%, 100% { opacity: 0.66; }
  50% { opacity: 1.0; }
}
@keyframes hk-planet-float {
  0%, 100% { opacity: 0.86; }
  50% { opacity: 1.0; }
}
@keyframes hk-bokeh-drift {
  0%, 100% { transform: translate3d(0, 0px, 0) scale(1); opacity: 0.55; }
  50% { transform: translate3d(6px, -14px, 0) scale(1.06); opacity: 0.90; }
}
@keyframes hk-dash-flow {
  from { stroke-dashoffset: 0; }
  to { stroke-dashoffset: -160; }
}
@keyframes hk-ring-pulse {
  0%, 100% { opacity: 0.88; }
  50% { opacity: 1.0; }
}
@keyframes hk-meteor-fly {
  0%, 82% { opacity: 0; transform: rotate(-22deg) translate3d(130px, 0, 0); }
  88% { opacity: 0.92; }
  94% { opacity: 0; transform: rotate(-22deg) translate3d(-240px, 0, 0); }
  100% { opacity: 0; transform: rotate(-22deg) translate3d(-240px, 0, 0); }
}

@media (prefers-reduced-motion: reduce) {
  #hakimi-theme-stage .hk-spin-cw-ultra,
  #hakimi-theme-stage .hk-spin-ccw-slow,
  #hakimi-theme-stage .hk-spin-cw-mid,
  #hakimi-theme-stage .hk-spin-ccw,
  #hakimi-theme-stage .hk-hero-unit,
  #hakimi-theme-stage .hk-hourglass,
  #hakimi-theme-stage .hk-hg-glow,
  #hakimi-theme-stage .hk-cat,
  #hakimi-theme-stage .hk-pendant-wrap,
  #hakimi-theme-stage .hk-lantern-glow,
  #hakimi-theme-stage .hk-twinkle,
  #hakimi-theme-stage .hk-planet-bob,
  #hakimi-theme-stage .hk-orbit-dash,
  #hakimi-theme-stage .hk-orbit-sway,
  #hakimi-theme-stage .hk-hero-aura,
  #hakimi-theme-stage .hk-bokeh,
  #hakimi-theme-stage .hk-meteor {
    animation: none !important;
  }
  #hakimi-theme-stage .hk-meteor { display: none !important; }
}

/* Keep ONLY the main app root layered above stage (NEVER touch position:fixed portals/lightboxes/dialogs!) */
html.hakimi-theme-on [data-hk-app-root="1"] {
  position: relative;
  z-index: 1;
}

/* Transparent main chat stage & fade masks */
html.hakimi-theme-on [data-hk-surface="stage"] {
  background: transparent !important;
  background-color: transparent !important;
}
html.hakimi-theme-on [data-hk-surface="fade"] {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

/* Top bars, tab bars, window controls: unified deep starry-indigo (zero harsh black!) */
html.hakimi-theme-on [data-hk-surface="chrome"] {
  background: rgba(18, 17, 42, 0.94) !important;
  background-color: rgba(18, 17, 42, 0.94) !important;
  border-color: rgba(186, 174, 240, 0.14) !important;
}
html.hakimi-theme-on [data-hk-surface="chrome-btn"] {
  background: transparent !important;
  background-color: transparent !important;
}
html.hakimi-theme-on [data-hk-surface="chrome-btn"]:hover {
  background: rgba(136, 132, 224, 0.24) !important;
}

/* Left sidebar & its sticky section headers / active row: zero harsh black! */
html.hakimi-theme-on [data-hk-surface="sidebar"] {
  background: linear-gradient(180deg, #13122b 0%, #171534 100%) !important;
  background-color: #14132e !important;
  border-right: 1px solid rgba(186, 174, 240, 0.16) !important;
}
html.hakimi-theme-on [data-hk-surface="sidebar-row"] {
  background: rgba(26, 24, 58, 0.56) !important;
  background-color: rgba(26, 24, 58, 0.56) !important;
}
html.hakimi-theme-on [data-hk-surface="sidebar-active"] {
  background: linear-gradient(90deg, rgba(108, 96, 212, 0.44), rgba(146, 108, 216, 0.28)) !important;
  background-color: rgba(104, 92, 206, 0.38) !important;
  border: 1px solid rgba(240, 216, 166, 0.52) !important;
  box-shadow: inset 3px 0 0 rgba(244, 220, 168, 0.85), 0 4px 14px rgba(10, 8, 30, 0.30) !important;
}

/* Right embedded webview/preview pane stays cleanly readable */
html.hakimi-theme-on [data-hk-surface="pane"] {
  background: rgba(17, 16, 40, 0.94) !important;
  background-color: rgba(17, 16, 40, 0.94) !important;
  border-color: rgba(186, 174, 240, 0.16) !important;
}

/* Elevated Composer Box: nebula-violet frosted glass + luminous champagne-gold border */
html.hakimi-theme-on [data-hk-surface="composer"] {
  background: linear-gradient(155deg, rgba(30, 28, 72, 0.86), rgba(20, 18, 50, 0.90)) !important;
  background-color: rgba(26, 24, 62, 0.88) !important;
  backdrop-filter: blur(16px) saturate(1.2);
  border: 1.5px solid rgba(236, 212, 162, 0.52) !important;
  outline: none !important;
  box-shadow:
    0 0 0 1px rgba(156, 148, 244, 0.24),
    0 10px 30px rgba(7, 6, 20, 0.54),
    inset 0 1px 0 rgba(244, 224, 186, 0.18) !important;
  transition: border-color 0.22s ease, box-shadow 0.22s ease;
}
html.hakimi-theme-on [data-hk-surface="composer"]:focus-within {
  border-color: rgba(244, 220, 168, 0.86) !important;
  box-shadow:
    0 0 0 1px rgba(244, 220, 168, 0.30),
    0 0 24px rgba(156, 148, 244, 0.28),
    0 10px 32px rgba(7, 6, 20, 0.60) !important;
}
html.hakimi-theme-on [data-hk-surface="composer"] > div {
  border-color: rgba(186, 174, 240, 0.18) !important;
}

/* Dark floating cards, popovers, queued messages, background-task popups -> starry violet glass */
html.hakimi-theme-on [data-hk-surface="card"] {
  background: rgba(24, 22, 56, 0.88) !important;
  background-color: rgba(24, 22, 56, 0.88) !important;
  border: 1px solid rgba(196, 184, 248, 0.26) !important;
  backdrop-filter: blur(14px) saturate(1.15);
  box-shadow: 0 8px 26px rgba(7, 6, 22, 0.50) !important;
}
html.hakimi-theme-on [data-hk-popover="1"] {
  background: rgba(24, 22, 56, 0.94) !important;
  background-color: rgba(24, 22, 56, 0.94) !important;
  border: 1px solid rgba(196, 184, 248, 0.26) !important;
  backdrop-filter: blur(14px) saturate(1.15);
  box-shadow: 0 8px 26px rgba(7, 6, 22, 0.50) !important;
}

/* User message bubble: starry violet-lavender glass */
html.hakimi-theme-on [data-hk-surface="bubble"] {
  background: rgba(46, 42, 98, 0.82) !important;
  background-color: rgba(46, 42, 98, 0.82) !important;
  border: 1px solid rgba(208, 196, 252, 0.36) !important;
  backdrop-filter: blur(10px);
}
html.hakimi-theme-on [data-hk-surface="chip"] {
  background: rgba(143, 139, 232, 0.14) !important;
  background-color: rgba(143, 139, 232, 0.14) !important;
  border-color: rgba(186, 174, 240, 0.22) !important;
}
html.hakimi-theme-on [data-hk-surface="composer-shell"] {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
  border-color: transparent !important;
  box-shadow: none !important;
}

/* Top-right toggle pill */
#hakimi-theme-toggle {
  position: fixed;
  top: 5px;
  right: 148px;
  z-index: 99999;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid rgba(236, 212, 162, 0.34);
  background: rgba(20, 18, 46, 0.68);
  color: rgba(244, 228, 198, 0.90);
  font-size: 11px;
  line-height: 1;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  cursor: pointer;
  opacity: 0.48;
  transition: opacity 0.2s ease, background 0.2s ease, border-color 0.2s ease;
  backdrop-filter: blur(8px);
  user-select: none;
  -webkit-app-region: no-drag;
}
#hakimi-theme-toggle:hover {
  opacity: 1;
  background: rgba(28, 25, 64, 0.94);
  border-color: rgba(244, 220, 168, 0.72);
}

/* Star-Orbit File Context Menu & Toast (always available regardless of theme toggle) */
#hakimi-file-ctxmenu {
  position: fixed;
  z-index: 2147483647;
  min-width: 224px;
  max-width: 340px;
  padding: 6px;
  border-radius: 10px;
  background: rgba(20, 18, 48, 0.96);
  border: 1px solid rgba(236, 212, 162, 0.44);
  box-shadow:
    0 12px 34px rgba(6, 5, 20, 0.68),
    0 0 0 1px rgba(143, 139, 232, 0.18),
    inset 0 1px 0 rgba(244, 224, 186, 0.14);
  backdrop-filter: blur(16px) saturate(1.2);
  color: #f2ecff;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 12.5px;
  user-select: none;
  display: none;
}
#hakimi-file-ctxmenu.open {
  display: block;
}
#hakimi-file-ctxmenu .hk-ctx-header {
  padding: 5px 9px 7px;
  margin-bottom: 4px;
  border-bottom: 1px solid rgba(186, 174, 240, 0.16);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11px;
  color: rgba(237, 213, 162, 0.88);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#hakimi-file-ctxmenu .hk-ctx-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: rgba(244, 240, 255, 0.94);
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
#hakimi-file-ctxmenu .hk-ctx-item:hover {
  background: rgba(132, 124, 228, 0.28);
  color: #fffaf0;
}
#hakimi-file-ctxmenu .hk-ctx-icon {
  width: 16px;
  text-align: center;
  opacity: 0.92;
  flex-shrink: 0;
}
#hakimi-file-toast {
  position: fixed;
  left: 50%;
  bottom: 26px;
  transform: translateX(-50%) translateY(8px);
  z-index: 2147483647;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(22, 20, 54, 0.94);
  border: 1px solid rgba(236, 212, 162, 0.48);
  box-shadow: 0 8px 24px rgba(6, 5, 20, 0.56);
  color: #f6ead2;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 12px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.18s ease, transform 0.18s ease;
}
#hakimi-file-toast.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* Light Mode: Daylight Star-Chart 2.0 (Pastel Watercolor & Lavender-Pearl Glassmorphism) */
html.hakimi-theme-on.hakimi-theme-light,
html.hakimi-theme-on.hakimi-theme-light body {
  background: #F8F6FC !important;
  background-color: #F8F6FC !important;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage {
  background:
    radial-gradient(circle at 86% 80%, rgba(232, 198, 248, 0.44) 0%, rgba(214, 206, 255, 0.18) 32%, transparent 62%),
    radial-gradient(circle at 12% 18%, rgba(216, 228, 255, 0.50) 0%, rgba(236, 226, 255, 0.18) 34%, transparent 62%),
    radial-gradient(circle at 14% 88%, rgba(252, 232, 222, 0.40) 0%, transparent 50%),
    linear-gradient(155deg, #F8F6FC 0%, #F2F4FE 52%, #FAF4FA 100%);
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-bg-canvas {
  opacity: 0;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-stars-canvas {
  opacity: 0.96;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-svg-bg {
  filter: brightness(0.76) saturate(1.18) hue-rotate(-6deg);
  opacity: 0.56;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-svg-frame {
  filter: none;
  opacity: 0.85;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-svg-frame rect {
  stroke: #9B75E5;
  stroke-opacity: 0.14;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-svg-frame polygon {
  fill: #CFA358;
  fill-opacity: 0.58;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-halo-back,
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-halo-front {
  filter: brightness(0.78) saturate(1.24);
  opacity: 0.66;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-hero-aura {
  opacity: 0.36;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-hg-glow {
  background: radial-gradient(circle, rgba(164, 152, 232, 0.16) 0%, rgba(196, 164, 102, 0.06) 48%, transparent 72%);
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-hg-thread {
  background: linear-gradient(180deg, rgba(188, 162, 232, 0.24), rgba(202, 162, 96, 0.56));
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-lantern-glow {
  background: radial-gradient(circle, rgba(235, 192, 108, 0.26) 0%, rgba(235, 192, 108, 0.08) 45%, transparent 72%);
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-bokeh-layer {
  opacity: 0.30;
  filter: brightness(0.84) saturate(1.22);
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-meteor {
  background: linear-gradient(90deg, transparent 0%, rgba(202, 162, 94, 0.52) 72%, rgba(155, 117, 229, 0.85) 100%);
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-ribbon {
  left: 1.0cqw;
  top: 5.4cqh;
  height: min(15.2cqh, 10.8cqw);
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-pendant-wrap {
  right: 1.4cqw;
  top: 5.0cqh;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-pendant {
  height: min(18.5cqh, 12.6cqw);
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-pendant-cord {
  background: linear-gradient(180deg, rgba(188, 162, 232, 0.28), rgba(202, 162, 96, 0.62));
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-hourglass-unit {
  left: 10.8cqw;
  top: 54cqh;
  width: min(17.5cqh, 12.2cqw);
  height: min(17.5cqh, 12.2cqw);
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-bl-group {
  left: 1.3cqw;
  bottom: 1.5cqh;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-cat {
  height: min(15.2cqh, 10.2cqw);
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-lantern {
  height: min(12.0cqh, 8.0cqw);
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-ribbon,
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-pendant,
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-hourglass,
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-cat,
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-lantern {
  filter: contrast(0.68) brightness(1.20) saturate(1.24) drop-shadow(0 6px 14px rgba(145, 122, 224, 0.16));
  opacity: 0.84;
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-hero {
  opacity: 0.95;
  filter: contrast(0.84) brightness(1.09) saturate(1.14) drop-shadow(0 8px 22px rgba(155, 117, 229, 0.24));
}
html.hakimi-theme-on.hakimi-theme-light #hakimi-theme-stage .hk-reading-veil {
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(250, 248, 255, 0.52) 14%,
    rgba(255, 255, 255, 0.78) 50%,
    rgba(250, 248, 255, 0.52) 86%,
    transparent 100%
  );
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="chrome"] {
  background: rgba(250, 248, 254, 0.88) !important;
  background-color: rgba(250, 248, 254, 0.88) !important;
  backdrop-filter: blur(16px);
  border-color: rgba(155, 117, 229, 0.14) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="chrome-btn"]:hover {
  background: rgba(155, 117, 229, 0.12) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="sidebar"] {
  background: linear-gradient(180deg, rgba(248, 246, 253, 0.95) 0%, rgba(242, 240, 252, 0.95) 100%) !important;
  background-color: rgba(246, 244, 252, 0.95) !important;
  border-right: 1px solid rgba(155, 117, 229, 0.16) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="sidebar-row"] {
  background: rgba(255, 255, 255, 0.58) !important;
  background-color: rgba(255, 255, 255, 0.58) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="sidebar-active"] {
  background: linear-gradient(90deg, rgba(155, 117, 229, 0.16), rgba(214, 178, 248, 0.09)) !important;
  background-color: rgba(155, 117, 229, 0.14) !important;
  border: 1px solid rgba(155, 117, 229, 0.28) !important;
  box-shadow: inset 3px 0 0 #9B75E5, 0 4px 14px rgba(155, 117, 229, 0.10) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="pane"] {
  background: rgba(250, 249, 254, 0.92) !important;
  background-color: rgba(250, 249, 254, 0.92) !important;
  border-color: rgba(155, 117, 229, 0.15) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="composer"] {
  background: linear-gradient(155deg, rgba(255, 255, 255, 0.91), rgba(248, 245, 255, 0.93)) !important;
  background-color: rgba(252, 250, 255, 0.92) !important;
  backdrop-filter: blur(20px) saturate(1.25);
  border: 1.5px solid rgba(176, 150, 236, 0.42) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.92),
    0 10px 32px rgba(132, 108, 212, 0.13),
    0 2px 8px rgba(132, 108, 212, 0.06) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="composer"]:focus-within {
  border-color: rgba(155, 117, 229, 0.78) !important;
  box-shadow:
    0 0 0 3px rgba(155, 117, 229, 0.14),
    0 12px 36px rgba(132, 108, 212, 0.18) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="composer"] > div {
  border-color: rgba(155, 117, 229, 0.14) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="card"] {
  background: rgba(255, 255, 255, 0.84) !important;
  background-color: rgba(255, 255, 255, 0.84) !important;
  backdrop-filter: blur(16px);
  border: 1px solid rgba(188, 168, 240, 0.26) !important;
  box-shadow: 0 6px 24px rgba(132, 108, 212, 0.09) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-popover="1"] {
  background: rgba(255, 255, 255, 0.92) !important;
  background-color: rgba(255, 255, 255, 0.92) !important;
  backdrop-filter: blur(16px);
  border: 1px solid rgba(188, 168, 240, 0.28) !important;
  box-shadow: 0 8px 26px rgba(132, 108, 212, 0.12) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="bubble"] {
  background: linear-gradient(135deg, rgba(240, 234, 255, 0.88), rgba(232, 238, 255, 0.86)) !important;
  background-color: rgba(238, 234, 255, 0.87) !important;
  border: 1px solid rgba(168, 146, 236, 0.34) !important;
}
html.hakimi-theme-on.hakimi-theme-light [data-hk-surface="chip"] {
  background: rgba(155, 117, 229, 0.09) !important;
  background-color: rgba(155, 117, 229, 0.09) !important;
  border-color: rgba(155, 117, 229, 0.20) !important;
}
html.hakimi-theme-light #hakimi-theme-toggle {
  background: rgba(255, 255, 255, 0.88);
  border-color: rgba(155, 117, 229, 0.34);
  color: #52338E;
  box-shadow: 0 2px 10px rgba(155, 117, 229, 0.12);
  opacity: 0.82;
}
html.hakimi-theme-light #hakimi-theme-toggle:hover {
  opacity: 1;
  background: rgba(248, 245, 255, 0.98);
  border-color: rgba(155, 117, 229, 0.68);
}
html.hakimi-theme-light #hakimi-file-ctxmenu {
  background: rgba(255, 255, 255, 0.96);
  border-color: rgba(155, 117, 229, 0.34);
  color: #1E1A29;
  box-shadow:
    0 12px 32px rgba(132, 108, 212, 0.18),
    0 0 0 1px rgba(155, 117, 229, 0.12);
}
html.hakimi-theme-light #hakimi-file-ctxmenu .hk-ctx-header {
  color: #6E4BB8;
  border-bottom-color: rgba(155, 117, 229, 0.14);
}
html.hakimi-theme-light #hakimi-file-ctxmenu .hk-ctx-item {
  color: #1E1A29;
}
html.hakimi-theme-light #hakimi-file-ctxmenu .hk-ctx-item:hover {
  background: rgba(155, 117, 229, 0.12);
  color: #151221;
}
html.hakimi-theme-light #hakimi-file-toast {
  background: rgba(255, 255, 255, 0.96);
  border-color: rgba(155, 117, 229, 0.34);
  color: #1E1A29;
  box-shadow: 0 8px 24px rgba(132, 108, 212, 0.16);
}

/* Cross-Theme Mismatch Guard (active only when user manually overrides host theme) */
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) {
  color-scheme: dark;
}
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-app-root="1"],
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-surface="sidebar"],
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-surface="chrome"],
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-surface="composer"],
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-surface="card"],
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-surface="bubble"],
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-surface="pane"] {
  --foreground: #eceaf6 !important;
  --muted-foreground: #9fa4b8 !important;
  --card-foreground: #eceaf6 !important;
  --popover-foreground: #eceaf6 !important;
  --secondary-foreground: #dcd9ea !important;
  --border: rgba(186, 174, 240, 0.20) !important;
  --input: rgba(186, 174, 240, 0.22) !important;
  color: #eceaf6 !important;
}
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-surface="card"],
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [role="menu"],
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [role="listbox"],
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-radix-popper-content-wrapper] > * {
  background: rgba(22, 20, 52, 0.96) !important;
  background-color: rgba(22, 20, 52, 0.96) !important;
  border-color: rgba(196, 184, 248, 0.26) !important;
}
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-ink="primary"] {
  color: #eceaf6 !important;
}
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-ink="muted"] {
  color: #9fa4b8 !important;
}
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-ink="border"] {
  border-color: rgba(186, 174, 240, 0.20) !important;
}
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-surface] input,
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-surface] textarea,
html.hakimi-theme-on.hakimi-host-mismatch:not(.hakimi-theme-light) [data-hk-surface] [contenteditable="true"] {
  color: #f2f0fa !important;
  caret-color: #f4dca8 !important;
}
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light {
  color-scheme: light;
}
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-app-root="1"],
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-surface="sidebar"],
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-surface="chrome"],
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-surface="composer"],
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-surface="card"],
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-surface="bubble"],
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-surface="pane"] {
  --foreground: #1e1a29 !important;
  --muted-foreground: #5b536b !important;
  --card-foreground: #1e1a29 !important;
  --popover-foreground: #1e1a29 !important;
  --secondary-foreground: #2e2940 !important;
  --border: rgba(155, 117, 229, 0.20) !important;
  --input: rgba(155, 117, 229, 0.22) !important;
  color: #1e1a29 !important;
}
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-surface="card"],
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [role="menu"],
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [role="listbox"],
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-radix-popper-content-wrapper] > * {
  background: rgba(255, 255, 255, 0.96) !important;
  background-color: rgba(255, 255, 255, 0.96) !important;
  border-color: rgba(155, 117, 229, 0.24) !important;
}
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-ink="primary"] {
  color: #1e1a29 !important;
}
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-ink="muted"] {
  color: #5b536b !important;
}
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-ink="border"] {
  border-color: rgba(155, 117, 229, 0.20) !important;
}
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-surface] input,
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-surface] textarea,
html.hakimi-theme-on.hakimi-host-mismatch.hakimi-theme-light [data-hk-surface] [contenteditable="true"] {
  color: #1e1a29 !important;
  caret-color: #9b75e5 !important;
}
"""


def build_inject_js(assets: dict) -> bytes:
    css = build_theme_css()
    chart_svg = build_celestial_chart_svg()
    astrolabe_svg = build_astrolabe_svg_inner()

    # Live twinkling accent stars layered cleanly over the 1:1 Xiaoke backdrop
    twinkle_stars = "".join([
        f'<polygon class="hk-twinkle" style="--dur:{dur}s;--delay:{dl}s" points="{_star_points(x, y, 4, r, r*0.28)}" fill="{col}"/>'
        for x, y, r, dur, dl, col in [
            (250, 118, 7.2, 4.2, 0.2, "#edd5a2"),
            (1065, 195, 7.6, 4.8, 1.4, "#f3e6c8"),
            (1310, 165, 6.2, 5.2, 0.7, "#e896dc"),
            (375, 735, 6.5, 4.6, 1.9, "#edd5a2"),
            (945, 815, 6.8, 5.4, 0.9, "#e896dc"),
            (1485, 310, 7.2, 4.4, 1.1, "#edd5a2"),
            (90, 415, 5.8, 5.0, 2.0, "#f3e6c8"),
        ]
    ])

    bg_svg_markup = (
        '<svg class="hk-svg-bg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">'
        f'{twinkle_stars}'
        f'{chart_svg}'
        '</svg>'
    )

    hg_ring_svg = (
        '<svg class="hk-hg-ring" viewBox="-140 -140 280 280">'
        '<g class="hk-spin-cw-mid">'
        '<circle cx="0" cy="0" r="118" fill="none" stroke="#edd5a2" stroke-opacity="0.48" stroke-width="1.2" stroke-dasharray="3.2 5.8"/>'
        '</g>'
        '<circle cx="0" cy="0" r="96" fill="none" stroke="#8f8be8" stroke-opacity="0.38" stroke-width="1.05"/>'
        f'<polygon class="hk-twinkle" style="--dur:4.0s;--delay:0.4s" points="{_star_points(0, 106, 4, 7.0, 1.9)}" fill="#edd5a2" fill-opacity="0.95"/>'
        f'<polygon class="hk-twinkle" style="--dur:4.2s;--delay:0.2s" points="{_star_points(-124, -34, 4, 6.2, 1.7)}" fill="#f3e6c8" fill-opacity="0.90"/>'
        f'<polygon class="hk-twinkle" style="--dur:5.0s;--delay:1.1s" points="{_star_points(118, 52, 4, 5.2, 1.4)}" fill="#f3e6c8" fill-opacity="0.86"/>'
        f'<polygon class="hk-twinkle" style="--dur:4.6s;--delay:1.8s" points="{_star_points(-82, 122, 4, 4.6, 1.3)}" fill="#edd5a2" fill-opacity="0.84"/>'
        f'<polygon class="hk-twinkle" style="--dur:5.4s;--delay:0.6s" points="{_star_points(102, -98, 4, 4.2, 1.2)}" fill="#e896dc" fill-opacity="0.84"/>'
        '</svg>'
    )

    # L4 Hero Back SVG (exact 714x828 cutout coordinate space -> 100% concentric lock at all aspect ratios!)
    # Includes Xiaoke's signature pink-violet radial aura right behind Hakimi's head!
    hero_back_svg = (
        '<svg class="hk-halo-back" viewBox="0 0 714 828" overflow="visible">'
        '<defs>'
        '  <radialGradient id="hk-hero-pink-glow" cx="50%" cy="50%" r="50%">'
        '    <stop offset="0%" stop-color="#e896dc" stop-opacity="0.52"/>'
        '    <stop offset="46%" stop-color="#e896dc" stop-opacity="0.22"/>'
        '    <stop offset="100%" stop-color="#100f25" stop-opacity="0"/>'
        '  </radialGradient>'
        '  <linearGradient id="hk-prism-orbit" x1="0%" y1="0%" x2="100%" y2="0%">'
        '    <stop offset="0%" stop-color="#96d8ee"/>'
        '    <stop offset="38%" stop-color="#8a8ee8"/>'
        '    <stop offset="72%" stop-color="#e492da"/>'
        '    <stop offset="100%" stop-color="#f2daa6"/>'
        '  </linearGradient>'
        '</defs>'
        '<circle class="hk-hero-aura" cx="380" cy="285" r="360" fill="url(#hk-hero-pink-glow)"/>'
        f'<g transform="translate(380, 285) scale(1.04)"><g class="hk-spin-ccw">{astrolabe_svg}</g></g>'
        '<g transform="translate(392, 470) rotate(-21)" class="hk-orbit-sway">'
        '  <path d="M -360 0 A 360 111 0 0 1 360 0" fill="none" stroke="url(#hk-prism-orbit)" stroke-opacity="0.68" stroke-width="3.2"/>'
        '  <path class="hk-orbit-dash" d="M -402 0 A 402 130 0 0 1 402 0" fill="none" stroke="url(#hk-prism-orbit)" stroke-opacity="0.52" stroke-width="1.9" stroke-dasharray="10 8"/>'
        '  <circle r="4.8" fill="#98e0f5" fill-opacity="0.92">'
        '    <animateMotion dur="14s" repeatCount="indefinite" path="M -360 0 A 360 111 0 0 1 360 0"/>'
        '  </circle>'
        '</g>'
        '</svg>'
    )

    hero_front_svg = (
        '<svg class="hk-halo-front" viewBox="0 0 714 828" overflow="visible">'
        '<defs>'
        '  <linearGradient id="hk-prism-front" x1="0%" y1="0%" x2="100%" y2="0%">'
        '    <stop offset="0%" stop-color="#96d8ee"/>'
        '    <stop offset="40%" stop-color="#9294ee"/>'
        '    <stop offset="72%" stop-color="#eb96de"/>'
        '    <stop offset="100%" stop-color="#f4dca8"/>'
        '  </linearGradient>'
        '</defs>'
        '<g transform="translate(392, 470) rotate(-21)" class="hk-orbit-sway">'
        '  <path d="M 360 0 A 360 111 0 0 1 -360 0" fill="none" stroke="url(#hk-prism-front)" stroke-opacity="0.95" stroke-width="3.4"/>'
        '  <path class="hk-orbit-dash" d="M 402 0 A 402 130 0 0 1 -402 0" fill="none" stroke="url(#hk-prism-front)" stroke-opacity="0.72" stroke-width="2.0" stroke-dasharray="10 8"/>'
        f'  <g><polygon points="{_star_points(0, 0, 4, 11.5, 3.0)}" fill="#fffaf0" fill-opacity="0.98"/>'
        '    <animateMotion dur="14s" repeatCount="indefinite" path="M 360 0 A 360 111 0 0 1 -360 0"/>'
        '  </g>'
        f'  <g><polygon points="{_star_points(0, 0, 4, 8.8, 2.3)}" fill="#f4dca8" fill-opacity="0.94"/>'
        '    <animateMotion dur="19s" begin="-6s" repeatCount="indefinite" path="M 402 0 A 402 130 0 0 1 -402 0"/>'
        '  </g>'
        '</g>'
        '</svg>'
    )

    bokeh_html = (
        '<div class="hk-bokeh-layer">'
        '  <div class="hk-bokeh" style="left:4.5cqw;top:40cqh;width:3.8cqh;height:3.8cqh;background:rgba(143,139,232,0.10);--dur:13s;--delay:0s"></div>'
        '  <div class="hk-bokeh" style="left:62cqw;top:6cqh;width:3.4cqh;height:3.4cqh;background:rgba(143,139,232,0.09);--dur:15s;--delay:2.2s"></div>'
        '  <div class="hk-bokeh" style="left:35cqw;top:92cqh;width:3.0cqh;height:3.0cqh;background:rgba(237,213,162,0.09);--dur:11s;--delay:1.1s"></div>'
        '  <div class="hk-bokeh" style="right:2.5cqw;top:49cqh;width:4.4cqh;height:4.4cqh;background:rgba(232,150,220,0.10);--dur:14s;--delay:3.4s"></div>'
        '  <div class="hk-bokeh" style="right:8cqw;bottom:6cqh;width:4.0cqh;height:4.0cqh;background:rgba(237,213,162,0.09);--dur:12.5s;--delay:0.7s"></div>'
        '</div>'
    )

    frame_svg_markup = (
        '<svg class="hk-svg-frame" xmlns="http://www.w3.org/2000/svg">'
        '<rect x="10" y="10" width="calc(100% - 20px)" height="calc(100% - 20px)" rx="6" fill="none" stroke="#ecd4a2" stroke-opacity="0.44" stroke-width="1.2"/>'
        '<rect x="16" y="16" width="calc(100% - 32px)" height="calc(100% - 32px)" rx="4" fill="none" stroke="#ecd4a2" stroke-opacity="0.22" stroke-width="1"/>'
        '<svg x="2" y="2" width="16" height="16" viewBox="0 0 16 16"><polygon points="8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6" fill="#edd5a2" fill-opacity="0.88"/></svg>'
        '<svg x="calc(100% - 18px)" y="2" width="16" height="16" viewBox="0 0 16 16"><polygon points="8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6" fill="#edd5a2" fill-opacity="0.88"/></svg>'
        '<svg x="2" y="calc(100% - 18px)" width="16" height="16" viewBox="0 0 16 16"><polygon points="8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6" fill="#edd5a2" fill-opacity="0.88"/></svg>'
        '<svg x="calc(100% - 18px)" y="calc(100% - 18px)" width="16" height="16" viewBox="0 0 16 16"><polygon points="8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6" fill="#edd5a2" fill-opacity="0.88"/></svg>'
        '</svg>'
    )

    hg_anchor_star_svg = (
        '<svg class="hk-hg-anchor-star" viewBox="0 0 16 16">'
        '<polygon points="8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6" fill="#edd5a2" fill-opacity="0.90"/>'
        '</svg>'
    )

    file_ctx_js = r"""
  let ipcRef = null;
  try { ipcRef = require('electron').ipcRenderer; } catch (_) {}

  function normalizeLocalPath(raw) {
    if (!raw || typeof raw !== 'string') return null;
    let s = raw.trim().replace(/^["'`(<\[{]+|["'`>\]})]+$/g, '');
    if (!s) return null;
    if (/^file:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        let p = decodeURIComponent(u.pathname || '');
        if (/^\/[A-Za-z]:\//.test(p)) p = p.slice(1);
        else if (u.host && /^[A-Za-z]:?$/.test(u.host)) p = u.host.replace(/:?$/, ':') + p;
        s = p;
      } catch (_) {
        s = s.replace(/^file:\/\/\/?/i, '');
        try { s = decodeURIComponent(s); } catch (__) {}
      }
    }
    // Strip hash (#L10-L20), query (?foo), and trailing :line[:col]
    s = s.split('#')[0].split('?')[0].replace(/:\d+(?::\d+)?$/, '').trim();
    if (/^[A-Za-z]:[\\/]/.test(s)) {
      return s.replace(/\//g, '\\').replace(/\\{2,}/g, '\\');
    }
    return null;
  }

  function extractPathFromString(text) {
    if (!text || typeof text !== 'string') return null;
    const t = text.trim();
    if (!t || t.length > 1024) return null;
    const direct = normalizeLocalPath(t);
    if (direct) return direct;
    const mUri = t.match(/file:\/\/\/[^\s"'<>|]+/i);
    if (mUri) {
      const p = normalizeLocalPath(mUri[0]);
      if (p) return p;
    }
    const mWin = t.match(/[A-Za-z]:[\\/][^\r\n"'<>|*?\t]+/);
    if (mWin) {
      const p = normalizeLocalPath(mWin[0].replace(/[.,;:!?)]+$/, ''));
      if (p) return p;
    }
    return null;
  }

  function extractPathFromTarget(target) {
    const attrs = ['href', 'data-path', 'data-filepath', 'data-file-path', 'data-uri', 'data-url', 'title', 'aria-label'];
    let cur = target;
    for (let depth = 0; depth < 7 && cur && cur !== document.body; depth++, cur = cur.parentElement) {
      if (cur.getAttribute) {
        for (const a of attrs) {
          const v = cur.getAttribute(a);
          const p = extractPathFromString(v);
          if (p) return p;
        }
      }
      // Best-effort inspect React props if accessible
      try {
        for (const k of Object.keys(cur)) {
          if (k.startsWith('__reactProps$')) {
            const props = cur[k];
            if (props && typeof props === 'object') {
              for (const pk of ['href', 'path', 'filePath', 'absolutePath', 'uri', 'url', 'title']) {
                const p = extractPathFromString(props[pk]);
                if (p) return p;
              }
            }
          }
        }
      } catch (_) {}
      // Inline code / chip / link text containing an explicit absolute path
      const tag = cur.tagName;
      if (tag === 'CODE' || tag === 'A' || tag === 'BUTTON' || tag === 'SPAN' || tag === 'MARK') {
        const txt = (cur.textContent || '').trim();
        if (txt.length >= 4 && txt.length <= 420 && (txt.includes(':\\') || txt.includes(':/') || /^file:\/\//i.test(txt))) {
          const p = extractPathFromString(txt);
          if (p) return p;
        }
      }
    }
    // Fallback: user selected an explicit path before right-clicking
    try {
      const sel = window.getSelection ? String(window.getSelection()).trim() : '';
      if (sel && sel.length >= 4 && sel.length <= 420) {
        const p = extractPathFromString(sel);
        if (p) return p;
      }
    } catch (_) {}
    return null;
  }

  function toFileUrl(winPath) {
    const norm = winPath.replace(/\\/g, '/').replace(/^\/+/, '');
    const parts = norm.split('/').map((seg, idx) => (idx === 0 && /^[A-Za-z]:$/.test(seg)) ? seg : encodeURIComponent(seg));
    return 'file:///' + parts.join('/');
  }

  let toastTimer = null;
  function showHkToast(msg) {
    let el = document.getElementById('hakimi-file-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'hakimi-file-toast';
      document.body.append(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  function setupFileContextMenu() {
    if (document.getElementById('hakimi-file-ctxmenu')) return;
    const menu = document.createElement('div');
    menu.id = 'hakimi-file-ctxmenu';
    menu.innerHTML =
      '<div class="hk-ctx-header"></div>' +
      '<button type="button" class="hk-ctx-item" data-act="reveal"><span class="hk-ctx-icon">📂</span><span>在资源管理器中显示</span></button>' +
      '<button type="button" class="hk-ctx-item" data-act="copy-path"><span class="hk-ctx-icon">📋</span><span>复制绝对路径</span></button>' +
      '<button type="button" class="hk-ctx-item" data-act="copy-name"><span class="hk-ctx-icon">📄</span><span>复制文件名</span></button>';
    document.body.append(menu);

    const headerEl = menu.querySelector('.hk-ctx-header');
    let currentPath = null;

    function closeMenu() {
      menu.classList.remove('open');
      currentPath = null;
    }

    menu.addEventListener('click', async (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('.hk-ctx-item') : null;
      if (!btn || !currentPath) return;
      const act = btn.getAttribute('data-act');
      const targetPath = currentPath;
      closeMenu();
      if (act === 'reveal') {
        if (ipcRef) {
          try {
            await ipcRef.invoke('shell:reveal-in-file-picker', toFileUrl(targetPath));
            showHkToast('✦ 已在资源管理器中打开');
          } catch (err) {
            console.warn('[hakimi-file-ctx] reveal failed:', err);
            showHkToast('打开文件夹失败，已尝试复制路径');
            await copyText(targetPath);
          }
        } else {
          await copyText(targetPath);
          showHkToast('✦ 已复制路径');
        }
      } else if (act === 'copy-path') {
        const ok = await copyText(targetPath);
        showHkToast(ok ? '✦ 已复制绝对路径' : '复制失败');
      } else if (act === 'copy-name') {
        const base = targetPath.split(/[\\/]/).filter(Boolean).pop() || targetPath;
        const ok = await copyText(base);
        showHkToast(ok ? '✦ 已复制文件名：' + base : '复制失败');
      }
    });

    document.addEventListener('contextmenu', (ev) => {
      if (menu.contains(ev.target)) return;
      const filePath = extractPathFromTarget(ev.target);
      if (!filePath) {
        closeMenu();
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      currentPath = filePath;
      const base = filePath.split(/[\\/]/).filter(Boolean).pop() || filePath;
      headerEl.textContent = base;
      headerEl.title = filePath;
      menu.classList.add('open');
      const mw = menu.offsetWidth || 236;
      const mh = menu.offsetHeight || 136;
      const x = Math.min(ev.clientX, Math.max(8, window.innerWidth - mw - 10));
      const y = Math.min(ev.clientY, Math.max(8, window.innerHeight - mh - 10));
      menu.style.left = x + 'px';
      menu.style.top = y + 'px';
    }, true);

    document.addEventListener('mousedown', (ev) => {
      if (menu.classList.contains('open') && !menu.contains(ev.target)) closeMenu();
    }, true);
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && menu.classList.contains('open')) closeMenu();
    }, true);
    window.addEventListener('blur', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
  }
"""

    js = f""";(() => {{
  if (window !== window.top || !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return;
  window.__hkNativeLightSupport = true;
  const STORAGE_MODE_KEY = 'hakimi_star_orbit_mode_v6';
  const STORAGE_KEY = 'hakimi_star_orbit_theme_v5';
  const CSS_TEXT = {json.dumps(css, ensure_ascii=False)};
  const ASSETS = {json.dumps(assets, ensure_ascii=False)};
  const BG_SVG = {json.dumps(bg_svg_markup, ensure_ascii=False)};
  const HG_RING_SVG = {json.dumps(hg_ring_svg, ensure_ascii=False)};
  const HG_ANCHOR_SVG = {json.dumps(hg_anchor_star_svg, ensure_ascii=False)};
  const HERO_BACK_SVG = {json.dumps(hero_back_svg, ensure_ascii=False)};
  const HERO_FRONT_SVG = {json.dumps(hero_front_svg, ensure_ascii=False)};
  const BOKEH_HTML = {json.dumps(bokeh_html, ensure_ascii=False)};
  const FRAME_SVG = {json.dumps(frame_svg_markup, ensure_ascii=False)};

  const SKIP_ROLES = new Set(['dialog','alertdialog','menu','menubar','listbox','tooltip','combobox']);
  const HK_OWN_IDS = new Set(['hakimi-theme-stage','hakimi-theme-toggle','hakimi-file-ctxmenu','hakimi-file-toast','hakimi-theme-probe-wrap']);
  let stageEl = null;
  let starsCanvasEl = null;
  let lastStarKey = '';
  let isLightMode = false;
  let hostIsLightMode = false;
  let lastHostSeen = null;
  let lastThemeSig = '';
  let modeSyncScheduled = false;
  const lastStageLayout = {{ left: -1, top: -1, width: -1, height: -1, rightOpenP: -1 }};
  const layoutAnchors = {{
    sidebarEl: null,
    topChromeEl: null,
    mainChatColEl: null,
    rightPanes: [],
    dynamicRightPanes: [],
    separators: [],
  }};
  let geoTrackToken = 0;
  let lastGeoEventTs = 0;

  function mulberry32(seed) {{
    let a = seed >>> 0;
    return function() {{
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }};
  }}

  function drawStar4(ctx, x, y, r, col, thin = 0.28) {{
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {{
      const ang = (Math.PI / 2) * Math.floor(k / 2) + (k % 2 ? Math.PI / 4 : 0) - Math.PI / 2;
      const rr = (k % 2 === 0) ? r : r * thin;
      const px = x + rr * Math.cos(ang);
      const py = y + rr * Math.sin(ang);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }}
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  }}

  // Native HiDPI DPR renderer for Xiaoke's trellis + stars + cat constellation + crescent (Dark Midnight / Daylight 2.0)
  function renderCrispStarfield(stageW, stageH) {{
    if (!starsCanvasEl || stageW < 10 || stageH < 10) return;
    const light = isLightMode;
    starsCanvasEl.setAttribute('data-hk-light-canvas', light ? '1' : '0');
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const key = stageW + 'x' + stageH + '@' + dpr + ':' + (light ? 'L2' : 'D');
    if (key === lastStarKey) return;
    lastStarKey = key;

    const pw = Math.round(stageW * dpr);
    const ph = Math.round(stageH * dpr);
    starsCanvasEl.width = pw;
    starsCanvasEl.height = ph;

    const ctx = starsCanvasEl.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);

    // Match SVG preserveAspectRatio="xMidYMid slice" (1600x1000 logical space -> exact native DPR pixels!)
    const W = 1600, H = 1000;
    const scale = Math.max(pw / W, ph / H);
    const offX = (pw - W * scale) * 0.5;
    const offY = (ph - H * scale) * 0.5;

    ctx.save();
    ctx.translate(offX, offY);
    ctx.scale(scale, scale);

    // 1. 45-deg diamond trellis on offscreen canvas + radial center erase
    const trCv = document.createElement('canvas');
    trCv.width = pw;
    trCv.height = ph;
    const tctx = trCv.getContext('2d');
    if (tctx) {{
      tctx.translate(offX, offY);
      tctx.scale(scale, scale);
      const step = 70;
      tctx.strokeStyle = light ? 'rgba(155, 117, 229, 0.055)' : 'rgba(143, 139, 232, 0.068)';
      tctx.lineWidth = 0.55 / Math.max(1, scale * 0.55);
      tctx.beginPath();
      for (let k = -H; k <= W + H; k += step) {{
        tctx.moveTo(k, 0); tctx.lineTo(k + H, H);
        tctx.moveTo(k, 0); tctx.lineTo(k - H, H);
      }}
      tctx.stroke();
      tctx.fillStyle = light ? 'rgba(182, 152, 238, 0.14)' : 'rgba(237, 213, 162, 0.13)';
      const dotR = light ? 1.1 : 1.15;
      for (let i = 0; i <= Math.floor(W / step) + 1; i++) {{
        for (let j = 0; j <= Math.floor(H / step) + 1; j++) {{
          for (const [ox, oy] of [[0, 0], [step / 2, step / 2]]) {{
            tctx.beginPath();
            tctx.arc(i * step + ox, j * step + oy, dotR, 0, Math.PI * 2);
            tctx.fill();
          }}
        }}
      }}
      // Radial center fade-out mask (clean prose zone)
      tctx.globalCompositeOperation = 'destination-out';
      const mg = light
        ? tctx.createRadialGradient(704, 470, 160, 704, 470, 650)
        : tctx.createRadialGradient(704, 470, 120, 704, 470, 590);
      mg.addColorStop(0, 'rgba(0,0,0,1)');
      mg.addColorStop(light ? 0.45 : 0.42, light ? 'rgba(0,0,0,0.90)' : 'rgba(0,0,0,0.88)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      tctx.fillStyle = mg;
      tctx.fillRect(-200, -200, W + 400, H + 400);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(trCv, 0, 0);
      ctx.restore();
    }}

    if (light) {{
      // 2. Daylight Star-Chart 2.0: zero dust particles — 14 clean perimeter pastel sparkles
      const randL = mulberry32(19);
      const starColsL = ['rgba(155, 117, 229, 0.58)', 'rgba(218, 134, 198, 0.54)', 'rgba(204, 158, 86, 0.58)'];
      let drawn = 0;
      for (let i = 0; i < 120 && drawn < 14; i++) {{
        const x = 44 + randL() * (W - 88);
        const y = 78 + randL() * (H - 130);
        const r = 3.6 + randL() * 3.8;
        const col = starColsL[Math.floor(randL() * starColsL.length)];
        if (x > 390 && x < 1210 && y > 90 && y < 880) continue;
        drawStar4(ctx, x, y, r, col, 0.28);
        drawn++;
      }}

      // 3. Lavender-indigo cat constellation positioned cleanly below header
      const ox = 195, oy = 188, csc = 0.88;
      const cat = [[0,60],[8,0],[45,38],[95,38],[132,0],[140,60],[125,110],[70,135],[15,110]].map(([x,y]) => [ox + x*csc, oy + y*csc]);
      ctx.strokeStyle = 'rgba(138, 120, 212, 0.40)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      cat.forEach(([x, y], idx) => idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
      ctx.closePath();
      ctx.stroke();
      for (const [x, y] of cat) drawStar4(ctx, x, y, 7.4, 'rgba(132, 112, 208, 0.72)', 0.28);
      drawStar4(ctx, ox + 48*csc, oy + 78*csc, 4.0, 'rgba(202, 156, 84, 0.76)', 0.28);
      drawStar4(ctx, ox + 92*csc, oy + 78*csc, 4.0, 'rgba(202, 156, 84, 0.76)', 0.28);

      // 4. Delicate champagne-gold crescent moon + twin sparkles below top toolbar
      const mc = document.createElement('canvas');
      mc.width = 120; mc.height = 120;
      const mctx = mc.getContext('2d');
      if (mctx) {{
        mctx.fillStyle = 'rgba(202, 162, 94, 0.62)';
        mctx.beginPath(); mctx.arc(60, 60, 21, 0, Math.PI * 2); mctx.fill();
        mctx.globalCompositeOperation = 'destination-out';
        mctx.beginPath(); mctx.arc(70, 50, 18, 0, Math.PI * 2); mctx.fill();
        ctx.drawImage(mc, 1150 - 60, 180 - 60);
      }}
      drawStar4(ctx, 1134, 154, 5.8, 'rgba(204, 158, 86, 0.68)', 0.28);
      drawStar4(ctx, 1168, 204, 3.8, 'rgba(218, 134, 198, 0.64)', 0.28);
    }} else {{
      // 2. Full 2,600 crisp Milky-Way stardust particles (exact Xiaoke L2 distribution!)
      const rand = mulberry32(7);
      const gauss = () => {{
        const u = Math.max(1e-7, rand()), v = rand();
        return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
      }};
      const ax = 90, ay = 70, bx = 1351, by = 503;
      const dist = Math.hypot(bx - ax, by - ay);
      const ux = (bx - ax) / dist, uy = (by - ay) / dist;
      const nx = -uy, ny = ux;
      const cols = [[243,230,200], [143,139,232], [237,213,162], [232,150,220]];
      const radii = [0.55, 0.65, 0.85, 1.05, 1.4];

      for (let i = 0; i < 2600; i++) {{
        const s = Math.pow(rand(), 0.8);
        const off = gauss() * 55 * (0.6 + 0.6 * Math.sin(s * Math.PI));
        const x = ax + ux * dist * s + nx * off;
        const y = ay + uy * dist * s + ny * off;
        if (x < 0 || x > W || y < 0 || y > H) continue;
        if (x > 430 && x < 1170 && y > 110 && y < 860 && rand() < 0.75) continue;
        const r = radii[Math.floor(rand() * radii.length)];
        const c = cols[Math.floor(rand() * cols.length)];
        const al = (60 + rand() * 140) / 255;
        ctx.fillStyle = `rgba(${{c[0]}},${{c[1]}},${{c[2]}},${{al.toFixed(3)}})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }}

      // 3. 260 scattered crisp micro-stars + 22 jewel-bright 4-point stars
      const sr = [0.65, 0.85, 1.15];
      for (let i = 0; i < 260; i++) {{
        const x = rand() * W, y = rand() * H;
        const r = sr[Math.floor(rand() * sr.length)];
        const al = (75 + rand() * 135) / 255;
        ctx.fillStyle = `rgba(243,230,200,${{al.toFixed(3)}})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }}
      const starCols = ['rgba(237,213,162,0.88)', 'rgba(243,230,200,0.88)', 'rgba(232,150,220,0.86)'];
      for (let i = 0; i < 22; i++) {{
        const x = 40 + rand() * (W - 80);
        const y = 40 + rand() * (H - 80);
        const r = 4.2 + rand() * 5.0;
        drawStar4(ctx, x, y, r, starCols[Math.floor(rand() * starCols.length)], 0.28);
      }}

      // 4. Crisp cat-head constellation (shifted cleanly left of prose!)
      const ox = 195, oy = 152, csc = 0.90;
      const cat = [[0,60],[8,0],[45,38],[95,38],[132,0],[140,60],[125,110],[70,135],[15,110]].map(([x,y]) => [ox + x*csc, oy + y*csc]);
      ctx.strokeStyle = 'rgba(243,230,200,0.47)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      cat.forEach(([x, y], idx) => idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
      ctx.closePath();
      ctx.stroke();
      for (const [x, y] of cat) drawStar4(ctx, x, y, 7.8, 'rgba(243,230,200,0.95)', 0.28);
      drawStar4(ctx, ox + 48*csc, oy + 78*csc, 4.2, 'rgba(237,213,162,0.92)', 0.28);
      drawStar4(ctx, ox + 92*csc, oy + 78*csc, 4.2, 'rgba(237,213,162,0.92)', 0.28);

      // 5. Crisp relocated crescent moon + twin companion stars
      const mc = document.createElement('canvas');
      mc.width = 120; mc.height = 120;
      const mctx = mc.getContext('2d');
      if (mctx) {{
        mctx.fillStyle = 'rgba(243,230,200,0.88)';
        mctx.beginPath(); mctx.arc(60, 60, 22, 0, Math.PI * 2); mctx.fill();
        mctx.globalCompositeOperation = 'destination-out';
        mctx.beginPath(); mctx.arc(70, 50, 19, 0, Math.PI * 2); mctx.fill();
        ctx.drawImage(mc, 1150 - 60, 150 - 60);
      }}
      drawStar4(ctx, 1134, 124, 6.2, 'rgba(237,213,162,0.92)', 0.28);
      drawStar4(ctx, 1168, 174, 4.0, 'rgba(232,150,220,0.88)', 0.28);
    }}

    ctx.restore();
  }}

  async function paintCutoutCanvas(canvas, asset) {{
    if (!canvas || !asset) return;
    canvas.width = asset.w;
    canvas.height = asset.h;
    try {{
      const bin = atob(asset.b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const bmp = await createImageBitmap(new Blob([bytes], {{ type: 'image/webp' }}));
      const ctx = canvas.getContext('2d');
      if (ctx) {{
        ctx.clearRect(0, 0, asset.w, asset.h);
        ctx.drawImage(bmp, 0, 0);
      }}
    }} catch (e) {{
      console.warn('[hakimi-theme] canvas paint failed:', e);
    }}
  }}

  function parseColorRgba(bgStr) {{
    if (!bgStr || bgStr === 'transparent' || bgStr === 'rgba(0, 0, 0, 0)') return null;
    const m = bgStr.match(/rgba?\\(\\s*([\\d.]+)[,\\s]+([\\d.]+)[,\\s]+([\\d.]+)(?:[,\\s/]+([\\d.]+%?))?\\s*\\)/i);
    if (m) {{
      let a = 1;
      if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      return {{ r: +m[1], g: +m[2], b: +m[3], a }};
    }}
    const ms = bgStr.match(/color\\(\\s*srgb\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)(?:\\s*\\/\\s*([\\d.]+%?))?\\s*\\)/i);
    if (ms) {{
      let a = 1;
      if (ms[4] !== undefined) a = ms[4].endsWith('%') ? parseFloat(ms[4]) / 100 : parseFloat(ms[4]);
      return {{ r: +ms[1] * 255, g: +ms[2] * 255, b: +ms[3] * 255, a }};
    }}
    return null;
  }}

  function colorLuminance(c) {{
    return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  }}

  function ensureBgProbe() {{
    if (!document.head) return null;
    let wrap = document.getElementById('hakimi-theme-probe-wrap');
    if (!wrap) {{
      wrap = document.createElement('span');
      wrap.id = 'hakimi-theme-probe-wrap';
      wrap.setAttribute('aria-hidden', 'true');
      wrap.style.cssText = 'display:none !important;position:fixed !important;pointer-events:none !important;color:rgb(13,27,41) !important;';
      const p = document.createElement('span');
      p.id = 'hakimi-theme-probe';
      wrap.append(p);
      document.head.append(wrap);
    }}
    return document.getElementById('hakimi-theme-probe');
  }}

  function getSavedMode() {{
    try {{
      const v = localStorage.getItem(STORAGE_MODE_KEY);
      if (v === 'auto' || v === 'dark' || v === 'light' || v === 'off') return v;
      if (localStorage.getItem(STORAGE_KEY) === '0') return 'off';
    }} catch (_) {{}}
    return 'auto';
  }}

  function saveMode(mode) {{
    try {{
      localStorage.setItem(STORAGE_MODE_KEY, mode);
      localStorage.setItem(STORAGE_KEY, mode === 'off' ? '0' : '1');
    }} catch (_) {{}}
  }}

  function detectHostLightMode() {{
    const root = document.documentElement;
    const rootStyle = root ? getComputedStyle(root) : null;
    const rawBgVar = rootStyle ? (rootStyle.getPropertyValue('--background') || '').trim() : '';
    if (rawBgVar && document.head) {{
      const probe = ensureBgProbe();
      if (probe) {{
        probe.style.color = '';
        probe.style.color = 'var(--background)';
        const resolved = getComputedStyle(probe).color;
        if (resolved && resolved !== 'rgb(13, 27, 41)') {{
          const c = parseColorRgba(resolved);
          if (c && c.a > 0.5) return colorLuminance(c) > 0.55;
        }}
      }}
    }}
    if (root) {{
      const dt = (root.getAttribute('data-theme') || root.getAttribute('data-color-scheme') || '').toLowerCase();
      if (dt.includes('light')) return true;
      if (dt.includes('dark')) return false;
      if (root.classList.contains('light')) return true;
      if (root.classList.contains('dark')) return false;
      const cs = rootStyle ? (rootStyle.colorScheme || '').trim().toLowerCase() : '';
      if (cs === 'light') return true;
      if (cs === 'dark') return false;
    }}
    if (document.body) {{
      const bodyCol = parseColorRgba(getComputedStyle(document.body).color);
      if (bodyCol && bodyCol.a > 0.5) return colorLuminance(bodyCol) < 0.45;
    }}
    return false;
  }}

  function updateToggleLabel(skinEnabled, skinIsLight) {{
    const btn = document.getElementById('hakimi-theme-toggle');
    if (!btn) return;
    const want = !skinEnabled ? '✧ 原版' : (skinIsLight ? '☀ 白昼星轨' : '✦ 暗夜星轨');
    if (btn.textContent !== want) btn.textContent = want;
    const tip = '点击循环切换：暗夜星轨 / 白昼星轨 / 原版（主界面切换深浅色时自动跟随）';
    if (btn.title !== tip) btn.title = tip;
  }}

  function syncThemeMode(clearSurfacesOnChange = true) {{
    const nextHost = detectHostLightMode();
    let mode = getSavedMode();
    if (lastHostSeen !== null && lastHostSeen !== nextHost && mode !== 'off') {{
      mode = 'auto';
      saveMode('auto');
    }}
    lastHostSeen = nextHost;
    hostIsLightMode = nextHost;

    const skinEnabled = mode !== 'off';
    const nextSkinLight = mode === 'auto' ? hostIsLightMode : (mode === 'light');
    const uiLight = skinEnabled ? nextSkinLight : hostIsLightMode;
    const mismatch = skinEnabled && (hostIsLightMode !== nextSkinLight);
    const sig = `${{skinEnabled ? 1 : 0}}:${{nextSkinLight ? 1 : 0}}:${{hostIsLightMode ? 1 : 0}}`;
    const changed = Boolean(lastThemeSig && lastThemeSig !== sig);
    lastThemeSig = sig;
    isLightMode = nextSkinLight;

    const root = document.documentElement;
    root.classList.toggle('hakimi-theme-on', skinEnabled);
    root.classList.toggle('hakimi-theme-light', uiLight);
    root.classList.toggle('hakimi-host-mismatch', mismatch);
    updateToggleLabel(skinEnabled, nextSkinLight);

    if (changed) {{
      if (clearSurfacesOnChange && document.body) {{
        document.body.querySelectorAll('[data-hk-ink]').forEach((el) => el.removeAttribute('data-hk-ink'));
        document.body.querySelectorAll('[data-hk-popover]').forEach((el) => el.removeAttribute('data-hk-popover'));
        document.body.querySelectorAll('[data-hk-surface]').forEach((el) => el.removeAttribute('data-hk-surface'));
      }}
      if (skinEnabled && stageEl) {{
        scanAndLayout();
        syncStageGeometry(true);
      }}
    }}
  }}

  function scheduleModeSync() {{
    if (modeSyncScheduled) return;
    modeSyncScheduled = true;
    const run = () => {{
      modeSyncScheduled = false;
      syncThemeMode(true);
    }};
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else setTimeout(run, 16);
  }}

  function parseThemeOpaqueBg(bgStr, light) {{
    const c = parseColorRgba(bgStr);
    if (!c || c.a <= 0.72) return false;
    if (light) {{
      const mx = Math.max(c.r, c.g, c.b);
      const mn = Math.min(c.r, c.g, c.b);
      return c.r > 205 && c.g > 205 && c.b > 205 && (mx - mn < 28);
    }}
    return c.r < 58 && c.g < 58 && c.b < 68 && (c.b - c.r < 14);
  }}

  function isThemeGradientFade(bgImg, light) {{
    if (!bgImg || bgImg === 'none' || !bgImg.includes('gradient')) return false;
    if (light) {{
      return /rgba?\\(\\s*2\\d\\d\\s*[,\\s]\\s*2\\d\\d\\s*[,\\s]\\s*2\\d\\d/.test(bgImg);
    }}
    return /rgb\\(\\s*[0-5]?\\d\\s*,\\s*[0-5]?\\d\\s*,\\s*[0-6]?\\d/.test(bgImg) ||
           /rgba\\(\\s*[0-5]?\\d\\s*,\\s*[0-5]?\\d\\s*,\\s*[0-6]?\\d/.test(bgImg);
  }}

  function isInsideOverlay(el) {{
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;
    let cur = el;
    while (cur && cur !== document.body) {{
      const role = cur.getAttribute && cur.getAttribute('role');
      if (role && (SKIP_ROLES.has(role) || role === 'dialog' || role === 'alertdialog')) {{
        if (role === 'dialog' || role === 'alertdialog') {{
          const dr = cur.getBoundingClientRect();
          if (dr.width >= vw * 0.45 && dr.height >= vh * 0.45) return false;
        }}
        return true;
      }}
      if (cur.getAttribute && cur.getAttribute('aria-modal') === 'true') {{
        const mr = cur.getBoundingClientRect();
        if (mr.width >= vw * 0.45 && mr.height >= vh * 0.45) return false;
        return true;
      }}
      if (cur.hasAttribute && (
        cur.hasAttribute('data-radix-popper-content-wrapper') ||
        cur.hasAttribute('data-radix-portal') ||
        cur.hasAttribute('data-floating-ui-portal')
      )) return true;
      if (cur.parentElement === document.body && !HK_OWN_IDS.has(cur.id)) {{
        if (cur.getAttribute('data-hk-surface') === 'pane' || isPanelLikeElement(cur)) {{
          cur = cur.parentElement;
          continue;
        }}
        const pos = getComputedStyle(cur).position;
        if (pos === 'fixed') {{
          const r = cur.getBoundingClientRect();
          if (r.height >= vh * 0.40 && r.left >= vw - 2) {{
            cur = cur.parentElement;
            continue;
          }}
          return true;
        }}
      }}
      cur = cur.parentElement;
    }}
    return false;
  }}

  function isFullscreenModal(el, vw, vh) {{
    let cur = el;
    while (cur && cur !== document.body) {{
      const role = cur.getAttribute && cur.getAttribute('role');
      if (role === 'dialog' || role === 'alertdialog' || (cur.getAttribute && cur.getAttribute('aria-modal') === 'true')) {{
        const r = cur.getBoundingClientRect();
        if (r.width >= vw * 0.45 && r.height >= vh * 0.45) return true;
      }}
      if (cur.parentElement === document.body && !HK_OWN_IDS.has(cur.id)) {{
        const st = getComputedStyle(cur);
        if (st.position === 'fixed') {{
          const r = cur.getBoundingClientRect();
          if (r.width >= vw * 0.5 && r.height >= vh * 0.5) return true;
        }}
      }}
      cur = cur.parentElement;
    }}
    return false;
  }}

  function fixMismatchInk(vw, vh) {{
    if (!document.body) return;
    const root = document.documentElement;
    const mismatch = root.classList.contains('hakimi-theme-on') && root.classList.contains('hakimi-host-mismatch');
    if (!mismatch) {{
      document.body.querySelectorAll('[data-hk-ink]').forEach((el) => el.removeAttribute('data-hk-ink'));
      return;
    }}
    const els = document.body.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,span,div,button,a,code,pre,strong,em,small,label,td,th,summary,blockquote,svg');
    for (let i = 0; i < els.length; i++) {{
      const el = els[i];
      if (HK_OWN_IDS.has(el.id) || (stageEl && stageEl.contains(el))) continue;
      if (el.hasAttribute('data-hk-ink')) continue;
      if (isFullscreenModal(el, vw, vh)) continue;
      const st = getComputedStyle(el);
      const c = parseColorRgba(st.color);
      if (!c || c.a <= 0.15) continue;
      const chroma = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
      if (chroma >= 38) continue;

      const bgSelf = parseColorRgba(st.backgroundColor);
      if (bgSelf && bgSelf.a > 0.5 && (Math.max(bgSelf.r, bgSelf.g, bgSelf.b) - Math.min(bgSelf.r, bgSelf.g, bgSelf.b) >= 38)) continue;
      const btnParent = el.closest ? el.closest('button, a, [role="button"]') : null;
      if (btnParent && btnParent !== el) {{
        const bpBg = parseColorRgba(getComputedStyle(btnParent).backgroundColor);
        if (bpBg && bpBg.a > 0.5 && (Math.max(bpBg.r, bpBg.g, bpBg.b) - Math.min(bpBg.r, bpBg.g, bpBg.b) >= 38)) continue;
      }}

      const lum = colorLuminance(c);
      if (!isLightMode && hostIsLightMode) {{
        if (lum < 0.54) el.setAttribute('data-hk-ink', lum < 0.28 ? 'primary' : 'muted');
      }} else if (isLightMode && !hostIsLightMode) {{
        if (lum > 0.52) el.setAttribute('data-hk-ink', lum > 0.78 ? 'primary' : 'muted');
      }}
    }}
  }}

  function markAppRoot(vw, vh) {{
    if (!document.body) return;
    const kids = document.body.children;
    for (let i = 0; i < kids.length; i++) {{
      const k = kids[i];
      if (HK_OWN_IDS.has(k.id)) continue;
      const role = k.getAttribute && k.getAttribute('role');
      const isPortal = (role && SKIP_ROLES.has(role)) ||
        k.getAttribute('aria-modal') === 'true' ||
        k.hasAttribute('data-radix-portal') ||
        k.hasAttribute('data-radix-popper-content-wrapper') ||
        k.hasAttribute('data-floating-ui-portal');
      const st = getComputedStyle(k);
      if (isPortal || st.position === 'fixed' || st.position === 'absolute') {{
        if (k.hasAttribute('data-hk-app-root')) k.removeAttribute('data-hk-app-root');
        continue;
      }}
      const r = k.getBoundingClientRect();
      if (k.id === 'root' || k.id === 'app' || (r.width >= vw * 0.7 && r.height >= vh * 0.7)) {{
        if (k.getAttribute('data-hk-app-root') !== '1') k.setAttribute('data-hk-app-root', '1');
      }}
    }}
  }}

  function elementClassName(el) {{
    if (!el) return '';
    if (typeof el.className === 'string') return el.className;
    return el.className && el.className.baseVal ? el.className.baseVal : '';
  }}

  function isPanelLikeElement(el) {{
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName === 'ASIDE') return true;
    if (el.hasAttribute('data-panel') || el.hasAttribute('data-panel-id')) return true;
    const surf = el.getAttribute('data-hk-surface');
    if (surf === 'pane' || surf === 'sidebar') return true;
    const cls = elementClassName(el);
    return /(?:^|[\\s_-])(sidebar|side-bar|pane|panel|drawer|inspector|subagent|right-rail|right-panel)(?:$|[\\s_-])/i.test(cls);
  }}

  function collectLayoutParents(el, maxDepth) {{
    const parents = [];
    let cur = el ? el.parentElement : null;
    let depth = 0;
    while (cur && cur !== document.body && cur !== document.documentElement && depth < maxDepth) {{
      if (!HK_OWN_IDS.has(cur.id) && !(stageEl && stageEl.contains(cur))) parents.push(cur);
      cur = cur.parentElement;
      depth++;
    }}
    return parents;
  }}

  function collectClipAncestors(el) {{
    const clips = [];
    let cur = el ? el.parentElement : null;
    let depth = 0;
    while (cur && cur !== document.body && cur !== document.documentElement && depth < 10) {{
      const st = getComputedStyle(cur);
      if (
        st.overflowX === 'hidden' || st.overflowX === 'clip' ||
        st.overflowY === 'hidden' || st.overflowY === 'clip'
      ) {{
        clips.push(cur);
      }}
      cur = cur.parentElement;
      depth++;
    }}
    return clips;
  }}

  function makeRightPaneEntry(el) {{
    return {{
      el,
      clipChain: collectClipAncestors(el),
      wrappers: collectLayoutParents(el, 2),
    }};
  }}

  function getPaneVisibleLeft(el, clipChain, vw) {{
    if (!el || !el.isConnected) return vw;
    const r = el.getBoundingClientRect();
    if (r.width < 0.5 || r.height < 0.5) return vw;
    let left = r.left;
    let right = r.right;
    let top = r.top;
    let bottom = r.bottom;
    if (clipChain) {{
      for (let i = 0; i < clipChain.length; i++) {{
        const clipEl = clipChain[i];
        if (!clipEl || !clipEl.isConnected) continue;
        const cr = clipEl.getBoundingClientRect();
        if (cr.width <= 0 || cr.height <= 0) return vw;
        if (cr.left > left) left = cr.left;
        if (cr.right < right) right = cr.right;
        if (cr.top > top) top = cr.top;
        if (cr.bottom < bottom) bottom = cr.bottom;
        if (right - left < 0.5 || bottom - top < 0.5) return vw;
      }}
    }}
    if (left >= vw - 0.5 || right <= 0) return vw;
    return left < 0 ? 0 : left;
  }}

  function resolveMainChatCol(sidebarRight, rightPaneLeft, vw, vh) {{
    const inputs = document.body ? document.body.querySelectorAll('textarea, [contenteditable="true"]') : [];
    let mainComp = null;
    let mainLeft = Infinity;
    for (let i = 0; i < inputs.length; i++) {{
      const inp = inputs[i];
      if (HK_OWN_IDS.has(inp.id) || (stageEl && stageEl.contains(inp))) continue;
      if (inp.classList && inp.classList.contains('xterm-helper-textarea')) continue;
      const ir = inp.getBoundingClientRect();
      if (ir.width < 30 || ir.height < 16) continue;
      if (ir.left < mainLeft) {{
        mainLeft = ir.left;
        mainComp = inp;
      }}
    }}
    if (!mainComp || !mainComp.isConnected) return null;
    const maxRight = rightPaneLeft < vw - 1 ? rightPaneLeft + 64 : vw;
    let cur = mainComp;
    let best = null;
    for (let depth = 0; depth < 8 && cur && cur !== document.body; depth++, cur = cur.parentElement) {{
      if (HK_OWN_IDS.has(cur.id) || (stageEl && stageEl.contains(cur))) break;
      const r = cur.getBoundingClientRect();
      if (r.width > vw * 0.9) break;
      if (r.height >= vh * 0.45 && r.width >= 240 && r.left >= sidebarRight - 24 && r.right <= maxRight + 64) {{
        best = cur;
      }}
    }}
    return best;
  }}

  const LAYOUT_TRANSITION_PROPS = new Set([
    'all', 'width', 'min-width', 'max-width', 'flex-basis', 'flex-grow', 'flex',
    'transform', 'left', 'right', 'margin-left', 'margin-right', 'grid-template-columns',
  ]);

  function hasLayoutTransition(st) {{
    if (!st) return false;
    const durRaw = st.transitionDuration || '';
    if (!durRaw || durRaw === '0s') return false;
    const durs = durRaw.split(',');
    const props = (st.transitionProperty || 'all').split(',');
    for (let i = 0; i < props.length; i++) {{
      const prop = (props[i] || '').trim().toLowerCase();
      if (!LAYOUT_TRANSITION_PROPS.has(prop)) continue;
      const rawDur = (durs[i % durs.length] || '').trim().toLowerCase();
      const num = parseFloat(rawDur);
      if (!Number.isFinite(num)) continue;
      const sec = rawDur.endsWith('ms') ? num / 1000 : num;
      if (sec > 0.02) return true;
    }}
    return false;
  }}

  function hasLayoutAnimation(st) {{
    if (!st) return false;
    const nameRaw = st.animationName || '';
    if (!nameRaw || nameRaw === 'none') return false;
    const durRaw = st.animationDuration || '';
    if (!durRaw || durRaw === '0s') return false;
    const durs = durRaw.split(',');
    for (let i = 0; i < durs.length; i++) {{
      const v = parseFloat(durs[i]);
      if (Number.isFinite(v) && v > 0.02) return true;
    }}
    return false;
  }}

  function hasLayoutMotion(st) {{
    return hasLayoutTransition(st) || hasLayoutAnimation(st);
  }}

  function computeRightOpenProgress(vw, rightPaneLeft) {{
    if (rightPaneLeft >= vw - 1) return 0;
    const openW = Math.max(0, vw - rightPaneLeft);
    const refW = Math.min(460, Math.max(260, vw * 0.22));
    return Math.round(Math.min(1, openW / refW) * 1000) / 1000;
  }}

  function isLargeLayoutMutationTarget(el, vh) {{
    if (!el || el.nodeType !== 1) return false;
    const r = el.getBoundingClientRect();
    if (r.height >= vh * 0.35 && r.width >= 80) return true;
    const vw = window.innerWidth || 1920;
    if (r.height >= vh * 0.35 && r.right >= vw - 40 && r.left >= vw * 0.25) return true;
    if (isPanelLikeElement(el) && r.height >= vh * 0.18) return true;
    if (r.height >= vh * 0.30 && r.width >= 40) {{
      let p = el.parentElement;
      for (let depth = 0; depth < 2 && p; depth++, p = p.parentElement) {{
        if (isPanelLikeElement(p)) return true;
      }}
    }}
    return false;
  }}

  function isLayoutSizedTransitionTarget(el, vh) {{
    if (!el || el.nodeType !== 1) return false;
    const r = el.getBoundingClientRect();
    if (r.height >= vh * 0.30 || r.width >= 120) return true;
    const vw = window.innerWidth || 1920;
    if (r.height >= vh * 0.35 && r.right >= vw - 40 && r.left >= vw * 0.25) return true;
    return isPanelLikeElement(el) && (r.height >= vh * 0.18 || r.width >= 160);
  }}

  function isRightPaneCandidate(el, vw, vh) {{
    if (!el || !el.isConnected) return false;
    const sb = layoutAnchors.sidebarEl;
    if (sb && (el === sb || sb.contains(el))) return false;
    const mc = layoutAnchors.mainChatColEl;
    if (mc && (el === mc || el.contains(mc))) return false;
    const surf = el.getAttribute('data-hk-surface');
    if (surf === 'stage' || surf === 'sidebar' || surf === 'chrome' || surf === 'composer' || surf === 'bubble' || surf === 'card') return false;
    const panelLike = isPanelLikeElement(el);
    if (!panelLike && el.querySelector && el.querySelector('[data-hk-surface="composer"], [data-hk-surface="bubble"], [data-hk-surface="card"], textarea:not(.xterm-helper-textarea)')) return false;
    const r = el.getBoundingClientRect();
    if (r.height < vh * 0.35) return false;
    const sbRight = (sb && sb.isConnected) ? Math.round(sb.getBoundingClientRect().right) : (lastStageLayout.left > 0 ? lastStageLayout.left : 0);
    const minRightLeft = Math.max(vw * 0.28, sbRight + 220);
    if (r.left < minRightLeft) return false;
    if (r.width < 80) {{
      return r.right >= vw - 40 && (panelLike || hasLayoutMotion(getComputedStyle(el)) || (el.parentElement && hasLayoutMotion(getComputedStyle(el.parentElement))));
    }}
    return panelLike || surf === 'pane' || Boolean(el.querySelector && el.querySelector('iframe, webview')) || (r.right >= vw - 24 && r.width <= vw * 0.62);
  }}

  function registerGeometryCandidate(el) {{
    if (!el || el.nodeType !== 1 || !document.documentElement.classList.contains('hakimi-theme-on') || !stageEl) return;
    if (HK_OWN_IDS.has(el.id) || stageEl.contains(el)) return;
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;
    if (!isRightPaneCandidate(el, vw, vh)) return;
    const list = layoutAnchors.dynamicRightPanes;
    for (let i = 0; i < list.length; i++) {{
      if (list[i].el === el) {{
        list[i].clipChain = collectClipAncestors(el);
        return;
      }}
    }}
    if (list.length >= 3) list.shift();
    list.push(makeRightPaneEntry(el));
  }}

  function discoverSlidingRightPaneFromChatCol(vw, vh) {{
    if (!document.documentElement.classList.contains('hakimi-theme-on') || !stageEl) return false;
    if (layoutAnchors.rightPanes.length > 0 || layoutAnchors.dynamicRightPanes.length > 0) return false;
    const sbEl = layoutAnchors.sidebarEl;
    const chatCol = layoutAnchors.mainChatColEl;
    if (!chatCol || !chatCol.isConnected || !chatCol.parentElement) return false;
    const seen = new Set();
    const candidates = [];
    const pushCand = (el) => {{
      if (!el || el.nodeType !== 1 || !el.isConnected || seen.has(el)) return;
      if (HK_OWN_IDS.has(el.id) || stageEl.contains(el)) return;
      if (sbEl && (el === sbEl || sbEl.contains(el))) return;
      if (el === chatCol || el.contains(chatCol)) return;
      seen.add(el);
      candidates.push(el);
    }};
    const kids = chatCol.parentElement.children;
    for (let i = 0; i < kids.length; i++) pushCand(kids[i]);
    if (chatCol.parentElement.parentElement && chatCol.parentElement.parentElement !== document.body) {{
      const gkids = chatCol.parentElement.parentElement.children;
      for (let i = 0; i < gkids.length; i++) pushCand(gkids[i]);
    }}
    let found = false;
    const sbRight = (sbEl && sbEl.isConnected) ? Math.round(sbEl.getBoundingClientRect().right) : (lastStageLayout.left > 0 ? lastStageLayout.left : 0);
    const minRightLeft = Math.max(vw * 0.25, sbRight + 220);
    for (let i = 0; i < candidates.length; i++) {{
      const c = candidates[i];
      const r = c.getBoundingClientRect();
      if (r.height >= vh * 0.35 && r.right >= vw - 40 && r.left >= minRightLeft) {{
        const list = layoutAnchors.dynamicRightPanes;
        if (!list.some((item) => item.el === c)) {{
          if (list.length >= 3) list.shift();
          list.push(makeRightPaneEntry(c));
        }}
        found = true;
      }}
    }}
    return found;
  }}

  function syncStageGeometry(runStarfield) {{
    if (!document.documentElement.classList.contains('hakimi-theme-on') || !stageEl) return false;
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;

    let stageLeft = 0;
    const sidebarEl = layoutAnchors.sidebarEl;
    if (sidebarEl && sidebarEl.isConnected) {{
      const sr = sidebarEl.getBoundingClientRect();
      if (sr.width >= 1 && sr.height >= 1) stageLeft = Math.max(0, Math.round(sr.right));
      else layoutAnchors.sidebarEl = null;
    }}

    let stageTop = 34;
    const topChromeEl = layoutAnchors.topChromeEl;
    if (topChromeEl && topChromeEl.isConnected) {{
      const tr = topChromeEl.getBoundingClientRect();
      if (tr.height >= 20 && tr.bottom <= 90) stageTop = Math.max(24, Math.round(tr.bottom));
    }}

    let rightPaneLeft = vw;
    const roots = layoutAnchors.rightPanes;
    for (let i = 0; i < roots.length; i++) {{
      const entry = roots[i];
      if (!entry || !entry.el || !entry.el.isConnected) continue;
      const left = getPaneVisibleLeft(entry.el, entry.clipChain, vw);
      if (left < rightPaneLeft) rightPaneLeft = left;
    }}
    const dynamicRoots = layoutAnchors.dynamicRightPanes;
    let dynWrite = 0;
    for (let i = 0; i < dynamicRoots.length; i++) {{
      const entry = dynamicRoots[i];
      if (!entry || !entry.el || !entry.el.isConnected) continue;
      dynamicRoots[dynWrite++] = entry;
      const left = getPaneVisibleLeft(entry.el, entry.clipChain, vw);
      if (left < rightPaneLeft) rightPaneLeft = left;
    }}
    dynamicRoots.length = dynWrite;

    const seps = layoutAnchors.separators;
    for (let i = 0; i < seps.length; i++) {{
      const sep = seps[i];
      if (!sep || !sep.isConnected) continue;
      const sr = sep.getBoundingClientRect();
      if (sr.width >= 1 && sr.width <= 20 && sr.height >= vh * 0.40 && sr.left < rightPaneLeft) {{
        rightPaneLeft = sr.left;
      }}
    }}
    rightPaneLeft = Math.min(vw, Math.max(0, Math.round(rightPaneLeft)));

    const stageW = Math.max(300, rightPaneLeft - stageLeft);
    const stageH = Math.max(300, vh - stageTop);
    const rightOpen = rightPaneLeft < vw - 1;
    const rightOpenP = computeRightOpenProgress(vw, rightPaneLeft);
    const changed = (
      stageLeft !== lastStageLayout.left ||
      stageTop !== lastStageLayout.top ||
      stageW !== lastStageLayout.width ||
      stageH !== lastStageLayout.height ||
      rightOpenP !== lastStageLayout.rightOpenP
    );
    if (changed) {{
      stageEl.style.left = stageLeft + 'px';
      stageEl.style.top = stageTop + 'px';
      stageEl.style.width = stageW + 'px';
      stageEl.style.height = stageH + 'px';
      stageEl.style.setProperty('--hk-right-open-p', String(rightOpenP));
      stageEl.setAttribute('data-hk-right-open', rightOpen ? '1' : '0');
      lastStageLayout.left = stageLeft;
      lastStageLayout.top = stageTop;
      lastStageLayout.width = stageW;
      lastStageLayout.height = stageH;
      lastStageLayout.rightOpenP = rightOpenP;
    }}
    if (runStarfield) renderCrispStarfield(stageW, stageH);
    return changed;
  }}

  function startGeometryTrack(durationMs) {{
    if (!document.documentElement.classList.contains('hakimi-theme-on') || !stageEl) return;
    if (typeof requestAnimationFrame !== 'function') {{
      syncStageGeometry(true);
      scheduleScan();
      return;
    }}
    const token = ++geoTrackToken;
    const startedAt = performance.now();
    const duration = Math.min(600, Math.max(120, Number(durationMs) || 520));
    const deadline = startedAt + duration;
    let stableFrames = 0;
    let lastKey = '';
    const step = () => {{
      if (token !== geoTrackToken) return;
      syncStageGeometry(false);
      const key = lastStageLayout.left + ':' + lastStageLayout.top + ':' + lastStageLayout.width + ':' + lastStageLayout.height + ':' + lastStageLayout.rightOpenP;
      if (key === lastKey) stableFrames++;
      else {{
        stableFrames = 0;
        lastKey = key;
      }}
      const now = performance.now();
      if (now >= deadline || (stableFrames >= 8 && now - startedAt >= 200)) {{
        syncStageGeometry(true);
        scheduleScan();
        return;
      }}
      requestAnimationFrame(step);
    }};
    requestAnimationFrame(step);
  }}

  let layoutRO = null;
  let roTargets = new Set();
  function syncLayoutObserver(targets) {{
    if (typeof ResizeObserver !== 'function') return;
    if (!layoutRO) {{
      layoutRO = new ResizeObserver((entries) => {{
        let dirty = false;
        for (let i = 0; i < entries.length; i++) {{
          const ent = entries[i];
          const target = ent.target;
          if (!target || !target.isConnected) continue;
          const rect = target.getBoundingClientRect();
          const w = Math.round(rect.width);
          const l = Math.round(rect.left);
          const prevW = target.__hkLastW;
          const prevL = target.__hkLastL;
          target.__hkLastW = w;
          target.__hkLastL = l;
          if (prevW !== undefined && (Math.abs(w - prevW) >= 1 || Math.abs(l - prevL) >= 1)) {{
            dirty = true;
          }}
        }}
        if (dirty) {{
          discoverSlidingRightPaneFromChatCol(window.innerWidth || 1920, window.innerHeight || 1080);
          syncStageGeometry(false);
          startGeometryTrack(520);
          scheduleScan();
        }}
      }});
    }}
    const nextSet = new Set(targets.filter(Boolean));
    roTargets.forEach((el) => {{
      if (!nextSet.has(el)) {{
        try {{ layoutRO.unobserve(el); }} catch (_) {{}}
      }}
    }});
    nextSet.forEach((el) => {{
      if (!roTargets.has(el)) {{
        const rect = el.getBoundingClientRect();
        el.__hkLastW = Math.round(rect.width);
        el.__hkLastL = Math.round(rect.left);
        try {{ layoutRO.observe(el); }} catch (_) {{}}
      }}
    }});
    roTargets = nextSet;
  }}

  function scanAndLayout() {{
    if (!document.documentElement.classList.contains('hakimi-theme-on') || !stageEl) return;
    const vw = window.innerWidth || 1920;
    const vh = window.innerHeight || 1080;
    markAppRoot(vw, vh);

    let sidebarRight = 0;
    let topChromeBottom = 34;
    let rightPaneLeft = vw;
    let sidebarEl = null;
    let topChromeEl = null;
    const rightPaneEls = [];
    const separatorEls = [];

    const mismatch = hostIsLightMode !== isLightMode;
    const nodes = document.body ? document.body.querySelectorAll('div, main, section, aside, nav, header, footer, article, button, form, code') : [];
    const maxSidebarWidth = Math.min(vw * 0.48, Math.max(540, vw * 0.45));
    for (let i = 0; i < nodes.length; i++) {{
      const el = nodes[i];
      if (HK_OWN_IDS.has(el.id) || stageEl.contains(el)) continue;
      if (isFullscreenModal(el, vw, vh)) {{
        if (el.hasAttribute('data-hk-surface')) el.removeAttribute('data-hk-surface');
        if (el.hasAttribute('data-hk-popover')) el.removeAttribute('data-hk-popover');
        continue;
      }}
      const rect = el.getBoundingClientRect();
      if (rect.width < 12 || rect.height < 8) continue;

      const curSurf = el.getAttribute('data-hk-surface');
      const st = getComputedStyle(el);

      if (
        rect.left <= 16 &&
        rect.width >= 160 &&
        rect.width <= maxSidebarWidth &&
        rect.height >= vh * 0.58 &&
        rect.right < vw - 140 &&
        !el.querySelector('[data-hk-surface="composer"], textarea:not(.xterm-helper-textarea)')
      ) {{
        const isSidebarLike = (curSurf === 'sidebar') || el.tagName === 'ASIDE' || el.tagName === 'NAV' || parseThemeOpaqueBg(st.backgroundColor, hostIsLightMode);
        if (isSidebarLike) {{
          if (curSurf !== 'sidebar') el.setAttribute('data-hk-surface', 'sidebar');
          sidebarRight = Math.max(sidebarRight, Math.round(rect.right));
          sidebarEl = el;
          continue;
        }}
      }}

      if (rect.top <= 4 && rect.left <= 30 && rect.width >= vw * 0.72 && rect.height >= 24 && rect.height <= 80) {{
        if (curSurf === 'chrome' || parseThemeOpaqueBg(st.backgroundColor, hostIsLightMode)) {{
          if (curSurf !== 'chrome') el.setAttribute('data-hk-surface', 'chrome');
          if (Math.round(rect.bottom) >= topChromeBottom) {{
            topChromeBottom = Math.round(rect.bottom);
            topChromeEl = el;
          }}
          continue;
        }}
      }}

      const minRightLeft = Math.max(vw * 0.25, sidebarRight + 220);
      if (
        curSurf !== 'stage' &&
        curSurf !== 'bubble' &&
        curSurf !== 'card' &&
        curSurf !== 'composer' &&
        curSurf !== 'composer-shell' &&
        curSurf !== 'sidebar' &&
        rect.left >= minRightLeft &&
        (sidebarRight === 0 || rect.left > sidebarRight + 40) &&
        rect.height >= vh * 0.45 &&
        rect.width >= 180 &&
        rect.width <= vw * 0.72 &&
        (el.querySelector('iframe, webview') || (rect.right >= vw - 24 && !el.querySelector('[data-hk-surface="composer"], textarea:not(.xterm-helper-textarea)') && (curSurf === 'pane' || el.tagName === 'ASIDE' || el.hasAttribute('data-panel') || el.hasAttribute('data-panel-id') || parseThemeOpaqueBg(st.backgroundColor, hostIsLightMode))))
      ) {{
        if (el.querySelector('iframe, webview') || hostIsLightMode || isLightMode) {{
          if (curSurf !== 'pane') el.setAttribute('data-hk-surface', 'pane');
        }}
        if (!rightPaneEls.some((p) => p === el || p.contains(el))) {{
          rightPaneEls.push(el);
        }}
        continue;
      }}

      if (isInsideOverlay(el)) {{
        const bgC = parseColorRgba(st.backgroundColor);
        const inPortal = Boolean(el.closest && el.closest('[data-radix-popper-content-wrapper], [data-radix-portal], [data-floating-ui-portal], [role="dialog"]'));
        const bgOpaque = parseThemeOpaqueBg(st.backgroundColor, hostIsLightMode) || Boolean(
          inPortal && bgC && bgC.a > 0.72 && Math.max(bgC.r, bgC.g, bgC.b) - Math.min(bgC.r, bgC.g, bgC.b) < 28
        );
        if (bgOpaque && rect.width >= 90 && rect.height >= 28) {{
          if (curSurf !== 'card') el.setAttribute('data-hk-surface', 'card');
          if (el.getAttribute('data-hk-popover') !== '1') el.setAttribute('data-hk-popover', '1');
        }}
        continue;
      }}

      if (rect.width >= vw * 0.18 && rect.height <= 160 && isThemeGradientFade(st.backgroundImage, hostIsLightMode)) {{
        if (curSurf !== 'fade') el.setAttribute('data-hk-surface', 'fade');
        continue;
      }}

      if (rect.top <= 72 && rect.height <= 46 && rect.width <= 180 && parseThemeOpaqueBg(st.backgroundColor, hostIsLightMode)) {{
        if (curSurf !== 'chrome-btn') el.setAttribute('data-hk-surface', 'chrome-btn');
        continue;
      }}

      if (mismatch && (el.tagName === 'CODE' || (rect.height <= 34 && rect.width <= 420 && parseFloat(st.borderRadius) >= 4))) {{
        const chipBg = parseColorRgba(st.backgroundColor);
        if (chipBg && chipBg.a > 0.04 && (Math.max(chipBg.r, chipBg.g, chipBg.b) - Math.min(chipBg.r, chipBg.g, chipBg.b) < 28)) {{
          const isHostTone = hostIsLightMode ? (colorLuminance(chipBg) > 0.55) : (colorLuminance(chipBg) < 0.45);
          if (isHostTone && curSurf !== 'chip' && curSurf !== 'bubble' && curSurf !== 'card' && curSurf !== 'composer') {{
            el.setAttribute('data-hk-surface', 'chip');
            continue;
          }}
        }}
      }}

      if (!parseThemeOpaqueBg(st.backgroundColor, hostIsLightMode)) continue;

      if (rect.top <= 90 && rect.height >= 22 && rect.height <= 64 && rect.width >= 160) {{
        if (curSurf !== 'chrome') el.setAttribute('data-hk-surface', 'chrome');
        continue;
      }}

      if (rect.height >= 32 && rect.height <= 260 && rect.width >= 44 && rect.width <= 960 && parseFloat(st.borderRadius) >= 8) {{
        if (!el.querySelector('textarea, [contenteditable="true"], iframe, webview')) {{
          if (rect.width <= 460 && parseFloat(st.borderRadius) >= 14 && rect.height <= 120) {{
            if (curSurf !== 'bubble') el.setAttribute('data-hk-surface', 'bubble');
          }} else {{
            if (curSurf !== 'card') el.setAttribute('data-hk-surface', 'card');
          }}
          continue;
        }}
      }}

      if (rect.height >= vh * 0.45 && rect.width >= 260) {{
        if (curSurf !== 'stage') el.setAttribute('data-hk-surface', 'stage');
      }}
    }}

    const inputs = document.body ? document.body.querySelectorAll('textarea, [contenteditable="true"]') : [];
    for (let i = 0; i < inputs.length; i++) {{
      let cur = inputs[i].parentElement;
      for (let depth = 0; depth < 6 && cur && cur !== document.body; depth++, cur = cur.parentElement) {{
        const cr = cur.getBoundingClientRect();
        const cst = getComputedStyle(cur);
        const hasBorder = parseFloat(cst.borderTopWidth) > 0 || parseFloat(cst.borderRadius) >= 10;
        if (hasBorder && cr.height >= 48 && cr.height <= 360 && cr.width >= 220 && cr.width <= 960 && cr.bottom > vh * 0.55) {{
          if (cur.getAttribute('data-hk-surface') !== 'composer') cur.setAttribute('data-hk-surface', 'composer');
          let sp = cur.parentElement;
          for (let d2 = 0; d2 < 3 && sp && sp !== document.body; d2++, sp = sp.parentElement) {{
            const pr = sp.getBoundingClientRect();
            if (Math.abs(pr.width - cr.width) <= 44 && Math.abs(pr.height - cr.height) <= 44) {{
              const pst = getComputedStyle(sp);
              const sBg = parseColorRgba(pst.backgroundColor);
              const hasBg = Boolean(sBg && sBg.a > 0.05) || Boolean(pst.backgroundImage && pst.backgroundImage !== 'none');
              const hasBd = parseFloat(pst.borderTopWidth) > 0 || (pst.boxShadow && pst.boxShadow !== 'none');
              if ((hasBg || hasBd) && sp.getAttribute('data-hk-surface') !== 'composer-shell') {{
                sp.setAttribute('data-hk-surface', 'composer-shell');
              }}
            }} else {{
              break;
            }}
          }}
          break;
        }}
      }}
    }}

    if (sidebarEl) {{
      const sNodes = sidebarEl.querySelectorAll('div, button, a, li, section, header');
      for (let i = 0; i < sNodes.length; i++) {{
        const se = sNodes[i];
        const sr = se.getBoundingClientRect();
        if (sr.height < 18 || sr.height > 72 || sr.width < 40) continue;
        const prev = se.getAttribute('data-hk-surface');
        if (prev === 'sidebar-active' || prev === 'sidebar-row') se.removeAttribute('data-hk-surface');
        const sst = getComputedStyle(se);
        const rad = parseFloat(sst.borderRadius) || 0;
        const hasBorder = parseFloat(sst.borderTopWidth) > 0 && sst.borderTopColor !== 'rgba(0, 0, 0, 0)';
        const bgC = parseColorRgba(sst.backgroundColor);
        const isNeutralBg = Boolean(bgC && bgC.a > 0.04 && Math.abs(bgC.b - bgC.r) < (hostIsLightMode ? 24 : 16));
        const isActiveHint = se.getAttribute('aria-selected') === 'true' || se.getAttribute('aria-current') === 'page' || (rad >= 6 && hasBorder && isNeutralBg);
        if (isActiveHint) {{
          se.setAttribute('data-hk-surface', 'sidebar-active');
        }} else if (parseThemeOpaqueBg(sst.backgroundColor, hostIsLightMode)) {{
          se.setAttribute('data-hk-surface', 'sidebar-row');
        }}
      }}
    }}

    const minSepLeft = Math.max(vw * 0.25, sidebarRight + 220);
    const sepNodes = document.body
      ? document.body.querySelectorAll('[data-panel-resize-handle-id], [role="separator"], [data-resize-handle], [class*="resize-handle" i], [class*="resizer" i]')
      : [];
    for (let i = 0; i < sepNodes.length; i++) {{
      const sep = sepNodes[i];
      if (HK_OWN_IDS.has(sep.id) || stageEl.contains(sep)) continue;
      const sr = sep.getBoundingClientRect();
      if (sr.left <= sidebarRight + 40) continue;
      if (sr.height >= vh * 0.40 && sr.width >= 1 && sr.width <= 20 && sr.left >= minSepLeft && sr.right < vw - 160) {{
        separatorEls.push(sep);
        rightPaneLeft = Math.min(rightPaneLeft, Math.round(sr.left));
      }}
    }}

    const rightPaneRoots = rightPaneEls
      .filter((el) => !rightPaneEls.some((other) => other !== el && other.contains(el)))
      .map((el) => makeRightPaneEntry(el));
    for (let i = 0; i < rightPaneRoots.length; i++) {{
      const left = getPaneVisibleLeft(rightPaneRoots[i].el, rightPaneRoots[i].clipChain, vw);
      if (left < rightPaneLeft) rightPaneLeft = left;
    }}

    layoutAnchors.sidebarEl = sidebarEl;
    layoutAnchors.topChromeEl = topChromeEl;
    layoutAnchors.mainChatColEl = resolveMainChatCol(sidebarRight, rightPaneLeft, vw, vh);
    layoutAnchors.rightPanes = rightPaneRoots;
    layoutAnchors.separators = separatorEls;

    const dyn = layoutAnchors.dynamicRightPanes;
    let dynWrite = 0;
    for (let i = 0; i < dyn.length; i++) {{
      const de = dyn[i];
      if (!de || !de.el || !de.el.isConnected) continue;
      if (sidebarRight > 0 && de.el.getBoundingClientRect().left <= sidebarRight + 40) continue;
      if (!isRightPaneCandidate(de.el, vw, vh)) continue;
      if (rightPaneRoots.some((r) => r.el === de.el)) continue;
      de.clipChain = collectClipAncestors(de.el);
      de.wrappers = collectLayoutParents(de.el, 2);
      dyn[dynWrite++] = de;
    }}
    dyn.length = dynWrite;

    const observedTargets = [sidebarEl, layoutAnchors.mainChatColEl, ...separatorEls];
    for (let i = 0; i < rightPaneRoots.length; i++) {{
      observedTargets.push(rightPaneRoots[i].el, ...rightPaneRoots[i].wrappers);
    }}
    for (let i = 0; i < dyn.length; i++) {{
      observedTargets.push(dyn[i].el, ...dyn[i].wrappers);
    }}
    fixMismatchInk(vw, vh);
    syncLayoutObserver(observedTargets);
    syncStageGeometry(true);
  }}

  let scanTimer = null;
  function scheduleScan() {{
    if (scanTimer) return;
    scanTimer = setTimeout(() => {{
      scanTimer = null;
      requestAnimationFrame(scanAndLayout);
    }}, 150);
  }}

  function cycleThemeMode() {{
    const curOn = document.documentElement.classList.contains('hakimi-theme-on');
    const nextMode = !curOn ? 'dark' : (!isLightMode ? 'light' : 'off');
    saveMode(nextMode);
    syncThemeMode(true);
    if (nextMode !== 'off') scheduleScan();
  }}

  function mount() {{
    if (document.getElementById('hakimi-theme-style')) return;
    const style = document.createElement('style');
    style.id = 'hakimi-theme-style';
    style.textContent = CSS_TEXT;
    document.head.append(style);

    stageEl = document.createElement('div');
    stageEl.id = 'hakimi-theme-stage';
    stageEl.innerHTML =
      '<canvas class="hk-bg-canvas" data-asset="backdrop"></canvas>' +
      '<canvas class="hk-stars-canvas"></canvas>' +
      BG_SVG +
      '<div class="hk-meteor"></div>' +
      '<div class="hk-props-layer">' +
      '  <canvas class="hk-prop hk-ribbon" data-asset="ribbon"></canvas>' +
      '  <div class="hk-pendant-wrap"><div class="hk-pendant-cord"></div><canvas class="hk-pendant" data-asset="pendant"></canvas></div>' +
      '  <div class="hk-hourglass-unit">' +
      '    <div class="hk-hg-thread"></div>' +
           HG_ANCHOR_SVG +
      '    <div class="hk-hg-glow"></div>' +
           HG_RING_SVG +
      '    <canvas class="hk-hourglass" data-asset="hourglass"></canvas>' +
      '  </div>' +
      '  <div class="hk-bl-group">' +
      '    <canvas class="hk-cat" data-asset="cat"></canvas>' +
      '    <div class="hk-lantern-wrap"><div class="hk-lantern-glow"></div><canvas class="hk-lantern" data-asset="lantern"></canvas></div>' +
      '  </div>' +
      '  <div class="hk-hero-unit">' +
           HERO_BACK_SVG +
      '    <canvas class="hk-hero" data-asset="hero"></canvas>' +
           HERO_FRONT_SVG +
      '  </div>' +
      '</div>' +
      BOKEH_HTML +
      '<div class="hk-reading-veil"></div>' +
      FRAME_SVG;
    document.body.prepend(stageEl);
    starsCanvasEl = stageEl.querySelector('.hk-stars-canvas');

    stageEl.querySelectorAll('canvas[data-asset]').forEach((cv) => {{
      const key = cv.getAttribute('data-asset');
      paintCutoutCanvas(cv, ASSETS[key]);
    }});

    const btn = document.createElement('button');
    btn.id = 'hakimi-theme-toggle';
    btn.type = 'button';
    btn.title = '点击循环切换：暗夜星轨 / 白昼星轨 / 原版（主界面切换深浅色时自动跟随）';
    btn.addEventListener('click', cycleThemeMode);
    document.body.append(btn);

    syncThemeMode(false);
    if (document.documentElement.classList.contains('hakimi-theme-on')) scheduleScan();
    setupFileContextMenu();

    if (document.documentElement) {{
      const rootMo = new MutationObserver(scheduleModeSync);
      rootMo.observe(document.documentElement, {{
        attributes: true,
        attributeFilter: ['style', 'class', 'data-theme', 'data-color-scheme'],
      }});
    }}
    try {{
      const mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)');
      if (mq && mq.addEventListener) mq.addEventListener('change', scheduleModeSync);
    }} catch (_) {{}}
    setTimeout(() => syncThemeMode(true), 250);
    setTimeout(() => syncThemeMode(true), 1200);

    const isOwnNode = (n) => Boolean(n && n.nodeType === 1 && (HK_OWN_IDS.has(n.id) || (stageEl && stageEl.contains(n))));
    const layoutMutationAttrs = new Set(['style', 'class', 'hidden', 'aria-expanded']);

    document.addEventListener('keydown', (ev) => {{
      if (!ev || ev.repeat || isOwnNode(ev.target)) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) {{
        startGeometryTrack(520);
        scheduleScan();
      }}
    }}, true);

    document.addEventListener('click', (ev) => {{
      if (ev.target && isOwnNode(ev.target)) return;
      startGeometryTrack(520);
      scheduleScan();
    }}, {{ passive: true, capture: true }});

    const handleLayoutTransition = (ev) => {{
      const target = ev.target;
      if (!target || target.nodeType !== 1 || isOwnNode(target)) return;
      const now = performance.now();
      if ((ev.type === 'transitionrun' || ev.type === 'animationstart') && now - lastGeoEventTs < 40) return;
      lastGeoEventTs = now;
      const vh = window.innerHeight || 1080;
      if (!isLayoutSizedTransitionTarget(target, vh)) return;
      registerGeometryCandidate(target);
      syncStageGeometry(false);
      startGeometryTrack(520);
    }};
    document.addEventListener('transitionrun', handleLayoutTransition, true);
    document.addEventListener('animationstart', handleLayoutTransition, true);
    document.addEventListener('transitionend', handleLayoutTransition, true);
    document.addEventListener('animationend', handleLayoutTransition, true);

    const mo = new MutationObserver((records) => {{
      let needScan = false;
      let layoutDirty = false;
      const vw = window.innerWidth || 1920;
      const vh = window.innerHeight || 1080;
      for (let i = 0; i < records.length; i++) {{
        const rec = records[i];
        if (isOwnNode(rec.target)) continue;
        if (rec.type === 'childList') {{
          let hasExternal = false;
          for (let j = 0; j < rec.addedNodes.length; j++) {{
            const added = rec.addedNodes[j];
            if (isOwnNode(added)) continue;
            hasExternal = true;
            if (added.nodeType === 1) {{
              if (isPanelLikeElement(added) || isRightPaneCandidate(added, vw, vh)) {{
                registerGeometryCandidate(added);
                layoutDirty = true;
              }} else if (added.parentElement && isRightPaneCandidate(added.parentElement, vw, vh)) {{
                registerGeometryCandidate(added.parentElement);
                layoutDirty = true;
              }}
            }}
          }}
          if (!hasExternal) {{
            for (let j = 0; j < rec.removedNodes.length; j++) {{
              const removed = rec.removedNodes[j];
              if (isOwnNode(removed)) continue;
              hasExternal = true;
              if (removed.nodeType === 1 && isPanelLikeElement(removed)) layoutDirty = true;
            }}
          }}
          if (hasExternal) needScan = true;
        }} else {{
          if (rec.target === document.body) scheduleModeSync();
          const attr = rec.attributeName;
          if (layoutMutationAttrs.has(attr) && !isLargeLayoutMutationTarget(rec.target, vh)) continue;
          needScan = true;
          if (isLargeLayoutMutationTarget(rec.target, vh) || isPanelLikeElement(rec.target)) {{
            registerGeometryCandidate(rec.target);
            layoutDirty = true;
          }}
        }}
      }}
      if (needScan) {{
        if (layoutDirty) {{
          syncStageGeometry(false);
          startGeometryTrack(520);
        }}
        scheduleScan();
      }}
    }});
    mo.observe(document.body, {{
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-selected', 'aria-current', 'aria-expanded', 'data-active', 'data-state', 'hidden', 'style', 'class'],
    }});
    window.addEventListener('resize', () => {{
      syncStageGeometry(false);
      startGeometryTrack(260);
      scheduleScan();
    }}, {{ passive: true }});
  }}

{file_ctx_js}

  if (document.body && document.head) mount();
  else document.addEventListener('DOMContentLoaded', mount, {{ once: true }});
}})();"""
    return js.encode("utf-8")


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _resolve_asar_candidate(raw: str | Path | None) -> Path | None:
    if not raw:
        return None
    p = Path(str(raw).strip().strip('"').strip("'"))
    if p.is_file() and p.name.lower() == "app.asar":
        return p
    if p.is_file() and p.suffix.lower() == ".exe":
        cand = p.parent / "resources" / "app.asar"
        if cand.is_file():
            return cand
    if p.is_dir():
        for sub in (p / "resources" / "app.asar", p / "app.asar"):
            if sub.is_file():
                return sub
    return None


def _find_asar_via_registry() -> list[Path]:
    found = []
    if os.name != "nt":
        return found
    try:
        import winreg
        roots = [
            (winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Uninstall"),
            (winreg.HKEY_LOCAL_MACHINE, r"Software\Microsoft\Windows\CurrentVersion\Uninstall"),
            (winreg.HKEY_LOCAL_MACHINE, r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
        ]
        for hive, subkey in roots:
            try:
                with winreg.OpenKey(hive, subkey) as key:
                    count = winreg.QueryInfoKey(key)[0]
                    for i in range(count):
                        try:
                            name = winreg.EnumKey(key, i)
                            with winreg.OpenKey(key, name) as sk:
                                try:
                                    disp, _ = winreg.QueryValueEx(sk, "DisplayName")
                                except OSError:
                                    disp = name
                                if "antigravity" not in str(disp).lower():
                                    continue
                                for val_name in ("InstallLocation", "DisplayIcon"):
                                    try:
                                        val, _ = winreg.QueryValueEx(sk, val_name)
                                        val_clean = str(val).split(",")[0].strip().strip('"')
                                        c = _resolve_asar_candidate(val_clean)
                                        if c and c not in found:
                                            found.append(c)
                                    except OSError:
                                        pass
                        except OSError:
                            continue
            except OSError:
                continue
    except Exception:
        pass
    return found


def find_asar(explicit: str | None = None) -> Path:
    if explicit:
        c = _resolve_asar_candidate(explicit)
        if c:
            return c
        raise FileNotFoundError(f"指定的路径下未找到 app.asar：{explicit}")

    env_path = os.environ.get("ANTIGRAVITY_ASAR")
    if env_path:
        c = _resolve_asar_candidate(env_path)
        if c:
            return c

    candidates = [
        Path(os.environ.get("LOCALAPPDATA", "")) / "Programs/antigravity/resources/app.asar",
        Path(os.environ.get("LOCALAPPDATA", "")) / "Programs/Antigravity/resources/app.asar",
        Path(os.environ.get("ProgramFiles", "")) / "Antigravity/resources/app.asar",
        Path(os.environ.get("ProgramFiles(x86)", "")) / "Antigravity/resources/app.asar",
        Path("/Applications/Antigravity.app/Contents/Resources/app.asar"),
    ]
    for p in candidates:
        if p and p.is_file():
            return p

    for p in _find_asar_via_registry():
        if p.is_file():
            return p

    raise FileNotFoundError(
        "未自动找到 Antigravity 的 resources/app.asar。\n"
        "请把 Antigravity.exe 或 resources\\app.asar 直接拖到 install.bat 上运行，\n"
        "或通过命令行传入路径：python hakimi_theme_patch.py install <Antigravity安装目录或app.asar路径>"
    )


def walk_entries(files: dict):
    for entry in files.values():
        if "files" in entry:
            yield from walk_entries(entry["files"])
        elif "offset" in entry:
            yield entry


def unpack_asar(archive: bytes):
    marker, header_size, padded, length = struct.unpack_from("<4I", archive)
    if marker != 4 or padded + 4 != header_size or not (16 + length <= 8 + header_size <= len(archive)):
        raise ValueError("无法识别 ASAR 文件头")
    tree = json.loads(archive[16 : 16 + length])
    return tree, archive[8 + header_size :]


def patch_preload(old: bytes, installing: bool, inject_js: bytes = b"") -> bytes:
    if BEGIN in old or END in old:
        if old.count(BEGIN) != 1 or old.count(END) != 1:
            raise ValueError("检测到不完整的旧皮肤补丁标记")
        left, _, tail = old.partition(BEGIN)
        _, match, right = tail.partition(END)
        if not match:
            raise ValueError("检测到不匹配的旧皮肤补丁标记")
        clean = left + right
    else:
        clean = old
    return (clean + BEGIN + inject_js + END) if installing else clean


def transform_asar(archive: bytes, action: str, inject_js: bytes = b"") -> bytes:
    tree, payload = unpack_asar(archive)
    files = tree["files"]

    def read_entry(entry):
        off = int(entry["offset"])
        return payload[off : off + entry["size"]]

    pkg = json.loads(read_entry(files["package.json"]))
    if pkg.get("name") != "antigravity":
        raise ValueError(f"目标 app.asar 不是 Antigravity（name={pkg.get('name')}）")

    pre = files["dist"]["files"]["preload.js"]
    orig_pre = read_entry(pre)
    has_sticker = STICKER_MARKER in orig_pre
    has_theme = (BEGIN in orig_pre and END in orig_pre)

    if action == "status":
        print(f"皮肤补丁状态: {'已安装' if has_theme else '未安装'}")
        print(f"表情包缩小补丁: {'已保留' if has_sticker else '未安装'}")
        return archive

    new_pre = patch_preload(orig_pre, installing=(action == "install"), inject_js=inject_js)
    if has_sticker and STICKER_MARKER not in new_pre:
        raise ValueError("安全检查失败：表情包补丁标记意外丢失，已中止！")
    if new_pre == orig_pre:
        return archive

    start = int(pre["offset"])
    stop = start + pre["size"]
    delta = len(new_pre) - (stop - start)
    new_payload = payload[:start] + new_pre + payload[stop:]

    for entry in walk_entries(files):
        e_start = int(entry["offset"])
        e_stop = e_start + entry["size"]
        if e_start >= stop:
            entry["offset"] = str(e_start + delta)
        elif e_start < stop and e_stop > start and entry is not pre:
            raise ValueError("ASAR 条目区间重叠")

    if "integrity" in pre:
        info = pre["integrity"]
        block = info["blockSize"]
        if info.get("algorithm") != "SHA256" or block <= 0:
            raise ValueError("未知的 ASAR integrity 算法")
        info["hash"] = sha256_hex(new_pre)
        info["blocks"] = [sha256_hex(new_pre[i : i + block]) for i in range(0, len(new_pre), block)]
    pre["size"] = len(new_pre)

    header = json.dumps(tree, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    pad = (len(header) + 3) & ~3
    return struct.pack("<4I", 4, pad + 8, pad + 4, len(header)) + header + bytes(pad - len(header)) + new_payload


def main():
    action = sys.argv[1].lower() if len(sys.argv) > 1 else "install"
    explicit = sys.argv[2] if len(sys.argv) > 2 else None
    if action not in ("install", "uninstall", "status", "dry-run"):
        explicit = sys.argv[1]
        action = "install"

    target = find_asar(explicit)
    print(f"目标客户端：{target}")
    before = target.read_bytes()

    if action == "status":
        transform_asar(before, "status")
        return

    inject_js = b""
    if action in ("install", "dry-run"):
        assets = load_assets()
        inject_js = build_inject_js(assets)
        print(f"星轨动态皮肤注入包已就绪：{len(inject_js) / 1024:.1f} KB")

    if action == "dry-run":
        installed = transform_asar(before, "install", inject_js=inject_js)
        reinstalled = transform_asar(installed, "install", inject_js=inject_js)
        assert reinstalled == installed, "重复安装非幂等！"
        restored = transform_asar(installed, "uninstall")
        orig_clean = transform_asar(before, "uninstall")
        assert restored == orig_clean, "卸载后未能逐字节还原干净 app.asar！"
        print("DRY-RUN 全部校验通过：")
        print(f"  - 安装后总体积: {len(installed) / 1024:.1f} KB")
        print("  - 幂等性校验: PASS")
        print("  - 已有补丁保留: PASS")
        print("  - 卸载 100% 逐字节无损还原: PASS")
        return

    after = transform_asar(before, action, inject_js=inject_js)
    if before == after:
        print("已是目标状态，无需重复写入。")
        return

    backup = target.with_suffix(".asar.hakimi-bak")
    if action == "install" and (not backup.exists() or (BEGIN not in before and STICKER_MARKER not in before)):
        backup.write_bytes(before)
        print(f"已自动备份当前版本原版到：{backup}")

    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as f:
        tmp = Path(f.name)
    try:
        tmp.write_bytes(after)
        if tmp.read_bytes() != after or transform_asar(after, action, inject_js=inject_js) != after:
            raise ValueError("写入校验失败，已中止")
        os.replace(tmp, target)
    finally:
        tmp.unlink(missing_ok=True)

    if action == "install":
        print("✨ 哈基米星轨动态皮肤安装完成！重新打开 Antigravity 即可生效。")
    else:
        print("✨ 已 100% 无损卸载皮肤！重新打开 Antigravity 即可恢复原版。")


if __name__ == "__main__":
    try:
        main()
    except PermissionError as e:
        sys.exit(f"写入失败（文件被占用）：请先完全退出 Antigravity（含右下角托盘图标）后再运行！\n详情：{e}")
    except Exception as e:
        sys.exit(f"操作未执行：{e}")
