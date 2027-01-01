// Everything the Asset Management pages share: talking to the server, labels, small controls
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
    Alert, Autocomplete, Box, Breadcrumbs, Button, ButtonBase, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
    DialogTitle, LinearProgress, Link, MenuItem, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
    Computer, DesktopWindows, GridView, ViewList, DevicesOther, Dns, Laptop, LaptopChromebook, MeetingRoom, Phone, Print, Router, Speaker,
    Storage, TabletMac, Tv, Videocam, Videocam as Visualiser, Monitor as MonitorIcon, LocalLibrary, School, Business, Inventory2, Groups,
} from '@mui/icons-material';

export const BASE = '/assetmanagement';
export const STATUSES = ['Active', 'Faulty', 'In repair', 'Missing'];
// Out of use, but never erased: each has its own container
export const OUT = ['Disposed', 'Deleted'];
export const isOut = (asset) => OUT.includes(asset.AssetStatus);
export const isMissing = (asset) => asset.AssetStatus === 'Missing';
export const ROOM_TYPES = ['Classroom', 'Office', 'ICT suite', 'Staff room', 'Reception', 'Library', 'Hall', 'Store room', 'Server room', 'Room', 'Area in a room', 'Trolley or cabinet'];
// These are kept inside a room, not directly on a floor
export const IN_ROOM = ['Area in a room', 'Trolley or cabinet'];

// ---------- server ----------
const token = () => JSON.parse(localStorage.getItem('session') || '{}')?.assetToken;

export const call = async (method, path, schoolID, body, params, responseType, headers) => {
    try {
        const response = await axios({
            method, data: body, responseType,
            url: `${process.env.REACT_APP_API_URL}${BASE}/${path}`,
            params: { ...params, school: schoolID || undefined },
            headers: { Authorization: `Bearer ${token() || ''}`, 'Cache-Control': 'no-cache', ...headers },
        });
        return responseType ? response.data : response.data.data;
    } catch (err) {
        let data = err.response?.data;
        if (data instanceof Blob) data = await data.text().then(JSON.parse).catch(() => null);
        const failure = new Error(data?.message || (err.response?.status === 413 && 'That file is too large to send. Split it into parts and try again.') || 'The server could not be reached. Please try again.');
        failure.status = err.response?.status;
        throw failure;
    }
};

export const ModuleContext = createContext(null);
// { me, can, schoolID, schoolName, places, reloadPlaces, api(method, path, body), notify(text, type), version }
export const useModule = () => useContext(ModuleContext);

export const useLoad = (path) => {
    const { api, version } = useModule();
    const [state, setState] = useState({ data: null, error: '' });
    const [turn, setTurn] = useState(0);
    useEffect(() => {
        let current = true;
        api('get', path)
            .then((data) => current && setState({ data, error: '' }))
            .catch((err) => current && setState({ data: null, error: err.message }));
        return () => { current = false; };
    }, [api, path, turn, version]);
    const reload = useCallback(() => setTurn((n) => n + 1), []);
    return { ...state, reload };
};

// ---------- text ----------
export const showDate = (value) => (value ? String(value).slice(0, 10).split('-').reverse().join('/') : '');
export const showTime = (value) => (value ? `${showDate(value)} ${String(value).slice(11, 16)}` : '');
export const percent = (part, total) => (total ? Math.floor((part * 100) / total) : 0);
export const items = (n) => `${n} item${Number(n) === 1 ? '' : 's'}`;

const STATUS_COLOURS = { Active: 'success', Faulty: 'warning', 'In repair': 'info', Missing: 'error', Disposed: 'default', Deleted: 'default' };
const RESULT_COLOURS = { 'Not audited': 'default', Verified: 'success', 'Not found': 'error', Faulty: 'warning', Moved: 'info', 'No longer in use': 'secondary', 'Needs investigation': 'warning' };
export const RESULT_LABELS = { 'Not audited': 'Not audited', Verified: 'Found', 'Not found': 'Missing', Faulty: 'Faulty', Moved: 'In another room', 'No longer in use': 'No longer in use', 'Needs investigation': 'Needs investigation' };
export const StatusChip = ({ value }) => <Chip size="small" label={value} color={STATUS_COLOURS[value]} variant={value === 'Active' ? 'outlined' : 'filled'} />;
export const ResultChip = ({ value }) => <Chip size="small" label={RESULT_LABELS[value] || value} color={RESULT_COLOURS[value]} variant={value === 'Not audited' ? 'outlined' : 'filled'} />;

const pickIcon = (name, list, other) => (list.find(([words]) => words.test(name || '')) || [null, other])[1];
const CATEGORY_ICONS = [[/chromebook/i, LaptopChromebook], [/laptop/i, Laptop], [/desktop|computer/i, DesktopWindows], [/tablet|ipad/i, TabletMac], [/screen|board/i, Tv],
    [/projector/i, Videocam], [/print/i, Print], [/monitor/i, MonitorIcon], [/server/i, Dns], [/switch|router|access/i, Router], [/phone/i, Phone], [/visuali/i, Visualiser], [/audio|speaker/i, Speaker]];
const ROOM_ICONS = [[/trolley/i, Inventory2], [/ict/i, Computer], [/class/i, School], [/office|reception/i, Business], [/library/i, LocalLibrary], [/staff|hall/i, Groups], [/store/i, Storage], [/server/i, Dns]];
export const CategoryIcon = ({ name, ...props }) => { const Icon = pickIcon(name, CATEGORY_ICONS, DevicesOther); return <Icon {...props} />; };
export const RoomIcon = ({ type, ...props }) => { const Icon = pickIcon(type, ROOM_ICONS, MeetingRoom); return <Icon {...props} />; };

// ---------- layout ----------
export const Panel = ({ title, action, children, sx }) => (
    <Box sx={{ bgcolor: '#fff', borderRadius: 2, boxShadow: '0 0 10px rgba(0,0,0,0.05)', p: { xs: 2, md: 2.5 }, mb: 2.5, ...sx }}>
        {(title || action) && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
                <Typography component="h2" sx={{ fontSize: '1.05rem', fontWeight: 600, color: '#012970' }}>{title}</Typography>
                {action}
            </Box>
        )}
        {children}
    </Box>
);
export const Trail = ({ steps }) => (
    <Breadcrumbs sx={{ mb: 1.5, fontSize: '0.9rem' }}>
        {steps.filter(Boolean).map(([label, to]) => (to
            ? <Link key={label} component={RouterLink} to={to} underline="hover">{label}</Link>
            : <Typography key={label} sx={{ fontSize: 'inherit' }} color="text.primary">{label}</Typography>))}
    </Breadcrumbs>
);
export const Waiting = ({ error, reload }) => (error
    ? <Alert severity="error" action={reload && <Button color="inherit" size="small" onClick={reload}>Try again</Button>}>{error}</Alert>
    : <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress aria-label="Loading" /></Box>);
export const Empty = ({ children }) => <Typography color="text.secondary" sx={{ py: 2 }}>{children}</Typography>;
export const Progress = ({ done, total }) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <LinearProgress variant="determinate" value={percent(done, total)} color={done >= total ? 'success' : 'primary'} sx={{ flex: 1, height: 8, borderRadius: 4 }} aria-label="Checked so far" />
        <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{done} of {total} ({percent(done, total)}%)</Typography>
    </Box>
);

// ---------- controls ----------
// The rooms around a room, nearest first, and everything inside it
export const roomsAround = (rooms, room) => {
    const parent = room?.ParentRoomID && rooms.find((r) => r.RoomID === room.ParentRoomID);
    return parent ? [parent, ...roomsAround(rooms, parent)] : [];
};
export const roomsInside = (rooms, roomID) => rooms.filter((r) => r.ParentRoomID === roomID).flatMap((r) => [r, ...roomsInside(rooms, r.RoomID)]);
export const RoomPicker = ({ value, onChange, label = 'Room', exclude, only, ...rest }) => {
    const { places } = useModule();
    const options = places.rooms.filter((r) => r.RoomID !== exclude && (!only || only(r)))
        .sort((a, b) => (a.BuildingName || '').localeCompare(b.BuildingName || '') || a.Label.localeCompare(b.Label));
    return (
        <Autocomplete
            options={options} size="small" fullWidth
            value={options.find((r) => r.RoomID === Number(value)) || null}
            onChange={(e, room) => onChange(room ? room.RoomID : null)}
            getOptionLabel={(r) => r.Label}
            isOptionEqualToValue={(a, b) => a.RoomID === b.RoomID}
            groupBy={(r) => r.BuildingName || 'No building'}
            renderOption={(props, r) => <li {...props} key={r.RoomID}>{r.Label}</li>}
            renderInput={(params) => <TextField {...params} label={label} {...rest} />}
        />
    );
};
// Several rooms, or all of them (an empty list)
const ALL_ROOMS = { RoomID: 0, Label: 'All rooms' };
const CONTAINERS = ['Missing', ...OUT].map((name) => ({ RoomID: name, Label: name }));
export const RoomsPicker = ({ value, onChange, helperText, building, containers }) => {
    const { places } = useModule();
    const rooms = [...places.rooms.filter((r) => !r.ParentRoomID && (!building || r.BuildingID === Number(building))), ...(containers ? CONTAINERS : [])];
    const chosen = rooms.filter((r) => value.includes(r.RoomID));
    return (
        <Autocomplete
            multiple disableCloseOnSelect size="small" fullWidth limitTags={6}
            options={[ALL_ROOMS, ...rooms]} value={chosen.length ? chosen : [ALL_ROOMS]}
            onChange={(e, list, why, detail) => onChange(why === 'clear' || detail?.option.RoomID === 0 ? [] : list.map((r) => r.RoomID).filter(Boolean))}
            getOptionLabel={(r) => r.Label}
            isOptionEqualToValue={(a, b) => a.RoomID === b.RoomID}
            renderOption={(props, r, { selected }) => <li {...props} key={r.RoomID}><Checkbox size="small" checked={selected} sx={{ py: 0 }} />{r.Label}</li>}
            renderInput={(params) => <TextField {...params} label="Rooms" helperText={helperText} />}
        />
    );
};
export const Pick = ({ label, value, onChange, options, all, ...rest }) => (
    <TextField select size="small" fullWidth label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest}>
        {all && <MenuItem value="">{all}</MenuItem>}
        {options.map((o) => (Array.isArray(o) ? o : [o, o])).map(([v, name]) => <MenuItem key={v} value={v}>{name}</MenuItem>)}
    </TextField>
);

// ---------- audit dates ----------
const localDay = (date) => new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const today = () => localDay(new Date());
export const addMonths = (value, months) => {
    const d = new Date(`${value || today()}T12:00:00`);
    d.setMonth(d.getMonth() + months);
    return localDay(d);
};
export const isDue = (row) => Boolean(row.NextAuditDate) && row.NextAuditDate <= addMonths(today(), 1);
export const DueChip = ({ row }) => (isDue(row)
    ? <Chip size="small" color="warning" title={`Next audit: ${showDate(row.NextAuditDate)}`} label={row.NextAuditDate < today() ? 'Audit overdue' : `Due ${showDate(row.NextAuditDate)}`} /> : null);

// The audit part of the asset forms. The server fills in who did it.
export const AuditFields = ({ form, setForm, before }) => {
    const { me } = useModule();
    const last = (form.LastAuditDate || '').slice(0, 10);
    const same = last === (before?.LastAuditDate || '').slice(0, 10) && (form.LastAuditSummary || '') === (before?.LastAuditSummary || '');
    const set = (values) => setForm((old) => ({ ...old, ...values }));
    // A new audit date moves the next one on by a year, unless another date was chosen in this form
    const ownChoice = (form.NextAuditDate || '') !== (before?.NextAuditDate || '') && form.NextAuditDate !== addMonths(last, 12);
    const setLast = (value) => set({ LastAuditDate: value, NextAuditDate: value && !(ownChoice && form.NextAuditDate > value) ? addMonths(value, 12) : form.NextAuditDate });
    const date = { type: 'date', size: 'small', fullWidth: true, InputLabelProps: { shrink: true } };
    return (
        <Box component="fieldset" sx={{ border: '1px solid #d5ddec', borderRadius: 1, p: 2, m: 0, minWidth: 0, display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <Typography component="legend" sx={{ float: 'none', width: 'auto', px: 0.75, mb: 0, fontSize: '0.95rem', fontWeight: 600, color: '#012970' }}>Audit</Typography>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                <TextField label="Last audited" value={last} onChange={(e) => setLast(e.target.value)} {...date} inputProps={{ max: today() }} />
                <Button variant="outlined" onClick={() => setLast(today())} sx={{ height: 40 }}>Today</Button>
            </Box>
            <TextField size="small" label="Audited by" disabled InputLabelProps={{ shrink: true }}
                value={!last ? '' : same ? form.LastAuditBy || '' : me.name} helperText={!last ? 'Your name is added when you enter a date' : same ? '' : 'You, because you are signed in'} />
            <Box>
                <TextField label="Next audit" value={form.NextAuditDate || ''} onChange={(e) => set({ NextAuditDate: e.target.value })} {...date} />
                <Box sx={{ mt: 0.5 }}>
                    {[[6, '6 months'], [12, '1 year'], [24, '2 years']].map(([months, label]) => <Button key={months} size="small" onClick={() => set({ NextAuditDate: addMonths(last, months) })}>{label}</Button>)}
                </Box>
            </Box>
            <TextField size="small" label="Audit summary" multiline value={form.LastAuditSummary || ''} onChange={(e) => set({ LastAuditSummary: e.target.value })} />
        </Box>
    );
};

// A pop-up form: shows the server's message and stays open when saving fails
export const FormDialog = ({ open, title, children, onClose, onSave, saveLabel = 'Save', danger, width = 'sm' }) => {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => { if (open) setError(''); }, [open]);
    const submit = async (event) => {
        event.preventDefault();
        event.stopPropagation();
        setBusy(true);
        setError('');
        try { await onSave(); } catch (err) { setError(err.message); } finally { setBusy(false); }
    };
    return (
        <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth={width} fullWidth>
            <form onSubmit={submit} noValidate>
                <DialogTitle>{title}</DialogTitle>
                <DialogContent>
                    {error && <Alert severity="error" sx={{ mb: 2 }} ref={(box) => box?.scrollIntoView({ block: 'nearest' })}>{error}</Alert>}
                    <Box sx={{ display: 'grid', gap: 2, pt: 1, '& > *': { minWidth: 0 } }}>{children}</Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={onClose} disabled={busy}>Cancel</Button>
                    <Button type="submit" variant="contained" color={danger ? 'error' : 'primary'} disabled={busy}>{busy ? 'Saving...' : saveLabel}</Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

// The asset list used by the register and by each room
export const AssetTable = ({ rows, hideRoom, selected, onSelect, height = 560 }) => {
    const navigate = useNavigate();
    const { can } = useModule();
    const columns = [
        { field: 'AssetName', headerName: 'Name', flex: 1.3, minWidth: 215, renderCell: ({ row }) => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, height: '100%' }}>
                <CategoryIcon name={row.CategoryName} sx={{ color: '#1976d2', fontSize: 20 }} />
                <Link component={RouterLink} to={`${BASE}/assets/${row.AmAssetID}`} underline="hover" onClick={(e) => e.stopPropagation()}>{row.AssetName}</Link>
            </Box>) },
        { field: 'AssetTag', headerName: 'Asset ID', flex: 0.7, minWidth: 100 },
        { field: 'SerialNumber', headerName: 'Serial number', flex: 1, minWidth: 130 },
        !hideRoom && { field: 'Room', headerName: 'Belongs in', flex: 1.1, minWidth: 140, valueFormatter: (value) => value || 'No room yet' },
        { field: 'Holder', headerName: 'On loan to', flex: 0.8, minWidth: 115, valueGetter: (value, row) => (row.HeldSince ? value || 'A former user' : '') },
        { field: 'AssetStatus', headerName: 'Status', width: 100, renderCell: ({ value }) => <StatusChip value={value} /> },
        { field: 'LastAuditDate', headerName: 'Last audit', width: 105, valueFormatter: (value) => showDate(value) || 'Never' },
        { field: 'NextAuditDate', headerName: 'Next audit', width: 105, valueFormatter: (value) => showDate(value) },
        { field: 'Manufacturer', headerName: 'Manufacturer', flex: 0.8, minWidth: 115 },
        { field: 'Model', headerName: 'Model', flex: 1, minWidth: 150 },
    ].filter(Boolean);
    return (
        <Box sx={{ height, width: '100%' }}>
            <DataGrid
                rows={rows} columns={columns} getRowId={(r) => r.AmAssetID}
                initialState={{ pagination: { paginationModel: { pageSize: 25 } } }} pageSizeOptions={[10, 25, 50, 100]}
                checkboxSelection={Boolean(onSelect) && (can.update || can.remove)} disableRowSelectionOnClick
                rowSelectionModel={selected || []} onRowSelectionModelChange={onSelect}
                onRowClick={({ id }) => navigate(`${BASE}/assets/${id}`)}
                localeText={{ noRowsLabel: 'No items to show' }}
                sx={{ border: 'none', '& .MuiDataGrid-row': { cursor: 'pointer' }, '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 600, color: '#666' } }}
            />
        </Box>
    );
};

// ---------- thumbnails ----------
const TILE_COLOURS = [[/laptop|chromebook/i, '#1565c0', '#e3effc'], [/desktop|monitor/i, '#4527a0', '#ece7f7'], [/tablet|ipad/i, '#00796b', '#e0f2f0'], [/screen|projector|visuali/i, '#ad1457', '#fbe6ee'],
    [/print/i, '#bf5700', '#fdeedd'], [/server|switch|router/i, '#37474f', '#e7ecef'], [/phone|audio/i, '#2e7d32', '#e6f3e7']];
const AssetTile = ({ asset, selected, onToggle, hideRoom }) => {
    const [, colour, back] = TILE_COLOURS.find(([words]) => words.test(asset.CategoryName || '')) || [null, '#455a64', '#eceff1'];
    const disposed = isOut(asset);
    return (
        <Box sx={{ position: 'relative', border: '1px solid', borderColor: selected ? '#1976d2' : '#e3e8f2', borderRadius: 2, bgcolor: selected ? '#f0f6ff' : '#fff', overflow: 'hidden', '&:hover, &:focus-within': { borderColor: '#1976d2', boxShadow: 2 } }}>
            <ButtonBase component={RouterLink} to={`${BASE}/assets/${asset.AmAssetID}`} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', width: '100%', height: '100%', textAlign: 'left', color: 'inherit', '&:hover': { color: 'inherit' } }}>
                <Box sx={{ height: 72, display: 'grid', placeItems: 'center', bgcolor: back, filter: disposed ? 'grayscale(1)' : 'none' }}><CategoryIcon name={asset.CategoryName} sx={{ fontSize: 42, color: colour }} /></Box>
                <Box sx={{ p: 1.25 }}>
                    <Typography sx={{ fontWeight: 600, color: '#012970', fontSize: '0.95rem', lineHeight: 1.3, overflowWrap: 'anywhere' }}>{asset.AssetName}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{asset.AssetTag}</Typography>
                    {!hideRoom && !disposed && <Typography variant="body2" color="text.secondary">{asset.Room || 'No room yet'}</Typography>}
                    {asset.HeldSince && <Typography variant="body2" sx={{ color: '#1565c0' }}>With {asset.Holder || 'a former user'}</Typography>}
                    {disposed && <Typography variant="body2">{[showDate(asset.DisposedDate), asset.DisposalReason].filter(Boolean).join(': ')}</Typography>}
                    {!disposed && (
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                            {asset.AssetStatus !== 'Active' && <StatusChip value={asset.AssetStatus} />}
                            <DueChip row={asset} />
                        </Box>
                    )}
                </Box>
            </ButtonBase>
            {onToggle && <Checkbox size="small" checked={selected} onChange={onToggle} inputProps={{ 'aria-label': `Select ${asset.AssetName} ${asset.AssetTag}` }} sx={{ position: 'absolute', top: 4, left: 4, p: 0.25, bgcolor: 'rgba(255,255,255,0.85)', borderRadius: 1, '&:hover': { bgcolor: '#fff' } }} />}
        </Box>
    );
};

// Assets as thumbnails, or as a list for those who prefer it (remembered on this computer)
const VIEW_KEY = 'assetManagementView';
const PAGE = 48;
export const AssetBrowser = ({ rows: unsorted, hideRoom, selected, onSelect, empty = 'No items to show.' }) => {
    const { can } = useModule();
    const [view, setView] = useState(() => (localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'tiles'));
    const [limit, setLimit] = useState(PAGE);
    const choose = (next) => { if (next) { localStorage.setItem(VIEW_KEY, next); setView(next); } };
    if (!unsorted.length) return <Empty>{empty}</Empty>;
    // "iPad 2" comes before "iPad 10"
    const rows = [...unsorted].sort((a, b) => a.AssetName.localeCompare(b.AssetName, undefined, { numeric: true }));
    const pick = onSelect && (can.update || can.remove) ? onSelect : null;
    const toggle = (id) => pick(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
    const everything = selected?.length === rows.length;
    return (
        <>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                {pick && view === 'tiles' ? <Button size="small" onClick={() => pick(everything ? [] : rows.map((r) => r.AmAssetID))}>{everything ? 'Clear selection' : `Select all ${rows.length}`}</Button> : <span />}
                <ToggleButtonGroup exclusive size="small" value={view} onChange={(e, v) => choose(v)}>
                    <ToggleButton value="tiles" aria-label="Show as thumbnails"><GridView fontSize="small" /></ToggleButton>
                    <ToggleButton value="list" aria-label="Show as a list"><ViewList fontSize="small" /></ToggleButton>
                </ToggleButtonGroup>
            </Box>
            {view === 'list' ? <AssetTable rows={rows} hideRoom={hideRoom} selected={selected} onSelect={onSelect} height={Math.min(560, 190 + rows.length * 52)} /> : (
                <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
                    {rows.slice(0, limit).map((a) => <AssetTile key={a.AmAssetID} asset={a} hideRoom={hideRoom} selected={Boolean(selected?.includes(a.AmAssetID))} onToggle={pick && (() => toggle(a.AmAssetID))} />)}
                </Box>
            )}
            {view === 'tiles' && rows.length > limit && <Box sx={{ textAlign: 'center', mt: 2 }}><Button variant="outlined" onClick={() => setLimit(limit + PAGE)}>Show more ({rows.length - limit} left)</Button></Box>}
        </>
    );
};
