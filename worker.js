/**
 * RAPI BIREUEN DOCUMENTATION CENTER
 * CLOUDFLARE WORKER API
 * Version 1.0
 */

const json = (data, status = 200) => {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store"
        }
    });
};

const getId = () => crypto.randomUUID();

const MAX_PHOTOS = 10;
const MAX_IMAGE_LENGTH = 1500000;

function normalizePost(row, photos = []) {
    return {
        id: row.id,
        title: row.title,
        description: row.description || "",
        category: row.category || "",
        location: row.location || "",
        date: row.event_date,
        publisher: row.publisher || "Biddokin (JZ01AQI)",
        people: row.people || "",
        activity: row.activity || "",
        coverIndex: row.cover_index || 0,
        status: row.status || "published",
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        photos: photos.map(photo => ({
            id: photo.id,
            image: photo.image_url,
            caption: photo.caption || "",
            sortOrder: photo.sort_order || 0
        }))
    };
}

async function getPhotos(db, postId) {
    return await db.prepare(`
        SELECT id, post_id, image_url, caption, sort_order
        FROM post_photos
        WHERE post_id = ?
        ORDER BY sort_order ASC
    `).bind(postId).all();
}

async function getPost(db, id) {
    const row = await db.prepare(`
        SELECT *
        FROM posts
        WHERE id = ?
        LIMIT 1
    `).bind(id).first();

    if (!row) return null;

    const result = await getPhotos(db, id);

    return normalizePost(row, result.results || []);
}

function validatePost(data) {
    if (!data || typeof data !== "object") {
        return "Data dokumentasi tidak valid.";
    }

    if (!String(data.title || "").trim()) {
        return "Judul dokumentasi wajib diisi.";
    }

    if (!data.date) {
        return "Tanggal kegiatan wajib diisi.";
    }

    if (!Array.isArray(data.photos) || !data.photos.length) {
        return "Minimal satu foto dokumentasi harus tersedia.";
    }

    if (data.photos.length > MAX_PHOTOS) {
        return "Maksimal 10 foto untuk satu dokumentasi.";
    }

    for (const photo of data.photos) {
        if (
            !photo ||
            typeof photo.image !== "string" ||
            !photo.image.startsWith("data:image/")
        ) {
            return "Format foto tidak valid.";
        }

        if (photo.image.length > MAX_IMAGE_LENGTH) {
            return "Ukuran salah satu foto terlalu besar.";
        }
    }

    return null;
}

async function handleAPI(request, env) {
    const db = env.DB;
    const url = new URL(request.url);
    const path = url.pathname;

    if (!db) {
        return json({
            success: false,
            message: "Database D1 belum terhubung."
        }, 500);
    }

    if (request.method === "GET" && path === "/api/health") {
        return json({
            success: true,
            message: "RAPI Bireuen API aktif.",
            database: "connected"
        });
    }

    if (request.method === "GET" && path === "/api/posts") {
        const rows = await db.prepare(`
            SELECT *
            FROM posts
            WHERE status = 'published'
            ORDER BY event_date DESC, created_at DESC
        `).all();

        const posts = [];

        for (const row of rows.results || []) {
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

    const match = path.match(/^\/api\/posts\/([^/]+)$/);

    if (request.method === "GET" && match) {
        const post = await getPost(db, match[1]);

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

    /*
     * OPERASI PENULISAN SEMENTARA DINONAKTIFKAN.
     * Akan diaktifkan setelah autentikasi admin dipasang.
     */

    if (["POST", "PUT", "DELETE"].includes(request.method)) {
        return json({
            success: false,
            message: "Akses pengelolaan belum diaktifkan. Autentikasi admin harus dipasang terlebih dahulu."
        }, 403);
    }

    return json({
        success: false,
        message: "Endpoint tidak ditemukan."
    }, 404);
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);

        try {
            if (url.pathname.startsWith("/api/")) {
                return await handleAPI(request, env);
            }

            return await env.ASSETS.fetch(request);

        } catch (error) {
            return json({
                success: false,
                message: "Terjadi kesalahan pada server.",
                error: error.message
            }, 500);
        }
    }
};
