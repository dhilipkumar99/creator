import '@fontsource/cinzel/500.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './styles.css';
import './print.css';
import { App } from './ui/app';

const app = new App();
app.start();
if (import.meta.env.DEV) (window as unknown as { app: App }).app = app;
