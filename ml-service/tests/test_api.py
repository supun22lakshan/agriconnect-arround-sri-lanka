import asyncio
import unittest
from io import BytesIO
from unittest.mock import patch

from fastapi import HTTPException
from PIL import Image
from starlette.datastructures import Headers, UploadFile

from app.main import diagnose_crop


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
