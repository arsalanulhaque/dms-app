import React, { useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Typography } from '@mui/material';
import { Add, DeleteOutline, DeleteSweep, EditOutlined, FactCheck, MoveDown, Restore, SearchOff, TaskAlt } from '@mui/icons-material';
import { AssetBrowser, BASE, CategoryIcon, DueChip, Empty, OUT, Panel, Pick, ResultChip, RoomPicker, STATUSES, StatusChip, Trail, Waiting, isDue, isMissing, isOut, items, showDate, showTime, useLoad, useModule } from './shared';
import { AssetForm, AuditDialog, FoundDialog, MoveDialog, OutDialog, SelectedActions, WAYS } from './AssetForms';

const inDays = (value) => (new Date(value) - new Date(new Date().toDateString())) / 86400000;
const SHOW = {
    loan: ['On loan now', (a) => Boolean(a.HeldSince)],
    faulty: ['Faulty or in repair', (a) => ['Faulty', 'In repair'].includes(a.AssetStatus)],
    due: ['Audit due in 30 days', (a) => isDue(a)],
    never: ['Never audited', (a) => !a.LastAuditDate],
    noroom: ['No room yet', (a) => !a.RoomID],
    warranty: ['Warranty ends in 90 days', (a) => a.WarrantyExpiry && inDays(a.WarrantyExpiry) >= 0 && inDays(a.WarrantyExpiry) <= 90],
};

export const Register = () => {
    const { places, can, reloadPlaces } = useModule();
    const { data, error, reload } = useLoad('assets');
    const [params, setParams] = useSearchParams();
    const [selected, setSelected] = useState([]);
    const [dialog, setDialog] = useState('');
    const navigate = useNavigate();
    const adding = dialog === 'asset' || params.has('add');
    const get = (name) => params.get(name) || '';
    const set = (name) => (value) => {
        const next = new URLSearchParams(params);
        if (value) next.set(name, value); else next.delete(name);
        setParams(next, { replace: true });
        setSelected([]);
    };
    const makers = useMemo(() => [...new Set((data || []).map((a) => a.Manufacturer).filter(Boolean))].sort(), [data]);
    if (!data) return <Waiting error={error} reload={reload} />;

    const words = get('q').trim().toLowerCase();
    const room = Number(get('room'));
    // Choosing a room also shows what is in its trolleys and cabinets
    const rooms = new Set(places.rooms.filter((r) => r.RoomID === room || r.ParentRoomID === room).map((r) => r.RoomID));
    const rows = data.filter((a) => isOut(a) === OUT.includes(get('status'))
        && (!get('status') || a.AssetStatus === get('status'))
        && (!room || rooms.has(a.RoomID))
        && (!get('category') || a.CategoryID === Number(get('category')))
        && (!get('maker') || a.Manufacturer === get('maker'))
        && (!SHOW[get('show')] || SHOW[get('show')][1](a))
        && (!words || [a.AssetName, a.AssetTag, a.SerialNumber, a.MacAddress, a.Model, a.BarCode, a.Holder].some((v) => (v || '').toLowerCase().includes(words))));
    const done = () => { setDialog(''); setSelected([]); reload(); reloadPlaces(); };
    const filtered = [...params.keys()].some((name) => name !== 'add');
    const closeForm = () => { setDialog(''); set('add')(''); };
    return (
        <Panel title={filtered ? `${items(rows.length)} shown` : `${items(rows.length)} in the school`} action={(
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {can.create && <Button variant="contained" startIcon={<Add />} onClick={() => setDialog('asset')}>Add asset</Button>}
            </Box>
        )}>
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(3, 1fr)' }, mb: 2 }}>
                <TextField size="small" label="Search name, ID, serial number or model" value={get('q')} onChange={(e) => set('q')(e.target.value)} />
                <RoomPicker value={room} onChange={set('room')} />
                <Pick label="Category" value={get('category')} onChange={set('category')} all="All" options={places.categories.map((c) => [String(c.CategoryID), c.CategoryName])} />
                <Pick label="Manufacturer" value={get('maker')} onChange={set('maker')} all="All" options={makers} />
                <Pick label="Status" value={get('status')} onChange={set('status')} all="All in use" options={[...STATUSES, ...OUT]} />
                <Pick label="Show only" value={get('show')} onChange={set('show')} all="Everything" options={Object.entries(SHOW).map(([key, [label]]) => [key, label])} />
            </Box>
            {filtered && <Button size="small" onClick={() => { setParams({}, { replace: true }); setSelected([]); }} sx={{ mb: 1 }}>Clear filters</Button>}
            <AssetBrowser rows={rows} selected={selected} onSelect={setSelected} empty="No items match. Try clearing the filters." />
            <SelectedActions assets={rows.filter((a) => selected.includes(a.AmAssetID))} onClear={() => setSelected([])} onDone={done} />
            <AssetForm open={adding} onClose={closeForm} onSaved={(id) => { if (id) { reloadPlaces(); navigate(`${BASE}/assets/${id}`); } else { closeForm(); done(); } }} />
        </Panel>
    );
};

const History = ({ columns, rows, empty }) => (!rows.length ? <Empty>{empty}</Empty> : (
    <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
            <TableHead><TableRow>{columns.map(([name]) => <TableCell key={name}>{name}</TableCell>)}</TableRow></TableHead>
            <TableBody>{rows.map((r, i) => <TableRow key={i}>{columns.map(([name, show]) => <TableCell key={name}>{show(r)}</TableCell>)}</TableRow>)}</TableBody>
        </Table>
    </Box>
));
const shownValue = (r, value) => (/date|expiry/i.test(r.Field) ? showDate(value) : value) || 'empty';
const TABS = {
    movements: ['Moves', 'No moves recorded.', [['When', (r) => showTime(r.MovedAt)], ['From', (r) => r.FromRoom || 'None'], ['To', (r) => r.ToRoom || 'No room'], ['By', (r) => r.MovedBy], ['Reason', (r) => r.Reason]]],
    bookings: ['Loans', 'This item has never been booked out in DMS.', [['Person', (r) => r.Person], ['Taken', (r) => showTime(r.IssuedDate)], ['Returned', (r) => showTime(r.ReturnDate) || 'Still on loan']]],
    audits: ['Audits', 'Not in any audit yet.', [['Audit', (r) => <RouterLink to={`${BASE}/audits/${r.AuditID}`}>{r.AuditName}</RouterLink>], ['Year', (r) => r.AuditYear], ['Result', (r) => <ResultChip value={r.Result} />],
        ['Expected in', (r) => r.ExpectedRoom || 'No room'], ['Found in', (r) => r.ActualRoom], ['Date', (r) => showTime(r.AuditedAt)], ['By', (r) => r.AuditedBy], ['Notes', (r) => r.Notes]]],
    changes: ['Changes', 'No details have been changed.', [['When', (r) => showTime(r.ChangedAt)], ['What', (r) => r.Field], ['From', (r) => shownValue(r, r.OldValue)], ['To', (r) => shownValue(r, r.NewValue)], ['By', (r) => r.ChangedBy]]],
};

export const AssetPage = () => {
    const id = Number(useParams().id);
    const { can, reloadPlaces, places } = useModule();
    const { data, error, reload } = useLoad(`assets/${id}`);
    const [dialog, setDialog] = useState('');
    const [tab, setTab] = useState('movements');
    if (!data) return <Waiting error={error} reload={reload} />;
    const { asset } = data;
    const disposed = isOut(asset);
    const missing = isMissing(asset);
    const done = () => { setDialog(''); reload(); reloadPlaces(); };
    const details = [['Asset ID', asset.AssetTag], ['Serial number', asset.SerialNumber], ['MAC address', asset.MacAddress], ['Category', asset.CategoryName], ['Manufacturer', asset.Manufacturer], ['Model', asset.Model], ['Barcode', asset.BarCode], ['IMEI in DMS', !/^NO-IMEI-/.test(asset.IMEI || '') && asset.IMEI],
        ['Staff can book it in DMS', asset.DeviceID && !asset.DeviceRemoved ? 'Yes' : 'No'],
        ['Building', asset.BuildingName], ['Floor', asset.Floor], ['Department', asset.Department], ['Purchase date', showDate(asset.PurchaseDate)],
        ['Purchase cost', asset.PurchaseCost === null ? '' : `£${Number(asset.PurchaseCost).toFixed(2)}`], ['Warranty expiry', showDate(asset.WarrantyExpiry)], ['Added to register', showDate(asset.DateAdded)],
        ['Last audited', asset.LastAuditDate ? showDate(asset.LastAuditDate) : 'Never'],
        ['Audited by', asset.LastAuditBy], ['Last audit result', asset.LastAuditResult && <ResultChip value={asset.LastAuditResult} />], ['Next audit', showDate(asset.NextAuditDate)], ['Audit summary', asset.LastAuditSummary]];
    return (
        <>
            <Trail steps={[[places.buildings[0].BuildingName, `${BASE}/rooms`], disposed || missing ? [asset.AssetStatus, `${BASE}/rooms/${asset.AssetStatus.toLowerCase()}`] : asset.Room && [asset.Room, `${BASE}/rooms/${asset.RoomID}`], [asset.AssetName]]} />
            <Panel>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <CategoryIcon name={asset.CategoryName} sx={{ fontSize: 56, color: '#1976d2' }} />
                    <Box sx={{ flex: '1 1 260px' }}>
                        <Typography component="h2" sx={{ fontSize: '1.5rem', fontWeight: 600, color: '#012970' }}>{asset.AssetName}</Typography>
                        <Box sx={{ my: 0.5, display: 'flex', gap: 0.5 }}><StatusChip value={asset.AssetStatus} />{!disposed && <DueChip row={asset} />}</Box>
                        <Typography>{missing ? 'Last known room' : 'Belongs in'}: <b>{asset.Room || 'no room yet'}</b></Typography>
                        {!disposed && <Typography>{asset.HeldSince ? <>Now with: <b>{asset.Holder || 'a former user'}</b>, since {showTime(asset.HeldSince)}</> : 'Not on loan.'}</Typography>}
                    </Box>
                    {can.update && missing && <Button variant="contained" color="success" startIcon={<TaskAlt />} onClick={() => setDialog('found')}>Mark as found</Button>}
                    {can.update && !disposed && !missing && <Button variant="contained" startIcon={<FactCheck />} onClick={() => setDialog('audit')}>Audit</Button>}
                    {can.update && !disposed && !missing && <Button startIcon={<SearchOff />} onClick={() => setDialog('missing')}>Missing</Button>}
                    {can.update && !disposed && !missing && <Button startIcon={<MoveDown />} onClick={() => setDialog('move')}>Move</Button>}
                    {can.update && !disposed && <Button startIcon={<EditOutlined />} onClick={() => setDialog('edit')}>Edit</Button>}
                    {can.remove && !disposed && <Button startIcon={<DeleteSweep />} onClick={() => setDialog('dispose')}>Dispose</Button>}
                    {can.remove && !disposed && <Button color="error" startIcon={<DeleteOutline />} onClick={() => setDialog('delete')}>Delete</Button>}
                    {can.remove && disposed && <Button variant="contained" startIcon={<Restore />} onClick={() => setDialog('restore')}>Restore</Button>}
                </Box>
                {disposed && <Alert severity="warning" sx={{ mt: 2 }}>{asset.AssetStatus} on {showDate(asset.DisposedDate)}{asset.DisposalReason && `: ${asset.DisposalReason}`}</Alert>}
                {asset.DeviceRemoved === 1 && !disposed && <Alert severity="info" sx={{ mt: 2 }}>This item was taken off the DMS Devices page, so staff cannot book it. To put it back, press Edit and tick "Staff can book this in DMS".</Alert>}
                <Box component="dl" sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', mt: 3, mb: 0 }}>
                    {details.map(([name, value]) => (
                        <Box key={name}>
                            <Typography component="dt" variant="body2" color="text.secondary">{name}</Typography>
                            <Typography component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>{value || '-'}</Typography>
                        </Box>
                    ))}
                </Box>
                {asset.Notes && <Typography sx={{ mt: 2, whiteSpace: 'pre-wrap' }}><b>Notes:</b> {asset.Notes}</Typography>}
            </Panel>
            <Panel>
                <Tabs value={tab} onChange={(e, v) => setTab(v)} variant="scrollable" sx={{ mb: 1 }}>
                    {Object.entries(TABS).map(([key, [name]]) => <Tab key={key} value={key} label={`${name} (${data[key].length})`} sx={{ textTransform: 'none' }} />)}
                </Tabs>
                <History rows={data[tab]} empty={TABS[tab][1]} columns={TABS[tab][2]} />
            </Panel>
            <AssetForm open={dialog === 'edit'} asset={asset} onClose={() => setDialog('')} onSaved={done} />
            <MoveDialog open={dialog === 'move'} ids={[id]} fromRoomID={asset.RoomID} onClose={() => setDialog('')} onSaved={done} />
            <AuditDialog open={dialog === 'audit'} assets={[asset]} onClose={() => setDialog('')} onSaved={done} />
            <FoundDialog open={dialog === 'found'} assets={[asset]} onClose={() => setDialog('')} onSaved={done} />
            <OutDialog way={WAYS[dialog] ? dialog : ''} assets={[asset]} onClose={() => setDialog('')} onSaved={done} />
        </>
    );
};
