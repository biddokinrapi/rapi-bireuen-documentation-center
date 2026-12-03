/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   HOMEPAGE DOCUMENTATION SYSTEM
   VERSION 3.0
   CLOUDFLARE D1 API INTEGRATION
   ========================================================= */

const API = "/api";

const PUBLISHER = "Biddokin (JZ01AQI)";

const postsEl = document.getElementById("posts");
const emptyNote = document.getElementById("emptyNote");


/* =========================================================
   1. DATABASE - CLOUDFLARE D1
   ========================================================= */

let posts = [];


async function loadPosts() {

    if (postsEl) {
        postsEl.innerHTML = `
            <p style="font-size:12px;color:#68766d">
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

        if (!result.success || !Array.isArray(result.data)) {
            throw new Error("Format data server tidak sesuai.");
        }

        posts = result.data;

        render();

    } catch (error) {

        console.error("Gagal memuat dokumentasi:", error);

        if (postsEl) {
            postsEl.innerHTML = `
                <p style="
                    padding:20px;
                    text-align:center;
                    color:#a52e2e;
                    font-size:12px;
                ">
                    Dokumentasi belum dapat dimuat.
                    Silakan periksa koneksi internet dan coba kembali.
                </p>
            `;
        }

        if (emptyNote) {
            emptyNote.style.display = "none";
        }

    }
}


/* =========================================================
   2. UTILITAS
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
   3. MEMBACA FOTO DOKUMENTASI
   Mendukung format baru dan dokumentasi lama.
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
   4. MENGAMBIL FOTO SAMPUL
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
   5. URUTAN DOKUMENTASI TERBARU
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
   6. TAMPILKAN DOKUMENTASI DI BERANDA
   ========================================================= */

function render() {

    if (!postsEl) return;

    const list = sortPosts(posts);

    const latestPosts = list
        .filter(post => getCover(post))
        .slice(0, 12);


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


    /* =====================================================
       7. PESAN JIKA BELUM ADA DOKUMENTASI
       ===================================================== */

    if (emptyNote) {

        emptyNote.style.display =
            latestPosts.length ? "none" : "block";

    }

}


/* =========================================================
   8. MENU NAVIGASI MOBILE
   ========================================================= */

const hamburger = document.getElementById("hamb");

const navigation = document.getElementById("nav");

if (hamburger && navigation) {

    hamburger.addEventListener("click", () => {

        navigation.classList.toggle("open");

    });

}


/* =========================================================
   9. TAHUN FOOTER
   ========================================================= */

const year = document.getElementById("year");

if (year) {

    year.textContent = new Date().getFullYear();

}


/* =========================================================
   10. JALANKAN HALAMAN
   ========================================================= */

loadPosts();
