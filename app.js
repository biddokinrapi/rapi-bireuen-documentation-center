/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   HOMEPAGE DOCUMENTATION SYSTEM
   Multi Photo Gallery Support
   Version: 2.1
   ========================================================= */

const KEY = 'rapiBireuenPostsV3';
const PUBLISHER = 'Biddokin (JZ01AQI)';

const postsEl = document.getElementById('posts');
const emptyNote = document.getElementById('emptyNote');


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


function dateValue(value = '') {
    const date = new Date((value || '') + 'T00:00:00');

    return isNaN(date.getTime())
        ? new Date(0)
        : date;
}


function prettyDate(value = '') {
    const date = dateValue(value);

    return date.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}


/* =========================================================
   3. MEMBACA FOTO DOKUMENTASI
   Mendukung format baru dan dokumentasi lama.
   ========================================================= */

function getPhotos(post) {

    // Format baru: beberapa foto.
    if (
        Array.isArray(post.photos) &&
        post.photos.length > 0
    ) {
        return post.photos.filter(photo => {
            return photo &&
                typeof photo.image === 'string' &&
                photo.image.length > 0;
        });
    }

    // Format lama: satu foto.
    if (
        typeof post.image === 'string' &&
        post.image.length > 0
    ) {
        return [{
            image: post.image,
            caption: ''
        }];
    }

    return [];
}


/* =========================================================
   4. MENGAMBIL FOTO SAMPUL YANG BENAR
   ========================================================= */

function getCover(post) {

    const photos = getPhotos(post);

    if (!photos.length) {
        return '';
    }

    const index = Number(post.coverIndex);

    if (
        Number.isInteger(index) &&
        index >= 0 &&
        index < photos.length
    ) {
        return photos[index].image;
    }

    // Jika belum ada pilihan sampul, gunakan foto pertama.
    return photos[0].image;
}


/* =========================================================
   5. URUTAN DOKUMENTASI TERBARU
   ========================================================= */

function sortPosts(posts) {

    return posts.slice().sort((a, b) => {

        const dateDifference =
            dateValue(b.date) - dateValue(a.date);

        if (dateDifference !== 0) {
            return dateDifference;
        }

        return Number(b.createdAt || 0) -
            Number(a.createdAt || 0);

    });
}


/* =========================================================
   6. TAMPILKAN DOKUMENTASI DI BERANDA
   ========================================================= */

function render() {

    if (!postsEl) return;

    const list = sortPosts(getPosts());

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
                    alt="${esc(post.title || 'Dokumentasi RAPI Bireuen')}"
                    loading="lazy"
                >

                <div class="photo-card-content">

                    <div class="post-meta">
                        ${esc(prettyDate(post.date))}
                        ·
                        ${esc(post.category || 'Dokumentasi')}
                    </div>

                    <div class="publisher">
                        Published by
                        <strong>${esc(PUBLISHER)}</strong>
                    </div>

                    <h3>
                        ${esc(post.title || 'Dokumentasi Kegiatan')}
                    </h3>

                    <p>
                        ${esc(post.description || '')}
                    </p>

                    <span class="more">
                        Lihat dokumentasi
                        ${photoCount > 1
                            ? ` · ${photoCount} foto`
                            : ''
                        }
                        →
                    </span>

                </div>

            </a>

        `;

    }).join('');


    /* =====================================================
       7. PESAN JIKA BELUM ADA DOKUMENTASI
       ===================================================== */

    if (emptyNote) {

        emptyNote.style.display =
            latestPosts.length ? 'none' : 'block';

    }

}


/* =========================================================
   8. MENU NAVIGASI MOBILE
   ========================================================= */

const hamburger = document.getElementById('hamb');

const navigation = document.getElementById('nav');

if (hamburger && navigation) {

    hamburger.addEventListener('click', () => {

        navigation.classList.toggle('open');

    });

}


/* =========================================================
   9. TAHUN FOOTER
   ========================================================= */

const year = document.getElementById('year');

if (year) {

    year.textContent = new Date().getFullYear();

}


/* =========================================================
   10. JALANKAN HALAMAN
   ========================================================= */

render();
