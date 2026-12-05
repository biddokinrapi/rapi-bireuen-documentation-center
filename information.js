/**
 * RAPI BIREUEN
 * INFORMATION API
 * Papan Informasi
 */

function infoJson(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
        }
    });
}

function infoId() {
    return crypto.randomUUID();
}

function infoClean(value, max = 5000) {
    return String(value ?? "").trim().slice(0, max);
}

function infoAuthorized(request, env) {
    const configured = env.ADMIN_TOKEN;
    const header = request.headers.get("Authorization") || "";

    if (!configured || !header.startsWith("Bearer ")) {
        return false;
    }

    const supplied = header.slice(7).trim();

    if (supplied.length !== configured.length) {
        return false;
    }

    let result = 0;

    for (let i = 0; i < supplied.length; i++) {
        result |= supplied.charCodeAt(i) ^ configured.charCodeAt(i);
    }

    return result === 0;
}

function infoDate(value) {
    if (!value) return null;

    const normalized = String(value)
        .trim()
        .replace("T", " ");

    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(normalized)) {
        return undefined;
    }

    return normalized.length === 16
        ? normalized + ":00"
        : normalized;
}

function normalizeInformation(row) {
    return {
        id: row.id,
        title: row.title,
        category: row.category,
        summary: row.summary || "",
        content: row.content,
        priority: Number(row.priority || 0),
        status: row.status,
        publishAt: row.publish_at || "",
        expireAt: row.expire_at || "",
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

function validateInformation(data) {
    if (!data || typeof data !== "object") {
        return "Data informasi tidak valid.";
    }

    if (!infoClean(data.title, 180)) {
        return "Judul informasi wajib diisi.";
    }

    if (!infoClean(data.content, 15000)) {
        return "Isi informasi wajib diisi.";
    }

    const allowed = ["draft", "published", "archived"];

    if (!allowed.includes(data.status || "draft")) {
        return "Status informasi tidak valid.";
    }

    if (![0, 1].includes(Number(data.priority || 0))) {
        return "Prioritas informasi tidak valid.";
    }

    const publishAt = infoDate(data.publishAt);
    const expireAt = infoDate(data.expireAt);

    if (publishAt === undefined || expireAt === undefined) {
        return "Format tanggal informasi tidak valid.";
    }

    if (publishAt && expireAt && expireAt <= publishAt) {
        return "Masa berlaku harus setelah waktu penerbitan.";
    }

    return null;
}

async function readInformation(db, id) {
    const row = await db.prepare(`
        SELECT *
        FROM rapi_information
        WHERE id = ?
        LIMIT 1
    `).bind(id).first();

    return row ? normalizeInformation(row) : null;
}

async function handleInformationAPI(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (!path.startsWith("/api/information")) {
        return null;
    }

    if (!env.DB) {
        return infoJson({
            success: false,
            message: "Database belum terhubung."
        }, 500);
    }

    const authorized = infoAuthorized(request, env);

    const detailMatch = path.match(
        /^\/api\/information\/([^/]+)$/
    );

    if (method === "GET" && path === "/api/information") {
        let result;

        if (authorized) {
            result = await env.DB.prepare(`
                SELECT *
                FROM rapi_information
                ORDER BY priority DESC, created_at DESC
            `).all();
        } else {
            result = await env.DB.prepare(`
                SELECT *
                FROM rapi_information
                WHERE status = 'published'
                  AND (
                    publish_at IS NULL
                    OR publish_at <= strftime(
                        '%Y-%m-%d %H:%M:%S',
                        'now',
                        '+7 hours'
                    )
                  )
                  AND (
                    expire_at IS NULL
                    OR expire_at = ''
                    OR expire_at > strftime(
                        '%Y-%m-%d %H:%M:%S',
                        'now',
                        '+7 hours'
                    )
                  )
                ORDER BY priority DESC, created_at DESC
            `).all();
        }

        return infoJson({
            success: true,
            data: (result.results || []).map(normalizeInformation)
        });
    }

    if (method === "GET" && detailMatch) {
        const item = await readInformation(
            env.DB,
            decodeURIComponent(detailMatch[1])
        );

        if (!item) {
            return infoJson({
                success: false,
                message: "Informasi tidak ditemukan."
            }, 404);
        }

        if (
            item.status !== "published" &&
            !authorized
        ) {
            return infoJson({
                success: false,
                message: "Informasi tidak ditemukan."
            }, 404);
        }

        return infoJson({
            success: true,
            data: item
        });
    }

    if (["POST", "PUT", "DELETE"].includes(method)) {
        if (!authorized) {
            return infoJson({
                success: false,
                message: "Akses admin diperlukan."
            }, 401);
        }
    }

    if (method === "POST" && path === "/api/information") {
        let data;

        try {
            data = await request.json();
        } catch {
            return infoJson({
                success: false,
                message: "Format data tidak valid."
            }, 400);
        }

        const validation = validateInformation(data);

        if (validation) {
            return infoJson({
                success: false,
                message: validation
            }, 400);
        }

        const id = infoId();

        await env.DB.prepare(`
            INSERT INTO rapi_information (
                id,
                title,
                category,
                summary,
                content,
                priority,
                status,
                publish_at,
                expire_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
            id,
            infoClean(data.title, 180),
            infoClean(data.category || "Umum", 80),
            infoClean(data.summary, 500),
            infoClean(data.content, 15000),
            Number(data.priority || 0),
            data.status || "draft",
            infoDate(data.publishAt),
            infoDate(data.expireAt)
        ).run();

        return infoJson({
            success: true,
            message: "Informasi berhasil disimpan.",
            data: await readInformation(env.DB, id)
        }, 201);
    }

    if (method === "PUT" && detailMatch) {
        const id = decodeURIComponent(detailMatch[1]);
        const existing = await readInformation(env.DB, id);

        if (!existing) {
            return infoJson({
                success: false,
                message: "Informasi tidak ditemukan."
            }, 404);
        }

        let data;

        try {
            data = await request.json();
        } catch {
            return infoJson({
                success: false,
                message: "Format data tidak valid."
            }, 400);
        }

        const validation = validateInformation(data);

        if (validation) {
            return infoJson({
                success: false,
                message: validation
            }, 400);
        }

        await env.DB.prepare(`
            UPDATE rapi_information
            SET
                title = ?,
                category = ?,
                summary = ?,
                content = ?,
                priority = ?,
                status = ?,
                publish_at = ?,
                expire_at = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `).bind(
            infoClean(data.title, 180),
            infoClean(data.category || "Umum", 80),
            infoClean(data.summary, 500),
            infoClean(data.content, 15000),
            Number(data.priority || 0),
            data.status || "draft",
            infoDate(data.publishAt),
            infoDate(data.expireAt),
            id
        ).run();

        return infoJson({
            success: true,
            message: "Informasi berhasil diperbarui.",
            data: await readInformation(env.DB, id)
        });
    }

    if (method === "DELETE" && detailMatch) {
        const id = decodeURIComponent(detailMatch[1]);

        const result = await env.DB.prepare(`
            DELETE FROM rapi_information
            WHERE id = ?
        `).bind(id).run();

        if (!result.meta || result.meta.changes === 0) {
            return infoJson({
                success: false,
                message: "Informasi tidak ditemukan."
            }, 404);
        }

        return infoJson({
            success: true,
            message: "Informasi berhasil dihapus."
        });
    }

    return infoJson({
        success: false,
        message: "Endpoint informasi tidak ditemukan."
    }, 404);
}

export { handleInformationAPI };
