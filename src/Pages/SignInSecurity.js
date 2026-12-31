// Each person's own authenticator app and, for people who manage users, who has to use one
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, MenuItem, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { Security } from '@mui/icons-material';
import Header from '../Components/Header';
import BackButton from '../Components/BackButton';
import Sidebar from '../Components/Sidebar';
import { AuthenticatorSetup, BackupCodes } from '../Components/Authenticator';
import { FormDialog, Panel } from '../AssetManagement/shared';
import request from '../Hooks/request';

const RULES = [
  ['Optional', 'Nobody', 'Everyone can still choose to use one.'],
  ['Admins', 'Admin', 'Admins set one up the next time they sign in with their email.'],
  ['Everyone', 'Everyone', 'Everyone sets one up the next time they sign in with their email.'],
];

// Turning it off and making new backup codes both ask for the password again
const PasswordDialog = ({ open, title, text, button, danger, onClose, onSave }) => {
  const [password, setPassword] = useState('');
  useEffect(() => { if (open) setPassword(''); }, [open]);
  return (
    <FormDialog open={open} title={title} onClose={onClose} onSave={() => onSave(password)} saveLabel={button} danger={danger}>
      <Typography>{text}</Typography>
      <TextField size="small" type="password" label="Your password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus inputProps={{ autoComplete: 'current-password' }} />
    </FormDialog>
  );
};

const Mine = ({ mine, reload }) => {
  const [setup, setSetup] = useState(null);
  const [codes, setCodes] = useState(null);
  const [dialog, setDialog] = useState('');
  const [error, setError] = useState('');
  const start = () => request('post', 'account/authenticator').then(({ data }) => { setError(''); setSetup(data); }).catch((err) => setError(err.message));
  const confirm = async (code) => {
    const { data } = await request('post', 'account/authenticator/confirm', { code });
    setSetup(null);
    setCodes(data.backupCodes);
    reload();
  };
  const secured = async (path, password) => {
    const { data } = await request('post', `account/authenticator/${path}`, { password });
    setDialog('');
    setCodes(data?.backupCodes || null);
    reload();
  };
  if (codes) return <Panel title="Your authenticator app"><BackupCodes codes={codes} onDone={() => setCodes(null)} /></Panel>;
  return (
    <Panel title="Your authenticator app">
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', mb: 1.5 }}>
        <Security sx={{ fontSize: 36, color: mine.on ? '#2e7d32' : '#8a94a6' }} />
        <Box>
          <Chip size="small" color={mine.on ? 'success' : 'default'} label={mine.on ? 'On' : 'Off'} />
          <Typography sx={{ mt: 0.5 }}>{mine.on ? 'After your email and password, you type a code from the app on your phone.' : 'Add a second step to your sign-in: a code from an app on your phone. Then a stolen password is not enough to get in.'}</Typography>
        </Box>
      </Box>
      {!mine.on && !setup && (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" onClick={start}>Set up</Button>
          {mine.required && mine.canManage && <Button color="error" onClick={() => setDialog('off')}>Turn off for me</Button>}
        </Box>
      )}
      {setup && (
        <Box sx={{ maxWidth: 460, mt: 2 }}>
          <AuthenticatorSetup {...setup} onCode={confirm} />
          <Button onClick={() => setSetup(null)}>Cancel</Button>
        </Box>
      )}
      {mine.on && (
        <>
          <Typography color="text.secondary" sx={{ mb: 1.5 }}>{mine.backupLeft} unused backup {mine.backupLeft === 1 ? 'code' : 'codes'} left, for when you do not have your phone.</Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button variant="outlined" onClick={() => setDialog('codes')}>Get new backup codes</Button>
            {(!mine.required || mine.canManage) && <Button color="error" onClick={() => setDialog('off')}>Turn off</Button>}
          </Box>
          {mine.required && !mine.canManage && <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>Your school asks for this. New phone, or do you want it off? Ask an admin.</Typography>}
        </>
      )}
      <PasswordDialog open={dialog === 'codes'} title="Get new backup codes" text="Your old backup codes stop working." button="Get new codes" onClose={() => setDialog('')} onSave={(password) => secured('codes', password)} />
      <PasswordDialog open={dialog === 'off'} title="Turn off the authenticator app?" text={`Anyone who knows your password can then sign in as you.${mine.required ? ' Your school\'s rule no longer counts for you, until you set up an app again.' : ''}`} button="Turn off" danger onClose={() => setDialog('')} onSave={(password) => secured('off', password)} />
    </Panel>
  );
};

const School = ({ mine, reload }) => {
  const [schools, setSchools] = useState([]);
  const [schoolID, setSchoolID] = useState(mine.schoolID);
  const [found, setFound] = useState(null);
  const [error, setError] = useState('');
  const [person, setPerson] = useState(null); // whose app is being reset
  const [off, setOff] = useState(null); // who is being turned off
  const load = useCallback(() => request('get', `account/people?school=${schoolID}`).then(({ data }) => { setError(''); setFound(data); }).catch((err) => setError(err.message)), [schoolID]);
  useEffect(() => { load(); }, [load, mine.on, mine.required]);
  useEffect(() => { if (mine.isSuperAdmin) request('get', 'school').then(({ data }) => setSchools(data)).catch(() => {}); }, [mine.isSuperAdmin]);
  const setRule = (rule) => request('put', `account/rule?school=${schoolID}`, { rule }).then(() => { load(); reload(); }).catch((err) => setError(err.message));
  const reset = async () => {
    await request('post', `account/reset?school=${schoolID}`, { UserID: person.UserID });
    setPerson(null);
    load();
  };
  const turn = (who, on) => request('put', `account/person?school=${schoolID}`, { UserID: who.UserID, on }).then(load);
  const turnOff = async () => { await turn(off, false); setOff(null); };
  const asked = (p) => found.rule === 'Everyone' || (found.rule === 'Admins' && p.IsAdmin === 1);
  const rule = RULES.find(([key]) => key === found?.rule);
  // One button per person: green is on, grey is off. Your own is at the top of the page.
  const status = (p) => {
    const counts = Boolean(p.HasApp) || (asked(p) && !p.IsOff);
    const note = !p.HasApp && <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>Not set up yet</Typography>;
    if (!counts && !asked(p)) return <Typography component="span" variant="body2" color="text.secondary">Not set up</Typography>;
    const press = p.EmailID === mine.email ? {} : {
      onClick: () => (counts ? setOff(p) : turn(p, true).catch((err) => setError(err.message))),
      title: `Click to turn ${counts ? 'off' : 'on'}`,
      'aria-label': `Authenticator app for ${p.Name}: ${counts ? 'on' : 'off'}. Click to turn ${counts ? 'off' : 'on'}`,
    };
    return <><Chip size="small" color={counts ? 'success' : 'default'} label={counts ? 'On' : 'Off'} sx={{ minWidth: 48 }} {...press} />{counts && note}</>;
  };
  return (
    <Panel title="Your school" action={schools.length > 1 && (
      <TextField select size="small" label="School" value={schoolID} onChange={(e) => setSchoolID(e.target.value)} sx={{ width: 260 }}>
        {schools.map((s) => <MenuItem key={s.SchoolID} value={s.SchoolID}>{s.SchoolName}</MenuItem>)}
      </TextField>
    )}>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {found && (
        <>
          <TextField select size="small" label="Who has to use an authenticator app?" value={found.rule} onChange={(e) => setRule(e.target.value)} helperText={rule[2]} sx={{ width: '100%', maxWidth: 420, mb: 2 }}>
            {RULES.map(([key, name]) => <MenuItem key={key} value={key}>{name}</MenuItem>)}
          </TextField>
          <Alert severity="info" sx={{ mb: 2 }}>Scanning a card never asks for a code, so booking stays quick. For people with an app who can change things, a card then only opens the booking pages.</Alert>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Role</TableCell><TableCell>Authenticator app</TableCell><TableCell /></TableRow></TableHead>
              <TableBody>
                {found.people.map((p) => (
                  <TableRow key={p.UserID}>
                    <TableCell>{p.Name}</TableCell><TableCell>{p.EmailID}</TableCell><TableCell>{p.Role}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{status(p)}</TableCell>
                    <TableCell align="right">{p.EmailID !== mine.email && Boolean(p.HasApp) && <Button size="small" onClick={() => setPerson(p)}>Reset</Button>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </>
      )}
      <FormDialog open={Boolean(person)} title={`Reset the app of ${person?.Name}?`} onClose={() => setPerson(null)} onSave={reset} saveLabel="Reset">
        <Typography>For someone with a new or lost phone. Make sure it is really them who asked. They sign in with only their password until they set up an app again.</Typography>
      </FormDialog>
      <FormDialog open={Boolean(off)} title={`Turn off the app for ${off?.Name}?`} onClose={() => setOff(null)} onSave={turnOff} saveLabel="Turn off" danger>
        <Typography>They sign in with only their password, even when your school's rule asks for a code. Everyone else stays as they are. You can turn it on again here.</Typography>
      </FormDialog>
    </Panel>
  );
};

export default function SignInSecurity() {
  const [mine, setMine] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => request('get', 'account/security').then(({ data }) => setMine(data)).catch((err) => setError(err.message)), []);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <Header />
      <Sidebar />
      <main id="main" className="main">
        <Box className="pagetitle d-flex align-items-center" sx={{ '@media (max-width: 768px)': { pl: 4 } }}>{/* room for the menu button on phones */}<BackButton /><h1>Sign-in security</h1></Box>
        <Box sx={{ maxWidth: 900 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {!mine && !error && <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress aria-label="Loading" /></Box>}
          {mine && <Mine mine={mine} reload={load} />}
          {mine?.canManage && <School mine={mine} reload={load} />}
        </Box>
      </main>
    </>
  );
}
