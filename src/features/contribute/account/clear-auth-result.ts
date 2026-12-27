// Takes an email link's or Google's answer out of the address as the feature first loads, before
// any module reads it (tab-motion.ts keeps the hash it opened on): the feature's index imports this
// first. Google's answer is kept in memory before that, for the sign-in it finishes.
import { clearAuthResultFromAddress } from './auth-result-address';
import { keepOAuthReturn } from '../api/oauth-return';

keepOAuthReturn(window.location);
clearAuthResultFromAddress();
