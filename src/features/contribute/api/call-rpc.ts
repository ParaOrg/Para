import type { Database } from '@/shared/types/database.types';

import type { ContributeClient } from './contribute-client';

/** The database functions this page calls. A name not listed here does not compile. */
export type RpcName =
  | 'begin_claim'
  | 'delete_my_account'
  | 'delete_my_rides'
  | 'finish_claim'
  | 'get_my_stats'
  | 'get_my_uses'
  | 'get_profile'
  | 'give_consent'
  | 'save_contribution'
  | 'set_consent_choices'
  | 'set_profile'
  | 'withdraw_consent';

export type RpcArgs<TName extends RpcName> = Database['public']['Functions'][TName]['Args'];

/** The function answered. `data` is unchecked: each caller validates it with its own schema. */
export interface RpcAnswer {
  kind: 'answer';
  data: unknown;
}

/** The function did not answer, or refused. `isOffline` is no answer at all (HTTP status 0). */
export interface RpcFailure {
  kind: 'failure';
  isOffline: boolean;
  status: number;
  code: string;
  message: string;
}

export type RpcResult = RpcAnswer | RpcFailure;

interface RpcOptions {
  /** Calls the request off; then it fails as offline. */
  signal?: AbortSignal;
  /** Whose call it is (AccountSession); without it, whoever's session the phone holds as it goes. */
  accessToken?: string;
}

/**
 * Calls one database function. Never throws for a refusal or a lost connection: each caller sorts
 * the failure by its own rules.
 */
export async function callRpc<TName extends RpcName>(
  client: ContributeClient,
  name: TName,
  args?: RpcArgs<TName>,
  { signal, accessToken }: RpcOptions = {},
): Promise<RpcResult> {
  let asked = client.rpc(name, args);
  if (accessToken) asked = asked.setHeader('Authorization', `Bearer ${accessToken}`);
  if (signal) asked = asked.abortSignal(signal);
  const { data, error, status } = await asked;
  if (!error) return { kind: 'answer', data };
  return {
    kind: 'failure',
    isOffline: status === 0,
    status,
    code: error.code,
    message: error.message,
  };
}
