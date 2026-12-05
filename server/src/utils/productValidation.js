import { z } from "zod";

const imageUrlSchema = z.string().url().max(2048);

export const createProductSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().default(""),
  category: z.string().trim().min(2).max(80),
  stockQuantity: z.coerce.number().finite().positive().max(100000000),
  unit: z.enum(["kg", "g", "unit", "bag", "crate"]),
  retailPrice: z.coerce.number().finite().nonnegative().max(100000000),
  wholesalePrice: z.coerce.number().finite().nonnegative().max(100000000),
  wholesaleMinimumQuantity: z.coerce.number().int().positive().max(1000000).default(10),
  district: z.string().trim().min(2).max(80),
  freshnessDate: z.coerce.date().refine((date) => date.getTime() > Date.now(), "Freshness date must be in the future."),
});

export const updateProductSchema = createProductSchema.omit({ stockQuantity: true }).partial().extend({
  status: z.enum(["available", "hidden"]).optional(),
});

export function parseProductInput(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Please check the product details.",
        errors: result.error.issues.map(({ path, message }) => ({ field: path.join("."), message })),
      });
    }
    req.validatedProduct = result.data;
    next();
  };
}

export function validImageUrl(value) {
  return imageUrlSchema.safeParse(value).success;
}
