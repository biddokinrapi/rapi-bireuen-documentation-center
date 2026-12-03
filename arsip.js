/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   ARCHIVE SYSTEM
   VERSION 3.1
   CATEGORY PAGE SUPPORT
   CLOUDFLARE D1 API INTEGRATION
   ========================================================= */

const API = "/api";
const PUBLISHER = "Biddokin (JZ01AQI)";

const $ = id => document.getElementById(id);

let all = [];

const params = new URLSearchParams(window.location.search);
const requestedCategory = params.get("kategori") || "";


/* =========================================================
   1. UTILITAS
   ========================================================= */

function esc(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}


function normalize(value = "") {
    return String(value).trim().toLowerCase();
}


function dval(value = "") {
    const date = new Date((value || "") + "T00:00:00");

    return isNaN(date.getTime())
        ? new Date(0)
        : date;
}


function fullDate(value = "") {
    if (!value) {
        return "Tanggal tidak dicantumkan";
    }

    return dval(value).toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


/* =========================================================
   2. FOTO DOKUMENTASI
   ========================================================= */

function getPhotos(post) {
    if (
        Array.isArray(post.photos) &&
        post.photos.length > 0
    ) {
        return post.photos.filter(photo => {
            return photo &&
                typeof photo.image === "string" &&
                photo.image.length > 0;
        });
    }

    if (
        typeof post.image === "string" &&
        post.image.length > 0
    ) {
        return [{
            image: post.image,
            caption: ""
        }];
    }

    return [];
}


function getCover(post) {
    const photos = getPhotos(post);

    if (!photos.length) {
        return "";
    }

    const index = Number(post.coverIndex);

    if (
        Number.isInteger(index) &&
        index >= 0 &&
        index < photos.length
    ) {
        return photos[index].image;
    }

    return photos[0].image;
}


/* =========================================================
   3. INISIALISASI KATEGORI DARI URL
   ========================================================= */

function initializeCategory() {
    const categoryFilter = $("categoryFilter");

    if (!categoryFilter || !requestedCategory) {
        return;
    }

    const matchingOption = Array.from(
        categoryFilter.options
    ).find(option => {
        return normalize(option.value || option.textContent) ===
            normalize(requestedCategory);
    });

    if (matchingOption) {
        categoryFilter.value = matchingOption.value ||
            matchingOption.textContent.trim();
    }
}


function updatePageHeading() {
    const title = document.querySelector(".archive-heading h1");
    const description = document.querySelector(".archive-heading p");

    if (!requestedCategory) {
        if (title) {
            title.textContent = "Seluruh Dokumentasi";
        }

        if (description) {
            description.textContent =
                "Arsip kegiatan RAPI Kabupaten Bireuen berdasarkan hari, tanggal, dan tahun pelaksanaan.";
        }

        return;
    }

    if (title) {
        title.textContent = "Dokumentasi " + requestedCategory;
    }

    if (description) {
        description.textContent =
            "Arsip dokumentasi kegiatan kategori " +
            requestedCategory +
            " di RAPI Kabupaten Bireuen.";
    }
}


/* =========================================================
   4. FILTER TAHUN
   ========================================================= */

function populateYears() {
    const yearFilter = $("yearFilter");

    if (!yearFilter) return;

    const selectedYear = yearFilter.value;

    const years = [
        ...new Set(
            all
                .map(post => String(post.date || "").slice(0, 4))
                .filter(year => /^\d{4}$/.test(year))
        )
    ].sort().reverse();

    yearFilter.innerHTML = `
        <option value="">Semua Tahun</option>

        ${years.map(year => `
            <option value="${esc(year)}">${esc(year)}</option>
        `).join("")}
    `;

    if (years.includes(selectedYear)) {
        yearFilter.value = selectedYear;
    }
}


/* =========================================================
   5. PESAN KOSONG
   ========================================================= */

function emptyMessage() {
    const search = $("search");
    const year = $("yearFilter");

    const hasSearch = search && search.value.trim();
    const hasYear = year && year.value;

    if (hasSearch || hasYear) {
        return "Tidak ditemukan dokumentasi yang sesuai dengan pencarian atau filter.";
    }

    if (requestedCategory) {
        return `
            Dokumentasi kategori
            <strong>${esc(requestedCategory)}</strong>
            belum tersedia.
            <br><br>
            Dokumentasi akan ditampilkan di sini
            setelah diterbitkan oleh BIDDOKIN RAPI Bireuen.
            <br><br>
            <a href="arsip.html" class="btn archive-btn">
                ← Lihat Seluruh Dokumentasi
            </a>
        `;
    }

    return "Belum ada dokumentasi yang sesuai dengan pencarian.";
}


/* =========================================================
   6. RENDER ARSIP
   ========================================================= */

function render() {
    const searchInput = $("search");
    const yearInput = $("yearFilter");
    const categoryInput = $("categoryFilter");
    const archiveList = $("archiveList");

    if (!archiveList) return;

    const q = searchInput
        ? searchInput.value.toLowerCase().trim()
        : "";

    const year = yearInput
        ? yearInput.value
        : "";

    const category = categoryInput
        ? categoryInput.value
        : "";

    const list = all
        .filter(post => {
            const searchableText = [
                post.title,
                post.description,
                post.location,
                post.category,
                post.people,
                post.activity
            ].join(" ").toLowerCase();

            return (
                (!year || String(post.date || "").startsWith(year)) &&
                (!category || normalize(post.category) === normalize(category)) &&
                (!q || searchableText.includes(q)) &&
                Boolean(getCover(post))
            );
        })
        .sort((a, b) => {
            const dateDifference =
                dval(b.date) - dval(a.date);

            if (dateDifference !== 0) {
                return dateDifference;
            }

            return String(b.createdAt || "")
                .localeCompare(String(a.createdAt || ""));
        });


    /* KELOMPOKKAN BERDASARKAN TANGGAL */

    const groups = {};

    list.forEach(post => {
        const date = post.date || "";
        const key = date || "tanpa-tanggal";

        if (!groups[key]) {
            groups[key] = [];
        }

        groups[key].push(post);
    });


    /* JIKA TIDAK ADA DATA */

    const dates = Object.keys(groups);

    if (!dates.length) {
        archiveList.innerHTML = `
            <div class="empty-archive">
                ${emptyMessage()}
            </div>
        `;

        return;
    }


    /* TAMPILKAN DOKUMENTASI */

    archiveList.innerHTML = dates.map(date => {
        const posts = groups[date];

        return `
            <section class="archive-day">

                <div class="archive-day-title">

                    <h2>
                        ${esc(fullDate(
                            date === "tanpa-tanggal" ? "" : date
                        ))}
                    </h2>

                    <span>
                        ${posts.length} kegiatan
                    </span>

                </div>

                <div class="archive-grid">

                    ${posts.map(post => {
                        const cover = getCover(post);
                        const photoCount = getPhotos(post).length;

                        return `
                            <a
                                class="archive-card"
                                href="detail.html?id=${encodeURIComponent(post.id)}"
                            >

                                <img
                                    src="${esc(cover)}"
                                    alt="${esc(post.title || "Dokumentasi RAPI Bireuen")}"
                                    loading="lazy"
                                >

                                <div class="archive-card-content">

                                    <div class="post-meta">
                                        ${esc(post.category || "Dokumentasi")}

                                        ${
                                            post.location
                                                ? " · " + esc(post.location)
                                                : ""
                                        }
                                    </div>

                                    <div class="publisher">
                                        Published by

                                        <strong>
                                            ${esc(post.publisher || PUBLISHER)}
                                        </strong>
                                    </div>

                                    <h3>
                                        ${esc(post.title || "Dokumentasi Kegiatan")}
                                    </h3>

                                    <p>
                                        ${esc(post.description || "")}
                                    </p>

                                    <span class="more">
                                        Lihat dokumentasi

                                        ${
                                            photoCount > 1
                                                ? ` · ${photoCount} foto`
                                                : ""
                                        }

                                        →
                                    </span>

                                </div>

                            </a>
                        `;
                    }).join("")}

                </div>

            </section>
        `;
    }).join("");
}


/* =========================================================
   7. MEMUAT DATA DARI DATABASE
   ========================================================= */

async function loadPosts() {
    const archiveList = $("archiveList");

    if (archiveList) {
        archiveList.innerHTML = `
            <div class="empty-archive">
                Memuat arsip dokumentasi RAPI Bireuen...
            </div>
        `;
    }

    try {
        const response = await fetch(API + "/posts", {
            method: "GET",
            headers: {
                "Accept": "application/json"
            }
        });

        if (!response.ok) {
            throw new Error("Gagal mengambil data arsip.");
        }

        const result = await response.json();

        if (!result.success || !Array.isArray(result.data)) {
            throw new Error("Format data server tidak sesuai.");
        }

        all = result.data;

        populateYears();

        render();

    } catch (error) {
        console.error("Gagal memuat arsip:", error);

        if (archiveList) {
            archiveList.innerHTML = `
                <div class="empty-archive">
                    Arsip dokumentasi belum dapat dimuat.
                    Silakan periksa koneksi internet dan coba kembali.
                </div>
            `;
        }
    }
}


/* =========================================================
   8. AKTIFKAN PENCARIAN DAN FILTER
   ========================================================= */

["search", "yearFilter", "categoryFilter"].forEach(id => {
    const element = $(id);

    if (!element) return;

    element.addEventListener(
        id === "search" ? "input" : "change",
        render
    );
});


/* =========================================================
   9. TAHUN FOOTER
   ========================================================= */

const footerYear = $("year");

if (footerYear) {
    footerYear.textContent = new Date().getFullYear();
}


/* =========================================================
   10. JALANKAN SISTEM
   ========================================================= */

initializeCategory();

updatePageHeading();

loadPosts();
