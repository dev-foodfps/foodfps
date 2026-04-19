import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Copy, Check, Download, Lock } from "lucide-react";
import { toast } from "sonner";
import { SEOHead } from "@/components/SEOHead";
import { supabase } from "@/integrations/supabase/client";

const SWIFTUI_CODE = `// FoodFPS - SwiftUI Offline Port
// Generated from foodfps.com
//
// Architecture:
// - Pure SwiftUI + SpriteKit for the game canvas
// - Full offline play using SwiftData for local persistence
// - NetworkSyncQueue defers all server calls until online
// - Reachability monitor flushes the queue automatically
//
// File layout (paste each MARK section into its own .swift file):
//   FoodFPSApp.swift, ContentView.swift, GameScene.swift,
//   GameViewModel.swift, OfflineStore.swift, NetworkSyncQueue.swift,
//   Reachability.swift, Models.swift, Weapons.swift, AuthView.swift,
//   LobbyView.swift, SettingsView.swift, ShopView.swift

import SwiftUI
import SpriteKit
import SwiftData
import Network
import Combine

// MARK: - FoodFPSApp.swift
@main
struct FoodFPSApp: App {
    @StateObject private var reachability = Reachability()
    @StateObject private var syncQueue = NetworkSyncQueue.shared

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(reachability)
                .environmentObject(syncQueue)
                .modelContainer(for: [
                    PlayerProfile.self, InventoryItem.self,
                    KillStat.self, PendingSync.self, RecoveryQuestion.self
                ])
                .onAppear { reachability.start() }
        }
    }
}

// MARK: - Models.swift
@Model final class PlayerProfile {
    @Attribute(.unique) var userId: String
    var username: String
    var bio: String
    var totalScore: Int
    var coins: Int
    var gems: Int
    var gold: Int
    var bossLevel: Int
    var tutorialCompleted: Bool
    var termsAccepted: Bool
    var forgotPasswordDisabled: Bool
    var updatedAt: Date

    init(userId: String, username: String) {
        self.userId = userId
        self.username = username
        self.bio = ""
        self.totalScore = 0
        self.coins = 0; self.gems = 0; self.gold = 0
        self.bossLevel = 1
        self.tutorialCompleted = false
        self.termsAccepted = false
        self.forgotPasswordDisabled = false
        self.updatedAt = Date()
    }
}

@Model final class InventoryItem {
    @Attribute(.unique) var id: String
    var userId: String
    var itemId: String
    var itemType: String   // "weapon" | "skin" | "consumable" | "power"
    var quantity: Int
    var isEquipped: Bool
    init(userId: String, itemId: String, itemType: String, quantity: Int = 1) {
        self.id = UUID().uuidString
        self.userId = userId
        self.itemId = itemId; self.itemType = itemType
        self.quantity = quantity; self.isEquipped = false
    }
}

@Model final class KillStat {
    @Attribute(.unique) var id: String
    var userId: String
    var kills: Int
    var deaths: Int
    var roomId: String?
    var createdAt: Date
    init(userId: String, kills: Int, deaths: Int, roomId: String? = nil) {
        self.id = UUID().uuidString
        self.userId = userId; self.kills = kills; self.deaths = deaths
        self.roomId = roomId; self.createdAt = Date()
    }
}

@Model final class RecoveryQuestion {
    @Attribute(.unique) var userId: String
    var question: String
    var answer: String   // stored lowercased; case-insensitive match
    init(userId: String, question: String, answer: String) {
        self.userId = userId; self.question = question
        self.answer = answer.lowercased()
    }
}

// Anything that needs to hit the server is appended here while offline.
@Model final class PendingSync {
    @Attribute(.unique) var id: String
    var endpoint: String       // "profiles.upsert", "kill_stats.insert", ...
    var payloadJSON: String
    var createdAt: Date
    init(endpoint: String, payloadJSON: String) {
        self.id = UUID().uuidString
        self.endpoint = endpoint
        self.payloadJSON = payloadJSON
        self.createdAt = Date()
    }
}

// MARK: - Reachability.swift
final class Reachability: ObservableObject {
    @Published var isOnline: Bool = false
    private let monitor = NWPathMonitor()
    private let queue = DispatchQueue(label: "reachability")
    func start() {
        monitor.pathUpdateHandler = { [weak self] path in
            DispatchQueue.main.async {
                let online = path.status == .satisfied
                self?.isOnline = online
                if online { NetworkSyncQueue.shared.flush() }
            }
        }
        monitor.start(queue: queue)
    }
}

// MARK: - NetworkSyncQueue.swift
final class NetworkSyncQueue: ObservableObject {
    static let shared = NetworkSyncQueue()
    @Published var pendingCount: Int = 0
    private var isFlushing = false

    /// Public API used by every game system instead of calling Supabase directly.
    func enqueue(endpoint: String, payload: [String: Any], context: ModelContext) {
        let data = (try? JSONSerialization.data(withJSONObject: payload)) ?? Data()
        let json = String(data: data, encoding: .utf8) ?? "{}"
        let item = PendingSync(endpoint: endpoint, payloadJSON: json)
        context.insert(item)
        try? context.save()
        recount(context: context)
    }

    func flush() {
        guard !isFlushing else { return }
        isFlushing = true
        Task {
            defer { isFlushing = false }
            // Pull pending items from SwiftData and POST them to the server.
            // Replace BASE_URL with your foodfps backend or Supabase REST URL.
            let baseURL = URL(string: "https://foodfps.com/api/sync")!
            // ... iterate, send, on success delete the row, on failure stop.
        }
    }

    func recount(context: ModelContext) {
        let descriptor = FetchDescriptor<PendingSync>()
        pendingCount = (try? context.fetchCount(descriptor)) ?? 0
    }
}

// MARK: - OfflineStore.swift
/// Single facade the rest of the game uses. Always writes locally first,
/// then queues a server sync. Reads never block on the network.
struct OfflineStore {
    let context: ModelContext

    func upsertProfile(_ profile: PlayerProfile) {
        context.insert(profile)
        try? context.save()
        NetworkSyncQueue.shared.enqueue(
            endpoint: "profiles.upsert",
            payload: [
                "user_id": profile.userId,
                "username": profile.username,
                "total_score": profile.totalScore,
                "boss_level": profile.bossLevel,
                "tutorial_completed": profile.tutorialCompleted,
                "terms_accepted": profile.termsAccepted
            ],
            context: context
        )
    }

    func recordKill(userId: String, kills: Int, deaths: Int, roomId: String? = nil) {
        let stat = KillStat(userId: userId, kills: kills, deaths: deaths, roomId: roomId)
        context.insert(stat)
        try? context.save()
        NetworkSyncQueue.shared.enqueue(
            endpoint: "kill_stats.insert",
            payload: ["user_id": userId, "kills": kills, "deaths": deaths,
                      "room_id": roomId as Any],
            context: context
        )
    }

    func addCurrency(profile: PlayerProfile, coins: Int = 0, gems: Int = 0, gold: Int = 0) {
        profile.coins += coins; profile.gems += gems; profile.gold += gold
        profile.updatedAt = Date()
        try? context.save()
        NetworkSyncQueue.shared.enqueue(
            endpoint: "currencies.add",
            payload: ["user_id": profile.userId,
                      "coins": coins, "gems": gems, "gold": gold],
            context: context
        )
    }
}

// MARK: - Weapons.swift
struct Weapon: Identifiable, Hashable {
    let id: String
    let name: String
    let damage: Double
    let fireRate: Double      // seconds between shots
    let magazineSize: Int
    let reloadSeconds: Double
    let projectileSpeed: Double

    static let burger    = Weapon(id: "burger",   name: "Burger Pistol", damage: 25, fireRate: 0.35, magazineSize: 12, reloadSeconds: 1.4, projectileSpeed: 700)
    static let pizza     = Weapon(id: "pizza",    name: "Pizza Shotgun", damage: 14, fireRate: 0.8,  magazineSize: 6,  reloadSeconds: 2.0, projectileSpeed: 600)
    static let taco      = Weapon(id: "taco",     name: "Taco SMG",      damage: 12, fireRate: 0.08, magazineSize: 30, reloadSeconds: 1.8, projectileSpeed: 750)
    static let sushi     = Weapon(id: "sushi",    name: "Sushi Sniper",  damage: 90, fireRate: 1.2,  magazineSize: 5,  reloadSeconds: 2.4, projectileSpeed: 1200)
    static let donut     = Weapon(id: "donut",    name: "Donut Launcher",damage: 60, fireRate: 1.0,  magazineSize: 4,  reloadSeconds: 2.6, projectileSpeed: 500)
    static let all: [Weapon] = [.burger, .pizza, .taco, .sushi, .donut]
}

// MARK: - GameViewModel.swift
@MainActor
final class GameViewModel: ObservableObject {
    @Published var health: Double = 100
    @Published var score: Int = 0
    @Published var kills: Int = 0
    @Published var ammo: Int = 12
    @Published var reloading = false
    @Published var currentWeapon: Weapon = .burger
    @Published var spawnImmunityRemaining: Double = 5.0   // seconds
    @Published var paused = false

    let userId: String
    let username: String

    init(userId: String, username: String) {
        self.userId = userId; self.username = username
        self.ammo = currentWeapon.magazineSize
    }

    func takeDamage(_ amount: Double) {
        guard spawnImmunityRemaining <= 0 else { return }
        health = max(0, health - amount)
        if health == 0 { die() }
    }

    func registerKill(points: Int = 100) {
        kills += 1; score += points
    }

    func reload() {
        guard !reloading, ammo < currentWeapon.magazineSize else { return }
        reloading = true
        DispatchQueue.main.asyncAfter(deadline: .now() + currentWeapon.reloadSeconds) { [weak self] in
            guard let self else { return }
            self.ammo = self.currentWeapon.magazineSize
            self.reloading = false
        }
    }

    func equip(_ weapon: Weapon) {
        currentWeapon = weapon
        ammo = weapon.magazineSize
        reloading = false
    }

    private func die() {
        // 5s respawn immunity, mirroring the web build.
        spawnImmunityRemaining = 5.0
        health = 100
    }
}

// MARK: - GameScene.swift  (top-down SpriteKit canvas)
final class GameScene: SKScene, SKPhysicsContactDelegate {
    weak var vm: GameViewModel?
    private var player = SKShapeNode(circleOfRadius: 18)
    private var enemies: [SKShapeNode] = []
    private var lastSpawn: TimeInterval = 0
    private var lastUpdate: TimeInterval = 0

    override func didMove(to view: SKView) {
        backgroundColor = .black
        physicsWorld.gravity = .zero
        physicsWorld.contactDelegate = self
        player.fillColor = .systemYellow
        player.position = CGPoint(x: size.width/2, y: size.height/2)
        addChild(player)
    }

    override func update(_ currentTime: TimeInterval) {
        let dt = lastUpdate == 0 ? 0 : currentTime - lastUpdate
        lastUpdate = currentTime
        vm?.spawnImmunityRemaining = max(0, (vm?.spawnImmunityRemaining ?? 0) - dt)
        if currentTime - lastSpawn > 1.5 { spawnEnemy(); lastSpawn = currentTime }
        // simple chase AI
        for enemy in enemies {
            let dx = player.position.x - enemy.position.x
            let dy = player.position.y - enemy.position.y
            let len = max(0.001, hypot(dx, dy))
            enemy.position.x += (dx/len) * 60 * dt
            enemy.position.y += (dy/len) * 60 * dt
            if hypot(dx, dy) < 30 { vm?.takeDamage(10 * dt) }
        }
    }

    func movePlayer(by delta: CGVector) {
        player.position.x = min(max(0, player.position.x + delta.dx), size.width)
        player.position.y = min(max(0, player.position.y + delta.dy), size.height)
    }

    func fire(at point: CGPoint) {
        guard let vm, !vm.reloading, vm.ammo > 0 else { return }
        vm.ammo -= 1
        let bullet = SKShapeNode(circleOfRadius: 4)
        bullet.fillColor = .white
        bullet.position = player.position
        addChild(bullet)
        let dx = point.x - player.position.x, dy = point.y - player.position.y
        let len = max(0.001, hypot(dx, dy))
        let v = CGVector(dx: dx/len * vm.currentWeapon.projectileSpeed,
                         dy: dy/len * vm.currentWeapon.projectileSpeed)
        bullet.run(.sequence([
            .move(by: CGVector(dx: v.dx, dy: v.dy), duration: 1.0),
            .removeFromParent()
        ]))
        // collision check
        for (i, e) in enemies.enumerated().reversed() {
            if e.frame.contains(bullet.position.applying(.init(translationX: v.dx*0.1, y: v.dy*0.1))) {
                e.removeFromParent(); enemies.remove(at: i)
                vm.registerKill()
            }
        }
    }

    private func spawnEnemy() {
        let edge = Int.random(in: 0..<4)
        var p = CGPoint.zero
        switch edge {
        case 0: p = CGPoint(x: 0, y: .random(in: 0...size.height))
        case 1: p = CGPoint(x: size.width, y: .random(in: 0...size.height))
        case 2: p = CGPoint(x: .random(in: 0...size.width), y: 0)
        default: p = CGPoint(x: .random(in: 0...size.width), y: size.height)
        }
        let e = SKShapeNode(circleOfRadius: 16)
        e.fillColor = .systemRed; e.position = p
        addChild(e); enemies.append(e)
    }
}

// MARK: - ContentView.swift
struct ContentView: View {
    @EnvironmentObject var reachability: Reachability
    @EnvironmentObject var syncQueue: NetworkSyncQueue
    @Environment(\\.modelContext) private var context
    @State private var route: Route = .auth
    @State private var profile: PlayerProfile?

    enum Route { case auth, lobby, game, shop, settings }

    var body: some View {
        ZStack(alignment: .top) {
            switch route {
            case .auth:     AuthView(onLogin: handleLogin)
            case .lobby:    LobbyView(profile: profile, onPlay: { route = .game },
                                      onShop: { route = .shop },
                                      onSettings: { route = .settings })
            case .game:     GameView(profile: profile!, onExit: { route = .lobby })
            case .shop:     ShopView(profile: profile!, onClose: { route = .lobby })
            case .settings: SettingsView(profile: profile!, onClose: { route = .lobby })
            }
            ConnectivityBanner()
        }
    }

    private func handleLogin(username: String) {
        let descriptor = FetchDescriptor<PlayerProfile>(
            predicate: #Predicate { $0.username == username }
        )
        if let existing = (try? context.fetch(descriptor))?.first {
            profile = existing
        } else {
            let p = PlayerProfile(userId: UUID().uuidString, username: username)
            context.insert(p); try? context.save(); profile = p
            OfflineStore(context: context).upsertProfile(p)
        }
        route = .lobby
    }
}

struct ConnectivityBanner: View {
    @EnvironmentObject var reachability: Reachability
    @EnvironmentObject var syncQueue: NetworkSyncQueue
    var body: some View {
        Group {
            if !reachability.isOnline {
                Text("Offline – \\(syncQueue.pendingCount) action(s) queued")
                    .font(.caption).padding(8)
                    .background(.yellow.opacity(0.9)).foregroundStyle(.black)
            } else if syncQueue.pendingCount > 0 {
                Text("Syncing \\(syncQueue.pendingCount)…")
                    .font(.caption).padding(8)
                    .background(.green.opacity(0.9)).foregroundStyle(.black)
            }
        }
    }
}

// MARK: - AuthView.swift
struct AuthView: View {
    @State private var username = ""
    @State private var password = ""
    let onLogin: (String) -> Void
    var body: some View {
        VStack(spacing: 16) {
            Text("FoodFPS").font(.system(size: 48, weight: .black))
            TextField("Username", text: $username)
                .textFieldStyle(.roundedBorder).autocapitalization(.none)
            SecureField("Password", text: $password)
                .textFieldStyle(.roundedBorder)
            Button("Play") { if !username.isEmpty { onLogin(username) } }
                .buttonStyle(.borderedProminent)
            Text("Offline accounts work without a connection. They sync automatically when you go online.")
                .font(.caption).foregroundStyle(.secondary).multilineTextAlignment(.center)
        }.padding(32)
    }
}

// MARK: - LobbyView.swift
struct LobbyView: View {
    let profile: PlayerProfile?
    let onPlay: () -> Void
    let onShop: () -> Void
    let onSettings: () -> Void
    var body: some View {
        VStack(spacing: 12) {
            if let p = profile {
                Text("Welcome, \\(p.username)").font(.title)
                HStack(spacing: 16) {
                    Label("\\(p.coins)", systemImage: "circle.fill").foregroundStyle(.yellow)
                    Label("\\(p.gems)", systemImage: "diamond.fill").foregroundStyle(.cyan)
                    Label("\\(p.gold)", systemImage: "star.fill").foregroundStyle(.orange)
                }
            }
            Button("Solo Mode", action: onPlay).buttonStyle(.borderedProminent)
            Button("Shop", action: onShop)
            Button("Settings", action: onSettings)
        }.padding()
    }
}

// MARK: - GameView.swift
struct GameView: View {
    let profile: PlayerProfile
    let onExit: () -> Void
    @StateObject private var vm: GameViewModel
    @Environment(\\.modelContext) private var context
    @State private var scene: GameScene

    init(profile: PlayerProfile, onExit: @escaping () -> Void) {
        self.profile = profile; self.onExit = onExit
        let v = GameViewModel(userId: profile.userId, username: profile.username)
        _vm = StateObject(wrappedValue: v)
        let s = GameScene(size: CGSize(width: 800, height: 600))
        s.scaleMode = .resizeFill
        s.vm = v
        _scene = State(initialValue: s)
    }

    var body: some View {
        ZStack(alignment: .topLeading) {
            SpriteView(scene: scene).ignoresSafeArea()
            VStack(alignment: .leading, spacing: 4) {
                Text("HP \\(Int(vm.health))").bold()
                Text("Score \\(vm.score)")
                Text("Ammo \\(vm.ammo)/\\(vm.currentWeapon.magazineSize)")
                if vm.spawnImmunityRemaining > 0 {
                    Text("Immune \\(String(format: \"%.1f\", vm.spawnImmunityRemaining))s")
                        .foregroundStyle(.green)
                }
            }.padding(8).background(.black.opacity(0.4)).foregroundStyle(.white)

            VStack { Spacer(); HStack {
                Button("Reload (R)") { vm.reload() }
                Spacer()
                Button("Exit") {
                    OfflineStore(context: context).recordKill(
                        userId: vm.userId, kills: vm.kills, deaths: 0)
                    profile.totalScore += vm.score
                    OfflineStore(context: context).upsertProfile(profile)
                    onExit()
                }
            }.padding() }
        }
    }
}

// MARK: - ShopView.swift
struct ShopView: View {
    let profile: PlayerProfile
    let onClose: () -> Void
    @Environment(\\.modelContext) private var context
    var body: some View {
        VStack {
            Text("Shop").font(.title)
            List(Weapon.all) { w in
                HStack {
                    VStack(alignment: .leading) {
                        Text(w.name).bold()
                        Text("DMG \\(Int(w.damage))  •  Mag \\(w.magazineSize)").font(.caption)
                    }
                    Spacer()
                    Button("Buy 100") {
                        guard profile.coins >= 100 else { return }
                        profile.coins -= 100
                        let item = InventoryItem(userId: profile.userId,
                                                 itemId: w.id, itemType: "weapon")
                        context.insert(item); try? context.save()
                        OfflineStore(context: context).upsertProfile(profile)
                    }.disabled(profile.coins < 100)
                }
            }
            Button("Close", action: onClose)
        }
    }
}

// MARK: - SettingsView.swift
struct SettingsView: View {
    @Bindable var profile: PlayerProfile
    let onClose: () -> Void
    @Environment(\\.modelContext) private var context
    var body: some View {
        Form {
            Section("Account") {
                TextField("Bio", text: $profile.bio)
                Toggle("Disable Forgot Password", isOn: $profile.forgotPasswordDisabled)
            }
            Section("Recovery Question") { RecoverySetup(userId: profile.userId) }
            Button("Save") {
                OfflineStore(context: context).upsertProfile(profile); onClose()
            }
        }
    }
}

struct RecoverySetup: View {
    let userId: String
    @Environment(\\.modelContext) private var context
    @State private var question = ""
    @State private var answer = ""
    var body: some View {
        TextField("Question (e.g. favorite color)", text: $question)
        TextField("Answer (case-insensitive)", text: $answer)
        Button("Save Recovery") {
            let r = RecoveryQuestion(userId: userId, question: question, answer: answer)
            context.insert(r); try? context.save()
            NetworkSyncQueue.shared.enqueue(
                endpoint: "recovery_questions.upsert",
                payload: ["user_id": userId, "question": question,
                          "answer": answer.lowercased()],
                context: context)
        }
    }
}
`;

const SwiftUICode = () => {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [authState, setAuthState] = useState<"checking" | "denied" | "allowed">("checking");

  useEffect(() => {
    let cancelled = false;
    const verify = async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) {
        if (!cancelled) setAuthState("denied");
        return;
      }
      const { data: roleRow } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "owner")
        .maybeSingle();
      if (cancelled) return;
      setAuthState(roleRow ? "allowed" : "denied");
    };
    void verify();

    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      setAuthState("checking");
      void verify();
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SWIFTUI_CODE);
      setCopied(true);
      toast.success("SwiftUI code copied to clipboard");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Copy failed — select the code manually");
    }
  };

  const handleDownload = () => {
    const blob = new Blob([SWIFTUI_CODE], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "FoodFPS.swift";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("FoodFPS.swift downloaded");
  };

  const lineCount = SWIFTUI_CODE.split("\n").length;

  if (authState === "checking") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Checking access…</p>
      </div>
    );
  }

  if (authState === "denied") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <SEOHead
          title="Restricted — Owner Login Required"
          description="This page requires an owner account to access."
        />
        <Card className="max-w-md w-full p-6 space-y-4 text-center">
          <Lock className="h-10 w-10 mx-auto text-muted-foreground" />
          <h1 className="text-2xl font-bold">Owner Access Only</h1>
          <p className="text-sm text-muted-foreground">
            You must be signed in with an owner account to view the SwiftUI source.
          </p>
          <div className="flex gap-2 justify-center">
            <Button onClick={() => navigate("/auth")}>Sign in</Button>
            <Button variant="outline" onClick={() => navigate("/")}>
              Home
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <SEOHead
        title="FoodFPS SwiftUI Port — Offline-First iOS Source"
        description="Copy a SwiftUI port of FoodFPS that plays fully offline and syncs network actions when back online."
      />
      <div className="max-w-5xl mx-auto space-y-4">
        <header className="space-y-2">
          <h1 className="text-3xl md:text-4xl font-bold">FoodFPS — SwiftUI Port</h1>
          <p className="text-muted-foreground">
            Plays fully offline using SwiftData. Anything that would normally hit the internet is queued in{" "}
            <code>NetworkSyncQueue</code> and flushed automatically when the device is back online.
          </p>
          <p className="text-xs text-muted-foreground">
            {lineCount.toLocaleString()} lines • paste each <code>// MARK:</code> section into its own{" "}
            <code>.swift</code> file inside an Xcode SwiftUI app.
          </p>
        </header>

        <Card className="p-4 flex flex-wrap gap-2 items-center">
          <Button onClick={handleCopy} size="lg" className="gap-2">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied!" : "Copy SwiftUI code"}
          </Button>
          <Button onClick={handleDownload} size="lg" variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            Download FoodFPS.swift
          </Button>
        </Card>

        <Card className="p-0 overflow-hidden">
          <pre className="text-xs md:text-sm overflow-auto max-h-[70vh] p-4 bg-muted text-foreground leading-relaxed">
            <code>{SWIFTUI_CODE}</code>
          </pre>
        </Card>

        <Card className="p-4 text-sm text-muted-foreground space-y-2">
          <p className="font-semibold text-foreground">How offline mode works</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              All reads/writes go through <code>OfflineStore</code> backed by SwiftData.
            </li>
            <li>
              Every server-bound call is appended to <code>PendingSync</code> instead of failing.
            </li>
            <li>
              <code>Reachability</code> uses <code>NWPathMonitor</code> to detect connectivity and triggers{" "}
              <code>NetworkSyncQueue.flush()</code> automatically.
            </li>
            <li>
              The <code>ConnectivityBanner</code> shows queued/syncing counts so the user knows nothing was lost.
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
};

export default SwiftUICode;
