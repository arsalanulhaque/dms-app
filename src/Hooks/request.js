import axios from 'axios';

const readSession = () => { try { return JSON.parse(localStorage.getItem('session')); } catch (err) { return null; } };
export const authHeaders = () => { const token = readSession()?.token; return token ? { Authorization: `Bearer ${token}` } : {}; };

// The sign-in ran out, or the password was changed somewhere else
export const NOTICE = 'signInNotice';
export const signInAgain = () => {
  const card = readSession()?.token && !readSession()?.assetToken;
  localStorage.removeItem('session');
  sessionStorage.setItem(NOTICE, 'You have been signed out. Please sign in again.');
  window.location.assign(card ? '/login' : '/admin');
};

// Returns the server's answer, or throws an error with the server's own message
const request = async (method, path, body) => {
  try {
    const { data } = await axios({ method, data: body, url: `${process.env.REACT_APP_API_URL}/${path}`, headers: { ...authHeaders(), 'Cache-Control': 'no-cache' } });
    if (data?.error) throw new Error(data.message);
    return data;
  } catch (err) {
    const failure = new Error(err.isAxiosError ? err.response?.data?.message || 'The server could not be reached. Please try again.' : err.message);
    failure.status = err.response?.status;
    if (failure.status === 401 && !path.startsWith('login')) signInAgain();
    throw failure;
  }
};

export default request;
