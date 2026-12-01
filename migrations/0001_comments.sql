-- Comments on notes. One level of replies: a reply's parent is always a
-- top-level comment.
CREATE TABLE comments (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	-- The note's URL path, e.g. /2026/11/15/next-concept-modeling-ncm/
	path TEXT NOT NULL,
	parent_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
	name TEXT NOT NULL,
	body TEXT NOT NULL,
	-- published: visible. pending: held for review. hidden: removed by the author.
	status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending', 'hidden')),
	-- 1 when written from the admin page, so it shows as the author's reply.
	is_author INTEGER NOT NULL DEFAULT 0,
	-- A salted hash of the commenter's IP, only used for rate limiting.
	ip_hash TEXT,
	created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX comments_by_path ON comments (path, status, created_at);
CREATE INDEX comments_by_ip ON comments (ip_hash, created_at);
