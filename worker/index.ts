/**
 * The site's Worker. Pages and files are served straight from dist/ by
 * Cloudflare; only /api/* reaches this code (see run_worker_first in
 * wrangler.jsonc). The API stores comments in D1 and checks new ones with
 * Turnstile.
 *
 *   GET    /api/comments?path=/2026/11/15/slug/   published comments on a note
 *   POST   /api/comments                          leave a comment
 *   GET    /api/admin/comments?status=            all comments, newest first
 *   POST   /api/admin/comments                    reply as the author
 *   PATCH  /api/admin/comments/:id                publish, hold or hide one
 *   DELETE /api/admin/comments/:id                delete one (and its replies)
 *
 * Admin calls need "Authorization: Bearer <ADMIN_TOKEN>".
 */

interface Env {
	ASSETS: Fetcher;
	DB: D1Database;
	TURNSTILE_SECRET: string;
	ADMIN_TOKEN?: string;
	AUTHOR_NAME: string;
}

type Status = 'published' | 'pending' | 'hidden';
const STATUSES: Status[] = ['published', 'pending', 'hidden'];

interface Row {
	id: number;
	path: string;
	parent_id: number | null;
	name: string;
	body: string;
	status: Status;
	is_author: number;
	created_at: string;
}

const LIMITS = {
	name: 60,
	body: 5000,
	/** Comments allowed from one IP address per window. */
	perWindow: 5,
	windowMinutes: 10,
	/** More links than this and the comment waits for review. */
	links: 2,
};

class HttpError extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message);
	}
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
		try {
			return await route(request, env, url);
		} catch (e) {
			if (e instanceof HttpError) return json({ error: e.message }, e.status);
			console.error(e);
			return json({ error: 'Something went wrong. Please try again.' }, 500);
		}
	},
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env, url: URL): Promise<Response> {
	const { pathname } = url;
	const method = request.method;

	if (pathname === '/api/comments') {
		if (method === 'GET') return listPublished(env, url);
		if (method === 'POST') return create(request, env, url);
	}

	if (pathname === '/api/admin/comments' || pathname.startsWith('/api/admin/comments/')) {
		await requireAdmin(request, env);
		const id = Number(pathname.split('/')[4]);
		if (pathname === '/api/admin/comments') {
			if (method === 'GET') return listAll(env, url);
			if (method === 'POST') return authorReply(request, env, url);
		} else if (Number.isInteger(id) && id > 0) {
			if (method === 'PATCH') return setStatus(request, env, id);
			if (method === 'DELETE') return remove(env, id);
		}
	}

	throw new HttpError(404, 'Not found.');
}

// ---- Public -------------------------------------------------------------

async function listPublished(env: Env, url: URL) {
	const path = cleanPath(url.searchParams.get('path'));
	const { results } = await env.DB.prepare(
		`SELECT id, parent_id, name, body, is_author, created_at FROM comments
		 WHERE path = ? AND status = 'published' ORDER BY created_at, id`,
	)
		.bind(path)
		.all<Row>();
	// A reply whose parent is hidden would float alone; leave it out too.
	const ids = new Set(results.map((r) => r.id));
	const visible = results.filter((r) => r.parent_id === null || ids.has(r.parent_id));
	return json({ comments: visible.map(toPublic) }, 200, { 'Cache-Control': 'no-store' });
}

async function create(request: Request, env: Env, url: URL) {
	sameOrigin(request, url);
	const input = await readJson(request);

	const path = cleanPath(input.path);
	const name = text(input.name, 'Your name', LIMITS.name, 1);
	const body = text(input.body, 'Your comment', LIMITS.body, 2);
	const website = typeof input.website === 'string' ? input.website : '';

	// A field people can't see; bots fill it in. Pretend it worked.
	if (website.trim()) return json({ status: 'published' }, 201);

	const ip = request.headers.get('CF-Connecting-IP') ?? '';
	await verifyTurnstile(env, input.token, ip);

	if (!(await noteExists(env, url, path))) throw new HttpError(400, 'That note doesn’t exist.');

	const ipHash = await sha256(`${env.TURNSTILE_SECRET}:${ip}`);
	const recent = await env.DB.prepare(
		`SELECT COUNT(*) AS n FROM comments
		 WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', ?)`,
	)
		.bind(ipHash, `-${LIMITS.windowMinutes} minutes`)
		.first<{ n: number }>();
	if ((recent?.n ?? 0) >= LIMITS.perWindow) {
		throw new HttpError(429, 'You’ve left a few comments in a row. Please wait a few minutes and try again.');
	}

	const parentId = await resolveParent(env, input.parentId, path);
	const links = body.match(/https?:\/\/|www\./gi)?.length ?? 0;
	const status: Status = links > LIMITS.links ? 'pending' : 'published';

	const row = await env.DB.prepare(
		`INSERT INTO comments (path, parent_id, name, body, status, ip_hash)
		 VALUES (?, ?, ?, ?, ?, ?)
		 RETURNING id, parent_id, name, body, is_author, created_at`,
	)
		.bind(path, parentId, name, body, status, ipHash)
		.first<Row>();
	return json({ status, comment: row && toPublic(row) }, 201);
}

// ---- Admin --------------------------------------------------------------

async function listAll(env: Env, url: URL) {
	const status = url.searchParams.get('status');
	const filter = STATUSES.includes(status as Status) ? status : null;
	const { results } = await env.DB.prepare(
		`SELECT id, path, parent_id, name, body, status, is_author, created_at FROM comments
		 WHERE ?1 IS NULL OR status = ?1 ORDER BY created_at DESC, id DESC LIMIT 200`,
	)
		.bind(filter)
		.all<Row>();
	return json({ comments: results.map((r) => ({ ...toPublic(r), path: r.path, status: r.status })) }, 200, {
		'Cache-Control': 'no-store',
	});
}

async function authorReply(request: Request, env: Env, url: URL) {
	const input = await readJson(request);
	const path = cleanPath(input.path);
	const body = text(input.body, 'Your reply', LIMITS.body, 1);
	if (!(await noteExists(env, url, path))) throw new HttpError(400, 'That note doesn’t exist.');
	const parentId = await resolveParent(env, input.parentId, path);
	const row = await env.DB.prepare(
		`INSERT INTO comments (path, parent_id, name, body, status, is_author)
		 VALUES (?, ?, ?, ?, 'published', 1)
		 RETURNING id, parent_id, name, body, is_author, created_at`,
	)
		.bind(path, parentId, env.AUTHOR_NAME, body)
		.first<Row>();
	return json({ comment: row && toPublic(row) }, 201);
}

async function setStatus(request: Request, env: Env, id: number) {
	const { status } = await readJson(request);
	if (!STATUSES.includes(status as Status)) throw new HttpError(400, 'Unknown status.');
	const res = await env.DB.prepare('UPDATE comments SET status = ? WHERE id = ?').bind(status, id).run();
	if (!res.meta.changes) throw new HttpError(404, 'No such comment.');
	return json({ ok: true });
}

async function remove(env: Env, id: number) {
	// D1 doesn't enforce foreign keys by default, so delete replies explicitly.
	await env.DB.batch([
		env.DB.prepare('DELETE FROM comments WHERE parent_id = ?').bind(id),
		env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id),
	]);
	return json({ ok: true });
}

async function requireAdmin(request: Request, env: Env) {
	if (!env.ADMIN_TOKEN) throw new HttpError(503, 'The admin token isn’t set up yet.');
	const given = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
	// Compare digests so the comparison takes the same time whatever was sent.
	const [a, b] = await Promise.all([digest(given), digest(env.ADMIN_TOKEN)]);
	if (!crypto.subtle.timingSafeEqual(a, b)) throw new HttpError(401, 'Wrong admin token.');
}

// ---- Helpers ------------------------------------------------------------

function toPublic(r: Row) {
	return {
		id: r.id,
		parentId: r.parent_id,
		name: r.name,
		body: r.body,
		isAuthor: r.is_author === 1,
		createdAt: r.created_at,
	};
}

/** A note path like /2026/11/15/some-slug/. */
function cleanPath(value: unknown): string {
	if (typeof value !== 'string' || !/^\/\d{4}\/\d{2}\/\d{2}\/[\w-]+\/$/.test(value)) {
		throw new HttpError(400, 'Missing or invalid note path.');
	}
	return value;
}

function text(value: unknown, label: string, max: number, min: number): string {
	const s = typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : '';
	if (s.length < min) throw new HttpError(400, `${label} is empty.`);
	if (s.length > max) throw new HttpError(400, `${label} is too long (${max} characters at most).`);
	return s;
}

/** Replies attach to the top-level comment, so threads stay one level deep. */
async function resolveParent(env: Env, value: unknown, path: string): Promise<number | null> {
	if (value === undefined || value === null || value === '') return null;
	const id = Number(value);
	if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid reply target.');
	const parent = await env.DB.prepare('SELECT id, parent_id, path FROM comments WHERE id = ?')
		.bind(id)
		.first<Pick<Row, 'id' | 'parent_id' | 'path'>>();
	if (!parent || parent.path !== path) throw new HttpError(400, 'The comment you’re replying to is gone.');
	return parent.parent_id ?? parent.id;
}

/** Only accept comments on notes that are actually published. */
async function noteExists(env: Env, url: URL, path: string) {
	const res = await env.ASSETS.fetch(new Request(new URL(path, url.origin), { method: 'HEAD' }));
	return res.ok;
}

async function verifyTurnstile(env: Env, token: unknown, ip: string) {
	if (typeof token !== 'string' || !token) throw new HttpError(400, 'Please complete the spam check and try again.');
	const form = new FormData();
	form.append('secret', env.TURNSTILE_SECRET);
	form.append('response', token);
	if (ip) form.append('remoteip', ip);
	const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
	const outcome = (await res.json()) as { success: boolean };
	if (!outcome.success) throw new HttpError(400, 'The spam check didn’t pass. Please try again.');
}

/** Block other sites from posting into the API from a visitor's browser. */
function sameOrigin(request: Request, url: URL) {
	const origin = request.headers.get('Origin');
	if (origin && origin !== url.origin) throw new HttpError(403, 'Cross-site requests aren’t allowed.');
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
	if (!request.headers.get('Content-Type')?.includes('application/json')) {
		throw new HttpError(415, 'Send JSON.');
	}
	const data = await request.json().catch(() => null);
	if (!data || typeof data !== 'object') throw new HttpError(400, 'Invalid JSON.');
	return data as Record<string, unknown>;
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
	return Response.json(data, { status, headers });
}

async function digest(s: string) {
	return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
}

async function sha256(s: string) {
	return [...new Uint8Array(await digest(s))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
