import json
import os
from pathlib import Path

import numpy as np
import onnxruntime as ort
from huggingface_hub import hf_hub_download
from PIL import Image, ImageOps

MODEL_REPO = os.getenv("MODEL_REPO_ID", "amritrajbhagat31/plant-disease-vit")
MODEL_FILENAME = os.getenv("MODEL_FILENAME", "model_int8.onnx")
LABELS_PATH = Path(os.getenv("MODEL_LABELS_PATH", str(Path(__file__).with_name("labels.json"))))
MODEL_PATH = os.getenv("MODEL_PATH", "")
MODEL_LABELS_CONFIRMED = os.getenv("MODEL_LABELS_CONFIRMED", "false").lower() == "true"
LOW_SCORE_REVIEW_THRESHOLD = 0.60


class CropModel:
    def __init__(self):
        self.session = None
        self.labels = []
        self.error = None

    def load(self):
        if self.session is not None:
            return
        if not MODEL_LABELS_CONFIRMED:
            self.error = "Model label order has not been confirmed by the operator."
            return
        if not LABELS_PATH.is_file():
            self.error = "Model label map is missing."
            return
        self.labels = json.loads(LABELS_PATH.read_text(encoding="utf-8"))
        if not isinstance(self.labels, list) or len(self.labels) != 38 or not all(isinstance(x, str) for x in self.labels):
            self.error = "Expected a verified 38-class label map."
            return
        try:
            model_file = MODEL_PATH or hf_hub_download(repo_id=MODEL_REPO, filename=MODEL_FILENAME)
            options = ort.SessionOptions()
            options.intra_op_num_threads = 2
            self.session = ort.InferenceSession(model_file, sess_options=options, providers=["CPUExecutionProvider"])
            output_shape = self.session.get_outputs()[0].shape
            if isinstance(output_shape[-1], int) and output_shape[-1] != len(self.labels):
                self.session = None
                self.error = "Model output count does not match the configured label map."
        except Exception as exc:
            self.session = None
            self.error = f"Could not load crop model: {type(exc).__name__}"

    @property
    def ready(self):
        return self.session is not None and len(self.labels) == 38

    def predict(self, image: Image.Image):
        self.load()
        if not self.ready:
            raise RuntimeError(self.error or "Crop model is not ready.")

        image = image.convert("RGB")
        width, height = image.size
        scale = 256 / min(width, height)
        resized = image.resize((round(width * scale), round(height * scale)), Image.Resampling.BICUBIC)
        left = (resized.width - 224) // 2
        top = (resized.height - 224) // 2
        cropped = resized.crop((left, top, left + 224, top + 224))
        array = np.asarray(cropped, dtype=np.float32) / 255.0
        mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
        std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
        tensor = ((array - mean) / std).transpose(2, 0, 1)[None, ...].astype(np.float32)

        input_name = self.session.get_inputs()[0].name
        logits = self.session.run(None, {input_name: tensor})[0][0].astype(np.float64)
        logits -= np.max(logits)
        scores = np.exp(logits)
        scores /= np.sum(scores)
        top_indices = np.argsort(scores)[::-1][:3]
        top_predictions = [
            {"label": self.labels[int(index)], "score": round(float(scores[index]), 4)}
            for index in top_indices
        ]
        best = top_predictions[0]
        return {
            "status": "needs_review" if best["score"] < LOW_SCORE_REVIEW_THRESHOLD else "model_prediction",
            "prediction": best,
            "alternatives": top_predictions[1:],
            "score_note": "Scores are model outputs, not calibrated probabilities or a confirmed diagnosis.",
            "field_validation": "Not independently validated for Sri Lankan farms or all local varieties.",
        }


crop_model = CropModel()
