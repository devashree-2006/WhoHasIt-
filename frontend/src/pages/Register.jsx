
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserRound, Mail, LockKeyhole, ArrowRight } from "lucide-react";
import API from "../services/api";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (password !== confirmPassword) {
      setError("Passwords do not match!");
      setLoading(false);
      return;
    }

    try {
      const response = await API.post("/auth/register", {
        name,
        email,
        password,
      });

      setError("");
      sessionStorage.setItem("registrationMessage", response.data.message);
      navigate("/login");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed");
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand">
          <div className="brand-icon">W</div>
          <span>WhoHasIt?</span>
        </div>

        <h1>Create Account</h1>
        <p className="subtitle">Join WhoHasIt and manage your belongings.</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="register-name">Full Name</label>
          <div className="input-wrapper">
            <UserRound size={18} />
            <input id="register-name" autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name" required />
          </div>

          <label htmlFor="register-email">Email Address</label>
          <div className="input-wrapper">
            <Mail size={18} />
            <input id="register-email" type="email" autoComplete="email" maxLength={254} value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email" required />
          </div>

          <label htmlFor="register-password">Password</label>
          <div className="input-wrapper">
            <LockKeyhole size={18} />
            <input id="register-password" type="password" autoComplete="new-password" value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password" minLength={8} maxLength={128} required />
          </div>

          <label htmlFor="confirm-password">Confirm Password</label>
          <div className="input-wrapper">
            <LockKeyhole size={18} />
            <input id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm your password" minLength={8} maxLength={128} required />
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <button type="submit" className="primary-button" disabled={loading}>
            {loading ? "Creating account…" : "Create Account"} {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}
