import io
import json
import math

from flask import Flask, jsonify, render_template, request, send_file

from color_analysis import analyze_pixels, compare_colors, nearest_ral
from paint_studio import calculate_paint, paint_wall, suggest_colors
from wall_segmentation import select_wall

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024


@app.get("/")
def index():
    return render_template("index.html")


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify(error="Fotoğraf örneği çok büyük."), 413


@app.post("/api/analyze")
def analyze():
    if request.mimetype != "application/octet-stream":
        return jsonify(error="Piksel verisi bekleniyor."), 415
    if request.content_length is not None and request.content_length > 320 * 320 * 4:
        return jsonify(error="Fotoğraf örneği çok büyük."), 413
    pixels = request.get_data()
    if len(pixels) > 320 * 320 * 4:
        return jsonify(error="Fotoğraf örneği çok büyük."), 413
    try:
        return jsonify(analyze_pixels(pixels))
    except ValueError as error:
        return jsonify(error=str(error)), 400


def is_rgb(value):
    return (isinstance(value, list) and len(value) == 3
            and all(type(channel) is int and 0 <= channel <= 255 for channel in value))


@app.post("/api/ral")
def match_ral():
    rgb = request.get_json(silent=True)
    if not is_rgb(rgb):
        return jsonify(error="Geçerli bir RGB rengi seç."), 400
    return jsonify(nearest_ral(rgb))


@app.post("/api/compare")
def compare():
    colors = request.get_json(silent=True)
    if not isinstance(colors, list) or len(colors) != 2 or not all(map(is_rgb, colors)):
        return jsonify(error="Her iki fotoğraftan da bir renk seç."), 400
    difference = compare_colors(*colors)
    same_rgb = colors[0] == colors[1]
    if same_rgb:
        similarity = "Aynı renk"
    elif difference < 2:
        similarity = "Çok yakın tonlar"
    elif difference < 5:
        similarity = "Yakın tonlar"
    else:
        similarity = "Renk farkı var"
    return jsonify(delta_e=difference, same_rgb=same_rgb, similarity=similarity)


@app.post("/api/paint")
def paint():
    photo = request.files.get("photo")
    mask = request.files.get("mask")
    if photo is None:
        return jsonify(error="Bir oda fotoğrafı seç."), 400
    try:
        rgb = json.loads(request.form.get("rgb", "null"))
        points = json.loads(request.form.get("points", "null"))
        if not is_rgb(rgb):
            raise ValueError("Geçerli bir boya rengi seç.")
        result = paint_wall(photo.read(), points, rgb, mask.read() if mask is not None else None)
    except (ValueError, TypeError) as error:
        return jsonify(error=str(error)), 400
    return send_file(io.BytesIO(result), mimetype="image/png", max_age=0)


@app.post("/api/wall-mask")
def wall_mask():
    photo = request.files.get("photo")
    if photo is None:
        return jsonify(error="Bir oda fotoğrafı seç."), 400
    try:
        result = select_wall(photo.read())
    except ValueError as error:
        return jsonify(error=str(error)), 400
    except (OSError, RuntimeError):
        app.logger.exception("Otomatik duvar seçimi başarısız.")
        return jsonify(error="Otomatik seçim çalışmadı. Elle seçim yapabilirsin."), 503
    return send_file(io.BytesIO(result), mimetype="image/png", max_age=0)


@app.post("/api/harmony")
def harmony():
    rgb = request.get_json(silent=True)
    if not is_rgb(rgb):
        return jsonify(error="Geçerli bir RGB rengi seç."), 400
    return jsonify(suggest_colors(rgb))


@app.post("/api/paint-amount")
def paint_amount():
    values = request.get_json(silent=True)
    if not isinstance(values, dict):
        return jsonify(error="Alan, kat sayısı ve boya verimini gir."), 400
    area, coats, coverage = (values.get(key) for key in ("area", "coats", "coverage"))
    if not all(type(value) in (int, float) and 0 < value <= 1000000 and math.isfinite(value)
               for value in (area, coverage)) or type(coats) is not int or not 1 <= coats <= 10:
        return jsonify(error="Pozitif alan ve boya verimi ile 1–10 arasında kat sayısı gir."), 400
    if coverage < 0.01:
        return jsonify(error="Boya verimi en az 0,01 m²/L olmalı."), 400
    return jsonify(calculate_paint(area, coats, coverage))
