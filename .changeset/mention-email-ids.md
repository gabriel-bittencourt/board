---
'@vercel/board': patch
---

The inspector's message view shows a mention whose actor ID holds an email (`@[tailscale:user:ada@example.com+claude]`, `@[ada@example.com]`) by name, as the sidebar already did. GFM had been turning that email into a mailto first, so the stored `@[…]` stayed on the page.
