import { useFormik } from "formik";
import { Link } from "react-router-dom";
import * as Yup from "yup";
import FetchData from "../Hooks/FetchData";
import React, { useEffect, useState } from "react";
import useSession from "../Context/SessionContext";
import { makeSession } from "../Context/session";
import request, { NOTICE } from "../Hooks/request";
import { AuthenticatorSetup, BackupCodes, CodeForm } from "../Components/Authenticator";
import { useNavigate } from "react-router-dom";
import Alert from "react-bootstrap/Alert";
import iconLogin from "../assets/img/login_icon.png";
import { hasAssetManagement } from "../AssetManagement/Modules";

function AdminLogin() {
  const [, setSession] = useSession();
  const navigate = useNavigate();
  const [notice] = useState(() => sessionStorage.getItem(NOTICE) || "");
  const [alertType, setAlertType] = useState(notice ? "danger" : "");
  const [message, setMessage] = useState(notice);
  const [step, setStep] = useState(null); // after the password: { ticket, setup, answer }
  const [backup, setBackup] = useState(false);
  useEffect(() => sessionStorage.removeItem(NOTICE), []);

  const enter = (answer) => {
    const session = makeSession(answer);
    setSession(session);
    hasAssetManagement(session)
      ? navigate("/modules") // choose between the two modules
      : session?.isAdmin === true
      ? navigate("/dashboard")
      : navigate("/search");
  };
  const startAgain = (text) => {
    setStep(null);
    setBackup(false);
    setAlertType(text ? "danger" : "");
    setMessage(text || "");
  };
  const secondStep = async ({ step: kind, ticket }) => {
    setAlertType("");
    try {
      setStep({ ticket, setup: kind === "setup" ? (await request("post", "login/setup", { ticket })).data : null });
    } catch (err) {
      startAgain(err.message);
    }
  };
  const checkCode = async (code) => {
    try {
      const answer = await request("post", "login/code", { ticket: step.ticket, code });
      answer.backupCodes ? setStep({ ...step, answer }) : enter(answer);
    } catch (err) {
      if (err.status !== 401) throw err;
      startAgain(err.message);
    }
  };

  const validationSchema = Yup.object().shape({
    Email: Yup.string().email().required("Email is required"),
    Password: Yup.string().required("Password is required"),
  });

  const formik = useFormik({
    enableReinitialize: true, // This ensures the form will reinitialize when the userData changes
    validationSchema,
    validateOnChange: false,
    validateOnBlur: false,
    initialValues: {
      Email: "",
      Password: "",
    },
    onSubmit: (data) => {
      let httpMethod = "post";
      let endpoint = "login";
      let body = {
        Credentials: {
          email: data.Email,
          password: data.Password,
        },
      };

      FetchData(endpoint, httpMethod, body, (result) => {
        try {
          if (result?.data?.step) {
            secondStep(result.data);
          } else if (result?.data?.error) {
            setTimeout(() => {
              setAlertType("danger");
              setMessage(result?.data?.message);
            }, 3000);
          } else if (result?.code === "ERR_NETWORK") {
            setAlertType("danger");
            setMessage(result?.message);
          } else if (result?.data) {
            enter(result.data);
          } else {
            setAlertType("danger");
            setMessage("Something went wrong. Contact App Developer!");
          }
        } catch (ex) {
          setAlertType("danger");
          setMessage("Something went wrong. Contact App Developer!");
        }
      });
    },
  });

  return (
    <div className="container">
      <section className="section register min-vh-100 d-flex flex-column align-items-center justify-content-center py-4">
        <div className="container">
          <div className="row justify-content-center">
            <div className={`${step ? "col-lg-5 col-md-8" : "col-lg-4 col-md-6"} d-flex flex-column align-items-center justify-content-center`}>
              <div className="card mb-3">
                <div className="card-header bg-light d-flex flex-row align-items-center">
                  <img src={iconLogin} alt="Admin login icon" className="icon-48" />
                  <h1 className="">Login</h1>
                </div>
                <div className="card-body">
                  <div className="card-title px-4 ">
                    <h5 className="text-center">{!step ? "Login" : step.answer || step.setup ? "Set up your authenticator app" : "Enter your code"}</h5>
                  </div>
                  {step?.answer && <BackupCodes codes={step.answer.backupCodes} button="Saved, continue" onDone={() => enter(step.answer)} />}
                  {step?.setup && !step.answer && (
                    <>
                      <p>Your school asks you to sign in with a code from an app on your phone. You set this up once.</p>
                      <AuthenticatorSetup {...step.setup} onCode={checkCode} />
                    </>
                  )}
                  {step && !step.setup && (
                    <>
                      <p>{backup ? "Type one of the backup codes you saved." : "Open the authenticator app on your phone and type the code for DMS."}</p>
                      <CodeForm key={String(backup)} onCode={checkCode} backup={backup} label={backup ? "Backup code" : "6-digit code"} button="Login" />
                      <div className="mt-3 d-flex justify-content-between">
                        <button type="button" className="btn btn-link p-0" onClick={() => setBackup(!backup)}>{backup ? "Use the app" : "I don't have my phone"}</button>
                        <button type="button" className="btn btn-link p-0" onClick={() => startAgain()}>Back</button>
                      </div>
                      {backup && <p className="text-muted small mt-2 mb-0">No backup codes left? Ask your school's admin to reset your app.</p>}
                    </>
                  )}
                  {!step && <form className="row g-3 " onSubmit={formik.handleSubmit}>
                    <div className="col-12">
                      <div className="form-group">
                        <label htmlFor="Email">Email </label>
                        <input
                          name="Email"
                          type="email"
                          className="form-control"
                          onChange={formik.handleChange}
                          value={formik.values.Email}
                        />
                        {formik.submitCount > 0 && formik.errors.Email && (
                          <p className="text-danger">{formik.errors.Email}</p>
                        )}
                      </div>
                    </div>
                    <div className="col-12">
                      <div className="form-group">
                        <div>
                          <label htmlFor="Password">Password</label>
                          <input
                            name="Password"
                            type="password"
                            className="form-control"
                            onChange={formik.handleChange}
                            value={formik.values.Password}
                          />
                        </div>
                        {formik.submitCount > 0 && formik.errors.Password && (
                          <p className="text-danger">{formik.errors.Password}</p>
                        )}
                        <div className="text-end mt-1">
                          <Link to="/forgot-password" state={{ email: formik.values.Email }}>Forgot password?</Link>
                        </div>
                      </div>
                    </div>
                    <div className="col-12">
                      <div className="form-check">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          name="remember"
                          value="true"
                          id="rememberMe"
                        />
                        <label
                          className="form-check-label"
                          htmlFor="rememberMe"
                        >
                          Remember me
                        </label>
                      </div>
                    </div>
                    <div className="col-12">
                      <button className="btn btn-primary w-100" type="submit">
                        Login
                      </button>
                    </div>
                  </form>}
                </div>
                <div className="card-footer bg-light m-0 p-0">
                  {alertType === "danger" ? (
                    <Alert key={alertType} variant={alertType}>
                      {message}
                    </Alert>
                  ) : (
                    <></>
                  )}
                  <div className="m-2 d-flex flex-column align-items-end justify-content-center">
                    <Link to="/login" className="link-primary">
                      Login at Booth
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default AdminLogin;
