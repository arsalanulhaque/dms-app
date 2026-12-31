import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowBack } from '@mui/icons-material';
import { hasAssetManagement } from '../AssetManagement/Modules';
import { readSession } from '../Context/session';

// Home pages have nothing to go back to. For staff that is the scan page, their first page.
const HOME = ['/modules', '/dashboard', '/assetmanagement'];
const startOf = (session) => (hasAssetManagement(session) ? '/modules' : session?.isAdmin ? '/dashboard' : '/search');

// Where this sign-in began in the browser's history, so that Back never leads to the login page.
// The header calls this on every page, also on those without a Back button.
export const firstIndex = (session) => {
    const index = window.history.state?.idx ?? 0;
    const token = String(session?.token || session?.userID).slice(-20);
    let first = null;
    try { first = JSON.parse(sessionStorage.getItem('firstPage')); } catch (err) { /* start again */ }
    if (first?.token === token && first.index <= index) return first.index;
    sessionStorage.setItem('firstPage', JSON.stringify({ token, index }));
    return index;
};

// Left of a page's heading
const BackButton = () => {
    const navigate = useNavigate();
    const pathname = useLocation().pathname.replace(/\/+$/, '').toLowerCase();
    const session = readSession();
    const start = startOf(session);
    if (!session || HOME.includes(pathname) || pathname === start) return null;
    const back = () => ((window.history.state?.idx ?? 0) > firstIndex(session) ? navigate(-1) : navigate(start, { replace: true }));
    return (
        <button type="button" className="btn btn-outline-primary btn-sm d-inline-flex align-items-center flex-shrink-0 me-3" aria-label="Back" title="Back to the page before" onClick={back}>
            <ArrowBack sx={{ fontSize: 18 }} /><span className="ms-1 d-none d-md-inline">Back</span>
        </button>
    );
};

export default BackButton;
