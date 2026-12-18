from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort

from paint_studio import decode_photo


MODEL_PATH = Path(__file__).with_name("models") / "pp-mobileseg-base.onnx"
WALL_CLASS = 0  # ADE20K: wall
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


@lru_cache(maxsize=1)
def load_wall_model():
    options = ort.SessionOptions()
    options.intra_op_num_threads = 4
    options.inter_op_num_threads = 1
    return ort.InferenceSession(MODEL_PATH.read_bytes(), options, providers=["CPUExecutionProvider"])


def refine_edges(image, mask):
    # Only pixels around the predicted boundary may change during GrabCut.
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    inside = cv2.erode(mask, kernel) > 0
    outside = cv2.dilate(mask, kernel) == 0
    if not np.any(inside) or not np.any(outside):
        return mask
    grab_mask = np.where(mask > 0, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8)
    grab_mask[inside] = cv2.GC_FGD
    grab_mask[outside] = cv2.GC_BGD
    models = [np.zeros((1, 65), np.float64) for _ in range(2)]
    try:
        cv2.grabCut(image, grab_mask, None, *models, 1, cv2.GC_INIT_WITH_MASK)
    except cv2.error:
        return mask
    return np.where((grab_mask == cv2.GC_FGD) | (grab_mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)


def select_wall(png):
    image = decode_photo(png)
    height, width = image.shape[:2]
    rgb = cv2.cvtColor(image, cv2.COLOR_BGRA2RGB)
    sample = cv2.resize(rgb, (512, 512), interpolation=cv2.INTER_LINEAR).astype(np.float32) / 255
    sample = np.ascontiguousarray(((sample - MEAN) / STD).transpose(2, 0, 1)[None])

    model = load_wall_model()
    logits = model.run(None, {model.get_inputs()[0].name: sample})[0][0]
    wall = (np.argmax(logits, axis=0) == WALL_CLASS).astype(np.uint8) * 255
    mask = cv2.resize(wall, (width, height), interpolation=cv2.INTER_NEAREST)
    mask[image[:, :, 3] == 0] = 0
    if not np.any(mask):
        raise ValueError("Fotoğrafta duvar bulunamadı. Elle seçim yapabilirsin.")
    mask = refine_edges(cv2.cvtColor(image, cv2.COLOR_BGRA2BGR), mask)
    mask[image[:, :, 3] == 0] = 0
    success, encoded = cv2.imencode(".png", mask)
    if not success or not np.any(mask):
        raise ValueError("Duvar seçimi oluşturulamadı. Elle seçim yapabilirsin.")
    return encoded.tobytes()
