import { useNavigate } from "react-router-dom";

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.code}>404</div>
        <div style={styles.emoji}>📚</div>
        <h2 style={styles.title}>Page Not Found</h2>
        <p style={styles.subtitle}>Oops! The page you're looking for doesn't exist or has been moved.</p>
        <div style={styles.btnGroup}>
          <button onClick={() => navigate(-1)} style={styles.btnSecondary}>← Go Back</button>
          <button onClick={() => navigate("/books")} style={styles.btnPrimary}>Go to Library</button>
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: { display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "#f8fafc" },
  card: { textAlign: "center", padding: "3rem", background: "white", borderRadius: "16px", boxShadow: "0 4px 24px rgba(0,0,0,0.1)", maxWidth: "420px", width: "100%" },
  code: { fontSize: "6rem", fontWeight: "900", color: "#4f46e5", lineHeight: 1 },
  emoji: { fontSize: "3rem", margin: "0.5rem 0" },
  title: { fontSize: "1.5rem", fontWeight: "700", color: "#1e293b", marginBottom: "0.5rem" },
  subtitle: { color: "#64748b", fontSize: "0.95rem", marginBottom: "2rem" },
  btnGroup: { display: "flex", gap: "1rem", justifyContent: "center" },
  btnPrimary: { padding: "0.75rem 1.5rem", background: "#4f46e5", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600", fontSize: "0.95rem" },
  btnSecondary: { padding: "0.75rem 1.5rem", background: "#e5e7eb", color: "#374151", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600", fontSize: "0.95rem" },
};

export default NotFound;