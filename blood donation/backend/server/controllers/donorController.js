import { Donor } from "../models/Donor.js";
import { buildLocation, parseCoordinate } from "../utils/geo.js";
import { toPublicDonor } from "../utils/publicDonor.js";
import { User } from "../models/User.js";
import { BloodRequest } from "../models/BloodRequest.js";

export async function createDonor(req, res) {
  const body = req.body || {};
  const user = await User.findById(req.user.id).select("name email");
  if (!user) return res.status(401).json({ message: "Please sign in again." });
  if (String(body.email || "").toLowerCase() !== user.email) {
    return res.status(400).json({ message: "Donor email must match your signed-in account." });
  }
  if (body.publicListingConsent !== true) {
    return res.status(400).json({ message: "Consent to appear in the donor directory is required." });
  }
  const longitude = parseCoordinate(body.longitude);
  const latitude = parseCoordinate(body.latitude);
  if ((body.longitude != null || body.latitude != null) &&
      buildLocation(longitude, latitude) === undefined) {
    return res.status(400).json({ message: "Please provide valid latitude and longitude coordinates." });
  }

  if (body.sharePhone === true && !body.phone) {
    return res.status(400).json({ message: "Add a phone number to enable direct contact." });
  }
  const allowedFields = ["name", "email", "phone", "age", "blood_group", "state", "city"];
  const donorData = Object.fromEntries(allowedFields.map((field) => [field, body[field]]));
  if (body.sharePhone !== true) donorData.phone = undefined;
  const donor = await Donor.create({
    ...donorData,
    owner: user._id,
    location: buildLocation(longitude, latitude),
    publicListingConsent: true,
    sharePhone: body.sharePhone === true,
    acceptRequests: body.acceptRequests === true,
  });

  // Never echo registration data, credentials, contact information, or location.
  res.status(201).json({ id: donor.id, message: "Donor registration received." });
}

export async function getMyDonorProfile(req, res) {
  const donor = await Donor.findOne({ owner: req.user.id });
  if (!donor) return res.status(404).json({ message: "No donor profile is linked to this account." });
  res.json({
    id: donor.id,
    name: donor.name,
    email: donor.email,
    phone: donor.phone,
    age: donor.age,
    blood_group: donor.blood_group,
    state: donor.state,
    city: donor.city,
    isAvailable: donor.isAvailable,
    publicListingConsent: donor.publicListingConsent,
    sharePhone: donor.sharePhone,
    acceptRequests: donor.acceptRequests,
    hasLocation: Boolean(donor.location?.coordinates?.length),
  });
}

export async function updateMyDonorProfile(req, res) {
  const allowed = ["name", "phone", "age", "blood_group", "state", "city", "isAvailable", "publicListingConsent", "sharePhone", "acceptRequests"];
  const updates = Object.fromEntries(allowed.filter((key) => req.body?.[key] !== undefined).map((key) => [key, req.body[key]]));
  if (req.body?.longitude !== undefined || req.body?.latitude !== undefined) {
    const location = buildLocation(parseCoordinate(req.body.longitude), parseCoordinate(req.body.latitude));
    if (!location) return res.status(400).json({ message: "Please provide valid latitude and longitude coordinates." });
    updates.location = location;
  }
  const clearLocation = req.body?.clearLocation === true;
  if (clearLocation) delete updates.location;
  if (updates.publicListingConsent === false) updates.isAvailable = false;
  if (updates.acceptRequests === false || updates.publicListingConsent === false || updates.isAvailable === false) {
    await BloodRequest.updateMany(
      { donorOwner: req.user.id, status: "pending" },
      { $set: { status: "cancelled", respondedAt: new Date() } }
    );
  }
  if (updates.sharePhone === false) updates.phone = "";
  if (updates.sharePhone === true && !(updates.phone || req.body?.phone)) {
    return res.status(400).json({ message: "Add a phone number before sharing it." });
  }
  if (updates.sharePhone === true && !updates.phone && req.body?.phone) updates.phone = req.body.phone;
  if (updates.phone && !/^\+?[0-9\s()-]{8,20}$/.test(String(updates.phone))) {
    return res.status(400).json({ message: "Enter a valid phone number." });
  }
  if (updates.age !== undefined && (!Number.isInteger(Number(updates.age)) || Number(updates.age) < 18 || Number(updates.age) > 65)) {
    return res.status(400).json({ message: "Age must be between 18 and 65." });
  }
  const existing = await Donor.findOne({ owner: req.user.id });
  if (!existing) return res.status(404).json({ message: "No donor profile is linked to this account." });
  if (updates.isAvailable === true && existing.publicListingConsent !== true && updates.publicListingConsent !== true) {
    return res.status(400).json({ message: "Consent to appear in donor searches before becoming available." });
  }
  const update = { $set: updates };
  if (clearLocation) update.$unset = { location: 1 };
  if (updates.publicListingConsent === false) update.$set.acceptRequests = false;
  const donor = await Donor.findOneAndUpdate({ owner: req.user.id }, update, { new: true, runValidators: true });
  if (!donor) return res.status(404).json({ message: "No donor profile is linked to this account." });
  res.json({ message: "Donor profile updated.", profile: await getPrivateProfile(donor) });
}

async function getPrivateProfile(donor) {
  return {
    id: donor.id,
    name: donor.name,
    email: donor.email,
    phone: donor.phone,
    age: donor.age,
    blood_group: donor.blood_group,
    state: donor.state,
    city: donor.city,
    isAvailable: donor.isAvailable,
    publicListingConsent: donor.publicListingConsent,
    sharePhone: donor.sharePhone,
    acceptRequests: donor.acceptRequests,
    hasLocation: Boolean(donor.location?.coordinates?.length),
  };
}

export async function deleteMyDonorProfile(req, res) {
  await BloodRequest.updateMany(
    { donorOwner: req.user.id, status: "pending" },
    { $set: { status: "cancelled", respondedAt: new Date() } }
  );
  const donor = await Donor.findOneAndDelete({ owner: req.user.id });
  if (!donor) return res.status(404).json({ message: "No donor profile is linked to this account." });
  res.json({ message: "Donor profile deleted." });
}

export async function searchDonors(req, res) {
  const searchParams = req.method === "POST" ? req.body || {} : req.query;
  const { state, city, blood_group, distance, latitude, longitude } = searchParams;
  if (req.method === "GET" && (latitude !== undefined || longitude !== undefined)) {
    return res.status(400).json({ message: "Location searches must use the private POST endpoint." });
  }
  const maxDistanceKm = distance === undefined ? 10 : Number(distance);
  if (!Number.isFinite(maxDistanceKm) || maxDistanceKm <= 0 || maxDistanceKm > 500) {
    return res.status(400).json({ message: "Distance must be between 1 and 500 km." });
  }
  const lat = req.method === "POST" ? parseCoordinate(latitude) : null;
  const lng = req.method === "POST" ? parseCoordinate(longitude) : null;
  if ((latitude !== undefined || longitude !== undefined) &&
      buildLocation(lng, lat) === undefined) {
    return res.status(400).json({ message: "Please provide valid latitude and longitude coordinates." });
  }

  const filters = {
    isAvailable: true,
    publicListingConsent: true,
    ...(state ? { state } : {}),
    ...(city ? { city } : {}),
    ...(blood_group ? { blood_group } : {}),
  };

  let donors;

  if (lat !== null && lng !== null) {
    donors = await Donor.find({
      ...filters,
      location: {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [lng, lat],
          },
          $maxDistance: maxDistanceKm * 1000,
        },
      },
    }).lean();
  } else {
    donors = await Donor.find(filters).sort({ createdAt: -1 }).lean();
  }

  // Search is public: return only information needed to identify and contact a match.
  const normalized = donors.map((donor) =>
    toPublicDonor(donor, { includePhone: req.method === "POST" })
  );

  res.json(normalized);
}
