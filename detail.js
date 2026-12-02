/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   DETAIL DOCUMENTATION PAGE
   Multi Photo Gallery + Lightbox
   Version: 2.0
   ========================================================= */

const KEY = 'rapiBireuenPostsV3';
const PUBLISHER = 'Biddokin (JZ01AQI)';


/* =========================================================
   1. DATABASE
   ========================================================= */

function getPosts() {
    try {
        const data = JSON.parse(
            localStorage.getItem(KEY) || '[]'
        );

        return Array.isArray(data) ? data : [];

    } catch {
        return [];
    }
}


/* =========================================================
   2. UTILITAS
   ========================================================= */

function esc(value = '') {
    return String(value).replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));
}


function pretty(value = '') {
    const date = new Date((value || '') + 'T00:00:00');

    return isNaN(date)
        ? 'Tanggal tidak dicantumkan'
        : date.toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
}


/* =========================================================
   3. KOMPATIBILITAS FOTO LAMA DAN BARU
   ========================================================= */

function getPhotos(post) {

    if (
        Array.isArray(post.photos) &&
        post.photos.length
    ) {
        return post.photos
            .filter(photo => {
                return photo &&
                    typeof photo.image === 'string' &&
                    photo.image.length > 0;
            })
            .map(photo => ({
                image: photo.image,
                caption: photo.caption || ''
            }));
    }

    // Dokumentasi versi lama: satu foto.
    if (post.image) {
        return [{
            image: post.image,
            caption: ''
        }];
    }

    return [];
}


function getCoverIndex(post, photos) {

    const index = Number(post.coverIndex);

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
   4. IDENTIFIKASI DOKUMENTASI
   ========================================================= */

const params = new URLSearchParams(location.search);

const id = params.get('id');

const posts = getPosts();

const post = posts.find(item => {
    return String(item.id) === String(id);
});

const container = document.getElementById('detailContent');


/* =========================================================
   5. STYLE GALERI DAN LIGHTBOX
   ========================================================= */

const galleryStyle = document.createElement('style');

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

.detail-photo {
    cursor: zoom-in;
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
   6. JIKA DOKUMENTASI TIDAK DITEMUKAN
   ========================================================= */

if (!post) {

    container.innerHTML = `

        <a class="back-link" href="arsip.html">
            ← Kembali ke Arsip
        </a>

        <div class="empty-archive">
            Dokumentasi tidak ditemukan.
            Mungkin data belum tersedia di browser ini.
        </div>

    `;

} else {


    /* =====================================================
       7. DATA FOTO
       ===================================================== */

    const photos = getPhotos(post);

    const coverIndex = getCoverIndex(post, photos);

    const cover = photos[coverIndex];


    /* =====================================================
       8. GALERI FOTO
       ===================================================== */

    const galleryHTML = photos.map((photo, index) => `

        <figure class="detail-gallery-item">

            <img
                class="detail-gallery-image"
                src="${esc(photo.image)}"
                alt="Dokumentasi ${esc(post.title)} - Foto ${index + 1}"
                data-photo-index="${index}"
                loading="${index > 2 ? 'lazy' : 'eager'}"
            >

            <figcaption class="detail-gallery-caption">

                <span class="detail-gallery-number">
                    Foto ${index + 1}
                    ${index === coverIndex ? ' · Foto Sampul' : ''}
                </span>

                ${photo.caption
                    ? esc(photo.caption)
                    : 'Keterangan foto belum ditambahkan.'
                }

            </figcaption>

        </figure>

    `).join('');


    /* =====================================================
       9. HALAMAN DETAIL
       ===================================================== */

    document.title = post.title + ' · RAPI Bireuen';

    container.innerHTML = `

        <a class="back-link" href="arsip.html">
            ← Kembali ke Arsip Dokumentasi
        </a>

        <article class="detail-wrap">

            <img
                class="detail-photo"
                src="${esc(cover?.image || '')}"
                alt="${esc(post.title)}"
                data-photo-index="${coverIndex}"
            >

            <div class="detail-content">

                <div class="post-meta">
                    ${esc(post.category || 'Dokumentasi')}
                </div>

                <div class="publisher">
                    Published by
                    <strong>${esc(PUBLISHER)}</strong>
                </div>

                <h1>
                    ${esc(post.title)}
                </h1>

                <div class="detail-facts">

                    <span>
                        ▣ ${esc(pretty(post.date))}
                    </span>

                    ${post.location ? `
                        <span>
                            ⌖ ${esc(post.location)}
                        </span>
                    ` : ''}

                </div>

                <h2 class="detail-subtitle">
                    Keterangan Kegiatan
                </h2>

                <p>
                    ${esc(
                        post.description ||
                        'Belum ada keterangan kegiatan.'
                    )}
                </p>

                ${post.people ? `

                    <h2 class="detail-subtitle">
                        Orang dalam Dokumentasi
                    </h2>

                    <p>
                        ${esc(post.people)}
                    </p>

                ` : ''}

                ${post.activity ? `

                    <h2 class="detail-subtitle">
                        Rangkaian Kegiatan
                    </h2>

                    <p>
                        ${esc(post.activity)}
                    </p>

                ` : ''}

            </div>

        </article>


        ${photos.length ? `

            <section class="detail-gallery-section">

                <h2 class="detail-gallery-title">
                    Galeri Dokumentasi
                </h2>

                <div class="detail-gallery">
                    ${galleryHTML}
                </div>

            </section>

        ` : ''}


        <div class="detail-lightbox" id="detailLightbox">

            <button
                type="button"
                class="lightbox-close"
                id="lightboxClose"
                aria-label="Tutup foto"
            >
                ×
            </button>

            <button
                type="button"
                class="lightbox-nav lightbox-prev"
                id="lightboxPrev"
                aria-label="Foto sebelumnya"
            >
                ‹
            </button>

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
            >
                ›
            </button>

        </div>

    `;


    /* =====================================================
       10. SISTEM PERBESAR FOTO
       ===================================================== */

    const lightbox = document.getElementById('detailLightbox');

    const lightboxImage = document.getElementById('lightboxImage');

    const lightboxCaption = document.getElementById('lightboxCaption');

    const lightboxCounter = document.getElementById('lightboxCounter');

    let currentPhoto = 0;


    function showPhoto(index) {

        if (!photos.length) return;

        currentPhoto =
            (index + photos.length) % photos.length;

        const photo = photos[currentPhoto];

        lightboxImage.src = photo.image;

        lightboxImage.alt =
            'Foto ' + (currentPhoto + 1) +
            ' - ' + post.title;

        lightboxCaption.textContent =
            photo.caption ||
            'Keterangan foto belum ditambahkan.';

        lightboxCounter.textContent =
            'Foto ' + (currentPhoto + 1) +
            ' dari ' + photos.length;

    }


    function openLightbox(index) {

        showPhoto(index);

        lightbox.classList.add('active');

        document.body.style.overflow = 'hidden';

    }


    function closeLightbox() {

        lightbox.classList.remove('active');

        document.body.style.overflow = '';

        lightboxImage.src = '';

    }


    /* =====================================================
       11. KLIK FOTO
       ===================================================== */

    container.querySelectorAll('[data-photo-index]').forEach(image => {

        image.addEventListener('click', () => {

            openLightbox(
                Number(image.dataset.photoIndex)
            );

        });

    });


    /* =====================================================
       12. TOMBOL NAVIGASI
       ===================================================== */

    document.getElementById('lightboxPrev').onclick = () => {

        showPhoto(currentPhoto - 1);

    };


    document.getElementById('lightboxNext').onclick = () => {

        showPhoto(currentPhoto + 1);

    };


    document.getElementById('lightboxClose').onclick =
        closeLightbox;


    /* =====================================================
       13. KLIK AREA GELAP UNTUK MENUTUP
       ===================================================== */

    lightbox.addEventListener('click', event => {

        if (event.target === lightbox) {
            closeLightbox();
        }

    });


    /* =====================================================
       14. KONTROL KEYBOARD
       ===================================================== */

    document.addEventListener('keydown', event => {

        if (!lightbox.classList.contains('active')) {
            return;
        }

        if (event.key === 'Escape') {
            closeLightbox();
        }

        if (event.key === 'ArrowLeft') {
            showPhoto(currentPhoto - 1);
        }

        if (event.key === 'ArrowRight') {
            showPhoto(currentPhoto + 1);
        }

    });

}


/* =========================================================
   15. TAHUN FOOTER
   ========================================================= */

const year = document.getElementById('year');

if (year) {
    year.textContent = new Date().getFullYear();
}
