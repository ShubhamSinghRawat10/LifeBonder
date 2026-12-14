import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";

export default function SignInPage() {
  const [mode, setMode] = useState("signin");
  const [form, setForm] = useState({
    name: "",
    email: localStorage.getItem("userEmail") || "",
    password: "",
    remember: Boolean(localStorage.getItem("userEmail")),
  });
  const [message, setMessage] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  function updateField(event) {
    const { name, type, checked, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage({ type: "", text: "" });

    try {
      const result = mode === "register"
        ? await api.registerAccount({ name: form.name, email: form.email, password: form.password })
        : await api.signIn({ email: form.email, password: form.password });

      if (form.remember) {
        localStorage.setItem("userEmail", form.email);
      } else {
        localStorage.removeItem("userEmail");
      }

      if (result?.token) {
        sessionStorage.setItem("authToken", result.token);
        sessionStorage.setItem("authUser", JSON.stringify(result.user));
      }

      setMessage({ type: "success", text: mode === "register" ? "Account created. You can now register as a donor." : "Signed in successfully." });
      setTimeout(() => navigate(mode === "register" ? "/donate" : "/dashboard"), 700);
    } catch (error) {
      setMessage({
        type: "error",
        text: error.message || "Sign-in failed. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="page-section">
      <div className="container sign-in-wrap">
        <div className="auth-layout">
          <div className="auth-panel">
            <p className="eyebrow">Account access</p>
            <h1>{mode === "register" ? "Create your account." : "Welcome back."}</h1>
            <p>
              Sign in to manage donor activity, update your profile, and keep your
              availability current for local searches.
            </p>
          </div>

          <div className="page-card auth-card">
            <div className="auth-mode-switch" role="group" aria-label="Account action">
              <button type="button" className={`btn ${mode === "signin" ? "btn-primary" : "btn-secondary"}`} onClick={() => setMode("signin")}>Sign In</button>
              <button type="button" className={`btn ${mode === "register" ? "btn-primary" : "btn-secondary"}`} onClick={() => setMode("register")}>Create Account</button>
            </div>
            <form className="stacked-form" onSubmit={handleSubmit}>
              {mode === "register" ? (
                <label>
                  Full name
                  <input name="name" value={form.name} onChange={updateField} autoComplete="name" required />
                </label>
              ) : null}
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={updateField}
                  required
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={updateField}
                  required
                  minLength={mode === "register" ? 8 : undefined}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                />
              </label>

              <label className="check-row">
                <input
                  type="checkbox"
                  name="remember"
                  checked={form.remember}
                  onChange={updateField}
                />
                <span>Remember my email</span>
              </label>

              {message.text ? (
                <div className={`form-message ${message.type}`}>{message.text}</div>
              ) : null}

              <button className="btn btn-primary wide" disabled={loading}>
                {loading ? (mode === "register" ? "Creating account..." : "Signing in...") : (mode === "register" ? "Create Account" : "Sign In")}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
