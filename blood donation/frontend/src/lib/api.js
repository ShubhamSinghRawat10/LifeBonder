const DEFAULT_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

function getBaseUrl() {
  return (
    (typeof window !== "undefined" && window.__API_BASE_URL__) ||
    DEFAULT_BASE_URL
  );
}

async function request(path, options = {}) {
  const token = typeof sessionStorage !== "undefined" && sessionStorage.getItem("authToken");
  const response = await fetch(`${getBaseUrl()}${path}`, {
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message || `Request failed with status ${response.status}`);
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return response.json();
  }

  return response.text();
}

export const api = {
  request,
  signIn(payload) {
    return request("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  registerAccount(payload) {
    return request("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  registerDonor(payload) {
    return request("/donors", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  searchDonors(query) {
    return request("/donors/search", {
      method: "POST",
      body: JSON.stringify(query),
    });
  },
  listAvailableDonors() {
    return request("/donors/search");
  },
  getMyDonorProfile() {
    return request("/donors/me");
  },
  updateMyDonorProfile(payload) {
    return request("/donors/me", { method: "PATCH", body: JSON.stringify(payload) });
  },
  deleteMyDonorProfile() {
    return request("/donors/me", { method: "DELETE" });
  },
  createBloodRequest(payload) {
    return request("/requests", { method: "POST", body: JSON.stringify(payload) });
  },
  listMyRequests() {
    return request("/requests/mine");
  },
  listRequestInbox() {
    return request("/requests/inbox");
  },
  updateBloodRequest(id, status) {
    return request(`/requests/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
};
