import recordings from '../dist/assets/bgm/catalog.json' with { type: 'json' };
import { el, icons, read, save } from './ui.js';
import { musicField, MusicSpeakers } from './bgm-acoustics.js';
import { drumTracks, renderDrumTrack } from './bgm-rock-drums.js';
import { isBundled, canSaveRecording, recordingKey, recordingLibrary, musicFile } from './bgm-files.js';

const catalog = [...recordings, ...drumTracks.map(t => ({...t, list:'drums', score:'rock-kit-v1'}))];

const formatTime = (seconds) =>
  Number.isFinite(seconds)
    ? Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
    : '';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const find = (id) => catalog.find((track) => track.id === id);
let youtubeApi;
function loadYoutube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!youtubeApi)
    youtubeApi = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timer = setTimeout(() => fail(), 6500);
      function fail() {
        clearTimeout(timer);
        script.remove();
        reject(Error('平台播放器暂时无法连接'));
      }
      window.onYouTubeIframeAPIReady = () => {
        clearTimeout(timer);
        resolve(window.YT);
      };
      script.onerror = fail;
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.append(script);
    }).catch((e) => {
      youtubeApi = null;
      throw e;
    });
  return youtubeApi;
}

export function createBgm(sound, beforeOpen) {
  const panel = el('bgm-panel'),
    rows = el('bgm-tracks'),
    provider = el('bgm-provider');
  const fileInput = el('bgm-file'),
    volumeInput = el('bgm-volume'),
    loopInput = el('bgm-loop'),
    outputInput = el('bgm-output');
  const localIds = new Set(),
    transientFiles = new Map();
  const downloadButton = el('bgm-save-original'), downloads = new Map();
  const library = recordingLibrary(() => { renderRows(); renderDownload(); renderState(); }, renderDrumTrack,
    (track, percent) => {
      downloads.set(track.id, percent);
      if (track.id === selected.id) renderDownload();
    });
  const libraryReady = musicFile().then(ids => {
    for (const id of ids) (id.startsWith('audio/') ? library.saved : localIds).add(id);
  }).catch(() => {});
  const saveListButton = el('bgm-save-list');
  let savingList, saveNotice = '', saveFailed = false;
  let selected = find(read('bgm-track', '')) ?? find('airport-lounge') ?? catalog[0],
    list = selected.list;
  let volume = clamp(Number(read('bgm-volume', 0.65)), 0, 1);
  if (!Number.isFinite(volume)) volume = 0.65;
  let loop = read('bgm-loop', 'list') === 'one' ? 'one' : 'list';
  let output = read('bgm-output', 'cabin') === 'outdoor' ? 'outdoor' : 'cabin';
  let muted = !sound.enabled,
    expanded = false,
    trigger,
    revision = 0,
    status = '',
    playing = false,
    loading = false;
  let graph,
    media,
    widget,
    external = '',
    assigned = '',
    objectUrl,
    field = musicField(),
    lastFieldTime = 0,
    racePose;
  let waitingImport, sourceStartTimer, videoClock, fallbackVersion, sourceFailed;
  const autoFailures = new Set();
  const processed = new Audio(),
    remote = new Audio();
  processed.crossOrigin = 'anonymous';
  for (const a of [processed, remote]) {
    a.preload = 'none';
    a.addEventListener('ended', () => {
      if (a === media) ended();
    });
    a.addEventListener('timeupdate', () => {
      if (a === media && expanded) clock();
    });
    a.addEventListener('playing', () => {
      if (a === media) {
        clearTimeout(sourceStartTimer);
        playing = true;
        loading = false;
        status = '';
        autoFailures.clear();
        renderState();
      }
    });
    a.addEventListener('error', () => {
      if (a === media && a.error) sourceFailed?.();
    });
  }

  const versions = read('bgm-versions', {}) || {};
  const preferredIndex = track => {
    const index = Number(versions[track.id] ?? track.defaultEdition ?? 0);
    return Number.isInteger(index) && index >= 0 && index <= (track.variants?.length ?? 0) ? index : 0;
  };
  function edition(track) {
    const index = track === selected ? (fallbackVersion ?? preferredIndex(track)) : preferredIndex(track);
    const alternate = track.variants?.[Number(index) - 1];
    return alternate ? { id: track.id, title: track.title, ...alternate } : track;
  }
  function playbackNote() {
    if (muted) return '游戏声音已关闭';
    if (external === 'bili') return '平台视频使用原播放器的声音与循环设置';
    if (localIds.has(selected.id)) return '本机音源 · 车载立体声';
    const track = edition(selected);
    const alternate = fallbackVersion == null ? '' : '已切换至上方版本 · ';
    if (track.download) return library.saved.has(recordingKey(track)) ? '本机无损原声 · 车载立体声' : 'FLAC 无损原声 · 车载立体声';
    if (isBundled(track)) return alternate + (library.saved.has(recordingKey(track)) ? '已保存到本机 · 车载立体声' :
      saveFailed ? '游戏内置音源 · 本机存储不可用' : '游戏内置音源 · 车载立体声');
    if (fallbackVersion != null) return alternate + '车载播放';
    if (track.stream) return '车载立体声';
    if (track.publicAudio || track.youtube) return '在线音源 · 音量随距离、车门和车顶变化';
    return '尚未确认版本，可为这首歌选择本机音频';
  }
  function clock() {
    const now = media?.currentTime ?? widget?.getCurrentTime?.();
    const duration =
      external === 'bili'
        ? selected.biliSeconds
        : media?.duration || widget?.getDuration?.() || edition(selected).seconds;
    el('bgm-clock').textContent =
      Number.isFinite(now) && duration
        ? formatTime(now) + ' / ' + formatTime(duration)
        : formatTime(duration);
  }
  function renderState() {
    const platformControls = external === 'bili';
    for (const control of [volumeInput, loopInput, outputInput]) control.disabled = platformControls;
    const play = el('bgm-play');
    const action = external === 'bili' ? '停止平台播放' : playing || loading ? '暂停' : '播放';
    play.setAttribute('aria-label', action);
    play.title = action;
    const icon = action === '播放' ? 'playMusic' : 'pause';
    if (play.dataset.icon !== icon) {
      play.dataset.icon = icon;
      play.innerHTML = '<i data-i="' + icon + '"></i>';
      icons(play);
    }
    el('bgm-state').textContent = status || (loading ? (edition(selected).score ? '正在准备鼓组…' : '正在连接音源…') : playbackNote());
    document.querySelectorAll('[data-bgm-open]').forEach((b) => {
      b.setAttribute('aria-expanded', String(expanded));
      b.classList.toggle('is-playing', playing);
      b.title = '车载音乐 · ' + selected.title;
    });
    clock();
  }
  function setLink(id, url, text) {
    const a = el(id);
    a.hidden = !url;
    if (url) {
      a.href = url;
      a.textContent = text;
    } else a.removeAttribute('href');
  }
  function renderDownload() {
    const track = edition(selected);
    downloadButton.hidden = !track.download || localIds.has(track.id);
    if (downloadButton.hidden) return;
    const saved = library.saved.has(recordingKey(track)), percent = downloads.get(track.id);
    downloadButton.disabled = saved || percent !== undefined;
    downloadButton.textContent = saved ? '原声已保存到本机' : percent !== undefined ? '正在保存 ' + percent + '%' :
      '保存原声（' + Math.round(track.bytes / 1e6) + ' MB）';
  }
  async function saveRecording(track) {
    if (!track.download) return library.save(track);
    if (!downloads.has(track.id)) downloads.set(track.id, 0);
    renderDownload();
    try { await library.save(track); }
    finally { downloads.delete(track.id); renderDownload(); }
  }
  async function saveOriginal(track) {
    if (!track.download || downloads.has(track.id)) return;
    try {
      await libraryReady;
      if (track.id === selected.id) {
        status = '';
        renderState();
      }
      await saveRecording(track);
    }
    catch (error) {
      if (track.id === selected.id) {
        status = error.message === '本机存储不可用' ? '无法保存原声，请检查浏览器存储空间后重试' : '原声下载中断，可点保存重试';
        renderState();
      }
    }
  }
  downloadButton.onclick = () => saveOriginal(edition(selected));
  function renderRows() {
    rows.replaceChildren();
    for (const track of catalog.filter((t) => t.list === list)) {
      const button = document.createElement('button'),
        title = document.createElement('span'),
        note = document.createElement('small');
      button.type = 'button';
      button.className = 'bgm-track';
      button.dataset.track = track.id;
      button.setAttribute('aria-pressed', String(track === selected));
      title.textContent = track.title;
      const version = edition(track);
      const mark = canSaveRecording(version) ? (library.saved.has(recordingKey(version)) ? '已保存 · ' : '') : version.publicAudio || version.youtube ? '在线 · ' : '';
      note.textContent = localIds.has(track.id) ? '本机音源' : mark + (version.edition || '待确认版本');
      button.append(title, note);
      rows.append(button);
    }
    panel
      .querySelectorAll('[data-bgm-list]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.bgmList === list)));
    const tracks = downloadableTracks(list), count = tracks.filter(t => library.saved.has(recordingKey(t))).length;
    saveListButton.hidden = tracks.length === 0;
    saveListButton.disabled = !!savingList || count === tracks.length;
    saveListButton.textContent = (savingList === list ? '正在保存' : count === tracks.length ? '已保存' : '保存歌单到本机') +
      '（' + count + '/' + tracks.length + '）';
    el('bgm-save-state').textContent = saveNotice || (catalog.some(t => t.list === list && t.delivery === 'online') ? '在线版需联网，点「为本曲选文件」可导入本机音频。' : '');
  }
  function downloadableTracks(group) {
    const tracks = catalog.filter(t => t.list === group).map(t => {
      const preferred = edition(t);
      return canSaveRecording(preferred) ? preferred : [t, ...(t.variants ?? [])].find(canSaveRecording);
    }).filter(Boolean);
    return [...new Map(tracks.map(track => [recordingKey(track), track])).values()];
  }
  saveListButton.onclick = async () => {
    if (savingList) return;
    savingList = list;
    saveNotice = '';
    renderRows();
    await libraryReady;
    let failures = 0;
    for (const track of downloadableTracks(savingList)) {
      try { await saveRecording(track); } catch { failures++; }
    }
    saveNotice = failures ? failures + ' 首未保存，请检查网络和设备剩余空间后重试' : '';
    savingList = null;
    renderRows();
  };
  function render() {
    const track = edition(selected),
      versionSelect = el('bgm-edition');
    renderDownload();
    el('bgm-edition-row').hidden = !selected.variants?.length || localIds.has(selected.id);
    versionSelect.replaceChildren();
    if (selected.variants?.length) {
      [selected, ...selected.variants].forEach((v, i) =>
        versionSelect.add(new Option((v.label || v.edition) + (isBundled(v) ? ' · 内置' : ' · 联网'), String(i))),
      );
      versionSelect.value = String(fallbackVersion ?? preferredIndex(selected));
    }
    el('bgm-fallback').hidden = !selected.bili || external === 'bili';
    el('bgm-title').textContent = selected.title;
    el('bgm-version').textContent = (external === 'bili' ? selected.biliTitle : track.edition) || '';
    el('bgm-restore').hidden = !localIds.has(selected.id);
    setLink('bgm-source', external === 'bili' ? selected.biliSource : track.source, '曲目来源');
    setLink(
      'bgm-alternate',
      external === 'bili' ? undefined : selected.alternate,
      selected.alternateLabel || '其他版本',
    );
    const credit = el('bgm-credit');
    credit.replaceChildren();
    if (external === 'bili' && Number.isFinite(selected.biliFavorites))
      credit.textContent =
        '哔哩哔哩 · ' + selected.biliFavorites.toLocaleString('zh-CN') + ' 收藏（选曲时）';
    else if (selected.license) {
      const a = document.createElement('a');
      a.href = selected.licenseUrl;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = selected.license;
      credit.append(selected.artist + ' · ', a, ' · ' + selected.changes);
    } else if (Number.isFinite(track.favorites))
      credit.textContent =
        track.platform +
        ' · ' +
        track.favorites.toLocaleString('zh-CN') +
        ' ' +
        (track.countType || '收藏') +
        '（选曲时）';
    loopInput.value = loop;
    outputInput.value = output;
    volumeInput.value = String(Math.round(volume * 100));
    volumeInput.nextElementSibling.textContent = volumeInput.value + '%';
    renderRows();
    renderState();
  }
  function levels() {
    const v = muted ? 0 : volume;
    graph?.update(field, v * 0.78);
    remote.volume = clamp(v * field.gain, 0, 1);
    remote.muted = muted || v === 0;
    if (widget?.setVolume) widget.setVolume(Math.round(v * field.gain * 100));
  }
  function spatial(player, listener, aperture, now = 0, force = false) {
    if (player) {
      racePose ??= {};
      racePose.player = player;
      racePose.listener = listener;
      racePose.aperture = aperture;
    } else racePose = null;
    if (!force && ((!playing && !loading) || (now - lastFieldTime >= 0 && now - lastFieldTime < 0.04)))
      return;
    lastFieldTime = now;
    field = musicField(player, listener, aperture, output);
    levels();
  }
  function refreshField() {
    spatial(racePose?.player, racePose?.listener, racePose?.aperture, 0, true);
  }
  function syncPanel() {
    const mini = !expanded && !!external;
    if (expanded || mini) {
      if (!panel.open) panel.show();
    } else if (panel.open) panel.close();
    panel.classList.toggle('bgm-mini', mini);
    el('bgm-expand').hidden = !mini;
    provider.hidden = !external;
  }
  function release() {
    revision++;
    sourceFailed = null;
    saveFailed = false;
    clearTimeout(sourceStartTimer);
    clearInterval(videoClock);
    const current = media;
    media = null;
    if (current) {
      current.pause();
      current.removeAttribute('src');
      current.load();
    }
    widget?.destroy?.();
    widget = null;
    provider.replaceChildren();
    external = '';
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    playing = loading = false;
    assigned = '';
    status = '';
    syncPanel();
  }
  function open(button, requestedId, saveToDevice = false) {
    if (requestedId && find(requestedId)) selected = find(requestedId);
    beforeOpen();
    expanded = true;
    trigger = button ?? trigger;
    list = selected.list;
    syncPanel();
    render();
    el('bgm-play').focus({ preventScroll: true });
    rows.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
    if (saveToDevice && selected.id === requestedId) void saveOriginal(edition(selected));
  }
  function close() {
    expanded = false;
    syncPanel();
    renderState();
    trigger?.focus({ preventScroll: true });
  }
  const playable = (t) => localIds.has(t.id) || canSaveRecording(t) || t.stream || t.publicAudio || t.youtube || t.bili;
  function step(dir, automatic = false) {
    if (!automatic) autoFailures.clear();
    const group = catalog.filter((t) => t.list === selected.list && playable(t) && !autoFailures.has(t.id));
    if (!group.length) {
      status = '当前歌单暂无可播放音源';
      renderState();
      return;
    }
    const songs = catalog.filter((t) => t.list === selected.list),
      start = songs.indexOf(selected);
    let next;
    for (let offset = 1; offset <= songs.length; offset++) {
      const candidate = songs[(start + dir * offset + songs.length) % songs.length];
      if (group.includes(candidate)) {
        next = candidate;
        break;
      }
    }
    choose(next, automatic);
  }
  function ended() {
    if (loop === 'one') choose(selected, true);
    else step(1, true);
  }
  let automatic = false;
  function failure(message) {
    const skip = automatic;
    if (!loading && !playing && !assigned) return;
    autoFailures.add(selected.id);
    release();
    if (
      skip &&
      loop !== 'one' &&
      catalog.some((t) => t.list === selected.list && playable(t) && !autoFailures.has(t.id))
    ) {
      step(1, true);
      return;
    }
    status = message + '，可重试或选择本机文件';
    renderState();
  }
  async function choose(track, continuation = false, alternateIndex, tried = new Set()) {
    fallbackVersion = alternateIndex;
    release();
    selected = track;
    list = track.list;
    save('bgm-track', track.id);
    if (!continuation) autoFailures.clear();
    automatic = continuation;
    const token = revision;
    track = edition(track);
    loading = true;
    refreshField();
    render();
    // Acquire the shared AudioContext inside the gesture before IndexedDB or a network load.
    const ctx = sound.unlock(true);
    function tryNextEdition() {
      if (token !== revision) return;
      if (localIds.has(selected.id)) return failure('本机文件无法解码，请选择 MP3 或 AAC 音频');
      const editions = [selected, ...(selected.variants ?? [])];
      tried.add(fallbackVersion ?? preferredIndex(selected));
      let index = editions.findIndex((v,i) => !tried.has(i) && isBundled(v));
      if (index < 0) index = editions.findIndex((v,i) => !tried.has(i) && (v.download || v.stream || v.publicAudio || v.youtube));
      if (index >= 0) choose(selected, continuation, index, tried);
      else if (!continuation && selected.bili) fallbackVideo(selected, token);
      else failure('平台暂时无法播放该版本');
    }
    sourceFailed = tryNextEdition;
    try {
      await libraryReady;
      if (token !== revision) return;
      if (!navigator.onLine && !isBundled(track) && !localIds.has(track.id)) {
        const index = [selected, ...(selected.variants ?? [])]
          .findIndex(v => canSaveRecording(v) && library.saved.has(recordingKey(v)));
        if (index >= 0 && index !== (fallbackVersion ?? preferredIndex(selected))) return choose(selected, continuation, index, tried);
      }
      if (localIds.has(track.id) || canSaveRecording(track) || track.stream || track.publicAudio) {
        let url = track.download ?? track.stream ?? track.publicAudio;
        const raw = !localIds.has(track.id) && !canSaveRecording(track) && !track.stream;
        const imported = localIds.has(track.id);
        const bundled = !imported && isBundled(track) ? await library.acquire(track) : null;
        const f = imported ? transientFiles.get(track.id) ?? await musicFile(track.id) :
          track.download ? await library.cached(track) : bundled?.file;
        if (token !== revision) return;
        saveFailed = bundled?.retained === false;
        if (imported && !f) throw Error('本机音源已被清理');
        if (f) {
          objectUrl = URL.createObjectURL(f);
          url = objectUrl;
        }
        if (!raw && !graph && ctx) graph = new MusicSpeakers(ctx, sound.master, processed);
        media = raw || !graph ? remote : processed;
        assigned = track.id;
        media.loop = loop === 'one';
        media.src = url;
        media.preload = 'auto';
        levels();
        if (!f) sourceStartTimer = setTimeout(() => {
          if (token === revision && loading) tryNextEdition();
        }, track.download ? 30000 : 12000);
        await media.play();
        return;
      }
      if (track.youtube) {
        external = 'youtube';
        syncPanel();
        const YT = await loadYoutube();
        if (token !== revision) return;
        sourceStartTimer = setTimeout(tryNextEdition, 10000);
        const mount = document.createElement('div');
        provider.replaceChildren(mount);
        widget = new YT.Player(mount, {
          width: '100%',
          height: 200,
          videoId: track.youtube,
          playerVars: { playsinline: 1, origin: location.origin, autoplay: 0 },
          events: {
            onReady: (e) => {
              if (token === revision) {
                clearTimeout(sourceStartTimer);
                assigned = track.id;
                levels();
                e.target.playVideo();
                videoClock = setInterval(() => {
                  if (playing && expanded) clock();
                }, 600);
              }
            },
            onStateChange: (e) => {
              if (token !== revision) return;
              if (e.data === 0) return ended();
              if (e.data === 1 || e.data === 2) {
                loading = false;
                playing = e.data === 1;
                status = '';
                renderState();
              }
            },
            onAutoplayBlocked: () => {
              if (token === revision) {
                loading = false;
                status = '点击视频内的播放键';
                renderState();
              }
            },
            onError: tryNextEdition,
          },
        });
        return;
      }
      if (track.bili) {
        fallbackVideo(track, token);
        return;
      }
      loading = false;
      status = playbackNote();
      renderState();
    } catch (e) {
      if (token !== revision) return;
      if (e.name === 'NotAllowedError' && media) {
        loading = false;
        status = '点播放继续';
        renderState();
        return;
      }
      tryNextEdition();
    }
  }
  function fallbackVideo(track, token) {
    if (token !== revision) return;
    if (!track.bili || muted) {
      failure(muted ? '游戏声音已关闭' : '此地区无法播放该版本');
      return;
    }
    release();
    const frame = document.createElement('iframe');
    frame.title = track.title + ' · 哔哩哔哩';
    frame.allow = 'autoplay; fullscreen';
    frame.allowFullscreen = true;
    const url = new URL(track.bili);
    url.searchParams.set('autoplay', '1');
    frame.src = url.href;
    provider.replaceChildren(frame);
    external = 'bili';
    assigned = track.id;
    loading = false;
    playing = false;
    status = '平台视频由哔哩哔哩控制音量和循环，可用 O / P 切歌';
    syncPanel();
    render();
  }
  function toggle() {
    if (external === 'bili') {
      release();
      render();
      return;
    }
    if (loading) {
      release();
      renderState();
      return;
    }
    if (playing) {
      media?.pause();
      widget?.pauseVideo?.();
      playing = false;
      status = '已暂停';
      renderState();
      return;
    }
    if (assigned === selected.id && (widget || media)) {
      automatic = false;
      sound.unlock(true);
      if (widget) widget.playVideo();
      else {
        const token = revision;
        media.play().catch(() => {
          if (token === revision) failure('无法恢复播放');
        });
      }
    } else choose(selected);
  }
  document
    .querySelectorAll('[data-bgm-open]')
    .forEach((b) => b.addEventListener('click', () => (expanded ? close() : open(b))));
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.track) choose(find(b.dataset.track));
    else if (b.dataset.bgmList) {
      list = b.dataset.bgmList;
      renderRows();
    } else if (b.dataset.bgmStep) step(Number(b.dataset.bgmStep));
    else if (b.id === 'bgm-play') toggle();
    else if (b.hasAttribute('data-bgm-close')) close();
    else if (b.id === 'bgm-expand') open();
    else if (b.id === 'bgm-fallback') {
      release();
      fallbackVideo(selected, revision);
      render();
    } else if (b.id === 'bgm-import') {
      waitingImport = selected;
      fileInput.click();
    }
  });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0],
      track = waitingImport;
    fileInput.value = '';
    if (!f || !track) return;
    let retained = true;
    try {
      await musicFile(track.id, f);
      transientFiles.delete(track.id);
    } catch {
      transientFiles.set(track.id, f);
      retained = false;
    }
    localIds.add(track.id);
    if (track === selected) {
      await choose(track);
      if (!retained) {
        status = '浏览器存储不可用，音源仅本次有效';
        renderState();
      }
    } else render();
  });
  el('bgm-restore').addEventListener('click', async () => {
    const track = selected;
    try {
      await musicFile(track.id, null);
    } catch {
      if (!transientFiles.has(track.id)) {
        status = '暂时无法更新本机曲库';
        renderState();
        return;
      }
    }
    localIds.delete(track.id);
    transientFiles.delete(track.id);
    if (track === selected) {
      release();
      render();
    }
  });
  el('bgm-edition').onchange = (e) => {
    versions[selected.id] = Number(e.target.value);
    save('bgm-versions', versions);
    choose(selected);
  };
  volumeInput.oninput = () => {
    volume = Number(volumeInput.value) / 100;
    save('bgm-volume', volume);
    volumeInput.nextElementSibling.textContent = volumeInput.value + '%';
    levels();
  };
  loopInput.onchange = () => {
    loop = loopInput.value;
    if (media) media.loop = loop === 'one';
    save('bgm-loop', loop);
  };
  outputInput.onchange = () => {
    output = outputInput.value;
    save('bgm-output', output);
    refreshField();
  };
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (expanded && !panel.contains(e.target) && !e.target.closest('[data-bgm-open]')) {
        expanded = false;
        syncPanel();
        renderState();
      }
    },
    true,
  );
  libraryReady.then(render);
  render();
  return {
    open, spatial,
    home() {
      racePose = null;
      refreshField();
    },
    close() {
      if (expanded) close();
    },
    setMuted(value) {
      muted = value;
      if (value && external === 'bili') release();
      levels();
      renderState();
    },
    key(e) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return false;
      if (expanded && e.code === 'Escape') {
        e.preventDefault();
        close();
        return true;
      }
      if (e.code === 'KeyO' || e.code === 'KeyP') {
        if (e.target.matches?.('textarea,input:not([type=range]),[contenteditable=true]')) return false;
        e.preventDefault();
        if (!e.repeat) step(e.code === 'KeyO' ? -1 : 1);
        return true;
      }
      return expanded;
    },
  };
}
