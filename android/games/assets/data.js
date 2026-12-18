(function (NS) {
  'use strict';

  NS.state = {
    palette: '',
    view: 'platforms',
    platformId: null,
    platformName: '',
    platforms: [],
    games: [],
    gamesVersion: -1,
    artStatus: { hasKeys: false, running: false, error: '', missing: 0 },
    artWasRunning: false,
    modal: null,
    pickerChecked: new Set()
  };
  NS.els = {};

  NS.$ = function (id) {
    return document.getElementById(id);
  };

  NS.bridge = function () {
    return window.NetStar || null;
  };

  function parse(raw, fallback) {
    try {
      var value = JSON.parse(raw || '');
      if (value && typeof value === 'object') {
        return value;
      }
    } catch (error) {
      // Use the fallback.
    }
    return fallback;
  }

  NS.refreshPlatforms = function () {
    var api = NS.bridge();
    if (!api || typeof api.getPlatforms !== 'function') {
      NS.renderPlatforms();
      return;
    }
    var platforms = parse(api.getPlatforms(), []);
    if (!Array.isArray(platforms)) {
      platforms = [];
    }
    NS.state.platforms = platforms.filter(function (platform) {
      return platform && typeof platform.id === 'string' && typeof platform.name === 'string';
    });
    NS.renderPlatforms();
  };

  NS.refreshGames = function () {
    var api = NS.bridge();
    if (!api || !NS.state.platformId) {
      return;
    }
    var games = parse(api.getGames(NS.state.platformId), []);
    if (!Array.isArray(games)) {
      games = [];
    }
    NS.state.games = games.filter(function (game) {
      return game && typeof game.id === 'string' && typeof game.title === 'string';
    });
    try {
      NS.state.gamesVersion = api.getGamesVersion ? api.getGamesVersion() : NS.state.gamesVersion;
    } catch (error) {
      // Keep the last version.
    }
    NS.renderGames();
  };

  NS.openPlatform = function (id, name) {
    NS.state.view = 'games';
    NS.state.platformId = id;
    NS.state.platformName = name || id;
    NS.state.gamesVersion = -1;
    NS.refreshGames();
    NS.updateHeader();
  };

  NS.showPlatforms = function () {
    NS.state.view = 'platforms';
    NS.state.platformId = null;
    NS.state.platformName = '';
    NS.state.games = [];
    NS.refreshPlatforms();
    NS.updateHeader();
  };

  NS.refreshArtStatus = function () {
    var api = NS.bridge();
    var status = NS.state.artStatus || { hasKeys: false, running: false, error: '', missing: 0 };
    if (api && typeof api.getArtStatus === 'function') {
      status = parse(api.getArtStatus(), status);
    }
    NS.state.artStatus = status;
    if (NS.updateArtNote) {
      NS.updateArtNote(status);
    }
    return status;
  };

  NS.refreshTheme = function () {
    var api = NS.bridge();
    var raw = '';
    if (api && typeof api.getPalette === 'function') {
      try {
        raw = api.getPalette() || '';
      } catch (error) {
        raw = '';
      }
    }
    var next = /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : NS.DEFAULT_PALETTE;
    if (next === NS.state.palette) {
      return false;
    }
    NS.state.palette = next;
    if (NS.applyTheme) {
      NS.applyTheme(next, NS.els.backdrop);
    }
    return true;
  };

  function saveSettingsFields() {
    var values = {};
    var idInput = document.getElementById('igdbClientId');
    var secretInput = document.getElementById('igdbClientSecret');
    if (idInput) {
      values.igdbClientId = idInput.value;
    }
    if (secretInput) {
      values.igdbClientSecret = secretInput.value;
    }
    return values;
  }

  function restoreSettingsFields(values) {
    if (!values) {
      return;
    }
    var idInput = document.getElementById('igdbClientId');
    var secretInput = document.getElementById('igdbClientSecret');
    if (idInput && typeof values.igdbClientId === 'string') {
      idInput.value = values.igdbClientId;
    }
    if (secretInput && typeof values.igdbClientSecret === 'string') {
      secretInput.value = values.igdbClientSecret;
    }
  }

  function refreshAndRender() {
    var api = NS.bridge();
    NS.refreshTheme();
    NS.refreshPlatforms();
    if (NS.state.view === 'games') {
      NS.refreshGames();
    }
    NS.refreshArtStatus();
    if (NS.state.modal === 'settings' && NS.openSettingsModal) {
      var oldBody = document.querySelector('#modalRoot .modal-body');
      var oldScroll = oldBody ? oldBody.scrollTop : 0;
      var values = saveSettingsFields();
      NS.openSettingsModal();
      var newBody = document.querySelector('#modalRoot .modal-body');
      if (newBody) {
        newBody.scrollTop = oldScroll;
      }
      restoreSettingsFields(values);
    }
    if (api && typeof api.startArtLookup === 'function') {
      try {
        api.startArtLookup();
      } catch (error) {
        // Lookup start is best-effort; status polling shows any error.
      }
    }
  }

  window.netstarOnResume = function () {
    refreshAndRender();
  };

  window.netstarHandleBack = function () {
    if (NS.state.modal) {
      NS.closeModal();
      return true;
    }
    if (NS.state.view === 'games') {
      NS.showPlatforms();
      return true;
    }
    return false;
  };

  function ensureArtPolling() {
    setInterval(function () {
      var api = NS.bridge();
      if (!api) {
        return;
      }
      var status = NS.refreshArtStatus();
      var version = NS.state.gamesVersion;
      if (api.getGamesVersion) {
        try {
          version = api.getGamesVersion();
        } catch (error) {
          version = NS.state.gamesVersion;
        }
      }
      var runningChanged = !!status.running !== !!NS.state.artWasRunning;
      var versionChanged = version !== NS.state.gamesVersion;
      if (versionChanged || runningChanged) {
        var wasRunning = NS.state.artWasRunning;
        NS.state.artWasRunning = !!status.running;
        if (versionChanged || (wasRunning && !status.running)) {
          NS.refreshPlatforms();
          if (NS.state.view === 'games') {
            NS.refreshGames();
          }
        }
      }
    }, 900);
  }

  function init() {
    NS.els.backdrop = NS.$('backdrop');
    NS.els.screenTitle = NS.$('screenTitle');
    NS.els.screenSub = NS.$('screenSub');
    NS.els.backButton = NS.$('backButton');
    NS.els.settingsButton = NS.$('settingsButton');
    NS.els.platformView = NS.$('platformView');
    NS.els.platformList = NS.$('platformList');
    NS.els.emptyGames = NS.$('emptyGames');
    NS.els.emptyAddAndroid = NS.$('emptyAddAndroid');
    NS.els.emptyAddFolder = NS.$('emptyAddFolder');
    NS.els.igdbHint = NS.$('igdbHint');
    NS.els.igdbHintButton = NS.$('igdbHintButton');
    NS.els.gamesView = NS.$('gamesView');
    NS.els.gamesPlatformLabel = NS.$('gamesPlatformLabel');
    NS.els.addAndroidGamesButton = NS.$('addAndroidGamesButton');
    NS.els.gameList = NS.$('gameList');
    NS.els.emptyPlatform = NS.$('emptyPlatform');
    NS.els.emptyPlatformHint = NS.$('emptyPlatformHint');
    NS.els.emptyPlatformActions = NS.$('emptyPlatformActions');
    NS.els.modalRoot = NS.$('modalRoot');

    NS.refreshTheme();
    NS.bindStatic();
    NS.refreshPlatforms();
    NS.refreshArtStatus();
    var api = NS.bridge();
    if (api && typeof api.startArtLookup === 'function') {
      try {
        api.startArtLookup();
      } catch (error) {
        // No keys or already running.
      }
    }
    NS.updateHeader();
    ensureArtPolling();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.NS);
