// Choosing, showing and removing a school's logo
import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Typography } from '@mui/material';
import { DeleteOutline, Upload } from '@mui/icons-material';
import request from '../Hooks/request';
import { keepLogo } from '../Context/session';

// Any picture becomes a small PNG, without the empty edge around it
const makeSmall = async (file) => {
  if (file.size > 15 * 1024 * 1024) throw new Error('That picture is larger than 15 MB. Choose a smaller one.');
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    await new Promise((done, fail) => { image.onload = done; image.onerror = fail; image.src = url; });
    const draw = (width, height, from) => {
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width, height });
      const pen = canvas.getContext('2d', { willReadFrequently: true });
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(...from, 0, 0, width, height);
      return [canvas, pen];
    };
    const wide = image.naturalWidth || 400;
    const high = image.naturalHeight || 400;
    const shrink = Math.min(1, 1200 / Math.max(wide, high));
    const [w, h] = [Math.max(1, Math.round(wide * shrink)), Math.max(1, Math.round(high * shrink))];
    const [canvas, pen] = draw(w, h, [image]);
    const { data } = pen.getImageData(0, 0, w, h);
    const box = { left: w, top: h, right: 0, bottom: 0 };
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        if (data[i + 3] < 12 || (data[i] > 248 && data[i + 1] > 248 && data[i + 2] > 248)) continue;
        if (x < box.left) box.left = x;
        if (x > box.right) box.right = x;
        if (y < box.top) box.top = y;
        if (y > box.bottom) box.bottom = y;
      }
    }
    if (box.right <= box.left || box.bottom <= box.top) return canvas.toDataURL('image/png');
    const [cw, ch] = [box.right - box.left + 1, box.bottom - box.top + 1];
    const fit = Math.min(1, 480 / cw, 240 / ch);
    return draw(Math.max(1, Math.round(cw * fit)), Math.max(1, Math.round(ch * fit)), [canvas, box.left, box.top, cw, ch])[0].toDataURL('image/png');
  } catch (err) {
    throw err.message ? err : new Error('That file is not a picture. Choose a PNG or JPG.');
  } finally { URL.revokeObjectURL(url); }
};

// Saves straight away, so it also works inside another form. A school that is still being added
// has no schoolID: then onChange gets the picture, and saveLogo stores it once the school is there.
export const saveLogo = (schoolID, logo) => request('put', `school/${schoolID}/logo`, { logo });
const SchoolLogo = ({ schoolID, onChange }) => {
  const [logo, setLogo] = useState(null);
  const [busy, setBusy] = useState(Boolean(schoolID));
  const [error, setError] = useState('');
  useEffect(() => {
    if (!schoolID) return undefined;
    let current = true;
    setBusy(true);
    request('get', `school/${schoolID}/logo`).then(({ data }) => current && setLogo(data)).catch((err) => current && setError(err.message)).finally(() => current && setBusy(false));
    return () => { current = false; };
  }, [schoolID]);
  const save = async (work) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await work();
      setLogo(data);
      if (schoolID) keepLogo(schoolID, data);
      onChange?.(data);
    } catch (err) { setError(err.message); }
    setBusy(false);
  };
  const choose = (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (file) save(async () => { const small = await makeSmall(file); return schoolID ? saveLogo(schoolID, small) : { data: small }; });
  };
  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
        <Box sx={{ width: 200, height: 100, display: 'grid', placeItems: 'center', border: '1px solid #d5ddec', borderRadius: 2, bgcolor: '#fff', p: 1 }}>
          {logo ? <img src={logo} alt="School logo" style={{ maxWidth: '100%', maxHeight: 82, objectFit: 'contain' }} /> : <Typography variant="body2" color="text.secondary">No logo yet</Typography>}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button component="label" variant="outlined" startIcon={<Upload />} disabled={busy}>
            {logo ? 'Change logo' : 'Upload logo'}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={choose} />
          </Button>
          {logo && <Button color="error" startIcon={<DeleteOutline />} disabled={busy} onClick={() => save(async () => (schoolID ? request('delete', `school/${schoolID}/logo`) : { data: null }))}>Remove</Button>}
        </Box>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>PNG or JPG. Everyone in this school sees it after signing in, and it is printed on PDF reports.</Typography>
    </Box>
  );
};

export default SchoolLogo;
