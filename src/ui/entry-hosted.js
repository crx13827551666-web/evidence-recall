import { mountApp, showStartupError } from './app.js';
import { createHostedClient } from './hosted-client.js';

async function start() {
  const root = document.getElementById('root');
  let bridge;
  try {
    // Loaded here because the bridge may throw on import when Jira is absent.
    bridge = await import('@forge/bridge');
  } catch (error) {
    console.error(error);
    showStartupError(root, 'This build runs only inside a Jira issue.');
    return;
  }
  mountApp(root, createHostedClient(bridge));
}

start();
