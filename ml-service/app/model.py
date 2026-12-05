import json
import os
from pathlib import Path

import numpy as np
import onnxruntime as ort
from huggingface_hub import hf_hub_download
from PIL import Image

MODEL_REPO = os.getenv("MODEL_REPO_ID", "amritrajbhagat31/plant-disease-vit")
MODEL_REVISION = os.getenv("MODEL_REVISION", "78f9620")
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
        try:
            labels = json.loads(LABELS_PATH.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            self.error = "Model label map could not be read."
            return
        if not isinstance(labels, list) or len(labels) != 38 or not all(isinstance(x, str) and x for x in labels):
            self.error = "Expected a verified 38-class label map."
            return
        try:
            model_file = MODEL_PATH or hf_hub_download(
                repo_id=MODEL_REPO,
                filename=MODEL_FILENAME,
                revision=MODEL_REVISION,
            )
            options = ort.SessionOptions()
            options.intra_op_num_threads = 2
            session = ort.InferenceSession(
                model_file,
                sess_options=options,
                providers=["CPUExecutionProvider"],
            )
            input_shape = session.get_inputs()[0].shape
            output_shape = session.get_outputs()[0].shape
            if len(input_shape) != 4 or input_shape[1:] != [3, 224, 224]:
                self.error = "Model input shape does not match expected NCHW 224 x 224 RGB."
                return
            if len(output_shape) != 2 or output_shape[-1] != len(labels):
                self.error = "Model output shape does not match the configured label map."
                return
            self.labels = labels
            self.session = session
            self.error = None
        except Exception as exc:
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
        output = self.session.run(None, {input_name: tensor})[0]
        logits = np.asarray(output, dtype=np.float64)
        if logits.shape != (1, len(self.labels)) or not np.isfinite(logits).all():
            raise RuntimeError("Model returned an invalid output tensor.")
        logits = logits[0]
        logits -= np.max(logits)
        scores = np.exp(logits)
        total = np.sum(scores)
        if not np.isfinite(total) or total <= 0:
            raise RuntimeError("Model returned invalid classification scores.")
        scores /= total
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
