// What the browser needs from Netlify Identity. Rebuild account/identity.js
// with `npm run build:identity` after upgrading the package.
export { signup, login, logout, getUser, updateUser, oauthLogin, handleAuthCallback,
         acceptInvite, requestPasswordRecovery, getSettings } from '@netlify/identity';
