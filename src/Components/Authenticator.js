// Setting up an authenticator app, and the backup codes. Used while signing in and on the
// Sign-in security page.
import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Alert, Box, Button, TextField, Typography } from '@mui/material';
import { ContentCopy, Download } from '@mui/icons-material';

// onCode gets what was typed and throws an error when the code is wrong
export const CodeForm = ({ onCode, label = '6-digit code', button = 'Continue', backup }) => {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try { await onCode(code); } catch (err) { setError(err.message); setCode(''); setBusy(false); }
  };
  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 1.5 }}>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField label={label} value={code} onChange={(e) => setCode(e.target.value)} autoFocus fullWidth
        inputProps={{ autoComplete: 'one-time-code', inputMode: backup ? 'text' : 'numeric', maxLength: 12, style: { fontSize: '1.4rem', letterSpacing: '0.15em' } }} />
      <Button type="submit" variant="contained" size="large" disabled={busy || code.trim().length < 6}>{busy ? 'Checking...' : button}</Button>
    </Box>
  );
};

const Step = ({ n, title, children }) => (
  <Box component="li" sx={{ display: 'grid', gridTemplateColumns: '28px 1fr', gap: 1.25, mb: 2.5 }}>
    <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: '#1976d2', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 600 }}>{n}</Box>
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontWeight: 600, color: '#012970', lineHeight: '28px' }}>{title}</Typography>
      {children}
    </Box>
  </Box>
);
export const AuthenticatorSetup = ({ secret, uri, onCode }) => (
  <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0 }}>
    <Step n={1} title="Get the app on your phone">
      <Typography variant="body2" color="text.secondary">Install Google Authenticator or Microsoft Authenticator from your phone's app store. Skip this if you have one already.</Typography>
    </Step>
    <Step n={2} title="Scan this code with the app">
      <Typography variant="body2" color="text.secondary">In the app, press the plus sign and choose to scan a QR code. In Microsoft Authenticator, choose "Other account".</Typography>
      <Box sx={{ my: 1.5, p: 1.5, display: 'inline-block', border: '1px solid #d5ddec', borderRadius: 2, bgcolor: '#fff', lineHeight: 0 }}><QRCodeSVG value={uri} size={176} title="Code to scan with your authenticator app" /></Box>
      <Typography variant="body2" color="text.secondary">Cannot scan it? Type this key into the app instead:</Typography>
      <Typography component="code" sx={{ fontFamily: 'monospace', color: '#012970', overflowWrap: 'anywhere' }}>{secret.match(/.{1,4}/g).join(' ')}</Typography>
    </Step>
    <Step n={3} title="Type the code that the app shows">
      <Box sx={{ mt: 1 }}><CodeForm onCode={onCode} button="Turn on" /></Box>
    </Step>
  </Box>
);

export const BackupCodes = ({ codes, onDone, button = 'I have saved them' }) => {
  const [copied, setCopied] = useState(false);
  const all = codes.join('\n');
  const copy = () => navigator.clipboard?.writeText(all).then(() => setCopied(true)).catch(() => {});
  const download = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([`Backup codes for the Device Management System\r\nEach code works once.\r\n\r\n${codes.join('\r\n')}\r\n`], { type: 'text/plain' }));
    link.download = 'DMS backup codes.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  };
  return (
    <Box>
      <Typography sx={{ fontWeight: 600, color: '#012970', mb: 0.5 }}>Save your backup codes</Typography>
      <Typography variant="body2" color="text.secondary">If you lose your phone, use one of these instead of the app. Each code works once. They are not shown again.</Typography>
      <Box sx={{ my: 1.5, p: 1.5, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0.5, border: '1px solid #d5ddec', borderRadius: 2, bgcolor: '#f6f9ff', fontFamily: 'monospace', fontSize: '1.05rem', maxWidth: 320 }}>
        {codes.map((c) => <span key={c}>{c}</span>)}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button variant="contained" onClick={onDone}>{button}</Button>
        <Button startIcon={<Download />} onClick={download}>Download</Button>
        <Button startIcon={<ContentCopy />} onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
      </Box>
    </Box>
  );
};
