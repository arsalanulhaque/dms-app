import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, CardActionArea, Dialog, DialogActions, DialogContent, DialogTitle, Snackbar, TextField, Typography } from '@mui/material';
import { Add, ImageOutlined, School, Undo } from '@mui/icons-material';
import Header from '../Components/Header';
import BackButton from '../Components/BackButton';
import Sidebar from '../Components/Sidebar';
import { BASE, FormDialog, ModuleContext, Panel, Pick, Waiting, call, showTime } from './shared';
import Overview from './Overview';
import { BuildingPage, Container, RoomPage } from './Rooms';
import { AssetPage, Register } from './Assets';
import { AuditPage, Audits } from './Audits';
import Reports from './Reports';
import Import from './Import';
import SchoolLogo, { saveLogo } from '../Components/SchoolLogo';
import request from '../Hooks/request';
import { readSession } from '../Context/session';

const MENU = [['', 'Home', 'home'], ['/rooms', 'Buildings and Rooms', 'school'], ['/assets', 'Assets', 'assets'], ['/audits', 'Audits', 'audit'], ['/reports', 'Reports', 'WeeklyReport'], ['/import', 'Import', 'upload']]
    .map(([path, MenuName, Icon]) => ({ Link: BASE + path, MenuName, Icon })).concat({ Link: '/modules', MenuName: 'Switch module', Icon: 'switch' });
// The school a super admin had open last: in this tab, or else the last time they were here
const SCHOOL_KEY = 'assetManagementSchool';
const lastKey = () => `${SCHOOL_KEY}-${readSession()?.userID}`;
const lastSchool = () => Number(sessionStorage.getItem(SCHOOL_KEY) || localStorage.getItem(lastKey()));
// Which menu item a page belongs to: a room is part of Buildings and Rooms
const menuOf = (pathname) => MENU.find(({ Link: link }) => link !== BASE && `${pathname}/`.startsWith(`${link}/`)) || MENU[0];

// For super admins: the same schools as on the DMS Schools page
const SchoolForm = ({ open, onClose, onSaved }) => {
    const [form, setForm] = useState({});
    const [logo, setLogo] = useState(null);
    useEffect(() => { if (open) { setForm({}); setLogo(null); } }, [open]);
    const save = async () => {
        const { id } = await call('post', 'schools', null, form);
        let problem;
        if (logo) await saveLogo(id, logo).catch((err) => { problem = err.message; });
        return onSaved(id, form.SchoolName, problem);
    };
    const field = (name, label, extra) => <TextField size="small" required label={label} value={form[name] || ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...extra} />;
    return (
        <FormDialog open={open} title="Add school" onClose={onClose} onSave={save} saveLabel="Add school">
            {field('SchoolName', 'School name', { autoFocus: true })}
            {field('EmailID', 'Email', { type: 'email' })}
            {field('Address', 'Address')}
            <Box>
                <Typography sx={{ mb: 1 }}>School logo (optional)</Typography>
                <SchoolLogo onChange={setLogo} />
            </Box>
            <Typography variant="body2" color="text.secondary">The school is added to DMS too. You can set up its rooms and assets straight away. Before its own staff can sign in, add their roles and users in DMS.</Typography>
        </FormDialog>
    );
};

const SchoolList = ({ schools, page, onPick, onAdd }) => (
    <Panel title={page === 'Home' ? 'Choose a school' : `Choose a school to open ${page}`} action={<Button variant="contained" startIcon={<Add />} onClick={onAdd}>Add school</Button>}>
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

// The logo of the school that is open, next to the title. Someone's own school has it in the
// header already, so then this is only the button to change it. Changing it is on the Home page.
const TitleLogo = ({ schoolID, schoolName, canChange, inHeader }) => {
    const [logo, setLogo] = useState(null);
    const [open, setOpen] = useState(false);
    useEffect(() => {
        let current = true;
        setLogo(null);
        request('get', `school/${schoolID}/logo`).then(({ data }) => current && setLogo(data)).catch(() => {});
        return () => { current = false; };
    }, [schoolID]);
    const picture = logo && <img src={logo} alt={`Logo of ${schoolName}`} style={{ maxHeight: 56, maxWidth: 170, objectFit: 'contain', display: 'block' }} />;
    if (!canChange) return inHeader ? null : picture;
    return (
        <>
            {logo && !inHeader
                ? <Button onClick={() => setOpen(true)} title="Change the school logo" sx={{ p: 0.75, bgcolor: '#fff', border: '1px solid #e3e8f2' }}>{picture}</Button>
                : <Button variant="outlined" startIcon={<ImageOutlined />} onClick={() => setOpen(true)} sx={{ bgcolor: '#fff', height: 40, whiteSpace: 'nowrap' }}>{logo ? 'School logo' : 'Add school logo'}</Button>}
            <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Logo of {schoolName}</DialogTitle>
                <DialogContent><SchoolLogo schoolID={schoolID} onChange={setLogo} /></DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}><Button variant="contained" onClick={() => setOpen(false)}>Done</Button></DialogActions>
            </Dialog>
        </>
    );
};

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
            const last = lastSchool();
            setMe(result);
            // A school is always open, so every menu item goes to its page straight away. The first
            // time that is the first school in the list, not the super admin's own.
            const open = result.schools.find((s) => s.SchoolID === last) || result.schools.find((s) => s.SchoolID !== result.schoolID) || result.schools[0];
            setSchoolID(result.isSuperAdmin ? open?.SchoolID || null : result.schoolID);
        }).catch(setProblem);
    }, []);

    const api = useCallback(async (method, path, body, params, responseType, headers) => {
        const result = await call(method, path, schoolID, body, params, responseType, headers);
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
        localStorage.setItem(lastKey(), id);
        setSchoolID(Number(id));
        navigate(menuOf(pathname).Link); // the same menu item, for this school
    };
    const schoolAdded = async (id, name, problem) => {
        setMe(await call('get', 'me'));
        setAddingSchool(false);
        pickSchool(id);
        setNote(problem ? { text: `${name} added, but its logo was not saved: ${problem}`, type: 'warning' } : { text: `${name} added.`, type: 'success' });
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
    else if (!schoolID) content = <SchoolList schools={me.schools} page={menuOf(pathname).MenuName} onPick={pickSchool} onAdd={() => setAddingSchool(true)} />;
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
                    <Route path="import" element={<Import />} />
                    <Route path="*" element={<Navigate to={BASE} replace />} />
                </Routes>
            </ModuleContext.Provider>
        );
    }

    return (
        <>
            <Header />
            <Sidebar items={!me || me.can.create ? MENU : MENU.filter((item) => item.MenuName !== 'Import')} />
            <main id="main" className="main">
                <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, '@media (max-width: 768px)': { pl: 4 } }}>{/* room for the menu button on phones */}
                    <div className="pagetitle d-flex align-items-center">
                        <BackButton />
                        <div>
                            <h1>Asset Inventory and Auditing</h1>
                            {shared?.schoolName && !me.isSuperAdmin && <Typography color="text.secondary">{shared.schoolName}</Typography>}
                        </div>
                    </div>
                    {me && schoolID && (
                        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center', mb: 1 }}>
                            <TitleLogo schoolID={schoolID} schoolName={shared.schoolName} canChange={me.can.update && pathname.replace(/\/$/, '') === BASE} inHeader={!me.isSuperAdmin} />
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
