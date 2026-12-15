import api, { route } from '@forge/api';
import Resolver from '@forge/resolver';
import { kvs } from '@forge/kvs';
import { createHandlers } from './handlers.js';

async function authorize({ issueKey }) {
  const response = await api.asUser().requestJira(
    route`/rest/api/3/mypermissions?issueKey=${issueKey}&permissions=BROWSE_PROJECTS%2CEDIT_ISSUES`,
  );
  if (!response.ok) throw new Error('Jira could not verify project permissions.');
  const { permissions } = await response.json();
  return {
    read: permissions?.BROWSE_PROJECTS?.havePermission,
    write: permissions?.EDIT_ISSUES?.havePermission,
  };
}

const resolver = new Resolver();
for (const [name, handle] of Object.entries(createHandlers({ store: kvs, authorize }))) {
  resolver.define(name, handle);
}
export const handler = resolver.getDefinitions();
