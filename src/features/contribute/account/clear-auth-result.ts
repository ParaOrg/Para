// Takes an email link's answer out of the address as the feature first loads, before any module
// reads it (tab-motion.ts keeps the hash it opened on): the feature's index imports this first.
import { clearAuthResultFromAddress } from './auth-result-address';

clearAuthResultFromAddress();
