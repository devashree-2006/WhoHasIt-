
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Handshake, LockKeyhole, Mail, Package } from "lucide-react";
import API from "../services/api";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice] = useState(() => sessionStorage.getItem("registrationMessage") || "");
  useEffect(() => { sessionStorage.removeItem("registrationMessage"); }, []);

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await API.post("/auth/login", {
        email,
        password,
      });

      localStorage.setItem("token", response.data.token);
      localStorage.setItem("user", JSON.stringify(response.data.user));

      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-intro" aria-label="About WhoHasIt">
        <div className="auth-brand">
          <span className="brand-icon"><Package size={21} /></span>
          <span>WhoHasIt?</span>
        </div>
        <div className="auth-intro-copy">
          <p className="eyebrow">A little more peace of mind</p>
          <h2>Know who has what.</h2>
          <p>Keep the things you share organized, from the first handoff to the day they come home.</p>
        </div>
        <div className="auth-points" aria-label="What you can do">
          <span><Package size={16} /> Track your items</span>
          <span><Handshake size={16} /> Stay on top of lending</span>
        </div>
      </section>
      <div className="auth-card">
        <h1>Welcome back!</h1>
        <p className="subtitle">Keep track of everything you lend.</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="login-email">Email address</label>
          <div className="input-wrapper">
            <Mail size={18} />
            <input
              type="email"
              id="login-email"
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <label htmlFor="login-password">Password</label>
          <div className="input-wrapper">
            <LockKeyhole size={18} />
            <input
              type="password"
              id="login-password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {notice && <p className="form-notice" role="status">{notice}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}

          <button type="submit" className="primary-button" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <p className="auth-footer">
          Don't have an account? <Link to="/register">Sign up</Link>
        </p>
      </div>
    </div>
  );
}
