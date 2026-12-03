/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   HOMEPAGE DOCUMENTATION SYSTEM
   VERSION 3.1
   CLOUDFLARE D1 API INTEGRATION
   ========================================================= */

const API = "/api";
const PUBLISHER = "Biddokin (JZ01AQI)";

const postsEl = document.getElementById("posts");
const emptyNote = document.getElementById("emptyNote");

let posts = [];
let activeCategory = "";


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


function dateValue(value = "") {
    const date = new Date((value || "") + "T00:00:00");

    return isNaN(date.getTime())
        ? new Date(0)
        : date;
}


function prettyDate(value = "") {
    const date = dateValue(value);

    return date.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


/* =========================================================
   2. MEMBACA FOTO DOKUMENTASI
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


/* =========================================================
   3. FOTO SAMPUL
   ========================================================= */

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
   4. URUTAN DOKUMENTASI TERBARU
   ========================================================= */

function sortPosts(list) {

    return list.slice().sort((a, b) => {

        const dateDifference =
            dateValue(b.date) - dateValue(a.date);

        if (dateDifference !== 0) {
            return dateDifference;
        }

        return String(b.createdAt || "")
            .localeCompare(String(a.createdAt || ""));
    });
}


/* =========================================================
   5. INFORMASI FILTER KATEGORI
   ========================================================= */

let filterInfo = document.getElementById("categoryFilterInfo");

if (!filterInfo && postsEl) {

    filterInfo = document.createElement("div");

    filterInfo.id = "categoryFilterInfo";

    filterInfo.style.cssText = `
        display:none;
        margin:0 0 16px;
        padding:12px 15px;
        background:#edf5ef;
        border:1px solid #d9e8dc;
        border-radius:10px;
        color:#244c35;
        font-size:12px;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        flex-wrap:wrap;
    `;

    postsEl.parentNode.insertBefore(filterInfo, postsEl);
}


/* =========================================================
   6. FILTER DOKUMENTASI BERDASARKAN KATEGORI
   ========================================================= */

function filterPostsByCategory(list) {

    if (!activeCategory) {
        return list;
    }

    return list.filter(post => {

        const category = String(post.category || "")
            .trim()
            .toLowerCase();

        return category === activeCategory
            .trim()
            .toLowerCase();
    });
}


function setCategory(category = "") {

    activeCategory = category;

    render();

    const documentationSection =
        document.getElementById("posts");

    if (documentationSection) {

        documentationSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }
}


/* =========================================================
   7. MENAMPILKAN DOKUMENTASI
   ========================================================= */

function render() {

    if (!postsEl) return;

    const sortedPosts = sortPosts(posts);

    const filteredPosts =
        filterPostsByCategory(sortedPosts);

    const latestPosts = filteredPosts
        .filter(post => getCover(post))
        .slice(0, 12);


    /* Informasi kategori aktif */

    if (filterInfo) {

        if (activeCategory) {

            filterInfo.style.display = "flex";

            filterInfo.innerHTML = `
                <span>
                    Menampilkan kategori:
                    <strong>${esc(activeCategory)}</strong>
                </span>

                <button
                    type="button"
                    id="resetCategoryFilter"
                    style="
                        border:0;
                        background:#087443;
                        color:white;
                        padding:8px 12px;
                        border-radius:7px;
                        font-size:11px;
                        font-weight:700;
                        cursor:pointer;
                    "
                >
                    Tampilkan Semua
                </button>
            `;

            const resetButton =
                document.getElementById("resetCategoryFilter");

            if (resetButton) {

                resetButton.addEventListener("click", () => {
                    setCategory("");
                });
            }

        } else {

            filterInfo.style.display = "none";
            filterInfo.innerHTML = "";
        }
    }


    /* Kondisi jika dokumentasi kosong */

    if (!latestPosts.length) {

        postsEl.innerHTML = "";

        if (emptyNote) {

            emptyNote.style.display = "block";

            emptyNote.textContent = activeCategory
                ? "Belum ada dokumentasi untuk kategori ini."
                : "Dokumentasi RAPI Bireuen belum tersedia.";
        }

        return;
    }


    /* Menampilkan kartu dokumentasi */

    postsEl.innerHTML = latestPosts.map(post => {

        const cover = getCover(post);
        const photoCount = getPhotos(post).length;

        return `
            <a
                class="photo-card"
                href="detail.html?id=${encodeURIComponent(post.id)}"
            >

                <img
                    src="${esc(cover)}"
                    alt="${esc(post.title || "Dokumentasi RAPI Bireuen")}"
                    loading="lazy"
                >

                <div class="photo-card-content">

                    <div class="post-meta">
                        ${esc(prettyDate(post.date))}
                        ·
                        ${esc(post.category || "Dokumentasi")}
                    </div>

                    <div class="publisher">
                        Published by
                        <strong>${esc(post.publisher || PUBLISHER)}</strong>
                    </div>

                    <h3>
                        ${esc(post.title || "Dokumentasi Kegiatan")}
                    </h3>

                    <p>
                        ${esc(post.description || "")}
                    </p>

                    <span class="more">
                        Lihat dokumentasi
                        ${photoCount > 1
                            ? ` · ${photoCount} foto`
                            : ""
                        }
                        →
                    </span>

                </div>

            </a>
        `;

    }).join("");


    if (emptyNote) {
        emptyNote.style.display = "none";
    }
}


/* =========================================================
   8. INTERAKSI KATEGORI BERANDA
   ========================================================= */

document.querySelectorAll("[data-cat]").forEach(link => {

    link.addEventListener("click", event => {

        const category = link.getAttribute("data-cat");

        if (!category) return;

        event.preventDefault();

        setCategory(category);
    });
});


/* =========================================================
   9. MENU NAVIGASI MOBILE
   ========================================================= */

const hamburger = document.getElementById("hamb");
const navigation = document.getElementById("nav");


function closeMobileMenu() {

    if (!hamburger || !navigation) return;

    navigation.classList.remove("open");

    hamburger.setAttribute("aria-expanded", "false");
}


function toggleMobileMenu() {

    if (!hamburger || !navigation) return;

    const isOpen =
        navigation.classList.toggle("open");

    hamburger.setAttribute(
        "aria-expanded",
        String(isOpen)
    );
}


if (hamburger && navigation) {

    hamburger.setAttribute("aria-expanded", "false");

    hamburger.addEventListener("click", toggleMobileMenu);


    navigation.querySelectorAll("a").forEach(link => {

        link.addEventListener("click", closeMobileMenu);

    });


    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {
            closeMobileMenu();
        }

    });


    document.addEventListener("click", event => {

        const clickedInsideMenu =
            navigation.contains(event.target);

        const clickedHamburger =
            hamburger.contains(event.target);

        if (!clickedInsideMenu && !clickedHamburger) {
            closeMobileMenu();
        }

    });


    window.addEventListener("resize", () => {

        if (window.innerWidth > 850) {
            closeMobileMenu();
        }

    });

}


/* =========================================================
   10. MEMUAT DATA DARI CLOUDFLARE D1
   ========================================================= */

async function loadPosts() {

    if (postsEl) {

        postsEl.innerHTML = `
            <p style="
                font-size:12px;
                color:#68766d;
                padding:15px 0;
            ">
                Memuat dokumentasi RAPI Bireuen...
            </p>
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
            throw new Error("Gagal mengambil dokumentasi.");
        }

        const result = await response.json();

        if (
            !result.success ||
            !Array.isArray(result.data)
        ) {
            throw new Error("Format data server tidak sesuai.");
        }

        posts = result.data;

        render();

    } catch (error) {

        console.error(
            "Gagal memuat dokumentasi:",
            error
        );

        if (postsEl) {

            postsEl.innerHTML = `
                <p style="
                    padding:20px;
                    text-align:center;
                    color:#a52e2e;
                    font-size:12px;
                ">
                    Dokumentasi belum dapat dimuat.
                    Silakan periksa koneksi internet
                    dan coba kembali.
                </p>
            `;
        }

        if (emptyNote) {
            emptyNote.style.display = "none";
        }

    }
}


/* =========================================================
   11. TAHUN FOOTER
   ========================================================= */

const year = document.getElementById("year");

if (year) {
    year.textContent = new Date().getFullYear();
}


/* =========================================================
   12. JALANKAN HALAMAN
   ========================================================= */

loadPosts();
