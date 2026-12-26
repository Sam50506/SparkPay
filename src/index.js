import React from 'react';
import ReactDOM from 'react-dom/client';
import Maintenance from './components/Maintenance';
import { MAINTENANCE } from './lib/maintenance';
import * as serviceWorkerRegistration from './serviceWorkerRegistration';

const root = ReactDOM.createRoot(document.getElementById('root'));
const show = page => root.render(<React.StrictMode>{page}</React.StrictMode>);

// While the site is closed, the app itself is loaded only for the administration.
// It decides by the address, so any change of the address starts the page again.
window.addEventListener('hashchange', () => { if (MAINTENANCE) window.location.reload(); });
if (MAINTENANCE && window.location.hash !== '#admin') show(<Maintenance/>);
else import('./App').then(({ default: App }) => show(<App/>));

serviceWorkerRegistration.register();
