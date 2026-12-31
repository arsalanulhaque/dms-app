// What is kept about the signed-in person, made from the server's answer to a sign-in
export const makeSession = (answer) => {
  const [user] = answer.data;
  return {
    message: answer.message, data: answer.data, error: answer.error, token: answer.token,
    isAdmin: user?.IsAdmin === 1, isAppDeveloper: user?.PreviligeName === 'AppDeveloper',
    schoolID: user?.SchoolID, schoolName: user?.SchoolName, userID: user?.UserID, emailID: user?.EmailID, previligeID: user?.PreviligeID, supervisorEmailID: user?.SupervisorEmailID,
    assetToken: answer.assetToken, // only after an email sign-in; opens the Asset Management pages
    logo: answer.logo, bookingOnly: Boolean(answer.bookingOnly),
  };
};
export const readSession = () => { try { return JSON.parse(localStorage.getItem('session')); } catch (err) { return null; } };
// After the school's own logo was changed
export const keepLogo = (schoolID, logo) => {
  const session = readSession();
  if (session?.schoolID !== Number(schoolID)) return;
  localStorage.setItem('session', JSON.stringify({ ...session, logo }));
  window.dispatchEvent(new Event('schoolLogo'));
};
