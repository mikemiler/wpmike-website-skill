// Opens addresses in the user's browser and folders in the Finder. In tests nothing is opened.
import { spawn } from 'node:child_process';

function start(target) {
  if (process.env.WPMIKE_NO_BROWSER) return false;
  const [command, ...args] = process.platform === 'darwin' ? ['open', target] : process.platform === 'win32' ? ['explorer.exe', target] : ['xdg-open', target];
  spawn(command, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  return true;
}
export const openInBrowser = (url) => /^https?:\/\//.test(url) && start(url);
export const showFolder = start;
