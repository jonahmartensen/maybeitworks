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

  const detailButtons = document.querySelectorAll('.detail-gallery-button');
  const imageModalImage = imageModal.querySelector('img');
  const imageModalClose = imageModal.querySelector('.image-modal-close');

  const hideImageModal = () => {
    imageModal.classList.remove('visible');
    imageModal.setAttribute('aria-hidden', 'true');
  };

  detailButtons.forEach((button) => {
    button.addEventListener('click', () => {
      imageModalImage.src = button.dataset.image;
      imageModal.classList.add('visible');
      imageModal.setAttribute('aria-hidden', 'false');
    });
  });

  imageModalClose.addEventListener('click', hideImageModal);

  imageModal.addEventListener('click', (event) => {
    if (event.target === imageModal) {
      hideImageModal();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && imageModal.classList.contains('visible')) {
      hideImageModal();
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
          { duration: 350, easing: 'ease', fill: 'forwards' }
        );
      });

      window.setTimeout(() => {
        const startBounds = link.getBoundingClientRect();
        const navigation = document.querySelector('body > header');
        const navigationBottom = navigation?.getBoundingClientRect().bottom ?? 0;
        const heroBottom = window.innerHeight * 0.9;
        const sourceImage = link.querySelector('img');
        const clone = link.cloneNode(true);
        const cloneImage = clone.querySelector('img');
        const cloneOverlay = clone.querySelector('.gallery-overlay');

        if (!sourceImage || !cloneImage) {
          window.location.assign(link.href);
          return;
        }

        if (typeof clone.animate !== 'function') {
          window.location.assign(link.href);
          return;
        }

        const imageStyle = window.getComputedStyle(sourceImage);
        const linkStyle = window.getComputedStyle(link);
        const targetHeight = Math.max(0, heroBottom - navigationBottom);
        const targetProgress = 0.9;
        const endBounds = {
          top: startBounds.top + (navigationBottom - startBounds.top) * targetProgress,
          left: startBounds.left * (1 - targetProgress),
          width: startBounds.width + (window.innerWidth - startBounds.width) * targetProgress,
          height: startBounds.height + (targetHeight - startBounds.height) * targetProgress
        };
        const endRadius = `${Number.parseFloat(linkStyle.borderRadius) * (1 - targetProgress)}px`;

        clone.classList.add('gallery-transition-clone');
        clone.removeAttribute('href');
        clone.setAttribute('aria-hidden', 'true');
        clone.style.position = 'fixed';
        clone.style.top = `${startBounds.top}px`;
        clone.style.left = `${startBounds.left}px`;
        clone.style.width = `${startBounds.width}px`;
        clone.style.height = `${startBounds.height}px`;
        clone.style.margin = '0';
        clone.style.zIndex = '3000';
        clone.style.pointerEvents = 'none';
        clone.style.transformOrigin = 'top left';
        clone.style.visibility = 'hidden';

        cloneImage.src = sourceImage.currentSrc || sourceImage.src;
        cloneImage.removeAttribute('srcset');
        cloneImage.removeAttribute('sizes');
        cloneImage.loading = 'eager';
        cloneImage.style.transform = imageStyle.transform;
        cloneImage.style.transformOrigin = imageStyle.transformOrigin;

        document.documentElement.append(clone);

        const beginZoom = () => {
          clone.style.visibility = 'visible';
          item.style.visibility = 'hidden';

          const animation = clone.animate(
            [
              {
                top: `${startBounds.top}px`,
                left: `${startBounds.left}px`,
                width: `${startBounds.width}px`,
                height: `${startBounds.height}px`,
                borderRadius: linkStyle.borderRadius
              },
              {
                top: `${endBounds.top}px`,
                left: `${endBounds.left}px`,
                width: `${endBounds.width}px`,
                height: `${endBounds.height}px`,
                borderRadius: endRadius
              }
            ],
            { duration: 1100, easing: 'cubic-bezier(0.9, 0, 1, 1)', fill: 'forwards' }
          );

          animation.onfinish = () => window.location.assign(link.href);
          cloneImage.animate(
            [{ transform: imageStyle.transform }, { transform: 'none' }],
            { duration: 1100, easing: 'cubic-bezier(0.9, 0, 1, 1)', fill: 'forwards' }
          );
          cloneOverlay?.animate(
            [{ opacity: window.getComputedStyle(cloneOverlay).opacity }, { opacity: 0 }],
            { duration: 200, easing: 'ease', fill: 'forwards' }
          );
        };

        if (typeof cloneImage.decode === 'function') {
          cloneImage.decode().then(beginZoom, () => {
            clone.remove();
            window.location.assign(link.href);
          });
        } else {
          beginZoom();
        }
      }, 50);
    });
  });
}

function initializeProjectNavigationFade() {
  const header = document.querySelector('.project-page .hero-screen > header');

  if (!header || !document.referrer || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const referrer = new URL(document.referrer);

  if (referrer.origin !== window.location.origin || !referrer.pathname.endsWith('/projects.html')) {
    return;
  }

  header.animate(
    [{ opacity: 0 }, { opacity: 1 }],
    { duration: 500, easing: 'ease', fill: 'both' }
  );
}

initializeProjectNavigationFade();

document.addEventListener('DOMContentLoaded', () => {
  makeExternalLinksOpenInNewTab();
  initializeDetailModal();
  initializeMobileGallery();
  initializeProjectTransitions();
});
