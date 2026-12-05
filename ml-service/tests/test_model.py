import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image

from app.model import CropModel


class FakeInput:
    name = "pixel_values"
    shape = [1, 3, 224, 224]


class FakeOutput:
    shape = [1, 38]


class FakeSession:
    def get_inputs(self):
        return [FakeInput()]

    def get_outputs(self):
        return [FakeOutput()]

    def run(self, _outputs, feed):
        tensor = feed["pixel_values"]
        if tensor.shape != (1, 3, 224, 224):
            raise AssertionError("Unexpected preprocessed tensor shape")
        logits = np.zeros((1, 38), dtype=np.float32)
        logits[0, 7] = 4.0
        logits[0, 2] = 2.0
        logits[0, 1] = 1.0
        return [logits]


class CropModelTests(unittest.TestCase):
    def test_model_stays_disabled_until_label_order_is_confirmed(self):
        model = CropModel()
        with patch("app.model.MODEL_LABELS_CONFIRMED", False):
            model.load()
        self.assertFalse(model.ready)
        self.assertIn("label order", model.error)

    def test_prediction_preprocessing_and_top_three(self):
        model = CropModel()
        model.session = FakeSession()
        model.labels = [f"class_{index}" for index in range(38)]
        result = model.predict(Image.new("RGB", (480, 360), color=(80, 140, 60)))
        self.assertEqual(result["prediction"]["label"], "class_7")
        self.assertEqual(len(result["alternatives"]), 2)
        self.assertGreater(result["prediction"]["score"], 0.5)
        self.assertIn("not calibrated", result["score_note"])

    def test_invalid_model_output_is_rejected(self):
        class InvalidSession(FakeSession):
            def run(self, _outputs, feed):
                return [np.full((1, 38), np.nan, dtype=np.float32)]

        model = CropModel()
        model.session = InvalidSession()
        model.labels = [f"class_{index}" for index in range(38)]
        with self.assertRaisesRegex(RuntimeError, "invalid output tensor"):
            model.predict(Image.new("RGB", (224, 224)))


if __name__ == "__main__":
    unittest.main()
