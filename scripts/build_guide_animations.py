#!/usr/bin/env python3
"""
Workout Companion — 전 종목 (1~N컷 자동 지원) 크로스페이드 Animated WebP 일괄 생성기
- 3컷 고정 가정을 제거하고 `_1.webp .. _N.webp` 순차 프레임을 동적 인식 (1컷 정지 종목은 `_full.webp` 사용)
- 외곽 검은 패널선 + 과도한 흰 여백을 자동 트리밍(캐릭터 바운딩 박스 기준 상하좌우 ~5% 최소 마진 유지)
- 강제 resize 왜곡 없이 종횡비 100% 유지(contain) + 순백색(#FFFFFF) 패딩 + 발끝/하단 및 수평 중심선 정렬
- 2·3·4+컷에 맞춘 유지/크로스페이드 타이밍 자동 배분
"""
import glob
import os
from PIL import Image

GUIDES_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "guides")
CANVAS_BG = (21, 24, 28)  # Option B dark canvas (#15181c)


def find_exercise_frames(ex_id):
    frames = []
    for idx in range(1, 7):
        p = os.path.join(GUIDES_DIR, f"{ex_id}_{idx}.webp")
        if os.path.exists(p):
            frames.append(p)
        else:
            break
    return frames


def resolve_hold_durations(frame_count):
    if frame_count == 2:
        return (1100, 1100)
    if frame_count == 3:
        return (900, 1200, 900)
    return tuple(850 if 0 < i < frame_count - 1 else 800 for i in range(frame_count))


def strip_outer_panel_lines(im_rgb, is_white_bg):
    """Strip outer panel borders / white slice bleed lines along perimeter without cutting interior artwork."""
    gray = im_rgb.convert("L")
    w, h = gray.size
    px = list(gray.get_flattened_data() if hasattr(gray, 'get_flattened_data') else gray.getdata())

    def should_strip_line(vals):
        n = len(vals)
        if n == 0:
            return False
        bright = sum(1 for v in vals if v > 232) / n
        dark = sum(1 for v in vals if v < 45) / n
        mid_dark = sum(1 for v in vals if v < 195) / n
        if is_white_bg:
            # Outer white matte or thin black comic panel border
            return bright > 0.96 or (dark > 0.55) or (mid_dark > 0.72)
        # Scene-bg: only strip obvious near-white slice slivers or solid separator strokes
        return bright > 0.85 or dark > 0.88

    max_trim_x = min(14, w // 12)
    max_trim_y = min(14, h // 12)

    top = 0
    while top < max_trim_y and should_strip_line(px[top * w : (top + 1) * w]):
        top += 1

    bottom = h
    while (h - bottom) < max_trim_y and bottom - 1 > top and should_strip_line(px[(bottom - 1) * w : bottom * w]):
        bottom -= 1

    left = 0
    while left < max_trim_x and left < w - 1 and should_strip_line([px[y * w + left] for y in range(top, bottom)]):
        left += 1

    right = w
    while (w - right) < max_trim_x and right - 1 > left and should_strip_line([px[y * w + (right - 1)] for y in range(top, bottom)]):
        right -= 1

    # On white-bg guides, peel away any remaining 1-2px anti-aliased border halo inside panel
    if is_white_bg and (top > 0 or left > 0 or bottom < h or right < w):
        pass

    if left >= right - 10 or top >= bottom - 10:
        return im_rgb
    return im_rgb.crop((left, top, right, bottom))


def trim_frame_smart(im_rgb, margin_ratio=0.05):
    """Trim outer panel lines and excessive white whitespace while preserving character bounding box + ~5% margin."""
    gray = im_rgb.convert("L")
    px = list(gray.get_flattened_data() if hasattr(gray, 'get_flattened_data') else gray.getdata())
    white_pct = sum(1 for v in px if v > 235) / max(1, len(px))
    is_white_bg = white_pct > 0.35

    clean = strip_outer_panel_lines(im_rgb, is_white_bg)
    if not is_white_bg:
        return clean

    cw, ch = clean.size
    c_gray = clean.convert("L")
    # Foreground subject mask (anything clearly darker than pure white)
    mask = c_gray.point(lambda p: 255 if p < 240 else 0)
    bbox = mask.getbbox()
    if not bbox:
        return clean

    bx0, by0, bx1, by1 = bbox
    bw = max(1, bx1 - bx0)
    bh = max(1, by1 - by0)
    pad_x = max(8, int(round(bw * margin_ratio)))
    pad_y = max(8, int(round(bh * margin_ratio)))

    # Crop tight to subject then add uniform pure-white 5% margin so edges are never clipped or imbalanced
    subject = clean.crop((bx0, by0, bx1, by1))
    out = Image.new("RGB", (bw + 2 * pad_x, bh + 2 * pad_y), (255, 255, 255))
    out.paste(subject, (pad_x, pad_y))
    return out


def align_and_pad_frames(trimmed_imgs):
    """Compose all frames onto a unified standard canvas (600x600 1:1 or 960x540 16:9),
    preserving 100% aspect ratio, #FFFFFF padding, horizontal center, and bottom/foot baseline alignment."""
    # First normalize relative frame heights so multi-cut frames match character scale
    heights = [im.height for im in trimmed_imgs]
    ref_h = max(heights) if heights else 1
    rel_scaled = []
    for im in trimmed_imgs:
        w, h = im.size
        if h != ref_h and h > 0:
            scale = ref_h / h
            if abs(scale - 1.0) > 0.05:
                im = im.resize((max(1, int(round(w * scale))), ref_h), Image.LANCZOS)
        rel_scaled.append(im)

    raw_w = max(im.width for im in rel_scaled)
    raw_h = max(im.height for im in rel_scaled)
    # Classify into unified standard spec: 16:9 (960x540) if wide (>=1.35), else 1:1 (600x600)
    if raw_w / max(1, raw_h) >= 1.35:
        canvas_w, canvas_h = 960, 540
    else:
        canvas_w, canvas_h = 600, 600

    # Uniformly fit the bounding box of all frames into the standard canvas (preserving 100% aspect ratio)
    fit_scale = min(canvas_w / max(1, raw_w), canvas_h / max(1, raw_h))
    aligned = []
    for im in rel_scaled:
        fw = max(1, int(round(im.width * fit_scale)))
        fh = max(1, int(round(im.height * fit_scale)))
        if (fw, fh) != im.size:
            im = im.resize((fw, fh), Image.LANCZOS)
        canvas = Image.new("RGB", (canvas_w, canvas_h), (255, 255, 255))
        x = (canvas_w - fw) // 2
        y = canvas_h - fh  # align feet/floor baseline to bottom edge
        canvas.paste(im, (x, y))
        aligned.append(canvas)
    return aligned


def make_crossfade_anim_webp(frame_paths, out_path, fade_steps=4, fade_step_ms=55, quality=82, bg_color=None):
    raw_imgs = []
    for p in frame_paths:
        with Image.open(p) as im:
            raw_imgs.append(im.convert("RGB"))
    # Detect whether guides use Option B dark canvas or legacy white background
    sample_px = list(raw_imgs[0].convert("L").get_flattened_data() if hasattr(raw_imgs[0], "get_flattened_data") else raw_imgs[0].convert("L").getdata())
    is_dark = (sum(1 for v in sample_px if v < 50) / max(1, len(sample_px))) > 0.35
    if is_dark:
        imgs = raw_imgs
        fill_bg = bg_color or CANVAS_BG
        # Ensure uniform canvas size if frame sizes differ
        cw, ch = imgs[0].size
        normalized = []
        for im in imgs:
            if im.size != (cw, ch):
                canvas = Image.new("RGB", (cw, ch), fill_bg)
                ratio = min(cw / max(1, im.width), ch / max(1, im.height))
                nw, nh = max(1, int(round(im.width * ratio))), max(1, int(round(im.height * ratio)))
                resized = im.resize((nw, nh), Image.LANCZOS)
                canvas.paste(resized, ((cw - nw) // 2, (ch - nh) // 2))
                normalized.append(canvas)
            else:
                normalized.append(im)
        imgs = normalized
    else:
        trimmed = [trim_frame_smart(im, margin_ratio=0.05) for im in raw_imgs]
        imgs = align_and_pad_frames(trimmed)
    hold_ms = resolve_hold_durations(len(imgs))

    frames = []
    durations = []
    count = len(imgs)
    for i in range(count):
        cur_im = imgs[i]
        nxt_im = imgs[(i + 1) % count]
        frames.append(cur_im)
        durations.append(hold_ms[i])
        for step in range(1, fade_steps + 1):
            alpha = step / (fade_steps + 1)
            frames.append(Image.blend(cur_im, nxt_im, alpha))
            durations.append(fade_step_ms)

    frames[0].save(
        out_path,
        format="WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=0,
        quality=quality,
        method=4,
    )
    return imgs[0].size


def main():
    pattern = os.path.join(GUIDES_DIR, "*_1.webp")
    files = sorted(glob.glob(pattern))
    created = 0
    skipped = 0
    for f1 in files:
        ex_id = os.path.basename(f1)[:-7]
        frame_paths = find_exercise_frames(ex_id)
        if len(frame_paths) < 2:
            skipped += 1
            print(f"[SKIP] 1-cut static exercise: {ex_id}")
            continue
        out_p = os.path.join(GUIDES_DIR, f"{ex_id}_anim.webp")
        cw, ch = make_crossfade_anim_webp(frame_paths, out_p)
        created += 1
        print(f"[OK] ({len(frame_paths)} cuts, {cw}x{ch}) {out_p} ({os.path.getsize(out_p):,} bytes)")
    print(f"Done! Generated {created} animated WebP files (skipped {skipped} 1-cut static guides).")


if __name__ == "__main__":
    main()
