# Tanfeeth AI — landing page

Static landing page for **tanfeeth.ai**: Tanfeeth AI, the AI built for Saudi government
procurement and contracts. Standalone project — no build step, no dependencies.

- `index.html`, `styles.css`, `main.js`, `favicon.svg` — the whole site (Arabic, RTL).
- Preview: `python3 -m http.server 4100` in this folder, then open http://localhost:4100
- Container: `docker build -t tanfeeth-ai-web . && docker run -p 4100:80 tanfeeth-ai-web`

The contact form opens the visitor's mail app (`mailto:info@tanfeeth.io`); nothing is posted.
The annotated sheet in the hero is an illustrative example, labelled as such on the page.
