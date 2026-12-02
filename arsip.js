/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   ARCHIVE SYSTEM
   Multi Photo Gallery Support
   Version: 2.1
   ========================================================= */

const KEY = 'rapiBireuenPostsV3';
const PUBLISHER = 'Biddokin (JZ01AQI)';

const $ = id => document.getElementById(id);


/* =========================================================
   1. MEMBACA DATA DOKUMENTASI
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


function dval(value = '') {
    const date = new Date((value || '') + 'T00:00:00');

    return isNaN(date.getTime())
        ? new Date(0)
        : date;
}


function fullDate(value = '') {
    if (!value || value === 'Tanggal tidak dicantumkan') {
        return 'Tanggal tidak dicantumkan';
    }

    return dval(value).toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}


/* =========================================================
   3. MEMBACA GALERI FOTO
   Mendukung dokumentasi baru dan lama.
   ========================================================= */

function getPhotos(post) {

    // Dokumentasi dengan banyak foto.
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

    // Dokumentasi lama dengan satu foto.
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
   4. FOTO SAMPUL
   Mengikuti pilihan coverIndex dari panel admin.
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

    return photos[0].image;
}


/* =========================================================
   5. DATA DAN FILTER TAHUN
   ========================================================= */

const all = getPosts();

const years = [
    ...new Set(
        all
            .map(post => (post.date || '').slice(0, 4))
            .filter(year => /^\d{4}$/.test(year))
    )
].sort().reverse();


const yearFilter = $('yearFilter');

if (yearFilter) {

    years.forEach(year => {

        yearFilter.insertAdjacentHTML(
            'beforeend',
            `<option value="${esc(year)}">${esc(year)}</option>`
        );

    });

}


/* =========================================================
   6. RENDER ARSIP DOKUMENTASI
   ========================================================= */

function render() {

    const searchInput = $('search');
    const yearInput = $('yearFilter');
    const categoryInput = $('categoryFilter');
    const archiveList = $('archiveList');

    if (!archiveList) return;

    const q = searchInput.value.toLowerCase().trim();
    const year = yearInput.value;
    const category = categoryInput.value;


    /* =====================================================
       FILTER DATA
       ===================================================== */

    const list = all
        .filter(post => {

            const searchableText = [
                post.title,
                post.description,
                post.location,
                post.category,
                post.people,
                post.activity
            ].join(' ').toLowerCase();

            return (
                (!year || (post.date || '').startsWith(year)) &&
                (!category || post.category === category) &&
                (!q || searchableText.includes(q)) &&
                Boolean(getCover(post))
            );

        })


        /* =================================================
           URUTKAN DARI TERBARU
           ================================================= */

        .sort((a, b) => {

            const dateDifference =
                dval(b.date) - dval(a.date);

            if (dateDifference !== 0) {
                return dateDifference;
            }

            return Number(b.createdAt || 0) -
                Number(a.createdAt || 0);

        });


    /* =====================================================
       KELOMPOKKAN BERDASARKAN TANGGAL
       ===================================================== */

    const groups = {};

    list.forEach(post => {

        const date =
            post.date || 'Tanggal tidak dicantumkan';

        if (!groups[date]) {
            groups[date] = [];
        }

        groups[date].push(post);

    });


    /* =====================================================
       TAMPILKAN HASIL ARSIP
       ===================================================== */

    const dates = Object.keys(groups);

    if (!dates.length) {

        archiveList.innerHTML = `
            <div class="empty-archive">
                Belum ada dokumentasi yang sesuai dengan pencarian.
            </div>
        `;

        return;

    }


    archiveList.innerHTML = dates.map(date => {

        const posts = groups[date];

        return `

            <section class="archive-day">

                <div class="archive-day-title">

                    <h2>
                        ${esc(fullDate(date))}
                    </h2>

                    <span>
                        ${posts.length}
                        kegiatan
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
                                    alt="${esc(post.title || 'Dokumentasi RAPI Bireuen')}"
                                    loading="lazy"
                                >


                                <div class="archive-card-content">

                                    <div class="post-meta">

                                        ${esc(post.category || 'Dokumentasi')}

                                        ${
                                            post.location
                                                ? ' · ' + esc(post.location)
                                                : ''
                                        }

                                    </div>


                                    <div class="publisher">

                                        Published by

                                        <strong>
                                            ${esc(PUBLISHER)}
                                        </strong>

                                    </div>


                                    <h3>
                                        ${esc(post.title || 'Dokumentasi Kegiatan')}
                                    </h3>


                                    <p>
                                        ${esc(post.description || '')}
                                    </p>


                                    <span class="more">

                                        Lihat dokumentasi

                                        ${
                                            photoCount > 1
                                                ? ` · ${photoCount} foto`
                                                : ''
                                        }

                                        →

                                    </span>

                                </div>

                            </a>

                        `;

                    }).join('')}

                </div>

            </section>

        `;

    }).join('');

}


/* =========================================================
   7. AKTIFKAN PENCARIAN DAN FILTER
   ========================================================= */

['search', 'yearFilter', 'categoryFilter'].forEach(id => {

    const element = $(id);

    if (!element) return;

    element.addEventListener(
        id === 'search' ? 'input' : 'change',
        render
    );

});


/* =========================================================
   8. TAHUN FOOTER
   ========================================================= */

const footerYear = $('year');

if (footerYear) {

    footerYear.textContent = new Date().getFullYear();

}


/* =========================================================
   9. JALANKAN SISTEM ARSIP
   ========================================================= */

render();
