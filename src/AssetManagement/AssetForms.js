// The pop-up forms for assets (add or edit, move, audit, missing, found, dispose, delete,
// restore) and the bar with actions for the assets someone has selected
import React, { useEffect, useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, Paper, TextField, Typography } from '@mui/material';
import { Close, DeleteOutline, DeleteSweep, FactCheck, MoveDown, PhonelinkSetup, Restore, SearchOff, TaskAlt } from '@mui/icons-material';
import { AuditFields, FormDialog, Pick, RESULT_LABELS, RoomPicker, STATUSES, addMonths, isMissing, isOut, items, today, useModule } from './shared';
import { ItemRows, MOST, makeRows } from './ItemRows';

// Runs once each time a pop-up opens, to fill it with fresh values
export const useOnOpen = (open, run) => {
    useEffect(() => { if (open) run(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
};

const CategoryPicker = ({ value, onChange }) => {
    const { places, api, reloadPlaces, notify, can } = useModule();
    const add = async () => {
        const name = window.prompt('Name of the new category');
        if (!name) return;
        try {
            const { id } = await api('post', 'categories', { CategoryName: name });
            await reloadPlaces();
            onChange(id);
        } catch (err) { notify(err.message, 'error'); }
    };
    return (
        <Box sx={{ display: 'flex', gap: 1 }}>
            <Pick label="Category" value={value} onChange={onChange} all="No category" options={places.categories.map((c) => [c.CategoryID, c.CategoryName])} />
            {can.create && <Button onClick={add} sx={{ whiteSpace: 'nowrap' }}>New</Button>}
        </Box>
    );
};

// New items go to DMS as well, unless they are the kind that stays in its place
const FIXED = /desktop|interactive|projector|printer|monitor|server|switch|router|phone|audio/i;
export const AssetForm = ({ open, asset, onClose, onSaved }) => {
    const { api, notify, can, places } = useModule();
    const [form, setForm] = useState({});
    const editing = Boolean(asset?.AmAssetID);
    const category = places.categories.find((c) => c.CategoryID === Number(form.CategoryID))?.CategoryName;
    const InDms = form.InDms ?? (editing ? Boolean(asset.DeviceID) && !asset.DeviceRemoved : !FIXED.test(category || ''));
    const [many, setMany] = useState('1');
    const [rows, setRows] = useState([]);
    useOnOpen(open, () => { setForm({ AssetStatus: 'Active', ...asset }); setMany('1'); setRows([]); });
    const bulk = !editing && rows.length > 1;
    const changeMany = (value) => {
        setMany(value);
        const n = Math.min(Math.floor(Number(value)) || 1, MOST);
        // The first row starts with what was already typed for a single item
        setRows((old) => (n > 1 ? makeRows(n, old.length ? old : [{ AssetTag: form.AssetTag, SerialNumber: form.SerialNumber, MacAddress: form.MacAddress, BarCode: form.BarCode }]) : old.slice(0, 1)));
    };
    const set = (name) => (value) => setForm((old) => ({ ...old, [name]: value }));
    const field = (name, label, extra) => <TextField size="small" label={label} value={form[name] ?? ''} onChange={(e) => set(name)(e.target.value)} {...extra} />;
    const save = async () => {
        const body = { ...form, InDms: can.devices ? InDms : undefined };
        if (!editing && !(/^\d+$/.test(many.trim()) && Number(many) >= 1 && Number(many) <= MOST)) throw new Error(`In "How many?", type a number from 1 to ${MOST}.`);
        if (bulk) {
            const { added } = await api('post', 'assets/bulk', { ...body, Items: rows });
            notify(`${items(added)} added${can.devices ? (InDms ? ', and they are in DMS Devices' : ' to the asset inventory only, not to DMS') : ''}.`);
            onSaved();
            return;
        }
        const result = editing ? await api('put', `assets/${asset.AmAssetID}`, body) : await api('post', 'assets', body);
        notify(`${form.AssetName} saved${can.devices ? (InDms ? ', and it is in DMS Devices' : ' in the asset inventory only, not in DMS') : ''}.`);
        onSaved(result?.id);
    };
    // DMS may have an IMEI of its own, for a device that was added there
    const ownImei = editing && asset.IMEI && asset.IMEI !== asset.SerialNumber && !/^NO-IMEI-/.test(asset.IMEI);
    const typed = form.SerialNumber && form.SerialNumber !== asset?.SerialNumber;
    const imeiHint = !InDms ? '' : !ownImei ? 'Shows as the IMEI in DMS' : typed ? `Replaces the IMEI in DMS, ${asset.IMEI}` : `The IMEI in DMS is ${asset.IMEI}`;
    const two = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } };
    const date = { type: 'date', InputLabelProps: { shrink: true } };
    return (
        <FormDialog open={open} title={editing ? `Edit ${asset.AssetName}` : 'Add asset'} onClose={onClose} onSave={save} saveLabel={bulk ? `Add ${items(rows.length)}` : 'Save'} width="md">
            {!editing && <TextField size="small" type="number" label="How many?" value={many} onChange={(e) => changeMany(e.target.value)} onFocus={(e) => e.target.select()} inputProps={{ min: 1, max: MOST }} sx={{ maxWidth: 420 }} helperText={bulk ? 'Fill in the details they share once. Each item has its own row further down.' : 'To add several of the same, such as 10 iPads, type 10 here.'} />}
            {can.devices && (
                <Box>
                    <FormControlLabel control={<Checkbox checked={InDms} onChange={(e) => set('InDms')(e.target.checked)} />} label={`Staff can book ${bulk ? 'these' : 'this'} in DMS`} />
                    <Typography variant="body2" color="text.secondary" sx={{ pl: 4 }}>{InDms ? `${bulk ? 'They also show' : 'It also shows'} on the DMS Devices page with the name, asset ID, barcode and model. The serial number shows there as the IMEI.` : `${bulk ? 'They stay' : 'It stays'} in the asset inventory only.`}</Typography>
                </Box>
            )}
            <Box sx={two}>
                {field('AssetName', 'Asset name', { required: true, autoFocus: true })}
                <CategoryPicker value={form.CategoryID} onChange={set('CategoryID')} />
                {!bulk && field('AssetTag', 'Asset ID', { helperText: editing ? '' : 'Leave empty to create one' })}
                {!bulk && field('SerialNumber', 'Serial number or IMEI', { helperText: imeiHint })}
                {!bulk && field('MacAddress', 'MAC address')}
                {field('Manufacturer', 'Manufacturer')}
                {field('Model', 'Model')}
                <RoomPicker value={form.RoomID} onChange={set('RoomID')} label="Belongs in" />
                <Pick label="Status" value={form.AssetStatus} onChange={set('AssetStatus')} options={STATUSES} />
                {!bulk && field('BarCode', 'Barcode', { helperText: InDms ? 'Leave empty to use the asset ID' : '' })}
                {field('PurchaseCost', bulk ? 'Purchase cost of one (£)' : 'Purchase cost (£)', { inputProps: { inputMode: 'decimal' } })}
                {field('PurchaseDate', 'Purchase date', date)}
                {field('WarrantyExpiry', 'Warranty expiry', date)}
            </Box>
            {bulk && <ItemRows rows={rows} setRows={setRows} name={form.AssetName || ''} inDms={InDms} notify={notify} />}
            <AuditFields form={form} setForm={setForm} before={asset} />
            {field('Notes', 'Notes', { multiline: true, minRows: 2 })}
        </FormDialog>
    );
};

export const MoveDialog = ({ open, ids, fromRoomID, onClose, onSaved }) => {
    const { api, notify, places } = useModule();
    const [RoomID, setRoomID] = useState(null);
    const [Reason, setReason] = useState('');
    useOnOpen(open, () => { setRoomID(null); setReason(''); });
    const save = async () => {
        const { moved } = await api('post', 'assets/move', { ids, RoomID, Reason });
        notify(`${items(moved)} moved to ${places.rooms.find((r) => r.RoomID === RoomID)?.Label}.`);
        onSaved();
    };
    return (
        <FormDialog open={open} title={`Move ${items(ids.length)}`} onClose={onClose} onSave={save} saveLabel="Move">
            <RoomPicker value={RoomID} onChange={setRoomID} label="New room" exclude={fromRoomID} />
            <TextField size="small" label="Reason (optional)" value={Reason} onChange={(e) => setReason(e.target.value)} />
            <Typography variant="body2" color="text.secondary">This changes where the item belongs. It does not change who has it on loan.</Typography>
        </FormDialog>
    );
};

// Missing, disposing, deleting and restoring work the same way, for one item or for many
export const WAYS = {
    missing: { title: 'Mark as missing:', button: 'Mark as missing', done: 'moved to the Missing container', reason: 'Note (optional)', hint: 'For example: not in the trolley since Monday',
        text: 'For items nobody can find. They go to the Missing container and stay in audits, so people keep looking for them. When one turns up, press Mark as found.' },
    dispose: { title: 'Dispose of', button: 'Mark as disposed', done: 'moved to the Disposed container', reason: 'Reason', hint: 'For example: broken screen, recycled',
        text: 'For items that have left the school. They go to the Disposed container, and their history is kept. Staff can no longer book them in DMS. You can restore them.' },
    delete: { title: 'Delete', button: 'Delete', done: 'moved to the Deleted container', reason: 'Reason (optional)', hint: 'For example: added by mistake',
        text: 'For items that should not be in the register. They go to the Deleted container, and their history is kept. Staff can no longer book them in DMS. You can restore them.' },
    dms: { title: 'Add to DMS:', button: 'Add to DMS', done: 'now on the DMS Devices page', text: 'Staff will be able to book them. DMS shows the name, asset ID, barcode and model, and the serial number as the IMEI. Items that are in DMS already stay as they are.' },
    restore: { title: 'Restore', button: 'Restore', done: 'back in the register', text: 'This puts them back in the register, in the room where they were, with the status Active.' },
};
export const OutDialog = ({ way, assets, onClose, onSaved }) => {
    const { api, notify } = useModule();
    const [Reason, setReason] = useState('');
    useOnOpen(Boolean(way), () => setReason(''));
    const words = WAYS[way] || WAYS.restore;
    const what = assets.length === 1 ? assets[0].AssetName : items(assets.length);
    const save = async () => {
        await api('post', `assets/${way}`, { ids: assets.map((a) => a.AmAssetID), Reason });
        notify(`${what} ${words.done}.`);
        onSaved();
    };
    return (
        <FormDialog open={Boolean(way)} title={words.title.endsWith(':') ? `${words.title} ${what}` : `${words.title} ${what}?`} onClose={onClose} onSave={save} saveLabel={words.button} danger={!['restore', 'dms'].includes(way)}>
            <Typography>{words.text}</Typography>
            {words.reason && <TextField size="small" label={words.reason} required={way === 'dispose'} value={Reason} onChange={(e) => setReason(e.target.value)} placeholder={words.hint} />}
        </FormDialog>
    );
};

export const FoundDialog = ({ open, assets, onClose, onSaved }) => {
    const { api, notify } = useModule();
    const [RoomID, setRoomID] = useState(null);
    const sameRoom = assets.every((a) => a.RoomID === assets[0].RoomID);
    useOnOpen(open, () => setRoomID(sameRoom ? assets[0].RoomID : null));
    const what = assets.length === 1 ? assets[0].AssetName : items(assets.length);
    const save = async () => {
        await api('post', 'assets/found', { ids: assets.map((a) => a.AmAssetID), RoomID });
        notify(`${what} marked as found. Status is Active again.`);
        onSaved();
    };
    return (
        <FormDialog open={open} title={`Found: ${what}`} onClose={onClose} onSave={save} saveLabel="Mark as found">
            <Typography>The status changes back to Active.</Typography>
            <RoomPicker label="Found in" value={RoomID} onChange={setRoomID} />
            <Typography variant="body2" color="text.secondary">{sameRoom ? 'This is the last known room. Choose another one if it turned up somewhere else.' : 'Leave this empty to put each item back in its own last known room.'}</Typography>
        </FormDialog>
    );
};

const ResultSelect = ({ label, value, onChange, empty }) => (
    <TextField select size="small" fullWidth label={label} value={value} onChange={(e) => onChange(e.target.value)} SelectProps={{ native: true }} InputLabelProps={{ shrink: true }}>
        {empty && <option value="">{empty}</option>}
        {Object.entries(RESULT_LABELS).filter(([key]) => key !== 'Not audited').map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </TextField>
);
// Audits only the chosen items, without starting an audit of a room or the school
export const AuditDialog = ({ open, assets, onClose, onSaved }) => {
    const { api, notify } = useModule();
    const [form, setForm] = useState({});
    const [results, setResults] = useState({});
    const [running, setRunning] = useState([]);
    const [AlsoOpen, setAlsoOpen] = useState(true);
    useOnOpen(open, () => {
        setForm({ LastAuditDate: today(), NextAuditDate: addMonths(today(), 12) });
        setResults(Object.fromEntries(assets.map((a) => [a.AmAssetID, { Result: 'Verified' }])));
        setAlsoOpen(true);
        api('get', 'audits').then((all) => setRunning(all.filter((a) => a.Status === 'In progress'))).catch(() => setRunning([]));
    });
    const set = (id, change) => setResults((old) => ({ ...old, [id]: { ...old[id], ...change } }));
    const save = async () => {
        const Items = assets.map((a) => ({ id: a.AmAssetID, ...results[a.AmAssetID] }));
        const homeless = assets.find((a) => results[a.AmAssetID].Result === 'Moved' && !results[a.AmAssetID].ActualRoomID);
        if (homeless) throw new Error(`Choose the room where you found ${homeless.AssetName} (${homeless.AssetTag}).`);
        await api('post', 'assets/audit', { ...form, Items, AlsoOpen: AlsoOpen && running.length > 0 });
        notify(`${items(assets.length)} audited.`);
        onSaved();
    };
    return (
        <FormDialog open={open} title={`Audit ${assets.length === 1 ? assets[0].AssetName : items(assets.length)}`} onClose={onClose} onSave={save} saveLabel="Save audit" width="md">
            <AuditFields form={form} setForm={setForm} />
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                <Typography sx={{ flex: '1 1 260px' }}>Every item starts as Found. Change the ones that are not.</Typography>
                {assets.length > 1 && <Box sx={{ width: 210 }}><ResultSelect label="Set all to" value="" empty="Choose" onChange={(Result) => Result && setResults((old) => Object.fromEntries(Object.entries(old).map(([id, r]) => [id, { ...r, Result }])))} /></Box>}
            </Box>
            <Box sx={{ maxHeight: 340, overflowY: 'auto', border: '1px solid #e3e8f2', borderRadius: 1 }}>
                {assets.map((a) => {
                    const r = results[a.AmAssetID] || { Result: 'Verified' };
                    return (
                        <Box key={a.AmAssetID} sx={{ display: 'grid', gap: 1.5, alignItems: 'center', p: 1.5, borderTop: '1px solid #eef1f6', '&:first-of-type': { borderTop: 'none' }, gridTemplateColumns: { xs: '1fr', sm: '1.2fr 190px 1.2fr' } }}>
                            <Box sx={{ minWidth: 0 }}>
                                <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{a.AssetName}</Typography>
                                <Typography variant="body2" color="text.secondary">{[a.AssetTag, a.Room || 'No room yet'].join(', ')}</Typography>
                            </Box>
                            <ResultSelect label="Result" value={r.Result} onChange={(Result) => set(a.AmAssetID, { Result })} />
                            <TextField size="small" label="Note (optional)" value={r.Notes || ''} onChange={(e) => set(a.AmAssetID, { Notes: e.target.value })} />
                            {r.Result === 'Moved' && <Box sx={{ gridColumn: '1 / -1' }}><RoomPicker label="Found in" value={r.ActualRoomID} onChange={(ActualRoomID) => set(a.AmAssetID, { ActualRoomID })} /></Box>}
                        </Box>
                    );
                })}
            </Box>
            {running.length > 0 && <FormControlLabel control={<Checkbox checked={AlsoOpen} onChange={(e) => setAlsoOpen(e.target.checked)} />} label={`Also tick these items off in ${running.map((a) => a.AuditName).join(' and ')} (in progress)`} />}
        </FormDialog>
    );
};

// Appears as soon as something is selected, and stays in view while scrolling
export const SelectedActions = ({ assets, fromRoomID, onClear, onDone }) => {
    const { can } = useModule();
    const [dialog, setDialog] = useState('');
    const close = () => setDialog('');
    const done = () => { close(); onDone(); };
    if (!assets.length) return null;
    const out = isOut(assets[0]);
    const missing = assets.every(isMissing);
    const button = (name, label, Icon, extra) => <Button key={name} startIcon={<Icon />} onClick={() => setDialog(name)} {...extra}>{label}</Button>;
    return (
        <>
            <Paper elevation={6} role="region" aria-label="Actions for the selected items" sx={{ position: 'sticky', bottom: 12, zIndex: 20, mt: 2, px: 2, py: 1, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', border: '1px solid #1976d2', borderRadius: 2 }}>
                <Typography sx={{ fontWeight: 600, color: '#012970', mr: 'auto' }}>{items(assets.length)} selected</Typography>
                {missing && can.update && button('found', 'Mark as found', TaskAlt, { variant: 'contained', color: 'success' })}
                {!out && !missing && can.update && button('audit', 'Audit', FactCheck, { variant: 'contained' })}
                {!out && !missing && can.update && button('move', 'Move', MoveDown)}
                {!out && !assets.some(isMissing) && can.update && button('missing', 'Missing', SearchOff)}
                {!out && can.update && can.devices && assets.some((a) => !a.DeviceID || a.DeviceRemoved) && button('dms', 'Add to DMS', PhonelinkSetup)}
                {!out && can.remove && button('dispose', 'Dispose', DeleteSweep)}
                {!out && can.remove && button('delete', 'Delete', DeleteOutline, { color: 'error' })}
                {out && can.remove && button('restore', 'Restore', Restore, { variant: 'contained' })}
                <Button startIcon={<Close />} color="inherit" onClick={onClear}>Clear</Button>
            </Paper>
            <AuditDialog open={dialog === 'audit'} assets={assets} onClose={close} onSaved={done} />
            <MoveDialog open={dialog === 'move'} ids={assets.map((a) => a.AmAssetID)} fromRoomID={fromRoomID} onClose={close} onSaved={done} />
            <FoundDialog open={dialog === 'found'} assets={assets} onClose={close} onSaved={done} />
            <OutDialog way={WAYS[dialog] ? dialog : ''} assets={assets} onClose={close} onSaved={done} />
        </>
    );
};

