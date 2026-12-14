// Explicit allowlist for the donor directory. Never include internal fields here.
export function toPublicDonor(donor, { includePhone = false } = {}) {
  return {
    id: donor._id?.toString?.(),
    name: donor.name,
    blood_group: donor.blood_group,
    state: donor.state,
    city: donor.city,
    isAvailable: donor.isAvailable,
    acceptsRequests: Boolean(donor.owner && donor.acceptRequests),
    ...(includePhone && donor.sharePhone === true ? { phone: donor.phone } : {}),
  };
}
