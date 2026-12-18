import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Crosshair,
  Crown,
  HeartPulse,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ComputedStats,
  EnemyArchetype,
  EnemyTier,
  GameState,
  SkillElement,
} from '../types/game';
import { SKILLS, getSkillCooldownSec } from '../data/gameData';
import { isAbyssalMawErratic } from '../data/actProgressionData';
import { getPoiAccessGate } from '../data/worldMapData';
import {
  CLASS_SYNERGY_PROFILES,
  COOP_BOSSES,
  COOP_BOSS_MAP,
  COOP_SHIELD_LOCK_RATIO,
  COOP_SKILL_MAP,
  CoopBossDef,
  CoopBossId,
  CoopDifficulty,
  CoopFxBurst,
  CoopHeroLoadoutPayload,
  CoopLaunchIntent,
  CoopPlayerSnapshot,
  CoopPublicRoomSummary,
  CoopRewardsPayload,
  CoopRoleId,
  CoopRoomEnemySnapshot,
  CoopRoomSnapshot,
  ServerToClientMessage,
  TEAM_SYNERGY_BONUSES,
  getCoopDifficultyScaling,
  getCoopPartyMultiplier,
  getMissingRoleSuggestions,
  getScaledBossAtk,
  getScaledBossHp,
  getScaledCoopRewards,
  resolveCoopDifficulty,
} from '../data/coopData';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../firebase';
import { formatCompact } from '../utils/format';
import { ClassLogo } from './ClassLogo';
import { EnemyTierTag, HeroSprite, MonsterSprite } from './GameArt';
import { PixelBattleScenery } from './PixelBattleScenery';
import { PowerBadge, SwordStaffCrestIcon } from './PowerBadge';
import { ResourceSprite } from './ResourceArt';
import { ActiveSkillVfx, PixelSlashArc, SkillBattleVfx } from './SkillBattleVfx';
import { SkillEmblem } from './SkillEmblem';

interface CoopRaidViewProps {
  state: GameState;
  stats: ComputedStats;
  claimedClearIds: string[];
  launchIntent?: CoopLaunchIntent | null;
  onClearLaunchIntent?: () => void;
  onClaimRewards: (clearId: string, rewards: CoopRewardsPayload) => void;
  onShowToast?: (msg: string) => void;
  onBackToDirectory?: () => void;
}

interface LeaderboardEntry {
  clearId: string;
  bossId: CoopBossId;
  clearTimeSec: number;
  partySize: number;
  leaderName: string;
  partySummary: string;
  synergyCount: number;
  roles: CoopRoleId[];
}

interface PlayerProfileDoc {
  raidClears: number;
  totalDamageDealt: number;
  totalHealingDone: number;
}

const ROLE_TEXT_CLASS: Record<CoopRoleId, string> = {
  knight: 'text-amber-300',
  cleric: 'text-emerald-300',
  assassin: 'text-rose-300',
  sorcerer: 'text-indigo-300',
  swordsman: 'text-sky-300',
  mage: 'text-violet-300',
};

const ROLE_BORDER_CLASS: Record<CoopRoleId, string> = {
  knight: 'border-amber-400/60',
  cleric: 'border-emerald-400/60',
  assassin: 'border-rose-400/60',
  sorcerer: 'border-indigo-400/60',
  swordsman: 'border-sky-400/60',
  mage: 'border-violet-400/60',
};

function getTabClientId(): string {
  try {
    const existing = sessionStorage.getItem('sxs_coop_client_id');
    if (existing && /^[a-zA-Z0-9_\-]{8,64}$/.test(existing)) return existing;
    const fresh = `plr_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    sessionStorage.setItem('sxs_coop_client_id', fresh);
    return fresh;
  } catch {
    return `plr_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

function formatSec(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return mins > 0 ? `${mins}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}` : `${rem.toFixed(1)}s`;
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? '').replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, 24) || 'Adventurer';
}

function mapElementForVfx(el: string): SkillElement {
  if (el === 'Fire' || el === 'Water' || el === 'Earth' || el === 'Air' || el === 'Light') return el;
  return 'Light';
}

export const CoopRaidView: React.FC<CoopRaidViewProps> = ({
  state,
  stats,
  claimedClearIds,
  launchIntent,
  onClearLaunchIntent,
  onClaimRewards,
  onShowToast,
  onBackToDirectory,
}) => {
  const clientId = useMemo(() => getTabClientId(), []);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const activeRoomCodeRef = useRef<string | null>(null);
  const loadoutRef = useRef<CoopHeroLoadoutPayload | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const seenFxIdsRef = useRef<Set<string>>(new Set());

  const [wsConnected, setWsConnected] = useState(false);
  const [wsError, setWsError] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<CoopPublicRoomSummary[]>([]);
  const [room, setRoom] = useState<CoopRoomSnapshot | null>(null);
  const [activeVfx, setActiveVfx] = useState<ActiveSkillVfx | null>(null);

  const mawErratic = useMemo(() => isAbyssalMawErratic(state), [state]);

  const bossAccessMap = useMemo(() => {
    const out: Record<CoopBossId, { unlocked: boolean; reason: string }> = {
      coop_sun_pyramid: { unlocked: true, reason: '' },
      coop_jade_fault: { unlocked: true, reason: '' },
      coop_sunforge_core: { unlocked: true, reason: '' },
      coop_nyxor_base: { unlocked: mawErratic, reason: 'Clear Terravora Finale' },
      coop_nyxor_evo1: { unlocked: mawErratic, reason: 'Clear Terravora Finale' },
      coop_nyxor_evo2: { unlocked: mawErratic, reason: 'Clear Terravora Finale' },
    };
    for (const b of COOP_BOSSES) {
      if (b.gearDungeonId) {
        const gate = getPoiAccessGate(b.gearDungeonId, state);
        out[b.id] = { unlocked: gate.unlocked, reason: gate.requirementLabel };
      }
    }
    return out;
  }, [mawErratic, state]);

  const isDifficultyUnlockedForBoss = useCallback(
    (boss: CoopBossDef, diff: CoopDifficulty): boolean => {
      if (diff === 'normal') return true;
      if (!boss.gearDungeonId) return true;
      const clears =
        state.dungeonClears?.[boss.gearDungeonId] ??
        (state.liberatedNodes.includes(boss.gearDungeonId) ? ['normal'] : []);
      const normalDone =
        clears.includes('normal') ||
        clears.includes('hard') ||
        clears.includes('insane') ||
        state.liberatedNodes.includes(boss.gearDungeonId);
      const hardDone = clears.includes('hard') || clears.includes('insane');
      if (diff === 'hard') return normalDone;
      if (diff === 'insane') return Boolean(boss.supportedDifficulties?.includes('insane')) && hardDone;
      return false;
    },
    [state.dungeonClears, state.liberatedNodes]
  );

  const defaultBossId = useMemo<CoopBossId>(() => {
    if (mawErratic) return 'coop_nyxor_base';
    if (bossAccessMap.coop_sunforge_core.unlocked) return 'coop_sunforge_core';
    if (bossAccessMap.coop_jade_fault.unlocked) return 'coop_jade_fault';
    return 'coop_sun_pyramid';
  }, [bossAccessMap, mawErratic]);

  const [selectedBossId, setSelectedBossId] = useState<CoopBossId>(
    () => launchIntent?.bossId ?? defaultBossId
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<CoopDifficulty>(() => {
    const def = COOP_BOSS_MAP[launchIntent?.bossId ?? defaultBossId] ?? COOP_BOSSES[0];
    return resolveCoopDifficulty(def, launchIntent?.difficulty ?? 'normal');
  });
  const [isPublicRoom, setIsPublicRoom] = useState(true);
  const [joinCode, setJoinCode] = useState(() => launchIntent?.joinCode ?? '');
  const [copiedCode, setCopiedCode] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [sideTab, setSideTab] = useState<'log' | 'chat'>('log');
  const [hubTab, setHubTab] = useState<'rooms' | 'leaderboard' | 'synergy'>('rooms');
  const [lbBossFilter, setLbBossFilter] = useState<CoopBossId>(defaultBossId);

  // Firebase Auth & Firestore state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profileStats, setProfileStats] = useState<PlayerProfileDoc | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [fbError, setFbError] = useState<string | null>(null);
  const [submittedClearIds, setSubmittedClearIds] = useState<string[]>([]);
  const [submittingClear, setSubmittingClear] = useState(false);

  const myRole: CoopRoleId = state.ascendedClass ?? state.heroClass;
  const mySynergyProfile = CLASS_SYNERGY_PROFILES[myRole];

  const heroLoadout = useMemo<CoopHeroLoadoutPayload>(() => {
    const defaultNormals =
      state.heroClass === 'mage'
        ? ['mg_fire_orb', 'mg_earth_spire', 'mg_air_vortex']
        : ['sw_fire_edge', 'sw_water_surge', 'sw_earth_cleave'];
    const skills = [0, 1, 2].map((idx) => {
      const id = state.equippedSkills[idx] ?? defaultNormals[idx];
      return {
        id,
        level: state.skillLevels?.[id] ?? 1,
        rarity: state.skillRarities?.[id] ?? 'common',
        stars: state.skillStars?.[id] ?? 0,
      };
    });
    const ultId =
      state.equippedUltimate || (state.heroClass === 'mage' ? 'mg_light_ult' : 'sw_light_ult');
    return {
      clientId,
      uid: user?.uid ?? null,
      displayName: sanitizeDisplayName(state.heroName || user?.displayName),
      heroClass: state.heroClass,
      heroGender: state.heroGender ?? 'boy',
      ascendedClass: state.ascendedClass ?? null,
      outfitId: state.outfitId ?? 'default',
      level: state.level,
      combatPower: stats.combatPower,
      stats: {
        maxHp: stats.maxHp,
        atk: stats.atk,
        def: stats.def,
        spd: stats.spd,
        critRate: stats.critRate,
        critDmg: stats.critDmg,
        defPen: stats.defPen,
        skillDmgBonus: stats.skillDmgBonus,
        dmgRed: stats.dmgRed,
        lightGainBonus: stats.lightGainBonus,
      },
      skills,
      ultimate: {
        id: ultId,
        level: state.skillLevels?.[ultId] ?? 1,
        rarity: state.skillRarities?.[ultId] ?? 'common',
        stars: state.skillStars?.[ultId] ?? 0,
      },
    };
  }, [clientId, state, stats, user?.displayName, user?.uid]);

  loadoutRef.current = heroLoadout;

  const sendWs = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setWsError('Reconnecting to raid server...');
      return;
    }
    ws.send(JSON.stringify(payload));
  }, []);

  useEffect(() => {
    if (!launchIntent) return;
    const def = COOP_BOSS_MAP[launchIntent.bossId] ?? COOP_BOSSES[0];
    const diff = resolveCoopDifficulty(def, launchIntent.difficulty);
    setSelectedBossId(def.id);
    setSelectedDifficulty(diff);
    if (launchIntent.joinCode) {
      setJoinCode(launchIntent.joinCode.toUpperCase());
    }
    if (!wsConnected) return;
    if (room) {
      onClearLaunchIntent?.();
      return;
    }
    const unlocked =
      (bossAccessMap[def.id]?.unlocked ?? true) && isDifficultyUnlockedForBoss(def, diff);
    if (launchIntent.mode === 'create' && unlocked) {
      sendWs({
        type: 'room:create',
        bossId: def.id,
        difficulty: diff,
        isPublic: isPublicRoom,
        player: heroLoadout,
      });
      onClearLaunchIntent?.();
    } else if (launchIntent.mode === 'join' && launchIntent.joinCode) {
      sendWs({
        type: 'room:join',
        roomCode: launchIntent.joinCode.toUpperCase(),
        player: heroLoadout,
      });
      onClearLaunchIntent?.();
    } else {
      onClearLaunchIntent?.();
    }
  }, [
    bossAccessMap,
    heroLoadout,
    isDifficultyUnlockedForBoss,
    isPublicRoom,
    launchIntent,
    onClearLaunchIntent,
    room,
    sendWs,
    wsConnected,
  ]);

  useEffect(() => {
    let unmounted = false;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlRoom = params.get('room');
      if (urlRoom && /^[a-zA-Z0-9]{4,8}$/.test(urlRoom)) {
        setJoinCode(urlRoom.toUpperCase());
      }
    } catch {
      // Ignore
    }

    const connect = () => {
      if (unmounted) return;
      try {
        const ws = new WebSocket(getWsUrl());
        wsRef.current = ws;

        ws.onopen = () => {
          if (unmounted) {
            ws.close();
            return;
          }
          reconnectAttemptRef.current = 0;
          setWsConnected(true);
          setWsError(null);
          if (activeRoomCodeRef.current && loadoutRef.current) {
            ws.send(
              JSON.stringify({
                type: 'room:join',
                roomCode: activeRoomCodeRef.current,
                player: loadoutRef.current,
              })
            );
          } else {
            ws.send(JSON.stringify({ type: 'room:list' }));
          }
        };

        ws.onmessage = (ev) => {
          let msg: ServerToClientMessage;
          try {
            msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
          } catch {
            return;
          }
          if (msg.type === 'room:list:update') {
            setPublicRooms(msg.rooms);
          } else if (msg.type === 'room:state') {
            activeRoomCodeRef.current = msg.room.code;
            setRoom(msg.room);
            setWsError(null);
          } else if (msg.type === 'room:left') {
            activeRoomCodeRef.current = null;
            setRoom(null);
          } else if (msg.type === 'room:chat:append') {
            setRoom((prev) => {
              if (!prev) return prev;
              if (prev.chat.some((c) => c.id === msg.message.id)) return prev;
              return { ...prev, chat: [...prev.chat.slice(-39), msg.message] };
            });
          } else if (msg.type === 'room:error') {
            setWsError(msg.message);
            if (msg.message.includes('not found')) {
              activeRoomCodeRef.current = null;
              setRoom(null);
            }
          }
        };

        ws.onclose = () => {
          if (unmounted) return;
          setWsConnected(false);
          const delay = Math.min(8000, 1000 * Math.pow(2, reconnectAttemptRef.current));
          reconnectAttemptRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(connect, delay);
        };

        ws.onerror = () => {
          // Handled on close
        };
      } catch {
        setWsConnected(false);
      }
    };

    connect();
    return () => {
      unmounted = true;
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  // Trigger lightweight SkillBattleVfx when new player skill/ult bursts arrive
  useEffect(() => {
    if (!room || room.status !== 'active' || !room.fxBursts?.length) return;
    let latestTrigger: CoopFxBurst | null = null;
    for (const b of room.fxBursts) {
      if (!seenFxIdsRef.current.has(b.id)) {
        seenFxIdsRef.current.add(b.id);
        if (b.sourceType === 'player' && (b.isUltimate || b.kind === 'crit' || b.kind === 'stun_break')) {
          latestTrigger = b;
        }
      }
    }
    if (seenFxIdsRef.current.size > 160) {
      seenFxIdsRef.current = new Set(room.fxBursts.map((b) => b.id));
    }
    if (latestTrigger) {
      const caster = room.players.find((p) => p.id === latestTrigger!.sourceId);
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setActiveVfx({
        id,
        color: latestTrigger.color,
        element: mapElementForVfx(latestTrigger.element),
        classType: caster?.heroClass ?? 'swordsman',
        hits: latestTrigger.isUltimate ? 4 : 2,
        isUltimate: Boolean(latestTrigger.isUltimate),
        isCrit: latestTrigger.kind === 'crit' || latestTrigger.kind === 'stun_break',
      });
      const t = window.setTimeout(() => {
        setActiveVfx((cur) => (cur?.id === id ? null : cur));
      }, 520);
      return () => window.clearTimeout(t);
    }
  }, [room]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [room?.chat.length, sideTab]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfileStats(null);
        setLeaderboard([]);
      }
    });
    return unsub;
  }, []);

  const syncProfile = useCallback(
    async (
      currentUser: User,
      delta?: { clears?: number; damage?: number; healing?: number }
    ): Promise<void> => {
      const uid = currentUser.uid;
      const path = `playerProfiles/${uid}`;
      const ref = doc(db, 'playerProfiles', uid);
      try {
        const snap = await getDoc(ref);
        const displayName = sanitizeDisplayName(state.heroName || currentUser.displayName);
        const ascendedClass = state.ascendedClass ?? 'none';
        const level = Math.max(1, Math.min(100, Math.round(state.level)));
        const combatPower = Math.max(0, Math.min(5000000, Math.round(stats.combatPower)));

        if (!snap.exists()) {
          const initClears = Math.max(0, Math.round(delta?.clears ?? 0));
          const initDmg = Math.max(0, Math.round(delta?.damage ?? 0));
          const initHeal = Math.max(0, Math.round(delta?.healing ?? 0));
          await setDoc(ref, {
            uid,
            displayName,
            heroClass: state.heroClass,
            ascendedClass,
            level,
            combatPower,
            raidClears: initClears,
            totalDamageDealt: initDmg,
            totalHealingDone: initHeal,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfileStats({
            raidClears: initClears,
            totalDamageDealt: initDmg,
            totalHealingDone: initHeal,
          });
        } else {
          const prev = snap.data() as PlayerProfileDoc;
          const nextClears = Math.max(
            prev.raidClears ?? 0,
            (prev.raidClears ?? 0) + Math.max(0, Math.round(delta?.clears ?? 0))
          );
          const nextDmg = Math.max(
            prev.totalDamageDealt ?? 0,
            (prev.totalDamageDealt ?? 0) + Math.max(0, Math.round(delta?.damage ?? 0))
          );
          const nextHeal = Math.max(
            prev.totalHealingDone ?? 0,
            (prev.totalHealingDone ?? 0) + Math.max(0, Math.round(delta?.healing ?? 0))
          );
          await updateDoc(ref, {
            displayName,
            heroClass: state.heroClass,
            ascendedClass,
            level,
            combatPower,
            raidClears: nextClears,
            totalDamageDealt: nextDmg,
            totalHealingDone: nextHeal,
            updatedAt: serverTimestamp(),
          });
          setProfileStats({
            raidClears: nextClears,
            totalDamageDealt: nextDmg,
            totalHealingDone: nextHeal,
          });
        }
        setFbError(null);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, path);
        } catch (wrapped) {
          setFbError(wrapped instanceof Error ? wrapped.message : 'Failed to sync profile.');
        }
      }
    },
    [state.ascendedClass, state.heroClass, state.heroName, state.level, stats.combatPower]
  );

  const loadLeaderboard = useCallback(async () => {
    if (!auth.currentUser) return;
    const colPath = 'raidClears';
    setLbLoading(true);
    try {
      const q = query(collection(db, colPath), where('isPublic', '==', true), limit(50));
      const snap = await getDocs(q);
      const rows: LeaderboardEntry[] = snap.docs.map((d) => {
        const data = d.data() as LeaderboardEntry;
        return {
          clearId: data.clearId,
          bossId: data.bossId,
          clearTimeSec: Number(data.clearTimeSec),
          partySize: Number(data.partySize),
          leaderName: String(data.leaderName ?? 'Adventurer'),
          partySummary: String(data.partySummary ?? ''),
          synergyCount: Number(data.synergyCount ?? 0),
          roles: Array.isArray(data.roles) ? (data.roles as CoopRoleId[]) : [],
        };
      });
      setLeaderboard(rows);
      setFbError(null);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, colPath);
      } catch {
        setFbError('Could not load leaderboard records.');
      }
    } finally {
      setLbLoading(false);
    }
  }, []);

  const signedInUid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !signedInUid || !user) return;
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'playerProfiles', signedInUid));
        if (snap.exists()) {
          const d = snap.data() as PlayerProfileDoc;
          setProfileStats({
            raidClears: d.raidClears ?? 0,
            totalDamageDealt: d.totalDamageDealt ?? 0,
            totalHealingDone: d.totalHealingDone ?? 0,
          });
        }
      } catch {
        // Silent initial read
      }
      await loadLeaderboard();
    })();
  }, [authReady, signedInUid, user, loadLeaderboard]);

  const handleSignIn = async () => {
    setFbError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncProfile(cred.user);
      await loadLeaderboard();
      onShowToast?.('Signed in for co-op profiles & leaderboards.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) setFbError(msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onShowToast?.('Signed out.');
  };

  const handleRecordClear = async () => {
    if (!user || !room || room.status !== 'victory' || !room.clearId) return;
    const docId = `${room.clearId}_${user.uid.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 10)}`.slice(0, 128);
    if (submittedClearIds.includes(room.clearId)) return;
    setSubmittingClear(true);
    setFbError(null);
    const path = `raidClears/${docId}`;
    try {
      const roles = room.players.slice(0, 4).map((p) => p.role);
      const summary = room.players
        .slice(0, 4)
        .map((p) => `${p.displayName} (${CLASS_SYNERGY_PROFILES[p.role].name})`)
        .join(', ')
        .slice(0, 140);
      await setDoc(doc(db, 'raidClears', docId), {
        clearId: docId,
        ownerId: user.uid,
        bossId: room.bossId,
        clearTimeSec: Math.max(1, Math.min(600, Number(room.elapsedSec.toFixed(1)))),
        partySize: roles.length,
        leaderName: sanitizeDisplayName(state.heroName || user.displayName),
        partySummary: summary || 'Raid Party',
        synergyCount: Math.max(0, Math.min(5, room.activeSynergies.length)),
        roles,
        isPublic: true,
        createdAt: serverTimestamp(),
      });
      const me = room.players.find((p) => p.id === clientId);
      await syncProfile(user, {
        clears: 1,
        damage: me?.stats.damageDealt ?? 0,
        healing: me?.stats.healingDone ?? 0,
      });
      setSubmittedClearIds((prev) => [...prev, room.clearId!]);
      await loadLeaderboard();
      onShowToast?.('Raid clear recorded to the leaderboard!');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        setFbError('Could not submit raid clear. Please verify you are signed in.');
      }
    } finally {
      setSubmittingClear(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      const shareUrl = `${window.location.origin}${window.location.pathname}?room=${code}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedCode(true);
      onShowToast?.(`Copied invite link for room ${code}`);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onShowToast?.(`Share room code: ${code}`);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    sendWs({ type: 'room:chat', text: text.slice(0, 180) });
    setChatInput('');
  };

  const me: CoopPlayerSnapshot | undefined = room?.players.find((p) => p.id === clientId);
  const isHost = Boolean(room && room.hostId === clientId);
  const currentBossDef: CoopBossDef = COOP_BOSS_MAP[room?.bossId ?? selectedBossId] ?? COOP_BOSSES[0];
  const activeDifficulty = resolveCoopDifficulty(
    currentBossDef,
    room?.difficulty ?? selectedDifficulty
  );
  const activeDiffScale = getCoopDifficultyScaling(currentBossDef, activeDifficulty);
  const partyMult = getCoopPartyMultiplier(room?.players.length ?? 1);
  const scaledVictoryRewards = useMemo(
    () => getScaledCoopRewards(currentBossDef, room?.players.length ?? 1, activeDifficulty),
    [activeDifficulty, currentBossDef, room?.players.length]
  );

  const filteredLeaderboard = useMemo(
    () =>
      leaderboard
        .filter((e) => e.bossId === lbBossFilter)
        .sort((a, b) => a.clearTimeSec - b.clearTimeSec)
        .slice(0, 20),
    [leaderboard, lbBossFilter]
  );

  const missingTips = useMemo(
    () => (room ? getMissingRoleSuggestions(room.players.map((p) => p.role)) : []),
    [room]
  );

  const downedAllies = useMemo(
    () => (room ? room.players.filter((p) => !p.alive) : []),
    [room]
  );

  const aliveEnemies = useMemo<CoopRoomEnemySnapshot[]>(
    () => (room ? room.enemies.filter((e) => e.hp > 0) : []),
    [room]
  );

  const nowTs = Date.now();
  const gearDungeonBosses = COOP_BOSSES.filter((b) => b.category === 'gear_dungeon');
  const nyxorBosses = COOP_BOSSES.filter((b) => b.category === 'abyssal_maw');

  const renderBossOptionCard = (b: CoopBossDef) => {
    const active = selectedBossId === b.id;
    const access = bossAccessMap[b.id];
    const unlocked = access?.unlocked ?? true;
    const cardDiff = active ? resolveCoopDifficulty(b, selectedDifficulty) : 'normal';
    const diffScale = getCoopDifficultyScaling(b, cardDiff);
    const estRewards = getScaledCoopRewards(b, 1, cardDiff);
    return (
      <button
        key={b.id}
        type="button"
        disabled={!unlocked}
        onClick={() => {
          if (!unlocked) return;
          setSelectedBossId(b.id);
          setSelectedDifficulty(resolveCoopDifficulty(b, selectedDifficulty));
        }}
        className={`w-full text-left p-2 rounded-xl border transition flex items-center justify-between gap-2 ${
          !unlocked
            ? 'bg-[#0B0E14]/70 border-slate-800/80 opacity-60 cursor-not-allowed'
            : active
            ? 'bg-[#1D2434] border-[#B9D86A]'
            : 'bg-[#0E131D] border-slate-800 hover:border-slate-600'
        }`}
      >
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-white truncate flex items-center gap-1.5">
            {!unlocked && <Lock className="w-3 h-3 text-amber-300 shrink-0" />}
            <span className="truncate">{b.title}</span>
            {b.nyxorFormCode && (
              <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/50 text-[9px] text-fuchsia-200 font-bold shrink-0">
                {b.nyxorFormCode}
              </span>
            )}
          </div>
          <div className="text-[10px] text-slate-400 font-mono-num truncate flex items-center gap-1.5 flex-wrap">
            {unlocked ? (
              <>
                <span>
                  {b.name} · {b.element} · Lv.{diffScale.level}
                </span>
                <span className="inline-flex items-center gap-0.5 text-amber-200 font-bold">
                  <SwordStaffCrestIcon size={11} />
                  <span>{formatCompact(diffScale.recommendedCp)}</span>
                </span>
              </>
            ) : (
              <span>Locked: {access?.reason}</span>
            )}
          </div>
        </div>
        <span className="text-[10px] font-bold text-amber-300 shrink-0 font-mono-num inline-flex items-center gap-1">
          <ResourceSprite kind="gold" size={12} />
          <span>+{formatCompact(estRewards.gold)}</span>
        </span>
      </button>
    );
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-3">
      <div className="max-w-6xl mx-auto space-y-3 pb-4">
        {/* Header Bar */}
        <div className="rounded-2xl bg-[#131722] border-2 border-slate-700 px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBackToDirectory && (
              <button
                type="button"
                onClick={onBackToDirectory}
                className="px-2.5 py-1.5 rounded-xl bg-[#1C2333] hover:bg-[#273147] border border-slate-700 text-xs font-bold text-white inline-flex items-center gap-1 shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Directory</span>
              </button>
            )}
            <div className="w-9 h-9 rounded-xl bg-[#B9D86A]/15 border border-[#B9D86A]/50 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-[#B9D86A]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold font-pixel text-white truncate">
                Co-op Battles
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                Terravora Gear Dungeons & Abyssal Maw expeditions · 1–4 player scaling
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!wsConnected && (
              <span className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-400/50 text-[10px] font-bold text-amber-200">
                Reconnecting...
              </span>
            )}
            {user ? (
              <div className="flex items-center gap-2">
                <div className="text-right leading-tight">
                  <div className="text-[11px] font-bold text-white truncate max-w-[130px]">
                    {sanitizeDisplayName(state.heroName || user.displayName)}
                  </div>
                  <div className="text-[10px] font-mono-num text-emerald-300">
                    {profileStats ? `${profileStats.raidClears} Clears` : 'Synced'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1B2232] border border-slate-700 hover:border-slate-500 text-[11px] font-bold text-slate-200 inline-flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="px-3 py-1.5 rounded-lg bg-[#1D2536] border border-sky-400/60 hover:bg-sky-500/15 text-[11px] font-extrabold text-sky-200 inline-flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In for Leaderboard</span>
              </button>
            )}
          </div>
        </div>

        {(wsError || fbError) && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/60 px-3 py-2 flex items-center justify-between gap-2 text-xs text-rose-200">
            <span className="truncate">{wsError ?? fbError}</span>
            <button
              type="button"
              onClick={() => {
                setWsError(null);
                setFbError(null);
              }}
              className="p-0.5 text-rose-200 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* VIEW 1: HUB (NOT IN ROOM) */}
        {!room && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 space-y-3">
              {/* Your Hero Role Card */}
              <div className="rounded-2xl bg-[#131722] border border-slate-700 p-3 flex items-start gap-3">
                <div className="w-14 h-14 rounded-xl bg-[#0B0E14] border border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
                  <HeroSprite
                    heroClass={state.heroClass}
                    gender={state.heroGender}
                    ascendedClass={state.ascendedClass}
                    outfitId={state.outfitId}
                    size={52}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <ClassLogo classId={myRole} size={16} />
                    <span className="text-xs font-extrabold font-pixel text-white truncate">
                      {heroLoadout.displayName}
                    </span>
                    <span className={`text-[10px] font-extrabold ${ROLE_TEXT_CLASS[myRole]}`}>
                      {mySynergyProfile.roleTitle}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-400 flex items-center gap-2 flex-wrap">
                    <span>Lv.{state.level}</span>
                    <PowerBadge power={stats.combatPower} iconSize={11} label="Combat Power" />
                    <span>HP {formatCompact(stats.maxHp)}</span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-snug">
                    <span className="text-emerald-300 font-bold">Job:</span>{' '}
                    {mySynergyProfile.teamJob}
                  </p>
                </div>
              </div>

              {/* Create Room */}
              <div className="rounded-2xl bg-[#131722] border border-slate-700 p-3 space-y-2.5">
                <div className="text-xs font-extrabold font-pixel text-amber-200 flex items-center gap-1.5">
                  <Swords className="w-4 h-4" />
                  <span>Select Co-op Encounter</span>
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
                    Terravora Gear Dungeons
                  </div>
                  {gearDungeonBosses.map(renderBossOptionCard)}
                </div>

                {currentBossDef.category === 'gear_dungeon' &&
                  currentBossDef.supportedDifficulties && (
                    <div className="p-2 rounded-xl bg-[#0B0E14] border border-slate-800 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Dungeon Difficulty
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {currentBossDef.supportedDifficulties.map((d) => {
                          const dScale = getCoopDifficultyScaling(currentBossDef, d);
                          const diffUnlocked = isDifficultyUnlockedForBoss(currentBossDef, d);
                          const active = activeDifficulty === d;
                          return (
                            <button
                              key={d}
                              type="button"
                              disabled={!diffUnlocked}
                              onClick={() => diffUnlocked && setSelectedDifficulty(d)}
                              className={`px-2 py-1.5 rounded-lg border text-[10px] font-extrabold transition flex flex-col items-center gap-0.5 ${
                                !diffUnlocked
                                  ? 'bg-[#0E131D] border-slate-800 text-slate-500 opacity-55 cursor-not-allowed'
                                  : active
                                  ? d === 'insane'
                                    ? 'bg-rose-600/30 border-rose-400 text-white'
                                    : d === 'hard'
                                    ? 'bg-fuchsia-600/30 border-fuchsia-400 text-white'
                                    : 'bg-amber-500/25 border-amber-300 text-white'
                                  : 'bg-[#121824] border-slate-700 text-slate-300 hover:border-slate-500'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1">
                                {!diffUnlocked && <Lock className="w-2.5 h-2.5" />}
                                <span>{dScale.label}</span>
                              </span>
                              <span className="text-[9px] font-mono-num text-amber-200 inline-flex items-center gap-0.5">
                                <SwordStaffCrestIcon size={9} />
                                <span>{formatCompact(dScale.recommendedCp)}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                <div className="space-y-1 pt-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-300/90">
                    Abyssal Maw · Nyxor
                  </div>
                  {nyxorBosses.map(renderBossOptionCard)}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isPublicRoom}
                      onChange={(e) => setIsPublicRoom(e.target.checked)}
                      className="rounded border-slate-600 bg-[#0B0E14] accent-[#B9D86A]"
                    />
                    <span>List publicly</span>
                  </label>
                  <button
                    type="button"
                    disabled={
                      !wsConnected ||
                      !(bossAccessMap[selectedBossId]?.unlocked ?? true) ||
                      !isDifficultyUnlockedForBoss(currentBossDef, activeDifficulty)
                    }
                    onClick={() =>
                      sendWs({
                        type: 'room:create',
                        bossId: selectedBossId,
                        difficulty: activeDifficulty,
                        isPublic: isPublicRoom,
                        player: heroLoadout,
                      })
                    }
                    className="px-4 py-2 rounded-xl bg-[#B9D86A] hover:brightness-105 disabled:opacity-50 text-[#0B0E14] text-xs font-extrabold font-pixel"
                  >
                    Create Party
                  </button>
                </div>
              </div>

              {/* Join by Code */}
              <div className="rounded-2xl bg-[#131722] border border-slate-700 p-3 space-y-2">
                <div className="text-xs font-extrabold font-pixel text-sky-200">
                  Join by Room Code
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const code = joinCode.trim().toUpperCase();
                    if (!code) return;
                    sendWs({ type: 'room:join', roomCode: code, player: heroLoadout });
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                    placeholder="ABC123"
                    maxLength={6}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#0B0E14] border border-slate-700 text-sm font-mono-num font-extrabold tracking-widest text-white uppercase placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    disabled={!wsConnected || joinCode.trim().length < 4}
                    className="px-4 py-2 rounded-xl bg-sky-400 hover:brightness-105 disabled:opacity-50 text-[#0B0E14] text-xs font-extrabold font-pixel shrink-0"
                  >
                    Join
                  </button>
                </form>
              </div>
            </div>

            {/* Right column */}
            <div className="lg:col-span-7 rounded-2xl bg-[#131722] border border-slate-700 p-3 flex flex-col min-h-[380px]">
              <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-800 pb-2 mb-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHubTab('rooms')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 ${
                      hubTab === 'rooms'
                        ? 'bg-[#B9D86A]/20 text-[#B9D86A] border border-[#B9D86A]/50'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Open Parties ({publicRooms.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHubTab('leaderboard');
                      if (user) void loadLeaderboard();
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 ${
                      hubTab === 'leaderboard'
                        ? 'bg-amber-400/20 text-amber-200 border border-amber-400/50'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Leaderboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHubTab('synergy')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 ${
                      hubTab === 'synergy'
                        ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/50'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Class Synergies</span>
                  </button>
                </div>
                {hubTab === 'rooms' && (
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'room:list' })}
                    className="p-1.5 rounded-lg bg-[#0B0E14] border border-slate-700 text-slate-300 hover:text-white"
                    title="Refresh parties"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {hubTab === 'rooms' && (
                <div className="space-y-2 flex-1">
                  {publicRooms.length === 0 ? (
                    <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4 gap-2 text-slate-400">
                      <Users className="w-8 h-8 text-slate-600" />
                      <p className="text-xs font-bold text-slate-300">No open parties right now</p>
                      <p className="text-[11px] max-w-sm">
                        Create a party on the left and share the room code or invite link—squadmates join in real time with dynamic 1P–4P scaling.
                      </p>
                    </div>
                  ) : (
                    publicRooms.map((r) => {
                      const boss = COOP_BOSS_MAP[r.bossId];
                      return (
                        <div
                          key={r.code}
                          className="p-2.5 rounded-xl bg-[#0E131D] border border-slate-800 flex items-center justify-between gap-2 flex-wrap"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-extrabold font-mono-num text-[#B9D86A]">
                                {r.code}
                              </span>
                              <span className="text-xs font-bold text-white truncate">
                                {boss?.title ?? boss?.name ?? r.bossId}
                              </span>
                              {boss?.category === 'gear_dungeon' && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[9px] font-extrabold uppercase text-amber-200">
                                  {r.difficulty}
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400">Host: {r.hostName}</span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                              {r.roles.map((role, idx) => (
                                <ClassLogo key={`${r.code}-${idx}`} classId={role} size={15} />
                              ))}
                              <span className="text-[10px] font-mono-num text-slate-400 ml-1">
                                {r.playerCount}/{r.maxPlayers}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              sendWs({ type: 'room:join', roomCode: r.code, player: heroLoadout })
                            }
                            className="px-3 py-1.5 rounded-lg bg-sky-400 hover:brightness-105 text-[#0B0E14] text-xs font-extrabold"
                          >
                            Join
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {hubTab === 'leaderboard' && (
                <div className="space-y-2.5 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {COOP_BOSSES.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setLbBossFilter(b.id)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                          lbBossFilter === b.id
                            ? 'bg-amber-400/20 border-amber-400/60 text-amber-200'
                            : 'bg-[#0E131D] border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {b.nyxorFormCode ? `Nyxor (${b.nyxorFormCode})` : b.title}
                      </button>
                    ))}
                  </div>
                  {!user ? (
                    <div className="py-12 text-center space-y-2">
                      <Trophy className="w-7 h-7 text-amber-400/60 mx-auto" />
                      <p className="text-xs text-slate-300 font-semibold">
                        Sign in to view and submit shared co-op clear times.
                      </p>
                      <button
                        type="button"
                        onClick={handleSignIn}
                        className="px-3 py-1.5 rounded-lg bg-sky-400 text-[#0B0E14] text-xs font-extrabold"
                      >
                        Sign In with Google
                      </button>
                    </div>
                  ) : lbLoading ? (
                    <div className="py-10 text-center text-xs text-slate-400">Loading records...</div>
                  ) : filteredLeaderboard.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      No clears recorded for this encounter yet.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {filteredLeaderboard.map((entry, idx) => (
                        <div
                          key={entry.clearId}
                          className="p-2 rounded-xl bg-[#0E131D] border border-slate-800 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-6 text-center text-xs font-extrabold font-mono-num ${
                                idx === 0
                                  ? 'text-amber-300'
                                  : idx === 1
                                  ? 'text-slate-200'
                                  : idx === 2
                                  ? 'text-orange-300'
                                  : 'text-slate-500'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {entry.leaderName}{' '}
                                <span className="text-[10px] text-slate-400 font-normal">
                                  ({entry.partySize}P · {entry.synergyCount} synergies)
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {entry.partySummary}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="hidden sm:flex items-center gap-0.5">
                              {entry.roles.map((r, i) => (
                                <ClassLogo key={`${entry.clearId}-${i}`} classId={r} size={14} />
                              ))}
                            </div>
                            <span className="text-xs font-extrabold font-mono-num text-[#B9D86A]">
                              {formatSec(entry.clearTimeSec)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {hubTab === 'synergy' && (
                <div className="space-y-3 overflow-y-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(['knight', 'cleric', 'assassin', 'sorcerer'] as CoopRoleId[]).map((id) => {
                      const prof = CLASS_SYNERGY_PROFILES[id];
                      return (
                        <div
                          key={id}
                          className={`p-2.5 rounded-xl bg-[#0E131D] border ${ROLE_BORDER_CLASS[id]} space-y-1`}
                        >
                          <div className="flex items-center gap-1.5">
                            <ClassLogo classId={id} size={17} />
                            <span className={`text-xs font-extrabold font-pixel ${ROLE_TEXT_CLASS[id]}`}>
                              {prof.name}
                            </span>
                            <span className="text-[10px] text-slate-400 font-semibold">
                              · {prof.roleTitle}
                            </span>
                          </div>
                          <p className="text-[10px] text-emerald-200/90 leading-snug">
                            <span className="font-bold">Strength:</span> {prof.strength}
                          </p>
                          <p className="text-[10px] text-rose-200/90 leading-snug">
                            <span className="font-bold">Weakness:</span> {prof.weakness}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-extrabold font-pixel text-amber-200">
                      Team Formation Bonuses
                    </div>
                    {TEAM_SYNERGY_BONUSES.map((b) => (
                      <div
                        key={b.id}
                        className="p-2 rounded-lg bg-[#0E131D] border border-slate-800 flex items-start justify-between gap-2 text-[11px]"
                      >
                        <div>
                          <span className="font-extrabold text-white">{b.name}</span>{' '}
                          <span className="text-slate-400 text-[10px]">({b.requirement})</span>
                          <div className="text-[10px] text-slate-300">{b.summary}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: PARTY LOBBY */}
        {room && room.status === 'lobby' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-8 space-y-3">
              {/* Room Code & Boss Header */}
              <div className="rounded-2xl bg-[#131722] border border-slate-700 p-3 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3 flex-wrap">
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold uppercase">Room Code</div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg font-extrabold font-mono-num tracking-widest text-[#B9D86A]">
                        {room.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyCode(room.code)}
                        className="p-1.5 rounded-lg bg-[#0B0E14] border border-slate-700 text-slate-200 hover:border-[#B9D86A]"
                        title="Copy invite link"
                      >
                        {copiedCode ? (
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="h-8 w-px bg-slate-800" />
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold uppercase">
                      Target Encounter ({room.players.length}P Scaling)
                    </div>
                    {isHost ? (
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        <select
                          value={room.bossId}
                          onChange={(e) => {
                            const nextId = e.target.value as CoopBossId;
                            const nextDef = COOP_BOSS_MAP[nextId] ?? COOP_BOSSES[0];
                            const nextDiff = resolveCoopDifficulty(nextDef, activeDifficulty);
                            const safeDiff = isDifficultyUnlockedForBoss(nextDef, nextDiff)
                              ? nextDiff
                              : 'normal';
                            sendWs({ type: 'room:setBoss', bossId: nextId, difficulty: safeDiff });
                          }}
                          className="px-2 py-1 rounded-lg bg-[#0B0E14] border border-slate-700 text-xs font-bold text-white"
                        >
                          {COOP_BOSSES.map((b) => {
                            const ok = bossAccessMap[b.id]?.unlocked ?? true;
                            return (
                              <option key={b.id} value={b.id} disabled={!ok}>
                                {b.title} {b.nyxorFormCode ? `(${b.nyxorFormCode})` : ''} · Lv.{b.level}
                                {ok ? '' : ' [LOCKED]'}
                              </option>
                            );
                          })}
                        </select>
                        {currentBossDef.category === 'gear_dungeon' &&
                          currentBossDef.supportedDifficulties && (
                            <div className="inline-flex items-center gap-1">
                              {currentBossDef.supportedDifficulties.map((d) => {
                                const diffUnlocked = isDifficultyUnlockedForBoss(currentBossDef, d);
                                const isSel = activeDifficulty === d;
                                return (
                                  <button
                                    key={d}
                                    type="button"
                                    disabled={!diffUnlocked}
                                    onClick={() =>
                                      sendWs({ type: 'room:setDifficulty', difficulty: d })
                                    }
                                    className={`px-2 py-1 rounded-lg border text-[10px] font-extrabold capitalize transition ${
                                      !diffUnlocked
                                        ? 'bg-[#0B0E14] border-slate-800 text-slate-600 cursor-not-allowed'
                                        : isSel
                                        ? d === 'insane'
                                          ? 'bg-rose-600 border-rose-300 text-white'
                                          : d === 'hard'
                                          ? 'bg-fuchsia-600 border-fuchsia-300 text-white'
                                          : 'bg-amber-400 border-amber-200 text-[#0B0E14]'
                                        : 'bg-[#0B0E14] border-slate-700 text-slate-300 hover:border-slate-500'
                                    }`}
                                  >
                                    {d}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                      </div>
                    ) : (
                      <div className="text-xs font-extrabold text-white">
                        {currentBossDef.title}
                        {currentBossDef.category === 'gear_dungeon'
                          ? ` (${activeDiffScale.label})`
                          : ''}{' '}
                        · {currentBossDef.name} (Lv.{activeDiffScale.level})
                      </div>
                    )}
                    <div className="text-[10px] text-slate-400 font-mono-num">
                      {currentBossDef.waves.length} Waves · Boss HP{' '}
                      {formatCompact(getScaledBossHp(currentBossDef, room.players.length, activeDifficulty))} · ATK{' '}
                      {formatCompact(getScaledBossAtk(currentBossDef, room.players.length, activeDifficulty))} · Loot ×
                      {(partyMult.loot * activeDiffScale.lootMult).toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'room:leave' })}
                    className="px-3 py-2 rounded-xl bg-[#1C2230] border border-slate-700 hover:border-rose-400 text-xs font-bold text-slate-200"
                  >
                    Leave
                  </button>
                  {isHost ? (
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'room:start' })}
                      className="px-4 py-2 rounded-xl bg-[#B9D86A] hover:brightness-105 text-[#0B0E14] text-xs font-extrabold font-pixel inline-flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Start ({room.players.length}/4)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'room:ready', ready: !me?.ready })}
                      className={`px-4 py-2 rounded-xl text-xs font-extrabold font-pixel ${
                        me?.ready
                          ? 'bg-emerald-400 text-[#0B0E14]'
                          : 'bg-amber-400 text-[#0B0E14]'
                      }`}
                    >
                      {me?.ready ? 'Ready!' : 'Ready Up'}
                    </button>
                  )}
                </div>
              </div>

              {/* 4 Party Slots */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[0, 1, 2, 3].map((slotIdx) => {
                  const p = room.players[slotIdx];
                  if (!p) {
                    return (
                      <div
                        key={slotIdx}
                        className="min-h-[96px] rounded-2xl border-2 border-dashed border-slate-800 bg-[#0E131D]/60 flex flex-col items-center justify-center text-slate-500 text-xs gap-1"
                      >
                        <Users className="w-5 h-5 opacity-60" />
                        <span className="font-semibold">Open Slot {slotIdx + 1}</span>
                        <span className="text-[10px]">Share code {room.code} to invite</span>
                      </div>
                    );
                  }
                  const prof = CLASS_SYNERGY_PROFILES[p.role];
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl bg-[#131722] border-2 ${ROLE_BORDER_CLASS[p.role]} p-3 flex items-center gap-3`}
                    >
                      <div className="w-14 h-14 rounded-xl bg-[#0B0E14] border border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
                        <HeroSprite
                          heroClass={p.heroClass}
                          gender={p.heroGender}
                          ascendedClass={p.ascendedClass}
                          outfitId={p.outfitId}
                          size={52}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                          <span className="text-xs font-extrabold font-pixel text-white truncate">
                            {p.displayName}
                          </span>
                          {p.id === clientId && (
                            <span className="text-[9px] font-bold text-[#B9D86A]">(You)</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <ClassLogo classId={p.role} size={14} />
                          <span className={`text-[11px] font-bold ${ROLE_TEXT_CLASS[p.role]}`}>
                            {prof.name}
                          </span>
                          <span className="text-[10px] text-slate-400">· {prof.shortTag}</span>
                        </div>
                        <div className="text-[10px] font-mono-num text-slate-400 mt-0.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            <span>Lv.{p.level}</span>
                            <PowerBadge power={p.combatPower} iconSize={10} label="Power" />
                          </span>
                          <span
                            className={`font-extrabold ${
                              p.isHost || p.ready ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {p.isHost ? 'HOST' : p.ready ? 'READY' : 'WAITING'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active Team Synergies */}
              <div className="rounded-2xl bg-[#131722] border border-slate-700 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold font-pixel text-emerald-200 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>Active Team Synergies ({room.activeSynergies.length}/5)</span>
                  </span>
                </div>
                {room.activeSynergies.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {room.activeSynergies.map((b) => (
                      <div
                        key={b.id}
                        className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-400/40 text-[10px]"
                      >
                        <div className="font-extrabold text-emerald-200">{b.name}</div>
                        <div className="text-slate-300">{b.summary}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    Solo clears are challenging but possible — pair classes for team synergies and up to ×1.35 Co-op Loot!
                  </p>
                )}
                {missingTips.length > 0 && (
                  <div className="pt-1 border-t border-slate-800 space-y-0.5">
                    {missingTips.slice(0, 3).map((tip) => (
                      <div key={tip} className="text-[10px] text-amber-200/85">
                        • {tip}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right column: Party Chat */}
            <div className="lg:col-span-4 rounded-2xl bg-[#131722] border border-slate-700 p-3 flex flex-col h-[360px] lg:h-auto lg:min-h-[420px]">
              <div className="text-xs font-extrabold font-pixel text-slate-200 flex items-center gap-1.5 pb-2 border-b border-slate-800">
                <MessageSquare className="w-3.5 h-3.5 text-sky-300" />
                <span>Party Chat</span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1.5 text-xs">
                {room.chat.length === 0 ? (
                  <div className="text-[11px] text-slate-500 text-center py-8">
                    Coordinate roles and stun-break ultimates with your squad.
                  </div>
                ) : (
                  room.chat.map((m) => (
                    <div key={m.id} className="leading-snug break-words">
                      <span className={`font-extrabold ${ROLE_TEXT_CLASS[m.role]}`}>
                        {m.senderName}:
                      </span>{' '}
                      <span className="text-slate-200">{m.text}</span>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>
              <form onSubmit={handleSendChat} className="flex items-center gap-1.5 pt-2 border-t border-slate-800">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value.slice(0, 180))}
                  placeholder="Say something..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="p-2 rounded-lg bg-sky-400 text-[#0B0E14] hover:brightness-105 shrink-0"
                  aria-label="Send message"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* VIEW 3: LIVE GRAPHICAL CO-OP BATTLE ARENA */}
        {room && room.status !== 'lobby' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-8 space-y-3">
              {/* REAL TERRAIN GRAPHICAL STAGE (PixelBattleScenery + Party + Enemy Waves) */}
              <div className="relative rounded-2xl border-2 border-slate-700 bg-[#0B0E14] overflow-hidden min-h-[295px] sm:min-h-[340px] flex flex-col justify-between p-2.5 sm:p-3">
                <PixelBattleScenery
                  theme={currentBossDef.sceneTheme}
                  chaosRiftOverlay={currentBossDef.chaosRiftOverlay}
                />

                {/* Top Overlay HUD */}
                <div className="relative z-20 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-[#0B0E14]/90 border border-[#B9D86A]/60 text-[10px] font-extrabold font-pixel text-[#B9D86A]">
                      WAVE {room.waveIndex + 1}/{room.totalWaves}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#0B0E14]/85 border border-slate-700 text-[10px] font-bold text-slate-200 truncate max-w-[190px]">
                      {room.waveLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#0B0E14]/85 border border-sky-400/40 text-[10px] font-mono-num font-bold text-sky-200">
                      {room.players.length}P Scaling
                    </span>
                    {room.enraged && (
                      <span className="px-2 py-0.5 rounded-md bg-rose-950/90 border border-rose-400 text-[10px] font-extrabold text-rose-200">
                        ENRAGED
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[10px] font-mono-num">
                    <span className="px-2 py-0.5 rounded-md bg-[#0B0E14]/85 border border-slate-700 text-slate-200">
                      {formatSec(room.elapsedSec)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md bg-[#0B0E14]/85 border font-bold ${
                        room.enrageRemainingSec <= 30
                          ? 'border-rose-400 text-rose-300'
                          : 'border-slate-700 text-slate-300'
                      }`}
                    >
                      Enrage {room.enrageRemainingSec}s
                    </span>
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'room:leave' })}
                      className="px-2 py-0.5 rounded-md bg-[#1C2230]/95 border border-slate-600 text-slate-200 hover:text-white font-bold"
                    >
                      Leave
                    </button>
                  </div>
                </div>

                {/* NYXOR INSTA-KILL STUN CHECK CRITICAL ALERT */}
                {room.stunCheck?.active && room.status === 'active' && (
                  <div className="relative z-30 mx-auto mt-1.5 w-full max-w-lg rounded-xl border-2 border-rose-500 bg-[#220612]/95 px-3 py-2 shadow-xl">
                    <div className="flex items-center justify-between gap-2 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider">
                      <span className="text-rose-200 font-pixel animate-pulse">
                        ⚠ CRITICAL ALERT: {room.stunCheck.title}
                      </span>
                      <span className="font-mono-num text-amber-300">
                        {room.stunCheck.remainingSec.toFixed(1)}s TO INSTA-KILL
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-rose-100/90 font-semibold">
                      Fill Stun Bar with Attacks, Skills, Ultimates & Brace/Taunt before timer expires!
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex justify-between text-[9px] font-mono-num text-fuchsia-200 font-bold mb-0.5">
                          <span>STUN CHECK BAR</span>
                          <span>
                            {Math.min(
                              100,
                              Math.round((room.stunCheck.stunProgress / Math.max(1, room.stunCheck.maxStun)) * 100)
                            )}
                            %
                          </span>
                        </div>
                        <div className="h-2 rounded-xs bg-[#0B0E14] border border-fuchsia-400/70 p-[1px] overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-400 to-fuchsia-400 transition-all duration-100"
                            style={{
                              width: `${Math.min(
                                100,
                                (room.stunCheck.stunProgress / Math.max(1, room.stunCheck.maxStun)) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[9px] font-mono-num text-rose-200 font-bold mb-0.5">
                          <span>ERASURE TIMER</span>
                          <span>{room.stunCheck.remainingSec.toFixed(1)}s</span>
                        </div>
                        <div className="h-2 rounded-xs bg-[#0B0E14] border border-rose-500/80 p-[1px] overflow-hidden">
                          <div
                            className="h-full bg-rose-500 transition-all duration-100"
                            style={{
                              width: `${Math.max(
                                0,
                                Math.min(100, (room.stunCheck.remainingSec / Math.max(0.1, room.stunCheck.maxSec)) * 100)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Pixel Skill VFX Overlay */}
                {activeVfx && (
                  <SkillBattleVfx
                    vfx={activeVfx}
                    heroAnchor={{ x: 22, y: 74 }}
                    enemyAnchor={{ x: 76, y: 66 }}
                  />
                )}

                {/* BATTLE STAGE: HERO PARTY (LEFT) vs ENEMY WAVE (RIGHT) */}
                <div className="relative z-10 flex items-end justify-between gap-2 pt-3 pb-1 mt-auto">
                  {/* Left Party Formation */}
                  <div className="grid grid-cols-2 gap-x-2 gap-y-2 items-end max-w-[46%]">
                    {room.players.map((p) => {
                      const isMe = p.id === clientId;
                      const recentOut = room.fxBursts.find(
                        (b) => b.sourceType === 'player' && b.sourceId === p.id && nowTs - b.ts < 420
                      );
                      const recentIn = room.fxBursts.filter(
                        (b) => b.targetType === 'player' && b.targetId === p.id && nowTs - b.ts < 900
                      );
                      const latestHit = recentIn.find((b) => b.kind === 'boss_hit' || b.kind === 'insta_kill');
                      const canRevive = Boolean(
                        me && me.alive && me.role === 'cleric' && me.reviveCdSec <= 0 && !p.alive
                      );
                      const hpPct = (p.hp / Math.max(1, p.maxHp)) * 100;
                      const shPct = p.shieldCap > 0 ? (p.shield / p.shieldCap) * 100 : 0;

                      return (
                        <div key={p.id} className="relative flex flex-col items-center">
                          {/* Floating Player Damage/Heal Popups */}
                          <div className="absolute -top-6 left-1/2 -translate-x-1/2 pointer-events-none z-30 flex flex-col items-center">
                            {recentIn.slice(-2).map((fx) => (
                              <span
                                key={fx.id}
                                className={`animate-damage-pop pixel-dmg-text font-pixel text-[11px] font-extrabold whitespace-nowrap ${
                                  fx.kind === 'heal'
                                    ? 'text-emerald-300'
                                    : fx.kind === 'shield'
                                    ? 'text-amber-300'
                                    : 'text-rose-400'
                                }`}
                              >
                                {fx.text}
                              </span>
                            ))}
                          </div>

                          {latestHit && nowTs - latestHit.ts < 350 && (
                            <div className="absolute inset-0 m-auto flex items-center justify-center pointer-events-none z-25">
                              <PixelSlashArc color="#FB7185" size={62} mirror />
                            </div>
                          )}

                          <div
                            className={`relative rounded-xl p-0.5 ${
                              isMe ? 'ring-2 ring-[#B9D86A]/80 bg-[#0B0E14]/35' : ''
                            } ${!p.alive ? 'opacity-50 grayscale' : ''}`}
                          >
                            {p.alive ? (
                              <HeroSprite
                                heroClass={p.heroClass}
                                gender={p.heroGender}
                                ascendedClass={p.ascendedClass}
                                outfitId={p.outfitId}
                                action={
                                  latestHit && nowTs - latestHit.ts < 320
                                    ? 'hit'
                                    : recentOut
                                    ? 'attack'
                                    : 'idle'
                                }
                                skillGlowColor={recentOut?.color ?? null}
                                size={room.players.length <= 2 ? 78 : 64}
                              />
                            ) : (
                              <div className="w-16 h-16 flex flex-col items-center justify-center bg-[#0B0E14]/80 rounded-xl border border-rose-500/50">
                                <Skull className="w-6 h-6 text-rose-400" />
                                {canRevive && (
                                  <button
                                    type="button"
                                    onClick={() => sendWs({ type: 'combat:revive', targetPlayerId: p.id })}
                                    className="mt-1 px-1.5 py-0.5 rounded bg-emerald-400 text-[#0B0E14] text-[9px] font-extrabold"
                                  >
                                    Revive
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Compact Terrain Unit Bar */}
                          <div className="w-20 sm:w-24 mt-0.5 bg-[#0B0E14]/85 rounded-md px-1 py-0.5 border border-slate-800">
                            <div className="flex items-center justify-between text-[8px] font-bold text-white truncate">
                              <span className={`truncate ${ROLE_TEXT_CLASS[p.role]}`}>
                                {p.displayName}
                              </span>
                              {p.guardSec > 0 && <span className="text-sky-300 ml-0.5">🛡</span>}
                            </div>
                            <div className="h-1.5 rounded-xs bg-[#080B10] overflow-hidden mt-0.5">
                              <div
                                className="h-full bg-emerald-400 transition-all duration-150"
                                style={{ width: `${Math.max(0, Math.min(100, hpPct))}%` }}
                              />
                            </div>
                            {p.shieldCap > 0 && p.shield > 0 && (
                              <div className="h-1 rounded-xs bg-[#080B10] overflow-hidden mt-0.5">
                                <div
                                  className="h-full bg-amber-300 transition-all duration-150"
                                  style={{ width: `${Math.max(0, Math.min(100, shPct))}%` }}
                                />
                              </div>
                            )}
                            <div className="h-1 rounded-xs bg-[#080B10] overflow-hidden mt-0.5">
                              <div
                                className="h-full bg-yellow-300 transition-all duration-150"
                                style={{ width: `${Math.max(0, Math.min(100, p.lightGauge))}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Right Enemy Wave Formation */}
                  <div className="flex flex-wrap items-end justify-end gap-2 sm:gap-3 max-w-[52%]">
                    {aliveEnemies.map((enemy) => {
                      const isFocused = me?.focusedEnemyUid === enemy.uid;
                      const hpPct = (enemy.hp / Math.max(1, enemy.maxHp)) * 100;
                      const shieldPct =
                        enemy.maxShield > 0 ? (enemy.shield / Math.max(1, enemy.maxShield)) * 100 : 0;
                      const armorPct =
                        enemy.maxArmor > 0 ? (enemy.armor / Math.max(1, enemy.maxArmor)) * 100 : 0;
                      const recentEnemyPopups = room.fxBursts.filter(
                        (b) => b.targetType === 'enemy' && b.targetId === enemy.uid && nowTs - b.ts < 850
                      );
                      const hitRecently = recentEnemyPopups.some((b) => nowTs - b.ts < 350);
                      const spriteSize =
                        aliveEnemies.length === 1
                          ? enemy.isBossUnit
                            ? 124
                            : 96
                          : enemy.isBossUnit
                          ? 96
                          : 70;

                      return (
                        <button
                          key={enemy.uid}
                          type="button"
                          onClick={() => sendWs({ type: 'combat:target', enemyUid: enemy.uid })}
                          title={`Click to target ${enemy.name}`}
                          className={`relative flex flex-col items-center focus-visible:outline-none transition-transform ${
                            isFocused ? 'scale-[1.04]' : 'opacity-90 hover:opacity-100'
                          }`}
                        >
                          {/* Floating Enemy Popups */}
                          <div className="absolute -top-6 left-1/2 -translate-x-1/2 pointer-events-none z-30 flex flex-col items-center">
                            {recentEnemyPopups.slice(-2).map((fx) => (
                              <span
                                key={fx.id}
                                className={`animate-damage-pop pixel-dmg-text font-pixel font-extrabold whitespace-nowrap ${
                                  fx.kind === 'stagger' || fx.kind === 'stun_break'
                                    ? 'text-amber-200 text-sm sm:text-base'
                                    : fx.kind === 'crit'
                                    ? 'text-amber-300 text-xs sm:text-sm'
                                    : 'text-white text-xs'
                                }`}
                              >
                                {fx.text}
                              </span>
                            ))}
                          </div>

                          {/* Target Reticle */}
                          {isFocused && aliveEnemies.length > 1 && (
                            <span className="absolute -top-2 right-0 z-25 text-amber-300 pointer-events-none">
                              <Crosshair className="w-4 h-4" />
                            </span>
                          )}

                          {/* Slash VFX on Enemy Hit */}
                          {hitRecently && !activeVfx && (
                            <div className="absolute inset-0 m-auto flex items-center justify-center pointer-events-none z-25">
                              <PixelSlashArc
                                color={recentEnemyPopups[recentEnemyPopups.length - 1]?.color ?? '#FBBF24'}
                                size={Math.round(spriteSize * 0.85)}
                              />
                            </div>
                          )}

                          {/* Tier + Stagger Badges */}
                          <div className="mb-0.5 flex items-center justify-center gap-1 flex-wrap">
                            <EnemyTierTag tier={enemy.tier as EnemyTier} compact />
                            {enemy.staggeredSec > 0 && (
                              <span className="px-1 py-0.5 rounded bg-amber-500/25 border border-amber-300 text-[8px] font-extrabold text-amber-200">
                                STAGGERED
                              </span>
                            )}
                          </div>

                          <MonsterSprite
                            biome={currentBossDef.biome}
                            isBoss={enemy.isBossUnit || enemy.tier !== 'regular'}
                            tier={enemy.tier as EnemyTier}
                            archetype={enemy.archetype as EnemyArchetype}
                            element={enemy.element as SkillElement | 'Chaos'}
                            isHit={hitRecently}
                            hitColor={hitRecently ? '#FBBF24' : null}
                            attackPhase={enemy.telegraph ? 'windup' : 'idle'}
                            size={spriteSize}
                          />

                          {/* Enemy Bars + Telegraph */}
                          <div className="w-28 sm:w-36 mt-0.5 bg-[#0B0E14]/90 rounded-lg px-1.5 py-1 border border-slate-700/80 text-left">
                            <div className="flex items-center justify-between gap-1 text-[9px] font-bold text-white">
                              <span className="truncate">{enemy.name}</span>
                              <span className="font-mono-num text-rose-300 shrink-0">
                                {formatCompact(enemy.hp)}
                              </span>
                            </div>

                            {enemy.shield > 0 && (
                              <div className="h-1.5 rounded-xs bg-[#080B10] border border-cyan-500/60 overflow-hidden mt-0.5">
                                <div
                                  className="h-full bg-cyan-400 transition-all duration-150"
                                  style={{ width: `${shieldPct}%` }}
                                />
                              </div>
                            )}
                            {enemy.armor > 0 && (
                              <div className="h-1.5 rounded-xs bg-[#080B10] border border-slate-400/60 overflow-hidden mt-0.5">
                                <div
                                  className="h-full bg-slate-300 transition-all duration-150"
                                  style={{ width: `${armorPct}%` }}
                                />
                              </div>
                            )}
                            <div
                              className={`h-2 rounded-xs bg-[#080B10] border overflow-hidden mt-0.5 ${
                                isFocused ? 'border-amber-400' : 'border-slate-700'
                              }`}
                            >
                              <div
                                className="h-full bg-gradient-to-r from-rose-600 to-orange-400 transition-all duration-150"
                                style={{ width: `${Math.max(0, Math.min(100, hpPct))}%` }}
                              />
                            </div>
                            <div className="h-1 rounded-xs bg-[#080B10] overflow-hidden mt-0.5">
                              <div
                                className="h-full bg-amber-400 transition-all duration-150"
                                style={{
                                  width: `${Math.max(
                                    0,
                                    Math.min(100, (enemy.stagger / Math.max(1, enemy.maxStagger)) * 100)
                                  )}%`,
                                }}
                              />
                            </div>
                            {enemy.telegraph && (
                              <div className="mt-1 text-[8px] font-mono-num font-extrabold text-rose-300 truncate">
                                ⚠ {enemy.telegraph.label} ({enemy.telegraph.remainingSec.toFixed(1)}s)
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Action Bar */}
              {me && room.status === 'active' && (
                <div className="rounded-2xl bg-[#131722] border border-slate-700 p-3 space-y-2.5">
                  <div className="grid grid-cols-4 gap-2">
                    {[0, 1, 2, 3].map((idx) => {
                      const skId = me.skillIds[idx];
                      const sk = SKILLS.find((s) => s.id === skId);
                      const spec = COOP_SKILL_MAP[skId];
                      const cd = me.skillCds[idx] ?? 0;
                      const isUlt = idx === 3;
                      const isPureShield =
                        spec &&
                        spec.hits === 0 &&
                        (spec.shieldPercent ?? 0) > 0 &&
                        (spec.healPercent ?? 0) === 0;
                      const shieldLocked = Boolean(
                        isPureShield &&
                          (me.shieldCap <= 0 ||
                            me.shield >= Math.round(me.shieldCap * COOP_SHIELD_LOCK_RATIO))
                      );
                      const ultLocked = isUlt && me.lightGauge < 100;
                      const disabled = !me.alive || cd > 0 || shieldLocked || ultLocked;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={disabled}
                          onClick={() => sendWs({ type: 'combat:cast', skillIndex: idx })}
                          className={`relative p-2 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition ${
                            disabled
                              ? 'bg-[#0C1018] border-slate-800 opacity-65 cursor-not-allowed'
                              : isUlt
                              ? 'bg-amber-500/15 border-amber-300 hover:bg-amber-500/25'
                              : 'bg-[#192030] border-slate-600 hover:border-[#B9D86A]'
                          }`}
                        >
                          {sk && (
                            <SkillEmblem
                              skill={sk}
                              size={36}
                              level={state.skillLevels?.[sk.id] ?? 1}
                              rarity={state.skillRarities?.[sk.id] ?? 'common'}
                              stars={state.skillStars?.[sk.id] ?? 0}
                            />
                          )}
                          <span className="text-[9px] sm:text-[10px] font-bold text-white truncate max-w-full">
                            {spec?.name ?? sk?.name ?? 'Skill'}
                          </span>
                          <span className="text-[9px] font-mono-num text-slate-400">
                            {cd > 0
                              ? `${cd.toFixed(1)}s`
                              : shieldLocked
                              ? 'CAP'
                              : ultLocked
                              ? `${me.lightGauge}%`
                              : isUlt
                              ? 'READY!'
                              : sk
                              ? `${getSkillCooldownSec(sk)}s`
                              : 'Ready'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Tactical Role Actions */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      disabled={!me.alive || me.guardCdSec > 0}
                      onClick={() => sendWs({ type: 'combat:guard' })}
                      className="flex-1 min-w-[110px] py-2 px-3 rounded-xl bg-[#1A2334] border border-sky-400/50 hover:bg-sky-500/15 disabled:opacity-50 text-xs font-extrabold text-sky-200 inline-flex items-center justify-center gap-1.5"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>
                        {me.guardCdSec > 0 ? `Brace (${me.guardCdSec.toFixed(1)}s)` : 'Brace (-50%)'}
                      </span>
                    </button>
                    {(me.role === 'knight' || me.role === 'swordsman') && (
                      <button
                        type="button"
                        disabled={!me.alive || me.tauntCdSec > 0}
                        onClick={() => sendWs({ type: 'combat:taunt' })}
                        className="flex-1 min-w-[120px] py-2 px-3 rounded-xl bg-amber-500/15 border border-amber-400/60 hover:bg-amber-500/25 disabled:opacity-50 text-xs font-extrabold text-amber-200 inline-flex items-center justify-center gap-1.5"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>
                          {me.tauntCdSec > 0
                            ? `Taunt (${me.tauntCdSec.toFixed(1)}s)`
                            : 'Taunt & Intercept'}
                        </span>
                      </button>
                    )}
                    {me.role === 'cleric' && downedAllies.length > 0 && (
                      <button
                        type="button"
                        disabled={!me.alive || me.reviveCdSec > 0}
                        onClick={() =>
                          sendWs({ type: 'combat:revive', targetPlayerId: downedAllies[0].id })
                        }
                        className="flex-1 min-w-[120px] py-2 px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/60 hover:bg-emerald-500/30 disabled:opacity-50 text-xs font-extrabold text-emerald-200 inline-flex items-center justify-center gap-1.5"
                      >
                        <HeartPulse className="w-3.5 h-3.5" />
                        <span>
                          {me.reviveCdSec > 0
                            ? `Revive (${me.reviveCdSec.toFixed(0)}s)`
                            : `Revive ${downedAllies[0].displayName}`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Victory / Defeat Summary Card */}
              {(room.status === 'victory' || room.status === 'defeat') && (
                <div
                  className={`rounded-2xl border-2 p-4 space-y-3 ${
                    room.status === 'victory'
                      ? 'bg-emerald-950/35 border-[#B9D86A]'
                      : 'bg-rose-950/35 border-rose-500'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="text-base font-extrabold font-pixel text-white">
                        {room.status === 'victory' ? 'Expedition Cleared!' : 'Party Defeated'}
                      </h3>
                      <p className="text-xs text-slate-300 font-mono-num">
                        {currentBossDef.title}
                        {currentBossDef.category === 'gear_dungeon'
                          ? ` (${activeDiffScale.label})`
                          : ''}{' '}
                        · Time {formatSec(room.elapsedSec)} · {room.players.length}P Loot ×
                        {(partyMult.loot * activeDiffScale.lootMult).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {room.status === 'victory' && room.clearId && (
                        <>
                          <button
                            type="button"
                            disabled={claimedClearIds.includes(room.clearId)}
                            onClick={() => onClaimRewards(room.clearId!, scaledVictoryRewards)}
                            className="px-3.5 py-2 rounded-xl bg-[#B9D86A] disabled:bg-slate-700 disabled:text-slate-300 text-[#0B0E14] text-xs font-extrabold"
                          >
                            {claimedClearIds.includes(room.clearId)
                              ? 'Rewards Claimed'
                              : 'Claim Rewards'}
                          </button>
                          {user && (
                            <button
                              type="button"
                              disabled={
                                submittingClear || submittedClearIds.includes(room.clearId)
                              }
                              onClick={() => void handleRecordClear()}
                              className="px-3 py-2 rounded-xl bg-amber-400 disabled:bg-slate-700 disabled:text-slate-300 text-[#0B0E14] text-xs font-extrabold inline-flex items-center gap-1"
                            >
                              <Trophy className="w-3.5 h-3.5" />
                              <span>
                                {submittedClearIds.includes(room.clearId)
                                  ? 'Recorded'
                                  : submittingClear
                                  ? 'Saving...'
                                  : 'Record Clear'}
                              </span>
                            </button>
                          )}
                        </>
                      )}
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'room:returnLobby' })}
                          className="px-3 py-2 rounded-xl bg-sky-400 text-[#0B0E14] text-xs font-extrabold"
                        >
                          Back to Lobby
                        </button>
                      )}
                    </div>
                  </div>

                  {room.status === 'victory' && (
                    <div className="flex items-center gap-3 flex-wrap text-xs font-mono-num text-amber-200 bg-[#0B0E14]/60 rounded-xl px-3 py-2">
                      <span className="inline-flex items-center gap-1">
                        <ResourceSprite kind="gold" size={14} />+{formatCompact(scaledVictoryRewards.gold)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ResourceSprite kind="skillEssence" size={14} />+{scaledVictoryRewards.skillEssence}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ResourceSprite kind="starShards" size={14} />+{scaledVictoryRewards.starShards}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ResourceSprite kind="astralOre" size={14} />+{scaledVictoryRewards.astralOre}
                      </span>
                      {(scaledVictoryRewards.lockstones ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 text-sky-200">
                          <ResourceSprite kind="lockstone" size={14} />+{scaledVictoryRewards.lockstones}
                        </span>
                      )}
                      {scaledVictoryRewards.gearDungeonId && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] font-bold text-amber-200">
                          +Dungeon Gear Drop
                        </span>
                      )}
                      {(scaledVictoryRewards.abyssalPrisms ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 text-fuchsia-200">
                          +{scaledVictoryRewards.abyssalPrisms} Abyssal Prisms
                        </span>
                      )}
                      {(scaledVictoryRewards.gemDrops ?? 0) > 0 && (
                        <span className="px-2 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/50 text-[10px] font-bold text-fuchsia-200">
                          +{scaledVictoryRewards.gemDrops} Weapon Gem{(scaledVictoryRewards.gemDrops ?? 0) > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-mono-num">
                    {room.players.map((p) => (
                      <div
                        key={p.id}
                        className="p-2 rounded-lg bg-[#0B0E14]/70 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <span className="font-bold text-white truncate">
                          {p.displayName} ({CLASS_SYNERGY_PROFILES[p.role].name})
                        </span>
                        <span className="text-slate-300 shrink-0">
                          {formatCompact(p.stats.damageDealt)} DMG · {formatCompact(p.stats.healingDone)} HEAL · {formatCompact(p.stats.damageBlocked)} BLK
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right column: Combat Feed & Chat */}
            <div className="lg:col-span-4 rounded-2xl bg-[#131722] border border-slate-700 p-3 flex flex-col h-[340px] lg:h-[520px]">
              <div className="flex items-center gap-1.5 pb-2 border-b border-slate-800">
                <button
                  type="button"
                  onClick={() => setSideTab('log')}
                  className={`flex-1 py-1 rounded-lg text-xs font-extrabold ${
                    sideTab === 'log'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Combat Log
                </button>
                <button
                  type="button"
                  onClick={() => setSideTab('chat')}
                  className={`flex-1 py-1 rounded-lg text-xs font-extrabold ${
                    sideTab === 'chat'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Chat ({room.chat.length})
                </button>
              </div>

              {sideTab === 'log' ? (
                <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1 text-[11px]">
                  {room.recentEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`leading-snug ${
                        ev.kind === 'synergy'
                          ? 'text-amber-300 font-bold'
                          : ev.kind === 'heal'
                          ? 'text-emerald-300'
                          : ev.kind === 'shield'
                          ? 'text-sky-300'
                          : ev.kind === 'boss'
                          ? 'text-rose-300'
                          : ev.kind === 'status'
                          ? 'text-orange-300'
                          : ev.kind === 'system'
                          ? 'text-[#B9D86A] font-semibold'
                          : 'text-slate-300'
                      }`}
                    >
                      {ev.text}
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1.5 text-xs">
                    {room.chat.map((m) => (
                      <div key={m.id} className="leading-snug break-words">
                        <span className={`font-extrabold ${ROLE_TEXT_CLASS[m.role]}`}>
                          {m.senderName}:
                        </span>{' '}
                        <span className="text-slate-200">{m.text}</span>
                      </div>
                    ))}
                    <div ref={chatEndRef} />
                  </div>
                  <form
                    onSubmit={handleSendChat}
                    className="flex items-center gap-1.5 pt-2 border-t border-slate-800"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value.slice(0, 180))}
                      placeholder="Message party..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
                    />
                    <button
                      type="submit"
                      className="p-2 rounded-lg bg-sky-400 text-[#0B0E14] shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
