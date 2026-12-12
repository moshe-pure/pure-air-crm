// Microsoft 365 sign-in for the pure-air-projects tenant (same app registration as before).
import { PublicClientApplication } from '@azure/msal-browser';

const TENANT = '2057ccaf-d08f-4cd9-9f95-6bc40ff75a01';
const CLIENT = '02482120-67bf-4043-adf5-39d8bb8bacb7';
const SCOPES = ['User.Read'];

const msal = new PublicClientApplication({
  auth: { clientId: CLIENT, authority: `https://login.microsoftonline.com/${TENANT}`, redirectUri: window.location.origin },
  cache: { cacheLocation: 'localStorage' },
});

let account = null;

export async function signIn() {
  await msal.initialize();
  const r = await msal.handleRedirectPromise();
  if (r?.account) account = r.account;
  if (!account) account = msal.getAllAccounts()[0] ?? null;
  if (!account) {
    try {
      account = (await msal.ssoSilent({ scopes: SCOPES, domainHint: 'organizations' })).account;
    } catch {
      await msal.loginRedirect({ scopes: SCOPES });
      return new Promise(() => {});
    }
  }
  return account;
}

export async function idToken() {
  let t = await msal.acquireTokenSilent({ scopes: SCOPES, account });
  const exp = t.idTokenClaims?.exp || 0;
  if (exp * 1000 - Date.now() < 5 * 60 * 1000) t = await msal.acquireTokenSilent({ scopes: SCOPES, account, forceRefresh: true });
  return t.idToken;
}

export const currentUser = () => account;
export const signOut = () => msal.logoutRedirect({ account });

// Microsoft Graph (Outlook + OneDrive/SharePoint) for the client portal: send mail as the signed-in user,
// save approved reports to the company file library and convert them to PDF.
export const GRAPH_SCOPES = ['Mail.Send', 'Files.ReadWrite.All', 'Sites.ReadWrite.All'];
export async function graphToken(interactive = false) {
  try { return (await msal.acquireTokenSilent({ scopes: GRAPH_SCOPES, account })).accessToken; }
  catch (e) {
    if (!interactive) throw new Error('נדרש חיבור חד-פעמי למיקרוסופט (מסך פורטל לקוח)');
    return (await msal.acquireTokenPopup({ scopes: GRAPH_SCOPES, account })).accessToken;
  }
}
