import asyncio
import unittest
from io import BytesIO
from unittest.mock import PropertyMock, patch

from fastapi import HTTPException
from PIL import Image
from starlette.datastructures import Headers, UploadFile

from app.main import diagnose_crop, health


def make_upload(image_bytes: bytes, content_type: str = "image/jpeg") -> UploadFile:
    return UploadFile(
        filename="crop-image.jpg",
        file=BytesIO(image_bytes),
        headers=Headers({"content-type": content_type}),
    )


def make_image_bytes(size=(256, 256), image_format="JPEG") -> bytes:
    buffer = BytesIO()
    Image.new("RGB", size, color=(80, 140, 60)).save(buffer, format=image_format)
    return buffer.getvalue()


class CropDiagnosisApiTests(unittest.TestCase):
    def test_health_reports_unverified_model_gate(self):
        with (
            patch("app.main.crop_model.load"),
            patch("app.model.CropModel.ready", new_callable=PropertyMock, return_value=False),
            patch("app.main.crop_model.error", "Model label order has not been confirmed."),
            patch("app.main.os.getenv", side_effect=lambda key, default=None: "false" if key == "MODEL_LABELS_CONFIRMED" else default),
        ):
            result = health()
        self.assertTrue(result["success"])
        self.assertFalse(result["model_ready"])
        self.assertEqual(result["model_status"], "disabled_unverified")
        self.assertIn("label order", result["model_message"])

    def test_health_reports_ready_model(self):
        with (
            patch("app.main.crop_model.load"),
            patch("app.model.CropModel.ready", new_callable=PropertyMock, return_value=True),
            patch("app.main.crop_model.error", None),
        ):
            result = health()
        self.assertEqual(result["model_status"], "ready")
        self.assertIsNone(result["model_message"])

    def test_health_reports_load_failure_after_gate_is_enabled(self):
        with (
            patch("app.main.crop_model.load"),
            patch("app.model.CropModel.ready", new_callable=PropertyMock, return_value=False),
            patch("app.main.crop_model.error", "Could not load crop model: RuntimeError"),
            patch("app.main.os.getenv", side_effect=lambda key, default=None: "true" if key == "MODEL_LABELS_CONFIRMED" else default),
        ):
            result = health()
        self.assertEqual(result["model_status"], "load_failed")
        self.assertIn("RuntimeError", result["model_message"])

    def test_rejects_unsupported_content_type(self):
        upload = make_upload(b"not-an-image", "application/pdf")
        with self.assertRaises(HTTPException) as context:
            asyncio.run(diagnose_crop(file=upload))
        self.assertEqual(context.exception.status_code, 415)

    def test_rejects_empty_upload(self):
        upload = make_upload(b"")
        with self.assertRaises(HTTPException) as context:
            asyncio.run(diagnose_crop(file=upload))
        self.assertEqual(context.exception.status_code, 400)

    def test_rejects_invalid_image_bytes(self):
        upload = make_upload(b"this is not a valid image")
        with self.assertRaises(HTTPException) as context:
            asyncio.run(diagnose_crop(file=upload))
        self.assertEqual(context.exception.status_code, 400)

    def test_rejects_images_below_minimum_dimensions(self):
        upload = make_upload(make_image_bytes(size=(64, 64)))
        with self.assertRaises(HTTPException) as context:
            asyncio.run(diagnose_crop(file=upload))
        self.assertEqual(context.exception.status_code, 400)
        self.assertIn("128", context.exception.detail)

    def test_returns_preliminary_prediction_for_valid_image(self):
        upload = make_upload(make_image_bytes())
        prediction = {
            "status": "needs_review",
            "prediction": {"label": "Tomato___Early_blight", "score": 0.42},
            "alternatives": [],
            "score_note": "Scores are not calibrated.",
        }
        with patch("app.main.crop_model.predict", return_value=prediction):
            result = asyncio.run(diagnose_crop(file=upload))
        self.assertTrue(result["success"])
        self.assertEqual(result["prediction"]["label"], "Tomato___Early_blight")
        self.assertIn("preliminary", result["message"])


if __name__ == "__main__":
    unittest.main()
