const ML_API_URL = (import.meta.env.VITE_ML_API_URL || "http://localhost:8001").replace(/\/$/, "");

export async function checkCropDoctorHealth() {
  const response = await fetch(`${ML_API_URL}/health`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "Crop diagnosis service is unavailable.");
  return data;
}

export async function submitCropImage(file) {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(`${ML_API_URL}/api/v1/crop-diagnosis`, { method: "POST", body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.detail || "Could not process the image.");
    error.status = response.status;
    throw error;
  }
  return data;
}
