import type { UserRole } from '@playpeak/shared';

export interface Identity {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}
