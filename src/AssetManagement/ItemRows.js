// One row for each item when several of the same are added at once. The details they share
// are typed once in the form above; only what differs is typed, scanned or pasted here.
import React from 'react';
import { Box, Button, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';

const COLUMNS = [['AssetName', 'Name', 150], ['AssetTag', 'Asset ID', 130], ['SerialNumber', 'Serial number or IMEI', 170], ['MacAddress', 'MAC address', 150], ['BarCode', 'Barcode', 130]];
export const MOST = 200;
export const makeRows = (many, old = []) => Array.from({ length: many }, (x, i) => old[i] || {});

// 'OLG-009' becomes 'OLG-010', 'OLG-011' and so on
const countOn = (first, i) => {
    const [, start, number] = first.match(/^(.*?)(\d+)$/) || [];
    return number === undefined ? null : start + String(window.BigInt(number) + window.BigInt(i)).padStart(number.length, '0');
};

export const ItemRows = ({ rows, setRows, name, inDms, notify }) => {
    const fill = (field, make) => setRows((old) => old.map((row, i) => ({ ...row, [field]: make(row, i) })));
    const fillIDs = () => {
        const first = (rows[0].AssetTag || '').trim();
        if (countOn(first, 0) === null) notify('Type the first asset ID in row 1, ending in a number, such as OLG-201. Then press Fill down.', 'info');
        else fill('AssetTag', (row, i) => countOn(first, i));
    };
    const helpers = {
        AssetName: ['Number them', () => (name.trim() ? fill('AssetName', (row, i) => `${name.trim()} ${i + 1}`) : notify('Type the asset name at the top first.', 'info'))],
        AssetTag: ['Fill down', fillIDs],
        BarCode: ['Same as ID', () => fill('BarCode', (row) => row.AssetTag || '')],
    };
    // A list copied from Excel fills the rows below, and the columns next to it
    const paste = (event, index, column) => {
        const lines = event.clipboardData.getData('text').replace(/\r/g, '').replace(/\n+$/, '').split('\n').map((line) => line.split('\t'));
        if (lines.length < 2 && lines[0].length < 2) return;
        event.preventDefault();
        setRows((old) => old.map((row, i) => {
            const line = lines[i - index];
            if (!line) return row;
            return { ...row, ...Object.fromEntries(line.slice(0, COLUMNS.length - column).map((value, c) => [COLUMNS[column + c][0], value.trim()])) };
        }));
        if (lines.length > rows.length - index) notify(`Only the first ${rows.length - index} lines fitted. Change "How many?" to add more rows.`, 'info');
    };
    // Barcode scanners press Enter after each code: go to the next row instead of saving
    const enter = (event, index, field) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        event.currentTarget.closest('table').querySelector(`[data-cell="${index + 1}-${field}"]`)?.focus();
    };
    return (
        <Box>
            <Typography sx={{ fontWeight: 600, color: '#012970' }}>Each of the {rows.length} items</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Scan or type down a column (Enter goes to the next row), or paste a list from Excel. Anything left empty is filled in for you: the name above, a new asset ID{inDms ? ', and the asset ID as the barcode' : ''}.</Typography>
            <Box sx={{ maxHeight: 360, overflow: 'auto', border: '1px solid #e3e8f2', borderRadius: 1 }}>
                <Table size="small" stickyHeader sx={{ '& td, & th': { px: 0.75, py: 0.5 }, '& th': { bgcolor: '#f6f9ff', verticalAlign: 'top' } }}>
                    <TableHead>
                        <TableRow>
                            <TableCell>No.</TableCell>
                            {COLUMNS.map(([field, label, width]) => (
                                <TableCell key={field} sx={{ minWidth: width }}>
                                    <Box sx={{ fontWeight: 600, px: 0.5 }}>{label}</Box>
                                    <Box sx={{ display: 'flex', whiteSpace: 'nowrap' }}>
                                        {helpers[field] && <Button size="small" onClick={helpers[field][1]} sx={{ px: 0.5, minWidth: 0, textTransform: 'none' }}>{helpers[field][0]}</Button>}
                                        <Button size="small" color="inherit" onClick={() => fill(field, () => '')} aria-label={`Clear ${label}`} sx={{ px: 0.5, minWidth: 0, textTransform: 'none' }}>Clear</Button>
                                    </Box>
                                </TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map((row, i) => (
                            <TableRow key={i}>
                                <TableCell>{i + 1}</TableCell>
                                {COLUMNS.map(([field, label], c) => (
                                    <TableCell key={field}>
                                        <Box component="input" type="text" data-cell={`${i}-${field}`} aria-label={`${label}, item ${i + 1}`} autoComplete="off" value={row[field] || ''} placeholder={field === 'AssetName' ? name : ''}
                                            onChange={(e) => { const { value } = e.target; setRows((old) => old.map((r, n) => (n === i ? { ...r, [field]: value } : r))); }}
                                            onPaste={(e) => paste(e, i, c)} onKeyDown={(e) => enter(e, i, field)}
                                            sx={{ width: '100%', border: '1px solid #c4cad6', borderRadius: 1, px: 1, py: 0.75, font: 'inherit', '&:focus': { outline: '2px solid #1976d2', borderColor: 'transparent' } }} />
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Box>
        </Box>
    );
};
