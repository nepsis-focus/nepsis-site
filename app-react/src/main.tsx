import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
/* Same stylesheets, same order as live index.html. */
import './css/theme.css';
import './css/pages/index.css';
import './css/pages/home-warm.css';
import './css/islands.css';
import './css/window-chrome.css';
import './css/site-dock.css';
import './css/coach-chat.css';
import './css/polish.css';
import './css/professional.css';
import './css/calm-sage.css';
import './css/i18n.css';
import './css/v11.css';
import './css/design-skills-preview.css';
import './react.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
);
