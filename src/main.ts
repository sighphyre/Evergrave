import './style.css';
import { welcome } from './welcome';
const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing app root');
app.innerHTML = `<section class="welcome"><div class="sigil" aria-hidden="true">✦</div><p class="eyebrow">A NECROMANTIC INCREMENTAL GAME</p><h1>${welcome.title}</h1><p class="subtitle">${welcome.subtitle}</p><p class="description">${welcome.description}</p><hr><p class="status">${welcome.status}</p></section>`;
