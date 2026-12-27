import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { startGame, stopGame } from '@/game/boot';
import { bridge, uiModalState } from '@/game/bridge';
import { subBridge } from '@/game/subBridge';
import { TitleScreen, StoryCutscene } from '@/components/TitleScreen';
import { Hud } from '@/components/Hud';
import { ComboCutin } from '@/components/ComboCutin';
import { SubGameHud, SubGameModals } from '@/components/SubGameUI';
import { ElementLabModal } from '@/components/ElementLabModal';
import { InspirationModal } from '@/components/InspirationModal';
import { AtelierWorkshop } from '@/atelier/AtelierWorkshop';
import { CardGame } from '@/cards/CardGame';
import { TowerDefense } from '@/td/TowerDefense';
import { DungeonDiner } from '@/diner/DungeonDiner';
import { SpecialArcadeModal } from '@/components/SpecialArcadeModal';
import { PersonaGame } from '@/persona/PersonaGame';
import { TamerGame } from '@/tamer/TamerGame';
import { FtgGame } from '@/ftg/FtgGame';
import { HuntGame } from '@/hunt/HuntGame';
import { AcGame } from '@/autochess/AcGame';
import { SpGame } from '@/silver/SpGame';
import { CantusGame } from '@/cantus/CantusGame';
import InkGame from '@/inkrush/InkGame';
import {
  LevelUpModal, CampModal, ShopModal, PauseModal, GameOverModal, VictoryModal, GalleryModal, HelpModal,
} from '@/components/Modals';

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snap = useSyncExternalStore(bridge.subscribe, bridge.getSnapshot);
  const sub = useSyncExternalStore(subBridge.subscribe, subBridge.getSnapshot);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [labOpen, setLabOpen] = useState(false);
  const [inspOpen, setInspOpen] = useState(false);
  const [atelierOpen, setAtelierOpen] = useState(false);
  const [cardsOpen, setCardsOpen] = useState(false);
  const [arcadeOpen, setArcadeOpen] = useState(false);
  const [tdOpen, setTdOpen] = useState(false);
  const [dinerOpen, setDinerOpen] = useState(false);
  const [personaOpen, setPersonaOpen] = useState(false);
  const [tamerOpen, setTamerOpen] = useState(false);
  const [ftgOpen, setFtgOpen] = useState(false);
  const [huntOpen, setHuntOpen] = useState(false);
  const [acOpen, setAcOpen] = useState(false);
  const [spOpen, setSpOpen] = useState(false);
  const [csOpen, setCsOpen] = useState(false);
  const [irOpen, setIrOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    startGame(canvas);
    const releaseFinale = () => bridge.actions.holdFinale(false);
    window.addEventListener('pointerup', releaseFinale);
    window.addEventListener('blur', releaseFinale);
    return () => {
      window.removeEventListener('pointerup', releaseFinale);
      window.removeEventListener('blur', releaseFinale);
      stopGame();
    };
  }, []);

  useEffect(() => {
    const openAtelier = () => setAtelierOpen(true);
    const openCards = () => setCardsOpen(true);
    const openArcade = () => setArcadeOpen(true);
    const openTd = () => setTdOpen(true);
    const openDiner = () => setDinerOpen(true);
    const openPersona = () => setPersonaOpen(true);
    const openTamer = () => setTamerOpen(true);
    const openFtg = () => setFtgOpen(true);
    const openHunt = () => setHuntOpen(true);
    const openAc = () => setAcOpen(true);
    const openSp = () => setSpOpen(true);
    const openCs = () => setCsOpen(true);
    const openIr = () => setIrOpen(true);
    window.addEventListener('grimoire:open-atelier', openAtelier);
    window.addEventListener('grimoire:open-cards', openCards);
    window.addEventListener('grimoire:open-arcade', openArcade);
    window.addEventListener('grimoire:open-td', openTd);
    window.addEventListener('grimoire:open-diner', openDiner);
    window.addEventListener('grimoire:open-persona', openPersona);
    window.addEventListener('grimoire:open-tamer', openTamer);
    window.addEventListener('grimoire:open-ftg', openFtg);
    window.addEventListener('grimoire:open-hunt', openHunt);
    window.addEventListener('grimoire:open-ac', openAc);
    window.addEventListener('grimoire:open-detective', openSp);
    window.addEventListener('grimoire:open-cantus', openCs);
    window.addEventListener('grimoire:open-inkrush', openIr);
    return () => {
      window.removeEventListener('grimoire:open-atelier', openAtelier);
      window.removeEventListener('grimoire:open-cards', openCards);
      window.removeEventListener('grimoire:open-arcade', openArcade);
      window.removeEventListener('grimoire:open-td', openTd);
      window.removeEventListener('grimoire:open-diner', openDiner);
      window.removeEventListener('grimoire:open-persona', openPersona);
      window.removeEventListener('grimoire:open-tamer', openTamer);
      window.removeEventListener('grimoire:open-ftg', openFtg);
      window.removeEventListener('grimoire:open-hunt', openHunt);
      window.removeEventListener('grimoire:open-ac', openAc);
      window.removeEventListener('grimoire:open-detective', openSp);
      window.removeEventListener('grimoire:open-cantus', openCs);
      window.removeEventListener('grimoire:open-inkrush', openIr);
    };
  }, []);

  useEffect(() => {
    uiModalState.open = galleryOpen || helpOpen || labOpen || inspOpen || atelierOpen || cardsOpen || arcadeOpen || tdOpen || dinerOpen || personaOpen || tamerOpen || ftgOpen || huntOpen || acOpen || spOpen || csOpen || irOpen;
    return () => { uiModalState.open = false; };
  }, [galleryOpen, helpOpen, labOpen, inspOpen, atelierOpen, cardsOpen, arcadeOpen, tdOpen, dinerOpen, personaOpen, tamerOpen, ftgOpen, huntOpen, acOpen, spOpen, csOpen, irOpen]);

  const inSubGame = sub.active || snap.activeGame !== 'witch';
  const inSubRun = sub.phase === 'playing' || sub.phase === 'levelup' || sub.phase === 'paused';
  const inRun = snap.phase === 'playing' || snap.phase === 'levelup' || snap.phase === 'paused';

  return (
    <div id="game-root" data-active-game={inSubGame ? sub.game || snap.activeGame : 'witch'}>
      <canvas id="game-canvas" ref={canvasRef} />
      <div id="ui-overlay">
        {inSubGame ? (
          <>
            {inSubRun && <SubGameHud snap={sub} />}
            <SubGameModals snap={sub} />
          </>
        ) : (
          <>
            {snap.phase === 'title' && (
              <TitleScreen
                snap={snap}
                onOpenGallery={() => setGalleryOpen(true)}
                onOpenHelp={() => setHelpOpen(true)}
                onOpenLab={() => setLabOpen(true)}
                onOpenInsp={() => setInspOpen(true)}
                onOpenAtelier={() => setAtelierOpen(true)}
                onOpenCards={() => setCardsOpen(true)}
                onOpenArcade={() => setArcadeOpen(true)}
                onOpenTowerDefense={() => setTdOpen(true)}
                onOpenDiner={() => setDinerOpen(true)}
                onOpenPersona={() => setPersonaOpen(true)}
                onOpenTamer={() => setTamerOpen(true)}
                onOpenFtg={() => setFtgOpen(true)}
                onOpenHunt={() => setHuntOpen(true)}
                onOpenAc={() => setAcOpen(true)}
                onOpenDetective={() => setSpOpen(true)}
                onOpenCantus={() => setCsOpen(true)}
                onOpenInkRush={() => setIrOpen(true)}
              />
            )}

            {inRun && <Hud snap={snap} />}
            {snap.phase === 'playing' && snap.cutin && <ComboCutin key={snap.cutin.stage} cutin={snap.cutin} />}

            {snap.phase === 'levelup' && <LevelUpModal snap={snap} />}
            {snap.phase === 'camp' && <CampModal snap={snap} />}
            {snap.phase === 'shop' && <ShopModal snap={snap} />}
            {snap.phase === 'cutscene' && <StoryCutscene snap={snap} />}
            {snap.phase === 'paused' && <PauseModal snap={snap} onOpenHelp={() => setHelpOpen(true)} />}
            {snap.phase === 'gameover' && <GameOverModal snap={snap} />}
            {snap.phase === 'victory' && <VictoryModal snap={snap} onOpenGallery={() => setGalleryOpen(true)} />}
          </>
        )}

        {galleryOpen && <GalleryModal onClose={() => setGalleryOpen(false)} />}
        {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
        {labOpen && <ElementLabModal onClose={() => setLabOpen(false)} />}
        {inspOpen && <InspirationModal onClose={() => setInspOpen(false)} />}
        {atelierOpen && <AtelierWorkshop onClose={() => setAtelierOpen(false)} />}
        {cardsOpen && <CardGame onClose={() => setCardsOpen(false)} />}
        {arcadeOpen && (
          <SpecialArcadeModal
            onClose={() => setArcadeOpen(false)}
            onOpenAtelier={() => { setArcadeOpen(false); setAtelierOpen(true); }}
            onOpenCards={() => { setArcadeOpen(false); setCardsOpen(true); }}
            onOpenTowerDefense={() => { setArcadeOpen(false); setTdOpen(true); }}
            onOpenDiner={() => { setArcadeOpen(false); setDinerOpen(true); }}
            onOpenPersona={() => { setArcadeOpen(false); setPersonaOpen(true); }}
            onOpenTamer={() => { setArcadeOpen(false); setTamerOpen(true); }}
            onOpenFtg={() => { setArcadeOpen(false); setFtgOpen(true); }}
            onOpenHunt={() => { setArcadeOpen(false); setHuntOpen(true); }}
            onOpenAc={() => { setArcadeOpen(false); setAcOpen(true); }}
            onOpenDetective={() => { setArcadeOpen(false); setSpOpen(true); }}
            onOpenCantus={() => { setArcadeOpen(false); setCsOpen(true); }}
            onOpenInkRush={() => { setArcadeOpen(false); setIrOpen(true); }}
          />
        )}
        {tdOpen && <TowerDefense onClose={() => setTdOpen(false)} />}
        {dinerOpen && <DungeonDiner onClose={() => setDinerOpen(false)} />}
        {personaOpen && <PersonaGame onClose={() => setPersonaOpen(false)} />}
        {tamerOpen && <TamerGame onClose={() => setTamerOpen(false)} />}
        {ftgOpen && <FtgGame onClose={() => setFtgOpen(false)} />}
        {huntOpen && <HuntGame onClose={() => setHuntOpen(false)} />}
        {acOpen && <AcGame onClose={() => setAcOpen(false)} />}
        {spOpen && <SpGame onClose={() => setSpOpen(false)} />}
        {csOpen && <CantusGame onClose={() => setCsOpen(false)} />}
        {irOpen && <InkGame onClose={() => setIrOpen(false)} />}
      </div>
    </div>
  );
}
