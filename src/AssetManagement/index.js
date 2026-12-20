import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, CardActionArea, Snackbar, TextField, Typography } from '@mui/material';
import { Add, School, Undo } from '@mui/icons-material';
import Header from '../Components/Header';
import Sidebar from '../Components/Sidebar';
import { BASE, FormDialog, ModuleContext, Panel, Pick, Waiting, call, showTime } from './shared';
import Overview from './Overview';
import { BuildingPage, Container, RoomPage } from './Rooms';
import { AssetPage, Register } from './Assets';
import { AuditPage, Audits } from './Audits';
import Reports from './Reports';

const MENU = [['', 'Home', 'home'], ['/rooms', 'Buildings and Rooms', 'school'], ['/assets', 'Assets', 'assets'], ['/audits', 'Audits', 'audit'], ['/reports', 'Reports', 'WeeklyReport']]
    .map(([path, MenuName, Icon]) => ({ Link: BASE + path, MenuName, Icon })).concat({ Link: '/modules', MenuName: 'Switch module', Icon: 'switch' });
const SCHOOL_KEY = 'assetManagementSchool';

// For super admins: the same schools as on the DMS Schools page
const SchoolForm = ({ open, onClose, onSaved }) => {
    const [form, setForm] = useState({});
    useEffect(() => { if (open) setForm({}); }, [open]);
    const field = (name, label, extra) => <TextField size="small" required label={label} value={form[name] || ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...extra} />;
    return (
        <FormDialog open={open} title="Add school" onClose={onClose} onSave={async () => onSaved((await call('post', 'schools', null, form)).id, form.SchoolName)} saveLabel="Add school">
            {field('SchoolName', 'School name', { autoFocus: true })}
            {field('EmailID', 'Email', { type: 'email' })}
            {field('Address', 'Address')}
            <Typography variant="body2" color="text.secondary">The school is added to DMS too. You can set up its rooms and assets straight away. Before its own staff can sign in, add their roles and users in DMS.</Typography>
        </FormDialog>
    );
};

const SchoolList = ({ schools, onPick, onAdd }) => (
    <Panel title="Choose a school" action={<Button variant="contained" startIcon={<Add />} onClick={onAdd}>Add school</Button>}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
            {schools.map((s) => (
                <CardActionArea key={s.SchoolID} onClick={() => onPick(s.SchoolID)} sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, p: 2, border: '1px solid #e3e8f2', borderRadius: 2 }}>
                    <School sx={{ color: '#1976d2', fontSize: 32 }} />
                    <Typography sx={{ fontWeight: 600, color: '#012970' }}>{s.SchoolName}</Typography>
                </CardActionArea>
            ))}
        </Box>
    </Panel>
);

// Steps back through your own actions of the last 24 hours, newest first
const UndoButton = ({ api, version, onUndone }) => {
    const [last, setLast] = useState(null);
    const [asking, setAsking] = useState(false);
    useEffect(() => {
        let current = true;
        api('get', 'undo').then((found) => current && setLast(found)).catch(() => current && setLast(null));
        return () => { current = false; };
    }, [api, version]);
    const run = async () => {
        const { undone } = await api('post', 'undo', { ActionID: last.ActionID });
        setAsking(false);
        onUndone(undone);
    };
    return (
        <>
            <Button variant="outlined" startIcon={<Undo />} disabled={!last} title={last ? last.Description : 'Nothing to undo'} onClick={() => setAsking(true)} sx={{ bgcolor: '#fff', height: 40, whiteSpace: 'nowrap' }}>Undo last action</Button>
            <FormDialog open={asking && Boolean(last)} title="Undo your last action?" onClose={() => setAsking(false)} onSave={run} saveLabel="Undo">
                <Typography><b>{last?.Description}</b><br />{showTime(last?.CreatedAt)}</Typography>
                <Typography variant="body2" color="text.secondary">Everything goes back to how it was before this action.</Typography>
            </FormDialog>
        </>
    );
};

export default function AssetManagement() {
    const [me, setMe] = useState(null);
    const [problem, setProblem] = useState(null);
    const [schoolID, setSchoolID] = useState(null);
    const [places, setPlaces] = useState(null);
    const [note, setNote] = useState(null);
    const [addingSchool, setAddingSchool] = useState(false);
    const [writes, setWrites] = useState(0); // goes up after every save
    const [version, setVersion] = useState(0); // goes up after an undo, so open pages reload
    const { pathname } = useLocation();
    useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
    const navigate = useNavigate();

    useEffect(() => {
        call('get', 'me').then((result) => {
            const last = Number(sessionStorage.getItem(SCHOOL_KEY));
            setMe(result);
            if (!result.isSuperAdmin) setSchoolID(result.schoolID);
            else if (result.schools.some((s) => s.SchoolID === last)) setSchoolID(last);
        }).catch(setProblem);
    }, []);

    const api = useCallback(async (method, path, body, params, responseType) => {
        const result = await call(method, path, schoolID, body, params, responseType);
        if (method !== 'get') setWrites((n) => n + 1);
        return result;
    }, [schoolID]);
    const reloadPlaces = useCallback(() => api('get', 'places').then(setPlaces).catch(setProblem), [api]);
    useEffect(() => {
        setPlaces(null);
        if (schoolID) reloadPlaces();
    }, [schoolID, reloadPlaces]);

    const pickSchool = (id) => {
        sessionStorage.setItem(SCHOOL_KEY, id);
        setSchoolID(Number(id));
        navigate(BASE);
    };
    const schoolAdded = async (id, name) => {
        setMe(await call('get', 'me'));
        setAddingSchool(false);
        pickSchool(id);
        setNote({ text: `${name} added.`, type: 'success' });
    };
    const notify = useCallback((text, type = 'success') => setNote({ text, type }), []);
    const shared = useMemo(() => me && ({
        me, can: me.can, schoolID, places, reloadPlaces, api, notify, version,
        schoolName: me.schools.find((s) => s.SchoolID === schoolID)?.SchoolName,
    }), [me, schoolID, places, reloadPlaces, api, notify, version]);
    const undone = (what) => { setVersion((n) => n + 1); reloadPlaces(); notify(`Undone: ${what}`); };

    let content;
    if (problem?.status === 401) {
        content = (
            <Alert severity="info" action={<Button component={Link} to="/admin" color="inherit">Sign in</Button>}>
                Asset Management needs an email and password sign-in. Please sign in again to open it.
            </Alert>
        );
    } else if (problem) content = <Alert severity="error">{problem.message}</Alert>;
    else if (!me) content = <Waiting />;
    else if (!schoolID) content = <SchoolList schools={me.schools} onPick={pickSchool} onAdd={() => setAddingSchool(true)} />;
    else if (!places) content = <Waiting />;
    else {
        content = (
            <ModuleContext.Provider value={shared}>
                <Routes key={schoolID}>
                    <Route index element={<Overview />} />
                    <Route path="assets" element={<Register />} />
                    <Route path="assets/:id" element={<AssetPage />} />
                    <Route path="rooms" element={<BuildingPage />} />
                    <Route path="rooms/building/:id" element={<BuildingPage />} />
                    <Route path="rooms/missing" element={<Container key="Missing" status="Missing" />} />
                    <Route path="rooms/disposed" element={<Container key="Disposed" status="Disposed" />} />
                    <Route path="rooms/deleted" element={<Container key="Deleted" status="Deleted" />} />
                    <Route path="rooms/:id" element={<RoomPage />} />
                    <Route path="audits" element={<Audits />} />
                    <Route path="audits/:id" element={<AuditPage />} />
                    <Route path="reports" element={<Reports />} />
                    <Route path="*" element={<Navigate to={BASE} replace />} />
                </Routes>
            </ModuleContext.Provider>
        );
    }

    return (
        <>
            <Header />
            <Sidebar items={MENU} />
            <main id="main" className="main">
                <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, '@media (max-width: 768px)': { pl: 4 } }}>{/* room for the menu button on phones */}
                    <div className="pagetitle">
                        <h1>Asset Inventory and Auditing</h1>
                        {shared?.schoolName && !me.isSuperAdmin && <Typography color="text.secondary">{shared.schoolName}</Typography>}
                    </div>
                    {me && schoolID && (
                        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 1 }}>
                            {me.isSuperAdmin && <Pick label="School" value={schoolID} onChange={pickSchool} options={me.schools.map((s) => [s.SchoolID, s.SchoolName])} sx={{ width: 280, bgcolor: '#fff' }} />}
                            {me.isSuperAdmin && <Button variant="outlined" startIcon={<Add />} onClick={() => setAddingSchool(true)} sx={{ bgcolor: '#fff', height: 40, whiteSpace: 'nowrap' }}>Add school</Button>}
                            {(me.can.create || me.can.update || me.can.remove) && <UndoButton api={api} version={writes} onUndone={undone} />}
                        </Box>
                    )}
                </Box>
                {content}
                <SchoolForm open={addingSchool} onClose={() => setAddingSchool(false)} onSaved={schoolAdded} />
                <Snackbar open={Boolean(note)} autoHideDuration={4000} onClose={(e, why) => why !== 'clickaway' && setNote(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
                    {note ? <Alert severity={note.type} variant="filled" onClose={() => setNote(null)}>{note.text}</Alert> : undefined}
                </Snackbar>
            </main>
        </>
    );
}
