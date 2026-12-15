// Skills IDE Window Tab Switching & Keyboard Navigation

export function initIde(opts = {}) {
  const container = opts instanceof Element ? opts : document.querySelector('#skills');
  if (!container) return { destroy: () => {} };
  const ideWindow = container.querySelector('.ide-window');
  if (!ideWindow) return { destroy: () => {} };

  const tabs = Array.from(ideWindow.querySelectorAll('[role="tab"]'));
  const panels = Array.from(ideWindow.querySelectorAll('[role="tabpanel"]'));
  const treeFiles = Array.from(ideWindow.querySelectorAll('.ide-tree-file'));
  const statusLang = ideWindow.querySelector('.ide-status-lang');
  const fileLanguages = ['Python', 'JSON', 'Markdown'];

  let activeIndex = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
  if (activeIndex < 0) activeIndex = 0;
  let focusedIndex = activeIndex;

  function switchTab(index, focusTab = false) {
    if (index < 0 || index >= tabs.length) return;
    activeIndex = index;
    focusedIndex = index;

    tabs.forEach((tab, i) => {
      const isSelected = i === index;
      tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      tab.classList.toggle('is-active', isSelected);
      tab.tabIndex = isSelected ? 0 : -1;
      if (isSelected && focusTab) tab.focus();
    });

    panels.forEach((panel, i) => {
      const isSelected = i === index;
      panel.hidden = !isSelected;
      panel.classList.toggle('is-active', isSelected);
    });

    treeFiles.forEach((fileBtn, i) => {
      const isSelected = i === index;
      fileBtn.classList.toggle('is-active', isSelected);
      fileBtn.setAttribute('aria-current', isSelected ? 'true' : 'false');
    });

    if (statusLang) {
      statusLang.textContent = fileLanguages[index] || '';
    }
  }

  // Hide inactive panels in JS initially
  switchTab(activeIndex);

  // Keyboard navigation for tablist (roving tabindex)
  const tablist = ideWindow.querySelector('[role="tablist"]');

  function onTabKeydown(e) {
    if (!tabs.length) return;
    const count = tabs.length;
    let nextIndex = focusedIndex;
    let handled = false;

    if (e.key === 'ArrowRight') {
      nextIndex = (focusedIndex + 1) % count;
      handled = true;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (focusedIndex - 1 + count) % count;
      handled = true;
    } else if (e.key === 'Home') {
      nextIndex = 0;
      handled = true;
    } else if (e.key === 'End') {
      nextIndex = count - 1;
      handled = true;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      switchTab(focusedIndex, true);
      return;
    }

    if (handled) {
      e.preventDefault();
      focusedIndex = nextIndex;
      tabs.forEach((tab, i) => {
        tab.tabIndex = i === focusedIndex ? 0 : -1;
      });
      tabs[focusedIndex].focus();
    }
  }

  function onTabFocus(e) {
    const idx = tabs.indexOf(e.currentTarget);
    if (idx !== -1) focusedIndex = idx;
  }

  const tabClickHandlers = tabs.map((tab, i) => {
    const handler = () => switchTab(i);
    tab.addEventListener('click', handler);
    tab.addEventListener('focus', onTabFocus);
    return { tab, handler };
  });

  if (tablist) {
    tablist.addEventListener('keydown', onTabKeydown);
  }

  // Navigator tree file click
  const treeClickHandlers = treeFiles.map((btn, i) => {
    const handler = () => switchTab(i);
    btn.addEventListener('click', handler);
    return { btn, handler };
  });

  return {
    destroy() {
      tabClickHandlers.forEach(({ tab, handler }) => {
        tab.removeEventListener('click', handler);
        tab.removeEventListener('focus', onTabFocus);
      });
      if (tablist) {
        tablist.removeEventListener('keydown', onTabKeydown);
      }
      treeClickHandlers.forEach(({ btn, handler }) => {
        btn.removeEventListener('click', handler);
      });
      panels.forEach((p) => {
        p.hidden = false;
      });
    },
  };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initIde());
  } else {
    initIde();
  }
}
