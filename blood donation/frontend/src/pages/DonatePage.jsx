import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { bloodGroups, statesAndCities } from "../data";

const initialForm = {
  name: "",
  email: "",
  phone: "",
  age: "",
  blood_group: "",
  state: "",
  city: "",
  latitude: "",
  longitude: "",
  publicListingConsent: false,
  sharePhone: false,
  acceptRequests: false,
};

export default function DonatePage() {
  const [form, setForm] = useState(initialForm);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [hasSavedLocation, setHasSavedLocation] = useState(false);
  const [clearSavedLocation, setClearSavedLocation] = useState(false);

  const cities = useMemo(() => statesAndCities[form.state] || [], [form.state]);

  useEffect(() => {
    const token = sessionStorage.getItem("authToken");
    setIsSignedIn(Boolean(token));
    if (!token) {
      setIsProfileLoading(false);
      return;
    }
    let mounted = true;
    const user = JSON.parse(sessionStorage.getItem("authUser") || "{}");
    setForm((current) => ({ ...current, email: user.email || current.email }));
    api.getMyDonorProfile().then((profile) => {
      if (!mounted) return;
      setHasProfile(true);
      setForm((current) => ({
        ...current,
        name: profile.name || "",
        email: profile.email || user.email || "",
        phone: profile.phone || "",
        age: String(profile.age || ""),
        blood_group: profile.blood_group || "",
        state: profile.state || "",
        city: profile.city || "",
        publicListingConsent: profile.publicListingConsent,
        sharePhone: profile.sharePhone,
        acceptRequests: profile.acceptRequests,
      }));
      setHasSavedLocation(profile.hasLocation);
    }).catch((error) => {
      if (mounted && !/No donor profile/i.test(error.message)) {
        setStatus({ type: "error", message: error.message || "Could not load your donor profile." });
      }
    }).finally(() => {
      if (mounted) setIsProfileLoading(false);
    });
    return () => { mounted = false; };
  }, []);

  function updateField(event) {
    const { name, type, checked, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "sharePhone" && !checked ? { phone: "" } : {}),
      ...(name === "state" ? { city: "" } : {}),
    }));
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocationMessage("Geolocation is not supported in this browser.");
      return;
    }

    setLocationMessage("Detecting your current location...");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setForm((current) => ({
          ...current,
          latitude: String(position.coords.latitude),
          longitude: String(position.coords.longitude),
        }));
        setHasSavedLocation(true);
        setClearSavedLocation(false);
        setLocationMessage("Location captured. Your donor profile can now appear on the map.");
      },
      () => {
        setLocationMessage(
          "Location access was denied. You can still register without map coordinates."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus({ type: "", message: "" });

    const age = Number(form.age);
    if (!Number.isInteger(age) || age < 18 || age > 65) {
      setStatus({ type: "error", message: "Age must be between 18 and 65." });
      return;
    }

    if (form.sharePhone && !/^\d{10}$/.test(form.phone)) {
      setStatus({
        type: "error",
        message: "Enter a valid 10-digit phone number to allow direct contact.",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      if (hasProfile) {
        await api.updateMyDonorProfile({
          name: form.name,
          phone: form.phone,
          age,
          blood_group: form.blood_group,
          state: form.state,
          city: form.city,
          publicListingConsent: form.publicListingConsent,
          sharePhone: form.sharePhone,
          acceptRequests: form.acceptRequests,
          ...(form.latitude && form.longitude ? { latitude: form.latitude, longitude: form.longitude } : {}),
          ...(clearSavedLocation ? { clearLocation: true } : {}),
        });
        setHasSavedLocation(Boolean(form.latitude && form.longitude) || (hasSavedLocation && !clearSavedLocation));
        setClearSavedLocation(false);
      } else {
        await api.registerDonor({ ...form, age });
        setHasProfile(true);
        setHasSavedLocation(Boolean(form.latitude && form.longitude));
      }
      setStatus({
        type: "success",
        message: hasProfile ? "Your donor profile was updated." : "Donor profile created successfully.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: error.message || "Registration failed. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="page-section">
      <div className="container narrow">
        {!isSignedIn ? (
          <div className="page-card donor-sign-in-prompt">
            <p className="eyebrow">Donor account</p>
            <h1>Sign in to register as a donor</h1>
            <p>Your donor profile will be linked to your account so you can update availability, manage requests, or remove your listing later.</p>
            <Link className="btn btn-primary" to="/signin">Sign in or create account</Link>
          </div>
        ) : isProfileLoading ? (
          <div className="page-card">Loading your donor profile…</div>
        ) : (
        <div className="form-layout">
          <aside className="side-panel">
            <p className="eyebrow">Donor form</p>
            <h1>Register as a blood donor</h1>
            <p>
              Create a profile so people nearby can find the right blood group
              quickly when there is an urgent need.
            </p>
            <div className="side-points">
              <div>Share your city and blood group</div>
              <div>Optional location is used to sort nearby matches and is never shown</div>
              <div>Stay visible for faster local matching</div>
            </div>
          </aside>

          <div className="page-card">
            <form className="form-grid" onSubmit={handleSubmit}>
              <label>
                Full Name
                <input name="name" value={form.name} onChange={updateField} required />
              </label>
              <label className="full-span">
                Email (kept private)
                <input type="email" name="email" value={form.email} readOnly required />
              </label>
              <label className="full-span">
                Phone Number
                <input name="phone" value={form.phone} onChange={updateField} inputMode="numeric" maxLength="10" required={form.sharePhone} />
              </label>
              <label>
                Age
                <input
                  type="number"
                  min="18"
                  max="65"
                  name="age"
                  value={form.age}
                  onChange={updateField}
                  required
                />
              </label>
              <label>
                Blood Group
                <select
                  name="blood_group"
                  value={form.blood_group}
                  onChange={updateField}
                  required
                >
                  <option value="">Select blood group</option>
                  {bloodGroups.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                State
                <select name="state" value={form.state} onChange={updateField} required>
                  <option value="">Select state</option>
                  {Object.keys(statesAndCities).map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                City
                <select
                  name="city"
                  value={form.city}
                  onChange={updateField}
                  required
                  disabled={!form.state}
                >
                  <option value="">Select city</option>
                  {cities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check-row full-span">
                <input type="checkbox" name="publicListingConsent" checked={form.publicListingConsent} onChange={updateField} required />
                <span>I agree to appear in donor searches. My name, blood group, and city will be visible to people searching. My address and precise location will never be shown.</span>
              </label>
              <label className="check-row full-span">
                <input type="checkbox" name="sharePhone" checked={form.sharePhone} onChange={updateField} />
                <span>Show my phone number in search results so people can contact me directly. If unchecked, my phone number is not required or shown.</span>
              </label>
              <label className="check-row full-span">
                <input type="checkbox" name="acceptRequests" checked={form.acceptRequests} onChange={updateField} />
                <span>Allow signed-in users to send me private blood requests. Recipient and hospital details will appear only in my account inbox.</span>
              </label>

              <div className="full-span location-tools">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={useMyLocation}
                >
                  Use My Current Location for Map
                </button>
                <p className="helper-text">
                  Used only to sort nearby matches. Your exact coordinates are never returned to searchers.
                </p>
                {locationMessage ? (
                  <div className="location-message">{locationMessage}</div>
                ) : null}
                {hasProfile && (hasSavedLocation || form.latitude) ? (
                  <button type="button" className="btn btn-secondary" onClick={() => {
                    setForm((current) => ({ ...current, latitude: "", longitude: "" }));
                    setHasSavedLocation(false);
                    setClearSavedLocation(true);
                    setLocationMessage("Saved precise location will be removed when you save your profile.");
                  }}>Remove saved precise location</button>
                ) : null}
              </div>

              {status.message ? (
                <div className={`form-message ${status.type}`}>{status.message}</div>
              ) : null}

              <button className="btn btn-primary wide full-span" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : hasProfile ? "Save Donor Profile" : "Register as Donor"}
              </button>
            </form>
          </div>
        </div>
        )}
      </div>
    </section>
  );
}
