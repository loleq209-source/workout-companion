#!/usr/bin/env python3
"""
Workout Companion — 전 종목 (1~N컷 자동 지원) DIS 옵티컬 플로우 + 템포 동기화 Animated WebP 생성기 (v14.9)
- Option B 다크 캔버스(#15181c) 93종 전체에 대해 OpenCV DIS Optical Flow(양방향 FB 일관성 체크 + 가우시안 스무딩)
  기반의 부드러운 중간 프레임 보간(smoothstep 이징, ~24~32프레임)을 적용합니다.
- data/exercises_enriched_34.json 의 tempo 및 스트레칭/등척성 특성을 분석해
  종목별 실제 운동 리듬(하강·정지·수축·폭발·이완·호흡)에 맞춘 프레임 유지/전환 시간을 부여합니다.
- 기존 화이트 배경 레거시 프레임이 들어오더라도 기존 트리밍/정렬 폴백을 유지합니다.
"""
import argparse
import concurrent.futures
import glob
import json
import math
import os
import re
import time

try:
    import cv2
    import numpy as np
    HAS_CV2 = True
except ImportError:
    cv2 = None
    np = None
    HAS_CV2 = False

from PIL import Image

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GUIDES_DIR = os.path.join(REPO_ROOT, "assets", "guides")
ENRICHED_PATH = os.path.join(REPO_ROOT, "data", "exercises_enriched_34.json")
CANVAS_BG = (21, 24, 28)  # Option B dark canvas (#15181c)

STRETCH_IDS = {
    "home_smr", "home_thoracic_rot", "home_hip_calf", "home_hip_flexor_stretch",
    "home_calf_stretch", "home_smr_neck", "home_smr_suboccipital", "home_smr_chest_open",
    "home_smr_back", "home_smr_glute", "home_smr_thoracic", "home_smr_quad_itb",
    "home_dead_hang", "home_hip_90_90", "home_downdog_calf",
}

ISOMETRIC_IDS = {
    "home_wall_sit", "home_forearm_plank", "gym_plank", "home_dead_hang",
    "home_hollow_hold", "home_dip_l_sit", "home_side_plank",
}


def load_enriched_db():
    if not os.path.exists(ENRICHED_PATH):
        return {}
    with open(ENRICHED_PATH, "r", encoding="utf-8") as f:
        raw = json.load(f)
    return raw.get("exercises", raw) if isinstance(raw, dict) else {}


def find_exercise_frames(ex_id):
    frames = []
    for idx in range(1, 9):
        p = os.path.join(GUIDES_DIR, f"{ex_id}_{idx}.webp")
        if os.path.exists(p):
            frames.append(p)
        else:
            break
    return frames


def build_full_sheet(frame_paths, out_path, bg_color=CANVAS_BG):
    """Build borderless contact sheet supporting 2 (2x1), 3-4 (2x2), 5-6 (3x2), and 7-8 (4x2) cuts."""
    n = len(frame_paths)
    if n <= 1:
        return None
    if n == 2:
        cols, rows, tw, th = 2, 1, 640, 360
    elif n <= 4:
        cols, rows, tw, th = 2, 2, 640, 360
    elif n <= 6:
        cols, rows, tw, th = 3, 2, 480, 270
    else:
        cols, rows, tw, th = 4, 2, 400, 225
    sheet = Image.new("RGB", (cols * tw, rows * th), bg_color)
    for idx, p in enumerate(frame_paths[: cols * rows]):
        with Image.open(p) as im:
            tile = im.convert("RGB").resize((tw, th), Image.LANCZOS)
        cx = (idx % cols) * tw
        cy = (idx // cols) * th
        sheet.paste(tile, (cx, cy))
    sheet.save(out_path, format="WEBP", quality=86, method=4)
    return sheet.size


def resolve_timing_profile(ex_id, frame_count, enriched=None):
    """
    Returns deterministic tempo-synced timing matching JS getAnimationTimingProfile():
      - kind: "isometric" | "stretch" | "explosive" | "slow_neg" | "pause" | "tempo_ecc" | "tempo_con" | "tempo_bal" | "standard"
      - hold_ms: list[int] of length frame_count
      - fade_steps: list[int] of length frame_count (number of mid frames per transition i -> i+1)
      - step_ms: list[int] of length frame_count (duration per mid frame)
      - cycle_ms: int total cycle duration
    """
    tempo = str((enriched or {}).get("tempo") or "").strip()
    is_stretch = ex_id in STRETCH_IDS or ("롤링" in tempo) or ("정적 이완" in tempo) or ("열기" in tempo) or ("교차" in tempo)
    is_iso = ex_id in ISOMETRIC_IDS or ("등척성" in tempo) or ("정적 유지" in tempo) or ("정지 유지" in tempo)

    if frame_count <= 2:
        return {
            "kind": "stretch" if is_stretch else "standard",
            "hold_ms": [950] * frame_count,
            "fade_steps": [12] * frame_count,
            "step_ms": [26] * frame_count,
            "cycle_ms": (950 + 12 * 26) * frame_count,
        }

    def finalize(kind, hold, steps, step_durs):
        h = [int(x) for x in hold[:frame_count]]
        while len(h) < frame_count:
            h.append(620)
        fs = [int(x) * 2 for x in steps[:frame_count]]
        while len(fs) < frame_count:
            fs.append(12)
        sm = [max(16, int(math.floor(x / 2.0 + 0.5))) for x in step_durs[:frame_count]]
        while len(sm) < frame_count:
            sm.append(24)
        total = sum(h[i] + fs[i] * sm[i] for i in range(frame_count))
        return {"kind": kind, "hold_ms": h, "fade_steps": fs, "step_ms": sm, "cycle_ms": total}

    def resample_4(arr4, n):
        if n == 4:
            return list(arr4)
        out = []
        for i in range(n):
            pos = (i / max(1, n - 1)) * 3.0
            lo = int(pos)
            hi = min(3, lo + (1 if pos > lo else 0))
            frac = pos - lo
            out.append(int(math.floor(arr4[lo] * (1.0 - frac) + arr4[hi] * frac + 0.5)))
        return out

    def make(kind, h4, s4, d4):
        if frame_count == 4:
            return finalize(kind, h4, s4, d4)
        scale = max(0.72, (4.0 / frame_count) * 1.15) if frame_count > 4 else 1.0
        h = [max(240, int(math.floor(v * scale + 0.5))) for v in resample_4(h4, frame_count)]
        fs = [max(3, min(7, v)) for v in resample_4(s4, frame_count)]
        sm = [max(36, int(math.floor(v * (0.9 if frame_count > 4 else 1.0) + 0.5))) for v in resample_4(d4, frame_count)]
        return finalize(kind, h, fs, sm)

    if is_iso:
        return make("isometric", [900, 820, 1020, 820], [6, 6, 6, 6], [60, 60, 62, 60])

    if is_stretch:
        return make("stretch", [700, 660, 960, 700], [6, 6, 6, 6], [56, 58, 62, 58])

    if "폭발적" in tempo or "스냅" in tempo:
        return make("explosive", [460, 260, 520, 360], [4, 4, 6, 6], [40, 40, 54, 52])

    if ("4초" in tempo and ("네거티브" in tempo or "하강" in tempo or "신장성" in tempo)) or "negative" in ex_id:
        return make("slow_neg", [520, 600, 700, 540], [6, 7, 6, 5], [52, 82, 68, 44])

    if ("3초" in tempo and "정지" in tempo) or "펄스" in tempo or "1.5" in tempo:
        return make("pause", [480, 460, 1120, 440], [6, 6, 5, 5], [54, 56, 48, 44])

    if "회전" in tempo or "행진" in tempo:
        return make("rhythm", [520, 480, 560, 480], [6, 6, 6, 6], [50, 50, 50, 50])

    m_dash = re.match(r"^(\d)\s*-\s*(\d)\s*-\s*(\d)$", tempo)
    if m_dash:
        a, b, c = int(m_dash.group(1)), int(m_dash.group(2)), int(m_dash.group(3))
        if b >= 2:
            return make("tempo_pause", [480, 420, 980, 420], [5, 5, 6, 6], [44, 44, 56, 52])
        if a > c:
            return make("tempo_ecc", [480, 500, 720, 420], [6, 7, 5, 5], [64, 68, 42, 42])
        if c > a:
            return make("tempo_con", [460, 380, 740, 500], [5, 5, 7, 6], [42, 42, 68, 62])
        return make("tempo_bal", [500, 460, 680, 460], [6, 6, 6, 6], [52, 52, 52, 52])

    m_down = re.search(r"(\d+(?:\.\d+)?)\s*초\s*(?:하강|제어\s*하강|전진\s*하강|신장성|뻗기|모으기|수축|당기기|상승)", tempo)
    m_hold = re.search(r"(\d+(?:\.\d+)?)\s*초\s*(?:하단\s*정지|하단\s*고정|바닥\s*터치|정지|정점|터치)", tempo)
    if m_down or m_hold:
        down_s = float(m_down.group(1)) if m_down else 2.0
        hold_s = float(m_hold.group(1)) if m_hold else 1.0
        if "1초 수축" in tempo or "1초 상승" in tempo or "1초 당기기" in tempo:
            return make("tempo_con", [460, 380, 760, 480], [5, 5, 6, 6], [42, 42, 62, 58])
        if down_s >= 2.8:
            return make("tempo_ecc", [480, 500, 760 if hold_s >= 1 else 620, 420], [6, 7, 5, 5], [64, 68, 42, 42])
        if hold_s >= 1.8:
            return make("tempo_pause", [480, 440, 960, 420], [6, 6, 6, 6], [50, 50, 52, 50])
        return make("tempo_bal", [500, 460, 700, 460], [6, 6, 6, 6], [50, 52, 50, 50])

    return make("standard", [520, 460, 720, 460], [6, 6, 6, 6], [48, 50, 48, 48])


def strip_outer_panel_lines(im_rgb, is_white_bg):
    gray = im_rgb.convert("L")
    w, h = gray.size
    px = list(gray.get_flattened_data() if hasattr(gray, "get_flattened_data") else gray.getdata())

    def should_strip_line(vals):
        n = len(vals)
        if n == 0:
            return False
        bright = sum(1 for v in vals if v > 232) / n
        dark = sum(1 for v in vals if v < 45) / n
        mid_dark = sum(1 for v in vals if v < 195) / n
        if is_white_bg:
            return bright > 0.96 or (dark > 0.55) or (mid_dark > 0.72)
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

    if left >= right - 10 or top >= bottom - 10:
        return im_rgb
    return im_rgb.crop((left, top, right, bottom))


def trim_frame_smart(im_rgb, margin_ratio=0.05):
    gray = im_rgb.convert("L")
    px = list(gray.get_flattened_data() if hasattr(gray, "get_flattened_data") else gray.getdata())
    white_pct = sum(1 for v in px if v > 235) / max(1, len(px))
    is_white_bg = white_pct > 0.35

    clean = strip_outer_panel_lines(im_rgb, is_white_bg)
    if not is_white_bg:
        return clean

    c_gray = clean.convert("L")
    mask = c_gray.point(lambda p: 255 if p < 240 else 0)
    bbox = mask.getbbox()
    if not bbox:
        return clean

    bx0, by0, bx1, by1 = bbox
    bw = max(1, bx1 - bx0)
    bh = max(1, by1 - by0)
    pad_x = max(8, int(round(bw * margin_ratio)))
    pad_y = max(8, int(round(bh * margin_ratio)))

    subject = clean.crop((bx0, by0, bx1, by1))
    out = Image.new("RGB", (bw + 2 * pad_x, bh + 2 * pad_y), (255, 255, 255))
    out.paste(subject, (pad_x, pad_y))
    return out


def align_and_pad_frames(trimmed_imgs):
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
    canvas_w, canvas_h = (768, 432) if raw_w / max(1, raw_h) >= 1.35 else (600, 600)

    fit_scale = min(canvas_w / max(1, raw_w), canvas_h / max(1, raw_h))
    aligned = []
    for im in rel_scaled:
        fw = max(1, int(round(im.width * fit_scale)))
        fh = max(1, int(round(im.height * fit_scale)))
        if (fw, fh) != im.size:
            im = im.resize((fw, fh), Image.LANCZOS)
        canvas = Image.new("RGB", (canvas_w, canvas_h), (255, 255, 255))
        canvas.paste(im, ((canvas_w - fw) // 2, canvas_h - fh))
        aligned.append(canvas)
    return aligned


def compute_dis_flow(gray_a, gray_b):
    h, w = gray_a.shape
    scale = 0.5 if w >= 640 else 1.0
    if scale < 1.0:
        sa = cv2.resize(gray_a, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
        sb = cv2.resize(gray_b, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    else:
        sa, sb = gray_a, gray_b
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(1)
    dis.setPatchSize(12)
    dis.setPatchStride(4)
    dis.setGradientDescentIterations(24)
    dis.setUseMeanNormalization(True)
    dis.setVariationalRefinementIterations(3)
    flow = dis.calc(sa, sb, None)
    if scale < 1.0:
        flow = cv2.resize(flow, (w, h), interpolation=cv2.INTER_LINEAR) * (1.0 / scale)
    flow[..., 0] = cv2.GaussianBlur(flow[..., 0], (15, 15), 3.5)
    flow[..., 1] = cv2.GaussianBlur(flow[..., 1], (15, 15), 3.5)
    return flow


def invert_warp(img, flow, t, gx, gy, n_iter=4):
    mx = gx.copy()
    my = gy.copy()
    for _ in range(n_iter):
        fx = cv2.remap(flow[..., 0], mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        fy = cv2.remap(flow[..., 1], mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        mx = gx - fx * t
        my = gy - fy * t
    return cv2.remap(img, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def build_flow_transition(arr0, arr1, fade_steps, step_ms, max_disp=175.0, max_err=30.0, is_dark=True):
    """Synthesizes crisp, anti-ghost DIS optical-flow intermediate frames.
    - High-confidence tracked regions warp smoothly with cubic resampling.
    - Low-confidence large pose jumps use a steep sigmoid dissolve so two-headed ghost
      double-exposures never linger across middle frames.
    """
    if not HAS_CV2 or fade_steps <= 0:
        out_f = []
        out_d = []
        im0 = Image.fromarray(arr0)
        im1 = Image.fromarray(arr1)
        for step in range(1, fade_steps + 1):
            t = step / (fade_steps + 1)
            s = float(1.0 / (1.0 + math.exp(-10.0 * (t - 0.5))))
            out_f.append(Image.blend(im0, im1, s))
            out_d.append(step_ms)
        return out_f, out_d

    g0 = cv2.cvtColor(arr0, cv2.COLOR_RGB2GRAY)
    g1 = cv2.cvtColor(arr1, cv2.COLOR_RGB2GRAY)
    f01 = compute_dis_flow(g0, g1)
    f10 = compute_dis_flow(g1, g0)

    h, w = arr0.shape[:2]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    f10_at_1 = cv2.remap(f10, gx + f01[..., 0], gy + f01[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    fb_err = np.linalg.norm(f01 + f10_at_1, axis=2)
    disp = np.linalg.norm(f01, axis=2)

    c_err = np.clip(1.0 - (fb_err - max_err * 0.45) / (max_err * 0.75), 0.0, 1.0)
    c_disp = np.clip(1.0 - (disp - max_disp * 0.65) / (max_disp * 0.55), 0.0, 1.0)
    conf_base = cv2.GaussianBlur((c_err * c_disp).astype(np.float32), (17, 17), 5.0)

    if is_dark:
        bg = np.array(CANVAS_BG, dtype=np.int16)
        fg0 = np.max(np.abs(arr0.astype(np.int16) - bg), axis=2) > 16
        fg1 = np.max(np.abs(arr1.astype(np.int16) - bg), axis=2) > 16
        fg = cv2.dilate((fg0 | fg1).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32)
    else:
        fg0 = g0 < 242
        fg1 = g1 < 242
        fg = cv2.dilate((fg0 | fg1).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32)

    a0_f = arr0.astype(np.float32)
    a1_f = arr1.astype(np.float32)

    out_f = []
    out_d = []
    for step in range(1, fade_steps + 1):
        t = step / (fade_steps + 1)
        s = float(t * t * (3.0 - 2.0 * t))
        # High-confidence tracked motion warps smoothly; low-confidence large pose jumps
        # snap cleanly at midpoint so zero two-headed/double-body ghosts ever appear!
        s_snap = 0.0 if t < 0.5 else 1.0
        conf_mid = cv2.remap(conf_base, gx - f01[..., 0] * s, gy - f01[..., 1] * s, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        raw_conf = np.maximum(conf_base, conf_mid) * fg
        # Gate optical-flow warping strictly to reliable pixels to avoid rubbery smears
        conf_use = np.clip((raw_conf - 0.45) / 0.40, 0.0, 1.0)[..., None]

        # Dominance-weighted warp + clean snapped fallback (zero 50/50 ghost exposure)
        w0 = invert_warp(arr0, f01, s, gx, gy, n_iter=4)
        w1 = invert_warp(arr1, f10, 1.0 - s, gx, gy, n_iter=4)
        s_warp = float(1.0 / (1.0 + math.exp(-16.0 * (t - 0.49))))
        warped = w0.astype(np.float32) * (1.0 - s_warp) + w1.astype(np.float32) * s_warp
        fallback = a0_f if s_snap == 0.0 else a1_f
        blended = np.clip(warped * conf_use + fallback * (1.0 - conf_use), 0, 255).astype(np.uint8)
        out_f.append(Image.fromarray(blended))
        out_d.append(step_ms)
    return out_f, out_d


def make_enhanced_anim_webp(ex_id, frame_paths, out_path, enriched=None, target_w=768, target_h=432, quality=76, method=4, bg_color=None):
    raw_imgs = []
    for p in frame_paths:
        with Image.open(p) as im:
            raw_imgs.append(im.convert("RGB"))

    sample_px = list(raw_imgs[0].convert("L").get_flattened_data() if hasattr(raw_imgs[0], "get_flattened_data") else raw_imgs[0].convert("L").getdata())
    is_dark = (sum(1 for v in sample_px if v < 50) / max(1, len(sample_px))) > 0.35

    if is_dark:
        fill_bg = bg_color or CANVAS_BG
        cw, ch = (target_w, target_h) if raw_imgs[0].width / max(1, raw_imgs[0].height) >= 1.35 else (600, 600)
        imgs = []
        for im in raw_imgs:
            if im.size != (cw, ch):
                ratio = min(cw / max(1, im.width), ch / max(1, im.height))
                nw, nh = max(1, int(round(im.width * ratio))), max(1, int(round(im.height * ratio)))
                resized = im.resize((nw, nh), Image.LANCZOS)
                if (nw, nh) == (cw, ch):
                    imgs.append(resized)
                else:
                    canvas = Image.new("RGB", (cw, ch), fill_bg)
                    canvas.paste(resized, ((cw - nw) // 2, (ch - nh) // 2))
                    imgs.append(canvas)
            else:
                imgs.append(im)
    else:
        trimmed = [trim_frame_smart(im, margin_ratio=0.05) for im in raw_imgs]
        imgs = align_and_pad_frames(trimmed)

    profile = resolve_timing_profile(ex_id, len(imgs), enriched)
    hold_ms = profile["hold_ms"]
    fade_steps = profile["fade_steps"]
    step_ms = profile["step_ms"]

    arrs = [np.asarray(im) for im in imgs] if HAS_CV2 else None
    frames = []
    durations = []
    count = len(imgs)
    for i in range(count):
        nxt_idx = (i + 1) % count
        frames.append(imgs[i])
        durations.append(hold_ms[i])
        if HAS_CV2:
            mids, mid_durs = build_flow_transition(arrs[i], arrs[nxt_idx], fade_steps[i], step_ms[i], is_dark=is_dark)
        else:
            mids, mid_durs = [], []
            for step in range(1, fade_steps[i] + 1):
                t = step / (fade_steps[i] + 1)
                s = t * t * (3.0 - 2.0 * t)
                mids.append(Image.blend(imgs[i], imgs[nxt_idx], s))
                mid_durs.append(step_ms[i])
        frames.extend(mids)
        durations.extend(mid_durs)

    frames[0].save(
        out_path,
        format="WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=0,
        quality=quality,
        method=method,
    )
    return {
        "id": ex_id,
        "cuts": count,
        "frames": len(frames),
        "size": imgs[0].size,
        "bytes": os.path.getsize(out_path),
        "kind": profile["kind"],
        "cycle_ms": profile["cycle_ms"],
    }


def _worker(task):
    ex_id, frame_paths, out_p, enriched, target_w, target_h, quality = task
    return make_enhanced_anim_webp(ex_id, frame_paths, out_p, enriched=enriched, target_w=target_w, target_h=target_h, quality=quality)


def main():
    parser = argparse.ArgumentParser(description="Build enhanced DIS optical-flow tempo-synced WebP guide animations.")
    parser.add_argument("--ids", default="", help="Comma-separated exercise IDs to process (default: all).")
    parser.add_argument("--workers", type=int, default=max(1, min(6, (os.cpu_count() or 2))), help="Parallel workers.")
    parser.add_argument("--quality", type=int, default=72, help="WebP quality (default: 72, optimized for 2x fps).")
    parser.add_argument("--width", type=int, default=768, help="Target 16:9 width (default: 768).")
    parser.add_argument("--height", type=int, default=432, help="Target 16:9 height (default: 432).")
    parser.add_argument("--out-dir", default="", help="Optional alternate output dir (default: assets/guides).")
    parser.add_argument("--rebuild-full", action="store_true", help="Also rebuild <id>_full.webp contact sheet (supports 2x1, 2x2, 3x2, 4x2).")
    args = parser.parse_args()

    t0 = time.time()
    enriched_db = load_enriched_db()
    out_dir = args.out_dir or GUIDES_DIR
    os.makedirs(out_dir, exist_ok=True)
    only_ids = {s.strip() for s in args.ids.split(",") if s.strip()} if args.ids else None

    tasks = []
    skipped = 0
    for f1 in sorted(glob.glob(os.path.join(GUIDES_DIR, "*_1.webp"))):
        ex_id = os.path.basename(f1)[:-7]
        if only_ids and ex_id not in only_ids:
            continue
        frame_paths = find_exercise_frames(ex_id)
        if len(frame_paths) < 2:
            skipped += 1
            print(f"[SKIP] 1-cut static exercise: {ex_id}")
            continue
        if args.rebuild_full:
            build_full_sheet(frame_paths, os.path.join(out_dir, f"{ex_id}_full.webp"))
        out_p = os.path.join(out_dir, f"{ex_id}_anim.webp")
        tasks.append((ex_id, frame_paths, out_p, enriched_db.get(ex_id), args.width, args.height, args.quality))

    results = []
    if args.workers > 1 and len(tasks) > 1:
        with concurrent.futures.ProcessPoolExecutor(max_workers=args.workers) as ex:
            for r in ex.map(_worker, tasks):
                results.append(r)
                print(f"[OK] {r['id']:28s} {r['kind']:11s} {r['frames']:2d}f {r['cycle_ms']:4d}ms {r['bytes']/1024:6.1f}KB")
    else:
        for t in tasks:
            r = _worker(t)
            results.append(r)
            print(f"[OK] {r['id']:28s} {r['kind']:11s} {r['frames']:2d}f {r['cycle_ms']:4d}ms {r['bytes']/1024:6.1f}KB")

    total_bytes = sum(r["bytes"] for r in results)
    avg_kb = (total_bytes / 1024 / len(results)) if results else 0
    print(f"\nDone in {time.time() - t0:.1f}s | generated={len(results)} skipped={skipped} | total={total_bytes/1024/1024:.2f}MB (avg {avg_kb:.1f}KB)")
    kind_counts = {}
    for r in results:
        kind_counts[r["kind"]] = kind_counts.get(r["kind"], 0) + 1
    print("Timing profiles:", kind_counts)


if __name__ == "__main__":
    main()
