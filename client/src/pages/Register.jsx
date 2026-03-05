import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";

const getStrength = (pwd) => {
  let score = 0;
  if (pwd.length >= 7) score++;
  if (pwd.length >= 12) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd)) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (score <= 2) return { label: "Weak", color: "#ef4444", width: "33%" };
  if (score <= 3) return { label: "Fair", color: "#f59e0b", width: "66%" };
  return { label: "Strong", color: "#10b981", width: "100%" };
};

const validateEmail = (email) => {
  const validDomains = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com"];
  if (!email.includes("@")) return "Invalid email — must contain @.";
  const [, domain] = email.split("@");
  if (!domain) return "Invalid email format.";
  if (!validDomains.includes(domain.toLowerCase()))
    return "Email must be from gmail.com, yahoo.com, outlook.com, hotmail.com, or icloud.com.";
  return null;
};

const validatePassword = (pwd) => {
  if (pwd.length < 7) return "Password must be at least 7 characters.";
  if (pwd.length > 20) return "Password must be at most 20 characters.";
  if (!/[0-9]/.test(pwd)) return "Password must contain at least one number.";
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd)) return "Password must contain at least one symbol.";
  return null;
};

const Register = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const strength = password ? getStrength(password) : null;

  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
  const hasMinLength = password.length >= 7;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!agreed) return setError("You must agree to the Terms and Privacy Policy.");
    const emailError = validateEmail(email);
    if (emailError) return setError(emailError);
    const pwdError = validatePassword(password);
    if (pwdError) return setError(pwdError);
    try {
      await axios.post("http://localhost:5000/api/auth/register", { name, email, password });
      navigate("/login");
    } catch (err) {
      setError(err.response?.data?.error || "Registration failed");
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>

        {/* Left side */}
        <div style={styles.left}>
          <div style={styles.leftTop}>
            <a href="#" style={styles.navLink}>contact us</a>
            <a href="#" style={styles.navLink}>about us</a>
          </div>
          <img src="/register.png" alt="illustration" style={styles.illustration} />
          <p style={styles.tagline}>Discover. &nbsp; Borrow. &nbsp; Read.</p>
        </div>

        {/* Right side */}
        <div style={styles.right}>
          <div style={styles.logoRow}>
            <span style={styles.logoIcon}>📖</span>
            <span style={styles.logoText}>Library Management System</span>
          </div>
          <h2 style={styles.title}>Create Account</h2>

          {error && <div style={styles.errorBox}>⚠️ {error}</div>}

          <form onSubmit={handleSubmit}>
            {/* Name */}
            <div style={styles.inputWrapper}>
              <span style={styles.inputIcon}>👤</span>
              <input
                style={styles.input}
                type="text"
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            {/* Email */}
            <div style={styles.inputWrapper}>
              <span style={styles.inputIcon}>@</span>
              <input
                style={styles.input}
                type="text"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div style={styles.hintBox}>
              <span style={styles.hintIcon}>ℹ️</span>
              Use: gmail.com, yahoo.com, outlook.com, hotmail.com, or icloud.com
            </div>

            {/* Password */}
            <div style={styles.inputWrapper}>
              <span style={styles.inputIcon}>🔒</span>
              <input
                style={styles.input}
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={20}
                required
              />
              <button type="button" style={styles.eyeBtn} onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="#aaa">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 4.411m0 0L21 21" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="#aaa">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>

            {/* Password strength */}
            {strength && (
              <div style={{ marginBottom: "0.5rem" }}>
                <div style={styles.strengthBar}>
                  <div style={{ ...styles.strengthFill, width: strength.width, background: strength.color }} />
                </div>
                <p style={{ ...styles.strengthLabel, color: strength.color }}>Password strength: {strength.label}</p>
              </div>
            )}

            {/* Password requirements checklist */}
            <div style={styles.requirementsBox}>
              <div style={styles.requirementRow}>
                <span style={{ color: hasMinLength ? "#10b981" : "#94a3b8" }}>{hasMinLength ? "✅" : "○"}</span>
                <span style={{ color: hasMinLength ? "#10b981" : "#94a3b8" }}>At least 7 characters</span>
              </div>
              <div style={styles.requirementRow}>
                <span style={{ color: hasNumber ? "#10b981" : "#94a3b8" }}>{hasNumber ? "✅" : "○"}</span>
                <span style={{ color: hasNumber ? "#10b981" : "#94a3b8" }}>At least one number (e.g. 1, 2, 3)</span>
              </div>
              <div style={styles.requirementRow}>
                <span style={{ color: hasSymbol ? "#10b981" : "#94a3b8" }}>{hasSymbol ? "✅" : "○"}</span>
                <span style={{ color: hasSymbol ? "#10b981" : "#94a3b8" }}>At least one symbol (e.g. @, #, !)</span>
              </div>
            </div>

            <label style={styles.agreeLabel}>
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                style={{ marginRight: "8px" }}
              />
              I agree with <a href="#" style={styles.linkA}>Terms</a> and <a href="#" style={styles.linkA}>Privacy</a>
            </label>

            <button style={styles.button} type="submit">Sign up</button>
          </form>

          <p style={styles.loginLink}>
            Already have an account? <Link to="/login" style={styles.linkA}>Login</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: { display: "flex", height: "100vh", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #f6d365 0%, #fda085 100%)", padding: "1rem" },
  card: { display: "flex", background: "white", borderRadius: "20px", boxShadow: "0 8px 40px rgba(0,0,0,0.15)", overflow: "hidden", width: "100%", maxWidth: "800px", minHeight: "520px" },
  left: { flex: 1, background: "white", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "1.5rem", borderRight: "1px solid #f0f0f0" },
  leftTop: { display: "flex", gap: "2rem", width: "100%" },
  navLink: { color: "#94a3b8", fontSize: "0.85rem", textDecoration: "none" },
  illustration: { width: "100%", maxWidth: "220px", objectFit: "contain", flex: 1 },
  tagline: { color: "#94a3b8", fontSize: "0.9rem", fontStyle: "italic", letterSpacing: "0.05em" },
  right: { flex: 1, padding: "2rem 2.5rem", display: "flex", flexDirection: "column", justifyContent: "center", overflowY: "auto" },
  logoRow: { display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" },
  logoIcon: { fontSize: "1.4rem" },
  logoText: { fontSize: "1rem", fontWeight: "700", color: "#2d3748" },
  title: { fontSize: "1.4rem", fontWeight: "700", color: "#2d3748", marginBottom: "1rem" },
  errorBox: { background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: "0.6rem 0.9rem", borderRadius: "8px", marginBottom: "0.75rem", fontSize: "0.85rem" },
  inputWrapper: { position: "relative", marginBottom: "0.5rem" },
  inputIcon: { position: "absolute", left: "0.85rem", top: "50%", transform: "translateY(-50%)", fontSize: "0.85rem", color: "#94a3b8" },
  input: { width: "100%", padding: "0.7rem 1rem 0.7rem 2.4rem", border: "1.5px solid #e2e8f0", borderRadius: "25px", fontSize: "0.9rem", boxSizing: "border-box", background: "#f8fafc", color: "#333" },
  eyeBtn: { position: "absolute", right: "0.85rem", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center" },
  hintBox: { fontSize: "0.78rem", color: "#64748b", background: "#f1f5f9", borderRadius: "6px", padding: "0.4rem 0.75rem", marginBottom: "0.75rem", display: "flex", alignItems: "center", gap: "0.4rem" },
  hintIcon: { fontSize: "0.85rem" },
  strengthBar: { height: "5px", background: "#e5e7eb", borderRadius: "4px", overflow: "hidden", marginBottom: "0.2rem" },
  strengthFill: { height: "100%", borderRadius: "4px", transition: "width 0.3s, background 0.3s" },
  strengthLabel: { fontSize: "0.75rem", fontWeight: "600", margin: "0 0 0.5rem 0" },
  requirementsBox: { background: "#f8fafc", borderRadius: "8px", padding: "0.6rem 0.9rem", marginBottom: "0.75rem", display: "flex", flexDirection: "column", gap: "0.3rem" },
  requirementRow: { display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8rem" },
  agreeLabel: { display: "flex", alignItems: "center", fontSize: "0.85rem", color: "#64748b", marginBottom: "1rem", cursor: "pointer" },
  button: { width: "100%", padding: "0.8rem", background: "#48bb78", color: "white", border: "none", borderRadius: "25px", fontSize: "1rem", fontWeight: "700", cursor: "pointer" },
  loginLink: { textAlign: "center", marginTop: "1rem", color: "#64748b", fontSize: "0.85rem" },
  linkA: { color: "#4299e1", fontWeight: "600", textDecoration: "none" },
};

export default Register;