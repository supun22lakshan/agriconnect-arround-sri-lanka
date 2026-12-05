import { z } from "zod";

export const sriLankanNicSchema = z.string().trim().refine((value) => {
  const normalized = value.toUpperCase();
  return /^\d{9}[VX]$/.test(normalized) || /^\d{12}$/.test(normalized);
}, "Enter a NIC in a supported Sri Lankan format.");

export const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
  role: z.enum(["farmer", "customer"]),
  customerType: z.enum(["retail", "wholesale"]).optional(),
  phone: z.string().trim().max(20).optional(),
  nic: sriLankanNicSchema.optional(),
  preferredLanguage: z.enum(["en", "si", "ta"]).default("en"),
}).superRefine((value, context) => {
  if (value.role === "customer" && !value.customerType) {
    context.addIssue({ code: "custom", path: ["customerType"], message: "Customer type is required." });
  }
  if (value.role === "farmer" && value.customerType) {
    context.addIssue({ code: "custom", path: ["customerType"], message: "Farmers do not select a customer type." });
  }
});

export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Please check the submitted information.",
        errors: result.error.issues.map(({ path, message }) => ({ field: path.join("."), message })),
      });
    }
    req.validatedBody = result.data;
    next();
  };
}
