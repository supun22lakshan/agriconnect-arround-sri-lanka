import test from "node:test";
import assert from "node:assert/strict";
import User from "../src/models/User.js";

const baseFarmer = {
  name: "Test Farmer",
  email: "farmer@example.com",
  passwordHash: "test-hash",
  role: "farmer",
  farm: {
    name: "Test Farm",
    district: "Colombo",
    province: "Western",
  },
};

test("farmer registration without GPS coordinates does not create an incomplete GeoJSON Point", () => {
  const user = new User(baseFarmer);
  const error = user.validateSync();

  assert.equal(error, undefined);
  assert.equal(user.toObject().farm.location, undefined);
});

test("accepts a valid GeoJSON Point using longitude-latitude order", () => {
  const user = new User({
    ...baseFarmer,
    email: "farmer-with-location@example.com",
    farm: {
      ...baseFarmer.farm,
      location: { type: "Point", coordinates: [79.8612, 6.9271] },
    },
  });

  assert.equal(user.validateSync(), undefined);
  assert.deepEqual(user.toObject().farm.location, {
    type: "Point",
    coordinates: [79.8612, 6.9271],
  });
});

test("rejects malformed GeoJSON coordinates", () => {
  const user = new User({
    ...baseFarmer,
    email: "farmer-invalid-location@example.com",
    farm: {
      ...baseFarmer.farm,
      location: { type: "Point", coordinates: [] },
    },
  });

  const error = user.validateSync();
  assert.ok(error);
  assert.ok(error.errors["farm.location.coordinates"]);
});
