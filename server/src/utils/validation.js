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
  phone: z.string().trim().min(9).max(20),
  nic: sriLankanNicSchema.optional(),
  farm: z.object({
    name: z.string().trim().min(2).max(120),
    district: z.string().trim().min(2).max(80),
    province: z.string().trim().min(2).max(80),
  }).optional(),
  preferredLanguage: z.enum(["en", "si", "ta"]).default("en"),
}).superRefine((value, context) => {
  if (value.role === "customer") {
    if (!value.customerType) context.addIssue({ code: "custom", path: ["customerType"], message: "Customer type is required." });
    if (!value.nic) context.addIssue({ code: "custom", path: ["nic"], message: "NIC format is required for customer registration." });
  }
  if (value.role === "farmer") {
    if (value.customerType) context.addIssue({ code: "custom", path: ["customerType"], message: "Farmers do not select a customer type." });
    if (!value.farm) context.addIssue({ code: "custom", path: ["farm"], message: "Farm details are required for farmer registration." });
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
