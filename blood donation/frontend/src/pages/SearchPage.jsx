import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { bloodGroups, statesAndCities } from "../data";

function normalizeDonor(donor, index) {
  return {
    ...donor,
    id: donor.id || `donor-${index + 1}`,
    name: donor.name || donor.fullName || `Donor ${index + 1}`,
    bloodGroup: donor.bloodGroup || donor.blood_group || "Unknown",
    contact: donor.contact || donor.phone || "",
  };
}

export default function SearchPage() {
  const [filters, setFilters] = useState({
    state: "",
    city: "",
    blood_group: "",
    distance: "10",
  });
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [locationMessage, setLocationMessage] = useState("");
  const [selectedDonorId, setSelectedDonorId] = useState(null);
  const [searchError, setSearchError] = useState("");
  const [contactDonor, setContactDonor] = useState(null);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [requestDonor, setRequestDonor] = useState(null);
  const [requestForm, setRequestForm] = useState({
    recipientName: "",
    bloodGroup: "",
    units: "1",
    hospital: "",
    state: "",
    city: "",
    neededBy: "",
    urgency: "Urgent",
    requesterPhone: "",
  });
  const [requestMessage, setRequestMessage] = useState({ type: "", text: "" });
  const [requestSubmitting, setRequestSubmitting] = useState(false);

  const cities = useMemo(
    () => statesAndCities[filters.state] || [],
    [filters.state]
  );
  const requestCities = useMemo(
    () => statesAndCities[requestForm.state] || [],
    [requestForm.state]
  );

  function updateFilter(event) {
    const { name, value } = event.target;
    setFilters((current) => ({
      ...current,
      [name]: value,
      ...(name === "state" ? { city: "" } : {}),
    }));
  }

  async function useMyLocation() {
    if (!navigator.geolocation) {
      setLocationMessage("Geolocation is not supported in this browser.");
      return;
    }

    setLocationMessage("Detecting your current location...");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationMessage("Location will be sent only with your search request and is not saved by the app.");
      },
      () => {
        setLocationMessage(
          "Location access was denied or unavailable. Please allow location to see nearby donors."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setSearched(true);
    setSearchError("");
    setSelectedDonorId(null);

    try {
      const liveResults = await api.searchDonors({
        ...filters,
        ...(userLocation
          ? {
              latitude: userLocation.latitude,
              longitude: userLocation.longitude,
            }
          : {}),
      });
      const normalized = Array.isArray(liveResults)
        ? liveResults.map(normalizeDonor)
        : [];
      setResults(normalized);
    } catch (error) {
      setResults([]);
      setSearchError(error.message || "Donor search is unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyDonorPhone() {
    if (!contactDonor?.contact || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(contactDonor.contact);
      setCopiedPhone(true);
    } catch {
      setCopiedPhone(false);
    }
  }

  async function submitBloodRequest(event) {
    event.preventDefault();
    setRequestMessage({ type: "", text: "" });
    setRequestSubmitting(true);
    try {
      await api.createBloodRequest({
        ...requestForm,
        units: Number(requestForm.units),
        donorId: requestDonor.id,
      });
      setRequestMessage({ type: "success", text: "Request sent privately to the selected donor." });
    } catch (error) {
      setRequestMessage({ type: "error", text: error.message || "Could not send the request." });
    } finally {
      setRequestSubmitting(false);
    }
  }

  return (
    <section className="page-section">
      <div className="container narrow">
        <div className="page-card">
          <div className="card-head">
            <p className="eyebrow">Search directory</p>
            <h1>Find blood donors near you</h1>
          </div>

          <form className="form-grid" onSubmit={handleSubmit}>
            <label>
              State
              <select name="state" value={filters.state} onChange={updateFilter} required>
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
                value={filters.city}
                onChange={updateFilter}
                required
                disabled={!filters.state}
              >
                <option value="">Select city</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Blood Group
              <select
                name="blood_group"
                value={filters.blood_group}
                onChange={updateFilter}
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
              Distance
              <select name="distance" value={filters.distance} onChange={updateFilter}>
                <option value="5">Within 5 km</option>
                <option value="10">Within 10 km</option>
                <option value="20">Within 20 km</option>
                <option value="50">Within 50 km</option>
                <option value="100">Within 100 km</option>
              </select>
            </label>

            <div className="full-span location-tools">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={useMyLocation}
              >
                Use My Current Location
              </button>
              <p className="helper-text">
                Allow location access to find and highlight the nearest donor around you.
              </p>
              {locationMessage ? (
                <div className="location-message">{locationMessage}</div>
              ) : null}
            </div>

            <button className="btn btn-primary wide full-span" disabled={loading}>
              {loading ? "Searching..." : "Search Donors"}
            </button>
          </form>
        </div>

        {searched ? (
          results.length ? (
            <>
              <div className="page-card map-card">
                <div className="map-card-head">
                  <div>
                    <p className="eyebrow">Privacy-first matching</p>
                    <h2>Nearby donor matches</h2>
                  </div>
                  <div className="nearest-chip">{userLocation ? "Sorted by distance from your shared location. Donor coordinates stay private." : "Showing matches for the selected city. Share your location to sort by distance."}</div>
                </div>
                <p className="helper-text">For privacy, individual map pins and precise locations are not displayed. When you share your location, the server uses it to sort matches by distance and does not save it. Results show city only.</p>
              </div>

              <div className="results-grid">
                {results.map((donor) => {
                  const isHighlighted = donor.id === selectedDonorId;

                  return (
                    <article
                      className={`result-card${isHighlighted ? " result-card-active" : ""}`}
                      key={donor.id}
                      onMouseEnter={() => setSelectedDonorId(donor.id)}
                    >
                      <div className="result-badge">{donor.bloodGroup}</div>
                      <h3>{donor.name}</h3>
                    <p>
                      {donor.city}, {donor.state}
                    </p>
                      {isHighlighted ? (
                        <p className="nearest-label">Selected donor</p>
                      ) : null}
                    {donor.contact ? <button
                      className="btn btn-secondary"
                      type="button"
                      onClick={() => {
                        setCopiedPhone(false);
                        setContactDonor(donor);
                      }}
                    >
                      Contact Donor
                    </button> : <p className="helper-text">This donor chose not to share a phone number.</p>}
                    {donor.acceptsRequests ? (
                      <button
                        className="btn btn-primary donor-request-button"
                        type="button"
                        onClick={() => {
                          setRequestMessage({ type: "", text: "" });
                          setRequestDonor(donor);
                        }}
                      >
                        Request Blood
                      </button>
                    ) : null}
                  </article>
                  );
                })}
              </div>
            </>
          ) : searchError ? (
            <div className="empty-state" role="alert">{searchError}</div>
          ) : (
            <div className="empty-state">
              No donors matched your search. Try another blood group or nearby city.
            </div>
          )
        ) : null}
      </div>
      {contactDonor ? (
        <div
          className="contact-dialog-backdrop"
          onClick={() => setContactDonor(null)}
        >
          <section
            className="contact-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="contact-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="eyebrow">Donor contact</p>
            <h2 id="contact-dialog-title">Contact {contactDonor.name}</h2>
            <p>Call the number this donor chose to share:</p>
            <a className="contact-phone" href={`tel:${contactDonor.contact}`}>
              {contactDonor.contact}
            </a>
            <div className="contact-dialog-actions">
              <a className="btn btn-primary" href={`tel:${contactDonor.contact}`}>
                Call Donor
              </a>
              <button className="btn btn-secondary" type="button" onClick={copyDonorPhone}>
                {copiedPhone ? "Number Copied" : "Copy Number"}
              </button>
              <button className="btn btn-secondary" type="button" onClick={() => setContactDonor(null)}>
                Close
              </button>
            </div>
          </section>
        </div>
      ) : null}
      {requestDonor ? (
        <div className="contact-dialog-backdrop" onClick={() => setRequestDonor(null)}>
          <section className="contact-dialog request-dialog" role="dialog" aria-modal="true" aria-labelledby="request-dialog-title" onClick={(event) => event.stopPropagation()}>
            <p className="eyebrow">Private request</p>
            <h2 id="request-dialog-title">Request blood from {requestDonor.name}</h2>
            {requestMessage.text ? <div className={`form-message ${requestMessage.type}`} role="status">{requestMessage.text}</div> : null}
            {requestMessage.type === "success" ? (
              <button className="btn btn-secondary" type="button" onClick={() => setRequestDonor(null)}>Close</button>
            ) : !sessionStorage.getItem("authToken") ? (
              <div className="request-auth-prompt">
                <p>Sign in or create an account to send a private request. Your recipient and hospital details will only be shared with this selected donor.</p>
                <Link className="btn btn-primary" to="/signin">Sign in or create account</Link>
              </div>
            ) : (
              <form className="form-grid request-form" onSubmit={submitBloodRequest}>
                <label>
                  Recipient name
                  <input name="recipientName" maxLength="100" value={requestForm.recipientName} onChange={(event) => setRequestForm({ ...requestForm, recipientName: event.target.value })} required />
                </label>
                <label>
                  Blood group needed
                  <select name="bloodGroup" value={requestForm.bloodGroup} onChange={(event) => setRequestForm({ ...requestForm, bloodGroup: event.target.value })} required>
                    <option value="">Select blood group</option>
                    {bloodGroups.map((group) => <option key={group} value={group}>{group}</option>)}
                  </select>
                </label>
                <label>
                  Units
                  <input type="number" min="1" max="20" value={requestForm.units} onChange={(event) => setRequestForm({ ...requestForm, units: event.target.value })} required />
                </label>
                <label>
                  Urgency
                  <select value={requestForm.urgency} onChange={(event) => setRequestForm({ ...requestForm, urgency: event.target.value })}>
                    <option>Routine</option><option>Urgent</option><option>Critical</option>
                  </select>
                </label>
                <label className="full-span">
                  Hospital / blood bank
                  <input maxLength="160" value={requestForm.hospital} onChange={(event) => setRequestForm({ ...requestForm, hospital: event.target.value })} required />
                </label>
                <label>
                  State
                  <select value={requestForm.state} onChange={(event) => setRequestForm({ ...requestForm, state: event.target.value, city: "" })} required>
                    <option value="">Select state</option>
                    {Object.keys(statesAndCities).map((state) => <option key={state} value={state}>{state}</option>)}
                  </select>
                </label>
                <label>
                  City
                  <select value={requestForm.city} onChange={(event) => setRequestForm({ ...requestForm, city: event.target.value })} disabled={!requestForm.state} required>
                    <option value="">Select city</option>
                    {requestCities.map((city) => <option key={city} value={city}>{city}</option>)}
                  </select>
                </label>
                <label>
                  Needed by
                  <input type="datetime-local" value={requestForm.neededBy} onChange={(event) => setRequestForm({ ...requestForm, neededBy: event.target.value })} min={new Date().toISOString().slice(0, 16)} required />
                </label>
                <label>
                  Your contact phone
                  <input type="tel" maxLength="20" value={requestForm.requesterPhone} onChange={(event) => setRequestForm({ ...requestForm, requesterPhone: event.target.value })} required />
                </label>
                <p className="helper-text full-span">Recipient name, hospital, and phone are visible only to you and this selected donor. Do not include diagnosis or other unnecessary medical details.</p>
                <div className="contact-dialog-actions full-span">
                  <button className="btn btn-primary" type="submit" disabled={requestSubmitting}>{requestSubmitting ? "Sending…" : "Send Private Request"}</button>
                  <button className="btn btn-secondary" type="button" onClick={() => setRequestDonor(null)}>Cancel</button>
                </div>
              </form>
            )}
          </section>
        </div>
      ) : null}
    </section>
  );
}
