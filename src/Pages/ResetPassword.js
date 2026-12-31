// "Forgot password?" asks for a link by email. The link opens the page to choose a new password.
import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import request from "../Hooks/request";
import iconLogin from "../assets/img/login_icon.png";

const Frame = ({ title, children }) => (
  <div className="container">
    <section className="section register min-vh-100 d-flex flex-column align-items-center justify-content-center py-4">
      <div className="card mb-3" style={{ width: "100%", maxWidth: 420 }}>
        <div className="card-header bg-light d-flex flex-row align-items-center">
          <img src={iconLogin} alt="" className="icon-48" />
          <h1>Login</h1>
        </div>
        <div className="card-body">
          <div className="card-title px-4"><h2 className="h5 text-center">{title}</h2></div>
          {children}
        </div>
        <div className="card-footer bg-light text-end"><Link to="/admin">Back to login</Link></div>
      </div>
    </section>
  </div>
);

// One button, one request at a time, and the server's own message when it did not work
const useSend = () => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async (work) => {
    setBusy(true);
    setError("");
    try { await work(); } catch (err) { setError(err.message); }
    setBusy(false);
  };
  return { busy, error, setError, send };
};

export function ForgotPassword() {
  const { state } = useLocation();
  const [email, setEmail] = useState(state?.email || "");
  const [sent, setSent] = useState("");
  const { busy, error, send } = useSend();
  const submit = (event) => {
    event.preventDefault();
    send(async () => setSent((await request("post", "login/forgot", { email })).message));
  };
  if (sent) return <Frame title="Check your email"><p role="status" className="mb-0">{sent}</p></Frame>;
  return (
    <Frame title="Forgot password?">
      <p>Type your email address. We send you a link to choose a new password.</p>
      <form onSubmit={submit}>
        <label htmlFor="forgotEmail">Email</label>
        <input id="forgotEmail" type="email" className="form-control mb-3" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus required />
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button className="btn btn-primary w-100" type="submit" disabled={busy}>{busy ? "Sending..." : "Send me a link"}</button>
      </form>
    </Frame>
  );
}

export function ResetPassword() {
  const { hash } = useLocation();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [done, setDone] = useState(null);
  const { busy, error, setError, send } = useSend();
  const submit = (event) => {
    event.preventDefault();
    if (password !== again) return setError("The two passwords are not the same.");
    return send(async () => {
      const { data } = await request("post", "login/reset", { ticket: hash.slice(1), password });
      localStorage.removeItem("session"); // it was for the old password
      setDone(data);
    });
  };
  if (!hash) return <Frame title="Choose a new password"><p>This link is not complete. Please open it from the email again, or <Link to="/forgot-password">ask for a new one</Link>.</p></Frame>;
  if (done) {
    return (
      <Frame title="Your password was changed">
        <p role="status">You can sign in with your new password now.{done.hasAuthenticator ? " You still need the code from your authenticator app." : ""}</p>
        <Link to="/admin" replace className="btn btn-primary w-100">Login</Link>
      </Frame>
    );
  }
  return (
    <Frame title="Choose a new password">
      <form onSubmit={submit}>
        <label htmlFor="newPassword">New password</label>
        <input id="newPassword" type="password" className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} aria-describedby="passwordHelp" autoFocus required />
        <p id="passwordHelp" className="text-muted small">At least 8 characters.</p>
        <label htmlFor="passwordAgain">New password again</label>
        <input id="passwordAgain" type="password" className="form-control mb-3" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required />
        {error && <p role="alert" className="text-danger">{error} {/link/.test(error) && <Link to="/forgot-password">Ask for a new link</Link>}</p>}
        <button className="btn btn-primary w-100" type="submit" disabled={busy}>{busy ? "Saving..." : "Save new password"}</button>
      </form>
    </Frame>
  );
}
