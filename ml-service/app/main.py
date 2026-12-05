from fastapi import FastAPI

app = FastAPI(
    title="AgriConnect Crop Doctor",
    description="Crop image analysis service foundation. Predictions are advisory only.",
    version="0.1.0",
)

@app.get("/health")
def health():
    return {"success": True, "service": "AgriConnect ML API", "model_ready": False}
