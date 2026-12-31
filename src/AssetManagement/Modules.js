// The screen after sign-in, for people who can use both parts of the system
import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Box, ButtonBase, Typography } from '@mui/material';
import Header from '../Components/Header';
import iconAssets from '../assets/img/assets.svg';
import iconDevices from '../assets/img/devices.png';

const ASSETS = '/assetmanagement';
export const hasAssetManagement = (session) => Boolean(session?.assetToken && session?.data?.some((row) => row.Link === ASSETS));

const Module = ({ to, icon, title, text }) => (
    <ButtonBase component={Link} to={to} sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', gap: 1.5, p: 4, bgcolor: '#fff', color: 'inherit', borderRadius: 3, border: '2px solid transparent', boxShadow: '0 2px 14px rgba(1,41,112,0.1)', textAlign: 'center', '&:hover, &:focus-visible': { borderColor: '#1976d2', color: 'inherit' } }}>
        <img src={icon} alt="" width="76" height="76" style={{ objectFit: 'contain' }} />
        <Typography component="h2" sx={{ fontSize: '1.35rem', fontWeight: 600, color: '#012970' }}>{title}</Typography>
        <Typography color="text.secondary">{text}</Typography>
    </ButtonBase>
);

export default function Modules() {
    const session = JSON.parse(localStorage.getItem('session') || 'null');
    if (!session) return <Navigate to="/admin" replace />;
    const devices = session.isAdmin ? '/dashboard' : '/search';
    if (!session.data?.some((row) => row.Link === ASSETS)) return <Navigate to={devices} replace />;
    return (
        <>
            <Header />
            <main style={{ maxWidth: 900, margin: '0 auto', padding: '120px 20px 40px' }}>
                {session.logo && <img src={session.logo} alt={session.schoolName || ''} style={{ backgroundColor: '#fff', padding: 12, borderRadius: 8, boxShadow: '0 0 12px rgba(1, 41, 112, 0.08)', display: 'block', maxHeight: 130, maxWidth: '70%', objectFit: 'contain', margin: '0 auto 24px' }} />}
                <Typography component="h1" sx={{ fontSize: '1.8rem', fontWeight: 600, color: '#012970', textAlign: 'center', mb: 4 }}>
                    Welcome, {session.data[0]?.Username}. Where would you like to go?
                </Typography>
                <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                    <Module to={ASSETS} icon={iconAssets} title="Asset Inventory and Auditing" text="What the school owns, which room it belongs in, yearly audits and reports." />
                    <Module to={devices} icon={iconDevices} title="Device Management" text="Book devices in and out, see who has what, and manage users." />
                </Box>
            </main>
        </>
    );
}
