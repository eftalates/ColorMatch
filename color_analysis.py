import json
from pathlib import Path

import cv2
import numpy as np


def hex_color(rgb):
    return "#" + "".join(f"{int(channel):02X}" for channel in rgb)


def to_lab(rgb):
    colors = np.asarray(rgb, dtype=np.float32).reshape(1, -1, 3) / 255
    return cv2.cvtColor(colors, cv2.COLOR_RGB2Lab)[0]


def analyze_pixels(rgba):
    if not rgba or len(rgba) % 4:
        raise ValueError("Piksel verisi eksik veya geçersiz.")

    pixels = np.frombuffer(rgba, dtype=np.uint8).reshape(-1, 4)
    rgb = pixels[pixels[:, 3] > 0, :3]
    if not len(rgb):
        raise ValueError("Fotoğrafta analiz edilecek görünür piksel yok.")

    cluster_count = min(5, len(np.unique(rgb, axis=0)))
    counts_by_color = {hex_color(rgb[0]): len(rgb)}
    if cluster_count > 1:
        criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.2)
        _, labels, centers = cv2.kmeans(
            rgb.astype(np.float32), cluster_count, None, criteria, 3, cv2.KMEANS_PP_CENTERS
        )
        # Different centers can round to the same display color.
        counts_by_color.clear()
        for center, count in zip(centers, np.bincount(labels.ravel(), minlength=cluster_count)):
            color = hex_color(np.rint(center))
            counts_by_color[color] = counts_by_color.get(color, 0) + int(count)
    palette = [
        {"hex": color, "percent": round(100 * count / len(rgb), 1)}
        for color, count in sorted(counts_by_color.items(), key=lambda item: (-item[1], item[0]))
    ]
    histogram = {
        name: np.bincount(rgb[:, index], minlength=256).tolist()
        for index, name in enumerate(("red", "green", "blue"))
    }
    return {"palette": palette, "histogram": histogram}


def load_ral_catalog():
    path = Path(__file__).with_name("data") / "ral-classic.json"
    catalog = json.loads(path.read_text(encoding="utf-8"))
    rgb = [tuple(bytes.fromhex(entry["hex"][1:])) for entry in catalog]
    return catalog, to_lab(rgb)


RAL_CATALOG, RAL_LAB = load_ral_catalog()


def nearest_ral(rgb):
    distances = np.linalg.norm(RAL_LAB - to_lab([rgb])[0], axis=1)
    return [
        {**RAL_CATALOG[index], "delta_e": round(float(distances[index]), 2)}
        for index in np.argsort(distances, kind="stable")[:5]
    ]


def compare_colors(first, second):
    first_lab, second_lab = to_lab([first, second])
    return round(float(np.linalg.norm(first_lab - second_lab)), 2)
