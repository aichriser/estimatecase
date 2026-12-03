export function requiresEmailVerification(configs: Record<string, string>) {
  return (
    configs.email_verification_enabled === 'true' &&
    Boolean(configs.resend_api_key)
  );
}
