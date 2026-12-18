/** The only place that knows the sign-in library's addresses (docs/ARCHITECTURE.md section 5, docs/API.md section 2). */
export const AUTH_PATHS = {
  signUp: '/api/auth/sign-up/email',
  signIn: '/api/auth/sign-in/email',
  signOut: '/api/auth/sign-out',
  session: '/api/auth/get-session',
  updateName: '/api/auth/update-user',
  changePassword: '/api/auth/change-password',
} as const;

export const SESSION_CHANGED = 'pp:session-changed';
