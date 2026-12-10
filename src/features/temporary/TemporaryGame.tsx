import { lazy, Suspense } from 'react';
import { TemporaryCanvas } from './TemporaryCanvas';
import { TemporaryShooter1 } from './TemporaryShooter1';
import { GameModeErrorBoundary } from '@/components/game/GameModeErrorBoundary';
import type { TemporaryMode } from '@/lib/temporaryScores';

const BossMode = lazy(() => import('./modes/BossMode').then(m => ({ default: m.BossMode })));
const RankedMode = lazy(() => import('./modes/RankedMode').then(m => ({ default: m.RankedMode })));
const YouVsMeMode = lazy(() => import('./modes/YouVsMeMode').then(m => ({ default: m.YouVsMeMode })));
const SchoolMode = lazy(() => import('./modes/SchoolMode').then(m => ({ default: m.SchoolMode })));
const SurvivalMode = lazy(() => import('./modes/SurvivalMode').then(m => ({ default: m.SurvivalMode })));
const ZombieMode = lazy(() => import('./modes/ZombieMode').then(m => ({ default: m.ZombieMode })));
const ArenaDeathmatch = lazy(() => import('./modes/ArenaDeathmatch').then(m => ({ default: m.ArenaDeathmatch })));
const InfectionMode = lazy(() => import('./modes/InfectionMode').then(m => ({ default: m.InfectionMode })));
const CaptureTheFlagMode = lazy(() => import('./modes/CaptureTheFlagMode').then(m => ({ default: m.CaptureTheFlagMode })));
const KingOfTheHillMode = lazy(() => import('./modes/KingOfTheHillMode').then(m => ({ default: m.KingOfTheHillMode })));
const GunGameMode = lazy(() => import('./modes/GunGameMode').then(m => ({ default: m.GunGameMode })));
const ProtectTheVIPMode = lazy(() => import('./modes/ProtectTheVIPMode').then(m => ({ default: m.ProtectTheVIPMode })));
const LastManStandingMode = lazy(() => import('./modes/LastManStandingMode').then(m => ({ default: m.LastManStandingMode })));
const DodgeballMode = lazy(() => import('./modes/DodgeballMode').then(m => ({ default: m.DodgeballMode })));
const PayloadMode = lazy(() => import('./modes/PayloadMode').then(m => ({ default: m.PayloadMode })));
const SniperEliteMode = lazy(() => import('./modes/SniperEliteMode').then(m => ({ default: m.SniperEliteMode })));
const TagMode = lazy(() => import('./modes/TagMode').then(m => ({ default: m.TagMode })));
const BountyHunterMode = lazy(() => import('./modes/BountyHunterMode').then(m => ({ default: m.BountyHunterMode })));
const DemolitionMode = lazy(() => import('./modes/DemolitionMode').then(m => ({ default: m.DemolitionMode })));
const MedicMode = lazy(() => import('./modes/MedicMode').then(m => ({ default: m.MedicMode })));
const FreezeTagMode = lazy(() => import('./modes/FreezeTagMode').then(m => ({ default: m.FreezeTagMode })));
const BattleRoyaleMode = lazy(() => import('./modes/BattleRoyaleMode').then(m => ({ default: m.BattleRoyaleMode })));
const TournamentMode = lazy(() => import('./modes/TournamentMode').then(m => ({ default: m.TournamentMode })));
const OpenWorldMode = lazy(() => import('./modes/OpenWorldMode').then(m => ({ default: m.OpenWorldMode })));
const BasketballMode = lazy(() => import('./modes/BasketballMode').then(m => ({ default: m.BasketballMode })));
const PotionsCanvas = lazy(() => import('./modes/PotionsCanvas').then(m => ({ default: m.PotionsCanvas })));

export function TemporaryGame({ mode, username, touch, onBack, onCheckpoint }: {
  mode: TemporaryMode;
  username: string;
  touch: boolean;
  onBack: () => void;
  onCheckpoint: (score: number, kills: number, deaths: number) => void;
}) {
  const common = { username, onBack, touchscreenMode: touch, playerSkin: '#FFF3D6', onTemporaryCheckpoint: onCheckpoint };
  const game = (() => {
    switch (mode) {
      case 'boss': return <BossMode {...common} />;
      case 'ranked': return <RankedMode {...common} />;
      case 'youvsme': return <YouVsMeMode {...common} />;
      case 'school': return <SchoolMode {...common} isClassMode={false} classCodeId={null} />;
      case 'survival': return <SurvivalMode {...common} />;
      case 'zombie': return <ZombieMode {...common} />;
      case 'arena': return <ArenaDeathmatch {...common} />;
      case 'infection': return <InfectionMode {...common} />;
      case 'ctf': return <CaptureTheFlagMode {...common} />;
      case 'koth': return <KingOfTheHillMode {...common} />;
      case 'gungame': return <GunGameMode {...common} />;
      case 'vip': return <ProtectTheVIPMode {...common} />;
      case 'lms': return <LastManStandingMode {...common} />;
      case 'dodgeball': return <DodgeballMode {...common} />;
      case 'payload': return <PayloadMode {...common} />;
      case 'sniper': return <SniperEliteMode {...common} />;
      case 'tag': return <TagMode {...common} />;
      case 'bounty': return <BountyHunterMode {...common} />;
      case 'demolition': return <DemolitionMode {...common} />;
      case 'medic': return <MedicMode {...common} />;
      case 'freezetag': return <FreezeTagMode {...common} />;
      case 'battleroyale': return <BattleRoyaleMode {...common} />;
      case 'tournament': return <TournamentMode {...common} />;
      case 'openworld': return <OpenWorldMode {...common} />;
      case 'basketball': return <BasketballMode {...common} />;
      case 'potions': return <PotionsCanvas {...common} mode="solo" roomCode="" />;
      case 'shooter1': return <TemporaryShooter1 username={username} touchMode={touch} onBack={onBack} onTemporaryCheckpoint={onCheckpoint} />;
      default: return <TemporaryCanvas mode={mode} username={username} roomCode="" touchscreenMode={touch} onBack={onBack} onCheckpoint={onCheckpoint} />;
    }
  })();
  return <GameModeErrorBoundary onBackToMenu={onBack} modeName={mode}><Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-background">Loading {mode}…</div>}>{game}</Suspense></GameModeErrorBoundary>;
}
