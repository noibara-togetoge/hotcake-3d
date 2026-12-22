import {
  AlbumEntry,
  BakeTool,
  CookingState,
  DishEvaluation,
  GameStage,
  HeatLevel,
  MixTool,
  PanTool,
} from '../types';

export interface UICallbacks {
  onStartGame: () => void;
  onRestart: () => void;
  onToggleMute: () => boolean;
  onSelectMixTool: (tool: MixTool) => void;
  onGoToPan: () => void;
  onSelectPanTool: (tool: PanTool) => void;
  onSetHeat: (level: HeatLevel) => void;
  onToggleTowel: () => void;
  onGoToBake: () => void;
  onSelectBakeTool: (tool: BakeTool) => void;
  onFlipStart: () => void;
  onFlipRelease: () => void;
  onGoToPlate: () => void;
  onAddButter: () => void;
  onAddAutoSyrup: () => void;
  onToggleSyrupDraw: () => void;
  onClearSyrup: () => void;
  onTogglePhotoMode: () => void;
  getAlbum: () => AlbumEntry[];
  getAlbumThumb: (id: string) => string;
  onAttachAlbumLive: (canvas: HTMLCanvasElement | null, recipeId: string | null) => void;
  onAlbumLiveDrag: (dx: number, dy: number, dragging: boolean) => void;
}

export class GameUI {
  private root: HTMLElement;
  private cb: UICallbacks;

  private toastEl: HTMLDivElement;
  private toastTimer: number | null = null;
  private albumOpen = false;
  private selectedAlbumId: string | null = null;
  private latestEvalId: string | null = null;
  private hudCollapsed = false;
  private muted = false;
  private lastStructureKey = '';

  // Cached dynamic DOM elements for silky 60fps updates without re-rendering buttons
  private refs: Record<string, HTMLElement | null> = {};

  constructor(root: HTMLElement, cb: UICallbacks) {
    this.root = root;
    this.cb = cb;

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'toast-banner';
    document.body.appendChild(this.toastEl);

    window.addEventListener('resize', this.handleWindowResize);
    window.addEventListener('orientationchange', this.handleWindowResize);
  }

  private handleWindowResize = (): void => {
    this.positionToast();
  };

  private positionToast(): void {
    const topBar = this.root.querySelector('.top-bar') as HTMLElement | null;
    const statusCard = this.root.querySelector('.status-card') as HTMLElement | null;
    const isNarrow = window.innerWidth <= 900;

    let top = 16;
    if (isNarrow && statusCard) {
      top = Math.round(statusCard.getBoundingClientRect().bottom + 8);
    } else if (topBar) {
      top = Math.round(topBar.getBoundingClientRect().bottom + 10);
    }
    this.toastEl.style.top = `${top}px`;
  }

  public showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.positionToast();
    this.toastEl.classList.add('show');
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('show');
    }, 3200);
  }

  public render(
    stage: GameStage,
    state: CookingState,
    meta: {
      mixTool: MixTool;
      panTool: PanTool;
      bakeTool: BakeTool;
      isOnTowel: boolean;
      isChargingFlip: boolean;
      flipCharge: number;
      evaluation: DishEvaluation | null;
      isNewDiscovery: boolean;
      platePhotoMode: boolean;
      syrupDrawMode: boolean;
      syrupOverflowed: boolean;
    }
  ): void {
    this.latestEvalId = meta.evaluation?.id ?? null;
    const structKey = `${stage}|${this.albumOpen}|${this.selectedAlbumId ?? ''}|${this.hudCollapsed}|${this.muted}|${meta.mixTool}|${meta.panTool}|${meta.bakeTool}|${meta.isOnTowel}|${state.heatLevel}|${state.eggRemaining}|${state.butterAdded}|${state.syrupAdded}|${meta.platePhotoMode}|${meta.syrupDrawMode}|${meta.syrupOverflowed}|${meta.evaluation?.id ?? ''}|${meta.evaluation?.tags.join(',') ?? ''}`;

    if (structKey !== this.lastStructureKey) {
      this.lastStructureKey = structKey;
      this.rebuildDOM(stage, state, meta);
    }

    this.updateLiveMeters(stage, state, meta);
  }

  private rebuildDOM(
    stage: GameStage,
    state: CookingState,
    meta: {
      mixTool: MixTool;
      panTool: PanTool;
      bakeTool: BakeTool;
      isOnTowel: boolean;
      isChargingFlip: boolean;
      flipCharge: number;
      evaluation: DishEvaluation | null;
      isNewDiscovery: boolean;
      platePhotoMode: boolean;
      syrupDrawMode: boolean;
      syrupOverflowed: boolean;
    }
  ): void {
    this.refs = {};

    if (stage === 'title') {
      const album = this.cb.getAlbum();
      const found = album.filter((a) => a.discovered).length;
      this.root.innerHTML = `
        <div class="title-overlay">
          <div class="title-header pointer-auto">
            <div class="title-badge">☕ 3D おうちカフェ・クッキング</div>
            <h1 class="title-logo">こもれびホットケーキ日和</h1>
            <p class="title-sub">鉄フライパンでじっくり焼く、しあわせのふわとろ体験</p>
          </div>
          <div class="title-buttons pointer-auto">
            <button id="btn-start" class="btn-primary">🥞 つくってみる♪</button>
            <button id="btn-album" class="btn-secondary">📖 レシピ図鑑 (${found}/${album.length})</button>
          </div>
        </div>
        ${this.albumOpen ? this.renderAlbumModal(album) : ''}
      `;
      this.bindCommonButtons();
      this.root.querySelector('#btn-start')?.addEventListener('click', () => this.cb.onStartGame());
      this.root.querySelector('#btn-album')?.addEventListener('click', () => {
        this.albumOpen = true;
        this.lastStructureKey = '';
      });
      return;
    }

    const steps: { id: GameStage; label: string; shortLabel?: string }[] = [
      { id: 'mix', label: '① まぜる' },
      { id: 'pan', label: '② 鉄パン準備', shortLabel: '② 鉄パン' },
      { id: 'bake', label: '③ やく' },
      { id: 'plate', label: '④ かんせい' },
    ];
    const order: GameStage[] = ['mix', 'pan', 'bake', 'plate'];
    const curIdx = order.indexOf(stage);

    const topBarHTML = `
      <div class="top-bar">
        <div class="step-pills pointer-auto">
          ${steps
            .map((s, idx) => {
              const cls = idx === curIdx ? 'active' : idx < curIdx ? 'done' : '';
              const inner = s.shortLabel
                ? `<span class="step-label-full">${s.label}</span><span class="step-label-short">${s.shortLabel}</span>`
                : s.label;
              return `<div class="step-pill ${cls}">${inner}</div>`;
            })
            .join('')}
        </div>
        <div class="top-actions pointer-auto">
          <button id="btn-mute" class="icon-btn" aria-label="音量切替">${this.muted ? '🔇' : '🔊'}<span class="btn-label">${this.muted ? ' 音オフ' : ' 音オン'}</span></button>
          <button id="btn-open-album" class="icon-btn" aria-label="図鑑">📖<span class="btn-label"> 図鑑</span></button>
          <button id="btn-restart" class="icon-btn" aria-label="最初から">↺<span class="btn-label"> 最初から</span></button>
        </div>
      </div>
    `;

    let middleHTML = '';
    let bottomHTML = '';

    if (stage === 'mix') {
      middleHTML = `
        <div class="hud-mid">
          <div class="status-card pointer-auto ${this.hudCollapsed ? 'collapsed' : ''}">
            <div class="status-header" id="btn-toggle-hud">
              <h3>🥣 ボウルの様子 <span id="val-whisk-mini" class="mini-badge">0%</span></h3>
              <span class="hud-chevron">${this.hudCollapsed ? '▼' : '▲'}</span>
            </div>
            <div class="status-body">
              <div class="meter-grid">
                <div class="meter-row">
                  <div class="meter-label"><span>ホットケーキミックス</span><span id="val-mix">0%</span></div>
                  <div class="meter-track"><div id="bar-mix" class="meter-fill"></div><div class="meter-ideal-mark" style="left:50%"></div></div>
                </div>
                <div class="meter-row">
                  <div class="meter-label"><span>まきば牛乳</span><span id="val-milk">0%</span></div>
                  <div class="meter-track"><div id="bar-milk" class="meter-fill blue"></div><div class="meter-ideal-mark" style="left:50%"></div></div>
                </div>
                <div class="meter-row">
                  <div class="meter-label"><span>たまご</span><span id="val-egg">0個</span></div>
                </div>
                <div class="meter-row">
                  <div class="meter-label"><span>まぜ具合</span><span id="val-whisk">0%</span></div>
                  <div class="meter-track"><div id="bar-whisk" class="meter-fill mint"></div></div>
                </div>
              </div>
              <p class="tip-note">ボウルの上で長押しして注ごう♪ たまごは狙って割ってね（スマホはドラッグして離すと割れます）！</p>
            </div>
          </div>
        </div>
      `;

      bottomHTML = `
        <div class="bottom-dock">
          <div class="tool-tray pointer-auto">
            <button data-mix="mix" class="tool-btn ${meta.mixTool === 'mix' ? 'active' : ''}">🥞 ミックス</button>
            <button data-mix="milk" class="tool-btn ${meta.mixTool === 'milk' ? 'active' : ''}">🥛 牛乳</button>
            <button data-mix="egg" class="tool-btn ${meta.mixTool === 'egg' ? 'active' : ''}" ${state.eggRemaining <= 0 ? 'disabled' : ''}>🥚 たまご${state.eggRemaining <= 0 ? '（済）' : ''}</button>
            <button data-mix="whisk" class="tool-btn ${meta.mixTool === 'whisk' ? 'mint-active' : ''}">🌀 泡立て器</button>
          </div>
          <button id="btn-next-pan" class="next-btn pointer-auto">鉄フライパンへ →</button>
        </div>
      `;
    } else if (stage === 'pan') {
      middleHTML = `
        <div class="hud-mid">
          <div class="status-card pointer-auto ${this.hudCollapsed ? 'collapsed' : ''}">
            <div class="status-header" id="btn-toggle-hud">
              <h3>🍳 鉄フライパン <span id="val-temp-mini" class="mini-badge">25°C</span></h3>
              <span class="hud-chevron">${this.hudCollapsed ? '▼' : '▲'}</span>
            </div>
            <div class="status-body">
              <div class="meter-grid">
                <div class="meter-row">
                  <div class="meter-label"><span>温度</span><span id="val-temp">25°C</span></div>
                  <div class="meter-track"><div id="bar-temp" class="meter-fill"></div><div class="meter-ideal-mark" style="left:46%"></div><div class="meter-ideal-mark" style="left:60%"></div></div>
                </div>
                <div class="meter-row">
                  <div class="meter-label"><span>サラダ油</span><span id="val-oil">0%</span></div>
                  <div class="meter-track"><div id="bar-oil" class="meter-fill"></div><div class="meter-ideal-mark" style="left:28%"></div></div>
                </div>
                <div class="meter-row">
                  <div class="meter-label"><span>油膜のツヤ</span><span id="val-film">0%</span></div>
                  <div class="meter-track"><div id="bar-film" class="meter-fill mint"></div></div>
                </div>
                <div class="meter-row">
                  <div class="meter-label"><span>濡れ布巾で冷ます</span><span id="val-cool">まだ</span></div>
                </div>
              </div>
              <p class="tip-note">①油を少し敷く → ②中火で170°C前後まで熱して油膜を作る → ③濡れ布巾で150°Cに冷ますと極上の焼き色に♪</p>
            </div>
          </div>
        </div>
      `;

      bottomHTML = `
        <div class="bottom-dock">
          <div class="tool-tray pointer-auto">
            <button id="btn-oil-tool" class="tool-btn ${meta.panTool === 'oil' ? 'active' : ''}">🫒 サラダ油を敷く</button>
            <div class="heat-group">
              ${([0, 1, 2, 3] as HeatLevel[])
                .map((lv) => {
                  const labels = ['消火', '弱火', '中火', '強火'];
                  return `<button data-heat="${lv}" class="heat-btn h${lv} ${state.heatLevel === lv ? 'active' : ''}">${labels[lv]}</button>`;
                })
                .join('')}
            </div>
            <button id="btn-towel" class="tool-btn ${meta.isOnTowel ? 'mint-active' : ''}">💧 ${meta.isOnTowel ? 'コンロに戻す' : '濡れ布巾で冷ます'}</button>
          </div>
          <button id="btn-next-bake" class="next-btn pointer-auto">生地を焼く！ →</button>
        </div>
      `;
    } else if (stage === 'bake') {
      middleHTML = `
        <div class="hud-mid">
          <div class="status-card pointer-auto ${this.hudCollapsed ? 'collapsed' : ''}">
            <div class="status-header" id="btn-toggle-hud">
              <h3>🔥 焼き加減 <span id="val-cook-mini" class="mini-badge">生地待ち</span></h3>
              <span class="hud-chevron">${this.hudCollapsed ? '▼' : '▲'}</span>
            </div>
            <div class="status-body">
              <div class="meter-grid">
                <div class="meter-row">
                  <div class="meter-label"><span>フライパン温度</span><span id="val-btemp">25°C</span></div>
                  <div class="meter-track"><div id="bar-btemp" class="meter-fill"></div></div>
                </div>
                <div class="meter-row">
                  <div class="meter-label"><span>今の焼き面</span><span id="val-cook">生地待ち</span></div>
                  <div class="meter-track"><div id="bar-cook" class="meter-fill"></div><div class="meter-ideal-mark" style="left:45%"></div></div>
                </div>
                <div class="meter-row">
                  <div class="meter-label"><span>反対側の面</span><span id="val-cook-other">まだ生</span></div>
                </div>
                <div class="meter-row">
                  <div class="meter-label"><span>ふっくら度</span><span id="val-rise">0%</span></div>
                  <div class="meter-track"><div id="bar-rise" class="meter-fill mint"></div></div>
                </div>
              </div>
              <p class="tip-note">おたまで長押しして生地を流し、表面に気泡が出たら「フライ返し」長押しでやさしく返そう！（押しすぎ注意！）</p>
            </div>
          </div>
          <div id="flip-charge-box" class="flip-charge-box" style="display:none">
            <div class="flip-charge-label">🍳 返しパワー（離すと返す！赤まで長押しすると場外!!）</div>
            <div class="flip-bar-track"><div id="flip-needle" class="flip-bar-needle" style="left:0%"></div></div>
          </div>
        </div>
      `;

      bottomHTML = `
        <div class="bottom-dock">
          <div class="tool-tray pointer-auto">
            <button data-bake="ladle" class="tool-btn ${meta.bakeTool === 'ladle' ? 'active' : ''}">🥄 おたま（流す）</button>
            <button id="btn-flip-hold" class="tool-btn ${meta.bakeTool === 'spatula' ? 'mint-active' : ''}">🍳 フライ返し（長押し）</button>
            <div class="heat-group">
              ${([0, 1, 2, 3] as HeatLevel[])
                .map((lv) => {
                  const labels = ['消火', '弱火', '中火', '強火'];
                  return `<button data-heat="${lv}" class="heat-btn h${lv} ${state.heatLevel === lv ? 'active' : ''}">${labels[lv]}</button>`;
                })
                .join('')}
            </div>
          </div>
          <button id="btn-next-plate" class="next-btn pointer-auto">🍽️ お皿に盛りつける！</button>
        </div>
      `;
    } else if (stage === 'plate' && meta.evaluation) {
      const ev = meta.evaluation;
      const starStr = '★'.repeat(ev.stars) + '☆'.repeat(5 - ev.stars);
      middleHTML = meta.platePhotoMode
        ? `<div class="plate-layout"></div>`
        : `
        <div class="plate-layout">
          <div class="result-card pointer-auto">
            <div class="result-body">
              <div class="result-top-row">
                <div class="rank-badge rank-${ev.rank}">${ev.rank}</div>
                <div class="result-heading">
                  <h2 class="result-title">${ev.title}</h2>
                  <p class="result-sub">${ev.subtitle}</p>
                </div>
              </div>
              <div class="stars-row">
                <span>${starStr}</span>
                ${meta.isNewDiscovery ? '<span class="new-pill">図鑑NEW!</span>' : ''}
              </div>
              <p class="result-review">${ev.review}</p>
              <div class="tag-list">
                ${ev.tags.map((t) => `<span class="tag-chip">${t}</span>`).join('')}
              </div>
              <div class="score-grid">
                ${this.renderMiniBar('焼き色', ev.scores.browning)}
                ${this.renderMiniBar('ふっくら感', ev.scores.fluffiness)}
                ${this.renderMiniBar('生地バランス', ev.scores.balance)}
                ${this.renderMiniBar('鉄パンの極意', ev.scores.ironSkill)}
              </div>
            </div>
            <div class="result-actions">
              <button id="btn-again" class="btn-primary">🥞 もういちど焼く</button>
              <button id="btn-plate-album" class="btn-secondary">📖 図鑑</button>
            </div>
          </div>
        </div>
      `;

      bottomHTML = `
        <div class="bottom-dock">
          <div class="tool-tray pointer-auto">
            <button id="btn-butter" class="tool-btn">🧈 バターをのせる</button>
            <button id="btn-syrup-draw" class="tool-btn ${meta.syrupDrawMode ? 'active' : ''}">🍁 ${meta.syrupDrawMode ? 'メープルで描き中（終了）' : 'メープルで描く'}</button>
            ${
              meta.syrupDrawMode
                ? `<button id="btn-syrup-auto" class="tool-btn" ${meta.syrupOverflowed ? 'disabled' : ''}>✨ ${meta.syrupOverflowed ? 'こぼれちゃった' : 'おまかせ'}</button>
                   <button id="btn-syrup-clear" class="tool-btn">↺ 消す</button>`
                : `<button id="btn-syrup-auto" class="tool-btn" ${meta.syrupOverflowed ? 'disabled' : ''}>🍯 ${meta.syrupOverflowed ? 'メープル満杯！' : 'メープルをかける'}</button>`
            }
            <button id="btn-photo-mode" class="tool-btn ${meta.platePhotoMode ? 'mint-active' : ''}">${meta.platePhotoMode ? '📋 レポート表示' : '📸 料理だけ見る'}</button>
          </div>
        </div>
      `;
    }

    const album = this.albumOpen ? this.cb.getAlbum() : [];
    this.root.innerHTML = `
      ${topBarHTML}
      ${middleHTML}
      ${bottomHTML}
      ${this.albumOpen ? this.renderAlbumModal(album) : ''}
    `;

    // Cache live meter elements
    const ids = [
      'val-mix',
      'bar-mix',
      'val-milk',
      'bar-milk',
      'val-egg',
      'val-whisk',
      'val-whisk-mini',
      'bar-whisk',
      'val-temp',
      'val-temp-mini',
      'bar-temp',
      'val-oil',
      'bar-oil',
      'val-film',
      'bar-film',
      'val-cool',
      'val-btemp',
      'bar-btemp',
      'val-cook',
      'val-cook-mini',
      'bar-cook',
      'val-cook-other',
      'val-rise',
      'bar-rise',
      'flip-charge-box',
      'flip-needle',
    ];
    for (const id of ids) {
      this.refs[id] = this.root.querySelector(`#${id}`);
    }

    this.bindCommonButtons();
    this.bindStageButtons(stage);
    this.positionToast();
  }

  private renderMiniBar(label: string, score: number): string {
    return `
      <div class="meter-row" style="margin-bottom:2px">
        <div class="meter-label"><span>${label}</span><span>${score}</span></div>
        <div class="meter-track"><div class="meter-fill ${score >= 75 ? 'mint' : ''}" style="width:${score}%"></div></div>
      </div>
    `;
  }

  private renderAlbumModal(album: AlbumEntry[]): string {
    const found = album.filter((a) => a.discovered).length;
    const discoveredItems = album.filter((a) => a.discovered);

    // Auto-select first discovered recipe (or current selected one) for the live 3D showcase!
    let selected: AlbumEntry | undefined;
    if (this.selectedAlbumId) {
      selected = discoveredItems.find((a) => a.id === this.selectedAlbumId);
    }
    if (!selected && discoveredItems.length > 0) {
      selected = discoveredItems[0];
      this.selectedAlbumId = selected.id;
    }

    const showcaseHTML = selected
      ? `
        <div class="album-showcase">
          <div class="album-3d-wrap">
            <canvas id="album-live-canvas" class="album-live-canvas" width="320" height="240"></canvas>
            <div class="album-3d-hint">ドラッグで360°回転 ♪</div>
          </div>
          <div class="album-detail-info">
            <div class="album-detail-top">
              <span class="rank-badge-sm rank-${selected.rank}">${selected.rank}</span>
              <div>
                <div class="album-detail-title">${selected.title}</div>
                <div class="album-detail-stars">${'★'.repeat(selected.stars)}${'☆'.repeat(5 - selected.stars)}</div>
              </div>
            </div>
            <p class="album-detail-desc">${selected.description}</p>
            <div class="album-detail-hint">作り方ヒント：${selected.hint}</div>
          </div>
        </div>
      `
      : `
        <div class="album-empty-banner">
          🥞 まだ発見されたレシピがありません！まずは一枚焼いてみましょう♪
        </div>
      `;

    return `
      <div id="album-backdrop" class="modal-backdrop pointer-auto">
        <div class="modal-card album-modal-wide">
          <div class="modal-header">
            <h2>📖 こもれびレシピ図鑑（${found} / ${album.length}）</h2>
            <button id="btn-close-album" class="icon-btn">✕ とじる</button>
          </div>
          <div class="album-scroll">
            ${showcaseHTML}
            <div class="album-grid">
              ${album
                .map((item) => {
                  const isSel = selected?.id === item.id;
                  const thumb = item.discovered ? this.cb.getAlbumThumb(item.id) : '';
                  return `
                  <div class="album-item ${item.discovered ? 'unlocked' : 'locked'} ${isSel ? 'selected' : ''}" data-album-id="${item.id}" data-unlocked="${item.discovered ? '1' : '0'}">
                    <div class="album-thumb-box">
                      ${
                        item.discovered
                          ? `<img class="album-thumb-img" src="${thumb}" alt="${item.title}" />`
                          : `<div class="album-thumb-mystery"><span>？</span></div>`
                      }
                      <span class="album-thumb-badge ${item.discovered ? `rank-${item.rank}` : 'locked-badge'}">${item.discovered ? item.rank : '未発見'}</span>
                    </div>
                    <div class="album-item-body">
                      <div class="album-item-title">${item.discovered ? item.title : '？？？'}</div>
                      ${
                        item.discovered
                          ? `<div class="album-item-stars">${'★'.repeat(item.stars)}${'☆'.repeat(5 - item.stars)}</div>
                             <div class="album-item-desc">${item.description}</div>`
                          : `<div class="album-item-hint">ヒント：${item.hint}</div>`
                      }
                    </div>
                  </div>
                `;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private bindCommonButtons(): void {
    this.root.querySelector('#btn-toggle-hud')?.addEventListener('click', () => {
      this.hudCollapsed = !this.hudCollapsed;
      this.lastStructureKey = '';
    });
    this.root.querySelector('#btn-mute')?.addEventListener('click', () => {
      this.muted = this.cb.onToggleMute();
      this.lastStructureKey = '';
    });
    this.root.querySelector('#btn-restart')?.addEventListener('click', () => this.cb.onRestart());
    this.root.querySelector('#btn-open-album')?.addEventListener('click', () => {
      this.albumOpen = true;
      this.lastStructureKey = '';
    });
    this.root.querySelector('#btn-close-album')?.addEventListener('click', () => {
      this.albumOpen = false;
      this.cb.onAttachAlbumLive(null, null);
      this.lastStructureKey = '';
    });
    this.root.querySelector('#album-backdrop')?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'album-backdrop') {
        this.albumOpen = false;
        this.cb.onAttachAlbumLive(null, null);
        this.lastStructureKey = '';
      }
    });

    // Wire live 3D album viewer & clickable unlocked cards
    const liveCanvas = this.root.querySelector('#album-live-canvas') as HTMLCanvasElement | null;
    if (this.albumOpen && liveCanvas && this.selectedAlbumId) {
      this.cb.onAttachAlbumLive(liveCanvas, this.selectedAlbumId);
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      liveCanvas.addEventListener('pointerdown', (e) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        liveCanvas.setPointerCapture(e.pointerId);
        this.cb.onAlbumLiveDrag(0, 0, true);
      });
      liveCanvas.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        this.cb.onAlbumLiveDrag(dx, dy, true);
      });
      const stopDrag = () => {
        if (!dragging) return;
        dragging = false;
        this.cb.onAlbumLiveDrag(0, 0, false);
      };
      liveCanvas.addEventListener('pointerup', stopDrag);
      liveCanvas.addEventListener('pointercancel', stopDrag);
    } else {
      this.cb.onAttachAlbumLive(null, null);
    }

    this.root.querySelectorAll('.album-item.unlocked').forEach((card) => {
      card.addEventListener('click', () => {
        const id = (card as HTMLElement).dataset.albumId;
        if (id && id !== this.selectedAlbumId) {
          this.selectedAlbumId = id;
          this.lastStructureKey = '';
        }
      });
    });
  }

  private bindStageButtons(stage: GameStage): void {
    if (stage === 'mix') {
      this.root.querySelectorAll('[data-mix]').forEach((el) => {
        el.addEventListener('click', () => {
          this.cb.onSelectMixTool((el as HTMLElement).dataset.mix as MixTool);
        });
      });
      this.root.querySelector('#btn-next-pan')?.addEventListener('click', () => this.cb.onGoToPan());
    } else if (stage === 'pan') {
      this.root.querySelector('#btn-oil-tool')?.addEventListener('click', () => this.cb.onSelectPanTool('oil'));
      this.root.querySelectorAll('[data-heat]').forEach((el) => {
        el.addEventListener('click', () => {
          this.cb.onSetHeat(Number((el as HTMLElement).dataset.heat) as HeatLevel);
        });
      });
      this.root.querySelector('#btn-towel')?.addEventListener('click', () => this.cb.onToggleTowel());
      this.root.querySelector('#btn-next-bake')?.addEventListener('click', () => this.cb.onGoToBake());
    } else if (stage === 'bake') {
      this.root.querySelectorAll('[data-bake]').forEach((el) => {
        el.addEventListener('click', () => {
          this.cb.onSelectBakeTool((el as HTMLElement).dataset.bake as BakeTool);
        });
      });
      this.root.querySelectorAll('[data-heat]').forEach((el) => {
        el.addEventListener('click', () => {
          this.cb.onSetHeat(Number((el as HTMLElement).dataset.heat) as HeatLevel);
        });
      });
      const flipBtn = this.root.querySelector('#btn-flip-hold');
      if (flipBtn) {
        flipBtn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.cb.onFlipStart();
        });
        window.addEventListener('pointerup', this.handleWindowFlipRelease, { once: false });
        window.addEventListener('pointercancel', this.handleWindowFlipRelease, { once: false });
      }
      this.root.querySelector('#btn-next-plate')?.addEventListener('click', () => this.cb.onGoToPlate());
    } else if (stage === 'plate') {
      this.root.querySelector('#btn-butter')?.addEventListener('click', () => this.cb.onAddButter());
      this.root.querySelector('#btn-syrup-draw')?.addEventListener('click', () => this.cb.onToggleSyrupDraw());
      this.root.querySelector('#btn-syrup-auto')?.addEventListener('click', () => this.cb.onAddAutoSyrup());
      this.root.querySelector('#btn-syrup-clear')?.addEventListener('click', () => this.cb.onClearSyrup());
      this.root.querySelector('#btn-photo-mode')?.addEventListener('click', () => this.cb.onTogglePhotoMode());
      this.root.querySelector('#btn-again')?.addEventListener('click', () => this.cb.onRestart());
      this.root.querySelector('#btn-plate-album')?.addEventListener('click', () => {
        this.albumOpen = true;
        if (this.latestEvalId) this.selectedAlbumId = this.latestEvalId;
        this.lastStructureKey = '';
      });
    }
  }

  private handleWindowFlipRelease = (): void => {
    this.cb.onFlipRelease();
  };

  private updateLiveMeters(
    stage: GameStage,
    state: CookingState,
    meta: { isChargingFlip: boolean; flipCharge: number }
  ): void {
    const setBar = (id: string, pct: number, danger = false) => {
      const el = this.refs[id];
      if (!el) return;
      el.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      el.classList.toggle('danger', danger);
    };
    const setTxt = (id: string, txt: string) => {
      const el = this.refs[id];
      if (el) el.textContent = txt;
    };

    if (stage === 'mix') {
      setTxt('val-mix', `${Math.round(state.mixAmount * 100)}g`);
      setBar('bar-mix', (state.mixAmount / 2.0) * 100, state.mixAmount > 1.55);
      setTxt('val-milk', `${Math.round(state.milkAmount * 100)}ml`);
      setBar('bar-milk', (state.milkAmount / 2.0) * 100, state.milkAmount > 1.55);
      setTxt(
        'val-egg',
        state.eggInBowl > 0
          ? state.isTwinEgg
            ? state.eggShellInBowl
              ? '1個（✨双子卵・カラ入り！）'
              : '1個（✨双子卵！）'
            : state.eggShellInBowl
              ? '1個（カラ入り！）'
              : '1個 ♪'
          : state.eggDroppedOnDesk
            ? state.isTwinEgg
              ? '0個（双子卵が机に…）'
              : '0個（机に落下…）'
            : '0個'
      );
      const whiskPct = `${Math.round(state.mixProgress * 100)}%`;
      setTxt('val-whisk', whiskPct);
      setTxt('val-whisk-mini', whiskPct);
      setBar('bar-whisk', state.mixProgress * 100);
    } else if (stage === 'pan') {
      const t = Math.round(state.panTemp);
      setTxt('val-temp', `${t}°C`);
      setTxt('val-temp-mini', `${t}°C`);
      setBar('bar-temp', ((t - 20) / 300) * 100, t > 235);
      setTxt('val-oil', `${Math.round(state.oilAmount * 100)}%`);
      setBar('bar-oil', (state.oilAmount / 1.5) * 100, state.oilAmount > 1.0);
      setTxt('val-film', `${Math.round(state.oilFilmQuality * 100)}%`);
      setBar('bar-film', state.oilFilmQuality * 100);
      setTxt(
        'val-cool',
        state.cooledProperly ? '完璧です！✨' : state.cooledOnTowel ? '冷まし中…' : 'まだ'
      );
    } else if (stage === 'bake') {
      const t = Math.round(state.panTemp);
      setTxt('val-btemp', `${t}°C`);
      setBar('bar-btemp', ((t - 20) / 300) * 100, t > 235);

      const curCook = state.isFlipped ? state.sideBCook : state.sideACook;
      const otherCook = state.isFlipped ? state.sideACook : state.sideBCook;
      const describeCook = (c: number) =>
        c < 0.15
          ? 'まだ生'
          : c < 0.35
            ? 'うす焼き'
            : c < 0.72
              ? 'こんがり中'
              : c <= 1.35
                ? 'きつね色✨'
                : c < 1.85
                  ? '焦げかけ！'
                  : '炭化！！';
      const cookLabel = !state.hasPancakeOnPan
        ? '生地待ち'
        : state.landedOnDesk
          ? '机の上…'
          : describeCook(curCook);
      setTxt('val-cook', cookLabel);
      setTxt('val-cook-mini', cookLabel);
      setTxt('val-cook-other', !state.hasPancakeOnPan ? '—' : describeCook(otherCook));
      setBar('bar-cook', (curCook / 2.2) * 100, curCook > 1.45);
      setTxt('val-rise', `${Math.round(state.riseAmount * 100)}%`);
      setBar('bar-rise', state.riseAmount * 100);

      const box = this.refs['flip-charge-box'];
      const needle = this.refs['flip-needle'];
      if (box && needle) {
        box.style.display = meta.isChargingFlip ? 'block' : 'none';
        needle.style.left = `${Math.round(meta.flipCharge * 100)}%`;
      }
    }
  }
}
