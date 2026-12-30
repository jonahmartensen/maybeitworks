function makeExternalLinksOpenInNewTab() {
  document.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute('href');

    if (!href || href.startsWith('#')) {
      return;
    }

    const url = new URL(href, window.location.href);

    if (url.origin !== window.location.origin) {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    }
  });
}

function initializeDetailModal() {
  const imageModal = document.getElementById('detail-image-modal');

  if (!imageModal) {
    return;
  }

  const detailButtons = [...document.querySelectorAll('.detail-gallery-button')];
  const imageModalImage = imageModal.querySelector('img');
  const imageModalClose = imageModal.querySelector('.image-modal-close');
  const previousButton = imageModal.querySelector('.image-modal-navigation--previous');
  const nextButton = imageModal.querySelector('.image-modal-navigation--next');
  let activeImageIndex = 0;

  const showImage = (index) => {
    activeImageIndex = (index + detailButtons.length) % detailButtons.length;
    const activeButton = detailButtons[activeImageIndex];
    imageModalImage.src = activeButton.dataset.image;
    imageModalImage.alt = activeButton.querySelector('img')?.alt || 'Enlarged project detail';
  };

  const hideImageModal = () => {
    imageModal.classList.remove('visible');
    imageModal.setAttribute('aria-hidden', 'true');
  };

  detailButtons.forEach((button, index) => {
    button.addEventListener('click', () => {
      showImage(index);
      imageModal.classList.add('visible');
      imageModal.setAttribute('aria-hidden', 'false');
    });
  });

  previousButton.hidden = detailButtons.length < 2;
  nextButton.hidden = detailButtons.length < 2;
  previousButton.addEventListener('click', () => showImage(activeImageIndex - 1));
  nextButton.addEventListener('click', () => showImage(activeImageIndex + 1));
  imageModalClose.addEventListener('click', hideImageModal);

  imageModal.addEventListener('click', (event) => {
    if (event.target === imageModal) {
      hideImageModal();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!imageModal.classList.contains('visible')) {
      return;
    }

    if (event.key === 'Escape') {
      hideImageModal();
    } else if (event.key === 'ArrowLeft' && detailButtons.length > 1) {
      event.preventDefault();
      showImage(activeImageIndex - 1);
    } else if (event.key === 'ArrowRight' && detailButtons.length > 1) {
      event.preventDefault();
      showImage(activeImageIndex + 1);
    }
  });
}

function initializeMobileGallery() {
  document.querySelectorAll('.mobile-detail-gallery').forEach((gallery) => {
    const items = [...gallery.querySelectorAll('.detail-gallery-item')];

    if (items.length === 0) {
      return;
    }

    let activeIndex = 0;
    let touchStartX = 0;

    if (items.length < 2) {
      items[0].classList.add('is-active');
      return;
    }

    const previousButton = document.createElement('button');
    previousButton.className = 'mobile-gallery-control mobile-gallery-control--previous';
    previousButton.type = 'button';
    previousButton.setAttribute('aria-label', 'Show previous image');
    previousButton.textContent = '\u2190';

    const nextButton = document.createElement('button');
    nextButton.className = 'mobile-gallery-control mobile-gallery-control--next';
    nextButton.type = 'button';
    nextButton.setAttribute('aria-label', 'Show next image');
    nextButton.textContent = '\u2192';

    const showImage = (index) => {
      activeIndex = (index + items.length) % items.length;

      items.forEach((item, itemIndex) => {
        item.classList.toggle('is-active', itemIndex === activeIndex);
      });
    };

    showImage(0);

    gallery.append(previousButton, nextButton);
    previousButton.addEventListener('click', () => showImage(activeIndex - 1));
    nextButton.addEventListener('click', () => showImage(activeIndex + 1));

    gallery.addEventListener('touchstart', (event) => {
      touchStartX = event.changedTouches[0].clientX;
    }, { passive: true });

    gallery.addEventListener('touchend', (event) => {
      const touchDistance = event.changedTouches[0].clientX - touchStartX;

      if (Math.abs(touchDistance) >= 40) {
        showImage(activeIndex + (touchDistance < 0 ? 1 : -1));
      }
    }, { passive: true });
  });
}

const projectTransitionDuration = 500;
const projectPrefetchIntentDelay = 150;
const projectImageDecodeTimeout = 150;
const projectImageWarmups = new WeakMap();

function warmProjectImages(link) {
  const existingWarmup = projectImageWarmups.get(link);

  if (existingWarmup) {
    return existingWarmup;
  }

  const images = [...link.querySelectorAll('img')];
  const warmup = Promise.all(images.map((image) => {
    image.loading = 'eager';

    if (typeof image.decode !== 'function') {
      return Promise.resolve(image.complete && image.naturalWidth > 0);
    }

    return image.decode().then(
      () => true,
      (error) => {
        console.warn(`Unable to decode project image "${image.currentSrc || image.src}"`, error);
        return false;
      }
    );
  })).then((results) => results.every(Boolean));

  projectImageWarmups.set(link, warmup);
  return warmup;
}

function waitForProjectImages(link) {
  const warmup = warmProjectImages(link);

  return new Promise((resolve) => {
    const timeoutId = window.setTimeout(() => resolve(false), projectImageDecodeTimeout);

    warmup.then((ready) => {
      window.clearTimeout(timeoutId);
      resolve(ready);
    });
  });
}

function initializeProjectTransitions() {
  const galleryLinks = document.querySelectorAll('.gallery .gallery-link[href]');

  galleryLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
      if (
        event.button !== 0
        || event.metaKey
        || event.ctrlKey
        || event.shiftKey
        || event.altKey
        || link.hasAttribute('download')
        || (link.target && link.target !== '_self')
        || new URL(link.href).origin !== window.location.origin
        || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }

      event.preventDefault();

      const item = link.closest('.gallery-item');

      if (!item || document.body.classList.contains('projects-transitioning')) {
        return;
      }

      document.body.classList.add('projects-transitioning');
      item.classList.add('is-transition-pending');

      document.querySelectorAll('body > header, .gallery-item').forEach((element) => {
        if (element === item) {
          return;
        }

        element.animate(
          [{ opacity: window.getComputedStyle(element).opacity }, { opacity: 0 }],
          { duration: 250, easing: 'ease', fill: 'forwards' }
        );
      });

      window.setTimeout(async () => {
        const startBounds = link.getBoundingClientRect();
        const navigation = document.querySelector('body > header');
        const navigationBottom = navigation?.getBoundingClientRect().bottom ?? 0;
        const heroBottom = window.innerHeight * 0.9;
        const sourceImages = [...link.querySelectorAll('img')];
        const overlay = link.querySelector('.gallery-overlay');

        if (sourceImages.length === 0) {
          window.location.assign(link.href);
          return;
        }

        const imagesReady = await waitForProjectImages(link);

        if (!imagesReady || sourceImages.some((image) => !image.complete || image.naturalWidth === 0)) {
          window.location.assign(link.href);
          return;
        }

        if (typeof link.animate !== 'function') {
          window.location.assign(link.href);
          return;
        }

        const imageStyles = sourceImages.map((image) => window.getComputedStyle(image));
        const linkStyle = window.getComputedStyle(link);
        const targetHeight = Math.max(0, heroBottom - navigationBottom);
        const targetProgress = 0.9;
        const endBounds = {
          top: startBounds.top + (navigationBottom - startBounds.top) * targetProgress,
          left: startBounds.left * (1 - targetProgress),
          width: startBounds.width + (window.innerWidth - startBounds.width) * targetProgress,
          height: startBounds.height + (targetHeight - startBounds.height) * targetProgress
        };
        const scaleX = endBounds.width / startBounds.width;
        const scaleY = endBounds.height / startBounds.height;
        const endRadius = Number.parseFloat(linkStyle.borderRadius) * (1 - targetProgress);
        const endTransform = `translate3d(${endBounds.left - startBounds.left}px, ${endBounds.top - startBounds.top}px, 0) scale(${scaleX}, ${scaleY})`;
        const endBorderRadius = `${endRadius / scaleX}px / ${endRadius / scaleY}px`;

        link.classList.add('gallery-transition-active');
        link.style.top = `${startBounds.top}px`;
        link.style.left = `${startBounds.left}px`;
        link.style.width = `${startBounds.width}px`;
        link.style.height = `${startBounds.height}px`;

        const animation = link.animate(
          [
            { transform: 'translate3d(0, 0, 0) scale(1, 1)', borderRadius: linkStyle.borderRadius },
            { transform: endTransform, borderRadius: endBorderRadius }
          ],
          { duration: projectTransitionDuration, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
        );

        animation.onfinish = () => window.location.assign(link.href);
        sourceImages.forEach((image, index) => {
          image.animate(
            [{ transform: imageStyles[index].transform }, { transform: 'none' }],
            { duration: projectTransitionDuration, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
          );
        });
        overlay?.animate(
          [{ opacity: window.getComputedStyle(overlay).opacity }, { opacity: 0 }],
          { duration: 150, easing: 'ease', fill: 'forwards' }
        );
      }, 50);
    });
  });
}

function resetProjectTransitionState() {
  document.getAnimations().forEach((animation) => animation.cancel());
  document.body.classList.remove('projects-transitioning');
  document.querySelectorAll('.gallery-link.gallery-transition-active').forEach((link) => {
    link.classList.remove('gallery-transition-active');
    ['top', 'left', 'width', 'height'].forEach((property) => {
      link.style.removeProperty(property);
    });
  });
  document.querySelectorAll('.gallery-item').forEach((item) => {
    item.classList.remove('is-transition-pending');
    item.style.removeProperty('visibility');
  });
}

const prefetchedProjectPages = new Set();
const prefetchedProjectImages = new Set();

function shouldSkipProjectPrefetch() {
  const connection = navigator.connection;
  return Boolean(connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType));
}

function prefetchProjectPage(link) {
  if (shouldSkipProjectPrefetch()) {
    return;
  }

  const pageUrl = new URL(link.href, window.location.href);

  if (pageUrl.origin !== window.location.origin) {
    return;
  }

  if (!prefetchedProjectPages.has(pageUrl.href)) {
    const pagePrefetch = document.createElement('link');
    pagePrefetch.rel = 'prefetch';
    pagePrefetch.href = pageUrl.href;
    document.head.append(pagePrefetch);
    prefetchedProjectPages.add(pageUrl.href);
  }

  const imagePath = link.dataset.prefetchImage;

  if (!imagePath) {
    return;
  }

  const imageUrl = new URL(imagePath, window.location.href);

  if (imageUrl.origin !== window.location.origin || prefetchedProjectImages.has(imageUrl.href)) {
    return;
  }

  const imagePrefetch = document.createElement('link');
  imagePrefetch.rel = 'prefetch';
  imagePrefetch.as = 'image';
  imagePrefetch.href = imageUrl.href;
  document.head.append(imagePrefetch);
  prefetchedProjectImages.add(imageUrl.href);
}

function initializeProjectPrefetch() {
  document.querySelectorAll('.gallery .gallery-link[href]').forEach((link) => {
    let pointerIntentTimer = null;
    let focusIntentTimer = null;
    const prepareProjectNavigation = () => {
      prefetchProjectPage(link);

      if (!shouldSkipProjectPrefetch()) {
        void warmProjectImages(link);
      }
    };
    const clearPointerIntent = () => {
      if (pointerIntentTimer !== null) {
        window.clearTimeout(pointerIntentTimer);
        pointerIntentTimer = null;
      }
    };
    const clearFocusIntent = () => {
      if (focusIntentTimer !== null) {
        window.clearTimeout(focusIntentTimer);
        focusIntentTimer = null;
      }
    };

    link.addEventListener('pointerenter', () => {
      clearPointerIntent();
      pointerIntentTimer = window.setTimeout(() => {
        pointerIntentTimer = null;
        prepareProjectNavigation();
      }, projectPrefetchIntentDelay);
    });
    link.addEventListener('pointerleave', clearPointerIntent);
    link.addEventListener('focus', () => {
      clearFocusIntent();
      focusIntentTimer = window.setTimeout(() => {
        focusIntentTimer = null;
        prepareProjectNavigation();
      }, projectPrefetchIntentDelay);
    });
    link.addEventListener('blur', clearFocusIntent);
    link.addEventListener('click', () => {
      clearPointerIntent();
      clearFocusIntent();
      prefetchProjectPage(link);
      void warmProjectImages(link);
    });
  });
}

window.addEventListener('pagehide', () => {
  if (document.querySelector('.gallery .gallery-link')) {
    resetProjectTransitionState();
  }
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted && document.querySelector('.gallery .gallery-link')) {
    resetProjectTransitionState();
  }
});

document.addEventListener('DOMContentLoaded', () => {
  makeExternalLinksOpenInNewTab();
  initializeDetailModal();
  initializeMobileGallery();
  initializeProjectTransitions();
  initializeProjectPrefetch();
});
