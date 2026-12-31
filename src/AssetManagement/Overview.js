// The module's home page: find something, start a job, see what needs attention
import React, { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Box, Button, ButtonBase, Link, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { AddCircleOutline, Assessment, FactCheck, MeetingRoom, Search } from '@mui/icons-material';
import { BASE, CategoryIcon, Empty, Panel, Progress, Waiting, showTime, useLoad, useModule } from './shared';

const Figure = ({ label, value, to, colour = '#012970' }) => (
    <ButtonBase component={RouterLink} to={to} sx={{ display: 'block', textAlign: 'left', bgcolor: '#fff', borderRadius: 2, boxShadow: '0 0 10px rgba(0,0,0,0.05)', p: 2, '&:hover, &:focus-visible': { boxShadow: 3 } }}>
        <Typography sx={{ fontSize: '1.7rem', fontWeight: 700, lineHeight: 1.2, color: Number(value) ? colour : '#8a94a6' }}>{value}</Typography>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
    </ButtonBase>
);
const Job = ({ to, icon: Icon, label }) => (
    <Button component={RouterLink} to={to} variant="outlined" startIcon={<Icon />} sx={{ justifyContent: 'flex-start', py: 1.25, px: 2, fontSize: '0.95rem', textTransform: 'none', bgcolor: '#fff' }}>{label}</Button>
);

export default function Overview() {
    const { places, can } = useModule();
    const { data, error, reload } = useLoad('overview');
    const navigate = useNavigate();
    const [find, setFind] = useState('');
    if (!data) return <Waiting error={error} reload={reload} />;
    const { totals, audits, movements, byCategory } = data;

    if (!totals.total) {
        return (
            <Panel title="Start your asset register">
                <Typography sx={{ mb: 2 }}>
                    {places.rooms.length ? 'Your rooms are ready. Next, add the equipment.' : 'First add the rooms where equipment is kept, then add the equipment.'}
                </Typography>
                {can.create && (
                    <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                        <Button variant="contained" component={RouterLink} to={`${BASE}/${places.rooms.length ? 'assets' : 'rooms'}`}>{places.rooms.length ? 'Add assets' : 'Add rooms'}</Button>
                        <Button variant="outlined" component={RouterLink} to={`${BASE}/import`}>Import from Excel</Button>
                    </Box>
                )}
            </Panel>
        );
    }
    const open = audits.find((a) => a.Status === 'In progress');
    const most = Math.max(...byCategory.map((c) => c.total));
    const search = (event) => {
        event.preventDefault();
        if (find.trim()) navigate(`${BASE}/assets?q=${encodeURIComponent(find.trim())}`);
    };
    return (
        <>
            <Panel>
                <Box component="form" onSubmit={search} sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    <TextField fullWidth size="small" label="Find an asset: scan or type a name, ID, serial number or person" value={find} onChange={(e) => setFind(e.target.value)} />
                    <Button type="submit" variant="contained" startIcon={<Search />}>Find</Button>
                </Box>
                <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
                    {can.create && <Job to={`${BASE}/assets?add=1`} icon={AddCircleOutline} label="Add an asset" />}
                    <Job to={`${BASE}/rooms`} icon={MeetingRoom} label="Look in a room" />
                    <Job to={open ? `${BASE}/audits/${open.AuditID}` : `${BASE}/audits`} icon={FactCheck} label={open ? 'Continue the audit' : 'Start an audit'} />
                    <Job to={`${BASE}/reports`} icon={Assessment} label="Get a report" />
                </Box>
            </Panel>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', mb: 2.5 }}>
                <Figure label="Assets" value={totals.total} to={`${BASE}/assets`} />
                <Figure label="On loan now" value={totals.onLoan} to={`${BASE}/assets?show=loan`} colour="#1976d2" />
                <Figure label="Missing" value={totals.missing} to={`${BASE}/rooms/missing`} colour="#d32f2f" />
                <Figure label="Faulty or in repair" value={totals.faulty} to={`${BASE}/assets?show=faulty`} colour="#c25e00" />
                <Figure label="Audit due in 30 days" value={totals.auditDue} to={`${BASE}/assets?show=due`} colour="#c25e00" />
                <Figure label="Never audited" value={totals.neverAudited} to={`${BASE}/assets?show=never`} />
                <Figure label="No room yet" value={totals.noRoom} to={`${BASE}/assets?show=noroom`} />
                <Figure label="Warranty ends in 90 days" value={totals.warrantySoon} to={`${BASE}/assets?show=warranty`} />
            </Box>
            <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' }, alignItems: 'start' }}>
                <Box sx={{ minWidth: 0 }}>
                    <Panel title="Audits" action={<Button size="small" component={RouterLink} to={`${BASE}/audits`}>All audits</Button>}>
                        {!audits.length && <Empty>No audit has been started yet.</Empty>}
                        {audits.map((a) => (
                            <Box key={a.AuditID} sx={{ mb: 2 }}>
                                <Link component={RouterLink} to={`${BASE}/audits/${a.AuditID}`} underline="hover" sx={{ fontWeight: 600 }}>{a.AuditName}</Link>
                                <Typography component="span" variant="body2" color="text.secondary"> ({a.Status.toLowerCase()})</Typography>
                                <Progress done={Number(a.checked)} total={a.total} />
                            </Box>
                        ))}
                    </Panel>
                    <Panel title="Latest moves">
                        {!movements.length ? <Empty>Nothing has been moved between rooms yet.</Empty> : (
                            <Box sx={{ overflowX: 'auto' }}>
                                <Table size="small">
                                    <TableHead><TableRow><TableCell>Item</TableCell><TableCell>From</TableCell><TableCell>To</TableCell><TableCell>When</TableCell></TableRow></TableHead>
                                    <TableBody>
                                        {movements.map((m) => (
                                            <TableRow key={m.MovementID}>
                                                <TableCell><Link component={RouterLink} to={`${BASE}/assets/${m.AmAssetID}`} underline="hover">{m.AssetName} ({m.AssetTag})</Link></TableCell>
                                                <TableCell>{m.FromRoom}</TableCell><TableCell>{m.ToRoom || 'No room'}</TableCell><TableCell>{showTime(m.MovedAt)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </Box>
                        )}
                    </Panel>
                </Box>
                <Panel title="By category">
                    {byCategory.map((c) => (
                        <Box key={c.name} sx={{ display: 'grid', gridTemplateColumns: '24px 1fr 36px', alignItems: 'center', gap: 1, mb: 1.25 }}>
                            <CategoryIcon name={c.name} sx={{ color: '#1976d2', fontSize: 20 }} />
                            <Box>
                                <Typography variant="body2">{c.name}{Number(c.onLoan) > 0 && <Typography component="span" variant="body2" color="text.secondary"> ({c.onLoan} on loan)</Typography>}</Typography>
                                <Box sx={{ height: 6, borderRadius: 3, bgcolor: '#1976d2', width: `${Math.max((c.total * 100) / most, 2)}%` }} />
                            </Box>
                            <Typography variant="body2" sx={{ textAlign: 'right', fontWeight: 600 }}>{c.total}</Typography>
                        </Box>
                    ))}
                </Panel>
            </Box>
        </>
    );
}
