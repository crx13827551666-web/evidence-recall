import { mountApp } from './app.js';
import { createLocalClient } from './local-client.js';

const issueKey = new URLSearchParams(window.location.search).get('issue') ?? 'TEAM-12';

mountApp(
  document.getElementById('root'),
  createLocalClient({ storage: window.localStorage, issueKey }),
);
