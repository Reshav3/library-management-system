import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const validateEmail = (email) => {
  const validDomains = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com"];
  if (!email.includes("@")) return "❌ Email must contain @  (e.g. name@gmail.com)";
  const [, domain] = email.split("@");
  if (!domain) return "❌ Invalid email format.";
  if (!validDomains.includes(domain.toLowerCase()))
    return "❌ Email domain not accepted. Use: gmail.com, yahoo.com, outlook.com, hotmail.com, or icloud.com";
  return null;
};

const validatePassword = (pwd) => {
  if (pwd.length < 7) return "❌ Password is too short — must be at least 7 characters.";
  if (pwd.length > 20) return "❌ Password is too long — must be at most 20 characters.";
  if (!/[0-9]/.test(pwd)) return "❌ Password must contain at least one number (e.g. 1, 2, 3).";
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd)) return "❌ Password must contain at least one symbol (e.g. @, #, !).";
  return null;
};

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const emailError = validateEmail(email);
    if (emailError) return setError(emailError);
    const pwdError = validatePassword(password);
    if (pwdError) return setError(pwdError);
    try {
      const res = await axios.post("http://localhost:5000/api/auth/login", { email, password });
      login(res.data.user, res.data.token);
      navigate("/books");
    } catch (err) {
      setError(err.response?.data?.error || "Login failed");
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.left}>
        <img src="/login.png" alt="illustration" style={styles.illustration} />
      </div>
      <div style={styles.right}>
        <div style={styles.formBox}>
          <h2 style={styles.title}>Sign In to Your Account!</h2>
          <p style={styles.subtitle}>Welcome back! please enter your detail</p>

          {error && <div style={styles.errorBox}>⚠️ {error}</div>}

          <form onSubmit={handleSubmit}>
            <div style={styles.inputWrapper}>
              <span style={styles.inputIcon}>✉️</span>
              <input
                style={styles.input}
                type="text"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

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

            <div style={styles.row}>
              <label style={styles.rememberLabel}>
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} style={{ marginRight: "6px" }} />
                Remember me
              </label>
              <a href="#" style={styles.forgot}>Forgot Password?</a>
            </div>

            <button style={styles.button} type="submit">LOGIN</button>
          </form>

          <p style={styles.link}>
            Don't have an account? <Link to="/register" style={styles.linkA}>Sign up</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: { display: "flex", height: "100vh", background: "#f0f2f5" },
  left: { flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" },
  illustration: { width: "90%", maxWidth: "480px", objectFit: "contain" },
  right: { flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" },
  formBox: { width: "100%", maxWidth: "400px" },
  title: { fontSize: "1.6rem", fontWeight: "700", color: "#1e293b", marginBottom: "0.25rem" },
  subtitle: { color: "#94a3b8", marginBottom: "1.5rem", fontSize: "0.9rem" },
  errorBox: { background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1rem", fontSize: "0.9rem" },
  inputWrapper: { position: "relative", marginBottom: "1rem" },
  inputIcon: { position: "absolute", left: "0.85rem", top: "50%", transform: "translateY(-50%)", fontSize: "0.95rem" },
  input: { width: "100%", padding: "0.75rem 1rem 0.75rem 2.5rem", border: "1.5px solid #e2e8f0", borderRadius: "8px", fontSize: "0.95rem", boxSizing: "border-box", background: "white" },
  eyeBtn: { position: "absolute", right: "0.85rem", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center" },
  row: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" },
  rememberLabel: { display: "flex", alignItems: "center", fontSize: "0.875rem", color: "#64748b", cursor: "pointer" },
  forgot: { fontSize: "0.875rem", color: "#4361ee", textDecoration: "none", fontWeight: "500" },
  button: { width: "100%", padding: "0.85rem", background: "#4361ee", color: "white", border: "none", borderRadius: "8px", fontSize: "1rem", fontWeight: "700", cursor: "pointer", letterSpacing: "0.05em" },
  link: { textAlign: "center", marginTop: "1.25rem", color: "#64748b", fontSize: "0.875rem" },
  linkA: { color: "#4361ee", fontWeight: "600", textDecoration: "none" },
};

export default Login;