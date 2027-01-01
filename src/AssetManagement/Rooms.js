// Main building > other buildings > rooms > trolleys and cabinets, and the Missing,
// Disposed and Deleted containers. Only items are audited, so there is nothing about audits here.
import React, { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { Alert, Autocomplete, Box, Button, ButtonBase, Checkbox, FormControlLabel, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { Add, Apartment, Close, DeleteOutline, DeleteSweep, EditOutlined, GridView, MoveDown, SearchOff, ViewList } from '@mui/icons-material';
import { AssetBrowser, BASE, Empty, FormDialog, IN_ROOM, Panel, Pick, ROOM_TYPES, RoomIcon, RoomPicker, Trail, Waiting, isMissing, isOut, items, roomsAround, roomsInside, useLoad, useModule } from './shared';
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
    const own = new Set(room?.RoomID ? [room.RoomID, ...roomsInside(places.rooms, room.RoomID).map((r) => r.RoomID)] : []);
    const save = async () => {
        if (isTrolley && !form.ParentRoomID) throw new Error(`Choose the room it is in, or another type than "${form.RoomType}".`);
        await (room?.RoomID ? api('put', `rooms/${room.RoomID}`, form) : api('post', 'rooms', form));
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
            <RoomPicker label="Inside another room" value={form.ParentRoomID} onChange={(ParentRoomID) => setForm({ ...form, ParentRoomID })} only={(r) => !own.has(r.RoomID)}
                helperText={form.ParentRoomID ? 'It is on the same floor as that room. Everything in it moves along.' : 'Leave this empty if it is a room of its own.'} />
            {!form.ParentRoomID && (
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

const nameOf = (room) => [room.RoomName, room.RoomNumber].filter(Boolean).join(' ');
const countRooms = (n) => `${n} room${n === 1 ? '' : 's'}`;
// Puts the ticked rooms inside another room, or on a floor or in a building that is here or new
const NEW_BUILDING = 'new';
const MoveRoomsDialog = ({ open, rooms, start, onClose, onSaved }) => {
    const { places, api, can, reloadPlaces, notify } = useModule();
    const [form, setForm] = useState({});
    useOnOpen(open, () => setForm({ way: start }));
    const isNew = form.BuildingID === NEW_BUILDING;
    const wasInside = rooms.some((r) => r.ParentRoomID);
    const moving = new Set(rooms.flatMap((r) => [r, ...roomsInside(places.rooms, r.RoomID)]).map((r) => r.RoomID));
    const save = async () => {
        const body = { ids: rooms.map((r) => r.RoomID) };
        let to;
        if (form.way === 'room') {
            if (!form.ParentRoomID) throw new Error('Choose the room to move them to.');
            body.ParentRoomID = form.ParentRoomID;
            to = `inside ${places.rooms.find((r) => r.RoomID === form.ParentRoomID)?.Label}`;
        } else {
            body.Floor = form.Floor?.trim();
            body.NewBuilding = isNew ? form.NewBuilding?.trim() : '';
            body.BuildingID = isNew ? '' : form.BuildingID;
            if (isNew && !body.NewBuilding) throw new Error('Type the name of the new building.');
            if (!body.Floor && !form.BuildingID && !wasInside) throw new Error('Choose a floor or a building.');
            to = [body.NewBuilding || places.buildings.find((b) => b.BuildingID === form.BuildingID)?.BuildingName, body.Floor].filter(Boolean).join(', ');
            to = to ? `to ${to}` : 'out of the room';
        }
        await api('post', 'rooms/move', body);
        await reloadPlaces();
        notify(`${countRooms(rooms.length)} moved ${to}.`);
        onSaved();
    };
    return (
        <FormDialog open={open} title={`Move ${countRooms(rooms.length)}`} onClose={onClose} onSave={save} saveLabel="Move">
            <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={form.way || start} onChange={(e, way) => way && setForm({ ...form, way })} aria-label="Where to">
                <ToggleButton value="room">Inside another room</ToggleButton>
                <ToggleButton value="floor">To a floor or building</ToggleButton>
            </ToggleButtonGroup>
            {form.way === 'room' ? (
                <RoomPicker label="Move inside" value={form.ParentRoomID} onChange={(ParentRoomID) => setForm((old) => ({ ...old, ParentRoomID }))} only={(r) => !moving.has(r.RoomID)} helperText="Choose the room they should be in." />
            ) : (
                <>
                    <FloorPicker value={form.Floor} onChange={(Floor) => setForm((old) => ({ ...old, Floor }))} helperText="Choose, or type another. Empty leaves the floor as it is." />
                    <Pick label="Building" value={form.BuildingID || ''} onChange={(BuildingID) => setForm((old) => ({ ...old, BuildingID }))} options={[['', 'Leave as it is'], ...places.buildings.map((b) => [b.BuildingID, b.BuildingName]), ...(can.create ? [[NEW_BUILDING, 'A new building...']] : [])]} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} />
                    {isNew && <TextField size="small" label="Name of the new building" required autoFocus value={form.NewBuilding || ''} onChange={(e) => setForm({ ...form, NewBuilding: e.target.value })} />}
                    {wasInside && <Typography variant="body2">They come out of the room they are in now and become rooms of their own.</Typography>}
                </>
            )}
            <Typography variant="body2" color="text.secondary">{rooms.slice(0, 5).map((r) => `"${nameOf(r)}"`).join(', ')}{rooms.length > 5 && ` and ${rooms.length - 5} more`}. Everything in {rooms.length === 1 ? 'it' : 'them'} moves along.</Typography>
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

// Ticking rooms, the same on a building's page and on a room's page. It starts again when the page changes.
const useTicks = (page) => {
    const { places, can } = useModule();
    const [picked, setPicked] = useState([]);
    useEffect(() => setPicked([]), [page]);
    return {
        on: can.update, rooms: places.rooms.filter((r) => picked.includes(r.RoomID)), has: (r) => picked.includes(r.RoomID), clear: () => setPicked([]),
        set: (list, on) => setPicked((old) => [...old.filter((x) => !list.some((r) => r.RoomID === x)), ...(on ? list.map((r) => r.RoomID) : [])]),
    };
};
const TickAll = ({ rooms, ticks, label }) => {
    const on = rooms.filter(ticks.has).length;
    return <Checkbox size="small" checked={on === rooms.length} indeterminate={on > 0 && on < rooms.length} onChange={() => ticks.set(rooms, on < rooms.length)} inputProps={{ 'aria-label': label }} />;
};
const RoomTiles = ({ rooms, ticks, name }) => (
    <>
        {ticks.on && <FormControlLabel sx={{ mb: 0.5, ml: -1 }} control={<TickAll rooms={rooms} ticks={ticks} label={`Select all rooms: ${name}`} />} label={<Typography variant="body2">Select all {rooms.length}</Typography>} />}
        <Box sx={GRID}>{rooms.map((r) => <RoomTile key={r.RoomID} room={r} ticked={ticks.has(r)} onTick={ticks.on ? () => ticks.set([r], !ticks.has(r)) : null} />)}</Box>
    </>
);
const SelectedRooms = ({ ticks, start, onMoved }) => {
    const [moving, setMoving] = useState(false);
    if (!ticks.rooms.length) return null;
    return (
        <>
            <Paper elevation={6} role="region" aria-label="Actions for the selected rooms" sx={{ position: 'sticky', bottom: 12, zIndex: 20, mt: 2, mb: 2, px: 2, py: 1, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', border: '1px solid #1976d2', borderRadius: 2 }}>
                <Typography sx={{ fontWeight: 600, color: '#012970', mr: 'auto' }}>{countRooms(ticks.rooms.length)} selected</Typography>
                <Button variant="contained" startIcon={<MoveDown />} onClick={() => setMoving(true)}>Move</Button>
                <Button startIcon={<Close />} color="inherit" onClick={ticks.clear}>Clear</Button>
            </Paper>
            <MoveRoomsDialog open={moving} rooms={ticks.rooms} start={start} onClose={() => setMoving(false)} onSaved={() => { setMoving(false); ticks.clear(); onMoved?.(); }} />
        </>
    );
};
// A room's own items and those of everything inside it
const withInside = (rooms) => (room) => ({ ...room, AssetCount: roomsInside(rooms, room.RoomID).reduce((sum, r) => sum + r.AssetCount, room.AssetCount) });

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
    const ticks = useTicks(`${places.buildings[0].BuildingID} ${id}`);
    const main = places.buildings[0];
    const building = id ? places.buildings.find((b) => b.BuildingID === Number(id)) : main;
    if (!building) return <Panel><Empty>This building no longer exists.</Empty><Button component={RouterLink} to={`${BASE}/rooms`}>Back to {main.BuildingName}</Button></Panel>;

    const roomsIn = (b) => places.rooms.filter((r) => !r.ParentRoomID && r.BuildingID === b.BuildingID).map(withInside(places.rooms));
    const counts = (b) => { const rooms = roomsIn(b); return [countRooms(rooms.length), items(rooms.reduce((sum, r) => sum + r.AssetCount, 0))]; };
    const others = building.IsMain ? places.buildings.slice(1) : [];
    const words = search.trim().toLowerCase();
    // Searching looks in every building
    const shown = words ? places.rooms.filter((r) => [r.Label, r.Department, r.RoomType, r.OnFloor, r.BuildingName].some((v) => (v || '').toLowerCase().includes(words))).map(withInside(places.rooms)) : roomsIn(building);
    const groups = {};
    shown.forEach((r) => { const name = words ? r.BuildingName : r.Floor || NO_FLOOR; (groups[name] = groups[name] || []).push(r); });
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
                    <RoomTiles rooms={rooms} ticks={ticks} name={name} />
                </Panel>
            ))}
            {view === 'list' && shown.length > 0 && (
                <Panel sx={{ overflowX: 'auto' }}>
                    <Table size="small">
                        <TableHead><TableRow>{ticks.on && <TableCell padding="checkbox"><TickAll rooms={shown} ticks={ticks} label="Select all rooms in the list" /></TableCell>}{['Room', 'Type', 'Building', 'Floor', 'Department', 'Items'].map((h) => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
                        <TableBody>
                            {shown.map((r) => (
                                <TableRow key={r.RoomID} hover selected={ticks.has(r)}>
                                    {ticks.on && <TableCell padding="checkbox"><Checkbox size="small" checked={ticks.has(r)} onChange={() => ticks.set([r], !ticks.has(r))} inputProps={{ 'aria-label': `Select ${r.Label}` }} /></TableCell>}
                                    <TableCell><RouterLink to={`${BASE}/rooms/${r.RoomID}`}>{r.Label}</RouterLink></TableCell>
                                    {[r.RoomType, r.BuildingName, r.OnFloor, r.Department, r.AssetCount].map((v, i) => <TableCell key={i}>{v}</TableCell>)}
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
            <SelectedRooms ticks={ticks} start="floor" />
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
    const [find, setFind] = useState('');
    const ticks = useTicks(id);
    useEffect(() => { setSelected([]); setFind(''); }, [id]); // another room
    const main = places.buildings[0];
    const room = places.rooms.find((r) => r.RoomID === id);
    if (!room) return <Panel><Empty>This room no longer exists.</Empty><Button component={RouterLink} to={`${BASE}/rooms`}>All rooms</Button></Panel>;

    const around = roomsAround(places.rooms, room);
    const [parent] = around;
    const building = places.buildings.find((b) => b.BuildingID === (around[around.length - 1] || room).BuildingID);
    const inside = places.rooms.filter((r) => r.ParentRoomID === id).map(withInside(places.rooms));
    const shown = inside.filter((r) => nameOf(r).toLowerCase().includes(find.trim().toLowerCase()));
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
            <Trail steps={[[main.BuildingName, `${BASE}/rooms`], building && !building.IsMain && [building.BuildingName, buildingPath(building)], ...[...around].reverse().map((r) => [nameOf(r), `${BASE}/rooms/${r.RoomID}`]), [nameOf(room)]]} />
            <PlaceCard icon={<RoomIcon type={room.RoomType} sx={{ fontSize: 56, color: '#1976d2' }} />} title={`${room.RoomName} ${room.RoomNumber || ''}`} description={room.Description}
                text={[room.RoomType, parent ? `inside ${parent.Label}` : room.Floor, parent && room.OnFloor, room.Department].filter(Boolean).join(', ')}>
                {can.create && <Button startIcon={<Add />} onClick={() => setDialog('inside')}>Add room inside</Button>}
                {can.update && <Button startIcon={<EditOutlined />} onClick={() => setDialog('room')}>Edit room</Button>}
                {can.remove && <Button color="error" startIcon={<DeleteOutline />} onClick={remove}>Delete room</Button>}
            </PlaceCard>
            {inside.length > 0 && (
                <Panel title="Inside this room" action={inside.length > 6 && <TextField size="small" label="Find a room here" value={find} onChange={(e) => setFind(e.target.value)} sx={{ width: 240 }} />}>
                    {shown.length ? <RoomTiles rooms={shown} ticks={ticks} name="Inside this room" /> : <Empty>No rooms match.</Empty>}
                </Panel>
            )}
            <SelectedRooms ticks={ticks} start="room" onMoved={() => setFind('')} />
            <Panel title={data ? `${items(assets.length)} in this room` : 'Items in this room'} action={(
                can.create && <Button variant="contained" startIcon={<Add />} onClick={() => setDialog('asset')}>Add asset here</Button>
            )}>
                {room.MissingCount > 0 && <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" component={RouterLink} to={`${BASE}/rooms/missing`}>Show</Button>}>{items(room.MissingCount)} last seen in this room {room.MissingCount === 1 ? 'is' : 'are'} missing.</Alert>}
                {data ? <AssetBrowser rows={assets} hideRoom selected={selected} onSelect={setSelected} empty="Nothing is recorded in this room yet." /> : <Waiting error={error} reload={reload} />}
                <SelectedActions assets={assets.filter((a) => selected.includes(a.AmAssetID))} fromRoomID={id} onClear={() => setSelected([])} onDone={done} />
            </Panel>
            <RoomForm open={dialog === 'room'} room={room} onClose={() => setDialog('')} />
            <RoomForm open={dialog === 'inside'} room={{ ParentRoomID: id, RoomType: 'Area in a room' }} onClose={() => setDialog('')} />
            <AssetForm open={dialog === 'asset'} asset={{ RoomID: id }} onClose={() => setDialog('')} onSaved={done} />
        </>
    );
};
