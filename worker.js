/**
 * =========================================================
 * RAPI BIREUEN DOCUMENTATION CENTER
 * CLOUDFLARE WORKER API
 * Version 2.0
 * =========================================================
 *
 * FEATURES:
 * - Public documentation API
 * - Admin authentication
 * - Create documentation
 * - Update documentation
 * - Delete documentation
 * - Multiple photo gallery
 * - Individual photo captions
 * - Cover photo selection
 * - D1 database integration
 */

const MAX_PHOTOS = 10;
const MAX_IMAGE_LENGTH = 1000000;
const MAX_BODY_LENGTH = 12000000;

const PUBLISHER = "Biddokin (JZ01AQI)";
import { handleHighlightsAPI } from "./highlights.js";
import { handleInformationAPI } from "./information.js";
import { handleAgendaAPI } from "./agenda.js";

/* =========================================================
   1. JSON RESPONSE
   ========================================================= */

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
        }
    });
}


/* =========================================================
   2. UTILITIES
   ========================================================= */

function createId() {
    return crypto.randomUUID();
}

function clean(value, maxLength = 5000) {
    return String(value || "")
        .trim()
        .slice(0, maxLength);
}

function constantTimeEqual(a, b) {
    if (
        typeof a !== "string" ||
        typeof b !== "string" ||
        a.length !== b.length
    ) {
        return false;
    }

    let result = 0;

    for (let i = 0; i < a.length; i++) {
        result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }

    return result === 0;
}


/* =========================================================
   3. ADMIN AUTHENTICATION
   ========================================================= */

function isAuthorized(request, env) {
    const configuredToken = env.ADMIN_TOKEN;

    if (!configuredToken) {
        return false;
    }

    const authorization =
        request.headers.get("Authorization") || "";

    if (!authorization.startsWith("Bearer ")) {
        return false;
    }

    const suppliedToken =
        authorization.slice(7).trim();

    return constantTimeEqual(
        suppliedToken,
        configuredToken
    );
}


async function adminLogin(request, env) {
    if (!env.ADMIN_TOKEN) {
        return json({
            success: false,
            message: "Konfigurasi keamanan admin belum tersedia."
        }, 500);
    }

    let body;

    try {
        body = await request.json();
    } catch {
        return json({
            success: false,
            message: "Permintaan login tidak valid."
        }, 400);
    }

    const token = String(body.token || "");

    if (!constantTimeEqual(token, env.ADMIN_TOKEN)) {
        return json({
            success: false,
            message: "Kunci keamanan tidak sesuai."
        }, 401);
    }

    return json({
        success: true,
        message: "Autentikasi admin berhasil."
    });
}


/* =========================================================
   4. NORMALIZE DOCUMENTATION
   ========================================================= */

function normalizePost(row, photos = []) {
    return {
        id: row.id,
        title: row.title,
        description: row.description || "",
        category: row.category || "",
        location: row.location || "",
        date: row.event_date,
        publisher: row.publisher || PUBLISHER,
        people: row.people || "",
        activity: row.activity || "",
        coverIndex: Number(row.cover_index || 0),
        status: row.status || "published",
        createdAt: row.created_at,
        updatedAt: row.updated_at,

        photos: photos.map(photo => ({
            id: photo.id,
            image: photo.image_url,
            caption: photo.caption || "",
            sortOrder: Number(photo.sort_order || 0)
        }))
    };
}


/* =========================================================
   5. READ PHOTOS
   ========================================================= */

async function getPhotos(db, postId) {
    return await db.prepare(`
        SELECT
            id,
            post_id,
            image_url,
            caption,
            sort_order
        FROM post_photos
        WHERE post_id = ?
        ORDER BY sort_order ASC
    `).bind(postId).all();
}


/* =========================================================
   6. READ ONE DOCUMENTATION
   ========================================================= */

async function getPost(db, id) {
    const row = await db.prepare(`
        SELECT *
        FROM posts
        WHERE id = ?
        LIMIT 1
    `).bind(id).first();

    if (!row) {
        return null;
    }

    const result = await getPhotos(db, id);

    return normalizePost(
        row,
        result.results || []
    );
}


/* =========================================================
   7. VALIDATE DOCUMENTATION
   ========================================================= */

function validatePost(data) {
    if (!data || typeof data !== "object") {
        return "Data dokumentasi tidak valid.";
    }

    if (!clean(data.title, 150)) {
        return "Judul dokumentasi wajib diisi.";
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date || "")) {
        return "Tanggal kegiatan tidak valid.";
    }

    if (!clean(data.description, 5000)) {
        return "Narasi kegiatan wajib diisi.";
    }

    if (
        !Array.isArray(data.photos) ||
        data.photos.length < 1
    ) {
        return "Minimal satu foto dokumentasi harus tersedia.";
    }

    if (data.photos.length > MAX_PHOTOS) {
        return "Maksimal 10 foto untuk satu dokumentasi.";
    }

    for (const photo of data.photos) {
        if (
            !photo ||
            typeof photo.image !== "string" ||
            !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(photo.image)
        ) {
            return "Format foto tidak valid.";
        }

        if (photo.image.length > MAX_IMAGE_LENGTH) {
            return "Ukuran salah satu foto terlalu besar. Silakan kompres foto.";
        }

        if (photo.caption && String(photo.caption).length > 400) {
            return "Keterangan foto maksimal 400 karakter.";
        }
    }

    const coverIndex = Number(data.coverIndex);

    if (
        !Number.isInteger(coverIndex) ||
        coverIndex < 0 ||
        coverIndex >= data.photos.length
    ) {
        return "Pilihan foto sampul tidak valid.";
    }

    return null;
}


/* =========================================================
   8. PREPARE PHOTO INSERT
   ========================================================= */

function photoInsert(db, postId, photos) {
    return photos.map((photo, index) => {
        return db.prepare(`
            INSERT INTO post_photos (
                id,
                post_id,
                image_url,
                caption,
                sort_order
            )
            VALUES (?, ?, ?, ?, ?)
        `).bind(
            createId(),
            postId,
            photo.image,
            clean(photo.caption, 400),
            index
        );
    });
}


/* =========================================================
   9. CREATE DOCUMENTATION
   ========================================================= */

async function createPost(request, env) {
    let data;

    try {
        data = await request.json();
    } catch {
        return json({
            success: false,
            message: "Format data tidak valid."
        }, 400);
    }

    const validation = validatePost(data);

    if (validation) {
        return json({
            success: false,
            message: validation
        }, 400);
    }

    const id = createId();

    const statements = [];

    statements.push(
        env.DB.prepare(`
            INSERT INTO posts (
                id,
                title,
                description,
                category,
                location,
                event_date,
                publisher,
                cover_index,
                status,
                people,
                activity
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
            id,
            clean(data.title, 150),
            clean(data.description, 5000),
            clean(data.category, 100),
            clean(data.location, 150),
            data.date,
            PUBLISHER,
            Number(data.coverIndex),
            "published",
            clean(data.people, 1500),
            clean(data.activity, 2000)
        )
    );

    statements.push(
        ...photoInsert(env.DB, id, data.photos)
    );

    await env.DB.batch(statements);

    const post = await getPost(env.DB, id);

    return json({
        success: true,
        message: "Dokumentasi berhasil diterbitkan.",
        data: post
    }, 201);
}


/* =========================================================
   10. UPDATE DOCUMENTATION
   ========================================================= */

async function updatePost(request, env, id) {
    const existing = await getPost(env.DB, id);

    if (!existing) {
        return json({
            success: false,
            message: "Dokumentasi tidak ditemukan."
        }, 404);
    }

    let data;

    try {
        data = await request.json();
    } catch {
        return json({
            success: false,
            message: "Format data tidak valid."
        }, 400);
    }

    const validation = validatePost(data);

    if (validation) {
        return json({
            success: false,
            message: validation
        }, 400);
    }

    const statements = [];

    statements.push(
        env.DB.prepare(`
            UPDATE posts
            SET
                title = ?,
                description = ?,
                category = ?,
                location = ?,
                event_date = ?,
                cover_index = ?,
                people = ?,
                activity = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `).bind(
            clean(data.title, 150),
            clean(data.description, 5000),
            clean(data.category, 100),
            clean(data.location, 150),
            data.date,
            Number(data.coverIndex),
            clean(data.people, 1500),
            clean(data.activity, 2000),
            id
        )
    );

    statements.push(
        env.DB.prepare(`
            DELETE FROM post_photos
            WHERE post_id = ?
        `).bind(id)
    );

    statements.push(
        ...photoInsert(env.DB, id, data.photos)
    );

    await env.DB.batch(statements);

    const post = await getPost(env.DB, id);

    return json({
        success: true,
        message: "Dokumentasi berhasil diperbarui.",
        data: post
    });
}


/* =========================================================
   11. DELETE DOCUMENTATION
   ========================================================= */

async function deletePost(env, id) {
    const existing = await getPost(env.DB, id);

    if (!existing) {
        return json({
            success: false,
            message: "Dokumentasi tidak ditemukan."
        }, 404);
    }

    await env.DB.batch([
        env.DB.prepare(`
            DELETE FROM post_photos
            WHERE post_id = ?
        `).bind(id),

        env.DB.prepare(`
            DELETE FROM posts
            WHERE id = ?
        `).bind(id)
    ]);

    return json({
        success: true,
        message: "Dokumentasi dan seluruh fotonya berhasil dihapus."
    });
}


/* =========================================================
   12. API ROUTER
   ========================================================= */

async function handleAPI(request, env) {
    const db = env.DB;
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
   const highlightsResponse = await handleHighlightsAPI(
    request,
    env
);

if (highlightsResponse) {
    return highlightsResponse;
}
   /* INFORMATION API */

const informationResponse = await handleInformationAPI(
    request,
    env
);

if (informationResponse) {
    return informationResponse;
}

/* AGENDA API */

const agendaResponse = await handleAgendaAPI(
    request,
    env
);

if (agendaResponse) {
    return agendaResponse;
}

    if (!db) {
        return json({
            success: false,
            message: "Database D1 belum terhubung."
        }, 500);
    }

    /* HEALTH CHECK */

    if (
        method === "GET" &&
        path === "/api/health"
    ) {
        return json({
            success: true,
            message: "RAPI Bireuen API aktif.",
            database: "connected"
        });
    }

    /* ADMIN LOGIN */

    if (
        method === "POST" &&
        path === "/api/admin/login"
    ) {
        return adminLogin(request, env);
    }

    /* PUBLIC DOCUMENTATION LIST */

    if (
        method === "GET" &&
        path === "/api/posts"
    ) {
        const result = await db.prepare(`
            SELECT *
            FROM posts
            WHERE status = 'published'
            ORDER BY event_date DESC, created_at DESC
        `).all();

        const posts = [];

        for (const row of result.results || []) {
            const photos = await getPhotos(db, row.id);

            posts.push(
                normalizePost(row, photos.results || [])
            );
        }

        return json({
            success: true,
            data: posts
        });
    }

    /* DOCUMENTATION DETAIL */

    const match = path.match(
        /^\/api\/posts\/([^/]+)$/
    );

    if (
        method === "GET" &&
        match
    ) {
        const post = await getPost(
            db,
            decodeURIComponent(match[1])
        );

        if (!post || post.status !== "published") {
            return json({
                success: false,
                message: "Dokumentasi tidak ditemukan."
            }, 404);
        }

        return json({
            success: true,
            data: post
        });
    }

    /* PROTECT ALL WRITE OPERATIONS */

    if (
        ["POST", "PUT", "DELETE"].includes(method) &&
        path.startsWith("/api/")
    ) {
        if (!isAuthorized(request, env)) {
            return json({
                success: false,
                message: "Akses ditolak. Silakan login sebagai pengelola."
            }, 401);
        }
    }

    /* CREATE */

    if (
        method === "POST" &&
        path === "/api/posts"
    ) {
        const contentLength = Number(
            request.headers.get("Content-Length") || 0
        );

        if (contentLength > MAX_BODY_LENGTH) {
            return json({
                success: false,
                message: "Ukuran permintaan terlalu besar."
            }, 413);
        }

        return createPost(request, env);
    }

    /* UPDATE */

    if (
        method === "PUT" &&
        match
    ) {
        const contentLength = Number(
            request.headers.get("Content-Length") || 0
        );

        if (contentLength > MAX_BODY_LENGTH) {
            return json({
                success: false,
                message: "Ukuran permintaan terlalu besar."
            }, 413);
        }

        return updatePost(
            request,
            env,
            decodeURIComponent(match[1])
        );
    }

    /* DELETE */

    if (
        method === "DELETE" &&
        match
    ) {
        return deletePost(
            env,
            decodeURIComponent(match[1])
        );
    }

    return json({
        success: false,
        message: "Endpoint tidak ditemukan."
    }, 404);
}


/* =========================================================
   13. MAIN WORKER
   ========================================================= */

export default {
    async fetch(request, env) {
        const url = new URL(request.url);

        try {
            if (url.pathname.startsWith("/api/")) {
                return await handleAPI(request, env);
            }

            return await env.ASSETS.fetch(request);

        } catch (error) {
            console.error("RAPI WORKER ERROR:", error);

            return json({
                success: false,
                message: "Terjadi kesalahan pada server."
            }, 500);
        }
    }
};
