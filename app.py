from flask import Flask, jsonify, render_template, request

from color_analysis import analyze_pixels, compare_colors, nearest_ral

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 320 * 320 * 4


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
    try:
        return jsonify(analyze_pixels(request.get_data()))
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
    return jsonify(delta_e=compare_colors(*colors))
