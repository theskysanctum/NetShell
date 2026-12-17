(function (NS) {
  'use strict';

  var LONG_PRESS_MS = 550;
  var pressTimer = null;
  var pressStartX = 0;
  var pressStartY = 0;
  var suppressClickUntil = 0;

  function els() {
    return NS.els;
  }

  var NETSTAR_ITEMS = [
    {
      label: 'Adapter',
      tile: 'netstar-adapt',
      icon: 'netstar-adapt-icon',
      svg: '<svg viewBox="0 0 24 24"><rect x="8.8" y="8.2" width="6.4" height="5.3" rx="0.8" fill="#ffffff"></rect><path d="M10.4 8.2V6.4M13.6 8.2V6.4M12 13.5V16.8" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" fill="none"></path></svg>'
    },
    {
      label: 'Escapes',
      tile: 'escapes',
      icon: 'escapes-icon',
      svg: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2.5" fill="none" stroke="#ffffff" stroke-width="1.8"></rect><circle cx="8.5" cy="10" r="1.5" fill="#ffffff"></circle><path d="M4.5 16.5l4.5-3.8 3.2 2.8 2.6-2 4.7 3" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg>'
    },
    {
      label: 'Remote',
      tile: 'netstar-remote',
      icon: 'netstar-remote-icon',
      svg: '<svg viewBox="0 0 24 24"><path d="M13.68 3.36L6.72 13.44H11.04L9.6 20.88L17.28 10.08H12.48Z" fill="currentColor"></path></svg>'
    }
  ];

  function openNetStarMenu() {
    var state = NS.state;
    state.modal = 'netstar';
    var parts = buildModal('NetStar', {
      footer: [{ label: 'Done', onClick: closeModal }]
    });
    var list = document.createElement('div');
    list.className = 'app-list netstar-menu';

    NETSTAR_ITEMS.forEach(function (item) {
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'app-row';
      row.setAttribute('aria-label', item.label);

      var label = document.createElement('span');
      label.className = 'app-row-label';
      label.textContent = item.label;

      var icon = document.createElement('span');
      icon.className = 'app-row-icon netstar-app-icon ' + item.icon;
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = item.svg;

      row.appendChild(label);
      row.appendChild(icon);
      row.addEventListener('click', function () {
        var api = NS.bridge();
        closeModal();
        if (api) {
          api.openTile(item.tile);
        }
      });
      list.appendChild(row);
    });

    parts.body.appendChild(list);
    showModal(parts);
  }

  function renderApps() {
    var state = NS.state;
    els().appList.textContent = '';
    var empty = state.pinned.length === 0;
    els().emptyHome.hidden = !empty;
    if (empty) {
      return;
    }

    var byKey = {};
    state.apps.forEach(function (app) {
      byKey[app.key] = app;
    });

    NS.sortAppKeys(state.pinned, state.apps).forEach(function (key) {
      var app = byKey[key];
      if (!app) {
        return;
      }
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'app-row';
      row.setAttribute('aria-label', app.label);

      var label = document.createElement('span');
      label.className = 'app-row-label';
      label.textContent = app.label;

      var icon = document.createElement('img');
      icon.className = 'app-row-icon';
      icon.alt = '';
      icon.draggable = false;
      if (app.icon) {
        icon.src = app.icon;
      }

      row.appendChild(label);
      row.appendChild(icon);
      attachAppRowEvents(row, app);
      els().appList.appendChild(row);
    });
  }

  function attachAppRowEvents(row, app) {
    row.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse' && event.button !== 0) {
        return;
      }
      pressStartX = event.clientX;
      pressStartY = event.clientY;
      if (pressTimer) {
        clearTimeout(pressTimer);
      }
      pressTimer = setTimeout(function () {
        pressTimer = null;
        suppressClickUntil = Date.now() + 800;
        openAppMenu(app);
      }, LONG_PRESS_MS);
    });

    row.addEventListener('pointermove', function (event) {
      if (!pressTimer) {
        return;
      }
      if (Math.abs(event.clientX - pressStartX) > 10 ||
          Math.abs(event.clientY - pressStartY) > 10) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    });

    function cancelPress() {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    }

    row.addEventListener('pointerup', cancelPress);
    row.addEventListener('pointercancel', cancelPress);
    row.addEventListener('pointerleave', cancelPress);
    row.addEventListener('contextmenu', function (event) {
      event.preventDefault();
    });
    row.addEventListener('click', function () {
      if (Date.now() < suppressClickUntil) {
        return;
      }
      var api = NS.bridge();
      if (api) {
        api.launchApp(app.key, app.label);
      }
    });
  }

  function closeModal() {
    NS.state.modal = null;
    els().modalRoot.textContent = '';
  }

  function buildModal(titleText, options) {
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    var card = document.createElement('div');
    card.className = 'modal-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', titleText);

    var head = document.createElement('div');
    head.className = 'modal-head';

    var title = document.createElement('h2');
    title.className = 'modal-title';
    title.textContent = titleText;

    var closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'modal-close';
    closeButton.setAttribute('aria-label', 'Close');
    closeButton.textContent = '\u00d7';
    closeButton.addEventListener('click', closeModal);

    head.appendChild(title);
    head.appendChild(closeButton);

    var body = document.createElement('div');
    body.className = 'modal-body' + (options && options.flush ? ' flush' : '');

    card.appendChild(head);
    card.appendChild(body);

    if (options && options.footer) {
      var foot = document.createElement('div');
      foot.className = 'modal-foot';
      options.footer.forEach(function (item) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-text';
        button.textContent = item.label;
        button.addEventListener('click', item.onClick);
        foot.appendChild(button);
      });
      card.appendChild(foot);
    }

    overlay.appendChild(card);
    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) {
        closeModal();
      }
    });

    return { overlay: overlay, card: card, body: body };
  }

  function showModal(parts) {
    els().modalRoot.textContent = '';
    els().modalRoot.appendChild(parts.overlay);
  }

  function openThemeModal() {
    var state = NS.state;
    state.modal = 'theme';
    var parts = buildModal('Theme colour', {
      footer: [{ label: 'OK', onClick: closeModal }]
    });
    var grid = document.createElement('div');
    grid.className = 'swatch-grid';

    NS.PALETTES.forEach(function (hex) {
      var swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.className = 'swatch' + (hex === state.palette ? ' selected' : '');
      swatch.setAttribute('aria-label', 'Theme colour ' + hex);
      swatch.style.background = 'linear-gradient(135deg, ' +
        NS.shiftLightness(hex, 0.17) + ' 0%, ' + hex + ' 52%, ' +
        NS.shiftLightness(hex, -0.16) + ' 100%)';
      swatch.addEventListener('click', function () {
        var api = NS.bridge();
        if (api) {
          api.setPalette(hex);
        }
        state.palette = hex;
        NS.applyTheme(hex, els().backdrop);
        closeModal();
      });
      grid.appendChild(swatch);
    });

    parts.body.appendChild(grid);
    showModal(parts);
  }

  function openAddAppsModal() {
    var state = NS.state;
    var api = NS.bridge();
    if (state.apps.length === 0) {
      if (api) {
        api.toast('No other apps to add.');
      }
      return;
    }

    state.modal = 'add';
    state.pickerChecked = new Set(state.pinned);
    var parts = buildModal('Add apps to your home screen', {
      flush: true,
      footer: [
        { label: 'Cancel', onClick: closeModal },
        { label: 'Done', onClick: applyPickerSelection }
      ]
    });

    state.apps.forEach(function (app) {
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'pick-row';
      row.setAttribute('role', 'checkbox');
      row.setAttribute('aria-checked', state.pickerChecked.has(app.key) ? 'true' : 'false');

      var box = document.createElement('span');
      box.className = 'checkbox';
      box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
        '<path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke-width="2.6" ' +
        'stroke-linecap="round" stroke-linejoin="round"></path></svg>';

      var label = document.createElement('span');
      label.className = 'pick-label';
      label.textContent = app.label;

      row.appendChild(box);
      row.appendChild(label);
      row.addEventListener('click', function () {
        if (state.pickerChecked.has(app.key)) {
          state.pickerChecked.delete(app.key);
        } else {
          state.pickerChecked.add(app.key);
        }
        row.setAttribute('aria-checked', state.pickerChecked.has(app.key) ? 'true' : 'false');
      });
      parts.body.appendChild(row);
    });

    showModal(parts);
  }

  function applyPickerSelection() {
    var state = NS.state;
    var api = NS.bridge();
    var chosen = state.pickerChecked;
    var next = state.pinned.filter(function (key) {
      return chosen.has(key);
    });
    state.apps.forEach(function (app) {
      if (chosen.has(app.key) && next.indexOf(app.key) === -1) {
        next.push(app.key);
      }
    });
    next = NS.sortAppKeys(next, state.apps);
    state.pinned = next;
    if (api) {
      api.setPinned(next.join('\n'));
    }
    closeModal();
    renderApps();
  }

  function addMenuItem(parent, text, onClick) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'menu-item';
    button.textContent = text;
    button.addEventListener('click', onClick);
    parent.appendChild(button);
  }

  function openAppMenu(app) {
    var state = NS.state;
    state.modal = 'menu';
    var parts = buildModal(app.label, {
      footer: [{ label: 'Cancel', onClick: closeModal }]
    });

    var sub = document.createElement('div');
    sub.className = 'menu-app';
    sub.textContent = app.package;
    parts.body.appendChild(sub);

    addMenuItem(parts.body, 'Remove from home', function () {
      state.pinned = NS.sortAppKeys(state.pinned.filter(function (key) {
        return key !== app.key;
      }), state.apps);
      var api = NS.bridge();
      if (api) {
        api.setPinned(state.pinned.join('\n'));
      }
      closeModal();
      renderApps();
    });

    addMenuItem(parts.body, 'App info', function () {
      var api = NS.bridge();
      if (api) {
        api.appInfo(app.package, app.label);
      }
      closeModal();
    });

    if (!app.system) {
      addMenuItem(parts.body, 'Uninstall', function () {
        var api = NS.bridge();
        if (api) {
          api.uninstall(app.package, app.label);
        }
        closeModal();
      });
    }

    showModal(parts);
  }

  function openSettingsModal() {
    var state = NS.state;
    var api = NS.bridge();
    var enabled = false;
    if (api) {
      try {
        enabled = !!api.notificationsEnabled();
      } catch (error) {
        enabled = false;
      }
    }

    state.modal = 'settings';
    var parts = buildModal('Settings', {
      footer: [{ label: 'Done', onClick: closeModal }]
    });

    var section = document.createElement('div');
    section.className = 'settings-section';
    section.textContent = 'NOTIFICATIONS';
    parts.body.appendChild(section);

    var row = document.createElement('button');
    row.type = 'button';
    row.className = 'settings-row';
    row.setAttribute('role', 'switch');
    row.setAttribute('aria-checked', enabled ? 'true' : 'false');

    var text = document.createElement('span');
    text.className = 'settings-text';
    var title = document.createElement('span');
    title.className = 'settings-title';
    title.textContent = 'Allow notifications';
    var hint = document.createElement('span');
    hint.className = 'settings-hint';
    hint.textContent = 'Let NetStar show notifications pushed to this home screen.';
    text.appendChild(title);
    text.appendChild(hint);

    var toggle = document.createElement('span');
    toggle.className = 'switch';
    toggle.setAttribute('aria-hidden', 'true');

    row.appendChild(text);
    row.appendChild(toggle);
    row.addEventListener('click', function () {
      if (!api) {
        return;
      }
      if (enabled) {
        api.openNotificationSettings();
      } else {
        api.requestNotificationPermission();
      }
    });
    parts.body.appendChild(row);

    var note = document.createElement('div');
    note.className = 'settings-note';
    note.textContent = enabled
      ? 'Notifications are on. Tap the switch to change them in Android settings.'
      : 'Turn this on to allow notifications from NetStar and its apps.';
    parts.body.appendChild(note);

    var test = document.createElement('button');
    test.type = 'button';
    test.className = 'settings-action';
    test.textContent = 'Send test notification';
    test.addEventListener('click', function () {
      if (!api) {
        return;
      }
      if (!enabled) {
        api.toast('Turn on notifications first.');
        return;
      }
      api.sendTestNotification();
    });
    parts.body.appendChild(test);

    showModal(parts);
  }

  function bindStatic() {
    els().netstarButton.addEventListener('click', openNetStarMenu);
    els().themeButton.addEventListener('click', openThemeModal);
    els().settingsButton.addEventListener('click', openSettingsModal);
    els().addAppsButton.addEventListener('click', openAddAppsModal);
    els().emptyHome.addEventListener('click', openAddAppsModal);
  }

  NS.renderApps = renderApps;
  NS.closeModal = closeModal;
  NS.openSettingsModal = openSettingsModal;
  NS.bindStatic = bindStatic;
})(window.NS);
