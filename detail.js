/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   DETAIL DOCUMENTATION SYSTEM
   VERSION 3.2
   CLOUDFLARE D1 API INTEGRATION
   NAVIGATION HISTORY FIX
   ========================================================= */

const API = "/api";
const PUBLISHER = "Biddokin (JZ01AQI)";

const container = document.getElementById("detailContent");
const params = new URLSearchParams(location.search);
const postId = params.get("id");

let post = null;
let photos = [];
let currentPhoto = 0;


/* =========================================================
   0. NAVIGASI KEMBALI
   ========================================================= */

if (container) {

    container.addEventListener("click", function (event) {

        const button = event.target.closest("[data-detail-back]");

        if (!button) return;

        const previousPage = document.referrer;

        if (!previousPage) return;

        try {

            const previousURL = new URL(previousPage);

            if (previousURL.origin === window.location.origin) {

                event.preventDefault();

                window.history.back();

            }

        } catch (error) {

            console.warn(
                "Riwayat halaman tidak dapat diperiksa."
            );

        }

    });

}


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


function pretty(value = "") {

    if (!value) {
        return "Tanggal tidak dicantumkan";
    }

    const date = new Date(value + "T00:00:00");

    if (isNaN(date.getTime())) {
        return "Tanggal tidak dicantumkan";
    }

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

function getPhotos(data) {

    if (
        Array.isArray(data.photos) &&
        data.photos.length
    ) {

        return data.photos
            .filter(photo =>
                photo &&
                typeof photo.image === "string" &&
                photo.image.length > 0
            )
            .map(photo => ({
                image: photo.image,
                caption: photo.caption || ""
            }));

    }

    if (
        typeof data.image === "string" &&
        data.image.length > 0
    ) {

        return [{
            image: data.image,
            caption: ""
        }];

    }

    return [];

}


/* =========================================================
   3. MENENTUKAN FOTO SAMPUL
   ========================================================= */

function getCoverIndex(data) {

    const index = Number(data.coverIndex);

    if (
        Number.isInteger(index) &&
        index >= 0 &&
        index < photos.length
    ) {

        return index;

    }

    return 0;

}


/* =========================================================
   4. STYLE GALERI DAN LIGHTBOX
   ========================================================= */

const galleryStyle = document.createElement("style");

galleryStyle.textContent = `

.detail-gallery-section {
    margin-top: 30px;
}

.detail-gallery-title {
    font-size: 21px;
    color: #164c31;
    margin-bottom: 15px;
}

.detail-gallery {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 15px;
}

.detail-gallery-item {
    margin: 0;
    overflow: hidden;
    background: #fff;
    border: 1px solid #e5ebe6;
    border-radius: 12px;
    box-shadow: 0 3px 12px rgba(0,0,0,.045);
}

.detail-gallery-image {
    display: block;
    width: 100%;
    height: 230px;
    object-fit: cover;
    cursor: zoom-in;
    background: #edf1ed;
    transition: transform .25s ease;
}

.detail-gallery-image:hover {
    transform: scale(1.025);
}

.detail-gallery-caption {
    padding: 12px 13px 14px;
    font-size: 13px;
    line-height: 1.65;
    color: #435148;
    white-space: pre-line;
}

.detail-gallery-number {
    display: block;
    margin-bottom: 5px;
    color: #08783f;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .5px;
    text-transform: uppercase;
}

.detail-cover-caption {
    padding: 13px 16px;
    color: #435148;
    background: #f5f8f5;
    border-top: 1px solid #e5ebe6;
    font-size: 13px;
    line-height: 1.65;
    white-space: pre-line;
}

.detail-photo {
    display: block;
    width: 100%;
    max-height: 520px;
    object-fit: cover;
    cursor: zoom-in;
    background: #edf1ed;
}

.detail-content p {
    white-space: pre-line;
    line-height: 1.8;
}

.detail-lightbox {
    position: fixed;
    inset: 0;
    z-index: 99999;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(0,0,0,.94);
}

.detail-lightbox.active {
    display: flex;
}

.lightbox-content {
    width: 100%;
    max-width: 1100px;
    max-height: 95vh;
    display: flex;
    flex-direction: column;
    align-items: center;
}

.lightbox-image {
    display: block;
    max-width: 100%;
    max-height: 72vh;
    object-fit: contain;
}

.lightbox-caption {
    width: 100%;
    max-width: 800px;
    margin-top: 14px;
    color: #fff;
    text-align: center;
    font-size: 14px;
    line-height: 1.6;
}

.lightbox-counter {
    margin-top: 8px;
    color: #c9d5cd;
    font-size: 12px;
}

.lightbox-close {
    position: absolute;
    top: 15px;
    right: 18px;
    border: 0;
    background: transparent;
    color: #fff;
    font-size: 36px;
    cursor: pointer;
}

.lightbox-nav {
    position: absolute;
    top: 45%;
    width: 45px;
    height: 55px;
    border: 0;
    border-radius: 8px;
    background: rgba(255,255,255,.15);
    color: #fff;
    font-size: 30px;
    cursor: pointer;
}

.lightbox-prev {
    left: 12px;
}

.lightbox-next {
    right: 12px;
}

@media (max-width: 600px) {

    .detail-gallery {
        grid-template-columns: 1fr;
        gap: 13px;
    }

    .detail-gallery-image {
        height: 235px;
    }

    .detail-gallery-title {
        font-size: 19px;
    }

    .detail-photo {
        max-height: 360px;
    }

    .lightbox-image {
        max-height: 65vh;
    }

    .lightbox-nav {
        top: auto;
        bottom: 20px;
        width: 42px;
        height: 42px;
        font-size: 24px;
    }

    .lightbox-prev {
        left: 20px;
    }

    .lightbox-next {
        right: 20px;
    }

}

`;

document.head.appendChild(galleryStyle);


/* =========================================================
   5. PESAN STATUS
   ========================================================= */

function showMessage(message) {

    if (!container) return;

    container.innerHTML = `

        <a
            class="back-link"
            href="arsip.html?backFallback=1"
            data-detail-back
        >
            ← Kembali ke Arsip Dokumentasi
        </a>

        <div class="empty-archive">
            ${esc(message)}
        </div>

    `;

}


/* =========================================================
   6. MENGAMBIL DETAIL DARI CLOUDFLARE D1
   ========================================================= */

async function loadDetail() {

    if (!container) return;

    if (!postId) {

        showMessage("ID dokumentasi tidak ditemukan.");

        return;

    }

    showMessage("Memuat dokumentasi...");

    try {

        const response = await fetch(
            API + "/posts/" + encodeURIComponent(postId),
            {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        if (response.status === 404) {

            showMessage("Dokumentasi tidak ditemukan.");

            return;

        }

        if (!response.ok) {

            throw new Error(
                "Gagal mengambil dokumentasi dari server."
            );

        }

        const result = await response.json();

        if (!result.success || !result.data) {

            showMessage("Data dokumentasi tidak tersedia.");

            return;

        }

        post = result.data;

        photos = getPhotos(post);

        renderDetail();

    } catch (error) {

        console.error("Detail dokumentasi:", error);

        showMessage(
            "Dokumentasi belum dapat dimuat. Periksa koneksi internet dan coba kembali."
        );

    }

}


/* =========================================================
   7. MEMBANGUN GALERI FOTO
   ========================================================= */

function renderGallery(coverIndex) {

    if (photos.length <= 1) {
        return "";
    }

    const otherPhotos = photos
        .map((photo, index) => ({
            ...photo,
            originalIndex: index
        }))
        .filter(photo => photo.originalIndex !== coverIndex);

    if (!otherPhotos.length) {
        return "";
    }

    const galleryHTML = otherPhotos.map(photo => `

        <figure class="detail-gallery-item">

            <img
                class="detail-gallery-image"
                src="${esc(photo.image)}"
                alt="Dokumentasi ${esc(post.title)} - Foto ${photo.originalIndex + 1}"
                data-photo-index="${photo.originalIndex}"
                loading="lazy"
            >

            <figcaption class="detail-gallery-caption">

                <span class="detail-gallery-number">
                    Foto ${photo.originalIndex + 1}
                </span>

                ${photo.caption
                    ? esc(photo.caption)
                    : "Keterangan foto belum ditambahkan."
                }

            </figcaption>

        </figure>

    `).join("");

    return `

        <section class="detail-gallery-section">

            <h2 class="detail-gallery-title">
                Galeri Dokumentasi
            </h2>

            <div class="detail-gallery">

                ${galleryHTML}

            </div>

        </section>

    `;

}


/* =========================================================
   8. MENAMPILKAN DETAIL DOKUMENTASI
   ========================================================= */

function renderDetail() {

    const coverIndex = getCoverIndex(post);

    const cover = photos[coverIndex];

    document.title =
        (post.title || "Dokumentasi") +
        " | RAPI Bireuen";

    const descriptionMeta =
        document.querySelector('meta[name="description"]');

    if (descriptionMeta && post.description) {

        descriptionMeta.setAttribute(
            "content",
            String(post.description).slice(0, 300)
        );

    }

    const galleryHTML = renderGallery(coverIndex);

    container.innerHTML = `

        <a
            class="back-link"
            href="arsip.html?backFallback=1"
            data-detail-back
        >
            ← Kembali ke Arsip Dokumentasi
        </a>

        <article class="detail-wrap">

            ${cover ? `

                <img
                    class="detail-photo"
                    src="${esc(cover.image)}"
                    alt="${esc(post.title || "Dokumentasi RAPI Bireuen")}"
                    data-photo-index="${coverIndex}"
                    fetchpriority="high"
                >

                <div class="detail-cover-caption">

                    <strong>Foto Sampul</strong>

                    <br>

                    ${cover.caption
                        ? esc(cover.caption)
                        : "Keterangan foto sampul belum ditambahkan."
                    }

                </div>

            ` : ""}

            <div class="detail-content">

                <div class="post-meta">

                    ${esc(post.category || "Dokumentasi")}

                </div>

                <div class="publisher">

                    Published by

                    <strong>
                        ${esc(post.publisher || PUBLISHER)}
                    </strong>

                </div>

                <h1>
                    ${esc(post.title || "Dokumentasi Kegiatan")}
                </h1>

                <div class="detail-facts">

                    <span>
                        ▣ ${esc(pretty(post.date))}
                    </span>

                    ${post.location ? `

                        <span>
                            ⌖ ${esc(post.location)}
                        </span>

                    ` : ""}

                </div>

                <h2 class="detail-subtitle">
                    Keterangan Kegiatan
                </h2>

                <p>
                    ${esc(
                        post.description ||
                        "Belum ada keterangan kegiatan."
                    )}
                </p>

                ${post.people ? `

                    <h2 class="detail-subtitle">
                        Orang dalam Dokumentasi
                    </h2>

                    <p>
                        ${esc(post.people)}
                    </p>

                ` : ""}

                ${post.activity ? `

                    <h2 class="detail-subtitle">
                        Rangkaian Kegiatan
                    </h2>

                    <p>
                        ${esc(post.activity)}
                    </p>

                ` : ""}

            </div>

        </article>

        ${galleryHTML}

        ${photos.length ? `

            <div
                class="detail-lightbox"
                id="detailLightbox"
                role="dialog"
                aria-modal="true"
                aria-label="Galeri foto dokumentasi"
            >

                <button
                    type="button"
                    class="lightbox-close"
                    id="lightboxClose"
                    aria-label="Tutup foto"
                >×</button>

                <button
                    type="button"
                    class="lightbox-nav lightbox-prev"
                    id="lightboxPrev"
                    aria-label="Foto sebelumnya"
                >‹</button>

                <div class="lightbox-content">

                    <img
                        class="lightbox-image"
                        id="lightboxImage"
                        src=""
                        alt=""
                    >

                    <div
                        class="lightbox-caption"
                        id="lightboxCaption"
                    ></div>

                    <div
                        class="lightbox-counter"
                        id="lightboxCounter"
                    ></div>

                </div>

                <button
                    type="button"
                    class="lightbox-nav lightbox-next"
                    id="lightboxNext"
                    aria-label="Foto berikutnya"
                >›</button>

            </div>

        ` : ""}

    `;

    activateLightbox();

}


/* =========================================================
   9. SISTEM LIGHTBOX
   ========================================================= */

function activateLightbox() {

    if (!photos.length) return;

    const lightbox =
        document.getElementById("detailLightbox");

    const image =
        document.getElementById("lightboxImage");

    const caption =
        document.getElementById("lightboxCaption");

    const counter =
        document.getElementById("lightboxCounter");

    const previousButton =
        document.getElementById("lightboxPrev");

    const nextButton =
        document.getElementById("lightboxNext");


    function showPhoto(index) {

        currentPhoto =
            (index + photos.length) % photos.length;

        const photo = photos[currentPhoto];

        image.src = photo.image;

        image.alt =
            "Foto " + (currentPhoto + 1) +
            " - " + (post.title || "Dokumentasi RAPI Bireuen");

        caption.textContent =
            photo.caption ||
            "Keterangan foto belum ditambahkan.";

        counter.textContent =
            "Foto " + (currentPhoto + 1) +
            " dari " + photos.length;

    }


    function openLightbox(index) {

        showPhoto(index);

        lightbox.classList.add("active");

        document.body.style.overflow = "hidden";

    }


    function closeLightbox() {

        lightbox.classList.remove("active");

        document.body.style.overflow = "";

        image.src = "";

    }


    container
        .querySelectorAll("[data-photo-index]")
        .forEach(item => {

            item.addEventListener("click", () => {

                openLightbox(
                    Number(item.dataset.photoIndex)
                );

            });

        });


    previousButton.onclick = () => {

        showPhoto(currentPhoto - 1);

    };


    nextButton.onclick = () => {

        showPhoto(currentPhoto + 1);

    };


    document.getElementById("lightboxClose")
        .onclick = closeLightbox;


    lightbox.addEventListener("click", event => {

        if (event.target === lightbox) {

            closeLightbox();

        }

    });


    document.addEventListener("keydown", event => {

        if (!lightbox.classList.contains("active")) {
            return;
        }

        if (event.key === "Escape") {

            closeLightbox();

        }

        if (event.key === "ArrowLeft") {

            showPhoto(currentPhoto - 1);

        }

        if (event.key === "ArrowRight") {

            showPhoto(currentPhoto + 1);

        }

    });

}


/* =========================================================
   10. TAHUN FOOTER
   ========================================================= */

const footerYear =
    document.getElementById("year");

if (footerYear) {

    footerYear.textContent =
        new Date().getFullYear();

}


/* =========================================================
   11. JALANKAN SISTEM
   ========================================================= */

loadDetail();
