import { Link, useLocation, useNavigate } from "react-router-dom";
import useSession from '../Context/SessionContext';
import React, { useState, useEffect } from "react";
import { ArrowBack } from '@mui/icons-material';
import iconProfile from '../assets/img/profile.png';
import { readSession } from '../Context/session';
import { hasAssetManagement } from '../AssetManagement/Modules';

// Where this sign-in began in the browser's history, so that Back never leads to the login page
const historyIndex = () => window.history.state?.idx ?? 0;
const firstIndex = (token) => {
    const index = historyIndex();
    let first = null;
    try { first = JSON.parse(sessionStorage.getItem('firstPage')); } catch (err) { /* start again */ }
    if (first?.token === token && first.index <= index) return first.index;
    sessionStorage.setItem('firstPage', JSON.stringify({ token, index }));
    return index;
};

const BackButton = ({ session, small }) => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const start = hasAssetManagement(session) ? '/modules' : session.isAdmin ? '/dashboard' : '/search';
    const canGoBack = historyIndex() > firstIndex(String(session.token || session.userID).slice(-20));
    return (
        <button type="button" className="btn btn-outline-primary btn-sm d-flex align-items-center me-3" aria-label="Back" title="Back to the page before"
            disabled={!canGoBack && pathname === start} onClick={() => (canGoBack ? navigate(-1) : navigate(start, { replace: true }))}>
            <ArrowBack sx={{ fontSize: 18 }} />{!small && <span className="ms-1">Back</span>}
        </button>
    );
};

function Header() {
    const [getSession, , killSession] = useSession();
    const [isMobileView, setIsMobileView] = useState(window.innerWidth <= 768);

    const session = getSession() || {};
    const user = session.data?.[0] || {};
    const [logo, setLogo] = useState(session.logo);
    useEffect(() => {
        const update = () => setLogo(readSession()?.logo);
        window.addEventListener('schoolLogo', update);
        return () => window.removeEventListener('schoolLogo', update);
    }, []);
    const username = user.Username || "User";
    const privilege = user.PreviligeName || "User";

    const handleLogout = () => {
        killSession();
    };

    const toggleSidebar = () => {
        document.body.classList.toggle('toggle-sidebar');
        const sidebar = document.getElementById('sidebar');
        if (sidebar) {
            sidebar.classList.toggle('mobile-nav-active');
        }
    };

    // Handle window resize
    useEffect(() => {
        const handleResize = () => {
            setIsMobileView(window.innerWidth <= 768);
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    return (
        <header id="header" className="header fixed-top d-flex align-items-center shadow-sm bg-white">
            <div className="d-flex align-items-center justify-content-between w-100">
                <div className="d-flex align-items-center">
                    {isMobileView && (
                        <button
                            className="toggle-sidebar-btn btn btn-link border-0 p-0 me-3"
                            onClick={toggleSidebar}
                            style={{ 
                                boxShadow: "none",
                                fontSize: "1.5rem",
                                color: "#333",
                                display: "flex",
                                alignItems: "center"
                            }}
                        >
                            <i className="bi bi-list"></i>
                        </button>
                    )}
                    <BackButton session={session} small={isMobileView} />
                    <div className="logo d-flex align-items-center">
                        {logo && <img src={logo} alt={session.schoolName || 'School logo'} style={{ height: 'auto', width: 'auto', maxHeight: isMobileView ? 34 : 44, maxWidth: isMobileView ? 110 : 170, objectFit: 'contain', marginRight: 14 }} />}
                        <span className="fw-bold" style={{ fontSize: isMobileView ? '1rem' : '1.25rem', whiteSpace: 'nowrap' }}>
                            {isMobileView ? 'AMS' : 'Asset Management System'}
                        </span>
                    </div>
                </div>

                <nav className="header-nav">
                    <ul className="d-flex align-items-center mb-0">
                        <li className="nav-item dropdown">
                            <button
                                className="nav-link nav-profile d-flex align-items-center pe-0 btn btn-link border-0 p-0"
                                type="button"
                                id="profileDropdown"
                                data-bs-toggle="dropdown"
                                aria-expanded="false"
                                style={{ boxShadow: "none" }}
                            >
                                <img 
                                    src={iconProfile} 
                                    alt="Profile" 
                                    className="rounded-circle" 
                                    width={isMobileView ? 32 : 36} 
                                    height={isMobileView ? 32 : 36} 
                                />
                                <span className="d-none d-md-block dropdown-toggle ps-2">
                                    {username}
                                </span>
                            </button>
                            <ul 
                                className="dropdown-menu dropdown-menu-end dropdown-menu-arrow profile"
                                style={{
                                    minWidth: '200px',
                                    padding: '10px 0',
                                    boxShadow: '0 5px 15px rgba(0,0,0,0.1)'
                                }}
                            >
                                <li className="dropdown-header">
                                    <h6 className="mb-0">{username}</h6>
                                    <span className="text-muted small">{privilege}</span>
                                </li>
                                <li>
                                    <hr className="dropdown-divider" />
                                </li>
                                <li>
                                    {user.IsAdmin === 1 && (
                                        <>
                                            <Link
                                                to="/dashboard"
                                                className="dropdown-item d-flex align-items-center"
                                                style={{
                                                    padding: '10px 20px',
                                                    transition: 'all 0.2s'
                                                }}
                                            >
                                                <i className="bi bi-house me-2"></i>
                                                <span>Dashboard</span>
                                            </Link>
                                            <hr className="dropdown-divider" />
                                        </>
                                    )}
                                    {session.assetToken && (
                                        <>
                                            <Link to="/sign-in-security" className="dropdown-item d-flex align-items-center" style={{ padding: '10px 20px', transition: 'all 0.2s' }}>
                                                <i className="bi bi-shield-lock me-2"></i>
                                                <span>Sign-in security</span>
                                            </Link>
                                            <hr className="dropdown-divider" />
                                        </>
                                    )}
                                    <Link
                                        to="/Login"
                                        onClick={handleLogout}
                                        className="dropdown-item d-flex align-items-center"
                                        style={{
                                            padding: '10px 20px',
                                            transition: 'all 0.2s'
                                        }}
                                    >
                                        <i className="bi bi-box-arrow-right me-2"></i>
                                        <span className="text-danger">Sign Out</span>
                                    </Link>
                                </li>
                            </ul>
                        </li>
                    </ul>
                </nav>
            </div>

            <style>
                {`
                    .header {
                        height: 60px;
                        padding: 0 20px;
                        transition: all 0.3s;
                    }

                    .dropdown-item:hover {
                        background-color: #f8f9fa;
                    }

                    .toggle-sidebar-btn:hover {
                        color: #c20001 !important;
                    }

                    @media (max-width: 768px) {
                        .header {
                            padding: 0 15px;
                        }
                        
                        .nav-profile {
                            padding: 5px !important;
                        }
                    }

                    @media (min-width: 769px) {
                        .toggle-sidebar-btn {
                            display: none;
                        }
                    }
                `}
            </style>
        </header>
    );
}

export default Header;