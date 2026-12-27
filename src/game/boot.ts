import Phaser from 'phaser';
import { WitchScene } from './WitchScene';
import { ShieldScene } from './ShieldScene';
import { YuanScene } from './YuanScene';
import { WistoriaScene } from './WistoriaScene';
import { bridge } from './bridge';
import { subBridge } from './subBridge';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    __gameProbe?: () => { x: number; y: number; z: number };
    __GAME_READY__?: boolean;
    __gameDebug?: Record<string, any>;
  }
}

let activeSession: { dispose: () => void } | null = null;

export function startGame(canvas: HTMLCanvasElement): void {
  stopGame();

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.CANVAS,
    canvas,
    parent: canvas.parentElement || undefined,
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#101318',
    banner: false,
    antialias: true,
    roundPixels: false,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: window.innerWidth,
      height: window.innerHeight,
    },
    render: {
      pixelArt: false,
      antialias: true,
      preserveDrawingBuffer: true,
    } as Phaser.Types.Core.RenderConfig,
    fps: {
      target: 60,
      forceSetTimeOut: false,
    },
    scene: [WitchScene, ShieldScene, YuanScene, WistoriaScene],
  };

  const game = new Phaser.Game(config);
  let destroyed = false;
  const isDebug = window.location.search.includes('debug=1');

  const currentScene = (): (WitchScene | ShieldScene | YuanScene | WistoriaScene) | null => {
    if (game.scene.isActive('WistoriaScene')) return game.scene.getScene('WistoriaScene') as WistoriaScene;
    if (game.scene.isActive('ShieldScene')) return game.scene.getScene('ShieldScene') as ShieldScene;
    if (game.scene.isActive('YuanScene')) return game.scene.getScene('YuanScene') as YuanScene;
    return (game.scene.getScene('WitchScene') as WitchScene | null) || null;
  };

  // Always resolves debug methods against whichever scene is currently running.
  const dynamicDebug: Record<string, any> = new Proxy({} as Record<string, any>, {
    get(_target, prop: string | symbol) {
      if (typeof prop !== 'string') return undefined;
      const s = currentScene() as unknown as { debugApi?: () => Record<string, any> } | null;
      if (!s || typeof s.debugApi !== 'function') return undefined;
      const api = s.debugApi();
      const val = api[prop];
      return typeof val === 'function' ? val.bind(api) : val;
    },
  });

  const switchToScene = (key: 'WitchScene' | 'ShieldScene' | 'YuanScene' | 'WistoriaScene') => {
    // Stop everything first so input listeners, audio and timers clean up synchronously.
    game.scene.stop('WistoriaScene');
    game.scene.stop('ShieldScene');
    game.scene.stop('YuanScene');
    game.scene.stop('WitchScene');
    if (key !== 'WitchScene') {
      subBridge.touch.moveX = 0; subBridge.touch.moveY = 0;
    } else {
      bridge.touch.moveX = 0; bridge.touch.moveY = 0; bridge.touch.firing = false;
      subBridge.notify({ active: false });
    }
    game.scene.start(key);
  };

  game.events.once(Phaser.Core.Events.POST_RENDER, () => {
    window.__GAME_READY__ = true;
  });

  game.events.once(Phaser.Core.Events.POST_RENDER, () => {
    if (isDebug) {
      window.__gameDebug = dynamicDebug;
      (window as unknown as Record<string, unknown>).__subBridge = subBridge;
    }
  });

  // Bind hub-level actions once; scene-local bindEngine uses Object.assign so these survive scene switches.
  bridge.bindEngine({
    startBofuri: () => {
      bridge.notify({ activeGame: 'bofuri' });
      switchToScene('ShieldScene');
    },
    startYuan: () => {
      bridge.notify({ activeGame: 'yuan' });
      switchToScene('YuanScene');
    },
    startWistoria: () => {
      bridge.notify({ activeGame: 'wistoria' });
      switchToScene('WistoriaScene');
    },
    returnToHub: () => {
      switchToScene('WitchScene');
      bridge.notify({ phase: 'title', activeGame: 'witch' });
    },
  });

  window.__gameProbe = () => {
    const s = currentScene();
    if (!s) return { x: 0, y: 0, z: 0 };
    return s.debugApi().playerProbe();
  };

  activeSession = {
    dispose: () => {
      if (destroyed) return;
      destroyed = true;
      delete window.__gameProbe;
      delete window.__gameDebug;
      delete (window as unknown as Record<string, unknown>).__subBridge;
      window.__GAME_READY__ = false;
      subBridge.notify({ active: false });
      game.destroy(false);
      // Run synchronous teardown to avoid async pendingDestroy racing a remount
      try {
        const internal = game as unknown as { runDestroy?: () => void; pendingDestroy?: boolean };
        if (internal.pendingDestroy && typeof internal.runDestroy === 'function') {
          internal.runDestroy();
        }
      } catch {
        // Best-effort cleanup
      }
      canvas.style.cursor = '';
    },
  };
}

export function stopGame(): void {
  activeSession?.dispose();
  activeSession = null;
}
