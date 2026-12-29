// The browser comes here after the sign-in. The dashboard may be open in another window and goes on by itself.
import { connectedTexts, setLanguage } from './strings.js';
setLanguage(navigator.language.startsWith('de') ? 'de' : 'en');
const [title, text, link] = connectedTexts(location.hash !== '#no');
Object.entries({ title, text, link }).forEach(([id, value]) => { document.getElementById(id).textContent = value; });
