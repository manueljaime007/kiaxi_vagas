export interface UserResourceData {
  id: string;
  name: string;
  email: string;
  status: string;
  email_verified_at: Date | null;
  last_login_at: Date | null;
  created_at: Date;
}

export class UserResource {
  static from(user: UserResourceData) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      status: user.status,
      email_verified_at: user.email_verified_at,
      last_login_at: user.last_login_at,
      created_at: user.created_at,
    };
  }
}
