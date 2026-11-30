# Optaway — frontend prototype

Open `index.html` in a browser after extracting the entire folder. No installation or network connection is needed for the demo. For development you can also run `python3 -m http.server 8000` in this folder and open http://localhost:8000.

Start at Welcome → Connect your email → add an example email address (or choose demo inbox) → Connect & scan → View my footprint. Explore ASOS or Instagram, expand policy points, manage account preferences, and view Radar alerts.

Files: index.html (entry), styles.css (design), app.js (demo data, view functions and event handlers), assets (logo and UI icons), documentation (design, flow, backend contract). Brand marks are text/icon approximations. This standalone version reconstructs the chat prototype and adds onboarding; it is not an editable Figma export or a pixel-perfect extraction. All policy claims and alerts are hypothetical. No real email is accessed, no passwords are requested, no actual address is retained by app logic, and preferences reset on reload. External help links open only when clicked.

## For the teammate / Claude Code
Copy this folder into a separate directory in the existing project, then ask Claude Code to inspect it and the existing backend, preserve the UI and adapt the frontend to the existing stack. Do not overwrite existing code without review. See documentation/backend-integration.md. Keep API keys server-side and never submit real inbox contents to a general-purpose model by default.
