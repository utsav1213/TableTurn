/**
 * Prints a login token for testing on your own computer until the login API exists.
 * It lasts 15 minutes, like a real one.
 *
 *   npm run dev:token            the Curry screen at HSR
 *   npm run dev:token -- admin   an Administrator, for the menu page
 */
import 'dotenv/config';
import { signAccessToken } from '../lib/auth';

if (process.env.NODE_ENV === 'production') {
  throw new Error('This script is only for local testing');
}

const organizationId = 'bowlful-org-id';

console.log(
  process.argv[2] === 'admin'
    ? signAccessToken({
        userId: 'dev-admin', organizationId, role: 'ADMINISTRATOR', allOutlets: true, outletId: null, station: null,
      })
    : signAccessToken({
        userId: 'dev-curry-hsr', organizationId, role: 'STATION', allOutlets: false, outletId: 'hsr-outlet-id', station: 'CURRY',
      })
);
