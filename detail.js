const KEY = 'rapiBireuenPostsV3';
const PUBLISHER = 'Biddokin (JZ01AQI)';

function getPosts() {
    try {
        return JSON.parse(localStorage.getItem(KEY) || '[]');
    } catch {
        return [];
    }
}

function esc(s = '') {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
}

function pretty(s = '') {
    const d = new Date((s || '') + 'T00:00:00');

    return isNaN(d)
        ? 'Tanggal tidak dicantumkan'
        : d.toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
}

const id = new URLSearchParams(location.search).get('id');

const p = getPosts().find(
    x => String(x.id) === String(id)
);

const el = document.getElementById('detailContent');

if (!p) {

    el.innerHTML = `
        <a class="back-link" href="arsip.html">
            ← Kembali ke Arsip
        </a>

        <div class="empty-archive">
            Dokumentasi tidak ditemukan.
            Mungkin data belum tersedia di browser ini.
        </div>
    `;

} else {

    document.title = p.title + ' · RAPI Bireuen';

    el.innerHTML = `
        <a class="back-link" href="arsip.html">
            ← Kembali ke Arsip Dokumentasi
        </a>

        <article class="detail-wrap">

            <img
                class="detail-photo"
                src="${p.image}"
                alt="${esc(p.title)}"
            >

            <div class="detail-content">

                <div class="post-meta">
                    ${esc(p.category || 'Dokumentasi')}
                </div>

                <div class="publisher">
                    Published by
                    <strong>${esc(PUBLISHER)}</strong>
                </div>

                <h1>${esc(p.title)}</h1>

                <div class="detail-facts">

                    <span>
                        ▣ ${esc(pretty(p.date))}
                    </span>

                    ${p.location ? `
                        <span>
                            ⌖ ${esc(p.location)}
                        </span>
                    ` : ''}

                </div>

                <h2 class="detail-subtitle">
                    Keterangan Kegiatan
                </h2>

                <p>
                    ${esc(p.description || 'Belum ada keterangan kegiatan.')}
                </p>

                ${p.people ? `
                    <h2 class="detail-subtitle">
                        Orang dalam Dokumentasi
                    </h2>

                    <p>${esc(p.people)}</p>
                ` : ''}

                ${p.activity ? `
                    <h2 class="detail-subtitle">
                        Rangkaian Kegiatan
                    </h2>

                    <p>${esc(p.activity)}</p>
                ` : ''}

            </div>

        </article>
    `;
}

document.getElementById('year').textContent =
    new Date().getFullYear();
