import mongoose from "mongoose";
import { BloodRequest } from "../models/BloodRequest.js";
import { Donor } from "../models/Donor.js";
import { User } from "../models/User.js";

const publicRequest = (request) => ({
  id: String(request._id || request.id),
  donorName: request.donorName,
  requesterName: request.requesterName,
  requesterPhone: request.requesterPhone,
  recipientName: request.recipientName,
  bloodGroup: request.bloodGroup,
  units: request.units,
  hospital: request.hospital,
  state: request.state,
  city: request.city,
  neededBy: request.neededBy,
  urgency: request.urgency,
  status: request.status,
  createdAt: request.createdAt,
  respondedAt: request.respondedAt,
});

export async function createBloodRequest(req, res) {
  const body = req.body || {};
  const user = await User.findById(req.user.id).select("name");
  if (!user) return res.status(401).json({ message: "Please sign in again." });
  if (!mongoose.isValidObjectId(body.donorId)) return res.status(400).json({ message: "Choose a valid donor." });
  if (!/^\+?[0-9\s()-]{8,20}$/.test(String(body.requesterPhone || ""))) {
    return res.status(400).json({ message: "Enter a valid contact phone number." });
  }
  const neededBy = new Date(body.neededBy);
  if (!Number.isFinite(neededBy.getTime()) || neededBy < new Date(Date.now() - 60_000)) {
    return res.status(400).json({ message: "Choose a current or future date and time." });
  }
  const donor = await Donor.findOne({
    _id: body.donorId,
    isAvailable: true,
    publicListingConsent: true,
    acceptRequests: true,
    owner: { $exists: true },
  }).select("owner name");
  if (!donor) return res.status(404).json({ message: "This donor cannot receive requests right now." });
  if (String(donor.owner) === req.user.id) return res.status(400).json({ message: "You cannot send a request to your own donor profile." });

  const request = await BloodRequest.create({
    requester: req.user.id,
    donor: donor._id,
    donorOwner: donor.owner,
    donorName: donor.name,
    requesterName: String(body.requesterName || user.name).trim(),
    requesterPhone: String(body.requesterPhone).trim(),
    recipientName: body.recipientName,
    bloodGroup: body.bloodGroup,
    units: Number(body.units),
    hospital: body.hospital,
    state: body.state,
    city: body.city,
    neededBy,
    urgency: body.urgency,
  });
  res.status(201).json({ id: request.id, message: "Your request was sent privately to the selected donor." });
}

export async function listMyRequests(req, res) {
  const requests = await BloodRequest.find({ requester: req.user.id }).sort({ createdAt: -1 }).limit(100).lean();
  res.json(requests.map(publicRequest));
}

export async function listDonorInbox(req, res) {
  const profile = await Donor.findOne({ owner: req.user.id }).select("_id");
  if (!profile) return res.status(404).json({ message: "Create a donor profile to receive blood requests." });
  const requests = await BloodRequest.find({ donorOwner: req.user.id }).sort({ createdAt: -1 }).limit(100).lean();
  res.json(requests.map(publicRequest));
}

export async function updateRequestStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Request not found." });
  const { status } = req.body || {};
  if (!["accepted", "declined", "cancelled"].includes(status)) {
    return res.status(400).json({ message: "Choose accepted, declined, or cancelled." });
  }
  const request = await BloodRequest.findById(req.params.id);
  if (!request) return res.status(404).json({ message: "Request not found." });
  const isRequester = String(request.requester) === req.user.id;
  const isDonor = String(request.donorOwner) === req.user.id;
  if (!isRequester && !isDonor) return res.status(404).json({ message: "Request not found." });
  if (request.status !== "pending") return res.status(409).json({ message: "This request has already been resolved." });
  if (status === "cancelled" && !isRequester) return res.status(403).json({ message: "Only the requester can cancel this request." });
  if (status !== "cancelled" && !isDonor) return res.status(403).json({ message: "Only the selected donor can respond." });
  const updated = await BloodRequest.findOneAndUpdate(
    { _id: request._id, status: "pending", ...(status === "cancelled" ? { requester: req.user.id } : { donorOwner: req.user.id }) },
    { $set: { status, respondedAt: new Date() } },
    { new: true }
  );
  if (!updated) return res.status(409).json({ message: "This request has already been resolved." });
  res.json({ id: updated.id, status: updated.status, message: "Request status updated." });
}
