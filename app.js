(function () {
  'use strict';

  const PAGE_STEP = 72;

  let data = { categories: [], items: [] };
  let itemsById = new Map();

  let activeCategory = 'all';
  let searchQuery = '';
  let sortMode = 'default';
  let visibleLimit = PAGE_STEP;

  const tabsEl = document.getElementById('categoryTabs');
  const searchEl = document.getElementById('searchInput');
  const sortEl = document.getElementById('sortSelect');
  const gridEl = document.getElementById('catalogGrid');
  const metaEl = document.getElementById('resultsMeta');
  const loadMoreWrap = document.getElementById('loadMoreWrap');
  const loadMoreBtn = document.getElementById('loadMoreBtn');

  const lbBackdrop = document.getElementById('lbBackdrop');
  const lbCloseBtn = document.getElementById('lbCloseBtn');
  const lbImg = document.getElementById('lbImg');
  const lbTitle = document.getElementById('lbTitle');
  const lbPrice = document.getElementById('lbPrice');
  const lbSize = document.getElementById('lbSize');
  const lbNote = document.getElementById('lbNote');

  function formatRub(n) {
    if (n === null || n === undefined) return 'Цену уточняйте';
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
  }

  function renderTabs() {
    const counts = { all: data.items.length };
    for (const c of data.categories) counts[c.id] = 0;
    for (const it of data.items) {
      counts[it.category] = (counts[it.category] || 0) + 1;
    }

    const tabs = [{ id: 'all', name: 'Все' }, ...data.categories];
    tabsEl.innerHTML = tabs
      .map((t) => {
        const cls = t.id === activeCategory ? 'tab-btn active' : 'tab-btn';
        return `<button type="button" class="${cls}" data-cat="${t.id}">
          <span>${t.name}</span>
          <span class="cnt">${counts[t.id] || 0}</span>
        </button>`;
      })
      .join('');
  }

  function getFilteredItems() {
    const q = searchQuery.trim().toLowerCase();
    let list = data.items.filter((it) => {
      if (activeCategory !== 'all' && it.category !== activeCategory) return false;
      if (
        q &&
        !it.code.toLowerCase().includes(q) &&
        !it.id.toLowerCase().includes(q) &&
        !(it.size || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortMode === 'price_asc') {
      list = [...list].sort((a, b) => {
        if (a.priceUnknown && b.priceUnknown) return 0;
        if (a.priceUnknown) return 1;
        if (b.priceUnknown) return -1;
        return a.price - b.price;
      });
    } else if (sortMode === 'price_desc') {
      list = [...list].sort((a, b) => {
        if (a.priceUnknown && b.priceUnknown) return 0;
        if (a.priceUnknown) return 1;
        if (b.priceUnknown) return -1;
        return b.price - a.price;
      });
    }
    return list;
  }

  function renderGrid() {
    const filtered = getFilteredItems();
    const shown = filtered.slice(0, visibleLimit);

    metaEl.innerHTML = `Показано: <strong>${shown.length}</strong> из <strong>${filtered.length}</strong>`;

    if (shown.length === 0) {
      gridEl.innerHTML = `<div class="empty-results">По вашему запросу ничего не найдено.</div>`;
      loadMoreWrap.hidden = true;
      return;
    }

    gridEl.innerHTML = shown
      .map((it) => {
        const imgSrc = it.img || '';
        const fbSrc = it.imgFallback || '';
        const priceHtml = it.priceUnknown
          ? `<div class="model-price price-unknown">Цену уточняйте</div>`
          : `<div class="model-price">${formatRub(it.price)}</div>`;
        const sizeHtml = it.size ? `<div class="model-size">${it.size}</div>` : '';
        const noteHtml = it.note ? `<div class="min-model-note">${it.note}</div>` : '';

        return `<article class="card">
          <div class="card-media" data-lightbox="${it.id}">
            <img src="${imgSrc}" data-fb="${fbSrc}" alt="${it.code}" loading="lazy" referrerpolicy="no-referrer" />
            <span class="code-chip-overlay">${it.code}</span>
          </div>
          <div class="card-body">
            <div class="card-top-row">
              <div class="model-code">${it.code}</div>
              <div class="price-block">
                ${priceHtml}
                ${sizeHtml}
              </div>
            </div>
            ${noteHtml}
          </div>
        </article>`;
      })
      .join('');

    if (filtered.length > visibleLimit) {
      loadMoreWrap.hidden = false;
      loadMoreBtn.textContent = `Показать ещё (${filtered.length - visibleLimit})`;
    } else {
      loadMoreWrap.hidden = true;
    }
  }

  // Fallback handler if WebP resize fails on a specific image
  document.addEventListener(
    'error',
    (e) => {
      const img = e.target;
      if (img && img.tagName === 'IMG') {
        const fb = img.getAttribute('data-fb');
        if (fb && img.src !== fb) {
          img.src = fb;
        }
      }
    },
    true
  );

  function openLightbox(itemId) {
    const it = itemsById.get(itemId);
    if (!it) return;
    lbImg.setAttribute('data-fb', it.imgFallback || '');
    lbImg.src = it.img || it.imgFallback || '';
    lbImg.alt = it.code;
    lbTitle.textContent = it.code;
    lbPrice.textContent = it.priceUnknown ? 'Цену уточняйте' : formatRub(it.price);
    lbPrice.className = it.priceUnknown ? 'model-price price-unknown' : 'model-price';

    if (it.size) {
      lbSize.hidden = false;
      lbSize.textContent = `Размер: ${it.size}`;
    } else {
      lbSize.hidden = true;
    }

    if (it.note) {
      lbNote.hidden = false;
      lbNote.textContent = it.note;
    } else {
      lbNote.hidden = true;
    }

    lbBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lbBackdrop.hidden = true;
    document.body.style.overflow = '';
  }

  tabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    activeCategory = btn.getAttribute('data-cat');
    visibleLimit = PAGE_STEP;
    renderTabs();
    renderGrid();
  });

  searchEl.addEventListener('input', () => {
    searchQuery = searchEl.value;
    visibleLimit = PAGE_STEP;
    renderGrid();
  });

  sortEl.addEventListener('change', () => {
    sortMode = sortEl.value;
    renderGrid();
  });

  loadMoreBtn.addEventListener('click', () => {
    visibleLimit += PAGE_STEP;
    renderGrid();
  });

  gridEl.addEventListener('click', (e) => {
    const media = e.target.closest('[data-lightbox]');
    if (!media) return;
    openLightbox(media.getAttribute('data-lightbox'));
  });

  lbCloseBtn.addEventListener('click', closeLightbox);
  lbBackdrop.addEventListener('click', (e) => {
    if (e.target === lbBackdrop) closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !lbBackdrop.hidden) closeLightbox();
  });

  fetch('./catalog.json')
    .then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then((loaded) => {
      data = loaded;
      itemsById = new Map(data.items.map((it) => [it.id, it]));
      renderTabs();
      renderGrid();
    })
    .catch((err) => {
      metaEl.textContent = 'Не удалось загрузить catalog.json: ' + err.message;
    });
})();
