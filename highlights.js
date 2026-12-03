/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   HIGHLIGHTS API
   VERSION 1.0
   ========================================================= */

const HIGHLIGHT_MAX_IMAGE_LENGTH = 1000000;

function highlightJSON(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
        }
    });
}

function highlightClean(value, maxLength = 1000) {
    return String(value ?? "").trim().slice(0, maxLength);
}

function highlightAuthorized(request, env) {
    const expected = env.ADMIN_TOKEN;

    if (!expected) return false;

    const authorization =
        request.headers.get("Authorization") || "";

    if (!authorization.startsWith("Bearer ")) {
        return false;
    }

    const supplied = authorization.slice(7).trim();

    if (supplied.length !== expected.length) {
        return false;
    }

    let result = 0;

    for (let i = 0; i < expected.length; i++) {
        result |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
    }

    return result === 0;
}

function validateHighlight(data, requireImage = true) {
    if (!data || typeof data !== "object") {
        return "Data publikasi tidak valid.";
    }

    if (!highlightClean(data.title, 150)) {
        return "Judul publikasi wajib diisi.";
    }

    if (
        requireImage &&
        (
            typeof data.image !== "string" ||
            !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(data.image)
        )
    ) {
        return "Gambar publikasi wajib diunggah.";
    }

    if (
        data.image &&
        (
            typeof data.image !== "string" ||
            !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(data.image)
        )
    ) {
        return "Format gambar tidak valid.";
    }

    if (
        data.image &&
        data.image.length > HIGHLIGHT_MAX_IMAGE_LENGTH
    ) {
        return "Ukuran gambar terlalu besar. Silakan kompres gambar.";
    }

    for (const field of ["startAt", "endAt"]) {
        if (
            data[field] &&
            !/^\d{4}-\d{2}-\d{2}$/.test(data[field])
        ) {
            return "Format tanggal publikasi tidak valid.";
        }
    }

    if (
        data.startAt &&
        data.endAt &&
        data.startAt > data.endAt
    ) {
        return "Tanggal berakhir tidak boleh sebelum tanggal mulai.";
    }

    return null;
}

export async function handleHighlightsAPI(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    const isPublicList =
        path === "/api/highlights" && method === "GET";

    const isAdminList =
        path === "/api/admin/highlights" && method === "GET";

    const isCreate =
        path === "/api/highlights" && method === "POST";

    const match = path.match(
        /^\/api\/highlights\/([^/]+)$/
    );

    const isUpdate = Boolean(match && method === "PUT");
    const isDelete = Boolean(match && method === "DELETE");

    if (
        !isPublicList &&
        !isAdminList &&
        !isCreate &&
        !isUpdate &&
        !isDelete
    ) {
        return null;
    }

    if (!env.DB) {
        return highlightJSON({
            success: false,
            message: "Database D1 belum terhubung."
        }, 500);
    }

    if (isAdminList || isCreate || isUpdate || isDelete) {
        if (!highlightAuthorized(request, env)) {
            return highlightJSON({
                success: false,
                message: "Akses ditolak. Silakan login kembali."
            }, 401);
        }
    }

    /* DAFTAR PUBLIKASI AKTIF */

    if (isPublicList) {
        const result = await env.DB.prepare(`
            SELECT *
            FROM highlights
            WHERE is_active = 1
              AND (
                  start_at IS NULL
                  OR start_at = ''
                  OR date(start_at) <= date('now')
              )
              AND (
                  end_at IS NULL
                  OR end_at = ''
                  OR date(end_at) >= date('now')
              )
            ORDER BY sort_order ASC, created_at DESC
        `).all();

        return highlightJSON({
            success: true,
            data: result.results || []
        });
    }

    /* DAFTAR SELURUH PUBLIKASI UNTUK ADMIN */

    if (isAdminList) {
        const result = await env.DB.prepare(`
            SELECT *
            FROM highlights
            ORDER BY sort_order ASC, created_at DESC
        `).all();

        return highlightJSON({
            success: true,
            data: result.results || []
        });
    }

    /* TAMBAH PUBLIKASI */

    if (isCreate) {
        const contentLength = Number(
            request.headers.get("Content-Length") || 0
        );

        if (contentLength > 12000000) {
            return highlightJSON({
                success: false,
                message: "Ukuran permintaan terlalu besar."
            }, 413);
        }

        let data;

        try {
            data = await request.json();
        } catch {
            return highlightJSON({
                success: false,
                message: "Format data tidak valid."
            }, 400);
        }

        const error = validateHighlight(data);

        if (error) {
            return highlightJSON({
                success: false,
                message: error
            }, 400);
        }

        const id = crypto.randomUUID();

        await env.DB.prepare(`
            INSERT INTO highlights (
                id,
                title,
                description,
                image_url,
                link_url,
                start_at,
                end_at,
                sort_order,
                is_active
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
            id,
            highlightClean(data.title, 150),
            highlightClean(data.description, 3000),
            data.image,
            highlightClean(data.linkUrl, 500),
            data.startAt || null,
            data.endAt || null,
            Number.isInteger(Number(data.sortOrder))
                ? Number(data.sortOrder)
                : 0,
            data.isActive === false ? 0 : 1
        ).run();

        return highlightJSON({
            success: true,
            message: "Sorotan berhasil diterbitkan.",
            id
        }, 201);
    }

    /* PERBARUI PUBLIKASI */

    if (isUpdate) {
        const id = decodeURIComponent(match[1]);

        const existing = await env.DB.prepare(`
            SELECT *
            FROM highlights
            WHERE id = ?
            LIMIT 1
        `).bind(id).first();

        if (!existing) {
            return highlightJSON({
                success: false,
                message: "Publikasi tidak ditemukan."
            }, 404);
        }

        let data;

        try {
            data = await request.json();
        } catch {
            return highlightJSON({
                success: false,
                message: "Format data tidak valid."
            }, 400);
        }

        const error = validateHighlight(data, false);

        if (error) {
            return highlightJSON({
                success: false,
                message: error
            }, 400);
        }

        const image = data.image || existing.image_url;

        await env.DB.prepare(`
            UPDATE highlights
            SET
                title = ?,
                description = ?,
                image_url = ?,
                link_url = ?,
                start_at = ?,
                end_at = ?,
                sort_order = ?,
                is_active = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `).bind(
            highlightClean(data.title, 150),
            highlightClean(data.description, 3000),
            image,
            highlightClean(data.linkUrl, 500),
            data.startAt || null,
            data.endAt || null,
            Number.isInteger(Number(data.sortOrder))
                ? Number(data.sortOrder)
                : existing.sort_order,
            data.isActive === false ? 0 : 1,
            id
        ).run();

        return highlightJSON({
            success: true,
            message: "Sorotan berhasil diperbarui."
        });
    }

    /* HAPUS PUBLIKASI */

    if (isDelete) {
        const id = decodeURIComponent(match[1]);

        const result = await env.DB.prepare(`
            DELETE FROM highlights
            WHERE id = ?
        `).bind(id).run();

        if (!result.meta?.changes) {
            return highlightJSON({
                success: false,
                message: "Publikasi tidak ditemukan."
            }, 404);
        }

        return highlightJSON({
            success: true,
            message: "Sorotan berhasil dihapus."
        });
    }

    return null;
}
