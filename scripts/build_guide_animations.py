#!/usr/bin/env python3
"""
Workout Companion — 전 종목 멀티컷 일러스트 -> 부드러운 크로스페이드 Animated WebP 일괄 생성기
사용법: 저장소 루트에서 `python scripts/build_guide_animations.py` 실행
입력:  assets/guides/<id>_1.webp .. <id>_N.webp (2~6컷)
출력:  assets/guides/<id>_anim.webp (무한 루프, 크로스페이드 전환)
"""
import os
import glob
from PIL import Image

GUIDES_DIR = os.path.join("assets", "guides")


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


def make_crossfade_anim_webp(frame_paths, out_path, fade_steps=4, fade_step_ms=55, quality=80):
    imgs = [Image.open(p).convert("RGB") for p in frame_paths]
    base_size = imgs[0].size
    imgs = [im.resize(base_size, Image.LANCZOS) if im.size != base_size else im for im in imgs]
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


def main():
    pattern = os.path.join(GUIDES_DIR, "*_1.webp")
    files = sorted(glob.glob(pattern))
    created = 0
    skipped = 0
    for f1 in files:
        ex_id = os.path.basename(f1)[:-7]  # strip _1.webp
        frame_paths = find_exercise_frames(ex_id)
        if len(frame_paths) < 2:
            skipped += 1
            print(f"[SKIP] 1-cut static exercise: {ex_id}")
            continue
        out_p = os.path.join(GUIDES_DIR, f"{ex_id}_anim.webp")
        make_crossfade_anim_webp(frame_paths, out_p)
        created += 1
        print(f"[OK] ({len(frame_paths)} cuts) {out_p} ({os.path.getsize(out_p):,} bytes)")
    print(f"Done! Generated {created} animated WebP files (skipped {skipped} 1-cut static guides).")


if __name__ == "__main__":
    main()
