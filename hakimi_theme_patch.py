"""Hakimi Star-Orbit Dynamic Theme v1.2 (Crystal Frosted Glass) for Google Antigravity Desktop.

Zero third-party dependencies required (Python 3.10+ standard library only).
Based on qq13113013831-web/antigravity-hakimi-theme (MIT) with externalized
`hakimi_skin.css` and `hakimi_skin.js` (5-layer Crystal Frosted Glass, clarity
control, subagent split-pane support, compact Radix/Overview popovers, and
built-in sidebar browser omnibox dual-layer URL fix).

Commands:
    python hakimi_theme_patch.py install [path]
    python hakimi_theme_patch.py uninstall [path]
    python hakimi_theme_patch.py status [path]
    python hakimi_theme_patch.py dry-run [path]
    python hakimi_theme_patch.py stage [src_path] [dst_path]
"""
from __future__ import annotations

import base64
import hashlib
import io
import json
import math
import os
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

BEGIN_TAG = b"// === HAKIMI_THEME_SKIN_START ==="
END_TAG = b"// === HAKIMI_THEME_SKIN_END ==="
BEGIN = b"\n" + BEGIN_TAG + b"\n"
END = b"\n" + END_TAG + b"\n"
STICKER_MARKER = b"HAKIMI_MEME_STICKER_CSS_START"

SCRIPT_DIR = Path(__file__).resolve().parent
ASSETS_DIR = SCRIPT_DIR / "assets"
CSS_SOURCE = SCRIPT_DIR / "hakimi_skin.css"
JS_SOURCE = SCRIPT_DIR / "hakimi_skin.js"
DEFAULT_STAGED = SCRIPT_DIR / "app.asar.v12.staged"


def load_assets() -> dict:
    """Load pre-encoded WebP assets from ./assets (zero third-party dependencies).
    If a user places a custom <key>.png (e.g. assets/hero.png) and Pillow is installed,
    it will automatically encode the custom PNG to lossless/high-quality WebP.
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
    """Fine copperplate celestial chart at (704, 460), R=290."""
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
    """Live architectural astrolabe halo centered at (0,0), radius ~310."""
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


def build_inject_js(assets: dict) -> bytes:
    if not CSS_SOURCE.is_file():
        raise FileNotFoundError(f"缺少样式文件：{CSS_SOURCE}")
    if not JS_SOURCE.is_file():
        raise FileNotFoundError(f"缺少脚本文件：{JS_SOURCE}")

    css_text = CSS_SOURCE.read_text(encoding="utf-8")
    js_template = JS_SOURCE.read_text(encoding="utf-8")

    chart_svg = build_celestial_chart_svg()
    astrolabe_svg = build_astrolabe_svg_inner()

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
        f"{twinkle_stars}"
        f"{chart_svg}"
        "</svg>"
    )

    hg_ring_svg = (
        '<svg class="hk-hg-ring" viewBox="-140 -140 280 280">'
        '<g class="hk-spin-cw-mid">'
        '<circle cx="0" cy="0" r="118" fill="none" stroke="#edd5a2" stroke-opacity="0.48" stroke-width="1.2" stroke-dasharray="3.2 5.8"/>'
        "</g>"
        '<circle cx="0" cy="0" r="96" fill="none" stroke="#8f8be8" stroke-opacity="0.38" stroke-width="1.05"/>'
        f'<polygon class="hk-twinkle" style="--dur:4.0s;--delay:0.4s" points="{_star_points(0, 106, 4, 7.0, 1.9)}" fill="#edd5a2" fill-opacity="0.95"/>'
        f'<polygon class="hk-twinkle" style="--dur:4.2s;--delay:0.2s" points="{_star_points(-124, -34, 4, 6.2, 1.7)}" fill="#f3e6c8" fill-opacity="0.90"/>'
        f'<polygon class="hk-twinkle" style="--dur:5.0s;--delay:1.1s" points="{_star_points(118, 52, 4, 5.2, 1.4)}" fill="#f3e6c8" fill-opacity="0.86"/>'
        f'<polygon class="hk-twinkle" style="--dur:4.6s;--delay:1.8s" points="{_star_points(-82, 122, 4, 4.6, 1.3)}" fill="#edd5a2" fill-opacity="0.84"/>'
        f'<polygon class="hk-twinkle" style="--dur:5.4s;--delay:0.6s" points="{_star_points(102, -98, 4, 4.2, 1.2)}" fill="#e896dc" fill-opacity="0.84"/>'
        "</svg>"
    )

    hero_back_svg = (
        '<svg class="hk-halo-back" viewBox="0 0 714 828" overflow="visible">'
        "<defs>"
        '  <radialGradient id="hk-hero-pink-glow" cx="50%" cy="50%" r="50%">'
        '    <stop offset="0%" stop-color="#e896dc" stop-opacity="0.52"/>'
        '    <stop offset="46%" stop-color="#e896dc" stop-opacity="0.22"/>'
        '    <stop offset="100%" stop-color="#100f25" stop-opacity="0"/>'
        "  </radialGradient>"
        '  <linearGradient id="hk-prism-orbit" x1="0%" y1="0%" x2="100%" y2="0%">'
        '    <stop offset="0%" stop-color="#96d8ee"/>'
        '    <stop offset="38%" stop-color="#8a8ee8"/>'
        '    <stop offset="72%" stop-color="#e492da"/>'
        '    <stop offset="100%" stop-color="#f2daa6"/>'
        "  </linearGradient>"
        "</defs>"
        '<circle class="hk-hero-aura" cx="380" cy="285" r="360" fill="url(#hk-hero-pink-glow)"/>'
        f'<g transform="translate(380, 285) scale(1.04)"><g class="hk-spin-ccw">{astrolabe_svg}</g></g>'
        '<g transform="translate(392, 470) rotate(-21)" class="hk-orbit-sway">'
        '  <path d="M -360 0 A 360 111 0 0 1 360 0" fill="none" stroke="url(#hk-prism-orbit)" stroke-opacity="0.68" stroke-width="3.2"/>'
        '  <path class="hk-orbit-dash" d="M -402 0 A 402 130 0 0 1 402 0" fill="none" stroke="url(#hk-prism-orbit)" stroke-opacity="0.52" stroke-width="1.9" stroke-dasharray="10 8"/>'
        '  <circle r="4.8" fill="#98e0f5" fill-opacity="0.92">'
        '    <animateMotion dur="14s" repeatCount="indefinite" path="M -360 0 A 360 111 0 0 1 360 0"/>'
        "  </circle>"
        "</g>"
        "</svg>"
    )

    hero_front_svg = (
        '<svg class="hk-halo-front" viewBox="0 0 714 828" overflow="visible">'
        "<defs>"
        '  <linearGradient id="hk-prism-front" x1="0%" y1="0%" x2="100%" y2="0%">'
        '    <stop offset="0%" stop-color="#96d8ee"/>'
        '    <stop offset="40%" stop-color="#9294ee"/>'
        '    <stop offset="72%" stop-color="#eb96de"/>'
        '    <stop offset="100%" stop-color="#f4dca8"/>'
        "  </linearGradient>"
        "</defs>"
        '<g transform="translate(392, 470) rotate(-21)" class="hk-orbit-sway">'
        '  <path d="M 360 0 A 360 111 0 0 1 -360 0" fill="none" stroke="url(#hk-prism-front)" stroke-opacity="0.95" stroke-width="3.4"/>'
        '  <path class="hk-orbit-dash" d="M 402 0 A 402 130 0 0 1 -402 0" fill="none" stroke="url(#hk-prism-front)" stroke-opacity="0.72" stroke-width="2.0" stroke-dasharray="10 8"/>'
        f'  <g><polygon points="{_star_points(0, 0, 4, 11.5, 3.0)}" fill="#fffaf0" fill-opacity="0.98"/>'
        '    <animateMotion dur="14s" repeatCount="indefinite" path="M 360 0 A 360 111 0 0 1 -360 0"/>'
        "  </g>"
        f'  <g><polygon points="{_star_points(0, 0, 4, 8.8, 2.3)}" fill="#f4dca8" fill-opacity="0.94"/>'
        '    <animateMotion dur="19s" begin="-6s" repeatCount="indefinite" path="M 402 0 A 402 130 0 0 1 -402 0"/>'
        "  </g>"
        "</g>"
        "</svg>"
    )

    bokeh_html = (
        '<div class="hk-bokeh-layer">'
        '  <div class="hk-bokeh" style="left:4.5cqw;top:40cqh;width:3.8cqh;height:3.8cqh;background:rgba(143,139,232,0.10);--dur:13s;--delay:0s"></div>'
        '  <div class="hk-bokeh" style="left:62cqw;top:6cqh;width:3.4cqh;height:3.4cqh;background:rgba(143,139,232,0.09);--dur:15s;--delay:2.2s"></div>'
        '  <div class="hk-bokeh" style="left:35cqw;top:92cqh;width:3.0cqh;height:3.0cqh;background:rgba(237,213,162,0.09);--dur:11s;--delay:1.1s"></div>'
        '  <div class="hk-bokeh" style="right:2.5cqw;top:49cqh;width:4.4cqh;height:4.4cqh;background:rgba(232,150,220,0.10);--dur:14s;--delay:3.4s"></div>'
        '  <div class="hk-bokeh" style="right:8cqw;bottom:6cqh;width:4.0cqh;height:4.0cqh;background:rgba(237,213,162,0.09);--dur:12.5s;--delay:0.7s"></div>'
        "</div>"
    )

    frame_svg_markup = (
        '<svg class="hk-svg-frame" xmlns="http://www.w3.org/2000/svg">'
        '<rect x="10" y="10" width="calc(100% - 20px)" height="calc(100% - 20px)" rx="6" fill="none" stroke="#ecd4a2" stroke-opacity="0.44" stroke-width="1.2"/>'
        '<rect x="16" y="16" width="calc(100% - 32px)" height="calc(100% - 32px)" rx="4" fill="none" stroke="#ecd4a2" stroke-opacity="0.22" stroke-width="1"/>'
        '<svg x="2" y="2" width="16" height="16" viewBox="0 0 16 16"><polygon points="8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6" fill="#edd5a2" fill-opacity="0.88"/></svg>'
        '<svg x="calc(100% - 18px)" y="2" width="16" height="16" viewBox="0 0 16 16"><polygon points="8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6" fill="#edd5a2" fill-opacity="0.88"/></svg>'
        '<svg x="2" y="calc(100% - 18px)" width="16" height="16" viewBox="0 0 16 16"><polygon points="8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6" fill="#edd5a2" fill-opacity="0.88"/></svg>'
        '<svg x="calc(100% - 18px)" y="calc(100% - 18px)" width="16" height="16" viewBox="0 0 16 16"><polygon points="8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6" fill="#edd5a2" fill-opacity="0.88"/></svg>'
        "</svg>"
    )

    hg_anchor_star_svg = (
        '<svg class="hk-hg-anchor-star" viewBox="0 0 16 16">'
        '<polygon points="8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6" fill="#edd5a2" fill-opacity="0.90"/>'
        "</svg>"
    )

    replacements = {
        "__HK_CSS_JSON__": json.dumps(css_text, ensure_ascii=False),
        "__HK_ASSETS_JSON__": json.dumps(assets, ensure_ascii=False, separators=(",", ":")),
        "__HK_BG_SVG_JSON__": json.dumps(bg_svg_markup, ensure_ascii=False),
        "__HK_HG_RING_SVG_JSON__": json.dumps(hg_ring_svg, ensure_ascii=False),
        "__HK_HG_ANCHOR_SVG_JSON__": json.dumps(hg_anchor_star_svg, ensure_ascii=False),
        "__HK_HERO_BACK_SVG_JSON__": json.dumps(hero_back_svg, ensure_ascii=False),
        "__HK_HERO_FRONT_SVG_JSON__": json.dumps(hero_front_svg, ensure_ascii=False),
        "__HK_BOKEH_HTML_JSON__": json.dumps(bokeh_html, ensure_ascii=False),
        "__HK_FRAME_SVG_JSON__": json.dumps(frame_svg_markup, ensure_ascii=False),
    }

    compiled = js_template
    for placeholder, literal in replacements.items():
        if placeholder not in compiled:
            raise ValueError(f"占位符 {placeholder} 未在 {JS_SOURCE.name} 中找到")
        compiled = compiled.replace(placeholder, literal, 1)

    for placeholder in replacements:
        if placeholder in compiled:
            raise ValueError(f"编译后仍残留未替换占位符：{placeholder}")

    return compiled.rstrip().encode("utf-8")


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
        for sub in (p / "resources" / "app.asar", p / "Program" / "resources" / "app.asar", p / "app.asar"):
            if sub.is_file():
                return sub
    return None


def _find_asar_via_registry() -> list[Path]:
    found: list[Path] = []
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

    env_path = os.environ.get("ANTIGRAVITY_ASAR") or os.environ.get("ANTIGRAVITY_DIR")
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
    for drive in ("C:", "D:", "E:", "F:"):
        candidates.extend([
            Path(f"{drive}/Antigravity/Program/resources/app.asar"),
            Path(f"{drive}/Antigravity/resources/app.asar"),
        ])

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


def walk_entries(files: dict, prefix: str = ""):
    for name, entry in files.items():
        rel = f"{prefix}/{name}" if prefix else name
        if "files" in entry:
            yield from walk_entries(entry["files"], rel)
        elif "offset" in entry:
            yield rel, entry


def unpack_asar(archive: bytes) -> tuple[dict, bytes]:
    if len(archive) < 16:
        raise ValueError("ASAR 文件过小")
    marker, header_size, padded, length = struct.unpack_from("<4I", archive)
    if marker != 4 or padded + 4 != header_size or not (16 + length <= 8 + header_size <= len(archive)):
        raise ValueError("无法识别 ASAR 文件头")
    tree = json.loads(archive[16 : 16 + length].decode("utf-8"))
    return tree, archive[8 + header_size :]


def patch_preload(old: bytes, installing: bool, inject_js: bytes = b"") -> bytes:
    if BEGIN_TAG in old or END_TAG in old:
        if old.count(BEGIN_TAG) != 1 or old.count(END_TAG) != 1:
            raise ValueError("检测到不完整的旧皮肤补丁标记")
        idx_start = old.index(BEGIN_TAG)
        idx_end = old.index(END_TAG) + len(END_TAG)
        if idx_end < idx_start:
            raise ValueError("检测到不匹配的旧皮肤补丁标记")
        # Trim one adjacent newline around the old marker block cleanly
        if idx_start > 0 and old[idx_start - 1 : idx_start] == b"\n":
            idx_start -= 1
            if idx_start > 0 and old[idx_start - 1 : idx_start] == b"\r":
                idx_start -= 1
        if idx_end < len(old) and old[idx_end : idx_end + 1] == b"\r":
            idx_end += 1
        if idx_end < len(old) and old[idx_end : idx_end + 1] == b"\n":
            idx_end += 1
        clean = old[:idx_start] + old[idx_end:]
    else:
        clean = old
    return (clean + BEGIN + inject_js + END) if installing else clean


def verify_asar_integrity(archive: bytes) -> tuple[int, int, bytes]:
    tree, payload = unpack_asar(archive)
    files = tree["files"]
    checked_entries = 0
    checked_integrity = 0
    for rel, entry in walk_entries(files):
        checked_entries += 1
        off = int(entry["offset"])
        data = payload[off : off + entry["size"]]
        if len(data) != entry["size"]:
            raise AssertionError(f"条目大小不匹配: {rel}")
        if "integrity" in entry:
            checked_integrity += 1
            info = entry["integrity"]
            if info.get("algorithm") != "SHA256" or int(info.get("blockSize", 0)) <= 0:
                raise AssertionError(f"未知的 integrity 算法: {rel}")
            bs = int(info["blockSize"])
            if sha256_hex(data) != info["hash"]:
                raise AssertionError(f"SHA-256 校验失败: {rel}")
            blocks = [sha256_hex(data[i : i + bs]) for i in range(0, len(data), bs)] or [sha256_hex(b"")]
            if blocks != info["blocks"]:
                raise AssertionError(f"SHA-256 分块校验失败: {rel}")
    pre = files["dist"]["files"]["preload.js"]
    pre_off = int(pre["offset"])
    return checked_entries, checked_integrity, payload[pre_off : pre_off + pre["size"]]


def check_preload_syntax(preload_bytes: bytes) -> str:
    node_exe = shutil.which("node")
    if not node_exe:
        return "SKIPPED (node not in PATH)"
    with tempfile.NamedTemporaryFile(suffix=".js", delete=False) as tf:
        tmp_js = Path(tf.name)
        tf.write(preload_bytes)
    try:
        proc = subprocess.run([node_exe, "--check", str(tmp_js)], capture_output=True, text=True)
        if proc.returncode != 0:
            raise AssertionError(f"node --check failed (rc={proc.returncode}):\n{proc.stderr}")
        return "PASS (exit 0)"
    finally:
        tmp_js.unlink(missing_ok=True)


def transform_asar(archive: bytes, action: str, inject_js: bytes = b"") -> bytes:
    tree, payload = unpack_asar(archive)
    files = tree["files"]

    def read_entry(entry: dict) -> bytes:
        off = int(entry["offset"])
        return payload[off : off + entry["size"]]

    pkg = json.loads(read_entry(files["package.json"]))
    if pkg.get("name") != "antigravity":
        raise ValueError(f"目标 app.asar 不是 Antigravity（name={pkg.get('name')}）")

    pre = files["dist"]["files"]["preload.js"]
    orig_pre = read_entry(pre)
    has_sticker = STICKER_MARKER in orig_pre
    has_theme = BEGIN_TAG in orig_pre and END_TAG in orig_pre

    if action == "status":
        print(f"皮肤补丁状态: {'已安装' if has_theme else '未安装'}")
        print(f"表情包缩小补丁: {'已保留' if has_sticker else '未安装'}")
        return archive

    new_pre = patch_preload(orig_pre, installing=(action in ("install", "stage")), inject_js=inject_js)
    if has_sticker and STICKER_MARKER not in new_pre:
        raise ValueError("安全检查失败：表情包补丁标记意外丢失，已中止！")
    if new_pre == orig_pre:
        return archive

    start = int(pre["offset"])
    stop = start + pre["size"]
    delta = len(new_pre) - (stop - start)
    new_payload = payload[:start] + new_pre + payload[stop:]

    for rel, entry in walk_entries(files):
        e_start = int(entry["offset"])
        e_stop = e_start + entry["size"]
        if e_start >= stop:
            entry["offset"] = str(e_start + delta)
        elif e_start < stop and e_stop > start and entry is not pre:
            raise ValueError(f"ASAR 条目区间重叠：{rel}")

    if "integrity" in pre:
        info = pre["integrity"]
        block = int(info.get("blockSize", 0))
        if info.get("algorithm") != "SHA256" or block <= 0:
            raise ValueError("未知的 ASAR integrity 算法")
        info["hash"] = sha256_hex(new_pre)
        info["blocks"] = [sha256_hex(new_pre[i : i + block]) for i in range(0, len(new_pre), block)] or [sha256_hex(b"")]
    pre["size"] = len(new_pre)

    header = json.dumps(tree, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    pad = (len(header) + 3) & ~3
    return struct.pack("<4I", 4, pad + 8, pad + 4, len(header)) + header + bytes(pad - len(header)) + new_payload


def main():
    action = sys.argv[1].lower() if len(sys.argv) > 1 else "install"
    explicit = sys.argv[2] if len(sys.argv) > 2 else None
    if action not in ("install", "uninstall", "status", "dry-run", "stage"):
        explicit = sys.argv[1]
        action = "install"

    target = find_asar(explicit)
    print(f"目标客户端：{target}")
    before = target.read_bytes()

    if action == "status":
        transform_asar(before, "status")
        return

    inject_js = b""
    if action in ("install", "dry-run", "stage"):
        assets = load_assets()
        inject_js = build_inject_js(assets)
        print(f"星轨晶透毛玻璃皮肤 v1.2 注入包已就绪：{len(inject_js) / 1024:.1f} KB")

    if action == "dry-run":
        installed = transform_asar(before, "install", inject_js=inject_js)
        reinstalled = transform_asar(installed, "install", inject_js=inject_js)
        assert reinstalled == installed, "重复安装非幂等！"
        restored = transform_asar(installed, "uninstall")
        orig_clean = transform_asar(before, "uninstall")
        assert restored == orig_clean, "卸载后未能逐字节还原干净 app.asar！"
        entries_n, integrity_n, pre_bytes = verify_asar_integrity(installed)
        node_status = check_preload_syntax(pre_bytes)
        print("DRY-RUN 全部校验通过：")
        print(f"  - 安装后总体积: {len(installed) / 1024:.1f} KB")
        print(f"  - ASAR 完整性校验: {entries_n} entries ({integrity_n} SHA-256 PASS)")
        print(f"  - preload.js 语法检查: {node_status}")
        print("  - 幂等性校验: PASS")
        print("  - 已有补丁保留: PASS")
        print("  - 卸载 100% 逐字节无损还原: PASS")
        return

    if action == "stage":
        staged_dst = Path(sys.argv[3]) if len(sys.argv) > 3 else DEFAULT_STAGED
        staged_bytes = transform_asar(before, "stage", inject_js=inject_js)
        entries_n, integrity_n, pre_bytes = verify_asar_integrity(staged_bytes)
        node_status = check_preload_syntax(pre_bytes)
        tmp = staged_dst.with_suffix(".tmp")
        tmp.write_bytes(staged_bytes)
        tmp.replace(staged_dst)
        print(f"已写入暂存包：{staged_dst} ({len(staged_bytes):,} bytes)")
        print(f"  - ASAR 完整性校验: {entries_n} entries ({integrity_n} SHA-256 PASS)")
        print(f"  - preload.js 语法检查: {node_status}")
        return

    after = transform_asar(before, action, inject_js=inject_js)
    if before == after:
        print("已是目标状态，无需重复写入。")
        return

    backup = target.with_suffix(".asar.hakimi-bak")
    if action == "install" and (not backup.exists() or (BEGIN_TAG not in before and STICKER_MARKER not in before)):
        backup.write_bytes(before)
        print(f"已自动备份当前版本原版到：{backup}")

    verify_asar_integrity(after)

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
        print("✨ 哈基米星轨晶透毛玻璃皮肤 v1.2 安装完成！重新打开 Antigravity 即可生效。")
    else:
        print("✨ 已 100% 无损卸载皮肤！重新打开 Antigravity 即可恢复原版。")


if __name__ == "__main__":
    try:
        main()
    except PermissionError as e:
        sys.exit(f"写入失败（文件被占用）：请先完全退出 Antigravity（含右下角托盘图标）后再运行！\n详情：{e}")
    except Exception as e:
        sys.exit(f"操作未执行：{e}")
