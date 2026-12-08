# Marginalia (GitHub Pages version)

An AI annotator for close reading, running entirely in the browser. Paste a passage and get short margin notes. Each note picks an exact quote from your text and links a **concrete** detail to the **abstract** idea it points to, tagged **Character + Plot**, **Authorial Choice**, or **Theme**. You also get a short end note.

There is no server. Each visitor pastes their own [Anthropic API key](https://console.anthropic.com/), and the page calls the API directly from their browser.

## Publish on GitHub Pages

1. Create a new GitHub repo and push these files to it (they should sit at the repo root).
2. In the repo, go to **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then save.
4. After a minute, your site is live at `https://<your-username>.github.io/<repo-name>/`. Share that link.

## Important: keys and cost

- **Never put your own API key in this code.** Everything in a GitHub Pages site is public, so anyone could read it and spend your credits.
- Visitors enter their own key. It is sent only to `api.anthropic.com`. If they tick "Remember my key", it is saved in that browser's local storage on their device. Tell them not to tick it on shared computers.
- Each visitor pays for their own usage.
- Want students to use it without keys of their own? Host the server version instead (Render has a free tier), or put your key behind a small proxy such as a Cloudflare Worker.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page |
| `style.css` | Styles |
| `app.js` | Calls the API, matches quotes to your text, draws the notes |
| `prompt.js` | The annotation guidelines. Edit this to change the style, length, or categories |

You can also open `index.html` directly in a browser to try it locally.

## License

MIT
