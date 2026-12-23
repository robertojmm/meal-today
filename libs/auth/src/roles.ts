import { adminAc, defaultStatements } from 'better-auth/plugins/organization/access';

import { accessControl } from './statements';

const user = accessControl.newRole({
  ...defaultStatements,
});

const admin = accessControl.newRole({
  ...user.statements,
  ...adminAc.statements,
});

export const roles = { user, admin };
