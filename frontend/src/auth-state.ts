export interface AuthCallbackState {
  recovery: { accessToken: string; refreshToken: string | null } | null;
  emailSignIn: { accessToken: string; refreshToken: string | null } | null;
  signup?: { accessToken: string; refreshToken: string | null };
  error: string | null;
  shouldCleanUrl: boolean;
}

export function readAuthCallback(hash: string): AuthCallbackState {
  const parameters = new URLSearchParams(hash.replace(/^#/, ''));
  const hasError = parameters.has('error') || parameters.has('error_code');
  const accessToken = hasError ? null : parameters.get('access_token');
  const isRecovery = parameters.get('type') === 'recovery' && Boolean(accessToken);
  const isEmailSignIn = parameters.get('type') === 'magiclink' && Boolean(accessToken);
  const isSignup = parameters.get('type') === 'signup' && Boolean(accessToken);

  return {
    recovery: isRecovery ? { accessToken: accessToken!, refreshToken: parameters.get('refresh_token') } : null,
    emailSignIn: isEmailSignIn ? { accessToken: accessToken!, refreshToken: parameters.get('refresh_token') } : null,
    ...(isSignup ? { signup: { accessToken: accessToken!, refreshToken: parameters.get('refresh_token') } } : {}),
    error: hasError
      ? parameters.get('error_code') === 'otp_expired' ? 'O link expirou ou já foi usado.' : 'Não foi possível validar o link.'
      : null,
    shouldCleanUrl: Boolean(accessToken) || parameters.has('refresh_token') || hasError,
  };
}
