import { betterAuth, BetterAuthOptions } from 'better-auth';

import { envConfigs } from '@/config';
import { getAllConfigs } from '@/shared/models/config';

import { getAuthOptions } from './config';

// get auth instance in server side
async function createAuth() {
  // get configs from db and env
  const configs = await getAllConfigs();

  const authOptions = await getAuthOptions(configs);

  return betterAuth(authOptions as BetterAuthOptions);
}

let localAuth: ReturnType<typeof createAuth> | undefined;

export async function getAuth() {
  if (envConfigs.database_url) return createAuth();

  // The in-memory adapter belongs to the instance, not to an individual request.
  localAuth ??= createAuth().catch((error) => {
    localAuth = undefined;
    throw error;
  });
  return localAuth;
}
