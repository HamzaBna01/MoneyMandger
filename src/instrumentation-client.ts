// Capture the browser's one-use install event even when it arrives before React
// hydrates or while the user is still signing in.
import { listenForInstall } from "./lib/app-install";

listenForInstall();
