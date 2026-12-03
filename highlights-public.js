/* =========================================================
RAPI BIREUEN DOCUMENTATION CENTER
PUBLIC HIGHLIGHTS SYSTEM
VERSION 1.0
DYNAMIC D1 DATABASE INTEGRATION
========================================================= */

(function () {
"use strict";

const API_URL = "/api/highlights";

const display = document.getElementById(
    "highlightsDisplay"
);

if (!display) return;

let highlights = [];
let currentIndex = 0;
let slideTimer = null;

/* =====================================================
   1. STYLE SOROTAN
   ===================================================== */

const style = document.createElement("style");

style.textContent = `
    .highlights-home {
        width: 100%;
        min-width: 0;
    }

    .highlights-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 15px;
    }

    .highlights-label {
        display: block;
        color: #a17a24;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: .14em;
    }

    .highlights-heading h3 {
        margin: 5px 0 0;
        color: #123c29;
        font-size: 21px;
    }

    .highlights-all {
        color: #087542;
        font-size: 11px;
        font-weight: 800;
        text-decoration: none;
        white-space: nowrap;
    }

    .highlights-display {
        position: relative;
        width: 100%;
        min-width: 0;
    }

    .highlights-slide {
        overflow: hidden;
        background: #fff;
        border: 1px solid #e4ebe5;
        border-radius: 15px;
        box-shadow: 0 12px 30px #052e2012;
    }

    .highlights-image-button {
        display: block;
        width: 100%;
        padding: 0;
        border: 0;
        background: #edf5ef;
        cursor: zoom-in;
    }

    .highlights-image {
        display: block;
        width: 100%;
        max-height: 390px;
        aspect-ratio: 16 / 10;
        object-fit: cover;
    }

    .highlights-caption {
        padding: 15px 17px;
    }

    .highlights-caption h4 {
        margin: 0 0 7px;
        color: #123c29;
        font-size: 16px;
        line-height: 1.4;
    }

    .highlights-caption p {
        margin: 0;
        color: #68756d;
        font-size: 12px;
        line-height: 1.6;
        white-space: pre-line;
    }

    .highlights-extra-link {
        display: inline-block;
        margin-top: 10px;
        color: #087542;
        font-size: 11px;
        font-weight: 800;
        text-decoration: none;
    }

    .highlights-controls {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-top: 12px;
    }

    .highlights-arrows {
        display: flex;
        gap: 7px;
    }

    .highlights-arrow {
        width: 34px;
        height: 34px;
        border: 1px solid #dce7df;
        border-radius: 50%;
        background: #fff;
        color: #087542;
        font-size: 18px;
        cursor: pointer;
    }

    .highlights-dots {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
    }

    .highlights-dot {
        width: 7px;
        height: 7px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: #cbd8ce;
        cursor: pointer;
    }

    .highlights-dot.active {
        width: 20px;
        border-radius: 10px;
        background: #087542;
    }

    .highlights-loading,
    .highlights-empty,
    .highlights-error {
        padding: 25px 18px;
        border: 1px dashed #d6e4da;
        border-radius: 12px;
        background: #f7faf7;
        color: #68756d;
        font-size: 12px;
        text-align: center;
        line-height: 1.6;
    }

    .highlights-lightbox {
        position: fixed;
        inset: 0;
        z-index: 99999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: #000e;
    }

    .highlights-lightbox[hidden] {
        display: none !important;
    }

    .highlights-lightbox img {
        display: block;
        max-width: 100%;
        max-height: 88vh;
        object-fit: contain;
        border-radius: 8px;
    }

    .highlights-lightbox-close {
        position: absolute;
        top: 15px;
        right: 18px;
        width: 42px;
        height: 42px;
        border: 0;
        border-radius: 50%;
        background: #fff;
        color: #123c29;
        font-size: 25px;
        cursor: pointer;
    }

    @media (max-width: 560px) {
        .highlights-heading h3 {
            font-size: 18px;
        }

        .highlights-image {
            aspect-ratio: 4 / 3;
        }

        .highlights-caption {
            padding: 13px;
        }

        .highlights-caption h4 {
            font-size: 14px;
        }
    }
`;

document.head.appendChild(style);


/* =====================================================
   2. UTILITAS
   ===================================================== */

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}


function validLink(value) {
    if (!value) return "";

    try {
        const url = new URL(
            value,
            window.location.origin
        );

        if (
            url.protocol !== "http:" &&
            url.protocol !== "https:"
        ) {
            return "";
        }

        return url.href;

    } catch {
        return "";
    }
}


/* =====================================================
   3. LIGHTBOX
   ===================================================== */

const lightbox = createElement(
    "div",
    "highlights-lightbox"
);

lightbox.hidden = true;

const lightboxClose = createElement(
    "button",
    "highlights-lightbox-close",
    "×"
);

lightboxClose.type = "button";

lightboxClose.setAttribute(
    "aria-label",
    "Tutup gambar"
);

const lightboxImage = document.createElement("img");

lightbox.append(
    lightboxClose,
    lightboxImage
);

document.body.appendChild(lightbox);


function closeLightbox() {
    lightbox.hidden = true;
    lightboxImage.removeAttribute("src");
}


lightboxClose.addEventListener(
    "click",
    closeLightbox
);

lightbox.addEventListener(
    "click",
    function (event) {
        if (event.target === lightbox) {
            closeLightbox();
        }
    }
);

document.addEventListener(
    "keydown",
    function (event) {
        if (event.key === "Escape") {
            closeLightbox();
        }
    }
);


/* =====================================================
   4. TAMPILKAN SOROTAN
   ===================================================== */

function renderSlide() {
    if (!highlights.length) return;

    const item = highlights[currentIndex];

    display.replaceChildren();

    const slide = createElement(
        "article",
        "highlights-slide"
    );

    const imageButton = createElement(
        "button",
        "highlights-image-button"
    );

    imageButton.type = "button";

    imageButton.setAttribute(
        "aria-label",
        "Lihat gambar " + (item.title || "Sorotan RAPI")
    );

    const image = document.createElement("img");

    image.className = "highlights-image";
    image.src = item.image_url;
    image.alt = item.title || "Sorotan RAPI";
    image.loading = "lazy";

    imageButton.appendChild(image);

    imageButton.addEventListener(
        "click",
        function () {
            lightboxImage.src = item.image_url;
            lightboxImage.alt =
                item.title || "Sorotan RAPI";

            lightbox.hidden = false;
        }
    );

    slide.appendChild(imageButton);

    const caption = createElement(
        "div",
        "highlights-caption"
    );

    caption.appendChild(
        createElement(
            "h4",
            "",
            item.title || "Sorotan RAPI"
        )
    );

    if (item.description) {
        caption.appendChild(
            createElement(
                "p",
                "",
                item.description
            )
        );
    }

    const link = validLink(item.link_url);

    if (link) {
        const linkButton = createElement(
            "a",
            "highlights-extra-link",
            "Informasi Selengkapnya →"
        );

        linkButton.href = link;
        linkButton.target = "_blank";
        linkButton.rel = "noopener noreferrer";

        caption.appendChild(linkButton);
    }

    slide.appendChild(caption);
    display.appendChild(slide);

    if (highlights.length > 1) {
        renderControls();
    }
}


/* =====================================================
   5. KONTROL CAROUSEL
   ===================================================== */

function renderControls() {
    const controls = createElement(
        "div",
        "highlights-controls"
    );

    const arrows = createElement(
        "div",
        "highlights-arrows"
    );

    const previous = createElement(
        "button",
        "highlights-arrow",
        "‹"
    );

    previous.type = "button";

    previous.setAttribute(
        "aria-label",
        "Sorotan sebelumnya"
    );

    const next = createElement(
        "button",
        "highlights-arrow",
        "›"
    );

    next.type = "button";

    next.setAttribute(
        "aria-label",
        "Sorotan berikutnya"
    );

    previous.addEventListener(
        "click",
        function () {
            showSlide(currentIndex - 1);
        }
    );

    next.addEventListener(
        "click",
        function () {
            showSlide(currentIndex + 1);
        }
    );

    arrows.append(previous, next);

    const dots = createElement(
        "div",
        "highlights-dots"
    );

    highlights.forEach(function (item, index) {
        const dot = createElement(
            "button",
            "highlights-dot" +
                (index === currentIndex ? " active" : "")
        );

        dot.type = "button";

        dot.setAttribute(
            "aria-label",
            "Tampilkan Sorotan " + (index + 1)
        );

        dot.addEventListener(
            "click",
            function () {
                showSlide(index);
            }
        );

        dots.appendChild(dot);
    });

    controls.append(arrows, dots);
    display.appendChild(controls);
}


function showSlide(index) {
    if (!highlights.length) return;

    currentIndex =
        (index + highlights.length) % highlights.length;

    renderSlide();
    startAutoplay();
}


/* =====================================================
   6. PUTAR OTOMATIS
   ===================================================== */

function startAutoplay() {
    clearInterval(slideTimer);

    if (highlights.length < 2) return;

    slideTimer = setInterval(
        function () {
            currentIndex =
                (currentIndex + 1) % highlights.length;

            renderSlide();
        },
        6000
    );
}


/* =====================================================
   7. AMBIL DATA DARI DATABASE D1
   ===================================================== */

async function loadHighlights() {
    display.replaceChildren(
        createElement(
            "div",
            "highlights-loading",
            "Memuat publikasi Sorotan RAPI..."
        )
    );

    try {
        const response = await fetch(API_URL, {
            method: "GET",
            cache: "no-store",
            headers: {
                "Accept": "application/json"
            }
        });

        if (!response.ok) {
            throw new Error(
                "Server memberikan respons " +
                response.status
            );
        }

        const result = await response.json();

        if (
            !result.success ||
            !Array.isArray(result.data)
        ) {
            throw new Error(
                "Format data Sorotan tidak valid."
            );
        }

        highlights = result.data.filter(
            function (item) {
                return (
                    item &&
                    typeof item.image_url === "string" &&
                    item.image_url.length > 0
                );
            }
        );

        if (!highlights.length) {
            display.replaceChildren(
                createElement(
                    "div",
                    "highlights-empty",
                    "Belum ada publikasi Sorotan RAPI yang aktif. Publikasi dari pengurus akan ditampilkan di sini."
                )
            );

            return;
        }

        currentIndex = 0;

        renderSlide();
        startAutoplay();

    } catch (error) {
        console.error(
            "Gagal memuat Sorotan RAPI:",
            error
        );

        display.replaceChildren(
            createElement(
                "div",
                "highlights-error",
                "Sorotan RAPI belum dapat dimuat. Silakan coba kembali beberapa saat lagi."
            )
        );
    }
}


/* =====================================================
   8. JALANKAN SISTEM
   ===================================================== */

loadHighlights();

})();
