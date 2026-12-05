/**
 * RAPI BIREUEN
 * PUBLIC INFORMATION DISPLAY
 */

(function () {
    "use strict";

    const API = "/api/information";
    const container = document.getElementById("announcements");

    if (!container) return;

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char]));
    }

    function formatContent(value) {
        return escapeHTML(value).replace(/\n/g, "<br>");
    }

    function render(items) {
        if (!items.length) {
            container.innerHTML = `
                <div style="
                    padding:18px;
                    margin-top:18px;
                    background:#f7f9f7;
                    border-radius:10px;
                    color:#68766d;
                    font-size:12px;
                ">
                    Belum ada informasi terbaru dari
                    RAPI Kabupaten Bireuen.
                </div>
            `;
            return;
        }

        container.innerHTML = items.map(item => `
            <article class="public-information-card">

                <div style="
                    display:flex;
                    align-items:center;
                    justify-content:space-between;
                    gap:10px;
                    flex-wrap:wrap;
                    margin-bottom:9px;
                ">
                    <span style="
                        color:#087542;
                        font-size:10px;
                        font-weight:800;
                        text-transform:uppercase;
                        letter-spacing:.5px;
                    ">
                        ${escapeHTML(item.category || "Umum")}
                    </span>

                    ${Number(item.priority) === 1 ? `
                        <span style="
                            background:#fff1d6;
                            color:#8a5a00;
                            padding:4px 8px;
                            border-radius:5px;
                            font-size:9px;
                            font-weight:800;
                        ">
                            PENTING
                        </span>
                    ` : ""}
                </div>

                <h3 style="
                    margin:0 0 8px;
                    font-size:15px;
                    line-height:1.5;
                    color:#183b29;
                ">
                    ${escapeHTML(item.title)}
                </h3>

                <p style="
                    margin:0;
                    font-size:12px;
                    line-height:1.7;
                    color:#68766d;
                ">
                    ${escapeHTML(item.summary || item.content.slice(0, 180))}
                </p>

                <details style="margin-top:12px">

                    <summary style="
                        cursor:pointer;
                        color:#087542;
                        font-size:11px;
                        font-weight:800;
                    ">
                        Baca selengkapnya
                    </summary>

                    <div style="
                        margin-top:12px;
                        padding-top:12px;
                        border-top:1px solid #e1e8e2;
                        color:#43564a;
                        font-size:12px;
                        line-height:1.8;
                        overflow-wrap:anywhere;
                    ">
                        ${formatContent(item.content)}
                    </div>

                </details>

            </article>
        `).join("");
    }

    async function loadInformation() {
        container.innerHTML = `
            <div style="
                padding:18px;
                color:#68766d;
                font-size:12px;
            ">
                Memuat informasi terbaru...
            </div>
        `;

        try {
            const response = await fetch(API, {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                },
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error("Gagal mengambil informasi.");
            }

            const result = await response.json();

            if (!result.success || !Array.isArray(result.data)) {
                throw new Error("Data informasi tidak valid.");
            }

            render(result.data);

        } catch (error) {
            console.error("Informasi publik:", error);

            container.innerHTML = `
                <div style="
                    padding:18px;
                    background:#fff5f5;
                    border-radius:10px;
                    color:#a52e2e;
                    font-size:12px;
                ">
                    Informasi belum dapat dimuat.
                    Silakan coba kembali beberapa saat lagi.
                </div>
            `;
        }
    }

    loadInformation();

})();
