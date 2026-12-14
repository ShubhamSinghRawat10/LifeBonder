import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { BloodRequest } from "./BloodRequest.js";

const requiredRequest = () => new BloodRequest({
  requester: new mongoose.Types.ObjectId(),
  donor: new mongoose.Types.ObjectId(),
  donorOwner: new mongoose.Types.ObjectId(),
  donorName: "Donor",
  requesterName: "Requester",
  requesterPhone: "+911234567890",
  recipientName: "Patient",
  bloodGroup: "O+",
  units: 2,
  hospital: "City Hospital",
  state: "Delhi",
  city: "New Delhi",
  neededBy: new Date(Date.now() + 60_000),
  urgency: "Urgent",
});

test("blood request accepts the minimum private request fields", () => {
  assert.equal(requiredRequest().validateSync(), undefined);
});

test("blood request validates unit count, blood group, and urgency", () => {
  const request = requiredRequest();
  request.units = 21;
  request.bloodGroup = "invalid";
  request.urgency = "Whenever";
  const error = request.validateSync();
  assert.ok(error.errors.units);
  assert.ok(error.errors.bloodGroup);
  assert.ok(error.errors.urgency);
});

test("blood request requires hospital and requester contact", () => {
  const request = requiredRequest();
  request.hospital = "";
  request.requesterPhone = "";
  const error = request.validateSync();
  assert.ok(error.errors.hospital);
  assert.ok(error.errors.requesterPhone);
});
