import os
from io import BytesIO
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError

MAX_UPLOAD_MB = max(1, min(int(os.getenv("MAX_UPLOAD_MB", "8")), 12))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}
MODEL_PATH = Path(os.getenv("MODEL_PATH", "./models/crop_disease.onnx"))

app = FastAPI(
    title="AgriConnect Crop Doctor",
    description="Crop image validation and disease inference API. Advice is informational, not a substitute for local agricultural expertise.",
    version="0.2.0",
)
origins = [item.strip() for item in os.getenv("CLIENT_URL", "http://localhost:5173").split(",") if item.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health():
    return {
        "success": True,
        "service": "AgriConnect ML API",
        "model_ready": MODEL_PATH.is_file(),
        "max_upload_mb": MAX_UPLOAD_MB,
    }


@app.post("/api/v1/crop-diagnosis")
async def diagnose_crop(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=415, detail="Upload a JPG, PNG or WebP crop image.")

    content = await file.read(MAX_UPLOAD_BYTES + 1)
    await file.close()
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded image is empty.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail=f"Image must be {MAX_UPLOAD_MB} MB or smaller.")

    try:
        with Image.open(BytesIO(content)) as image:
            image.verify()
        with Image.open(BytesIO(content)) as image:
            width, height = image.size
            if width < 128 or height < 128:
                raise HTTPException(status_code=400, detail="Use a clearer image at least 128 × 128 pixels.")
            if width > 6000 or height > 6000:
                raise HTTPException(status_code=400, detail="Image dimensions must not exceed 6000 × 6000 pixels.")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(status_code=400, detail="The file is not a valid supported image.")

    if not MODEL_PATH.is_file():
        raise HTTPException(
            status_code=503,
            detail="The crop-disease model is not installed yet. Image validation succeeded, but no diagnosis was generated.",
        )

    # Inference is deliberately disabled until a verified, licensed model and
    # its label map are installed and evaluated for the supported crop classes.
    raise HTTPException(
        status_code=503,
        detail="A model file is present, but a validated inference adapter is not configured. No diagnosis was generated.",
    )
