(() => {
  const status = document.getElementById('offline-status');
  const installButton = document.getElementById('install-app');
  const updateButton = document.getElementById('update-app');
  const installHelp = document.getElementById('install-help');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let installPrompt = null;
  let registration = null;
  let updateRequested = false;

  if (standalone) installHelp.hidden = true;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });
  installButton.addEventListener('click', async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    installButton.hidden = true;
    try { await prompt.prompt(); await prompt.userChoice; }
    catch { installHelp.open = true; }
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    installButton.hidden = true;
    installHelp.hidden = true;
  });

  async function checkOffline() {
    const worker = navigator.serviceWorker.controller;
    if (!worker) return;
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      status.textContent = '离线状态检查超时，请联网重新打开游戏。';
    }, 6000);
    channel.port1.onmessage = event => {
      clearTimeout(timer);
      channel.port1.close();
      status.textContent = event.data.ready
        ? '已缓存，可离线游玩。' + (standalone ? '' : ' 可添加到主屏幕。')
        : '离线资源不完整，请保持联网并重新打开游戏。';
    };
    worker.postMessage({ type: 'OFFLINE_STATUS' }, [channel.port2]);
  }

  if (location.protocol === 'file:') {
    status.textContent = '当前是电脑本地文件。发布到 HTTPS 网址后，才能安装并启用离线游玩。';
    return;
  }
  if (!window.isSecureContext || !('serviceWorker' in navigator)) {
    status.textContent = '此环境无法启用离线缓存，请通过 HTTPS 网址用 Safari 打开。';
    return;
  }

  updateButton.addEventListener('click', () => {
    if (!registration?.waiting) return;
    updateRequested = true;
    updateButton.disabled = true;
    status.textContent = '正在更新，即将重新打开游戏…';
    registration.waiting.postMessage({ type: 'ACTIVATE_UPDATE' });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updateRequested) { location.reload(); return; }
    checkOffline();
  });
  window.addEventListener('online', checkOffline);

  async function setup() {
    status.textContent = '正在缓存游戏，首次打开请保持联网…';
    try {
      registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      const showUpdate = () => { updateButton.hidden = !registration.waiting; };
      showUpdate();
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed') showUpdate();
          if (installing.state === 'redundant' && !registration.active) {
            status.textContent = '离线缓存未完成，请检查网络后重新打开游戏。';
          }
        });
      });
      await navigator.serviceWorker.ready;
      await checkOffline();
    } catch {
      status.textContent = '离线缓存未完成，请检查网络或浏览器存储权限后重新打开。';
    }
  }
  setup();
})();
