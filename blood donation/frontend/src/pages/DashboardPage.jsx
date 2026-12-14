import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { activeEmergencies, bloodGroups } from "../data";
import { api } from "../lib/api";

function normalizeDonor(donor, index) {
  return {
    ...donor,
    id: donor.id || donor._id || `donor-${index + 1}`,
    name: donor.name || donor.fullName || `Donor ${index + 1}`,
    bloodGroup: donor.bloodGroup || donor.blood_group || "Unknown",
    phone: donor.phone || donor.contact || "",
    city: donor.city || "Unknown city",
    state: donor.state || "Unknown state",
    isAvailable: donor.isAvailable !== false,
  };
}

function buildCityLabel(city, state) {
  return state ? `${city}, ${state}` : city;
}

function MetricCard({ label, value, detail, tone = "default" }) {
  return (
    <article className={`metric-card metric-card-${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  );
}

function AvailabilityChart({ stats }) {
  const maxCount = Math.max(...stats.map((item) => item.count), 1);

  return (
    <div className="availability-chart" aria-label="Available donors by blood group">
      {stats.map((item) => {
        const width = item.count ? Math.max((item.count / maxCount) * 100, 12) : 0;

        return (
          <div className="availability-row" key={item.group}>
            <div className="blood-chip">{item.group}</div>
            <div className="availability-track" aria-hidden="true">
              <span style={{ width: `${width}%` }} />
            </div>
            <strong>{item.count}</strong>
          </div>
        );
      })}
    </div>
  );
}

function CityStats({ cities }) {
  const maxCount = Math.max(...cities.map((item) => item.count), 1);

  return (
    <div className="city-stat-list">
      {cities.map((item, index) => (
        <div className="city-stat-row" key={`${item.city}-${item.state}`}>
          <span className="city-rank">{index + 1}</span>
          <div className="city-stat-main">
            <div className="city-stat-copy">
              <strong>{item.city}</strong>
              <span>{item.state}</span>
            </div>
            <div className="city-track" aria-hidden="true">
              <span style={{ width: `${Math.max((item.count / maxCount) * 100, 10)}%` }} />
            </div>
          </div>
          <div className="city-stat-count">
            <strong>{item.count}</strong>
            <span>donors</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function EmergencyCard({ emergency, availableDonors }) {
  const localMatches = availableDonors.filter(
    (donor) =>
      donor.bloodGroup === emergency.bloodGroup &&
      donor.city === emergency.city &&
      donor.state === emergency.state
  ).length;
  const stateMatches = availableDonors.filter(
    (donor) =>
      donor.bloodGroup === emergency.bloodGroup && donor.state === emergency.state
  ).length;
  const fillRate = Math.min(
    100,
    Math.round((emergency.unitsMatched / emergency.unitsNeeded) * 100)
  );
  const unitsOpen = Math.max(
    emergency.unitsNeeded - emergency.unitsMatched,
    0
  );

  return (
    <article className="emergency-card">
      <div className="emergency-card-head">
        <div>
          <span className={`priority-badge priority-${emergency.priority.toLowerCase()}`}>
            {emergency.priority}
          </span>
          <h3>{emergency.hospital}</h3>
          <p>{buildCityLabel(emergency.city, emergency.state)}</p>
        </div>
        <div className="emergency-blood">{emergency.bloodGroup}</div>
      </div>

      <div className="emergency-progress">
        <div>
          <strong>{unitsOpen}</strong>
          <span>units open</span>
        </div>
        <div className="emergency-track" aria-hidden="true">
          <span style={{ width: `${fillRate}%` }} />
        </div>
        <small>
          {emergency.unitsMatched} of {emergency.unitsNeeded} units matched
        </small>
      </div>

      <div className="emergency-meta">
        <span>{emergency.responseWindow}</span>
        <span>{localMatches} local matches</span>
        <span>{stateMatches} state matches</span>
      </div>

      <a className="btn btn-secondary wide" href={`tel:${emergency.contact}`}>
        Contact Hospital
      </a>
    </article>
  );
}

function RecentDonors({ donors, isLoading, dataSource }) {
  if (isLoading) return <p className="dashboard-empty">Loading the live donor directory…</p>;
  if (dataSource === "unavailable") return <p className="dashboard-empty">The donor directory could not be reached. Please refresh or try <Link to="/search">donor search</Link>.</p>;
  if (!donors.length) return <p className="dashboard-empty">No donors are currently listed. <Link to="/donate">Be the first to register.</Link></p>;

  return (
    <div className="recent-donor-list">
      {donors.slice(0, 5).map((donor) => (
        <article className="recent-donor" key={donor.id}>
          <span className="recent-donor-avatar" aria-hidden="true">{donor.name.charAt(0).toUpperCase()}</span>
          <div className="recent-donor-info"><strong>{donor.name}</strong><span>{donor.city}, {donor.state}</span></div>
          <span className="recent-donor-blood">{donor.bloodGroup}</span>
        </article>
      ))}
      {donors.length > 5 ? <Link className="recent-donor-more" to="/search">View all {donors.length} donors <span aria-hidden="true">→</span></Link> : null}
    </div>
  );
}

function AccountWorkspace() {
  const signedIn = Boolean(sessionStorage.getItem("authToken"));
  const [profile, setProfile] = useState(null);
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [profileForm, setProfileForm] = useState({ name: "", phone: "", age: "", blood_group: "", city: "", state: "", isAvailable: true, sharePhone: false, acceptRequests: false });
  const [message, setMessage] = useState("");

  async function refresh() {
    if (!signedIn) return;
    const [myRequests] = await Promise.all([api.listMyRequests()]);
    setOutgoing(myRequests);
    try {
      const donorProfile = await api.getMyDonorProfile();
      setProfile(donorProfile);
      setProfileForm({
        name: donorProfile.name || "",
        phone: donorProfile.phone || "",
        age: String(donorProfile.age || ""),
        blood_group: donorProfile.blood_group || "",
        city: donorProfile.city || "",
        state: donorProfile.state || "",
        isAvailable: donorProfile.isAvailable,
        sharePhone: donorProfile.sharePhone,
        acceptRequests: donorProfile.acceptRequests,
      });
      setIncoming(await api.listRequestInbox());
    } catch (error) {
      if (/No donor profile/i.test(error.message)) {
        setProfile(null);
        setIncoming([]);
      } else {
        setMessage(error.message || "Could not load account data.");
      }
    }
  }

  useEffect(() => {
    if (!signedIn) return undefined;
    let active = true;
    const load = () => {
      if (active) refresh().catch((error) => setMessage(error.message || "Could not refresh requests."));
    };
    load();
    const timer = window.setInterval(load, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [signedIn]);

  async function saveProfile(event) {
    event.preventDefault();
    setMessage("");
    try {
      await api.updateMyDonorProfile(profileForm);
      setMessage("Donor profile saved.");
      await refresh();
    } catch (error) {
      setMessage(error.message || "Could not save your profile.");
    }
  }

  async function changeRequestStatus(id, status) {
    try {
      await api.updateBloodRequest(id, status);
      await refresh();
    } catch (error) {
      setMessage(error.message || "Could not update request.");
    }
  }

  async function deleteProfile() {
    if (!window.confirm("Delete your donor listing? You will stop receiving new requests.")) return;
    try {
      await api.deleteMyDonorProfile();
      setProfile(null);
      setIncoming([]);
      setMessage("Donor listing deleted.");
    } catch (error) {
      setMessage(error.message || "Could not delete your listing.");
    }
  }

  if (!signedIn) {
    return <section className="analytics-panel account-workspace"><p className="eyebrow">Your account</p><h2>Sign in to manage donor activity</h2><Link className="btn btn-primary" to="/signin">Sign in or create account</Link></section>;
  }

  return (
    <section className="account-workspace">
      <div className="analytics-panel account-profile-panel">
        <div className="panel-head"><div><p className="eyebrow">Donor controls</p><h2>My donor profile</h2></div><div className="account-actions"><span>{profile ? (profile.isAvailable ? "Available" : "Not available") : "No listing"}</span><button className="btn btn-secondary" type="button" onClick={() => { sessionStorage.removeItem("authToken"); sessionStorage.removeItem("authUser"); window.location.assign("/signin"); }}>Sign Out</button></div></div>
        {message ? <p className="form-message" role="status">{message}</p> : null}
        {profile ? (
          <form className="account-profile-form" onSubmit={saveProfile}>
            <p>Account email: {profile.email}</p>
            <label>Full name<input value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} required /></label>
            <label>Age<input type="number" min="18" max="65" value={profileForm.age} onChange={(event) => setProfileForm({ ...profileForm, age: event.target.value })} required /></label>
            <label>Blood group<select value={profileForm.blood_group} onChange={(event) => setProfileForm({ ...profileForm, blood_group: event.target.value })} required>{bloodGroups.map((group) => <option key={group} value={group}>{group}</option>)}</select></label>
            <label>Phone number<input type="tel" value={profileForm.phone} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} /></label>
            <label>State<input value={profileForm.state} onChange={(event) => setProfileForm({ ...profileForm, state: event.target.value })} required /></label>
            <label>City<input value={profileForm.city} onChange={(event) => setProfileForm({ ...profileForm, city: event.target.value })} required /></label>
            <label className="check-row"><input type="checkbox" checked={profileForm.isAvailable} onChange={(event) => setProfileForm({ ...profileForm, isAvailable: event.target.checked })} /><span>Show me as available in donor searches</span></label>
            <label className="check-row"><input type="checkbox" checked={profileForm.sharePhone} onChange={(event) => setProfileForm({ ...profileForm, sharePhone: event.target.checked })} /><span>Share my phone with searchers who submit a search</span></label>
            <label className="check-row"><input type="checkbox" checked={profileForm.acceptRequests} onChange={(event) => setProfileForm({ ...profileForm, acceptRequests: event.target.checked })} /><span>Receive private requests in my account inbox</span></label>
            <div className="account-actions"><button className="btn btn-primary" type="submit">Save Profile</button><button className="btn btn-secondary" type="button" onClick={deleteProfile}>Delete Listing</button></div>
          </form>
        ) : <p>No donor profile is connected to this account yet. <Link to="/donate">Register as a donor</Link> to receive private blood requests.</p>}
      </div>

      <div className="account-request-columns">
        <section className="analytics-panel">
          <div className="panel-head"><div><p className="eyebrow">Private inbox · refreshes every 30 seconds</p><h2>Requests for me</h2></div><span>{incoming.filter((item) => item.status === "pending").length} pending</span></div>
          {incoming.length ? incoming.map((item) => <article className="private-request-card" key={item.id}>
            <strong>{item.recipientName} · {item.bloodGroup} · {item.units} unit(s)</strong>
            <p>{item.hospital}, {item.city}, {item.state} · Needed by {new Date(item.neededBy).toLocaleString()}</p>
            <p>From {item.requesterName} · <a href={`tel:${item.requesterPhone}`}>{item.requesterPhone}</a> · {item.urgency}</p>
            <span className="request-status">{item.status}</span>
            {item.status === "pending" ? <div className="account-actions"><button className="btn btn-primary" onClick={() => changeRequestStatus(item.id, "accepted")}>Accept</button><button className="btn btn-secondary" onClick={() => changeRequestStatus(item.id, "declined")}>Decline</button></div> : null}
          </article>) : <p>No incoming requests.</p>}
        </section>
        <section className="analytics-panel">
          <div className="panel-head"><div><p className="eyebrow">Private request history</p><h2>Requests I sent</h2></div><span>{outgoing.length} total</span></div>
          {outgoing.length ? outgoing.map((item) => <article className="private-request-card" key={item.id}>
            <strong>{item.recipientName} · {item.bloodGroup} · {item.units} unit(s)</strong>
            <p>Sent to {item.donorName}</p>
            <p>{item.hospital}, {item.city}, {item.state}</p>
            <span className="request-status">{item.status}</span>
            {item.status === "pending" ? <button className="btn btn-secondary" onClick={() => changeRequestStatus(item.id, "cancelled")}>Cancel Request</button> : null}
          </article>) : <p>No sent requests yet.</p>}
        </section>
      </div>
    </section>
  );
}

export default function DashboardPage() {
  const [donors, setDonors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dataSource, setDataSource] = useState("loading");

  useEffect(() => {
    let isMounted = true;

    async function loadDonors() {
      setIsLoading(true);

      try {
        const response = await api.listAvailableDonors();
        const liveDonors = Array.isArray(response)
          ? response.map(normalizeDonor).filter((donor) => donor.isAvailable)
          : [];

        if (isMounted) {
          setDonors(liveDonors);
          setDataSource("live");
        }
      } catch {
        if (isMounted) {
          setDonors([]);
          setDataSource("unavailable");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadDonors();

    return () => {
      isMounted = false;
    };
  }, []);

  const availableDonors = useMemo(
    () => donors.filter((donor) => donor.isAvailable),
    [donors]
  );

  const dashboard = useMemo(() => {
    const bloodStats = bloodGroups.map((group) => ({
      group,
      count: availableDonors.filter((donor) => donor.bloodGroup === group).length,
    }));

    const cityMap = availableDonors.reduce((acc, donor) => {
      const key = `${donor.city}-${donor.state}`;
      acc[key] = acc[key] || {
        city: donor.city,
        state: donor.state,
        count: 0,
      };
      acc[key].count += 1;
      return acc;
    }, {});

    const cityStats = Object.values(cityMap)
      .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city))
      .slice(0, 6);

    const urgentUnits = activeEmergencies.reduce(
      (sum, emergency) =>
        sum + Math.max(emergency.unitsNeeded - emergency.unitsMatched, 0),
      0
    );
    const coveredBloodGroups = bloodStats.filter((item) => item.count > 0).length;
    const criticalCases = activeEmergencies.filter(
      (emergency) => emergency.priority === "Critical"
    ).length;

    return {
      bloodStats,
      cityStats,
      totalDonors: availableDonors.length,
      totalCities: Object.keys(cityMap).length,
      urgentUnits,
      coveredBloodGroups,
      criticalCases,
    };
  }, [availableDonors]);

  return (
    <section className="page-section dashboard-page">
      <div className="container dashboard-shell">
        <div className="dashboard-hero">
          <div className="dashboard-copy">
            <p className="eyebrow">Live availability</p>
            <h1>Blood availability dashboard</h1>
            <p>
              Track donor availability by blood group, compare city coverage,
              and prioritize active emergency requests from one operational view.
            </p>
            <div className="dashboard-actions">
              <Link to="/search" className="btn btn-primary">
                Find Donors
              </Link>
              <Link to="/donate" className="btn btn-secondary">
                Add Donor
              </Link>
            </div>
          </div>

          <div className="dashboard-status-panel">
            <span className={`live-dot ${dataSource === "live" ? "online" : ""}`} />
            <strong>{dataSource === "live" ? "Connected to donor API" : dataSource === "loading" ? "Connecting to donor API" : "Donor API unavailable"}</strong>
            <p>
              {isLoading
                ? "Refreshing donor availability..."
                : dataSource === "unavailable" ? "Availability data could not be loaded." : `${dashboard.totalDonors} available donors across ${dashboard.totalCities} cities`}
            </p>
          </div>
        </div>

        <div className="metric-grid">
          <MetricCard
            label="Available donors"
            value={dashboard.totalDonors}
            detail={`${dashboard.coveredBloodGroups} of ${bloodGroups.length} blood groups covered`}
            tone="red"
          />
          <MetricCard
            label="Cities active"
            value={dashboard.totalCities}
            detail="City-wise donor coverage"
            tone="blue"
          />
          <MetricCard
            label="Example cases"
            value={activeEmergencies.length}
            detail={`${dashboard.criticalCases} critical cases`}
            tone="amber"
          />
          <MetricCard
            label="Units in sample queue"
            value={dashboard.urgentUnits}
            detail="Illustrative emergency data"
            tone="green"
          />
        </div>

        <div className="dashboard-layout">
          <section className="analytics-panel blood-panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Blood groups</p>
                <h2>Available donors by blood group</h2>
              </div>
              <span>{dashboard.coveredBloodGroups}/{bloodGroups.length} covered</span>
            </div>
            <AvailabilityChart stats={dashboard.bloodStats} />
          </section>

          <section className="analytics-panel city-panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">City stats</p>
                <h2>Top active cities</h2>
              </div>
              <span>{dashboard.totalCities} cities</span>
            </div>
            <CityStats cities={dashboard.cityStats} />
          </section>
        </div>

        <section className="analytics-panel directory-panel">
          <div className="panel-head">
            <div><p className="eyebrow">Community directory</p><h2>Available in the network</h2></div>
            <Link className="panel-link" to="/search">Find a donor <span aria-hidden="true">→</span></Link>
          </div>
          <RecentDonors donors={availableDonors} isLoading={isLoading} dataSource={dataSource} />
        </section>

        <section className="analytics-panel emergencies-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Example emergency queue</p>
              <h2>Active emergencies</h2>
            </div>
            <span>{dashboard.urgentUnits} units open</span>
          </div>

          <div className="emergency-grid">
            {activeEmergencies.map((emergency) => (
              <EmergencyCard
                key={emergency.id}
                emergency={emergency}
                availableDonors={availableDonors}
              />
            ))}
          </div>
        </section>

        <details className="account-drawer">
          <summary><span><strong>Your account &amp; requests</strong><small>Manage donor profile, private inbox, and sent requests</small></span><span className="account-drawer-toggle" aria-hidden="true">＋</span></summary>
          <AccountWorkspace />
        </details>
      </div>
    </section>
  );
}
