/* eslint-disable react-hooks/static-components */
import { useCallback, useEffect, useMemo, useState } from "react";
import "./App.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

const TOKEN_KEY = "hiresafe_access_token";

const sampleJob = `We are hiring freshers for remote software developer roles.

Salary: Rs. 45,000 per month.
Candidates must pay Rs. 5,000 as a registration fee before joining.
Guaranteed selection.
Contact our recruiter through WhatsApp immediately.`;

async function apiRequest(path, options = {}, token = "") {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);
  const headers = { ...(options.headers || {}) };

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json().catch(() => ({}))
      : {};

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error("Your session has expired. Please log in again.");
      }

      throw new Error(
        data.detail ||
        data.message ||
        `Request failed with status ${response.status}.`
      );
    }

    return data;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(
        "The request took too long. Please try again.",
        { cause: error }
      );
    }

    if (error instanceof TypeError) {
      throw new Error(
        "Cannot connect to HireSafe AI backend. Check whether the backend is running.",
        { cause: error }
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function riskColor(risk) {
  return {
    LOW: "#21845a",
    MEDIUM: "#c78325",
    HIGH: "#d45145",
    CRITICAL: "#9e2525",
  }[risk] || "#64748b";
}

function formatDate(value) {
  if (!value) return "Date unavailable";
  return new Date(value).toLocaleString();
}

function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem(TOKEN_KEY) || ""
  );
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [page, setPage] = useState("dashboard");
  const [backendOnline, setBackendOnline] = useState(false);
  const [databaseStatus, setDatabaseStatus] = useState("checking");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [jobText, setJobText] = useState("");
  const [jobResult, setJobResult] = useState(null);

  const [jobUrl, setJobUrl] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [recruiterEmail, setRecruiterEmail] = useState("");
  const [urlResult, setUrlResult] = useState(null);
  const [urlError, setUrlError] = useState("");

  const [combinedJob, setCombinedJob] = useState("");
  const [combinedUrl, setCombinedUrl] = useState("");
  const [combinedCompany, setCombinedCompany] = useState("");
  const [combinedEmail, setCombinedEmail] = useState("");
  const [combinedResult, setCombinedResult] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [adminStats, setAdminStats] = useState(null);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminScans, setAdminScans] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState("");

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setUser(null);
    setHistory([]);
    setAdminStats(null);
    setAdminUsers([]);
    setAdminScans([]);
    setPage("dashboard");
  }, []);

  const loadHistory = useCallback(async (activeToken) => {
    setHistoryLoading(true);
    try {
      const data = await apiRequest("/scans", {}, activeToken);
      setHistory(data.scans || []);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadAdminData = useCallback(async (activeToken) => {
    setAdminLoading(true);
    setAdminError("");

    try {
      const [stats, users, scans] = await Promise.all([
        apiRequest("/admin/stats", {}, activeToken),
        apiRequest("/admin/users", {}, activeToken),
        apiRequest("/admin/scans", {}, activeToken),
      ]);

      setAdminStats(stats.statistics || {});
      setAdminUsers(users.users || []);
      setAdminScans(scans.scans || []);
    } catch (err) {
      setAdminError(err.message);
    } finally {
      setAdminLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function checkBackend() {
      try {
        const data = await apiRequest("/health");
        if (active) {
          setBackendOnline(data.backend === "online");
          setDatabaseStatus(data.database || "unknown");
        }
      } catch {
        if (active) {
          setBackendOnline(false);
          setDatabaseStatus("disconnected");
        }
      }
    }

    checkBackend();
    const timer = setInterval(checkBackend, 15000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!token) return;

    let active = true;

    async function restoreSession() {
      try {
        const data = await apiRequest("/auth/me", {}, token);
        if (active) {
          setUser(data.user);
        }
      } catch {
        if (active) {
          clearSession();
        }
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, [token, clearSession]);

  useEffect(() => {
    if (!token || !user) return;

    let active = true;

    async function loadAccountData() {
      try {
        const historyData = await apiRequest("/scans", {}, token);
        if (active) setHistory(historyData.scans || []);

        if (user.role === "admin") {
          const [stats, users, scans] = await Promise.all([
            apiRequest("/admin/stats", {}, token),
            apiRequest("/admin/users", {}, token),
            apiRequest("/admin/scans", {}, token),
          ]);

          if (active) {
            setAdminStats(stats.statistics || {});
            setAdminUsers(users.users || []);
            setAdminScans(scans.scans || []);
          }
        }
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    loadAccountData();

    return () => {
      active = false;
    };
  }, [token, user]);

  async function submitAuth(event) {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError("");

    try {
      const endpoint =
        authMode === "login" ? "/auth/login" : "/auth/register";

      const payload =
        authMode === "login"
          ? {
              email: authForm.email.trim(),
              password: authForm.password,
            }
          : {
              name: authForm.name.trim(),
              email: authForm.email.trim(),
              password: authForm.password,
            };

      const data = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      localStorage.setItem(TOKEN_KEY, data.access_token);
      setToken(data.access_token);
      setUser(data.user);
      setAuthForm({ name: "", email: "", password: "" });
      setPage("dashboard");
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function analyzeJob(event) {
    event.preventDefault();

    if (!jobText.trim()) {
      setError("Please enter a job description.");
      return;
    }

    setLoading(true);
    setError("");
    setJobResult(null);

    try {
      const data = await apiRequest(
        "/analyze",
        {
          method: "POST",
          body: JSON.stringify({
            job_description: jobText.trim(),
          }),
        },
        token
      );

      let result = data.analysis_data;

      if (!result && data.analysis) {
        try {
          result =
            typeof data.analysis === "string"
              ? JSON.parse(data.analysis)
              : data.analysis;
        } catch {
          result = null;
        }
      }

      if (!result) {
        throw new Error("The AI returned an empty analysis.");
      }

      setJobResult(result);
      await loadHistory(token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function verifyWebsite(event) {
    event.preventDefault();

    if (!jobUrl.trim()) {
      setUrlError("Please enter a website URL.");
      return;
    }

    setLoading(true);
    setUrlError("");
    setUrlResult(null);

    try {
      const data = await apiRequest(
        "/verify-job-url",
        {
          method: "POST",
          body: JSON.stringify({
            url: jobUrl.trim(),
            company_name: companyName.trim() || null,
            recruiter_email: recruiterEmail.trim() || null,
          }),
        },
        token
      );

      setUrlResult(data);
      await loadHistory(token);
    } catch (err) {
      setUrlError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function analyzeCombined(event) {
    event.preventDefault();

    if (!combinedJob.trim()) {
      setError("Please enter the job description.");
      return;
    }

    if (!combinedUrl.trim()) {
      setError("Please enter the company website URL.");
      return;
    }

    setLoading(true);
    setError("");
    setCombinedResult(null);

    try {
      const data = await apiRequest(
        "/analyze-combined",
        {
          method: "POST",
          body: JSON.stringify({
            job_description: combinedJob.trim(),
            url: combinedUrl.trim(),
            company_name: combinedCompany.trim() || null,
            recruiter_email: combinedEmail.trim() || null,
          }),
        },
        token
      );

      setCombinedResult(data);
      await loadHistory(token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function deleteScan(scanId) {
    if (!window.confirm("Delete this saved scan?")) return;

    try {
      await apiRequest(
        `/scans/${scanId}`,
        { method: "DELETE" },
        token
      );
      await loadHistory(token);
    } catch (err) {
      alert(err.message);
    }
  }

  async function updateUserRole(userId, role) {
    if (
      !window.confirm(
        `Change this account's role to ${role}?`
      )
    ) {
      return;
    }

    try {
      await apiRequest(
        `/admin/users/${userId}/role?role=${role}`,
        { method: "PATCH" },
        token
      );
      await loadAdminData(token);
    } catch (err) {
      alert(err.message);
    }
  }

  function exportReport(report, filename = "hiresafe-report") {
    const blob = new Blob(
      [JSON.stringify(report, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filename}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function printReport() {
    window.print();
  }

  function openSavedScan(scan) {
    if (
      scan.scan_type === "combined_analysis" ||
      (scan.analysis_data && scan.verification_data)
    ) {
      setCombinedResult({
        success: true,
        analysis_data: scan.analysis_data,
        verification_data: scan.verification_data,
      });
      setError("");
      setPage("combined");
      return;
    }

    if (scan.analysis_data) {
      setJobResult(scan.analysis_data);
      setError("");
      setPage("scanner");
      return;
    }

    if (scan.verification_data) {
      setUrlResult(scan.verification_data);
      setUrlError("");
      setPage("verification");
    }
  }

  function loadSampleJob() {
    setJobText(sampleJob);
    setJobResult(null);
    setError("");
    setPage("scanner");
  }

  const totalScans = history.length;
  const highRiskScans = history.filter((scan) =>
    ["HIGH", "CRITICAL"].includes(scan.risk_level)
  ).length;

  const averageScore = useMemo(() => {
    const scores = history
      .map((scan) => scan.suspicion_score)
      .filter((score) => typeof score === "number");

    if (!scores.length) return 0;

    return Math.round(
      scores.reduce((sum, score) => sum + score, 0) / scores.length
    );
  }, [history]);

  function Header({ title, subtitle }) {
    return (
      <header className="page-header">
        <div>
          <span className="section-label">HIRESAFE AI WORKSPACE</span>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <div className="profile-chip">
          <div className="profile-avatar">
            {(user?.name || "U").charAt(0).toUpperCase()}
          </div>
          <div>
            <strong>{user?.name || "User"}</strong>
            <small>{user?.role || "user"}</small>
          </div>
        </div>
      </header>
    );
  }

  function StatCard({ title, value, icon, color }) {
    return (
      <div className="stat-card">
        <div className="stat-card-top">
          <span>{title}</span>
          <span
            className="stat-icon"
            style={{ color }}
          >
            {icon}
          </span>
        </div>
        <h2>{value ?? 0}</h2>
        <p>Updated from your account data</p>
      </div>
    );
  }

  function Sidebar() {
    const menu = [
      { id: "dashboard", label: "Dashboard", icon: "⌂" },
      { id: "scanner", label: "Job Scanner", icon: "⌕" },
      { id: "verification", label: "Website Verification", icon: "◎" },
      { id: "combined", label: "Combined Analysis", icon: "◇" },
      { id: "history", label: "Scan History", icon: "◷" },
      { id: "security", label: "Security Intelligence", icon: "▣" },
    ];

    if (user?.role === "admin") {
      menu.push({
        id: "admin",
        label: "Admin Dashboard",
        icon: "♔",
      });
    }

    return (
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">H</div>
          <div>
            <strong>HireSafe AI</strong>
            <span>SMART JOB PROTECTION</span>
          </div>
        </div>

        <div className="menu-label">WORKSPACE</div>

        {menu.map((item) => (
          <button
            key={item.id}
            className={`menu-item ${page === item.id ? "active" : ""}`}
            onClick={() => {
              setPage(item.id);
              setError("");
              setUrlError("");
              if (item.id === "history") {
                loadHistory(token);
              }
              if (item.id === "admin" && user?.role === "admin") {
                loadAdminData(token);
              }
            }}
          >
            <span className="menu-icon">{item.icon}</span>
            {item.label}
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="connection-card">
            <div className="connection-line">
              <span
                className={`connection-dot ${
                  backendOnline ? "online" : "offline"
                }`}
              />
              <span>Backend</span>
              <strong>{backendOnline ? "Online" : "Offline"}</strong>
            </div>
            <div className="connection-line">
              <span
                className={`connection-dot ${
                  databaseStatus === "connected" ? "online" : "offline"
                }`}
              />
              <span>Database</span>
              <strong>
                {databaseStatus === "connected"
                  ? "Connected"
                  : databaseStatus}
              </strong>
            </div>
          </div>

          <button
            className="logout-btn"
            onClick={clearSession}
          >
            ↪ Sign out
          </button>
        </div>
      </aside>
    );
  }
    function AnalysisResult({ result }) {
    if (!result) return null;

    const score = Number(result.suspicion_score ?? 0);
    const risk = result.risk_level || "UNKNOWN";
    const signals = result.detected_signals || [];

    return (
      <section className="panel result-panel">
        <div className="section-heading">
          <div>
            <span className="section-label">AI INVESTIGATION RESULT</span>
            <h2>Job Risk Assessment</h2>
          </div>
          <span
            className="risk-badge"
            style={{
              color: riskColor(risk),
              background: `${riskColor(risk)}18`,
            }}
          >
            {risk} RISK
          </span>
        </div>

        <div className="score-layout">
          <div
            className="score-circle"
            style={{
              "--score-color": riskColor(risk),
              "--score-angle": `${Math.max(0, Math.min(100, score)) * 3.6}deg`,
            }}
          >
            <strong>{score}</strong>
            <span>/100</span>
          </div>
          <div className="score-description">
            <h3>Suspicion Score</h3>
            <p>
              This is an AI-generated risk estimate based on the submitted
              information. It is not a verified probability of fraud.
            </p>
          </div>
        </div>

        <div className="result-grid">
          <div className="result-metric">
            <span>Payment category</span>
            <strong>{result.payment_category || "Not identified"}</strong>
          </div>
          <div className="result-metric">
            <span>Payment amount</span>
            <strong>{result.payment_amount || "Not specified"}</strong>
          </div>
        </div>

        <div className="analysis-section">
          <h3>Payment Analysis</h3>
          <p>{result.payment_analysis || "No payment analysis available."}</p>
        </div>

        <div className="analysis-section">
          <h3>Detected Warning Signals</h3>
          {signals.length ? (
            <div className="signal-list">
              {signals.map((signal, index) => (
                <div className="signal-card" key={index}>
                  <div className="signal-card-heading">
                    <strong>{signal.title || "Warning signal"}</strong>
                    <span
                      className="risk-badge"
                      style={{
                        color: riskColor(signal.severity),
                        background: `${riskColor(signal.severity)}18`,
                      }}
                    >
                      {signal.severity || "REVIEW"}
                    </span>
                  </div>
                  <p>{signal.detail}</p>
                </div>
              ))}
            </div>
          ) : (
            <p>No significant warning signals were identified.</p>
          )}
        </div>

        <div className="analysis-section">
          <h3>Employer Credibility</h3>
          <p>{result.employer_credibility || "Not available."}</p>
        </div>

        <div className="analysis-section">
          <h3>Employment Terms</h3>
          <p>{result.employment_terms || "Not available."}</p>
        </div>

        <div className="analysis-section">
          <h3>Communication Analysis</h3>
          <p>{result.communication_analysis || "Not available."}</p>
        </div>

        <div className="analysis-section">
          <h3>AI Explanation</h3>
          <p>{result.explanation || "No explanation provided."}</p>
        </div>

        <div className="recommendation">
          <h3>Recommended Action</h3>
          <p>{result.recommendation || "Verify the employer independently."}</p>
        </div>

        <div className="limitations">
          <h3>Evidence Limitations</h3>
          <p>
            {result.evidence_limitations ||
              "This assessment is based only on the information supplied."}
          </p>
        </div>

        <div className="button-row report-actions no-print">
          <button
            className="secondary-btn"
            onClick={() => exportReport(result)}
          >
            Export JSON
          </button>
          <button
            className="primary-btn"
            onClick={printReport}
          >
            Print / Save PDF
          </button>
        </div>
      </section>
    );
  }

  function VerificationResult({ result }) {
    if (!result) return null;

    const checks = result.verification_checks || {};

    return (
      <section className="panel result-panel">
        <div className="section-heading">
          <div>
            <span className="section-label">WEBSITE INVESTIGATION</span>
            <h2>Website Verification Results</h2>
          </div>
          <span className="risk-badge">
            {result.website_domain || "Website"}
          </span>
        </div>

        {result.job_page && (
          <div className="analysis-section">
            <h3>Website Information</h3>
            <p>
              <strong>Page title:</strong>{" "}
              {result.job_page.page_title || "Not available"}
            </p>
            <p>
              <strong>Final URL:</strong>{" "}
              {result.job_page.final_url || "Not available"}
            </p>
            <p>
              <strong>Description:</strong>{" "}
              {result.job_page.meta_description || "Not available"}
            </p>
            {result.page_extraction_error && (
              <p className="muted">
                Page extraction note: {result.page_extraction_error}
              </p>
            )}
          </div>
        )}

        <div className="verification-grid">
          {Object.entries(checks).map(([key, value]) => (
            <div className="verification-card" key={key}>
              <div className="verification-card-heading">
                <strong>{key.replaceAll("_", " ")}</strong>
                <span
                  className={`status-badge ${value.status || "unknown"}`}
                >
                  {value.status || "unknown"}
                </span>
              </div>
              <p>{value.message || "No details available."}</p>
              {value.registration_date && (
                <small>
                  Registration date: {value.registration_date}
                </small>
              )}
              {value.email_domain && (
                <small>Email domain: {value.email_domain}</small>
              )}
              {value.matched_name_terms?.length > 0 && (
                <small>
                  Matched terms: {value.matched_name_terms.join(", ")}
                </small>
              )}
            </div>
          ))}
        </div>

        <div className="limitations">
          <h3>Important Note</h3>
          <p>
            {result.important_note ||
              "Technical website checks cannot prove that an employer or job offer is genuine."}
          </p>
        </div>

        <div className="button-row report-actions no-print">
          <button
            className="secondary-btn"
            onClick={() => exportReport(result, "hiresafe-website-report")}
          >
            Export JSON
          </button>
          <button className="primary-btn" onClick={printReport}>
            Print / Save PDF
          </button>
        </div>
      </section>
    );
  }

  function Dashboard() {
    const recentScans = history.slice(0, 5);

    return (
      <>
        <Header
          title="Dashboard"
          subtitle="Your personal job safety and recruitment verification workspace"
        />

        <section className="welcome-panel">
          <div>
            <span className="section-label">WELCOME TO HIRESAFE AI</span>
            <h2>Make safer career decisions.</h2>
            <p>
              Analyze job offers, inspect company websites and identify
              suspicious recruitment practices with AI-powered assistance.
            </p>
            <div className="welcome-actions">
              <button
                className="primary-btn"
                onClick={() => setPage("scanner")}
              >
                Scan a Job Offer
              </button>
              <button
                className="secondary-btn"
                onClick={() => setPage("combined")}
              >
                Combined Analysis
              </button>
            </div>
          </div>
          <div className="welcome-shield">✓</div>
        </section>

        <div className="stats-grid">
          <StatCard
            title="Your Total Scans"
            value={totalScans}
            icon="⌕"
            color="#315b43"
          />
          <StatCard
            title="High / Critical Risk"
            value={highRiskScans}
            icon="⚠"
            color="#d45145"
          />
          <StatCard
            title="Average Suspicion Score"
            value={`${averageScore}/100`}
            icon="◉"
            color="#c78325"
          />
          <StatCard
            title="Account Type"
            value={user?.role === "admin" ? "Admin" : "User"}
            icon="♙"
            color="#315b43"
          />
        </div>

        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Recent Investigations</h2>
              <p className="muted">Your latest saved scan records</p>
            </div>
            <button
              className="secondary-btn"
              onClick={() => {
                setPage("history");
                loadHistory(token);
              }}
            >
              View All
            </button>
          </div>

          {recentScans.length === 0 ? (
            <div className="empty-state">
              No scans yet. Start by analyzing a job offer.
            </div>
          ) : (
            recentScans.map((scan) => (
              <div className="history-row" key={scan.id}>
                <div>
                  <strong>
                    {scan.scan_type.replaceAll("_", " ").toUpperCase()}
                  </strong>
                  <p>
                    {scan.company_name ||
                      scan.website_url ||
                      "Job description analysis"}
                  </p>
                  <small>{formatDate(scan.created_at)}</small>
                </div>
                <div className="history-actions">
                  {scan.risk_level && (
                    <span
                      className="risk-badge"
                      style={{
                        color: riskColor(scan.risk_level),
                        background: `${riskColor(scan.risk_level)}18`,
                      }}
                    >
                      {scan.risk_level}
                    </span>
                  )}
                  <button
                    className="secondary-btn small-btn"
                    onClick={() => openSavedScan(scan)}
                  >
                    Open
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      </>
    );
  }
    function ScannerPage() {
    return (
      <>
        <Header
          title="Job Scanner"
          subtitle="Analyze a job description for suspicious recruitment activity"
        />

        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Analyze Job Description</h2>
              <p className="muted">
                Paste the complete job offer, message or recruitment email.
              </p>
            </div>
          </div>

          <form onSubmit={analyzeJob}>
            <label className="field-label" htmlFor="job-description">
              Job description or offer details
            </label>
            <textarea
              id="job-description"
              value={jobText}
              onChange={(event) => setJobText(event.target.value)}
              placeholder="Paste the job description here..."
              rows={10}
              maxLength={20000}
              required
            />
            <div className="form-footer">
              <small>{jobText.length}/20000 characters</small>
              <button
                type="button"
                className="text-btn"
                onClick={loadSampleJob}
              >
                Load sample job
              </button>
            </div>

            <div className="button-row">
              <button
                className="primary-btn"
                type="submit"
                disabled={loading || !backendOnline}
              >
                {loading ? "Analyzing with Gemini..." : "Analyze Job"}
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  setJobText("");
                  setJobResult(null);
                  setError("");
                }}
              >
                Clear
              </button>
            </div>
          </form>
        </section>

        {error && <div className="error-box">{error}</div>}

        {loading && (
          <div className="loading-panel">
            <div className="loading-spinner" />
            <strong>Analyzing job offer</strong>
            <p>
              HireSafe AI is reviewing payment requests, employer credibility
              and recruitment warning signs. This may take a little time.
            </p>
          </div>
        )}

        {jobResult && <AnalysisResult result={jobResult} />}
      </>
    );
  }

  function VerificationPage() {
    return (
      <>
        <Header
          title="Website Verification"
          subtitle="Inspect website and recruiter details for consistency indicators"
        />

        <section className="panel">
          <h2>Verify Company Website</h2>
          <p className="muted">
            Enter the employer website and optional recruiter details.
          </p>

          <form onSubmit={verifyWebsite}>
            <label>
              Company website URL
              <input
                type="url"
                value={jobUrl}
                onChange={(event) => setJobUrl(event.target.value)}
                placeholder="https://company.example"
                required
              />
            </label>

            <label>
              Company name
              <input
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                placeholder="Enter company name"
              />
            </label>

            <label>
              Recruiter email
              <input
                type="email"
                value={recruiterEmail}
                onChange={(event) => setRecruiterEmail(event.target.value)}
                placeholder="recruiter@company.com"
              />
            </label>

            <button
              className="primary-btn"
              disabled={loading || !backendOnline}
            >
              {loading ? "Investigating..." : "Verify Website"}
            </button>
          </form>
        </section>

        {urlError && <div className="error-box">{urlError}</div>}

        {loading && (
          <div className="loading-panel">
            <div className="loading-spinner" />
            <strong>Checking website information</strong>
            <p>
              DNS, HTTPS, domain registration and website details are being
              checked. External services may take some time to respond.
            </p>
          </div>
        )}

        {urlResult && <VerificationResult result={urlResult} />}
      </>
    );
  }

  function CombinedPage() {
    return (
      <>
        <Header
          title="Combined Analysis"
          subtitle="Analyze a job offer and inspect its website together"
        />

        <section className="panel">
          <h2>Complete Job Investigation</h2>
          <p className="muted">
            Submit job details and website information for a combined
            evidence-based assessment.
          </p>

          <form onSubmit={analyzeCombined}>
            <label>
              Job description
              <textarea
                value={combinedJob}
                onChange={(event) => setCombinedJob(event.target.value)}
                rows={8}
                maxLength={20000}
                placeholder="Paste the complete job offer..."
                required
              />
            </label>

            <label>
              Company website URL
              <input
                type="url"
                value={combinedUrl}
                onChange={(event) => setCombinedUrl(event.target.value)}
                placeholder="https://company.example"
                required
              />
            </label>

            <label>
              Company name
              <input
                value={combinedCompany}
                onChange={(event) => setCombinedCompany(event.target.value)}
                placeholder="Enter company name"
              />
            </label>

            <label>
              Recruiter email
              <input
                type="email"
                value={combinedEmail}
                onChange={(event) => setCombinedEmail(event.target.value)}
                placeholder="recruiter@company.com"
              />
            </label>

            <button
              className="primary-btn"
              disabled={loading || !backendOnline}
            >
              {loading ? "Running Combined Analysis..." : "Run Combined Analysis"}
            </button>
          </form>
        </section>

        {error && <div className="error-box">{error}</div>}

        {loading && (
          <div className="loading-panel">
            <div className="loading-spinner" />
            <strong>Running complete investigation</strong>
            <p>
              Website evidence and job details are being analyzed. Please
              keep this page open until the investigation finishes.
            </p>
          </div>
        )}

        {combinedResult && (
          <>
            <AnalysisResult result={combinedResult.analysis_data} />
            <VerificationResult result={combinedResult.verification_data} />
          </>
        )}
      </>
    );
  }

  function HistoryPage() {
    return (
      <>
        <Header
          title="Scan History"
          subtitle="Your saved reports from the PostgreSQL database"
        />
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Previous investigations</h2>
              <p className="muted">{history.length} saved records</p>
            </div>
            <button
              className="secondary-btn"
              onClick={() => loadHistory(token)}
            >
              Refresh
            </button>
          </div>

          {historyLoading ? (
            <div className="empty-state">Loading scan history...</div>
          ) : history.length === 0 ? (
            <div className="empty-state">No saved scans yet.</div>
          ) : (
            history.map((scan) => (
              <div className="history-row history-row-action" key={scan.id}>
                <div onClick={() => openSavedScan(scan)}>
                  <strong>
                    {scan.scan_type.replaceAll("_", " ").toUpperCase()}
                  </strong>
                  <p>
                    {scan.company_name ||
                      scan.website_url ||
                      "Job description analysis"}
                  </p>
                  <small>{formatDate(scan.created_at)}</small>
                  {scan.suspicion_score !== null &&
                    scan.suspicion_score !== undefined && (
                      <small>
                        Suspicion score: {scan.suspicion_score}/100
                      </small>
                    )}
                </div>
                <div className="history-actions">
                  {scan.risk_level && (
                    <span
                      className="risk-badge"
                      style={{
                        color: riskColor(scan.risk_level),
                        background: `${riskColor(scan.risk_level)}18`,
                      }}
                    >
                      {scan.risk_level}
                    </span>
                  )}
                  <button
                    className="secondary-btn small-btn"
                    onClick={() => openSavedScan(scan)}
                  >
                    Open
                  </button>
                  <button
                    className="danger-btn"
                    onClick={() => deleteScan(scan.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      </>
    );
  }

  function SecurityPage() {
    return (
      <>
        <Header
          title="Security Intelligence"
          subtitle="Understand what HireSafe AI checks and what its results mean"
        />
        <div className="security-grid">
          <div className="panel">
            <div className="security-icon">◎</div>
            <h3>AI Job Analysis</h3>
            <p>
              Reviews payment requests, employer credibility, employment
              terms and recruiter communication.
            </p>
          </div>
          <div className="panel">
            <div className="security-icon">⌁</div>
            <h3>Website Inspection</h3>
            <p>
              Checks DNS, HTTPS certificates, public domain registration
              and certificate transparency records.
            </p>
          </div>
          <div className="panel">
            <div className="security-icon">◇</div>
            <h3>Company Consistency</h3>
            <p>
              Compares supplied company names with domain and page-title
              terms. This does not prove ownership.
            </p>
          </div>
          <div className="panel">
            <div className="security-icon">▣</div>
            <h3>Private Scan History</h3>
            <p>
              Your account's scan history is saved in PostgreSQL and
              returned only to the authenticated account.
            </p>
          </div>
        </div>
        <section className="panel">
          <h2>Important safety guidance</h2>
          <ul className="safety-list">
            <li>
              Do not pay recruitment, interview or application fees without
              independently verifying the employer and terms.
            </li>
            <li>
              Do not assume every equipment or security deposit is
              fraudulent. Examine the purpose, written agreement, refund
              terms and recipient.
            </li>
            <li>
              HTTPS and a matching domain name do not establish that a
              company or job offer is genuine.
            </li>
            <li>
              Contact the company through independently found official
              channels, not only the contact details in the offer.
            </li>
            <li>
              Never share passwords, OTPs, banking PINs or sensitive
              identity documents with an unverified recruiter.
            </li>
          </ul>
        </section>
      </>
    );
  }
    function AdminPage() {
    return (
      <>
        <Header
          title="Admin Dashboard"
          subtitle="Manage HireSafe AI users and monitor platform activity"
        />

        {adminError && <div className="error-box">{adminError}</div>}

        {adminLoading ? (
          <div className="panel empty-state">
            Loading administrator data...
          </div>
        ) : (
          <>
            <div className="stats-grid">
              <StatCard
                title="Total Users"
                value={adminStats?.total_users}
                icon="♙"
                color="#315b43"
              />
              <StatCard
                title="Total Scans"
                value={adminStats?.total_scans}
                icon="⌕"
                color="#315b43"
              />
              <StatCard
                title="High / Critical Scans"
                value={adminStats?.high_risk_scans}
                icon="⚠"
                color="#d45145"
              />
              <StatCard
                title="Administrators"
                value={adminStats?.total_admins}
                icon="♔"
                color="#c78325"
              />
            </div>

            <section className="panel">
              <div className="section-heading">
                <h2>User Management</h2>
                <button
                  className="secondary-btn"
                  onClick={() => loadAdminData(token)}
                >
                  Refresh
                </button>
              </div>
              {adminUsers.length === 0 ? (
                <div className="empty-state">No user accounts found.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Joined</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminUsers.map((item) => (
                        <tr key={item.id}>
                          <td>{item.name}</td>
                          <td>{item.email}</td>
                          <td>
                            <span className={`role-badge ${item.role}`}>
                              {item.role}
                            </span>
                          </td>
                          <td>{formatDate(item.created_at)}</td>
                          <td>
                            {item.id === user.id ? (
                              <span className="muted">Current account</span>
                            ) : (
                              <button
                                className="secondary-btn small-btn"
                                onClick={() =>
                                  updateUserRole(
                                    item.id,
                                    item.role === "admin" ? "user" : "admin"
                                  )
                                }
                              >
                                Make {item.role === "admin" ? "User" : "Admin"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="panel">
              <h2>All Platform Scans</h2>
              {adminScans.length === 0 ? (
                <div className="empty-state">No platform scans found.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Scan ID</th>
                        <th>User ID</th>
                        <th>Type</th>
                        <th>Risk</th>
                        <th>Score</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminScans.map((scan) => (
                        <tr key={scan.id}>
                          <td>#{scan.id}</td>
                          <td>{scan.user_id}</td>
                          <td>{scan.scan_type.replaceAll("_", " ")}</td>
                          <td>{scan.risk_level || "—"}</td>
                          <td>{scan.suspicion_score ?? "—"}</td>
                          <td>{formatDate(scan.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </>
    );
  }

  function renderPage() {
    switch (page) {
      case "scanner":
        return <ScannerPage />;
      case "verification":
        return <VerificationPage />;
      case "combined":
        return <CombinedPage />;
      case "history":
        return <HistoryPage />;
      case "security":
        return <SecurityPage />;
      case "admin":
        return user.role === "admin" ? <AdminPage /> : <Dashboard />;
      default:
        return <Dashboard />;
    }
  }

  if (!token || !user) {
    return (
      <div className="auth-page">
        <div className="auth-decoration auth-decoration-one" />
        <div className="auth-decoration auth-decoration-two" />

        <div className="auth-card">
          <div className="auth-brand">
            <div className="brand-icon">H</div>
            <div>
              <h1>HireSafe AI</h1>
              <span>SMART JOB PROTECTION</span>
            </div>
          </div>

          <div className="auth-intro">
            <span className="section-label">
              YOUR CAREER SAFETY PARTNER
            </span>
            <h2>
              {authMode === "login"
                ? "Welcome back."
                : "Create your account."}
            </h2>
            <p>
              Detect suspicious job offers and make safer career decisions.
            </p>
          </div>

          <div className="auth-tabs">
            <button
              className={authMode === "login" ? "selected" : ""}
              onClick={() => {
                setAuthMode("login");
                setAuthError("");
              }}
            >
              Login
            </button>
            <button
              className={authMode === "register" ? "selected" : ""}
              onClick={() => {
                setAuthMode("register");
                setAuthError("");
              }}
            >
              Create account
            </button>
          </div>

          <form onSubmit={submitAuth} className="auth-form">
            {authMode === "register" && (
              <label>
                Full name
                <input
                  value={authForm.name}
                  onChange={(event) =>
                    setAuthForm({ ...authForm, name: event.target.value })
                  }
                  placeholder="Enter your name"
                  minLength={2}
                  required
                />
              </label>
            )}

            <label>
              Email address
              <input
                type="email"
                value={authForm.email}
                onChange={(event) =>
                  setAuthForm({ ...authForm, email: event.target.value })
                }
                placeholder="you@example.com"
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={authForm.password}
                onChange={(event) =>
                  setAuthForm({ ...authForm, password: event.target.value })
                }
                placeholder="Enter your password"
                minLength={8}
                required
              />
            </label>

            {authError && <div className="error-box">{authError}</div>}

            <button
              className="primary-btn auth-submit"
              disabled={authLoading}
            >
              {authLoading
                ? "Please wait..."
                : authMode === "login"
                  ? "Login"
                  : "Create Account"}
            </button>
          </form>

          <div className="auth-footer">
            <span
              className={`connection-dot ${
                backendOnline ? "online" : "offline"
              }`}
            />
            {backendOnline
              ? "HireSafe AI services are online"
              : "Waiting for backend connection"}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        {renderPage()}
        <footer className="app-footer">
          HireSafe AI · AI-powered job safety decision support
        </footer>
      </main>
    </div>
  );
}

export default App;