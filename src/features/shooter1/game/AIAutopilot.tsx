import { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

interface AIAutopilotProps {
  enabled: boolean;
  controlsRef: React.MutableRefObject<any>;
  enemyPositionsRef: React.MutableRefObject<[number, number, number][]>;
  enemyHealths: number[];
  onShoot: () => void;
  fireRateSeconds: number;
  moveForward: React.MutableRefObject<boolean>;
  moveBackward: React.MutableRefObject<boolean>;
  moveLeft: React.MutableRefObject<boolean>;
  moveRight: React.MutableRefObject<boolean>;
  jump: React.MutableRefObject<boolean>;
  dash: React.MutableRefObject<boolean>;
  timeRemainingRef: React.MutableRefObject<number>;
  goal: string;
  // New action callbacks
  onBuyMinion?: () => void;
  onBuyAK47?: () => void;
  onSendMessage?: (message: string) => void;
  coins?: number;
  hasAK47?: boolean;
}

// AI chat messages based on context
const ROAM_MESSAGES = [
  "🔍 Searching for targets...",
  "👀 Area looks clear, moving on",
  "🏃 On the move, hunting enemies",
  "⚔️ AI Autopilot scanning the map",
];

const COMBAT_MESSAGES = [
  "🎯 Enemy spotted! Engaging!",
  "💥 Taking fire! Fighting back!",
  "🔫 Locked on target, opening fire!",
  "☠️ Going in for the kill!",
];

const BUY_MESSAGES = [
  "🛒 Shopping time! Buying upgrades",
  "💰 Investing coins in gear",
  "🤖 Buying a minion helper!",
  "🔫 Upgrading my arsenal!",
];

const GENERAL_MESSAGES = [
  "🤖 AI Autopilot is in control",
  "🎮 Playing autonomously",
  "⚡ Grinding score and coins",
  "🏆 On a mission to dominate",
];

/**
 * AI Autopilot - Full AI takeover that controls movement, aiming, shooting,
 * buying items, and posting chat messages.
 */
export const AIAutopilot = ({
  enabled,
  controlsRef,
  enemyPositionsRef,
  enemyHealths,
  onShoot,
  fireRateSeconds,
  moveForward,
  moveBackward,
  moveLeft,
  moveRight,
  jump,
  dash,
  timeRemainingRef,
  goal,
  onBuyMinion,
  onBuyAK47,
  onSendMessage,
  coins = 0,
  hasAK47 = false,
}: AIAutopilotProps) => {
  const lastAimbotShot = useRef<number>(0);
  const { camera } = useThree();

  // AI behavior state
  const behaviorTimer = useRef(0);
  const currentBehavior = useRef<'roam' | 'chase' | 'strafe' | 'retreat'>('roam');
  const roamDirection = useRef(0);
  const roamChangeTimer = useRef(0);
  const strafeDirection = useRef<'left' | 'right'>('left');
  const jumpTimer = useRef(0);
  const dashTimer = useRef(0);

  // Action timers
  const chatTimer = useRef(0);
  const buyTimer = useRef(0);
  const hasAnnouncedStart = useRef(false);

  // Reset movement when disabled
  useEffect(() => {
    if (!enabled) {
      moveForward.current = false;
      moveBackward.current = false;
      moveLeft.current = false;
      moveRight.current = false;
      jump.current = false;
      dash.current = false;
      hasAnnouncedStart.current = false;
    }
  }, [enabled]);

  // Announce start
  useEffect(() => {
    if (enabled && !hasAnnouncedStart.current && onSendMessage) {
      hasAnnouncedStart.current = true;
      setTimeout(() => {
        onSendMessage(`🤖 AI Autopilot activated! Goal: "${goal}"`);
      }, 500);
    }
  }, [enabled, goal, onSendMessage]);

  useFrame((_, delta) => {
    if (!enabled || !controlsRef.current) return;
    if (timeRemainingRef.current <= 0) return;

    const positions = enemyPositionsRef.current;
    const camPos = camera.position;

    // Find nearest alive enemy
    let nearestDist = Infinity;
    let nearestIdx = -1;

    if (positions && positions.length > 0) {
      for (let i = 0; i < positions.length; i++) {
        if ((enemyHealths[i] ?? 0) <= 0) continue;
        const ep = positions[i]!;
        const dx = ep[0] - camPos.x;
        const dz = ep[2] - camPos.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = i;
        }
      }
    }

    // Update timers
    behaviorTimer.current += delta;
    roamChangeTimer.current += delta;
    jumpTimer.current += delta;
    dashTimer.current += delta;
    chatTimer.current += delta;
    buyTimer.current += delta;

    // === CHAT MESSAGES (every 20-40 seconds) ===
    if (chatTimer.current > 20 + Math.random() * 20) {
      chatTimer.current = 0;
      if (onSendMessage) {
        let pool: string[];
        if (nearestIdx >= 0 && nearestDist < 50) {
          pool = COMBAT_MESSAGES;
        } else {
          pool = [...ROAM_MESSAGES, ...GENERAL_MESSAGES];
        }
        const msg = pool[Math.floor(Math.random() * pool.length)];
        onSendMessage(msg!);
      }
    }

    // === BUY ITEMS (every 30-60 seconds, if affordable) ===
    if (buyTimer.current > 30 + Math.random() * 30) {
      buyTimer.current = 0;
      // Try to buy AK47 first (better value)
      if (!hasAK47 && coins >= 500 && onBuyAK47) {
        onBuyAK47();
        if (onSendMessage) {
          onSendMessage(BUY_MESSAGES[3]!); // arsenal upgrade
        }
      } else if (coins >= 50 && onBuyMinion) {
        onBuyMinion();
        if (onSendMessage) {
          onSendMessage(BUY_MESSAGES[2]!); // minion
        }
      }
    }

    // Decide behavior
    if (nearestIdx >= 0 && nearestDist < 80) {
      if (nearestDist < 8) {
        currentBehavior.current = 'strafe';
      } else if (nearestDist < 50) {
        currentBehavior.current = 'chase';
      } else {
        currentBehavior.current = 'roam';
      }
    } else {
      currentBehavior.current = 'roam';
    }

    // Reset all movement
    moveForward.current = false;
    moveBackward.current = false;
    moveLeft.current = false;
    moveRight.current = false;

    switch (currentBehavior.current) {
      case 'roam': {
        if (roamChangeTimer.current > 2 + Math.random() * 2) {
          roamChangeTimer.current = 0;
          roamDirection.current = Math.random() * Math.PI * 2;
        }
        moveForward.current = true;
        if (Math.sin(behaviorTimer.current * 1.5) > 0.5) {
          moveLeft.current = true;
        } else if (Math.sin(behaviorTimer.current * 1.5) < -0.5) {
          moveRight.current = true;
        }
        const obj = controlsRef.current.getObject();
        if (obj) {
          const targetQuat = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(0, roamDirection.current, 0)
          );
          obj.quaternion.slerp(targetQuat, 0.02);
        }
        break;
      }

      case 'chase': {
        if (nearestIdx < 0) break;
        const target = positions![nearestIdx]!;
        const targetPos = new THREE.Vector3(target[0], target[1] + 0.85, target[2]);
        const direction = new THREE.Vector3().subVectors(targetPos, camPos).normalize();
        const targetQuat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, -1),
          direction
        );
        const obj = controlsRef.current.getObject();
        if (obj) {
          obj.quaternion.slerp(targetQuat, 0.12);
        }
        moveForward.current = true;
        if (Math.sin(behaviorTimer.current * 2) > 0.3) {
          moveLeft.current = true;
        } else if (Math.sin(behaviorTimer.current * 2) < -0.3) {
          moveRight.current = true;
        }
        const now = performance.now();
        const cooldownMs = Math.max(fireRateSeconds * 1000, 150);
        if (now - lastAimbotShot.current >= cooldownMs) {
          lastAimbotShot.current = now;
          onShoot();
        }
        break;
      }

      case 'strafe': {
        if (nearestIdx < 0) break;
        const target = positions![nearestIdx]!;
        const targetPos = new THREE.Vector3(target[0], target[1] + 0.85, target[2]);
        const direction = new THREE.Vector3().subVectors(targetPos, camPos).normalize();
        const targetQuat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, -1),
          direction
        );
        const obj = controlsRef.current.getObject();
        if (obj) {
          obj.quaternion.slerp(targetQuat, 0.2);
        }
        if (behaviorTimer.current % 3 < 1.5) {
          moveLeft.current = true;
          strafeDirection.current = 'left';
        } else {
          moveRight.current = true;
          strafeDirection.current = 'right';
        }
        if (nearestDist < 4) {
          moveBackward.current = true;
        }
        const now = performance.now();
        const cooldownMs = Math.max(fireRateSeconds * 1000, 150);
        if (now - lastAimbotShot.current >= cooldownMs) {
          lastAimbotShot.current = now;
          onShoot();
        }
        break;
      }
    }

    // Jump periodically for evasion
    if (jumpTimer.current > 3 + Math.random() * 3) {
      jumpTimer.current = 0;
      jump.current = true;
      setTimeout(() => { jump.current = false; }, 100);
    }

    // Dash occasionally when chasing or strafing
    if (dashTimer.current > 8 + Math.random() * 4 && currentBehavior.current !== 'roam') {
      dashTimer.current = 0;
      dash.current = true;
      setTimeout(() => { dash.current = false; }, 100);
    }
  });

  return null;
};
