import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Checkbox, FormControlLabel, Typography } from '@mui/material';
import { Download } from '@mui/icons-material';
import { OUT, Panel, Pick, RESULT_LABELS, RoomsPicker, STATUSES, Waiting, items, useLoad, useModule } from './shared';

export default function Reports() {
    const { places, api, notify, schoolName } = useModule();
    const { data: audits, error, reload } = useLoad('audits');
    const [params] = useSearchParams();
    const [filters, setFilters] = useState({ audit: params.get('audit') || '', status: params.get('status') || '', rooms: [] });
    const [preview, setPreview] = useState(null);
    const [problem, setProblem] = useState('');
    const [busy, setBusy] = useState('');
    const [ownPages, setOwnPages] = useState(false);

    useEffect(() => {
        let current = true;
        setProblem('');
        api('get', 'report', undefined, { ...filters, rooms: filters.rooms.join(','), format: 'summary' })
            .then((result) => current && setPreview(result))
            .catch((err) => { if (current) { setPreview(null); setProblem(err.message); } });
        return () => { current = false; };
    }, [api, filters]);
    if (!audits) return <Waiting error={error} reload={reload} />;

    const set = (name) => (value) => setFilters((old) => ({ ...old, [name]: value || '' }));
    const departments = [...new Set(places.rooms.map((r) => r.Department).filter(Boolean))].sort();
    const audit = audits.find((a) => String(a.AuditID) === String(filters.audit));
    const download = async (format) => {
        setBusy(format);
        try {
            const file = await api('get', 'report', undefined, { ...filters, rooms: filters.rooms.join(','), format, pages: ownPages ? '1' : '' }, 'blob');
            const link = document.createElement('a');
            link.href = URL.createObjectURL(file);
            link.download = `${schoolName} - ${audit ? audit.AuditName : 'Asset register'}.${format}`.replace(/[\\/:*?"<>|]/g, '-');
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 10000);
        } catch (err) { notify(err.message, 'error'); }
        setBusy('');
    };
    return (
        <>
            <Panel title="What should the report cover?">
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(3, 1fr)' } }}>
                    <Pick label="Report" value={filters.audit} onChange={(value) => setFilters({ ...filters, audit: value, rooms: filters.rooms.filter(Number), result: '', status: '', never: '', due: '' })} all="Asset register (today)"
                        options={audits.map((a) => [String(a.AuditID), `${a.AuditName} (${a.AuditYear}${a.Status === 'Completed' ? '' : ', in progress'})`])} InputLabelProps={{ shrink: true }} SelectProps={{ displayEmpty: true }} />
                    <Pick label="Building" value={filters.building} onChange={(value) => setFilters({ ...filters, building: value, rooms: [] })} all="All buildings" options={places.buildings.map((b) => [String(b.BuildingID), b.BuildingName])} />
                    <Pick label="Department" value={filters.department} onChange={set('department')} all="All" options={departments} />
                    <Pick label="Category" value={filters.category} onChange={set('category')} all="All" options={places.categories.map((c) => [String(c.CategoryID), c.CategoryName])} />
                    {audit
                        ? <Pick label="Audit result" value={filters.result} onChange={set('result')} all="All" options={Object.entries(RESULT_LABELS)} />
                        : <Pick label="Status" value={filters.never ? 'never' : filters.due ? 'due' : filters.status} all="All" options={[['in use', 'In use only'], ...STATUSES, ...OUT, ['never', 'Never audited'], ['due', 'Audit due in 30 days']]}
                            onChange={(value) => setFilters({ ...filters, never: value === 'never' ? '1' : '', due: value === 'due' ? '1' : '', status: ['never', 'due'].includes(value) ? '' : value })} />}
                    <Box sx={{ gridColumn: '1 / -1' }}>
                        <RoomsPicker value={filters.rooms} building={filters.building} containers={!audit} onChange={(rooms) => setFilters({ ...filters, rooms })} helperText="All rooms are included. Choose one or more rooms to narrow the report." />
                    </Box>
                </Box>
            </Panel>
            <Panel title={preview ? `${items(preview.total)} in this report` : 'Summary'}>
                {problem && <Alert severity="error">{problem}</Alert>}
                {preview && (
                    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', mb: 3 }}>
                        {preview.summary.map(([name, value]) => (
                            <Box key={name}>
                                <Typography sx={{ fontSize: '1.4rem', fontWeight: 700, color: '#012970' }}>{value}</Typography>
                                <Typography variant="body2" color="text.secondary">{name}</Typography>
                            </Box>
                        ))}
                    </Box>
                )}
                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                    {[['pdf', 'PDF'], ['xlsx', 'Excel'], ['csv', 'CSV']].map(([format, name]) => (
                        <Button key={format} variant={format === 'pdf' ? 'contained' : 'outlined'} startIcon={<Download />} disabled={Boolean(busy) || !preview} onClick={() => download(format)}>
                            {busy === format ? 'Preparing...' : `Download ${name}`}
                        </Button>
                    ))}
                </Box>
                <FormControlLabel sx={{ mt: 1 }} control={<Checkbox checked={ownPages} onChange={(e) => setOwnPages(e.target.checked)} />} label="PDF: start each room on a new page" />
                <Typography variant="body2" color="text.secondary">Items are grouped by room{audit ? '' : ', with Missing, Disposed and Deleted at the end'}. In the PDF every room has its own coloured heading. In Excel every room also has its own sheet, with links from the summary.</Typography>
            </Panel>
        </>
    );
}
