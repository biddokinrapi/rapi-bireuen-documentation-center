/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   DASHBOARD UTAMA
   VERSION 1.0
   ========================================================= */

(function () {
    "use strict";

    const API = "/api/posts";

    const CATEGORIES = [
        "Organisasi",
        "Sosial & Kemanusiaan",
        "Komunikasi Radio",
        "Pelatihan",
        "Kegiatan Masyarakat",
        "Penanggulangan Bencana",
        "Lainnya"
    ];

    let dashboardLoaded = false;
    let isLoading = false;

    /* =====================================================
       1. UTILITIES
       ===================================================== */

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char]));
    }

    function formatDate(value) {
        if (!value) return "-";

        const date = new Date(value + "T00:00:00");

        if (Number.isNaN(date.getTime())) {
            return value;
        }

        return new Intl.DateTimeFormat("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(date);
    }

    function getPhotos(post) {
        if (Array.isArray(post.photos)) {
            return post.photos;
        }

        if (post.image) {
            return [{ image: post.image }];
        }

        return [];
    }

    function getCover(post) {
        const photos = getPhotos(post);

        if (!photos.length) return "";

        const index = Number.isInteger(post.coverIndex)
            ? post.coverIndex
            : 0;

        return photos[index]?.image || photos[0].image || "";
    }

    function getDateValue(post) {
        return String(post.date || post.createdAt || "");
    }

    /* =====================================================
       2. DASHBOARD STYLES
       ===================================================== */

    function addStyles() {
        if (document.getElementById("dashboardStyles")) {
            return;
        }

        const style = document.createElement("style");

        style.id = "dashboardStyles";

        style.textContent = `
            .dashboard-stats {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 12px;
                margin: 20px 0;
            }

            .dashboard-stat {
                background: #ffffff;
                border: 1px solid #e2ebe4;
                border-radius: 12px;
                padding: 17px;
                min-width: 0;
            }

            .dashboard-stat-label {
                color: #718078;
                font-size: 10px;
                font-weight: 800;
                letter-spacing: .04em;
                margin-bottom: 9px;
            }

            .dashboard-stat-value {
                color: #08783f;
                font-size: 27px;
                font-weight: 900;
                line-height: 1.2;
            }

            .dashboard-stat-note {
                color: #8a968e;
                font-size: 10px;
                margin-top: 6px;
            }

            .dashboard-section {
                margin-top: 25px;
            }

            .dashboard-section-head {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 10px;
                margin-bottom: 13px;
            }

            .dashboard-section-head h3 {
                margin: 0;
                color: #173d2a;
                font-size: 15px;
            }

            .dashboard-refresh {
                border: 1px solid #cfe1d4;
                background: #f3faf5;
                color: #08783f;
                border-radius: 7px;
                padding: 8px 11px;
                font-size: 10px;
                font-weight: 800;
                cursor: pointer;
            }

            .dashboard-refresh:disabled {
                opacity: .5;
                cursor: wait;
            }

            .dashboard-category-list {
                display: grid;
                gap: 13px;
            }

            .dashboard-category-item {
                display: grid;
                grid-template-columns: minmax(100px, 1fr) 2fr 35px;
                align-items: center;
                gap: 10px;
            }

            .dashboard-category-name {
                color: #53635a;
                font-size: 11px;
                font-weight: 700;
            }

            .dashboard-progress {
                height: 8px;
                background: #edf3ef;
                border-radius: 20px;
                overflow: hidden;
            }

            .dashboard-progress span {
                display: block;
                height: 100%;
                background: #159653;
                border-radius: 20px;
                transition: width .3s ease;
            }

            .dashboard-category-count {
                text-align: right;
                color: #08783f;
                font-size: 11px;
                font-weight: 900;
            }

            .dashboard-latest {
                display: grid;
                gap: 10px;
            }

            .dashboard-latest-item {
                display: grid;
                grid-template-columns: 75px minmax(0, 1fr);
                gap: 12px;
                align-items: center;
                padding: 10px;
                border: 1px solid #e5ece7;
                border-radius: 10px;
                background: #fff;
            }

            .dashboard-latest-item img {
                width: 75px;
                height: 65px;
                object-fit: cover;
                border-radius: 7px;
                background: #edf2ee;
            }

            .dashboard-latest-title {
                color: #234332;
                font-size: 12px;
                font-weight: 800;
                line-height: 1.5;
                margin-bottom: 5px;
            }

            .dashboard-latest-meta {
                color: #839087;
                font-size: 10px;
                line-height: 1.5;
            }

            .dashboard-message {
                padding: 17px;
                border-radius: 9px;
                background: #f5f8f6;
                color: #718078;
                font-size: 11px;
                line-height: 1.7;
                text-align: center;
            }

            .dashboard-error {
                background: #fff3f1;
                border: 1px solid #f1d3ce;
                color: #a52e2e;
            }

            @media (min-width: 600px) {
                .dashboard-stats {
                    grid-template-columns: repeat(4, minmax(0, 1fr));
                }
            }

            @media (max-width: 380px) {
                .dashboard-category-item {
                    grid-template-columns: 1fr 1.2fr 25px;
                    gap: 6px;
                }

                .dashboard-category-name {
                    font-size: 9px;
                }

                .dashboard-stat {
                    padding: 13px;
                }

                .dashboard-stat-value {
                    font-size: 23px;
                }
            }
        `;

        document.head.appendChild(style);
    }

    /* =====================================================
       3. CREATE DASHBOARD AREA
       ===================================================== */

    function createDashboard() {
        const overview = document.getElementById("module-overview");

        if (!overview) return null;

        let dashboard = document.getElementById("dashboardData");

        if (dashboard) return dashboard;

        const intro = overview.querySelector(".module-intro");

        if (!intro) return null;

        dashboard = document.createElement("div");
        dashboard.id = "dashboardData";

        dashboard.innerHTML = `
            <div class="dashboard-section-head">
                <h3>Ringkasan Website</h3>

                <button
                    type="button"
                    class="dashboard-refresh"
                    id="dashboardRefresh"
                >
                    ↻ Perbarui Data
                </button>
            </div>

            <div id="dashboardMessage" class="dashboard-message">
                Mengambil data dokumentasi...
            </div>

            <div id="dashboardContent" hidden>

                <div class="dashboard-stats">

                    <div class="dashboard-stat">
                        <div class="dashboard-stat-label">
                            TOTAL DOKUMENTASI
                        </div>

                        <div
                            class="dashboard-stat-value"
                            id="statPosts"
                        >0</div>

                        <div class="dashboard-stat-note">
                            Publikasi diterbitkan
                        </div>
                    </div>

                    <div class="dashboard-stat">
                        <div class="dashboard-stat-label">
                            TOTAL FOTO
                        </div>

                        <div
                            class="dashboard-stat-value"
                            id="statPhotos"
                        >0</div>

                        <div class="dashboard-stat-note">
                            Foto dokumentasi
                        </div>
                    </div>

                    <div class="dashboard-stat">
                        <div class="dashboard-stat-label">
                            KATEGORI AKTIF
                        </div>

                        <div
                            class="dashboard-stat-value"
                            id="statCategories"
                        >0</div>

                        <div class="dashboard-stat-note">
                            Kategori terisi
                        </div>
                    </div>

                    <div class="dashboard-stat">
                        <div class="dashboard-stat-label">
                            PUBLIKASI TERBARU
                        </div>

                        <div
                            class="dashboard-stat-value"
                            id="statLatest"
                        >-</div>

                        <div class="dashboard-stat-note">
                            Berdasarkan tanggal kegiatan
                        </div>
                    </div>

                </div>

                <div class="dashboard-section">

                    <div class="dashboard-section-head">
                        <h3>Dokumentasi per Kategori</h3>
                    </div>

                    <div
                        class="dashboard-category-list"
                        id="dashboardCategories"
                    ></div>

                </div>

                <div class="dashboard-section">

                    <div class="dashboard-section-head">
                        <h3>Dokumentasi Terbaru</h3>
                    </div>

                    <div
                        class="dashboard-latest"
                        id="dashboardLatest"
                    ></div>

                </div>

            </div>
        `;

        intro.insertAdjacentElement("afterend", dashboard);

        const refreshButton = document.getElementById("dashboardRefresh");

        if (refreshButton) {
            refreshButton.addEventListener("click", loadDashboard);
        }

        return dashboard;
    }

    /* =====================================================
       4. RENDER STATISTICS
       ===================================================== */

    function renderStatistics(posts) {
        const totalPhotos = posts.reduce((total, post) => {
            return total + getPhotos(post).length;
        }, 0);

        const usedCategories = CATEGORIES.filter(category => {
            return posts.some(post => post.category === category);
        });

        document.getElementById("statPosts").textContent =
            posts.length.toLocaleString("id-ID");

        document.getElementById("statPhotos").textContent =
            totalPhotos.toLocaleString("id-ID");

        document.getElementById("statCategories").textContent =
            usedCategories.length.toLocaleString("id-ID");

        const latestDate = posts.length
            ? getDateValue(posts[0])
            : "";

        document.getElementById("statLatest").textContent =
            latestDate ? latestDate.slice(0, 4) : "-";
    }

    /* =====================================================
       5. RENDER CATEGORY STATISTICS
       ===================================================== */

    function renderCategories(posts) {
        const container = document.getElementById(
            "dashboardCategories"
        );

        const counts = CATEGORIES.map(category => ({
            name: category,
            count: posts.filter(post => {
                return post.category === category;
            }).length
        }));

        const max = Math.max(
            1,
            ...counts.map(item => item.count)
        );

        container.innerHTML = counts.map(item => {
            const percentage = Math.round(
                (item.count / max) * 100
            );

            return `
                <div class="dashboard-category-item">

                    <div class="dashboard-category-name">
                        ${escapeHTML(item.name)}
                    </div>

                    <div class="dashboard-progress">
                        <span style="width:${percentage}%"></span>
                    </div>

                    <div class="dashboard-category-count">
                        ${item.count}
                    </div>

                </div>
            `;
        }).join("");
    }

    /* =====================================================
       6. RENDER LATEST DOCUMENTATION
       ===================================================== */

    function renderLatest(posts) {
        const container = document.getElementById(
            "dashboardLatest"
        );

        if (!posts.length) {
            container.innerHTML = `
                <div class="dashboard-message">
                    Belum ada dokumentasi yang diterbitkan.
                </div>
            `;

            return;
        }

        const latest = posts.slice(0, 5);

        container.innerHTML = latest.map(post => {
            const cover = getCover(post);

            const photoHTML = cover
                ? `
                    <img
                        src="${escapeHTML(cover)}"
                        alt="Foto dokumentasi"
                        loading="lazy"
                    >
                `
                : `
                    <div class="dashboard-message">
                        Tanpa foto
                    </div>
                `;

            return `
                <div class="dashboard-latest-item">

                    ${photoHTML}

                    <div>

                        <div class="dashboard-latest-title">
                            ${escapeHTML(post.title)}
                        </div>

                        <div class="dashboard-latest-meta">
                            ${escapeHTML(post.category || "Lainnya")}
                            <br>
                            ${escapeHTML(formatDate(getDateValue(post)))}
                        </div>

                    </div>

                </div>
            `;
        }).join("");
    }

    /* =====================================================
       7. LOAD DASHBOARD DATA
       ===================================================== */

    async function loadDashboard() {
        if (isLoading) return;

        const dashboard = createDashboard();

        if (!dashboard) return;

        const message = document.getElementById(
            "dashboardMessage"
        );

        const content = document.getElementById(
            "dashboardContent"
        );

        const refreshButton = document.getElementById(
            "dashboardRefresh"
        );

        isLoading = true;

        if (refreshButton) {
            refreshButton.disabled = true;
            refreshButton.textContent = "Memuat...";
        }

        if (!dashboardLoaded) {
            message.hidden = false;
            message.textContent = "Mengambil data dokumentasi...";
            content.hidden = true;
        }

        try {
            const response = await fetch(API, {
                method: "GET",
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error(
                    "Server mengembalikan status " + response.status
                );
            }

            const result = await response.json();

            if (!result.success || !Array.isArray(result.data)) {
                throw new Error("Format data dari server tidak sesuai.");
            }

            const posts = result.data.slice().sort((a, b) => {
                return getDateValue(b).localeCompare(getDateValue(a));
            });

            renderStatistics(posts);
            renderCategories(posts);
            renderLatest(posts);

            message.hidden = true;
            content.hidden = false;

            dashboardLoaded = true;

        } catch (error) {
            message.hidden = false;
            message.classList.add("dashboard-error");

            message.textContent =
                "Gagal mengambil data dashboard. " +
                error.message +
                " Silakan tekan Perbarui Data.";

            content.hidden = true;

        } finally {
            isLoading = false;

            if (refreshButton) {
                refreshButton.disabled = false;
                refreshButton.textContent = "↻ Perbarui Data";
            }
        }
    }

    /* =====================================================
       8. INITIALIZATION
       ===================================================== */

    function initializeDashboard() {
        addStyles();
        createDashboard();
        loadDashboard();
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initializeDashboard
        );
    } else {
        initializeDashboard();
    }

})();
