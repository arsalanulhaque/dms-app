// Brings buildings, rooms and assets over from a spreadsheet. The server
// first only checks the file and says what would happen; nothing is saved until Import is pressed.
import React, { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Chip, FormControl, FormControlLabel, FormLabel, LinearProgress, Radio, RadioGroup, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { Download, Upload } from '@mui/icons-material';
import { BASE, Panel, items, useModule } from './shared';

const toBase64 = (file) => new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result.split(',')[1] || '');
    reader.onerror = () => fail(new Error('That file could not be read.'));
    reader.readAsDataURL(file);
});
// Large files travel compressed
const pack = async (data) => {
    const text = JSON.stringify(data);
    if (!window.CompressionStream || text.length < 100000) return [data];
    const body = await new Response(new Blob([text]).stream().pipeThrough(new window.CompressionStream('gzip'))).blob();
    return [body, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' }];
};

const Scroll = ({ children, height }) => <Box sx={{ overflow: 'auto', maxHeight: height, border: '1px solid #e3e8f2', borderRadius: 1 }}>{children}</Box>;
const Problems = ({ title, rows, total, severity }) => rows.length > 0 && (
    <Box sx={{ mb: 2.5 }}>
        <Alert severity={severity} sx={{ mb: 1 }}>{title}</Alert>
        <Scroll height={240}>
            <Table size="small" stickyHeader>
                <TableHead><TableRow><TableCell>Row</TableCell><TableCell>Item</TableCell><TableCell>What we found</TableCell></TableRow></TableHead>
                <TableBody>{rows.map((r, i) => <TableRow key={i}><TableCell>{r.row}</TableCell><TableCell>{r.name}</TableCell><TableCell>{r.message}</TableCell></TableRow>)}</TableBody>
            </Table>
        </Scroll>
        {total > rows.length && <Typography variant="body2" color="text.secondary">The first {rows.length} of {total} are shown.</Typography>}
    </Box>
);

const Figure = ({ value, label }) => (
    <Box>
        <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: value ? '#012970' : '#8a94a6', lineHeight: 1.2 }}>{value}</Typography>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
    </Box>
);

const RoomsToAdd = ({ found }) => {
    const groups = [...new Set(found.rooms.map((r) => [r.building, r.floor].filter(Boolean).join(', ')))];
    return found.rooms.length > 0 && (
        <Box sx={{ mb: 2.5 }}>
            <Typography sx={{ fontWeight: 600, color: '#012970', mb: 1 }}>Rooms that will be added ({found.rooms.length})</Typography>
            <Scroll height={280}>
                <Box sx={{ p: 1.5 }}>
                    {groups.map((group) => (
                        <Box key={group} sx={{ mb: 1.5 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>{group}</Typography>
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                                {found.rooms.filter((r) => [r.building, r.floor].filter(Boolean).join(', ') === group).map((r) => <Chip key={r.name} size="small" variant="outlined" label={`${r.name} (${r.items})`} />)}
                            </Box>
                        </Box>
                    ))}
                </Box>
            </Scroll>
        </Box>
    );
};

// Every item that Import will add, to check before anything is saved
const AT_ONCE = 200;
const HEADINGS = ['Row in file', 'Name', 'Asset ID', 'Serial number', 'MAC address', 'Category', 'Room', 'Status'];
const ItemsToAdd = ({ list }) => {
    const [text, setText] = useState('');
    const [most, setMost] = useState(AT_ONCE);
    useEffect(() => setMost(AT_ONCE), [list, text]);
    if (!list.length) return null;
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const found = list.filter((i) => {
        const all = [i.name, i.id, i.serial, i.mac, i.category, i.room || 'No room', i.status].filter(Boolean).join('\n').toLowerCase();
        return words.every((word) => all.includes(word));
    });
    return (
        <Box sx={{ mb: 2.5 }}>
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography sx={{ fontWeight: 600, color: '#012970' }}>Items that will be added ({words.length ? `${found.length} of ${list.length}` : list.length})</Typography>
                <TextField size="small" label="Find in this list" value={text} onChange={(e) => setText(e.target.value)} sx={{ width: 280, maxWidth: '100%' }} />
            </Box>
            <Scroll height={460}>
                <Table size="small" stickyHeader>
                    <TableHead><TableRow>{HEADINGS.map((h) => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
                    <TableBody>
                        {found.slice(0, most).map((i) => (
                            <TableRow key={i.row}>
                                <TableCell sx={{ color: 'text.secondary' }}>{i.row}</TableCell><TableCell sx={{ fontWeight: 600 }}>{i.name}</TableCell><TableCell>{i.id || 'made for you'}</TableCell><TableCell>{i.serial}</TableCell>
                                <TableCell>{i.mac}</TableCell><TableCell>{i.category}</TableCell><TableCell>{i.room || 'No room'}</TableCell><TableCell>{i.status}</TableCell>
                            </TableRow>
                        ))}
                        {!found.length && <TableRow><TableCell colSpan={HEADINGS.length}>Nothing in the list matches.</TableCell></TableRow>}
                    </TableBody>
                </Table>
            </Scroll>
            {found.length > most && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    The first {most} of {found.length} are shown. <Button size="small" onClick={() => setMost(most + 500)} sx={{ textTransform: 'none' }}>Show more</Button>
                </Typography>
            )}
        </Box>
    );
};

// Where an item is can be one column or several. Only the ones this file has are shown.
const PLACE = ['Building', 'Floor', 'Room', 'RoomNumber', 'Cabinet'];
const fieldsToShow = ({ fields, columns }) => {
    const has = (field) => columns.some((c) => c.field === field);
    const several = PLACE.some(has);
    return fields.filter(([field]) => (PLACE.includes(field) ? has(field) : field !== 'Location' || has('Location') || !several));
};

export default function Import() {
    const { api, can, notify, reloadPlaces, schoolName } = useModule();
    const [file, setFile] = useState(null);
    const [map, setMap] = useState(null); // only after someone changed a column
    const [shown, setShown] = useState(null);
    const [existing, setExisting] = useState('leave');
    const [dms, setDms] = useState('none');
    const [found, setFound] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState('');
    const [done, setDone] = useState(null);

    const send = async (Save) => {
        const [body, headers] = await pack({ ...file, map, existing, dms, Save });
        return api('post', 'import', body, undefined, undefined, headers);
    };
    useEffect(() => {
        if (!file) return undefined;
        let current = true;
        setBusy('Checking the file...');
        setError('');
        send(false).then((result) => {
            if (!current) return;
            setFound(result);
            setShown((now) => now || fieldsToShow(result)); // stays the same while columns are changed
        }).catch((err) => { if (current) setError(err.message); }).finally(() => current && setBusy(''));
        return () => { current = false; };
    }, [file, map, existing, dms]); // eslint-disable-line react-hooks/exhaustive-deps

    const choose = async (event) => {
        const [chosen] = event.target.files;
        event.target.value = '';
        if (!chosen) return;
        setFound(null);
        setMap(null);
        setShown(null);
        setDone(null);
        try { setFile({ name: chosen.name, file: await toBase64(chosen) }); } catch (err) { setError(err.message); }
    };
    const template = async () => {
        try {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(await api('get', 'import/template', undefined, undefined, 'blob'));
            link.download = 'Asset import template.xlsx';
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 10000);
        } catch (err) { notify(err.message, 'error'); }
    };
    const columnOf = (field) => found.columns.find((c) => c.field === field);
    const setColumn = (field, index) => {
        const next = Object.fromEntries(found.columns.map((c) => [c.index, c.field === field ? '' : c.field]));
        if (index !== '') next[index] = field;
        setMap(next);
    };
    const run = async () => {
        setBusy('Importing. This can take a minute for a large file, so please keep this page open.');
        setError('');
        try {
            const result = await send(true);
            await reloadPlaces();
            setDone(result);
            setFile(null);
            setFound(null);
        } catch (err) { setError(err.message); }
        setBusy('');
    };

    const picker = (label, variant) => (
        <Button component="label" variant={variant} startIcon={<Upload />} disabled={Boolean(busy)}>
            {label}
            <input type="file" hidden accept=".xlsx,.xls,.csv" onChange={choose} />
        </Button>
    );
    const totals = found?.totals;
    const nothing = found && !totals.add && !totals.fill && !found.rooms.length;
    return (
        <>
            {done && (
                <Alert severity="success" sx={{ mb: 2 }} action={<Button color="inherit" component={RouterLink} to={`${BASE}/rooms`}>See the rooms</Button>}>
                    Done. {items(done.added)} added{done.filled > 0 && `, ${done.filled} filled in`} and {done.rooms} {done.rooms === 1 ? 'room' : 'rooms'} made. Rooms on the wrong floor or in the wrong building? Tick them in Buildings and Rooms and press "Move to floor or building". If something else is not right, press "Undo last action" at the top to take the whole import back.
                </Alert>
            )}
            <Panel title="Import from Excel">
                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
                    {picker(file ? 'Choose another file' : 'Choose file', file ? 'outlined' : 'contained')}
                    {file && <Typography sx={{ overflowWrap: 'anywhere' }}>{file.name}</Typography>}
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>No list yet? <Button size="small" startIcon={<Download />} onClick={template} sx={{ textTransform: 'none' }}>Download an empty one to fill in</Button></Typography>
            </Panel>

            {busy && <Box sx={{ mb: 2.5 }} role="status"><Typography sx={{ mb: 1 }}>{busy}</Typography><LinearProgress /></Box>}
            {error && <Alert severity="error" sx={{ mb: 2.5 }}>{error}</Alert>}

            {found && file && shown && (
                <Box sx={{ opacity: busy ? 0.5 : 1, pointerEvents: busy ? 'none' : 'auto' }}>
                    <Panel title="1. Check the details">
                        <Typography color="text.secondary" sx={{ mb: 1.5 }}>Only these details are imported. Check that each one comes from the right column in your file.</Typography>
                        <Scroll>
                            <Table size="small">
                                <TableHead><TableRow><TableCell>Detail</TableCell><TableCell sx={{ minWidth: 220 }}>Column in your file</TableCell><TableCell>For example</TableCell></TableRow></TableHead>
                                <TableBody>
                                    {shown.map(([field, name]) => (
                                        <TableRow key={field}>
                                            <TableCell sx={{ fontWeight: 600 }}>{name}</TableCell>
                                            <TableCell>
                                                <TextField select fullWidth size="small" value={columnOf(field)?.index ?? ''} onChange={(e) => setColumn(field, e.target.value)} SelectProps={{ native: true }} inputProps={{ 'aria-label': `Column for ${name}` }}>
                                                    <option value="">{field === 'Location' && columnOf('TreeName') ? 'From the order of the list' : 'Not in this file'}</option>
                                                    {found.columns.map((c) => <option key={c.index} value={c.index}>{c.name}</option>)}
                                                </TextField>
                                            </TableCell>
                                            <TableCell sx={{ color: 'text.secondary', maxWidth: 340, overflowWrap: 'anywhere' }}>{(columnOf(field)?.examples || []).join('; ').slice(0, 140)}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Scroll>
                        <Box sx={{ display: 'grid', gap: 2, mt: 2.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
                            <FormControl>
                                <FormLabel>Items that are here already (same asset ID)</FormLabel>
                                <RadioGroup value={existing} onChange={(e) => setExisting(e.target.value)}>
                                    <FormControlLabel value="leave" control={<Radio />} label="Leave them as they are" />
                                    {can.update && <FormControlLabel value="fill" control={<Radio />} label="Fill in details that are empty" />}
                                </RadioGroup>
                            </FormControl>
                            {can.devices && (
                                <FormControl>
                                    <FormLabel>Can staff book the new items in DMS?</FormLabel>
                                    <RadioGroup value={dms} onChange={(e) => setDms(e.target.value)}>
                                        <FormControlLabel value="none" control={<Radio />} label="No, asset inventory only" />
                                        <FormControlLabel value="portable" control={<Radio />} label="Yes, the laptops, Chromebooks and tablets" />
                                    </RadioGroup>
                                </FormControl>
                            )}
                        </Box>
                    </Panel>

                    <Panel title={`2. What will happen in ${schoolName}`}>
                        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', mb: 3 }}>
                            <Figure value={totals.add} label="Items to add" />
                            <Figure value={found.rooms.length} label="Rooms to add" />
                            {found.oldRooms > 0 && <Figure value={found.oldRooms} label="Rooms already here" />}
                            {found.buildings.length > 0 && <Figure value={found.buildings.length} label="Buildings to add" />}
                            {totals.fill > 0 && <Figure value={totals.fill} label="Items to fill in" />}
                            {totals.already > 0 && <Figure value={totals.already} label="Already here, left alone" />}
                            {totals.missing > 0 && <Figure value={totals.missing} label="To the Missing container" />}
                            {totals.disposed > 0 && <Figure value={totals.disposed} label="To the Disposed container" />}
                            {totals.noRoom > 0 && <Figure value={totals.noRoom} label="Without a room" />}
                            {totals.dms > 0 && <Figure value={totals.dms} label="Also in DMS" />}
                            {totals.skipped > 0 && <Figure value={totals.skipped} label="Skipped" />}
                        </Box>
                        <Problems severity="warning" title={`${items(totals.skipped)} will be skipped`} rows={found.skipped} total={totals.skipped} />
                        <Problems severity="info" title={`${found.noteCount} ${found.noteCount === 1 ? 'detail needs' : 'details need'} a look. These items are still imported.`} rows={found.notes} total={found.noteCount} />
                        {found.rooms.length > 1 && !found.rooms.some((r) => r.floor) && (
                            <Alert severity="info" sx={{ mb: 2.5 }}>This file does not say which floor the rooms are on. If your old system has an "Audit Report", export that one instead: it lists the floors. Or import this file as it is, then tick the rooms in Buildings and Rooms and press "Move to floor or building".</Alert>
                        )}
                        <RoomsToAdd found={found} />
                        {found.categories.length > 0 && <Typography sx={{ mb: 2.5 }}><b>New categories:</b> {found.categories.join(', ')}</Typography>}
                        <ItemsToAdd list={found.items} />
                        {nothing
                            ? <Alert severity="info">There is nothing new in this file.</Alert>
                            : <Button variant="contained" size="large" onClick={run} disabled={Boolean(busy) || Boolean(error)}>{totals.add ? `Import ${items(totals.add)}` : totals.fill ? `Fill in ${items(totals.fill)}` : 'Add the rooms'}</Button>}
                    </Panel>
                </Box>
            )}
        </>
    );
}
