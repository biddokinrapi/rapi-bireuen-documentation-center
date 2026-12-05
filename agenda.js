/**
 * RAPI BIREUEN
 * AGENDA API
 * Manajemen Agenda Kegiatan
 */

function agendaJson(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
        }
    });
}

function agendaId() {
    return crypto.randomUUID();
}

function agendaClean(value, max = 5000) {
    return String(value ?? "").trim().slice(0, max);
}

function agendaAuthorized(request, env) {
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

/*
 * Waktu agenda disimpan sebagai waktu lokal WIB:
 * YYYY-MM-DD HH:mm:ss
 */

function agendaDate(value) {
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

function normalizeAgenda(row) {
    return {
        id: row.id,
        title: row.title,
        description: row.description || "",
        startAt: row.start_at,
        endAt: row.end_at || "",
        location: row.location || "",
        organizer: row.organizer || "",
        status: row.status,
        eventStatus: row.event_status || "",
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

function validateAgenda(data) {
    if (!data || typeof data !== "object") {
        return "Data agenda tidak valid.";
    }

    if (!agendaClean(data.title, 180)) {
        return "Judul agenda wajib diisi.";
    }

    const startAt = agendaDate(data.startAt);
    const endAt = agendaDate(data.endAt);

    if (!startAt) {
        return "Tanggal dan waktu mulai wajib diisi.";
    }

    if (startAt === undefined || endAt === undefined) {
        return "Format tanggal atau waktu tidak valid.";
    }

    if (endAt && endAt <= startAt) {
        return "Waktu selesai harus setelah waktu mulai.";
    }

    const allowed = [
        "draft",
        "published",
        "cancelled",
        "archived"
    ];

    if (!allowed.includes(data.status || "draft")) {
        return "Status agenda tidak valid.";
    }

    return null;
}

const AGENDA_SELECT = `
    SELECT
        *,
        CASE
            WHEN status = 'cancelled' THEN 'cancelled'
            WHEN datetime('now', '+7 hours') < datetime(start_at)
                THEN 'upcoming'
            WHEN end_at IS NOT NULL
                 AND end_at != ''
                 AND datetime('now', '+7 hours') > datetime(end_at)
                THEN 'completed'
            ELSE 'ongoing'
        END AS event_status
    FROM rapi_agendas
`;

async function readAgenda(db, id) {
    const row = await db.prepare(`
        ${AGENDA_SELECT}
        WHERE id = ?
        LIMIT 1
    `).bind(id).first();

    return row ? normalizeAgenda(row) : null;
}

async function handleAgendaAPI(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (!path.startsWith("/api/agendas")) {
        return null;
    }

    if (!env.DB) {
        return agendaJson({
            success: false,
            message: "Database belum terhubung."
        }, 500);
    }

    const authorized = agendaAuthorized(request, env);

    const detailMatch = path.match(
        /^\/api\/agendas\/([^/]+)$/
    );

    /*
     * DAFTAR AGENDA
     * Admin melihat seluruh agenda.
     * Pengunjung hanya melihat agenda terbit.
     */

    if (method === "GET" && path === "/api/agendas") {
        let result;

        if (authorized) {
            result = await env.DB.prepare(`
                ${AGENDA_SELECT}
                ORDER BY start_at ASC, created_at DESC
            `).all();
        } else {
            result = await env.DB.prepare(`
                ${AGENDA_SELECT}
                WHERE status = 'published'
                ORDER BY start_at ASC, created_at DESC
            `).all();
        }

        return agendaJson({
            success: true,
            data: (result.results || []).map(normalizeAgenda)
        });
    }

    /*
     * DETAIL AGENDA
     */

    if (method === "GET" && detailMatch) {
        const item = await readAgenda(
            env.DB,
            decodeURIComponent(detailMatch[1])
        );

        if (
            !item ||
            (
                item.status !== "published" &&
                !authorized
            )
        ) {
            return agendaJson({
                success: false,
                message: "Agenda tidak ditemukan."
            }, 404);
        }

        return agendaJson({
            success: true,
            data: item
        });
    }

    /*
     * SEMUA PERUBAHAN DATA WAJIB LOGIN ADMIN
     */

    if (["POST", "PUT", "DELETE"].includes(method)) {
        if (!authorized) {
            return agendaJson({
                success: false,
                message: "Akses admin diperlukan."
            }, 401);
        }
    }

    /*
     * TAMBAH AGENDA
     */

    if (method === "POST" && path === "/api/agendas") {
        let data;

        try {
            data = await request.json();
        } catch {
            return agendaJson({
                success: false,
                message: "Format data tidak valid."
            }, 400);
        }

        const validation = validateAgenda(data);

        if (validation) {
            return agendaJson({
                success: false,
                message: validation
            }, 400);
        }

        const id = agendaId();

        await env.DB.prepare(`
            INSERT INTO rapi_agendas (
                id,
                title,
                description,
                start_at,
                end_at,
                location,
                organizer,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
            id,
            agendaClean(data.title, 180),
            agendaClean(data.description, 10000),
            agendaDate(data.startAt),
            agendaDate(data.endAt),
            agendaClean(data.location, 250),
            agendaClean(data.organizer, 180),
            data.status || "draft"
        ).run();

        return agendaJson({
            success: true,
            message: "Agenda berhasil disimpan.",
            data: await readAgenda(env.DB, id)
        }, 201);
    }

    /*
     * PERBARUI AGENDA
     */

    if (method === "PUT" && detailMatch) {
        const id = decodeURIComponent(detailMatch[1]);
        const existing = await readAgenda(env.DB, id);

        if (!existing) {
            return agendaJson({
                success: false,
                message: "Agenda tidak ditemukan."
            }, 404);
        }

        let data;

        try {
            data = await request.json();
        } catch {
            return agendaJson({
                success: false,
                message: "Format data tidak valid."
            }, 400);
        }

        const validation = validateAgenda(data);

        if (validation) {
            return agendaJson({
                success: false,
                message: validation
            }, 400);
        }

        await env.DB.prepare(`
            UPDATE rapi_agendas
            SET
                title = ?,
                description = ?,
                start_at = ?,
                end_at = ?,
                location = ?,
                organizer = ?,
                status = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `).bind(
            agendaClean(data.title, 180),
            agendaClean(data.description, 10000),
            agendaDate(data.startAt),
            agendaDate(data.endAt),
            agendaClean(data.location, 250),
            agendaClean(data.organizer, 180),
            data.status || "draft",
            id
        ).run();

        return agendaJson({
            success: true,
            message: "Agenda berhasil diperbarui.",
            data: await readAgenda(env.DB, id)
        });
    }

    /*
     * HAPUS AGENDA
     */

    if (method === "DELETE" && detailMatch) {
        const id = decodeURIComponent(detailMatch[1]);

        const result = await env.DB.prepare(`
            DELETE FROM rapi_agendas
            WHERE id = ?
        `).bind(id).run();

        if (!result.meta || result.meta.changes === 0) {
            return agendaJson({
                success: false,
                message: "Agenda tidak ditemukan."
            }, 404);
        }

        return agendaJson({
            success: true,
            message: "Agenda berhasil dihapus."
        });
    }

    return agendaJson({
        success: false,
        message: "Endpoint agenda tidak ditemukan."
    }, 404);
}

export { handleAgendaAPI };
