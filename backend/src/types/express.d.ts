import { UserRole } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  sessionId: string;
  role: UserRole;
  satkerCode: string;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}
