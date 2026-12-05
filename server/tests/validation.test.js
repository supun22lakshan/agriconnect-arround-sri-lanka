import test from "node:test";
import assert from "node:assert/strict";
import { registrationSchema, sriLankanNicSchema } from "../src/utils/validation.js";
import { createProductSchema, updateProductSchema, validImageUrl } from "../src/utils/productValidation.js";

test("accepts supported Sri Lankan NIC formats", () => {
  assert.equal(sriLankanNicSchema.safeParse("123456789V").success, true);
  assert.equal(sriLankanNicSchema.safeParse("200012345678").success, true);
  assert.equal(sriLankanNicSchema.safeParse("12345").success, false);
});

test("requires customer type and NIC for customer registration", () => {
  const result = registrationSchema.safeParse({
    name: "Test Customer",
    email: "customer@example.com",
    password: "a-secure-password",
    role: "customer",
    phone: "0712345678",
  });
  assert.equal(result.success, false);
  assert.ok(result.error.issues.some((issue) => issue.path[0] === "customerType"));
  assert.ok(result.error.issues.some((issue) => issue.path[0] === "nic"));
});

test("requires farm details and rejects customer type for farmers", () => {
  const result = registrationSchema.safeParse({
    name: "Test Farmer",
    email: "farmer@example.com",
    password: "a-secure-password",
    role: "farmer",
    phone: "0712345678",
  });
  assert.equal(result.success, false);
  assert.ok(result.error.issues.some((issue) => issue.path[0] === "farm"));
});

test("defaults preferred language to English", () => {
  const result = registrationSchema.safeParse({
    name: "Test Customer",
    email: "customer@example.com",
    password: "a-secure-password",
    role: "customer",
    customerType: "retail",
    phone: "0712345678",
    nic: "123456789V",
  });
  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.preferredLanguage, "en");
});

test("accepts valid product input and coerces numeric fields", () => {
  const result = createProductSchema.safeParse({
    title: "Fresh Tomatoes",
    description: "Locally grown",
    category: "Vegetables",
    stockQuantity: "25",
    unit: "kg",
    retailPrice: "450",
    wholesalePrice: "380",
    district: "Colombo",
    freshnessDate: new Date(Date.now() + 86_400_000).toISOString(),
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.stockQuantity, 25);
    assert.equal(result.data.wholesaleMinimumQuantity, 10);
  }
});

test("rejects negative product prices and invalid stock quantities", () => {
  const result = createProductSchema.safeParse({
    title: "Fresh Tomatoes",
    category: "Vegetables",
    stockQuantity: "-2",
    unit: "kg",
    retailPrice: "-1",
    wholesalePrice: "380",
    district: "Colombo",
    freshnessDate: new Date(Date.now() + 86_400_000).toISOString(),
  });
  assert.equal(result.success, false);
});

test("allows partial product updates without requiring create fields", () => {
  assert.equal(updateProductSchema.safeParse({ status: "hidden" }).success, true);
  assert.equal(updateProductSchema.safeParse({ status: "unknown" }).success, false);
});

test("accepts only valid image URLs", () => {
  assert.equal(validImageUrl("https://images.example.com/tomato.jpg"), true);
  assert.equal(validImageUrl("not-a-url"), false);
});
