import colorsys
import struct
from decimal import Decimal, ROUND_CEILING

import cv2
import numpy as np

from color_analysis import hex_color, to_lab


def decode_png(png, flags=cv2.IMREAD_UNCHANGED):
    # PNG boyutunu kodu çözmeden önce kontrol et.
    if len(png) < 24 or png[:8] != b"\x89PNG\r\n\x1a\n" or png[12:16] != b"IHDR":
        raise ValueError("Geçerli bir PNG fotoğrafı gerekiyor.")
    width, height = struct.unpack(">II", png[16:24])
    if not (1 <= width <= 1000 and 1 <= height <= 1000):
        raise ValueError("Fotoğraf boyutu en fazla 1000 piksel olabilir.")
    image = cv2.imdecode(np.frombuffer(png, np.uint8), flags)
    if image is None or image.shape[:2] != (height, width):
        raise ValueError("Fotoğraf açılamadı.")
    if image.dtype != np.uint8:
        raise ValueError("8 bitlik bir fotoğraf seç.")
    return image


def decode_photo(png):
    image = decode_png(png)
    if image.ndim == 2:
        image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGRA)
    elif image.shape[2] == 3:
        image = cv2.cvtColor(image, cv2.COLOR_BGR2BGRA)
    return image


def polygon_mask(points, width, height):
    if not isinstance(points, list) or not 3 <= len(points) <= 100:
        raise ValueError("Duvarın çevresinde en az üç nokta seç.")
    if not all(isinstance(point, list) and len(point) == 2
               and all(type(value) is int for value in point)
               and 0 <= point[0] < width and 0 <= point[1] < height for point in points):
        raise ValueError("Seçim noktaları fotoğraf sınırları içinde olmalı.")
    polygon = np.array(points, dtype=np.int32)
    if len(set(map(tuple, points))) < 3 or cv2.contourArea(polygon) == 0:
        raise ValueError("Boyanacak duvar alanını çevreleyen noktalar seç.")

    mask = np.zeros((height, width), dtype=np.uint8)
    cv2.fillPoly(mask, [polygon], 255)
    return mask


def paint_wall(png, points, rgb, mask_png=None):
    image = decode_photo(png)
    height, width = image.shape[:2]
    if mask_png is None:
        mask = polygon_mask(points, width, height)
    else:
        mask = decode_png(mask_png, cv2.IMREAD_GRAYSCALE)
        if mask.shape != (height, width):
            raise ValueError("Duvar maskesi fotoğrafla aynı boyutta olmalı.")
    selected = (mask >= 128) & (image[:, :, 3] > 0)
    if not np.any(selected):
        raise ValueError("Seçili bölgede görünür piksel bulunamadı.")

    original = image[selected, :3].astype(np.float32).reshape(1, -1, 3) / 255
    lab = cv2.cvtColor(original, cv2.COLOR_BGR2Lab)
    target_l, target_a, target_b = to_lab([rgb])[0]
    # Duvarın mevcut parlaklık farklarını yeni boya renginde koru.
    light = lab[:, :, 0]
    lab[:, :, 0] = np.clip(target_l + light - np.median(light), 0, 100)
    lab[:, :, 1] = target_a
    lab[:, :, 2] = target_b
    painted = cv2.cvtColor(lab, cv2.COLOR_Lab2BGR)[0]
    image[selected, :3] = np.clip(np.rint(painted * 255), 0, 255).astype(np.uint8)
    success, encoded = cv2.imencode(".png", image)
    if not success:
        raise ValueError("Boyalı fotoğraf oluşturulamadı.")
    return encoded.tobytes()


def suggest_colors(rgb):
    hue, saturation, value = colorsys.rgb_to_hsv(*(channel / 255 for channel in rgb))
    if saturation < 0.08:
        palette = [
            ("Sıcak nötr", 35 / 360, 0.22, 0.88),
            ("Soğuk nötr", 205 / 360, 0.18, 0.72),
            ("Açık ton", hue, saturation, min(1, value * 0.72 + 0.28)),
            ("Koyu ton", hue, saturation, value * 0.7),
        ]
    else:
        palette = [
            ("Tamamlayıcı", hue + 0.5, saturation * 0.75, value),
            ("Komşu ton 1", hue - 30 / 360, saturation, value),
            ("Komşu ton 2", hue + 30 / 360, saturation, value),
            ("Açık ton", hue, saturation * 0.55, min(1, value * 0.7 + 0.3)),
        ]
    return [
        {"name": name, "hex": hex_color(round(channel * 255) for channel in colorsys.hsv_to_rgb(h % 1, s, v))}
        for name, h, s, v in palette
    ]


def calculate_paint(area, coats, coverage):
    liters = Decimal(str(area)) * coats / Decimal(str(coverage))
    return {
        "liters": float(liters.quantize(Decimal("0.01"), rounding=ROUND_CEILING)),
        "whole_liters": int(liters.to_integral_value(rounding=ROUND_CEILING)),
    }
