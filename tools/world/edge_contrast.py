"""Measure lower silhouette contrast in compare.cjs --mobile --markers captures."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image


def contrast(path):
    with Image.open(path) as image:
        mask = np.asarray(image.convert("L")) > 127
    with Image.open(path.with_name(path.name.replace("-mask.png", ".png"))) as image:
        rgb = np.asarray(image.convert("RGB"), dtype=float)
    if mask.shape != rgb.shape[:2] or not mask.any():
        raise ValueError(f"Invalid silhouette: {path}")
    # Simulate a digital dimmer in sRGB, not measured display luminance.
    luma = rgb @ np.array([0.2126, 0.7152, 0.0722]) * 0.4
    ys = np.flatnonzero(mask.any(axis=1))
    rows = ys[ys >= (ys[0] + ys[-1]) // 2]
    left = mask[rows].argmax(axis=1)
    right = mask.shape[1] - 1 - mask[rows, ::-1].argmax(axis=1)
    valid = (right - left >= 10) & (left >= 4) & (right + 4 < mask.shape[1])
    if not valid.any():
        raise ValueError(f"No usable rows: {path}")
    y, l, r = rows[valid], left[valid], right[valid]
    inside = np.r_[luma[y, l + 4], luma[y, r - 4]]
    outside = np.r_[luma[y, l - 4], luma[y, r + 4]]
    return np.abs(inside - outside).mean()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    files = sorted(parser.parse_args().directory.glob("*-mask.png"))
    if not files:
        parser.error("No masks. Pass the before or after directory.")
    for file in files:
        print(file.name.removesuffix("-mask.png"), f"{contrast(file):.2f}")
