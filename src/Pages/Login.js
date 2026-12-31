import FetchData from "../Hooks/FetchData";
import React, { useEffect, useRef, useState } from "react";
import useSession from "../Context/SessionContext";
import { makeSession } from "../Context/session";
import { NOTICE } from "../Hooks/request";
import { useNavigate } from "react-router-dom";
import Alert from "react-bootstrap/Alert";
import { Link } from "react-router-dom";
import iconLogin from "../assets/img/login_icon.png";

function Login() {
  const navigate = useNavigate();
  const [, setSession] = useSession();
  const [notice] = useState(() => sessionStorage.getItem(NOTICE) || "");
  const [alertType, setAlertType] = useState(notice ? "danger" : "");
  const [message, setMessage] = useState(notice);
  const inputRef = useRef(null);

  useEffect(() => {
    sessionStorage.removeItem(NOTICE);
    let intervalID = setInterval(() => {
      inputRef.current.focus();
    }, 1000);

    return () => {
      clearInterval(intervalID);
    };
  }, []);

  const onSubmit = (data) => {
    if (data.length > 10) {
      let httpMethod = "post";
      let endpoint = "login";
      let body = {
        Credentials: {
          NfcID: data,
        },
      };

      FetchData(endpoint, httpMethod, body, (result) => {
        try {
          if (result?.data?.error) {
            setTimeout(() => {
              setAlertType("danger");
              setMessage(result?.data?.message);
            }, 3000);
          } else if (result?.code === "ERR_NETWORK") {
            setAlertType("danger");
            setMessage(result?.message);
            inputRef.current.value = "";
          } else if (result?.data) {
            let session = makeSession(result.data);
            setSession(session);
            session?.isAdmin === true
              ? navigate("/dashboard")
              : navigate("/search");
          } else {
            setAlertType("danger");
            setMessage("Something went wrong. Contact App Developer!");
          }
        } catch (ex) {
          setAlertType("danger");
          setMessage("Something went wrong. Contact App Developer!");
        }
      });
    }
  };

  return (
    <div className="container">
      <section className="section register min-vh-100 d-flex flex-column align-items-center justify-content-center py-4">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-6 col-md-6 d-flex flex-column align-items-center justify-content-center">
              <div className="card mb-3 border border-1">
                <div className="card-header bg-light d-flex flex-row align-items-center">
                <img src={iconLogin} alt="Login icon" className="icon-48" />
                  <h1 className="">Login</h1>
                </div>
                <div className="card-body">
                  <div className="card-title px-4 ">
                    <h5 className="text-center">
                      Please scan your card to begin.
                    </h5>
                  </div>
                  <input
                    name="NfcID"
                    type="text"
                    className="form-control "
                    onChange={(evt) => {
                      onSubmit(evt.target.value);
                    }}
                    ref={inputRef}
                    autoFocus
                  />
                  {alertType === "danger" ? (
                    <Alert className="mt-2" key={alertType} variant={alertType}>
                      {message}
                    </Alert>
                  ) : (
                    <></>
                  )}
                </div>
                <div className="card-footer bg-light m-0 p-0">
                  <div className="m-2 d-flex flex-column align-items-end justify-content-center ">
                    <Link to="/admin" className="link-primary">
                      Login with Credentials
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

export default Login;
