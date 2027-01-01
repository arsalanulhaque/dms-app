// Main building > other buildings > rooms > trolleys and cabinets, and the Missing,
// Disposed and Deleted containers. Only items are audited, so there is nothing about audits here.
import React, { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { Alert, Autocomplete, Box, Button, ButtonBase, Checkbox, FormControlLabel, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { Add, Apartment, Close, DeleteOutline, DeleteSweep, EditOutlined, GridView, Layers, SearchOff, ViewList } from '@mui/icons-material';
import { AssetBrowser, BASE, Empty, FormDialog, IN_ROOM, Panel, Pick, ROOM_TYPES, RoomIcon, RoomPicker, Trail, Waiting, isMissing, isOut, items, useLoad, useModule } from './shared';
import { AssetForm, SelectedActions, useOnOpen } from './AssetForms';

const buildingPath = (b) => (b.IsMain ? `${BASE}/rooms` : `${BASE}/rooms/building/${b.BuildingID}`);
const GRID = { display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' };

// The usual floors, lowest first, and any others this school has typed
const FLOORS = ['Basement', 'Ground floor', 'First floor', 'Second floor', 'Third floor', 'Fourth floor'];
const NO_FLOOR = 'No floor chosen';
const floorOrder = (name) => (name === NO_FLOOR ? 99 : FLOORS.includes(name) ? FLOORS.indexOf(name) : 50);
const FloorPicker = ({ value, onChange, ...field }) => {
    const { places } = useModule();
    const others = [...new Set(places.rooms.map((r) => r.Floor).filter((f) => f && !FLOORS.includes(f)))].sort();
    return (
        <Autocomplete freeSolo forcePopupIcon openOnFocus size="small" options={[...others, ...FLOORS]} value={value || ''} inputValue={value || ''}
            onInputChange={(e, floor) => onChange(floor)} renderInput={(params) => <TextField {...params} label="Floor" helperText="Choose, or type another" {...field} />} />
    );
};

const RoomForm = ({ open, room, onClose }) => {
    const { places, api, reloadPlaces, notify } = useModule();
    const [form, setForm] = useState({});
    useOnOpen(open, () => setForm({ RoomType: 'Classroom', ...room }));
    const field = (name, label, extra) => <TextField size="small" label={label} value={form[name] || ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...extra} />;
    const isTrolley = IN_ROOM.includes(form.RoomType);
    const save = async () => {
        if (isTrolley && !form.ParentRoomID) throw new Error('Choose the room it is kept in.');
        const body = { ...form, ParentRoomID: isTrolley ? form.ParentRoomID : null };
        await (room?.RoomID ? api('put', `rooms/${room.RoomID}`, body) : api('post', 'rooms', body));
        await reloadPlaces();
        notify(`${form.RoomName} saved.`);
        onClose();
    };
    return (
        <FormDialog open={open} title={room?.RoomID ? `Edit ${room.RoomName}` : 'Add room'} onClose={onClose} onSave={save}>
            <Pick label="Type" value={form.RoomType} onChange={(RoomType) => setForm({ ...form, RoomType })} options={ROOM_TYPES} />
            <Box sx={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 2 }}>
                {field('RoomName', isTrolley ? 'Name' : 'Room name', { required: true, autoFocus: true })}
                {field('RoomNumber', 'Number')}
            </Box>
            {isTrolley ? (
                <RoomPicker label="Kept in" value={form.ParentRoomID} onChange={(ParentRoomID) => setForm({ ...form, ParentRoomID })} exclude={room?.RoomID} only={(r) => !r.ParentRoomID}
                    helperText="If you change this, everything in it moves along." />
            ) : (
                <>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                        <Pick label="Building" value={form.BuildingID || places.buildings[0].BuildingID} onChange={(BuildingID) => setForm({ ...form, BuildingID })} options={places.buildings.map((b) => [b.BuildingID, b.BuildingName])} />
                        <FloorPicker value={form.Floor} onChange={(Floor) => setForm((old) => ({ ...old, Floor }))} />
                    </Box>
                    {field('Department', 'Department')}
                </>
            )}
            {field('Description', 'Description', { multiline: true, minRows: 2 })}
        </FormDialog>
    );
};

// Puts the ticked rooms on a floor, in a building that is here or a new one, or both
const NEW_BUILDING = 'new';
const MoveRoomsDialog = ({ open, rooms, onClose, onSaved }) => {
    const { places, api, can, reloadPlaces, notify } = useModule();
    const [form, setForm] = useState({});
    useOnOpen(open, () => setForm({}));
    const isNew = form.BuildingID === NEW_BUILDING;
    const count = `${rooms.length} room${rooms.length === 1 ? '' : 's'}`;
    const save = async () => {
        const Floor = form.Floor?.trim();
        const NewBuilding = isNew ? form.NewBuilding?.trim() : '';
        if (isNew && !NewBuilding) throw new Error('Type the name of the new building.');
        if (!Floor && !form.BuildingID) throw new Error('Choose a floor or a building.');
        const to = [NewBuilding || places.buildings.find((b) => b.BuildingID === form.BuildingID)?.BuildingName, Floor].filter(Boolean).join(', ');
        await api('post', 'rooms/move', { Floor, NewBuilding, BuildingID: isNew ? '' : form.BuildingID, ids: rooms.map((r) => r.RoomID) });
        await reloadPlaces();
        notify(`${count} moved to ${to}.`);
        onSaved();
    };
    return (
        <FormDialog open={open} title={`Move ${count} to a floor or building`} onClose={onClose} onSave={save} saveLabel="Move">
            <FloorPicker value={form.Floor} onChange={(Floor) => setForm((old) => ({ ...old, Floor }))} helperText="Choose, or type another. Empty leaves the floor as it is." />
            <Pick label="Building" value={form.BuildingID || ''} onChange={(BuildingID) => setForm((old) => ({ ...old, BuildingID }))} options={[['', 'Leave as it is'], ...places.buildings.map((b) => [b.BuildingID, b.BuildingName]), ...(can.create ? [[NEW_BUILDING, 'A new building...']] : [])]} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} />
            {isNew && <TextField size="small" label="Name of the new building" required autoFocus value={form.NewBuilding || ''} onChange={(e) => setForm({ ...form, NewBuilding: e.target.value })} />}
            <Typography variant="body2" color="text.secondary">{rooms.slice(0, 12).map((r) => r.Label).join(', ')}{rooms.length > 12 && ` and ${rooms.length - 12} more`}. The items in these rooms move along.</Typography>
        </FormDialog>
    );
};

const BuildingForm = ({ open, building, onClose }) => {
    const { places, api, reloadPlaces, notify } = useModule();
    const [form, setForm] = useState({});
    useOnOpen(open, () => setForm({ ...building }));
    const save = async () => {
        await (building ? api('put', `buildings/${building.BuildingID}`, form) : api('post', 'buildings', form));
        await reloadPlaces();
        notify(`${form.BuildingName} saved.`);
        onClose();
    };
    return (
        <FormDialog open={open} title={building ? `Edit ${building.BuildingName}` : `Add a building inside ${places.buildings[0].BuildingName}`} onClose={onClose} onSave={save}>
            <TextField size="small" label="Building name" required autoFocus value={form.BuildingName || ''} onChange={(e) => setForm({ ...form, BuildingName: e.target.value })} />
            <TextField size="small" label="Description" multiline minRows={2} value={form.Description || ''} onChange={(e) => setForm({ ...form, Description: e.target.value })} />
        </FormDialog>
    );
};

const Tile = ({ to, icon, title, lines, dashed }) => (
    <ButtonBase component={RouterLink} to={to}
        sx={{ display: 'flex', flexDirection: 'column', p: 2, border: dashed ? '1px dashed #9aa5b8' : '1px solid #e3e8f2', borderRadius: 2, textAlign: 'center', justifyContent: 'flex-start', color: 'inherit', '&:hover, &:focus-visible': { borderColor: '#1976d2', bgcolor: '#f6f9ff', color: 'inherit' } }}>
        {icon}
        <Typography sx={{ fontWeight: 600, color: '#012970', lineHeight: 1.3, mt: 1 }}>{title}</Typography>
        {lines.filter(Boolean).map((line) => <Typography key={line} variant="body2" color="text.secondary">{line}</Typography>)}
    </ButtonBase>
);
const RoomTile = ({ room, ticked, onTick }) => {
    const tile = <Tile to={`${BASE}/rooms/${room.RoomID}`} icon={<RoomIcon type={room.RoomType} sx={{ fontSize: 40, color: '#1976d2' }} />} title={room.RoomName} lines={[room.RoomNumber, items(room.AssetCount)]} />;
    if (!onTick) return tile;
    return (
        <Box sx={{ position: 'relative', display: 'grid', borderRadius: 2, ...(ticked ? { outline: '2px solid #1976d2', bgcolor: '#eef4ff' } : {}) }}>
            {tile}
            <Checkbox size="small" checked={ticked} onChange={onTick} inputProps={{ 'aria-label': `Select ${room.Label}` }} sx={{ position: 'absolute', top: 2, left: 2 }} />
        </Box>
    );
};

// The heading card of a building or room: what it is and what you can do
const PlaceCard = ({ icon, title, text, description, children }) => (
    <Panel>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            {icon}
            <Box sx={{ flex: '1 1 260px' }}>
                <Typography component="h2" sx={{ fontSize: '1.5rem', fontWeight: 600, color: '#012970' }}>{title}</Typography>
                <Typography color="text.secondary">{text}</Typography>
                {description && <Typography sx={{ mt: 0.5 }}>{description}</Typography>}
            </Box>
            {children}
        </Box>
    </Panel>
);

export const BuildingPage = () => {
    const { places, can, api, reloadPlaces, notify } = useModule();
    const { id } = useParams();
    const navigate = useNavigate();
    const [search, setSearch] = useState('');
    const [view, setView] = useState('tiles');
    const [dialog, setDialog] = useState('');
    const [floor, setFloor] = useState('');
    const [picked, setPicked] = useState([]);
    const mainID = places.buildings[0].BuildingID;
    useEffect(() => setPicked([]), [id, mainID]); // another building or school
    const main = places.buildings[0];
    const building = id ? places.buildings.find((b) => b.BuildingID === Number(id)) : main;
    if (!building) return <Panel><Empty>This building no longer exists.</Empty><Button component={RouterLink} to={`${BASE}/rooms`}>Back to {main.BuildingName}</Button></Panel>;

    const inside = (roomID) => places.rooms.filter((r) => r.ParentRoomID === roomID);
    const withTrolleys = (r) => ({ ...r, AssetCount: r.AssetCount + inside(r.RoomID).reduce((sum, t) => sum + t.AssetCount, 0) });
    const roomsIn = (b) => places.rooms.filter((r) => r.BuildingID === b.BuildingID).map(withTrolleys);
    const counts = (b) => { const rooms = roomsIn(b); return [`${rooms.length} room${rooms.length === 1 ? '' : 's'}`, items(rooms.reduce((sum, r) => sum + r.AssetCount, 0))]; };
    const others = building.IsMain ? places.buildings.slice(1) : [];
    const words = search.trim().toLowerCase();
    // Searching looks in every building
    const shown = words ? places.rooms.filter((r) => [r.Label, r.Department, r.RoomType, r.Floor, r.BuildingName].some((v) => (v || '').toLowerCase().includes(words))) : roomsIn(building);
    const groups = {};
    shown.forEach((r) => { const name = words ? r.BuildingName : r.Floor || NO_FLOOR; (groups[name] = groups[name] || []).push(r); });
    // What is inside a room is always on that room's floor, so only whole rooms can be ticked
    const canTick = (r) => can.update && !r.ParentRoomID;
    const isPicked = (r) => picked.includes(r.RoomID);
    const tick = (list, on) => setPicked((old) => [...old.filter((x) => !list.some((r) => r.RoomID === x)), ...(on ? list.map((r) => r.RoomID) : [])]);
    const pickedRooms = places.rooms.filter(isPicked);
    const TickAll = ({ rooms, label }) => {
        const list = rooms.filter(canTick);
        const on = list.filter(isPicked).length;
        return list.length > 0 && <Checkbox size="small" checked={on === list.length} indeterminate={on > 0 && on < list.length} onChange={() => tick(list, on < list.length)} inputProps={{ 'aria-label': label }} />;
    };
    const remove = async () => {
        if (!window.confirm(`Delete ${building.BuildingName}?`)) return;
        try {
            await api('delete', `buildings/${building.BuildingID}`);
            navigate(`${BASE}/rooms`);
            await reloadPlaces();
            notify(`${building.BuildingName} deleted.`);
        } catch (err) { notify(err.message, 'error'); }
    };
    return (
        <>
            {!building.IsMain && <Trail steps={[[main.BuildingName, `${BASE}/rooms`], [building.BuildingName]]} />}
            <PlaceCard icon={<Apartment sx={{ fontSize: 56, color: '#1976d2' }} />} title={building.BuildingName} description={building.Description}
                text={[building.IsMain ? 'Main building of the school' : `Inside ${main.BuildingName}`, ...counts(building)].join(', ')}>
                {can.update && <Button startIcon={<EditOutlined />} onClick={() => setDialog('building')}>Edit</Button>}
                {can.remove && !building.IsMain && <Button color="error" startIcon={<DeleteOutline />} onClick={remove}>Delete building</Button>}
                {can.create && Boolean(building.IsMain) && <Button variant="outlined" startIcon={<Add />} onClick={() => setDialog('addBuilding')}>Add building</Button>}
                {can.create && <Button variant="contained" startIcon={<Add />} onClick={() => { setFloor(''); setDialog('room'); }}>Add room</Button>}
            </PlaceCard>
            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', mb: 2 }}>
                <TextField size="small" label="Find a room in any building" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1, maxWidth: 420, bgcolor: '#fff' }} />
                <ToggleButtonGroup exclusive size="small" value={view} onChange={(e, v) => v && setView(v)} sx={{ bgcolor: '#fff', ml: 'auto' }}>
                    <ToggleButton value="tiles" aria-label="Show as thumbnails"><GridView fontSize="small" /></ToggleButton>
                    <ToggleButton value="list" aria-label="Show as a list"><ViewList fontSize="small" /></ToggleButton>
                </ToggleButtonGroup>
            </Box>
            {!words && others.length > 0 && (
                <Panel title={`Other buildings in ${main.BuildingName}`}>
                    <Box sx={GRID}>{others.map((b) => <Tile key={b.BuildingID} to={buildingPath(b)} icon={<Apartment sx={{ fontSize: 40, color: '#1976d2' }} />} title={b.BuildingName} lines={counts(b)} />)}</Box>
                </Panel>
            )}
            {!shown.length && <Panel><Empty>{words ? 'No rooms match.' : 'No rooms here yet. Choose "Add room" to start.'}</Empty></Panel>}
            {view === 'tiles' && Object.entries(groups).sort(([a], [b]) => floorOrder(a) - floorOrder(b) || a.localeCompare(b)).map(([name, rooms]) => (
                <Panel key={name} title={name} action={!words && can.create && name !== NO_FLOOR && <Button size="small" startIcon={<Add />} onClick={() => { setFloor(name); setDialog('room'); }}>Add room on this floor</Button>}>
                    {rooms.some(canTick) && <FormControlLabel sx={{ mb: 0.5, ml: -1 }} control={TickAll({ rooms, label: `Select all rooms: ${name}` })} label={<Typography variant="body2">Select all {rooms.filter(canTick).length}</Typography>} />}
                    <Box sx={GRID}>{rooms.map((r) => <RoomTile key={r.RoomID} room={r} ticked={isPicked(r)} onTick={canTick(r) ? () => tick([r], !isPicked(r)) : null} />)}</Box>
                </Panel>
            ))}
            {view === 'list' && shown.length > 0 && (
                <Panel sx={{ overflowX: 'auto' }}>
                    <Table size="small">
                        <TableHead><TableRow>{can.update && <TableCell padding="checkbox">{TickAll({ rooms: shown, label: 'Select all rooms in the list' })}</TableCell>}{['Room', 'Type', 'Building', 'Floor', 'Department', 'Items'].map((h) => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
                        <TableBody>
                            {shown.map((r) => (
                                <TableRow key={r.RoomID} hover selected={isPicked(r)}>
                                    {can.update && <TableCell padding="checkbox">{canTick(r) && <Checkbox size="small" checked={isPicked(r)} onChange={() => tick([r], !isPicked(r))} inputProps={{ 'aria-label': `Select ${r.Label}` }} />}</TableCell>}
                                    <TableCell><RouterLink to={`${BASE}/rooms/${r.RoomID}`}>{r.Label}</RouterLink></TableCell>
                                    {[r.RoomType, r.BuildingName, r.Floor, r.Department, r.AssetCount].map((v, i) => <TableCell key={i}>{v}</TableCell>)}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Panel>
            )}
            {!words && Boolean(building.IsMain) && (
                <Panel title="Missing, disposed and deleted">
                    <Box sx={GRID}><Tile dashed to={`${BASE}/rooms/missing`} icon={<SearchOff sx={{ fontSize: 40, color: places.missing > 0 ? '#d32f2f' : '#6b7688' }} />} title="Missing" lines={[items(places.missing)]} />
                        <Tile dashed to={`${BASE}/rooms/disposed`} icon={<DeleteSweep sx={{ fontSize: 40, color: '#6b7688' }} />} title="Disposed" lines={[items(places.disposed)]} />
                        <Tile dashed to={`${BASE}/rooms/deleted`} icon={<DeleteOutline sx={{ fontSize: 40, color: '#6b7688' }} />} title="Deleted" lines={[items(places.deleted)]} /></Box>
                </Panel>
            )}
            {pickedRooms.length > 0 && (
                <Paper elevation={6} role="region" aria-label="Actions for the selected rooms" sx={{ position: 'sticky', bottom: 12, zIndex: 20, mt: 2, px: 2, py: 1, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', border: '1px solid #1976d2', borderRadius: 2 }}>
                    <Typography sx={{ fontWeight: 600, color: '#012970', mr: 'auto' }}>{pickedRooms.length} room{pickedRooms.length === 1 ? '' : 's'} selected</Typography>
                    <Button variant="contained" startIcon={<Layers />} onClick={() => setDialog('floor')}>Move to floor or building</Button>
                    <Button startIcon={<Close />} color="inherit" onClick={() => setPicked([])}>Clear</Button>
                </Paper>
            )}
            <MoveRoomsDialog open={dialog === 'floor'} rooms={pickedRooms} onClose={() => setDialog('')} onSaved={() => { setDialog(''); setPicked([]); }} />
            <RoomForm open={dialog === 'room'} room={{ BuildingID: building.BuildingID, Floor: floor }} onClose={() => setDialog('')} />
            <BuildingForm open={dialog === 'building'} building={building} onClose={() => setDialog('')} />
            <BuildingForm open={dialog === 'addBuilding'} onClose={() => setDialog('')} />
        </>
    );
};

const HISTORY = 'Their history is kept. Select items to restore them, or open one to see its history.';
const CONTAINERS = {
    Missing: ['Items nobody can find. Each one shows its last known room, and audits still look for it. Select the items that turned up, then press Mark as found.', 'Nothing is missing.'],
    Disposed: [`Items that have left the school. ${HISTORY}`, 'Nothing has been disposed of yet.'],
    Deleted: [`Items that should not be in the register, for example added by mistake. ${HISTORY}`, 'Nothing has been deleted yet.'],
};
export const Container = ({ status }) => {
    const { places, reloadPlaces } = useModule();
    const { data, error, reload } = useLoad('assets');
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState([]);
    const [text, empty] = CONTAINERS[status];
    const words = search.trim().toLowerCase();
    const rows = (data || []).filter((a) => a.AssetStatus === status && (!words || [a.AssetName, a.AssetTag, a.SerialNumber, a.Model, a.Room, a.DisposalReason].some((v) => (v || '').toLowerCase().includes(words))));
    const done = () => { setSelected([]); reload(); reloadPlaces(); };
    return (
        <>
            <Trail steps={[[places.buildings[0].BuildingName, `${BASE}/rooms`], [status]]} />
            <Panel title={`${status}: ${items(rows.length)}`} action={<Button component={RouterLink} to={`${BASE}/reports?status=${status}`}>Report</Button>}>
                <Typography color="text.secondary" sx={{ mb: 2 }}>{text}</Typography>
                <TextField size="small" label={`Search ${status.toLowerCase()} items`} value={search} onChange={(e) => { setSearch(e.target.value); setSelected([]); }} sx={{ width: '100%', maxWidth: 420, mb: 2 }} />
                {data ? <AssetBrowser rows={rows} selected={selected} onSelect={setSelected} empty={words ? 'No items match.' : empty} /> : <Waiting error={error} reload={reload} />}
                <SelectedActions assets={rows.filter((a) => selected.includes(a.AmAssetID))} onClear={() => setSelected([])} onDone={done} />
            </Panel>
        </>
    );
};

export const RoomPage = () => {
    const id = Number(useParams().id);
    const navigate = useNavigate();
    const { places, can, api, reloadPlaces, notify } = useModule();
    const { data, error, reload } = useLoad('assets');
    const [dialog, setDialog] = useState('');
    const [selected, setSelected] = useState([]);
    const main = places.buildings[0];
    const room = places.rooms.find((r) => r.RoomID === id);
    if (!room) return <Panel><Empty>This room no longer exists.</Empty><Button component={RouterLink} to={`${BASE}/rooms`}>All rooms</Button></Panel>;

    const parent = places.rooms.find((r) => r.RoomID === room.ParentRoomID);
    const building = places.buildings.find((b) => b.BuildingID === (parent || room).BuildingID);
    const trolleys = places.rooms.filter((r) => r.ParentRoomID === id);
    const assets = (data || []).filter((a) => a.RoomID === id && !isOut(a) && !isMissing(a));
    const done = () => { setDialog(''); setSelected([]); reload(); reloadPlaces(); };
    const remove = async () => {
        if (!window.confirm(`Delete ${room.Label}? Its past moves and audits are kept.`)) return;
        try {
            await api('delete', `rooms/${id}`);
            navigate(building ? buildingPath(building) : `${BASE}/rooms`);
            await reloadPlaces();
            notify(`${room.Label} deleted.`);
        } catch (err) { notify(err.message, 'error'); }
    };
    return (
        <>
            <Trail steps={[[main.BuildingName, `${BASE}/rooms`], building && !building.IsMain && [building.BuildingName, buildingPath(building)], parent && [parent.Label, `${BASE}/rooms/${parent.RoomID}`], [parent ? room.RoomName : room.Label]]} />
            <PlaceCard icon={<RoomIcon type={room.RoomType} sx={{ fontSize: 56, color: '#1976d2' }} />} title={`${room.RoomName} ${room.RoomNumber || ''}`} description={room.Description}
                text={[room.RoomType, parent ? `kept in ${parent.Label}` : room.Floor, room.Department].filter(Boolean).join(', ')}>
                {can.update && <Button startIcon={<EditOutlined />} onClick={() => setDialog('room')}>Edit room</Button>}
                {can.remove && <Button color="error" startIcon={<DeleteOutline />} onClick={remove}>Delete room</Button>}
            </PlaceCard>
            {trolleys.length > 0 && <Panel title="Inside this room"><Box sx={GRID}>{trolleys.map((r) => <RoomTile key={r.RoomID} room={r} />)}</Box></Panel>}
            <Panel title={data ? `${items(assets.length)} in this room` : 'Items in this room'} action={(
                can.create && <Button variant="contained" startIcon={<Add />} onClick={() => setDialog('asset')}>Add asset here</Button>
            )}>
                {room.MissingCount > 0 && <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" component={RouterLink} to={`${BASE}/rooms/missing`}>Show</Button>}>{items(room.MissingCount)} last seen in this room {room.MissingCount === 1 ? 'is' : 'are'} missing.</Alert>}
                {data ? <AssetBrowser rows={assets} hideRoom selected={selected} onSelect={setSelected} empty="Nothing is recorded in this room yet." /> : <Waiting error={error} reload={reload} />}
                <SelectedActions assets={assets.filter((a) => selected.includes(a.AmAssetID))} fromRoomID={id} onClear={() => setSelected([])} onDone={done} />
            </Panel>
            <RoomForm open={dialog === 'room'} room={room} onClose={() => setDialog('')} />
            <AssetForm open={dialog === 'asset'} asset={{ RoomID: id }} onClose={() => setDialog('')} onSaved={done} />
        </>
    );
};
