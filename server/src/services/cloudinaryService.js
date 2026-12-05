import { v2 as cloudinary } from "cloudinary";
import { PassThrough } from "node:stream";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export function uploadImageBuffer(buffer, folder = "agriconnect/products") {
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    throw new Error("Image storage is not configured.");
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image", allowed_formats: ["jpg", "jpeg", "png", "webp"], transformation: [{ width: 1600, height: 1600, crop: "limit" }] },
      (error, result) => error ? reject(error) : resolve({ url: result.secure_url, publicId: result.public_id }),
    );
    const input = new PassThrough();
    input.end(buffer);
    input.pipe(stream);
  });
}

export async function deleteImage(publicId) {
  if (!publicId) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
}
