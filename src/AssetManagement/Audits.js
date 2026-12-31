import React, { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { Alert, Autocomplete, Box, Button, Chip, Link, List, ListItemButton, ListItemText, Menu, MenuItem, TextField, Typography } from '@mui/material';
import { Add, EditOutlined, QrCodeScanner } from '@mui/icons-material';
import { BASE, CategoryIcon, Empty, FormDialog, Panel, Pick, Progress, RESULT_LABELS, ResultChip, RoomPicker, RoomsPicker, Trail, Waiting, addMonths, items, showDate, today, useLoad, useModule } from './shared';
import { useOnOpen } from './AssetForms';

// Starts an audit, or (with audit) edits one that is in progress
const AuditForm = ({ open, audit, onClose, onSaved }) => {
    const { api, me } = useModule();
    const [form, setForm] = useState({ rooms: [] });
    const [auditors, setAuditors] = useState([]);
    useOnOpen(open, () => {
        const year = new Date().getFullYear();
        setForm(audit ? { ...audit, rooms: [] } : { AuditYear: year, StartDate: today(), NextAuditDate: addMonths(today(), 12), AuditName: `Annual ICT Asset Audit ${year}`, AuditorID: '', rooms: [] });
        api('get', 'auditors').then(setAuditors).catch(() => setAuditors([]));
    });
    const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
    const save = async () => {
        const { rooms, ...body } = form;
        const result = audit ? await api('put', `audits/${audit.AuditID}`, { ...body, AddRoomIDs: rooms }) : await api('post', 'audits', { ...body, RoomIDs: rooms });
        onSaved(result?.id);
    };
    const people = auditors.map((a) => [a.UserID, a.Name]);
    if (audit?.AuditorID && !auditors.some((a) => a.UserID === audit.AuditorID)) people.unshift([audit.AuditorID, audit.AuditorName]);
    const date = { type: 'date', size: 'small', InputLabelProps: { shrink: true } };
    return (
        <FormDialog open={open} title={audit ? 'Edit this audit' : 'Start a new audit'} onClose={onClose} onSave={save} saveLabel={audit ? 'Save' : 'Start audit'}>
            <TextField size="small" label="Audit name" required value={form.AuditName || ''} onChange={set('AuditName')} />
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' } }}>
                <TextField size="small" label="Audit year" required value={form.AuditYear || ''} onChange={set('AuditYear')} inputProps={{ inputMode: 'numeric' }} />
                <TextField label="Start date" required value={form.StartDate || ''} onChange={set('StartDate')} {...date} />
                <TextField label="Next audit" value={form.NextAuditDate || ''} onChange={set('NextAuditDate')} {...date} />
            </Box>
            <Pick label="Lead auditor" value={form.AuditorID} onChange={(AuditorID) => setForm({ ...form, AuditorID })} options={people} all={`Me (${me.name})`} InputLabelProps={{ shrink: true }} SelectProps={{ displayEmpty: true }} />
            {!audit && <RoomsPicker value={form.rooms} onChange={(rooms) => setForm({ ...form, rooms })} />}
            {audit && audit.Scope !== 'Whole school' && <MoreRooms value={form.rooms} onChange={(rooms) => setForm({ ...form, rooms })} scope={audit.Scope} />}
            {audit && <Typography variant="body2" color="text.secondary">Results you have already recorded stay. To change one, choose Found, Missing or More next to the item.</Typography>}
        </FormDialog>
    );
};
const MoreRooms = ({ value, onChange, scope }) => {
    const { places } = useModule();
    const rooms = places.rooms.filter((r) => !r.ParentRoomID && !scope.split(', ').includes(r.Label));
    return (
        <Autocomplete multiple disableCloseOnSelect size="small" options={rooms} value={rooms.filter((r) => value.includes(r.RoomID))} onChange={(e, list) => onChange(list.map((r) => r.RoomID))}
            getOptionLabel={(r) => r.Label} isOptionEqualToValue={(x, y) => x.RoomID === y.RoomID} renderOption={(props, r) => <li {...props} key={r.RoomID}>{r.Label}</li>}
            renderInput={(p) => <TextField {...p} label="Add more rooms" helperText={`Now covers: ${scope}`} />} />
    );
};

export const Audits = () => {
    const { can } = useModule();
    const navigate = useNavigate();
    const { data, error, reload } = useLoad('audits');
    const [adding, setAdding] = useState(false);
    if (!data) return <Waiting error={error} reload={reload} />;
    const group = (title, status, empty) => {
        const list = data.filter((a) => a.Status === status);
        return (
            <Panel title={title} action={status === 'In progress' && can.update && <Button variant="contained" startIcon={<Add />} onClick={() => setAdding(true)}>Start a new audit</Button>}>
                {!list.length && <Empty>{empty}</Empty>}
                {list.map((a) => (
                    <Box key={a.AuditID} sx={{ py: 1.5, borderTop: '1px solid #eef1f6' }}>
                        <Link component={RouterLink} to={`${BASE}/audits/${a.AuditID}`} underline="hover" sx={{ fontWeight: 600, fontSize: '1.05rem' }}>{a.AuditName}</Link>
                        <Typography variant="body2" color="text.secondary">
                            {a.AuditYear}, started {showDate(a.StartDate)}, {a.CompletedAt ? `completed ${showDate(a.CompletedAt)}, ` : ''}lead auditor {a.AuditorName}. Covers: {a.Scope}
                        </Typography>
                        <Progress done={Number(a.checked)} total={a.total} />
                        <Typography variant="body2">{a.verified} found, {a.moved} in another room, {a.notFound} missing, {a.faulty} faulty, {a.total - a.checked} not audited</Typography>
                    </Box>
                ))}
            </Panel>
        );
    };
    return (
        <>
            {group('In progress', 'In progress', 'No audit is running.')}
            {group('Past audits', 'Completed', 'Completed audits are kept here.')}
            <AuditForm open={adding} onClose={() => setAdding(false)} onSaved={(id) => navigate(`${BASE}/audits/${id}`)} />
        </>
    );
};

// Asks for the room ("In another room") or a note before saving a less common result
const ResultDialog = ({ ask, onClose, onSave }) => {
    const [room, setRoom] = useState(null);
    const [notes, setNotes] = useState('');
    useEffect(() => { if (ask) { setRoom(ask.record.ActualRoomID); setNotes(ask.record.Notes || ''); } }, [ask]);
    return (
        <FormDialog open={Boolean(ask)} title={ask ? `${ask.record.AssetName}: ${ask.note ? 'note' : RESULT_LABELS[ask.result].toLowerCase()}` : ''} onClose={onClose} onSave={() => onSave(ask.record, ask.result, { ActualRoomID: room, Notes: notes })}>
            {ask?.result === 'Moved' && <RoomPicker label="Found in" value={room} onChange={setRoom} />}
            <TextField size="small" label="Notes" multiline minRows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormDialog>
    );
};

const Item = ({ record, locked, onMark, onAsk, flash, elsewhere }) => {
    const [menu, setMenu] = useState(null);
    const choose = (run) => () => { setMenu(null); run(); };
    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', py: 1.25, px: 1, borderTop: '1px solid #eef1f6', bgcolor: flash ? '#e8f4ea' : 'transparent', transition: 'background-color 0.4s' }}>
            <CategoryIcon name={record.CategoryName} sx={{ color: '#1976d2' }} />
            <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
                <Link component={RouterLink} to={`${BASE}/assets/${record.AmAssetID}`} underline="hover" color="inherit" sx={{ fontWeight: 600 }}>{record.AssetName}</Link>
                <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                    {[record.AssetTag, record.SerialNumber && `S/N ${record.SerialNumber}`, record.Model].filter(Boolean).join('  |  ')}
                </Typography>
                {!locked && record.Holder && <Typography variant="body2" sx={{ color: '#1565c0' }}>On loan to {record.Holder}</Typography>}
                {elsewhere && <Typography variant="body2" sx={{ color: '#b26a00' }}>Belongs in {record.ExpectedRoom || 'no room yet'}</Typography>}
                {record.ActualRoom && <Typography variant="body2">Found in {record.ActualRoom}</Typography>}
                {record.Notes && <Typography variant="body2">Note: {record.Notes}</Typography>}
                {record.AuditedAt && <Typography variant="caption" color="text.secondary">{showDate(record.AuditedAt)} by {record.AuditedBy}</Typography>}
            </Box>
            {/* While auditing, the Found and Missing buttons already show those results */}
            {(locked || !['Not audited', 'Verified', 'Not found'].includes(record.Result)) && <ResultChip value={record.Result} />}
            {!locked && (
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                    <Button size="small" variant={record.Result === 'Verified' ? 'contained' : 'outlined'} color="success" onClick={() => onMark(record, 'Verified')}>Found</Button>
                    <Button size="small" variant={record.Result === 'Not found' ? 'contained' : 'outlined'} color="error" onClick={() => onMark(record, 'Not found')}>Missing</Button>
                    <Button size="small" aria-haspopup="true" onClick={(e) => setMenu(e.currentTarget)}>More</Button>
                    <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
                        {['Faulty', 'Moved', 'No longer in use', 'Needs investigation'].map((r) => <MenuItem key={r} onClick={choose(() => onAsk({ record, result: r }))}>{RESULT_LABELS[r]}</MenuItem>)}
                        {record.Result !== 'Not audited' && <MenuItem onClick={choose(() => onAsk({ record, result: record.Result, note: true }))}>Add a note</MenuItem>}
                        {record.Result !== 'Not audited' && <MenuItem onClick={choose(() => onMark(record, 'Not audited'))}>Clear result</MenuItem>}
                    </Menu>
                </Box>
            )}
        </Box>
    );
};

const ALL = 'all';
// Every word that was typed is somewhere in the item's name or numbers
const matches = (r, words) => {
    const all = [r.AssetName, r.AssetTag, r.BarCode, r.SerialNumber, r.Manufacturer, r.Model, r.CategoryName].filter(Boolean).join('\n').toLowerCase();
    return words.every((word) => all.includes(word));
};
// 0 when the name or a number is exactly what was typed, 1 when it contains it, 2 for the rest
const distance = (r, typed) => {
    const all = [r.AssetName, r.AssetTag, r.BarCode, r.SerialNumber].map((value) => String(value || '').toLowerCase());
    return all.includes(typed) ? 0 : all.some((value) => value.includes(typed)) ? 1 : 2;
};
export const AuditPage = () => {
    const id = Number(useParams().id);
    const { api, can, notify, reloadPlaces } = useModule();
    const { data, error, reload } = useLoad(`audits/${id}`);
    const [room, setRoom] = useState(ALL);
    const [filter, setFilter] = useState('');
    const [code, setCode] = useState('');
    const [scan, setScan] = useState(null);
    const [ask, setAsk] = useState(null);
    const [finishing, setFinishing] = useState(false);
    const [editing, setEditing] = useState(false);
    const [reopening, setReopening] = useState(false);
    const box = useRef(null);
    if (!data) return <Waiting error={error} reload={reload} />;

    const { audit, records } = data;
    const locked = audit.Status === 'Completed' || !can.update;
    const groups = new Map();
    records.forEach((r) => {
        const key = r.ExpectedRoomID || 0;
        if (!groups.has(key)) groups.set(key, { key, name: r.ExpectedRoom || 'No room yet', total: 0, done: 0 });
        groups.get(key).total += 1;
        if (r.Result !== 'Not audited') groups.get(key).done += 1;
    });
    const left = audit.total - audit.checked;
    const inRoom = (r) => room === ALL || (r.ExpectedRoomID || 0) === room;
    const words = locked ? [] : code.toLowerCase().split(/\s+/).filter(Boolean);
    const searching = words.length > 0;
    const typed = words.join(' ');
    // A search looks in every room: the closest match first, then the chosen room
    const found = searching ? records.filter((r) => matches(r, words)).sort((a, b) => distance(a, typed) - distance(b, typed) || inRoom(b) - inRoom(a)) : [];
    const shown = searching ? found : records.filter((r) => inRoom(r) && (!filter || r.Result === filter));
    const roomName = room === ALL ? 'All rooms' : groups.get(room)?.name;

    const mark = async (record, Result, extra = {}) => {
        await api('put', `audits/${id}/records`, { ids: [record.RecordID], Result, ...extra });
        setScan(null);
        setAsk(null);
        setCode('');
        reload();
    };
    const quickMark = async (record, result) => {
        // Found through a search while standing in another room: the same as scanning it there
        const moved = result === 'Verified' && Boolean(room) && !inRoom(record);
        try {
            await (moved ? mark(record, 'Moved', { ActualRoomID: room }) : mark(record, result));
            if (!searching) return;
            const name = `${record.AssetName} (${record.AssetTag})`;
            setScan({ RecordID: record.RecordID, type: moved ? 'warning' : 'success', text: moved ? `${name} belongs in ${record.ExpectedRoom || 'no room'}. Recorded as found in ${roomName}.` : `${name}: ${RESULT_LABELS[result].toLowerCase()}.` });
            box.current?.focus();
        } catch (err) { notify(err.message, 'error'); }
    };
    const submitScan = async (event) => {
        event.preventDefault();
        if (!code.trim()) return;
        try {
            const result = await api('post', `audits/${id}/scan`, { Code: code, RoomID: room === ALL ? null : room });
            setScan({ ...result, type: result.Result === 'Moved' ? 'warning' : 'success',
                text: result.Result === 'Moved'
                    ? `${result.AssetName} (${result.AssetTag}) belongs in ${result.ExpectedRoom || 'no room'}. Recorded as found in ${roomName}.`
                    : `${result.AssetName} (${result.AssetTag}) found.` });
            reload();
            setCode('');
        } catch (err) {
            // Not a whole barcode or number, but the list below shows what it could be
            setScan(found.length && err.status === 404 ? null : { type: 'error', text: err.message });
            box.current?.select(); // the next scan replaces what was typed
        }
        box.current?.focus();
    };
    const finish = async () => {
        await api('post', `audits/${id}/complete`);
        setFinishing(false);
        notify('Audit completed. The register is up to date.');
        reload();
        reloadPlaces();
    };
    const reopen = async () => {
        await api('post', `audits/${id}/reopen`);
        setReopening(false);
        notify('Audit reopened. You can change it now.');
        reload();
    };
    return (
        <>
            <Trail steps={[['Audits', `${BASE}/audits`], [audit.AuditName]]} />
            <Panel>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mb: 1.5 }}>
                    <Box sx={{ flex: '1 1 300px' }}>
                        <Typography component="h2" sx={{ fontSize: '1.5rem', fontWeight: 600, color: '#012970' }}>{audit.AuditName}</Typography>
                        <Typography color="text.secondary">
                            {audit.AuditYear}, started {showDate(audit.StartDate)}, lead auditor {audit.AuditorName}. Covers: {audit.Scope}. Next audit: {showDate(audit.NextAuditDate) || 'not set'}.
                        </Typography>
                        {audit.CompletedAt && <Typography>Completed {showDate(audit.CompletedAt)} by {audit.CompletedBy}. To change it, choose "Reopen to edit".</Typography>}
                    </Box>
                    <Box>
                        {!locked && <Button startIcon={<EditOutlined />} onClick={() => setEditing(true)}>Edit audit</Button>}
                        {audit.Status === 'Completed' && can.update && <Button startIcon={<EditOutlined />} onClick={() => setReopening(true)}>Reopen to edit</Button>}
                        <Button component={RouterLink} to={`${BASE}/reports?audit=${id}`}>Report</Button>
                        {!locked && <Button variant="contained" onClick={() => setFinishing(true)}>Finish audit</Button>}
                    </Box>
                </Box>
                <Progress done={Number(audit.checked)} total={audit.total} />
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1.5 }}>
                    {[['Verified', audit.verified], ['Moved', audit.moved], ['Not found', audit.notFound], ['Faulty', audit.faulty], ['No longer in use', audit.unused], ['Needs investigation', audit.investigate], ['Not audited', left]].map(([r, n]) => (
                        <Chip key={r} label={`${RESULT_LABELS[r]}: ${n}`} onClick={() => setFilter(filter === r ? '' : r)} color={filter === r ? 'primary' : 'default'} variant={filter === r ? 'filled' : 'outlined'} />
                    ))}
                </Box>
            </Panel>
            <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: '260px 1fr' }, alignItems: 'start' }}>
                <Panel title="Rooms" sx={{ maxHeight: { xs: 240, md: 640 }, overflowY: 'auto' }}>
                    <List dense disablePadding>
                        {[{ key: ALL, name: 'All rooms', total: audit.total, done: Number(audit.checked) }, ...groups.values()].map((g) => (
                            <ListItemButton key={g.key} selected={room === g.key} onClick={() => { setRoom(g.key); setScan(null); setCode(''); }} sx={{ borderRadius: 1 }}>
                                <ListItemText primary={g.name} secondary={g.done === g.total ? `All ${g.total} checked` : `${g.done} of ${g.total} checked`} primaryTypographyProps={{ fontWeight: 700, fontSize: '0.95rem', color: '#012970' }} secondaryTypographyProps={{ color: g.done === g.total ? 'success.main' : 'text.secondary' }} />
                            </ListItemButton>
                        ))}
                    </List>
                </Panel>
                <Panel title={searching ? `Search: ${items(found.length)}` : `${roomName}${filter ? `, ${RESULT_LABELS[filter].toLowerCase()}` : ''}: ${items(shown.length)}`}>
                    {!locked && (
                        <Box component="form" onSubmit={submitScan} sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
                            <TextField size="small" fullWidth inputRef={box} value={code} onChange={(e) => { setCode(e.target.value); setScan(null); }}
                                label={room === ALL ? 'Scan a barcode, or search by name or number' : `Scan or search for what you find in ${roomName}`}
                                helperText={searching ? 'Press Found next to the item you see.' : room === ALL ? 'Choose a room first if you want to catch items that are in the wrong room.' : 'An item that belongs somewhere else is recorded as found here.'} />
                            <Button type="submit" variant="outlined" startIcon={<QrCodeScanner />} sx={{ height: 40 }}>Check</Button>
                        </Box>
                    )}
                    {scan && <Alert severity={scan.type} sx={{ mb: 1.5 }} onClose={() => setScan(null)}>{scan.text}</Alert>}
                    {!shown.length && !(searching && scan) && <Empty>{searching ? 'Nothing in this audit matches. Try fewer letters or numbers.' : 'No items to show.'}</Empty>}
                    {shown.map((r) => <Item key={r.RecordID} record={r} locked={locked} onMark={quickMark} onAsk={setAsk} flash={scan?.RecordID === r.RecordID} elsewhere={searching && !inRoom(r)} />)}
                </Panel>
            </Box>
            <FormDialog open={reopening} title={`Reopen ${audit.AuditName}?`} onClose={() => setReopening(false)} onSave={reopen} saveLabel="Reopen">
                <Typography>You can then change its details and results. All results recorded so far are kept. Finish the audit again when you are done, so the register is updated.</Typography>
            </FormDialog>
            <AuditForm open={editing} audit={audit} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); notify('Audit saved.'); reload(); }} />
            <ResultDialog ask={ask} onClose={() => setAsk(null)} onSave={mark} />
            <FormDialog open={finishing} title="Finish this audit?" onClose={() => setFinishing(false)} onSave={finish} saveLabel="Finish and lock">
                {left > 0 && <Alert severity="warning">{items(left)} not checked yet. They will stay in the report as not audited.</Alert>}
                <Typography>The register is then updated:</Typography>
                <Box component="ul" sx={{ m: 0, pl: 3 }}>
                    <li>{items(audit.notFound)} marked as missing</li>
                    <li>{items(audit.faulty)} marked as faulty</li>
                    <li>{items(audit.moved)} moved to the room where you found {Number(audit.moved) === 1 ? 'it' : 'them'}</li>
                    <li>last and next audit dates set on everything you saw</li>
                </Box>
                <Typography variant="body2" color="text.secondary">You can reopen a finished audit later if something has to be corrected.</Typography>
            </FormDialog>
        </>
    );
};
