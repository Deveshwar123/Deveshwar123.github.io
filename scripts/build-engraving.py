#!/usr/bin/env python3
"""
scripts/build-engraving.py

Transforms assets/photos/campus-1600.webp into an engraved black-and-white
pen-and-ink artwork in the style of Van Gogh's "Starry Night":
- Solid black building/tree silhouettes with architectural rim/edge line engravings.
- Flowing sky streamlines swirling around prominent vortices with Van Gogh-style stars/moon.
- Deterministic, high-resolution vector field integration with collision avoidance.
- Produces assets/art/engraving-2560.webp and assets/art/engraving-1280.webp.

Usage:
    python3 scripts/build-engraving.py
"""

from __future__ import annotations

import math
import os
import sys
import time
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def compute_sky_mask(img_np: np.ndarray) -> np.ndarray:
    """
    Extract clean binary sky mask (True for sky, False for building/trees).
    img_np: (H, W, 3) uint8 RGB array.
    """
    r = img_np[:, :, 0].astype(np.float32)
    g = img_np[:, :, 1].astype(np.float32)
    b = img_np[:, :, 2].astype(np.float32)
    brightness = 0.299 * r + 0.587 * g + 0.114 * b

    # Blue daylight sky: blue noticeably exceeds red, and high overall brightness
    sky_init = (b > (r + 14.0)) & (brightness > 115.0) & (b > 100.0)

    # Clean up foliage leaves and small holes using PIL filters
    mask_im = Image.fromarray((sky_init * 255).astype(np.uint8), mode="L")
    mask_im = mask_im.filter(ImageFilter.MaxFilter(5))
    mask_im = mask_im.filter(ImageFilter.MinFilter(7))
    mask_im = mask_im.filter(ImageFilter.MaxFilter(3))

    # Calm the tree lines: fill the little sky gaps between leaves (an opening of the sky
    # removes sky specks), then blur + threshold so tree crowns read as smooth shapes
    # instead of an outline traced around every leaf.
    w0, h0 = mask_im.size
    small = mask_im.resize((max(1, w0 // 3), max(1, h0 // 3)), Image.Resampling.BILINEAR)
    small = small.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(9))
    small = small.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    mask_im = small.resize((w0, h0), Image.Resampling.BILINEAR).filter(ImageFilter.GaussianBlur(4))

    return np.asarray(mask_im) > 128


def extract_architectural_edges(
    gray_np: np.ndarray, sky_mask: np.ndarray
) -> np.ndarray:
    """
    Extract strong architectural edges (dome, columns, cornices) and
    silhouette rim lines strictly within the non-sky region.
    """
    h, w = gray_np.shape
    gf = gray_np.astype(np.float32)

    # Sobel kernels
    sobel_x = np.array([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], dtype=np.float32)
    sobel_y = np.array([[-1, -2, -1], [0, 0, 0], [1, 2, 1]], dtype=np.float32)

    pad_g = np.pad(gf, 1, mode="edge")
    gx = (
        pad_g[:-2, 2:]
        + 2 * pad_g[1:-1, 2:]
        + pad_g[2:, 2:]
        - pad_g[:-2, :-2]
        - 2 * pad_g[1:-1, :-2]
        - pad_g[2:, :-2]
    )
    gy = (
        pad_g[2:, :-2]
        + 2 * pad_g[2:, 1:-1]
        + pad_g[2:, 2:]
        - pad_g[:-2, :-2]
        - 2 * pad_g[:-2, 1:-1]
        - pad_g[:-2, 2:]
    )
    mag = np.sqrt(gx * gx + gy * gy)

    # Silhouette boundary between sky and non-sky
    sky_u8 = sky_mask.astype(np.uint8) * 255
    sky_im = Image.fromarray(sky_u8, mode="L")
    sky_dil = np.asarray(sky_im.filter(ImageFilter.MaxFilter(5))) > 0
    rim_mask = sky_dil & (~sky_mask)

    non_sky = ~sky_mask
    # High threshold for building edges to isolate clean geometry
    edges = np.zeros((h, w), dtype=np.uint8)

    # Silhouette rim line
    edges[rim_mask] = 180

    # Prominent architectural edges (filtered inside non-sky). Foliage is a dense field of
    # edges; architecture is sparse lines. Keep an edge only where the local edge density is low.
    strong = (mag > 130.0).astype(np.uint8) * 255
    density = np.asarray(
        Image.fromarray(strong, mode="L").filter(ImageFilter.BoxBlur(24))
    ).astype(np.float32) / 255.0
    building_interior = non_sky & (mag > 130.0) & (density < 0.045)
    edges[building_interior] = np.clip(mag[building_interior] * 1.2, 140, 240).astype(
        np.uint8
    )

    return edges


def main() -> None:
    start_time = time.time()
    np.random.seed(42)

    in_path = os.path.join("assets", "photos", "campus-1600.webp")
    if not os.path.isfile(in_path):
        print(f"Error: input file not found at {in_path}", file=sys.stderr)
        sys.exit(1)

    out_dir = os.path.join("assets", "art")
    os.makedirs(out_dir, exist_ok=True)
    out_2560 = os.path.join(out_dir, "engraving-2560.webp")
    out_1280 = os.path.join(out_dir, "engraving-1280.webp")

    # 1. Load photo and analyze dimensions
    orig_im = Image.open(in_path).convert("RGB")
    orig_w, orig_h = orig_im.size

    w_2560 = 2560
    h_2560 = int(round(orig_h * (w_2560 / orig_w)))

    # Working reference at 1280 for fast mask and feature extraction
    w_work = 1280
    h_work = int(round(orig_h * (w_work / orig_w)))
    work_im = orig_im.resize((w_work, h_work), Image.Resampling.LANCZOS)
    work_np = np.asarray(work_im)

    print(
        f"Processing campus photo: {orig_w}x{orig_h} -> Target: {w_2560}x{h_2560}..."
    )

    sky_mask_work = compute_sky_mask(work_np)

    # Upscale sky mask to target resolution 2560
    sky_mask_2560 = (
        np.asarray(
            Image.fromarray(
                (sky_mask_work * 255).astype(np.uint8), mode="L"
            ).resize((w_2560, h_2560), Image.Resampling.NEAREST)
        )
        > 128
    )

    # Edge map extraction at 2560
    photo_2560_gray = np.asarray(
        orig_im.resize((w_2560, h_2560), Image.Resampling.LANCZOS).convert("L")
    )
    edge_map = extract_architectural_edges(photo_2560_gray, sky_mask_2560)

    # 2. Design Van Gogh "Starry Night" vortices & stars
    # Vortex centres (cx, cy, strength, radius, direction)
    sky_y, sky_x = np.where(sky_mask_2560)
    if len(sky_x) == 0:
        print("Error: No sky region identified.", file=sys.stderr)
        sys.exit(1)

    min_x, max_x = np.min(sky_x), np.max(sky_x)
    min_y, max_y = np.min(sky_y), np.percentile(sky_y, 75)

    # Fixed deterministic vortex centers placed gracefully across sky
    vortices = [
        # (cx, cy, strength, core_radius, ccw_sign)
        (min_x + 0.18 * (max_x - min_x), min_y + 0.32 * (max_y - min_y), 4.5, 340, 1),
        (min_x + 0.40 * (max_x - min_x), min_y + 0.18 * (max_y - min_y), 5.2, 380, -1),
        (min_x + 0.65 * (max_x - min_x), min_y + 0.28 * (max_y - min_y), 4.8, 360, 1),
        (min_x + 0.85 * (max_x - min_x), min_y + 0.22 * (max_y - min_y), 4.0, 310, -1),
        (min_x + 0.32 * (max_x - min_x), min_y + 0.58 * (max_y - min_y), 3.8, 300, 1),
        (min_x + 0.78 * (max_x - min_x), min_y + 0.52 * (max_y - min_y), 3.5, 290, -1),
    ]

    # Additional small bright stars / moon centres
    stars = [
        (min_x + 0.15 * (max_x - min_x), min_y + 0.20 * (max_y - min_y), 28),
        (min_x + 0.28 * (max_x - min_x), min_y + 0.12 * (max_y - min_y), 20),
        (min_x + 0.48 * (max_x - min_x), min_y + 0.10 * (max_y - min_y), 24),
        (min_x + 0.58 * (max_x - min_x), min_y + 0.15 * (max_y - min_y), 22),
        (min_x + 0.73 * (max_x - min_x), min_y + 0.12 * (max_y - min_y), 32),  # Bright moon/star
        (min_x + 0.90 * (max_x - min_x), min_y + 0.16 * (max_y - min_y), 22),
        (min_x + 0.52 * (max_x - min_x), min_y + 0.38 * (max_y - min_y), 18),
        (min_x + 0.88 * (max_x - min_x), min_y + 0.40 * (max_y - min_y), 20),
    ]

    # Precompute vector field lookup on a moderately coarse grid for fast RK2
    field_step = 8
    fg_w = int(math.ceil(w_2560 / field_step)) + 1
    fg_h = int(math.ceil(h_2560 / field_step)) + 1
    gx_coords = np.arange(fg_w) * field_step
    gy_coords = np.arange(fg_h) * field_step
    grid_xx, grid_yy = np.meshgrid(gx_coords, gy_coords)

    # Base gentle left-to-right atmospheric drift
    vx_grid = np.full_like(grid_xx, 1.2, dtype=np.float32)
    vy_grid = np.full_like(grid_yy, 0.15, dtype=np.float32)

    # Add vortex contributions
    vortex_intensity_grid = np.zeros_like(grid_xx, dtype=np.float32)
    for cx, cy, strength, radius, sgn in vortices:
        dx = grid_xx - cx
        dy = grid_yy - cy
        dist_sq = dx * dx + dy * dy
        r = np.sqrt(dist_sq) + 1e-4

        # Rankine/Gaussian blended vortex profile
        v_mag = strength * (r / (radius * 0.4 + 1e-4)) * np.exp(-dist_sq / (2.0 * radius * radius))
        # Tangential vector: (-sgn * dy/r, sgn * dx/r)
        vx_grid += (-sgn * (dy / r) * v_mag).astype(np.float32)
        vy_grid += (sgn * (dx / r) * v_mag).astype(np.float32)

        vortex_intensity_grid += np.exp(-dist_sq / (2.0 * (radius * 0.7) ** 2)).astype(np.float32)

    # Normalize vectors
    speed = np.sqrt(vx_grid * vx_grid + vy_grid * vy_grid) + 1e-6
    vx_grid /= speed
    vy_grid /= speed

    def get_flow(px: float, py: float) -> tuple[float, float, float]:
        """Bilinear interpolation of vector field and vortex proximity."""
        gx = px / field_step
        gy = py / field_step
        ix = int(gx)
        iy = int(gy)
        if ix < 0 or ix >= fg_w - 1 or iy < 0 or iy >= fg_h - 1:
            return 1.0, 0.0, 0.0
        fx = gx - ix
        fy = gy - iy
        w00 = (1.0 - fx) * (1.0 - fy)
        w10 = fx * (1.0 - fy)
        w01 = (1.0 - fx) * fy
        w11 = fx * fy

        vx = (
            w00 * vx_grid[iy, ix]
            + w10 * vx_grid[iy, ix + 1]
            + w01 * vx_grid[iy + 1, ix]
            + w11 * vx_grid[iy + 1, ix + 1]
        )
        vy = (
            w00 * vy_grid[iy, ix]
            + w10 * vy_grid[iy, ix + 1]
            + w01 * vy_grid[iy + 1, ix]
            + w11 * vy_grid[iy + 1, ix + 1]
        )
        intense = (
            w00 * vortex_intensity_grid[iy, ix]
            + w10 * vortex_intensity_grid[iy, ix + 1]
            + w01 * vortex_intensity_grid[iy + 1, ix]
            + w11 * vortex_intensity_grid[iy + 1, ix + 1]
        )
        norm = math.hypot(vx, vy) + 1e-6
        return vx / norm, vy / norm, intense

    # 3. Streamlines integration with spatial occupancy grid
    print("Integrating engraved streamlines...")
    cell_size = 5.0  # Occupancy cell size in 2560 space (~2.5 px at 1280)
    occ_w = int(math.ceil(w_2560 / cell_size))
    occ_h = int(math.ceil(h_2560 / cell_size))
    occ_grid = np.zeros((occ_h, occ_w), dtype=np.int32)

    # Seed candidates across sky
    seed_spacing = 11.0
    seed_xs = np.arange(0, w_2560, seed_spacing)
    seed_ys = np.arange(0, h_2560, seed_spacing)
    seed_points = []
    for sy in seed_ys:
        for sx in seed_xs:
            jx = sx + np.random.uniform(-4.0, 4.0)
            jy = sy + np.random.uniform(-4.0, 4.0)
            ix = int(round(jx))
            iy = int(round(jy))
            if 0 <= ix < w_2560 and 0 <= iy < h_2560 and sky_mask_2560[iy, ix]:
                seed_points.append((jx, jy))

    # Shuffle seeds randomly
    np.random.shuffle(seed_points)

    streamlines = []  # List of (points, avg_brightness, width)
    line_id = 1
    ds = 2.4  # Step length (px)

    for sx, sy in seed_points:
        c_x = int(sx / cell_size)
        c_y = int(sy / cell_size)
        if (
            c_x < 0
            or c_x >= occ_w
            or c_y < 0
            or c_y >= occ_h
            or occ_grid[c_y, c_x] > 0
        ):
            continue

        # Determine line length: vortex centers get denser and slightly longer/swirling strokes
        _, _, init_intense = get_flow(sx, sy)
        target_len = int(np.random.uniform(50, 130) + 70 * min(init_intense, 1.2))

        # Integrate forward & backward
        for direction in [1.0, -1.0]:
            pts = [(sx, sy)]
            curr_x, curr_y = sx, sy
            line_id += 1
            occ_grid[c_y, c_x] = line_id

            for _ in range(target_len // 2):
                vx, vy, _ = get_flow(curr_x, curr_y)
                # RK2 step
                mid_x = curr_x + 0.5 * ds * direction * vx
                mid_y = curr_y + 0.5 * ds * direction * vy
                mid_vx, mid_vy, mid_int = get_flow(mid_x, mid_y)
                next_x = curr_x + ds * direction * mid_vx
                next_y = curr_y + ds * direction * mid_vy

                ix = int(round(next_x))
                iy = int(round(next_y))
                if not (0 <= ix < w_2560 and 0 <= iy < h_2560):
                    break
                if not sky_mask_2560[iy, ix]:
                    break

                ocx = int(next_x / cell_size)
                ocy = int(next_y / cell_size)
                if not (0 <= ocx < occ_w and 0 <= ocy < occ_h):
                    break

                val = occ_grid[ocy, ocx]
                if val != 0 and val != line_id:
                    # Occupied by another line -> stop to preserve engraving spacing
                    break

                occ_grid[ocy, ocx] = line_id
                pts.append((next_x, next_y))
                curr_x, curr_y = next_x, next_y

            if len(pts) > 6:
                b_val = int(min(255, 160 + 90 * min(init_intense, 1.0) + np.random.uniform(-15, 25)))
                line_w = 2 if init_intense > 0.4 else 1
                streamlines.append((pts, b_val, line_w))

    print(f"Generated {len(streamlines)} engraved flowing streamlines.")

    # 4. Render canvas on high-contrast black engraving plate
    # Black background
    canvas = Image.new("L", (w_2560, h_2560), color=0)
    draw = ImageDraw.Draw(canvas)

    # Draw Van Gogh concentric stars in the sky
    for star_x, star_y, max_r in stars:
        # Tight concentric engraved rings with radial tick-marks
        ring_radii = list(range(4, max_r + 1, 3))
        for r_val in ring_radii:
            bbox = [star_x - r_val, star_y - r_val, star_x + r_val, star_y + r_val]
            opacity = int(255 - 110 * (r_val / max_r))
            draw.ellipse(bbox, outline=opacity, width=1)
        # Small bright star core
        draw.ellipse([star_x - 2, star_y - 2, star_x + 2, star_y + 2], fill=255)

    # Draw flowing streamlines
    for pts, b_val, line_w in streamlines:
        if len(pts) >= 2:
            # Polyline drawing
            draw.line(pts, fill=b_val, width=line_w)

    # 5. Composite Building Silhouette & Architectural Engravings
    # Solid black silhouette for building and trees
    canvas_np = np.asarray(canvas).copy()
    canvas_np[~sky_mask_2560] = 0

    # Add architectural and silhouette rim lines
    canvas_np = np.maximum(canvas_np, edge_map)

    # 6. Subtle engraved vignette
    yy, xx = np.mgrid[0:h_2560, 0:w_2560].astype(np.float32)
    norm_x = (xx - w_2560 * 0.5) / (w_2560 * 0.5)
    norm_y = (yy - h_2560 * 0.5) / (h_2560 * 0.5)
    vignette = 1.0 - 0.22 * (norm_x * norm_x + norm_y * norm_y)
    vignette = np.clip(vignette, 0.72, 1.0)

    final_np = (canvas_np.astype(np.float32) * vignette).clip(0, 255).astype(np.uint8)
    final_2560 = Image.fromarray(final_np, mode="L")

    # Save 2560 webp
    final_2560.save(out_2560, "WEBP", quality=80)
    print(f"Saved: {out_2560} ({w_2560}x{h_2560})")

    # Downsample and save 1280 webp
    w_1280, h_1280 = 1280, round(final_2560.height * 1280 / final_2560.width)
    final_1280 = final_2560.resize((w_1280, h_1280), Image.Resampling.LANCZOS)
    final_1280.save(out_1280, "WEBP", quality=80)
    print(f"Saved: {out_1280} ({w_1280}x{h_1280})")

    elapsed = time.time() - start_time
    print(f"Completed engraving generation in {elapsed:.2f} seconds.")


if __name__ == "__main__":
    main()
