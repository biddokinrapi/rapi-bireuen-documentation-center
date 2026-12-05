/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   ADMIN - SOROTAN RAPI
   VERSION 1.2
   ========================================================= */

(function () {
    "use strict";

    const API = "/api";
    const TOKEN_KEY = "rapiAdminToken";

    let items = [];
    let editingId = null;
    let selectedImage = "";

    const $ = id => document.getElementById(id);

    function token() {
        return sessionStorage.getItem(TOKEN_KEY) || "";
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char]));
    }

    function message(text, error = false) {
        const box = $("highlightStatus");

        if (!box) return;

        box.textContent = text;
        box.style.color = error ? "#a52e2e" : "#08783f";
    }

    async function request(path, options = {}) {
        const headers = {
            "Authorization": "Bearer " + token(),
            ...(options.headers || {})
        };

        if (options.body) {
            headers["Content-Type"] = "application/json";
        }

        const response = await fetch(API + path, {
            ...options,
            headers,
            cache: "no-store"
        });

        let result;

        try {
            result = await response.json();
        } catch {
            throw new Error("Respons server tidak valid.");
        }

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Permintaan gagal."
            );
        }

        return result;
    }

    function resetForm() {
        editingId = null;
        selectedImage = "";

        $("highlightForm").reset();
        $("highlightEditId").value = "";
        $("highlightImage").value = "";
        $("highlightPreview").hidden = true;

        $("highlightFormTitle").textContent =
            "Tambah Sorotan Baru";

        $("highlightSubmit").textContent =
            "Terbitkan Sorotan";

        $("highlightCancel").hidden = true;

        message("");
    }

    function formatDate(value) {
        if (!value) return "Tidak dibatasi";

        const date = new Date(value + "T00:00:00");

        if (Number.isNaN(date.getTime())) return value;

        return new Intl.DateTimeFormat("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(date);
    }

    /* =====================================================
       PEMROSESAN GAMBAR
       Mempertahankan file asli jika ukurannya aman.
       Jika perlu kompresi, dilakukan secara bertahap.
       ===================================================== */

    function compressImage(file) {
        return new Promise((resolve, reject) => {
            const allowedTypes = [
                "image/jpeg",
                "image/png",
                "image/webp"
            ];

            if (!file || !allowedTypes.includes(file.type)) {
                reject(new Error(
                    "Gunakan gambar JPG, PNG, atau WEBP."
                ));
                return;
            }

            const MAX_OUTPUT = 950000;
            const MAX_ORIGINAL = 700000;

            const reader = new FileReader();

            reader.onerror = () => {
                reject(new Error("Gagal membaca gambar."));
            };

            reader.onload = () => {
                const originalData = reader.result;

                /*
                 * File asli dipertahankan tanpa konversi
                 * apabila ukurannya masih aman.
                 */
                if (file.size <= MAX_ORIGINAL) {
                    resolve(originalData);
                    return;
                }

                const image = new Image();

                image.onerror = () => {
                    reject(new Error("Gambar tidak dapat dibuka."));
                };

                image.onload = () => {
                    let width = image.width;
                    let height = image.height;

                    const MAX_DIMENSION = 2400;

                    const scale = Math.min(
                        1,
                        MAX_DIMENSION / Math.max(width, height)
                    );

                    width = Math.round(width * scale);
                    height = Math.round(height * scale);

                    const canvas = document.createElement("canvas");
                    const context = canvas.getContext("2d");

                    if (!context) {
                        reject(new Error(
                            "Browser tidak mendukung pemrosesan gambar."
                        ));
                        return;
                    }

                    let quality = 0.90;

                    function compress() {
                        canvas.width = width;
                        canvas.height = height;

                        context.fillStyle = "#ffffff";
                        context.fillRect(0, 0, width, height);

                        context.drawImage(
                            image,
                            0,
                            0,
                            width,
                            height
                        );

                        const output = canvas.toDataURL(
                            "image/jpeg",
                            quality
                        );

                        if (output.length <= MAX_OUTPUT) {
                            resolve(output);
                            return;
                        }

                        if (quality > 0.75) {
                            quality -= 0.05;
                            compress();
                            return;
                        }

                        if (Math.max(width, height) > 1200) {
                            width = Math.round(width * 0.85);
                            height = Math.round(height * 0.85);
                            quality = 0.88;

                            compress();
                            return;
                        }

                        reject(new Error(
                            "Gambar terlalu besar. Gunakan gambar dengan ukuran lebih kecil."
                        ));
                    }

                    compress();
                };

                image.src = originalData;
            };

            reader.readAsDataURL(file);
        });
    }

    /* =====================================================
       MEMUAT DATA SOROTAN
       ===================================================== */

    async function loadItems() {
        const container = $("highlightList");

        if (!container) return;

        container.innerHTML = `
            <div class="notice">
                Memuat data Sorotan RAPI...
            </div>
        `;

        try {
            const result = await request(
                "/admin/highlights"
            );

            items = Array.isArray(result.data)
                ? result.data
                : [];

            renderItems();

        } catch (error) {
            container.innerHTML = `
                <div class="notice" style="color:#a52e2e">
                    ${escapeHTML(error.message)}
                </div>
            `;
        }
    }

    /* =====================================================
       MENAMPILKAN DAFTAR SOROTAN
       ===================================================== */

    function renderItems() {
        const container = $("highlightList");

        if (!container) return;

        if (!items.length) {
            container.innerHTML = `
                <div class="dashboard-message">
                    Belum ada Sorotan RAPI yang diterbitkan.
                    Silakan tambahkan publikasi pertama.
                </div>
            `;

            return;
        }

        container.innerHTML = items.map(item => {
            const active = Number(item.is_active) === 1;

            return `
                <article class="admin-row"
                    style="align-items:flex-start">

                    <img
                        src="${escapeHTML(item.image_url)}"
                        alt="${escapeHTML(item.title)}"
                        loading="lazy"
                    >

                    <div>
                        <b>${escapeHTML(item.title)}</b>

                        <small>
                            ${active ? "Aktif" : "Nonaktif"}
                            · Urutan ${Number(item.sort_order) || 0}
                        </small>

                        <small>
                            Mulai: ${escapeHTML(formatDate(item.start_at))}
                        </small>

                        <small>
                            Berakhir: ${escapeHTML(formatDate(item.end_at))}
                        </small>

                        <div class="tools" style="margin-top:9px">

                            <button
                                class="subtle"
                                type="button"
                                data-edit="${escapeHTML(item.id)}"
                            >
                                Edit
                            </button>

                            <button
                                class="subtle"
                                type="button"
                                data-toggle="${escapeHTML(item.id)}"
                            >
                                ${active ? "Nonaktifkan" : "Aktifkan"}
                            </button>

                            <button
                                class="subtle danger"
                                type="button"
                                data-delete="${escapeHTML(item.id)}"
                            >
                                Hapus
                            </button>

                        </div>
                    </div>
                </article>
            `;
        }).join("");

        container.querySelectorAll("[data-edit]").forEach(button => {
            button.addEventListener("click", () => {
                editItem(button.dataset.edit);
            });
        });

        container.querySelectorAll("[data-toggle]").forEach(button => {
            button.addEventListener("click", () => {
                toggleItem(button.dataset.toggle);
            });
        });

        container.querySelectorAll("[data-delete]").forEach(button => {
            button.addEventListener("click", () => {
                deleteItem(button.dataset.delete);
            });
        });
    }

    /* =====================================================
       EDIT SOROTAN
       ===================================================== */

    function editItem(id) {
        const item = items.find(entry => entry.id === id);

        if (!item) return;

        editingId = id;
        selectedImage = "";

        $("highlightEditId").value = id;
        $("highlightTitle").value = item.title || "";
        $("highlightDescription").value = item.description || "";
        $("highlightLink").value = item.link_url || "";
        $("highlightStart").value = item.start_at || "";
        $("highlightEnd").value = item.end_at || "";
        $("highlightOrder").value = Number(item.sort_order) || 0;

        $("highlightActive").checked =
            Number(item.is_active) === 1;

        $("highlightPreviewImage").src = item.image_url;
        $("highlightPreview").hidden = false;

        $("highlightFormTitle").textContent =
            "Edit Sorotan RAPI";

        $("highlightSubmit").textContent =
            "Simpan Perubahan";

        $("highlightCancel").hidden = false;

        message(
            "Mode edit aktif. Gambar lama tetap digunakan jika tidak diganti."
        );

        $("highlightForm").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    /* =====================================================
       AKTIF / NONAKTIF
       ===================================================== */

    async function toggleItem(id) {
        const item = items.find(entry => entry.id === id);

        if (!item) return;

        try {
            await request(
                "/highlights/" + encodeURIComponent(id),
                {
                    method: "PUT",
                    body: JSON.stringify({
                        title: item.title,
                        description: item.description || "",
                        linkUrl: item.link_url || "",
                        startAt: item.start_at || "",
                        endAt: item.end_at || "",
                        sortOrder: Number(item.sort_order) || 0,
                        isActive: Number(item.is_active) !== 1
                    })
                }
            );

            message("Status Sorotan berhasil diperbarui.");

            await loadItems();

        } catch (error) {
            message(error.message, true);
        }
    }

    /* =====================================================
       HAPUS SOROTAN
       ===================================================== */

    async function deleteItem(id) {
        const item = items.find(entry => entry.id === id);

        if (!item) return;

        if (!confirm(
            "Hapus Sorotan \"" + item.title + "\" secara permanen?"
        )) {
            return;
        }

        try {
            await request(
                "/highlights/" + encodeURIComponent(id),
                {
                    method: "DELETE"
                }
            );

            message("Sorotan berhasil dihapus.");

            await loadItems();

            if (editingId === id) {
                resetForm();
            }

        } catch (error) {
            message(error.message, true);
        }
    }

    /* =====================================================
       SIMPAN / TERBITKAN SOROTAN
       ===================================================== */

    async function submitForm(event) {
        event.preventDefault();

        const button = $("highlightSubmit");

        button.disabled = true;

        message("Menyimpan Sorotan RAPI...");

        try {
            const file = $("highlightImage").files[0];

            if (file) {
                selectedImage = await compressImage(file);
            }

            if (!editingId && !selectedImage) {
                throw new Error(
                    "Pilih gambar Sorotan terlebih dahulu."
                );
            }

            const payload = {
                title: $("highlightTitle").value.trim(),
                description: $("highlightDescription").value.trim(),
                linkUrl: $("highlightLink").value.trim(),
                startAt: $("highlightStart").value,
                endAt: $("highlightEnd").value,
                sortOrder: Number($("highlightOrder").value) || 0,
                isActive: $("highlightActive").checked
            };

            if (selectedImage) {
                payload.image = selectedImage;
            }

            const path = editingId
                ? "/highlights/" + encodeURIComponent(editingId)
                : "/highlights";

            await request(path, {
                method: editingId ? "PUT" : "POST",
                body: JSON.stringify(payload)
            });

            message(
                editingId
                    ? "Sorotan berhasil diperbarui."
                    : "Sorotan berhasil diterbitkan."
            );

            resetForm();

            await loadItems();

        } catch (error) {
            message(error.message, true);

        } finally {
            button.disabled = false;
        }
    }

    /* =====================================================
       INISIALISASI
       ===================================================== */

    function initialize() {
        const form = $("highlightForm");

        if (!form) return;

        form.addEventListener(
            "submit",
            submitForm
        );

        $("highlightCancel").addEventListener(
            "click",
            resetForm
        );

        $("highlightRefresh").addEventListener(
            "click",
            loadItems
        );

        $("highlightImage").addEventListener(
            "change",
            async event => {
                const file = event.target.files[0];

                if (!file) return;

                try {
                    message("Menyiapkan gambar...");

                    selectedImage = await compressImage(file);

                    $("highlightPreviewImage").src = selectedImage;
                    $("highlightPreview").hidden = false;

                    message("Gambar siap digunakan.");

                } catch (error) {
                    selectedImage = "";
                    event.target.value = "";

                    message(error.message, true);
                }
            }
        );

        document.querySelectorAll(
            '[data-module="highlights"]'
        ).forEach(button => {
            button.addEventListener("click", () => {
                if (token()) {
                    loadItems();
                }
            });
        });

        if (token()) {
            loadItems();
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initialize
        );
    } else {
        initialize();
    }

})();
