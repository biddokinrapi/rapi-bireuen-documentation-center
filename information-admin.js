/**
 * RAPI BIREUEN
 * ADMIN - PAPAN INFORMASI
 */

(function () {
    "use strict";

    const $ = id => document.getElementById(id);

    const API = "/api/information";
    const TOKEN_KEY = "rapiAdminToken";

    let informationItems = [];
    let initialized = false;
    let loading = false;

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char]));
    }

    function getToken() {
        return sessionStorage.getItem(TOKEN_KEY) || "";
    }

    async function api(path = "", options = {}) {
        const headers = {
            "Authorization": "Bearer " + getToken()
        };

        if (options.body) {
            headers["Content-Type"] = "application/json";
        }

        const response = await fetch(API + path, {
            ...options,
            headers
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Permintaan gagal."
            );
        }

        return result;
    }

    function localInput(value) {
        if (!value) return "";

        return String(value)
            .replace(" ", "T")
            .slice(0, 16);
    }

    function showMessage(message, error = false) {
        const element = $("informationStatusMessage");

        if (!element) return;

        element.textContent = message;
        element.style.color = error ? "#b42318" : "#08783f";
    }

    function statusLabel(status) {
        const labels = {
            draft: "DRAF",
            published: "DITERBITKAN",
            archived: "ARSIP"
        };

        return labels[status] || status;
    }

    function renderList() {
        const container = $("informationList");

        if (!container) return;

        if (!informationItems.length) {
            container.innerHTML = `
                <div style="
                    padding:24px;
                    text-align:center;
                    color:#78847c;
                    background:#f6f8f6;
                    border-radius:10px;
                ">
                    Belum ada informasi tersimpan.
                </div>
            `;

            return;
        }

        container.innerHTML = informationItems.map(item => `
            <article style="
                padding:16px;
                margin-bottom:12px;
                border:1px solid #e1e8e2;
                border-radius:12px;
                background:#fff;
            ">

                <div style="
                    display:flex;
                    justify-content:space-between;
                    gap:10px;
                    flex-wrap:wrap;
                    margin-bottom:8px;
                ">

                    <span style="
                        font-size:11px;
                        font-weight:800;
                        color:#267044;
                    ">
                        ${escapeHTML(item.category)}
                    </span>

                    <span style="
                        font-size:10px;
                        font-weight:800;
                        color:#64736a;
                    ">
                        ${statusLabel(item.status)}
                    </span>

                </div>

                <h3 style="
                    margin:0 0 8px;
                    font-size:16px;
                ">
                    ${escapeHTML(item.title)}
                </h3>

                <p style="
                    margin:0 0 12px;
                    color:#64736a;
                    font-size:13px;
                    line-height:1.6;
                ">
                    ${escapeHTML(item.summary || item.content.slice(0, 180))}
                </p>

                <div style="
                    display:flex;
                    gap:8px;
                    flex-wrap:wrap;
                ">

                    <button
                        type="button"
                        class="subtle"
                        data-information-edit="${escapeHTML(item.id)}"
                    >
                        ✎ Edit
                    </button>

                    <button
                        type="button"
                        class="subtle danger"
                        data-information-delete="${escapeHTML(item.id)}"
                    >
                        Hapus
                    </button>

                </div>

            </article>
        `).join("");
    }

    async function loadInformation() {
        if (loading) return;

        loading = true;

        const container = $("informationList");

        if (container) {
            container.textContent = "Memuat informasi...";
        }

        try {
            const result = await api();

            informationItems = Array.isArray(result.data)
                ? result.data
                : [];

            renderList();

        } catch (error) {
            if (container) {
                container.textContent = error.message;
            }

        } finally {
            loading = false;
        }
    }

    function resetForm() {
        $("informationForm").reset();

        $("informationEditId").value = "";

        $("informationFormTitle").textContent =
            "Buat Informasi Baru";

        $("informationSubmit").textContent =
            "Simpan Informasi";

        $("informationCancel").hidden = true;

        showMessage("");
    }

    function editInformation(id) {
        const item = informationItems.find(
            entry => entry.id === id
        );

        if (!item) return;

        $("informationEditId").value = item.id;
        $("informationTitle").value = item.title;
        $("informationCategory").value = item.category || "Umum";
        $("informationPriority").value = String(item.priority || 0);
        $("informationSummary").value = item.summary || "";
        $("informationContent").value = item.content || "";
        $("informationPublishAt").value = localInput(item.publishAt);
        $("informationExpireAt").value = localInput(item.expireAt);
        $("informationStatus").value = item.status;

        $("informationFormTitle").textContent =
            "Edit Informasi";

        $("informationSubmit").textContent =
            "Simpan Perubahan";

        $("informationCancel").hidden = false;

        $("informationFormTitle").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    async function deleteInformation(id) {
        const item = informationItems.find(
            entry => entry.id === id
        );

        if (!item) return;

        if (!confirm(
            `Hapus informasi "${item.title}" secara permanen?`
        )) {
            return;
        }

        try {
            const result = await api("/" + encodeURIComponent(id), {
                method: "DELETE"
            });

            showMessage(result.message);

            await loadInformation();

        } catch (error) {
            showMessage(error.message, true);
        }
    }

    function toServerDate(value) {
        return value ? value.replace("T", " ") + ":00" : null;
    }

    async function submitForm(event) {
        event.preventDefault();

        const id = $("informationEditId").value;

        const data = {
            title: $("informationTitle").value.trim(),
            category: $("informationCategory").value,
            priority: Number($("informationPriority").value),
            summary: $("informationSummary").value.trim(),
            content: $("informationContent").value.trim(),
            publishAt: toServerDate($("informationPublishAt").value),
            expireAt: toServerDate($("informationExpireAt").value),
            status: $("informationStatus").value
        };

        const button = $("informationSubmit");

        button.disabled = true;
        button.textContent = "Menyimpan...";

        try {
            const result = await api(
                id ? "/" + encodeURIComponent(id) : "",
                {
                    method: id ? "PUT" : "POST",
                    body: JSON.stringify(data)
                }
            );

            showMessage(result.message);

            resetForm();

            await loadInformation();

        } catch (error) {
            showMessage(error.message, true);

        } finally {
            button.disabled = false;

            if ($("informationEditId").value) {
                button.textContent = "Simpan Perubahan";
            } else {
                button.textContent = "Simpan Informasi";
            }
        }
    }

    function initialize() {
        if (initialized) return;

        if (!$("informationForm")) return;

        initialized = true;

        $("informationForm").addEventListener(
            "submit",
            submitForm
        );

        $("informationCancel").addEventListener(
            "click",
            resetForm
        );

        $("informationRefresh").addEventListener(
            "click",
            loadInformation
        );

        $("informationList").addEventListener(
            "click",
            event => {
                const editButton = event.target.closest(
                    "[data-information-edit]"
                );

                const deleteButton = event.target.closest(
                    "[data-information-delete]"
                );

                if (editButton) {
                    editInformation(
                        editButton.dataset.informationEdit
                    );
                }

                if (deleteButton) {
                    deleteInformation(
                        deleteButton.dataset.informationDelete
                    );
                }
            }
        );

        loadInformation();
    }

    document.addEventListener("click", event => {
        const button = event.target.closest(
            '[data-module="information"]'
        );

        if (button) {
            initialize();
            loadInformation();
        }
    });

    document.addEventListener("DOMContentLoaded", initialize);

})();
