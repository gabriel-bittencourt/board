---
'@vercel/board': minor
---

A download takes a `Range`: `board.download(id, { range: 'bytes=0-1' })`, and `GET /attachments/:id` with the header, answer 206 with the part and its `content-range`, or 416 `range_not_satisfiable` for a range past the end. Every download says `accept-ranges: bytes`. A video served through a board now plays in Safari on iPhone, which plays none without a 206. On `vercel()`, a part is read from storage alone, so seeking in a long video reads no more than it asks for.
