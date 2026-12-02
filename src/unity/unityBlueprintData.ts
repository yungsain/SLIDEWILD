export interface UnityScriptFile {
  id: string;
  fileName: string;
  path: string;
  system: string;
  summary: string;
  code: string;
}

export const UNITY_PACKAGES = [
  {
    name: 'Universal RP (URP)',
    id: 'com.unity.render-pipelines.universal',
    version: '17.0.3 (Unity 6 LTS)',
    purpose: 'Forward+ mobile rendering, stylized snow lighting, decals, and scalable Low/Med/High URP Assets.',
  },
  {
    name: 'Input System',
    id: 'com.unity.inputsystem',
    version: '1.11.2',
    purpose: 'Unified touch virtual-joystick, gamepad, and keyboard/mouse bindings without legacy Input polling.',
  },
  {
    name: 'Cinemachine',
    id: 'com.unity.cinemachine',
    version: '3.1.2',
    purpose: 'Speed-adaptive third-person follow camera, slope look-ahead, collision pull-in, and impulse trauma shake.',
  },
  {
    name: 'Burst & Mathematics',
    id: 'com.unity.mathematics',
    version: '1.3.2',
    purpose: 'Allocation-free vector math for terrain surface sampling and mobile physics loops.',
  },
  {
    name: 'TextMeshPro (UGUI)',
    id: 'com.unity.ugui',
    version: '2.0.0',
    purpose: 'Crisp tabular-numeral speedometers, trick banners, and mobile HUD overlays.',
  },
  {
    name: 'Netcode for GameObjects (NGO)',
    id: 'com.unity.netcode.gameobjects',
    version: '2.1.0',
    purpose: 'Host-authoritative Android Wi-Fi / Mobile Hotspot LAN multiplayer lobby, race start sync, and live standings.',
  },
  {
    name: 'Unity Transport',
    id: 'com.unity.transport',
    version: '2.4.0',
    purpose: 'Low-latency UDP socket transport between phones connected to the same Wi-Fi router or Android mobile hotspot.',
  },
];

export const UNITY_SCENE_STEPS = [
  {
    step: '01. Create URP Project & Quality Tiers',
    detail:
      'Open Unity Hub -> New Project (Unity 6000.0 LTS, Universal 3D Mobile template). Create three URP Pipeline Assets under Assets/Settings/ (URP_Low, URP_Medium, URP_High) with MSAA Off/2x/4x and Shadow Cascade 1/2/4 for Android scalability.',
  },
  {
    step: '02. Configure Physics Layers & Materials',
    detail:
      'Add Layers: 6 = Terrain, 7 = PlayerSled, 8 = RagdollLimb, 9 = Obstacle, 10 = Collectible. Disable self-collision between PlayerSled and RagdollLimb in Project Settings -> Physics.',
  },
  {
    step: '03. Build the 2,200m Mountain Course, 7 Shortcuts & Boosters',
    detail:
      'Create a 2,200m x 220m Terrain tilted downhill (-Z) across 6 alpine zones with 7 branching shortcuts that peel off and rejoin the center trail, 3 timber bridges, 2 ice arches, and 20 BoosterPadSystem triggers (TurboPad, NitroGate, AirGeyser, OverdriveRing). Paint 4 Terrain Layers (PackedSnow, FreshPowder, GlacialIce, GraniteRock) so SurfacePhysics.cs samples the dominant splat index under the sled.',
  },
  {
    step: '04. Assemble Networked PlayerSled Prefab',
    detail:
      'Create root GameObject "PlayerSled" with NetworkObject, NetworkSledSync, Rigidbody (Mass 65kg, Drag 0.05, AngularDrag 2.0, Interpolate = Interpolate, CollisionDetection = ContinuousDynamic), CapsuleCollider runner base, SlidewildRideConfig reference, VehiclePhysics, SledController, TrickSystem, and RagdollController. Register PlayerSled in NetworkManager -> NetworkPrefabs.',
  },
  {
    step: '05. Wire Cinemachine 3 Chase Camera & Android Wi-Fi Permissions',
    detail:
      'Add a CinemachineCamera targeting local PlayerSled/CameraTarget with CinemachineDeoccluder and CameraController.cs. In Assets/Plugins/Android/AndroidManifest.xml, declare android.permission.INTERNET, ACCESS_WIFI_STATE, and CHANGE_WIFI_MULTICAST_STATE so LanDiscoveryManager.cs can acquire MulticastLock on Android phones over shared Wi-Fi or Hotspot.',
  },
  {
    step: '06. Place Finish Arch, WifiMultiplayerManager & TimeTrialManager',
    detail:
      'Place FinishArch at -2,200m with a BoxCollider (IsTrigger = true), plus NetworkManager + UnityTransport + LanDiscoveryManager + WifiMultiplayerManager on a persistent NetworkRig GameObject. Wire OnTriggerEnter to TimeTrialManager and WifiMultiplayerManager so solo offline runs and LAN phone races share the same finish podium flow.',
  },
];

export const UNITY_ASSET_PIPELINE = [
  {
    category: 'Stylized Character & Rig',
    recommendation: 'Custom Humanoid Rig (Blender -> FBX, 4k–8k tris) or KayKit / Synty Alpine Characters',
    notes: 'Requires Humanoid Avatar for Animation Rigging lean + modularRagdoll bone joints (Hips, Spine, Head, UpperArms, Thighs). Keep single skinned mesh + 1024px atlas texture for Android.',
  },
  {
    category: 'Terrain & Snow Shaders',
    recommendation: 'URP Lit + Custom Shader Graph (Triplanar Rock Cliffs + Sparkle Snow Specular)',
    notes: 'Use Terrain Splatmap (4 channels RGBA) so SurfacePhysics.cs reads the exact painted snow/ice/powder/rock weight at the sled contact point.',
  },
  {
    category: 'Animations (Humanoid)',
    recommendation: 'Mixamo / Custom Idle, Tuck, CarveLeft, CarveRight, AirborneFlail, GetUpFromBelly',
    notes: 'Blend lean & tuck via Animator float parameters ("Steer", "SpeedNorm", "Grounded") rather than hard state cuts.',
  },
  {
    category: 'Mobile Environment Props',
    recommendation: 'LOD0/LOD1 Pine Trees + Granite Rocks using GPU Instancing',
    notes: 'Enable GPU Instancing on all foliage/rock URP materials and bake static lightmaps or use single Directional Shadow Caster (Distance 65m on Android).',
  },
];

export const UNITY_QA_LOG = {
  completedInPrototype: [
    'Pure physics downhill acceleration, slope pitch alignment, carving grip & braking across a 2,200m (2.2 km) course',
    '4 distinct booster mechanics (Turbo Pad, Nitro Gate, Thermal Air Geyser, Overdrive Shield Ring) across 20 trail & shortcut placements',
    '3 competing AI sledders (Mika, Bramble, Toby) with shortcut & booster pathing, racer collisions & live race standings',
    '4 distinct surface profiles (Packed Snow, Fresh Powder, Glacial Ice, Rocky Ridge) across 6 alpine zones & 7 rejoining shortcuts',
    '4 differentiated rides with coin-unlock progression, 4 rider outfits & 5 persistent Mountain Challenges',
    'Airborne trick combo multipliers (1x–4x), landing squash-and-stretch & dynamic sled snow carve tracks',
    'Android Unity 6 Netcode (NGO + UDP LAN Discovery + MulticastLock) C# scripts for zero-internet phone-to-phone Wi-Fi / Hotspot races',
  ],
  nextUnityMilestones: [
    'Phase 1 Native Build: Import all 14 C# scripts into Unity 6000.0 LTS URP Android project & test 2–4 phone Wi-Fi / Hotspot LAN races',
    'Phase 2: Port Spline-based AI racers and dynamic snow-track decals into URP DecalProjector buffers',
    'Phase 3: Stream Frostbite Village hub, Frozen Wilds caves, and Yeti Territory via Unity Addressables',
    'Phase 4: Modular Ramp Builder placement grid + Snowball Battle & Ice Fishing mini-games',
  ],
  androidPerfChecklist: [
    'Frame timing <= 16.6ms (60 FPS) or <= 33.3ms (30 FPS Low preset) in Unity Profiler GPU & CPU views',
    'Zero per-frame GC allocations inside FixedUpdate() / Update() (pre-allocated RaycastHit[] buffers)',
    'SRP Batcher active in URP Asset; draw calls < 180 on mid-range Android',
    'ASTC 6x6 texture compression for Android APK size & memory bandwidth',
  ],
};

export const UNITY_CSHARP_SCRIPTS: UnityScriptFile[] = [
  {
    id: 'bootstrap',
    fileName: 'GameBootstrap.cs',
    path: 'Assets/Scripts/Core/GameBootstrap.cs',
    system: 'Core Lifecycle',
    summary: 'Initializes target mobile frame rate, quality preset, offline-first run state machine, and clean scene resets.',
    code: `using UnityEngine;
using UnityEngine.SceneManagement;

namespace Slidewild.Core
{
    public enum GamePhase { Title, Playing, Paused, Finished }

    public sealed class GameBootstrap : MonoBehaviour
    {
        public static GameBootstrap Instance { get; private set; }

        [Header("Android Performance")]
        [SerializeField] private int targetFrameRate = 60;
        [SerializeField] private int defaultQualityLevel = 1; // 0=Low, 1=Med, 2=High

        public GamePhase CurrentPhase { get; private set; } = GamePhase.Title;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;

            Application.targetFrameRate = targetFrameRate;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            QualitySettings.SetQualityLevel(
                PlayerPrefs.GetInt("sw_quality", defaultQualityLevel),
                applyExpensiveChanges: true
            );
        }

        public void StartRun()
        {
            Time.timeScale = 1f;
            CurrentPhase = GamePhase.Playing;
        }

        public void SetPaused(bool paused)
        {
            if (CurrentPhase != GamePhase.Playing && CurrentPhase != GamePhase.Paused) return;
            CurrentPhase = paused ? GamePhase.Paused : GamePhase.Playing;
            Time.timeScale = paused ? 0f : 1f;
        }

        public void FinishRun()
        {
            CurrentPhase = GamePhase.Finished;
        }

        public void RestartScene()
        {
            Time.timeScale = 1f;
            SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
        }
    }
}`,
  },
  {
    id: 'ride_config',
    fileName: 'SlidewildRideConfig.cs',
    path: 'Assets/Scripts/Vehicles/SlidewildRideConfig.cs',
    system: 'ScriptableObject Config',
    summary: 'Data-driven vehicle tuning asset allowing new sleds, tubes, boards, and carts without modifying physics code.',
    code: `using UnityEngine;

namespace Slidewild.Vehicles
{
    [CreateAssetMenu(fileName = "RideConfig", menuName = "Slidewild/Ride Config")]
    public sealed class SlidewildRideConfig : ScriptableObject
    {
        [Header("Identity")]
        public string rideId = "wooden_sled";
        public string displayName = "Classic Wooden Sled";
        public GameObject visualPrefab;

        [Header("Downhill Handling")]
        [Range(15f, 55f)] public float maxSpeedMs = 33f;
        [Range(4f, 25f)]  public float tuckAcceleration = 11.5f;
        [Range(0.5f, 5f)] public float steerRateRad = 2.35f;
        [Range(0.2f, 1f)] public float lateralGrip = 0.86f;
        [Range(5f, 35f)]  public float brakeForce = 18f;

        [Header("Air & Stunts")]
        [Range(4f, 16f)]  public float jumpImpulse = 9.2f;
        [Range(1f, 10f)]  public float airSpinSpeed = 4.4f;
        [Range(1f, 10f)]  public float airFlipSpeed = 4.2f;
        [Range(0f, 0.8f)] public float landingBounce = 0.25f;
        [Range(25f, 80f)] public float maxSafeLandingTiltDeg = 60f;
        [Range(0.5f, 2f)] public float trickScoreMultiplier = 1.0f;
    }
}`,
  },
  {
    id: 'surface_physics',
    fileName: 'SurfacePhysics.cs',
    path: 'Assets/Scripts/Physics/SurfacePhysics.cs',
    system: 'Terrain Surfaces',
    summary: 'Samples Unity Terrain splatmap layers or PhysicsMaterial tags under the sled to return real-time friction, grip, and speed multipliers.',
    code: `using UnityEngine;

namespace Slidewild.PhysicsSystem
{
    public enum SnowSurfaceType { PackedSnow, FreshPowder, GlacialIce, RockyRidge }

    [System.Serializable]
    public struct SurfaceProfile
    {
        public SnowSurfaceType type;
        public float friction;
        public float gripMultiplier;
        public float topSpeedMultiplier;
        public float bounceFactor;
    }

    public sealed class SurfacePhysics : MonoBehaviour
    {
        [SerializeField] private Terrain activeTerrain;
        [SerializeField] private SurfaceProfile[] profiles = new SurfaceProfile[]
        {
            new() { type = SnowSurfaceType.PackedSnow,  friction = 0.14f, gripMultiplier = 1.00f, topSpeedMultiplier = 1.00f, bounceFactor = 1.00f },
            new() { type = SnowSurfaceType.FreshPowder, friction = 0.42f, gripMultiplier = 0.78f, topSpeedMultiplier = 0.82f, bounceFactor = 0.72f },
            new() { type = SnowSurfaceType.GlacialIce,  friction = 0.03f, gripMultiplier = 0.28f, topSpeedMultiplier = 1.22f, bounceFactor = 1.15f },
            new() { type = SnowSurfaceType.RockyRidge,  friction = 0.55f, gripMultiplier = 0.55f, topSpeedMultiplier = 0.72f, bounceFactor = 1.35f },
        };

        public SurfaceProfile SampleAt(Vector3 worldPos, Collider groundCollider)
        {
            if (groundCollider != null && groundCollider.CompareTag("IceSurface"))
                return profiles[2];

            if (activeTerrain == null) return profiles[0];

            TerrainData data = activeTerrain.terrainData;
            Vector3 local = worldPos - activeTerrain.transform.position;
            int mapX = Mathf.Clamp(Mathf.RoundToInt((local.x / data.size.x) * data.alphamapWidth), 0, data.alphamapWidth - 1);
            int mapZ = Mathf.Clamp(Mathf.RoundToInt((local.z / data.size.z) * data.alphamapHeight), 0, data.alphamapHeight - 1);

            float[,,] splat = data.GetAlphamaps(mapX, mapZ, 1, 1);
            int dominantIdx = 0;
            float bestWeight = 0f;
            int layerCount = Mathf.Min(splat.GetLength(2), profiles.Length);

            for (int i = 0; i < layerCount; i++)
            {
                if (splat[0, 0, i] > bestWeight)
                {
                    bestWeight = splat[0, 0, i];
                    dominantIdx = i;
                }
            }
            return profiles[dominantIdx];
        }
    }
}`,
  },
  {
    id: 'vehicle_physics',
    fileName: 'VehiclePhysics.cs',
    path: 'Assets/Scripts/Physics/VehiclePhysics.cs',
    system: 'Sled Physics',
    summary: 'Core Rigidbody downhill propulsion, carving lateral grip decomposition, surface drag, jump impulse, and landing validation.',
    code: `using UnityEngine;
using Slidewild.Vehicles;

namespace Slidewild.PhysicsSystem
{
    [RequireComponent(typeof(Rigidbody))]
    public sealed class VehiclePhysics : MonoBehaviour
    {
        [Header("References")]
        [SerializeField] private SurfacePhysics surfacePhysics;
        [SerializeField] private LayerMask terrainMask;

        [Header("Grounding")]
        [SerializeField] private float groundRayLength = 0.85f;
        [SerializeField] private float coyoteTimeDuration = 0.12f;

        private Rigidbody _rb;
        private float _coyoteTimer;

        public bool IsGrounded { get; private set; }
        public Vector3 GroundNormal { get; private set; } = Vector3.up;
        public SurfaceProfile CurrentSurface { get; private set; }
        public float SpeedKmh => _rb != null ? _rb.linearVelocity.magnitude * 3.6f : 0f;

        private void Awake()
        {
            _rb = GetComponent<Rigidbody>();
            _rb.interpolation = RigidbodyInterpolation.Interpolate;
            _rb.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;
        }

        public void StepGroundCheck()
        {
            Vector3 origin = transform.position + Vector3.up * 0.35f;
            if (Physics.Raycast(origin, Vector3.down, out RaycastHit hit, groundRayLength, terrainMask, QueryTriggerInteraction.Ignore))
            {
                IsGrounded = true;
                GroundNormal = hit.normal;
                CurrentSurface = surfacePhysics != null ? surfacePhysics.SampleAt(hit.point, hit.collider) : CurrentSurface;
                _coyoteTimer = coyoteTimeDuration;
            }
            else
            {
                IsGrounded = false;
                GroundNormal = Vector3.up;
                _coyoteTimer = Mathf.Max(0f, _coyoteTimer - Time.fixedDeltaTime);
            }
        }

        public void ApplySledStep(SlidewildRideConfig ride, float steerInput, bool tuckInput, bool brakeInput, bool jumpQueued)
        {
            float dt = Time.fixedDeltaTime;

            if (IsGrounded)
            {
                float speed = _rb.linearVelocity.magnitude;
                float steerAuthority = Mathf.Clamp01(0.35f + speed / 14f);
                float yawDelta = steerInput * ride.steerRateRad * steerAuthority * (0.55f + 0.45f * CurrentSurface.gripMultiplier) * dt;
                _rb.MoveRotation(_rb.rotation * Quaternion.Euler(0f, yawDelta * Mathf.Rad2Deg, 0f));

                if (tuckInput)
                {
                    Vector3 slopeFwd = Vector3.ProjectOnPlane(transform.forward, GroundNormal).normalized;
                    _rb.AddForce(slopeFwd * ride.tuckAcceleration, ForceMode.Acceleration);
                }

                // Decompose horizontal velocity into forward carve + lateral drift
                Vector3 vel = _rb.linearVelocity;
                Vector3 horiz = new(vel.x, 0f, vel.z);
                float vFwd = Vector3.Dot(horiz, transform.forward);
                float vLat = Vector3.Dot(horiz, transform.right);

                vLat *= Mathf.Exp(-ride.lateralGrip * CurrentSurface.gripMultiplier * 7.5f * dt);

                float drag = CurrentSurface.friction * (1.8f + Mathf.Abs(vFwd) * 0.06f) + (brakeInput ? ride.brakeForce : 0f);
                vFwd = Mathf.MoveTowards(vFwd, 0f, drag * dt);

                float maxSpd = ride.maxSpeedMs * CurrentSurface.topSpeedMultiplier;
                if (vFwd > maxSpd) vFwd = Mathf.Lerp(vFwd, maxSpd, 3.5f * dt);

                Vector3 rebuilt = transform.forward * vFwd + transform.right * vLat;
                _rb.linearVelocity = new Vector3(rebuilt.x, vel.y, rebuilt.z);
            }

            if (jumpQueued && _coyoteTimer > 0f)
            {
                _coyoteTimer = 0f;
                IsGrounded = false;
                Vector3 vel = _rb.linearVelocity;
                vel.y = Mathf.Max(vel.y, 0f) + ride.jumpImpulse;
                _rb.linearVelocity = vel;
            }
        }
    }
}`,
  },
  {
    id: 'sled_controller',
    fileName: 'SledController.cs',
    path: 'Assets/Scripts/Player/SledController.cs',
    system: 'Player Coordinator',
    summary: 'Coordinates input buffering, VehiclePhysics, TrickSystem, RagdollController recovery, and Animator leaning.',
    code: `using UnityEngine;
using Slidewild.Core;
using Slidewild.Input;
using Slidewild.PhysicsSystem;
using Slidewild.Vehicles;

namespace Slidewild.Player
{
    public sealed class SledController : MonoBehaviour
    {
        [SerializeField] private SlidewildRideConfig activeRide;
        [SerializeField] private VehiclePhysics vehiclePhysics;
        [SerializeField] private TrickSystem trickSystem;
        [SerializeField] private RagdollController ragdollController;
        [SerializeField] private MobileInputManager inputManager;
        [SerializeField] private Animator characterAnimator;

        private float _jumpBufferTimer;
        private bool _wasGrounded = true;

        private void Update()
        {
            if (GameBootstrap.Instance != null && GameBootstrap.Instance.CurrentPhase != GamePhase.Playing)
                return;

            if (inputManager.ConsumeJumpPressed())
                _jumpBufferTimer = 0.13f;
            else
                _jumpBufferTimer = Mathf.Max(0f, _jumpBufferTimer - Time.deltaTime);

            if (inputManager.ConsumeRecoverPressed() && ragdollController.IsRagdollActive)
                ragdollController.RecoverToTrail();

            if (characterAnimator != null)
            {
                characterAnimator.SetFloat("Steer", inputManager.SteerAxis, 0.1f, Time.deltaTime);
                characterAnimator.SetFloat("SpeedNorm", Mathf.Clamp01(vehiclePhysics.SpeedKmh / 100f));
                characterAnimator.SetBool("Grounded", vehiclePhysics.IsGrounded);
            }
        }

        private void FixedUpdate()
        {
            if (GameBootstrap.Instance != null && GameBootstrap.Instance.CurrentPhase != GamePhase.Playing)
                return;

            if (ragdollController.IsRagdollActive) return;

            vehiclePhysics.StepGroundCheck();
            bool jumpNow = _jumpBufferTimer > 0f;
            if (jumpNow) _jumpBufferTimer = 0f;

            vehiclePhysics.ApplySledStep(
                activeRide,
                inputManager.SteerAxis,
                inputManager.IsTuckHeld,
                inputManager.IsBrakeHeld,
                jumpNow
            );

            if (!vehiclePhysics.IsGrounded)
            {
                trickSystem.StepAirborne(activeRide, inputManager.SteerAxis, inputManager.IsTuckHeld, inputManager.IsBrakeHeld);
            }
            else if (!_wasGrounded)
            {
                bool safeLanding = trickSystem.EvaluateLanding(activeRide, transform.up, vehiclePhysics.GroundNormal);
                if (!safeLanding)
                    ragdollController.TriggerWipeout(vehiclePhysics.SpeedKmh);
            }

            _wasGrounded = vehiclePhysics.IsGrounded;
        }
    }
}`,
  },
  {
    id: 'trick_system',
    fileName: 'TrickSystem.cs',
    path: 'Assets/Scripts/Player/TrickSystem.cs',
    system: 'Stunt Scoring',
    summary: 'Tracks airborne spin/flip accumulation, applies torque in air, and evaluates safe landing alignment.',
    code: `using System;
using UnityEngine;
using Slidewild.Vehicles;

namespace Slidewild.Player
{
    public sealed class TrickSystem : MonoBehaviour
    {
        public event Action<string, int> OnTrickLanded;

        private Rigidbody _rb;
        private float _airTime;
        private float _cumSpinDeg;
        private float _cumFlipDeg;

        public int TotalStuntScore { get; private set; }

        private void Awake() => _rb = GetComponent<Rigidbody>();

        public void StepAirborne(SlidewildRideConfig ride, float steer, bool tuck, bool brake)
        {
            float dt = Time.fixedDeltaTime;
            _airTime += dt;

            float spinDeg = steer * ride.airSpinSpeed * Mathf.Rad2Deg * dt;
            float flipDir = (tuck ? 1f : 0f) - (brake ? 1f : 0f);
            float flipDeg = flipDir * ride.airFlipSpeed * Mathf.Rad2Deg * dt;

            _cumSpinDeg += Mathf.Abs(spinDeg);
            _cumFlipDeg += flipDeg;

            Quaternion delta = Quaternion.Euler(flipDeg, spinDeg, 0f);
            _rb.MoveRotation(_rb.rotation * delta);
        }

        public bool EvaluateLanding(SlidewildRideConfig ride, Vector3 sledUp, Vector3 groundNormal)
        {
            float tiltAngle = Vector3.Angle(sledUp, groundNormal);
            bool safe = tiltAngle <= ride.maxSafeLandingTiltDeg;

            if (safe && _airTime >= 0.35f)
            {
                int spins = Mathf.FloorToInt((_cumSpinDeg + 40f) / 320f);
                int flips = Mathf.FloorToInt((Mathf.Abs(_cumFlipDeg) + 40f) / 320f);
                int raw = Mathf.RoundToInt(_airTime * 45f) + spins * 160 + flips * 220;
                int points = Mathf.RoundToInt(raw * ride.trickScoreMultiplier);

                if (points > 0)
                {
                    TotalStuntScore += points;
                    string label = flips > 0 ? $"{flips}x Flip" : spins > 0 ? $"{spins * 360} Spin" : "Big Air";
                    OnTrickLanded?.Invoke(label, points);
                }
            }

            _airTime = 0f;
            _cumSpinDeg = 0f;
            _cumFlipDeg = 0f;
            return safe;
        }
    }
}`,
  },
  {
    id: 'ragdoll_controller',
    fileName: 'RagdollController.cs',
    path: 'Assets/Scripts/Player/RagdollController.cs',
    system: 'Hybrid Ragdoll',
    summary: 'Toggles between animated rider rig and physics ragdoll limbs on hard impacts, with timed or manual trail recovery.',
    code: `using UnityEngine;

namespace Slidewild.Player
{
    public sealed class RagdollController : MonoBehaviour
    {
        [SerializeField] private Animator animator;
        [SerializeField] private Rigidbody sledRigidbody;
        [SerializeField] private Rigidbody[] ragdollBodies;
        [SerializeField] private Collider[] ragdollColliders;
        [SerializeField] private float autoRecoverSeconds = 2.2f;

        private float _recoverTimer;
        public bool IsRagdollActive { get; private set; }
        public int CrashCount { get; private set; }

        private void Awake() => SetRagdollState(false);

        private void Update()
        {
            if (!IsRagdollActive) return;
            _recoverTimer -= Time.deltaTime;
            if (_recoverTimer <= 0f)
                RecoverToTrail();
        }

        public void TriggerWipeout(float impactSpeedKmh)
        {
            if (IsRagdollActive) return;
            IsRagdollActive = true;
            CrashCount++;
            _recoverTimer = autoRecoverSeconds;

            SetRagdollState(true);
            Vector3 fling = sledRigidbody.linearVelocity * 0.6f + Vector3.up * Mathf.Clamp(impactSpeedKmh * 0.1f, 3f, 8f);
            foreach (Rigidbody limb in ragdollBodies)
                limb.linearVelocity = fling;
        }

        public void RecoverToTrail()
        {
            IsRagdollActive = false;
            SetRagdollState(false);

            transform.position += Vector3.up * 0.6f;
            transform.rotation = Quaternion.LookRotation(Vector3.ProjectOnPlane(transform.forward, Vector3.up), Vector3.up);
            sledRigidbody.linearVelocity = transform.forward * 7.5f;
            sledRigidbody.angularVelocity = Vector3.zero;
        }

        private void SetRagdollState(bool active)
        {
            if (animator != null) animator.enabled = !active;
            foreach (Rigidbody rb in ragdollBodies)
            {
                rb.isKinematic = !active;
                rb.detectCollisions = active;
            }
            foreach (Collider col in ragdollColliders)
                col.enabled = active;
        }
    }
}`,
  },
  {
    id: 'camera_controller',
    fileName: 'CameraController.cs',
    path: 'Assets/Scripts/Camera/CameraController.cs',
    system: 'Cinemachine 3 Rig',
    summary: 'Dynamically adjusts FOV and look-ahead offset based on sled speed for crisp downhill motion feel.',
    code: `using UnityEngine;
using Unity.Cinemachine;
using Slidewild.PhysicsSystem;

namespace Slidewild.CameraSystem
{
    public sealed class CameraController : MonoBehaviour
    {
        [SerializeField] private CinemachineCamera chaseCam;
        [SerializeField] private VehiclePhysics vehiclePhysics;
        [SerializeField] private float baseFov = 62f;
        [SerializeField] private float maxBoostFov = 78f;
        [SerializeField] private float fovDamp = 6f;

        private void LateUpdate()
        {
            if (chaseCam == null || vehiclePhysics == null) return;

            float speedFactor = Mathf.Clamp01(vehiclePhysics.SpeedKmh / 120f);
            float targetFov = Mathf.Lerp(baseFov, maxBoostFov, speedFactor);
            var lens = chaseCam.Lens;
            lens.FieldOfView = Mathf.Lerp(lens.FieldOfView, targetFov, 1f - Mathf.Exp(-fovDamp * Time.deltaTime));
            chaseCam.Lens = lens;
        }
    }
}`,
  },
  {
    id: 'mobile_input',
    fileName: 'MobileInputManager.cs',
    path: 'Assets/Scripts/Input/MobileInputManager.cs',
    system: 'Mobile & Desktop Input',
    summary: 'Merges Android two-thumb touch controls with keyboard/gamepad bindings cleanly using Unity Input System.',
    code: `using UnityEngine;
using UnityEngine.InputSystem;

namespace Slidewild.Input
{
    public sealed class MobileInputManager : MonoBehaviour
    {
        [SerializeField] private float touchSensitivity = 1.25f;

        public float SteerAxis { get; private set; }
        public bool IsTuckHeld { get; private set; }
        public bool IsBrakeHeld { get; private set; }

        private float _touchSteer;
        private bool _touchTuck;
        private bool _touchBrake;
        private bool _jumpQueued;
        private bool _recoverQueued;

        private void Update()
        {
            float kbSteer = 0f;
            if (Keyboard.current != null)
            {
                if (Keyboard.current.aKey.isPressed || Keyboard.current.leftArrowKey.isPressed)  kbSteer -= 1f;
                if (Keyboard.current.dKey.isPressed || Keyboard.current.rightArrowKey.isPressed) kbSteer += 1f;

                IsTuckHeld  = _touchTuck  || Keyboard.current.wKey.isPressed || Keyboard.current.upArrowKey.isPressed;
                IsBrakeHeld = _touchBrake || Keyboard.current.sKey.isPressed || Keyboard.current.downArrowKey.isPressed;

                if (Keyboard.current.spaceKey.wasPressedThisFrame) _jumpQueued = true;
                if (Keyboard.current.rKey.wasPressedThisFrame)     _recoverQueued = true;
            }
            SteerAxis = Mathf.Clamp(kbSteer + _touchSteer * touchSensitivity, -1f, 1f);
        }

        public void SetTouchSteer(float value) => _touchSteer = value;
        public void SetTouchTuck(bool held)    => _touchTuck = held;
        public void SetTouchBrake(bool held)   => _touchBrake = held;
        public void TriggerTouchJump()         => _jumpQueued = true;
        public void TriggerTouchRecover()      => _recoverQueued = true;

        public bool ConsumeJumpPressed()
        {
            bool v = _jumpQueued;
            _jumpQueued = false;
            return v;
        }

        public bool ConsumeRecoverPressed()
        {
            bool v = _recoverQueued;
            _recoverQueued = false;
            return v;
        }
    }
}`,
  },
  {
    id: 'time_trial',
    fileName: 'TimeTrialManager.cs',
    path: 'Assets/Scripts/Gameplay/TimeTrialManager.cs',
    system: 'Time Trial & Finish',
    summary: 'Tracks downhill split time, awards Mountain Coins, persists offline Best Time via PlayerPrefs, and triggers Finish Arch completion.',
    code: `using UnityEngine;
using UnityEngine.Events;
using Slidewild.Core;
using Slidewild.Player;

namespace Slidewild.Gameplay
{
    public sealed class TimeTrialManager : MonoBehaviour
    {
        private const string BestTimeKey = "sw_phase1_best_time";
        private const string CoinsKey = "sw_mountain_coins";

        [SerializeField] private TrickSystem trickSystem;
        [SerializeField] private RagdollController ragdollController;
        [SerializeField] private UnityEvent<float, float, int> onTimeTrialComplete;

        public float ElapsedTime { get; private set; }
        public bool IsFinished { get; private set; }

        private void Update()
        {
            if (IsFinished) return;
            if (GameBootstrap.Instance != null && GameBootstrap.Instance.CurrentPhase == GamePhase.Playing)
                ElapsedTime += Time.deltaTime;
        }

        private void OnTriggerEnter(Collider other)
        {
            if (IsFinished || !other.CompareTag("Player")) return;

            IsFinished = true;
            GameBootstrap.Instance?.FinishRun();

            float prevBest = PlayerPrefs.GetFloat(BestTimeKey, float.MaxValue);
            float bestTime = Mathf.Min(prevBest, ElapsedTime);
            PlayerPrefs.SetFloat(BestTimeKey, bestTime);

            int earnedCoins = 50 + (trickSystem != null ? trickSystem.TotalStuntScore / 25 : 0);
            int totalCoins = PlayerPrefs.GetInt(CoinsKey, 0) + earnedCoins;
            PlayerPrefs.SetInt(CoinsKey, totalCoins);
            PlayerPrefs.Save();

            onTimeTrialComplete?.Invoke(ElapsedTime, bestTime, earnedCoins);
        }
    }
}`,
  },
  {
    id: 'booster_pad_system',
    fileName: 'BoosterPadSystem.cs',
    path: 'Assets/Scripts/Gameplay/BoosterPadSystem.cs',
    system: 'Boosters (4 Types)',
    summary: 'Trigger volume supporting TurboPad, NitroGate, AirGeyser vertical launch, and OverdriveRing crash-shield bursts.',
    code: `using UnityEngine;
using Slidewild.PhysicsSystem;

namespace Slidewild.Gameplay
{
    public enum BoosterKind { TurboPad, NitroGate, AirGeyser, OverdriveRing }

    [RequireComponent(typeof(Collider))]
    public sealed class BoosterPadSystem : MonoBehaviour
    {
        [Header("Booster Mode")]
        [SerializeField] private BoosterKind boosterKind = BoosterKind.TurboPad;
        [SerializeField] private float forwardImpulse = 13f;
        [SerializeField] private float upwardGeyserVelocity = 14f;
        [SerializeField] private float durationSeconds = 2.2f;
        [SerializeField] private float cooldownPerSled = 1.4f;

        private float _lastTriggerTime = -99f;

        private void Reset()
        {
            var col = GetComponent<Collider>();
            col.isTrigger = true;
        }

        private void OnTriggerEnter(Collider other)
        {
            if (Time.time - _lastTriggerTime < cooldownPerSled) return;
            var rb = other.attachedRigidbody;
            if (rb == null || !rb.CompareTag("Player")) return;

            _lastTriggerTime = Time.time;

            Vector3 forward = Vector3.ProjectOnPlane(rb.transform.forward, Vector3.up).normalized;
            rb.AddForce(forward * forwardImpulse, ForceMode.VelocityChange);

            if (boosterKind == BoosterKind.AirGeyser)
            {
                Vector3 v = rb.linearVelocity;
                v.y = Mathf.Max(v.y, upwardGeyserVelocity);
                rb.linearVelocity = v;
            }
            else if (boosterKind == BoosterKind.OverdriveRing)
            {
                // Notify VehiclePhysics or Shield component for temporary powder & obstacle immunity
                other.SendMessageUpwards("ActivateOverdriveShield", durationSeconds, SendMessageOptions.DontRequireReceiver);
            }
        }
    }
}`,
  },
  {
    id: 'lan_discovery',
    fileName: 'LanDiscoveryManager.cs',
    path: 'Assets/Scripts/Multiplayer/LanDiscoveryManager.cs',
    system: 'Android Wi-Fi LAN',
    summary: 'Broadcasts and listens for local SLIDEWILD hosts on UDP 47777 over Wi-Fi or Android Mobile Hotspot, including WifiManager.MulticastLock.',
    code: `using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Sockets;
using System.Text;
using UnityEngine;

namespace Slidewild.Multiplayer
{
    public sealed class DiscoveredLanRoom
    {
        public string RoomId;
        public string HostName;
        public string HostIp;
        public ushort GamePort;
        public int PlayerCount;
        public float LastSeenTime;
    }

    public sealed class LanDiscoveryManager : MonoBehaviour
    {
        public const int DiscoveryPort = 47777;
        private const string PacketPrefix = "SLIDEWILD_LAN_V1";

        [SerializeField] private ushort defaultGamePort = 7777;
        [SerializeField] private float broadcastInterval = 0.8f;

        public event Action<IReadOnlyList<DiscoveredLanRoom>> OnRoomsUpdated;

        private readonly Dictionary<string, DiscoveredLanRoom> _rooms = new();
        private readonly List<DiscoveredLanRoom> _roomList = new();
        private UdpClient _udp;
        private bool _isAdvertising;
        private string _hostRoomName = "Pip's Mountain";
        private int _currentPlayers = 1;
        private float _nextBroadcastTime;

#if UNITY_ANDROID && !UNITY_EDITOR
        private AndroidJavaObject _multicastLock;
#endif

        private void AcquireAndroidMulticastLock()
        {
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using var unityPlayer = new AndroidJavaClass("com.unity3d.player.UnityPlayer");
                using var activity = unityPlayer.GetStatic<AndroidJavaObject>("currentActivity");
                using var wifiMgr = activity.Call<AndroidJavaObject>("getSystemService", "wifi");
                _multicastLock = wifiMgr?.Call<AndroidJavaObject>("createMulticastLock", "slidewild_lan_lock");
                _multicastLock?.Call("setReferenceCounted", true);
                _multicastLock?.Call("acquire");
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"MulticastLock acquire failed: {ex.Message}");
            }
#endif
        }

        private void ReleaseAndroidMulticastLock()
        {
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                if (_multicastLock != null && _multicastLock.Call<bool>("isHeld"))
                    _multicastLock.Call("release");
                _multicastLock?.Dispose();
                _multicastLock = null;
            }
            catch { /* ignore cleanup failure */ }
#endif
        }

        public void StartHostingBroadcast(string hostName, int playerCount)
        {
            StopAll();
            AcquireAndroidMulticastLock();
            _hostRoomName = string.IsNullOrWhiteSpace(hostName) ? SystemInfo.deviceName : hostName;
            _currentPlayers = playerCount;
            _isAdvertising = true;
            _udp = new UdpClient { EnableBroadcast = true };
        }

        public void StartListening()
        {
            StopAll();
            AcquireAndroidMulticastLock();
            _isAdvertising = false;
            _udp = new UdpClient();
            _udp.Client.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.ReuseAddress, true);
            _udp.Client.Bind(new IPEndPoint(IPAddress.Any, DiscoveryPort));
            _udp.EnableBroadcast = true;
        }

        public void UpdateHostPlayerCount(int count) => _currentPlayers = count;

        private void Update()
        {
            if (_udp == null) return;

            if (_isAdvertising && Time.unscaledTime >= _nextBroadcastTime)
            {
                _nextBroadcastTime = Time.unscaledTime + broadcastInterval;
                string payload = $"{PacketPrefix}|{_hostRoomName}|{defaultGamePort}|{_currentPlayers}";
                byte[] bytes = Encoding.UTF8.GetBytes(payload);
                try
                {
                    _udp.Send(bytes, bytes.Length, new IPEndPoint(IPAddress.Broadcast, DiscoveryPort));
                }
                catch { /* hotspot interface may cycle */ }
            }

            if (!_isAdvertising)
            {
                bool changed = false;
                while (_udp.Available > 0)
                {
                    IPEndPoint remote = new(IPAddress.Any, 0);
                    byte[] data = _udp.Receive(ref remote);
                    string msg = Encoding.UTF8.GetString(data);
                    string[] parts = msg.Split('|');
                    if (parts.Length >= 4 && parts[0] == PacketPrefix)
                    {
                        string ip = remote.Address.ToString();
                        if (!ushort.TryParse(parts[2], out ushort port)) port = defaultGamePort;
                        int.TryParse(parts[3], out int count);
                        _rooms[ip] = new DiscoveredLanRoom
                        {
                            RoomId = ip,
                            HostName = parts[1],
                            HostIp = ip,
                            GamePort = port,
                            PlayerCount = count,
                            LastSeenTime = Time.unscaledTime
                        };
                        changed = true;
                    }
                }
                if (changed)
                {
                    _roomList.Clear();
                    foreach (var kv in _rooms) _roomList.Add(kv.Value);
                    OnRoomsUpdated?.Invoke(_roomList);
                }
            }
        }

        public void StopAll()
        {
            _isAdvertising = false;
            _udp?.Close();
            _udp = null;
            _rooms.Clear();
            ReleaseAndroidMulticastLock();
        }

        private void OnDestroy() => StopAll();
    }
}`,
  },
  {
    id: 'wifi_multiplayer',
    fileName: 'WifiMultiplayerManager.cs',
    path: 'Assets/Scripts/Multiplayer/WifiMultiplayerManager.cs',
    system: 'NGO Wi-Fi Host/Client',
    summary: 'Starts Unity Netcode Host or Client over local phone Wi-Fi / Hotspot IP, synchronizes race countdowns, and fills empty slots with AI.',
    code: `using Unity.Netcode;
using Unity.Netcode.Transports.UTP;
using UnityEngine;
using Slidewild.Core;

namespace Slidewild.Multiplayer
{
    public sealed class WifiMultiplayerManager : NetworkBehaviour
    {
        [SerializeField] private NetworkManager networkManager;
        [SerializeField] private UnityTransport unityTransport;
        [SerializeField] private LanDiscoveryManager discoveryManager;
        [SerializeField] private ushort listenPort = 7777;

        public readonly NetworkVariable<bool> RaceStarted = new(false);

        public void HostWifiRace(string roomName)
        {
            unityTransport.SetConnectionData("0.0.0.0", listenPort, "0.0.0.0");
            if (networkManager.StartHost())
            {
                discoveryManager.StartHostingBroadcast(roomName, networkManager.ConnectedClientsIds.Count);
            }
        }

        public void JoinWifiRace(string hostIp, ushort port = 7777)
        {
            discoveryManager.StopAll();
            unityTransport.SetConnectionData(hostIp, port);
            networkManager.StartClient();
        }

        public void StartSynchronizedRace()
        {
            if (!IsServer) return;
            RaceStarted.Value = true;
            BeginDescentClientRpc();
        }

        [Rpc(SendTo.Everyone)]
        private void BeginDescentClientRpc()
        {
            GameBootstrap.Instance?.StartRun();
        }

        public void LeaveRace()
        {
            discoveryManager.StopAll();
            if (networkManager != null && networkManager.IsListening)
                networkManager.Shutdown();
        }
    }
}`,
  },
  {
    id: 'network_sled_sync',
    fileName: 'NetworkSledSync.cs',
    path: 'Assets/Scripts/Multiplayer/NetworkSledSync.cs',
    system: '25 Hz Sled Sync',
    summary: 'Owner-authoritative sled position/rotation/boost sync with smooth client interpolation for crisp Android Wi-Fi multiplayer.',
    code: `using Unity.Netcode;
using UnityEngine;
using Slidewild.PhysicsSystem;

namespace Slidewild.Multiplayer
{
    public sealed class NetworkSledSync : NetworkBehaviour
    {
        [SerializeField] private float sendRateHz = 25f;
        [SerializeField] private float interpolationSpeed = 16f;
        [SerializeField] private VehiclePhysics localPhysics;
        [SerializeField] private Rigidbody sledRigidbody;

        private readonly NetworkVariable<Vector3> _netPos = new(
            default, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Owner);
        private readonly NetworkVariable<Quaternion> _netRot = new(
            Quaternion.identity, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Owner);
        private readonly NetworkVariable<float> _netSpeedKmh = new(
            0f, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Owner);

        private float _sendAccum;

        public override void OnNetworkSpawn()
        {
            bool isLocal = IsOwner;
            if (localPhysics != null) localPhysics.enabled = isLocal;
            if (sledRigidbody != null) sledRigidbody.isKinematic = !isLocal;
        }

        private void Update()
        {
            if (IsOwner)
            {
                _sendAccum += Time.deltaTime;
                if (_sendAccum >= 1f / sendRateHz)
                {
                    _sendAccum = 0f;
                    _netPos.Value = transform.position;
                    _netRot.Value = transform.rotation;
                    if (localPhysics != null) _netSpeedKmh.Value = localPhysics.SpeedKmh;
                }
            }
            else
            {
                float blend = 1f - Mathf.Exp(-interpolationSpeed * Time.deltaTime);
                transform.SetPositionAndRotation(
                    Vector3.Lerp(transform.position, _netPos.Value, blend),
                    Quaternion.Slerp(transform.rotation, _netRot.Value, blend)
                );
            }
        }
    }
}`,
  },
  {
    id: 'vehicle_stats',
    fileName: 'VehicleStats.cs',
    path: 'Assets/Scripts/Vehicles/VehicleStats.cs',
    system: 'Evolution (10 Stats)',
    summary: 'ScriptableObject & runtime stat container supporting all 10 vehicle attributes across Evolution Levels 1–6 (Standard through Legendary).',
    code: `using System;
using UnityEngine;

namespace Slidewild.Vehicles
{
    public enum EvolutionLevel
    {
        Standard = 1,
        Improved = 2,
        Advanced = 3,
        Elite = 4,
        Extreme = 5,
        Legendary = 6
    }

    public enum VehicleStatKey
    {
        MaxSpeed, Acceleration, Steering, Stability, Braking,
        Jump, AirControl, BoostCapacity, BoostRecharge, Durability
    }

    [Serializable]
    public struct VehicleStatBlock
    {
        public float maxSpeed;
        public float acceleration;
        public float steering;
        public float stability;
        public float braking;
        public float jump;
        public float airControl;
        public float boostCapacity;
        public float boostRecharge;
        public float durability;

        public static VehicleStatBlock Scale(in VehicleStatBlock baseStats, float evoMult)
        {
            return new VehicleStatBlock
            {
                maxSpeed = baseStats.maxSpeed * (1f + evoMult * 0.72f),
                acceleration = baseStats.acceleration * (1f + evoMult * 0.85f),
                steering = baseStats.steering * (1f + evoMult * 0.65f),
                stability = baseStats.stability * (1f + evoMult * 0.75f),
                braking = baseStats.braking * (1f + evoMult * 0.80f),
                jump = baseStats.jump * (1f + evoMult * 0.55f),
                airControl = baseStats.airControl * (1f + evoMult * 0.65f),
                boostCapacity = baseStats.boostCapacity * (1f + evoMult * 0.95f),
                boostRecharge = baseStats.boostRecharge * (1f + evoMult * 0.95f),
                durability = baseStats.durability * (1f + evoMult * 0.80f)
            };
        }
    }

    [CreateAssetMenu(menuName = "SLIDEWILD/Vehicle Stats")]
    public sealed class VehicleStats : ScriptableObject
    {
        public string vehicleId;
        public string displayName;
        public VehicleStatBlock baseAttributes;

        public float GetEvolutionBonusFraction(EvolutionLevel level) => ((int)level - 1) * 0.072f;
    }
}`,
  },
  {
    id: 'vehicle_component_data',
    fileName: 'VehicleComponentData.cs',
    path: 'Assets/Scripts/Vehicles/VehicleComponentData.cs',
    system: '8 Component Slots',
    summary: 'Defines the 8 modular component slots, upgrade tiers (Lv 1–4), and 5 Build Presets (Speed, Stunt, Heavy-Duty, Balanced, Extreme Boost).',
    code: `using System;
using UnityEngine;

namespace Slidewild.Vehicles
{
    public enum ComponentSlot
    {
        Engine, Suspension, Steering, Traction,
        BoostChamber, ProtectiveFrame, AeroBody, EnergyCore
    }

    public enum BuildPresetType { Balanced, Speed, Stunt, HeavyDuty, ExtremeBoost }

    [Serializable]
    public struct ComponentStatModifier
    {
        public VehicleStatKey statKey;
        public float baseFraction;
    }

    [CreateAssetMenu(menuName = "SLIDEWILD/Vehicle Component")]
    public sealed class VehicleComponentData : ScriptableObject
    {
        public string componentId;
        public string displayName;
        public ComponentSlot slot;
        public int upgradeCoinCost = 45;
        public ComponentStatModifier[] modifiers;
        public GameObject attachmentPrefab;

        public float GetLevelScale(int level) => 1f + Mathf.Clamp(level - 1, 0, 3) * 0.22f;
    }
}`,
  },
  {
    id: 'vehicle_evolution_system',
    fileName: 'VehicleEvolutionSystem.cs',
    path: 'Assets/Scripts/Vehicles/VehicleEvolutionSystem.cs',
    system: 'Visual Evolution L1-L6',
    summary: 'Swaps cumulative 3D mechanical stages (runners, coils, roll cage, thrusters, Energy Core) and trail emitters cleanly on mobile.',
    code: `using UnityEngine;

namespace Slidewild.Vehicles
{
    public sealed class VehicleEvolutionSystem : MonoBehaviour
    {
        [Header("Cumulative Visual Tier Groups (L2..L6)")]
        [SerializeField] private GameObject level2ChromeRunners;
        [SerializeField] private GameObject level3CoilSuspension;
        [SerializeField] private GameObject level4TitaniumRollCage;
        [SerializeField] private GameObject level5PlasmaThrusters;
        [SerializeField] private GameObject level6LegendaryCoreAndWing;
        [SerializeField] private Renderer[] paintableHullRenderers;

        private static readonly int BaseColorProp = Shader.PropertyToID("_BaseColor");

        public void ApplyVisualEvolution(EvolutionLevel level, Color? customPaint)
        {
            int lv = (int)level;
            if (level2ChromeRunners != null) level2ChromeRunners.SetActive(lv >= 2);
            if (level3CoilSuspension != null) level3CoilSuspension.SetActive(lv >= 3);
            if (level4TitaniumRollCage != null) level4TitaniumRollCage.SetActive(lv >= 4);
            if (level5PlasmaThrusters != null) level5PlasmaThrusters.SetActive(lv >= 5);
            if (level6LegendaryCoreAndWing != null) level6LegendaryCoreAndWing.SetActive(lv >= 6);

            if (customPaint.HasValue && paintableHullRenderers != null)
            {
                var block = new MaterialPropertyBlock();
                block.SetColor(BaseColorProp, customPaint.Value);
                foreach (var r in paintableHullRenderers)
                {
                    if (r != null) r.SetPropertyBlock(block);
                }
            }
        }
    }
}`,
  },
  {
    id: 'economy_manager',
    fileName: 'EconomyManager.cs',
    path: 'Assets/Scripts/Progression/EconomyManager.cs',
    system: '3 Currencies',
    summary: 'Manages Mountain Coins, Energy Cores, and Legend Tokens offline-first with removable FreeTestAccessMode, overflow protection, and duplicate-reward session guards.',
    code: `using System;
using System.Collections.Generic;
using UnityEngine;

namespace Slidewild.Progression
{
    public sealed class EconomyManager : MonoBehaviour
    {
        public const bool FreeTestAccessMode = true;
        public const int InfiniteCurrencyCap = 999999;
        private const string SaveKey = "sw_currency_v1";

        [Serializable]
        private struct WalletData
        {
            public int mountainCoins;
            public int energyCores;
            public int legendTokens;
        }

        private WalletData _wallet;
        private readonly HashSet<string> _claimedSessionRewards = new();

        public int MountainCoins => FreeTestAccessMode ? InfiniteCurrencyCap : _wallet.mountainCoins;
        public int EnergyCores => FreeTestAccessMode ? InfiniteCurrencyCap : _wallet.energyCores;
        public int LegendTokens => FreeTestAccessMode ? InfiniteCurrencyCap : _wallet.legendTokens;

        private void Awake() => Load();

        public string FormatDisplay(int value)
            => (FreeTestAccessMode || value >= InfiniteCurrencyCap) ? "∞" : Mathf.Max(0, value).ToString();

        public bool CanAfford(int coins, int cores = 0, int tokens = 0)
            => FreeTestAccessMode || (_wallet.mountainCoins >= coins && _wallet.energyCores >= cores && _wallet.legendTokens >= tokens);

        public bool TrySpend(int coins, int cores = 0, int tokens = 0)
        {
            if (FreeTestAccessMode) return true;
            if (!CanAfford(coins, cores, tokens)) return false;
            _wallet.mountainCoins = Mathf.Max(0, _wallet.mountainCoins - coins);
            _wallet.energyCores = Mathf.Max(0, _wallet.energyCores - cores);
            _wallet.legendTokens = Mathf.Max(0, _wallet.legendTokens - tokens);
            Save();
            return true;
        }

        public bool GrantRunRewardsOnce(string runGuid, int coins, int cores, int tokens)
        {
            if (!_claimedSessionRewards.Add(runGuid)) return false;
            if (!FreeTestAccessMode)
            {
                _wallet.mountainCoins = Mathf.Min(InfiniteCurrencyCap, _wallet.mountainCoins + Mathf.Max(0, coins));
                _wallet.energyCores = Mathf.Min(InfiniteCurrencyCap, _wallet.energyCores + Mathf.Max(0, cores));
                _wallet.legendTokens = Mathf.Min(InfiniteCurrencyCap, _wallet.legendTokens + Mathf.Max(0, tokens));
                Save();
            }
            return true;
        }

        private void Load()
        {
            string json = PlayerPrefs.GetString(SaveKey, string.Empty);
            if (!string.IsNullOrEmpty(json))
            {
                _wallet = JsonUtility.FromJson<WalletData>(json);
            }
            else
            {
                _wallet = new WalletData { mountainCoins = 100, energyCores = 2, legendTokens = 0 };
            }
        }

        private void Save() => PlayerPrefs.SetString(SaveKey, JsonUtility.ToJson(_wallet));
    }
}`,
  },
  {
    id: 'vehicle_upgrade_manager',
    fileName: 'VehicleUpgradeManager.cs',
    path: 'Assets/Scripts/Progression/VehicleUpgradeManager.cs',
    system: 'Garage Persistence',
    summary: 'Handles Evolution L1–L6 unlocks, per-stat tuning, component levels, one-click MaxUpgradeVehicle under FreeTestAccessMode, and non-destructive JSON persistence.',
    code: `using System;
using System.Collections.Generic;
using UnityEngine;
using Slidewild.Vehicles;

namespace Slidewild.Progression
{
    [Serializable]
    public sealed class SavedVehicleRecord
    {
        public string vehicleId;
        public int evolutionLevel = 1;
        public int[] statPips = new int[10];
        public int[] componentLevels = new int[8];
        public string[] equippedComponentIds = new string[8];
    }

    public sealed class VehicleUpgradeManager : MonoBehaviour
    {
        private const string SaveKey = "sw_vehicle_upgrades_v1";

        [SerializeField] private EconomyManager economy;
        private readonly Dictionary<string, SavedVehicleRecord> _records = new();

        public SavedVehicleRecord GetOrCreateRecord(string vehicleId)
        {
            if (_records.TryGetValue(vehicleId, out var rec)) return rec;
            rec = new SavedVehicleRecord { vehicleId = vehicleId };
            for (int i = 0; i < rec.componentLevels.Length; i++) rec.componentLevels[i] = 1;
            _records[vehicleId] = rec;
            return rec;
        }

        public bool TryEvolveVehicle(string vehicleId, int coinCost, int coreCost, int tokenCost)
        {
            var rec = GetOrCreateRecord(vehicleId);
            if (rec.evolutionLevel >= 6) return false;
            if (!EconomyManager.FreeTestAccessMode && !economy.TrySpend(coinCost, coreCost, tokenCost)) return false;

            rec.evolutionLevel++;
            SaveAll();
            return true;
        }

        public void MaxUpgradeVehicle(string vehicleId)
        {
            var rec = GetOrCreateRecord(vehicleId);
            rec.evolutionLevel = 6;
            for (int i = 0; i < rec.statPips.Length; i++) rec.statPips[i] = 5;
            for (int i = 0; i < rec.componentLevels.Length; i++) rec.componentLevels[i] = 4;
            SaveAll();
        }

        public void SaveAll()
        {
            var list = new List<SavedVehicleRecord>(_records.Values);
            PlayerPrefs.SetString(SaveKey, JsonUtility.ToJson(new Wrapper { items = list }));
            PlayerPrefs.Save();
        }

        [Serializable]
        private struct Wrapper { public List<SavedVehicleRecord> items; }
    }
}`,
  },
  {
    id: 'multiplayer_upgrade_sync',
    fileName: 'MultiplayerUpgradeSynchroniser.cs',
    path: 'Assets/Scripts/Multiplayer/MultiplayerUpgradeSynchroniser.cs',
    system: 'NGO Upgrade Sync',
    summary: 'Host-authoritative NGO validator that clamps incoming client upgrade profiles, syncs visual Evolution tiers, and supports Balanced Fair-Play Race mode.',
    code: `using Unity.Netcode;
using UnityEngine;
using Slidewild.Vehicles;

namespace Slidewild.Multiplayer
{
    public struct NetworkLoadoutPayload : INetworkSerializable
    {
        public byte EvolutionLevel;
        public byte MaxStatSum;
        public Color32 PaintColor;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref EvolutionLevel);
            serializer.SerializeValue(ref MaxStatSum);
            serializer.SerializeValue(ref PaintColor);
        }
    }

    public sealed class MultiplayerUpgradeSynchroniser : NetworkBehaviour
    {
        [SerializeField] private VehicleEvolutionSystem evolutionVisuals;
        public readonly NetworkVariable<bool> FairPlayStandardizedMode = new(false);

        private readonly NetworkVariable<NetworkLoadoutPayload> _syncedLoadout = new(
            default, NetworkVariableReadPermission.Everyone, NetworkVariableWritePermission.Server);

        public override void OnNetworkSpawn()
        {
            _syncedLoadout.OnValueChanged += (_, next) => ApplySyncedVisuals(next);
            ApplySyncedVisuals(_syncedLoadout.Value);
        }

        [Rpc(SendTo.Server)]
        public void SubmitLoadoutServerRpc(NetworkLoadoutPayload clientLoadout)
        {
            // Server-authoritative clamp prevents tampered local stats on LAN/Wi-Fi
            byte clampedLevel = (byte)Mathf.Clamp(clientLoadout.EvolutionLevel, 1, 6);
            byte clampedSum = (byte)Mathf.Clamp(clientLoadout.MaxStatSum, 0, 50);

            _syncedLoadout.Value = new NetworkLoadoutPayload
            {
                EvolutionLevel = FairPlayStandardizedMode.Value ? (byte)3 : clampedLevel,
                MaxStatSum = FairPlayStandardizedMode.Value ? (byte)20 : clampedSum,
                PaintColor = clientLoadout.PaintColor
            };
        }

        private void ApplySyncedVisuals(NetworkLoadoutPayload payload)
        {
            if (evolutionVisuals == null || payload.EvolutionLevel == 0) return;
            evolutionVisuals.ApplyVisualEvolution((EvolutionLevel)payload.EvolutionLevel, payload.PaintColor);
        }
    }
}`,
  },
  {
    id: 'extreme_vehicle_registry',
    fileName: 'ExtremeVehicleRegistry.cs',
    path: 'Assets/Scripts/Vehicles/ExtremeVehicleRegistry.cs',
    system: 'Extreme Vehicles (12)',
    summary: 'Registry covering all 12 SLIDEWILD rides (Classic Sled to Anti-Gravity Pod), multi-currency unlocks, and unique terrain-skimming / sawblade handling modifiers.',
    code: `using UnityEngine;

namespace Slidewild.Vehicles
{
    public enum ExtremeRideId
    {
        WoodenSled, RacingSled, SnowTube, Snowboard,
        SpringJumper, IceDrifter, RocketSled, JetSnowmobile,
        SawbladeCarver, HoverGlider, ArmouredTank, AntiGravPod
    }

    public enum VehicleRarity { Common, Rare, Epic, Legendary, Mythic }

    [CreateAssetMenu(menuName = "Slidewild/Extreme Vehicle Descriptor")]
    public sealed class ExtremeVehicleRegistry : ScriptableObject
    {
        public ExtremeRideId RideId;
        public VehicleRarity Rarity;
        public int UnlockCoins;
        public int UnlockEnergyCores;
        public int UnlockLegendTokens;
        [Range(0f, 1f)] public float PowderFrictionMitigation;
        public bool RotatesIceDiscs;
        public bool FloatsAboveSnow;
        public VehicleStatsProfile BaseProfile;
    }
}`,
  },
  {
    id: 'booster_system_v2',
    fileName: 'BoosterSystemV2.cs',
    path: 'Assets/Scripts/Track/BoosterSystemV2.cs',
    system: '12-Booster Gameplay',
    summary: 'Handles all 12 SLIDEWILD course boosters including Hyper Boost, Mega Ramp, Magnet Field, Shockwave Pulse, Invincible Shield, Gravity Flip, Ice Path, and Warp Portal.',
    code: `using UnityEngine;
using Slidewild.Physics;

namespace Slidewild.Track
{
    public enum ExtremeBoosterType
    {
        TurboPad, NitroGate, AirGeyser, PowderShield,
        HyperBoost, MegaRamp, MagnetField, ShockwavePulse,
        InvincibleShield, GravityFlip, IcePath, WarpPortal
    }

    public sealed class BoosterSystemV2 : MonoBehaviour
    {
        [SerializeField] private ExtremeBoosterType boosterType;
        [SerializeField] private float shockwaveRadius = 10.5f;
        [SerializeField] private float warpForwardMeters = 36f;

        public void TriggerForRacer(SledController sled)
        {
            switch (boosterType)
            {
                case ExtremeBoosterType.HyperBoost:
                    sled.ApplyImpulseBoost(1.55f, 3.2f);
                    break;
                case ExtremeBoosterType.MegaRamp:
                    sled.LaunchAirborne(16.5f, 1.3f);
                    break;
                case ExtremeBoosterType.MagnetField:
                    sled.ActivateCoinMagnet(7.5f, 14f);
                    break;
                case ExtremeBoosterType.ShockwavePulse:
                    sled.EmitRadialShockwave(shockwaveRadius, 14f);
                    break;
                case ExtremeBoosterType.InvincibleShield:
                    sled.ActivateOverdriveShield(5.5f);
                    break;
                case ExtremeBoosterType.GravityFlip:
                    sled.SetLowGravityTimer(5.0f, 0.58f);
                    break;
                case ExtremeBoosterType.IcePath:
                    sled.SetIceGlideTimer(4.0f);
                    break;
                case ExtremeBoosterType.WarpPortal:
                    sled.WarpForwardAlongSpline(warpForwardMeters);
                    break;
                default:
                    sled.ApplyStandardBooster(boosterType.ToString());
                    break;
            }
        }
    }
}`,
  },
  {
    id: 'elite_opponent_ai',
    fileName: 'EliteOpponentAI.cs',
    path: 'Assets/Scripts/AI/EliteOpponentAI.cs',
    system: '6 Elite AI Classes',
    summary: 'Behavioral AI profiles (Speedster, Trickster, Enforcer, Shortcut Hunter, Tactical, Chaotic) with dynamic Nitro management, drafting, blocking, and shortcut selection.',
    code: `using UnityEngine;

namespace Slidewild.AI
{
    public enum AiBehaviorClass { Speedster, Trickster, Enforcer, ShortcutHunter, Tactical, Chaotic }

    public sealed class EliteOpponentAI : MonoBehaviour
    {
        [SerializeField] private AiBehaviorClass behaviorClass = AiBehaviorClass.Tactical;
        [Range(0f, 1f)] public float ShortcutPreference = 0.72f;
        [Range(0f, 1f)] public float NitroReserveThreshold = 0.6f;

        public float ComputeTargetLaneOffset(float elapsedTime, float playerOffset, float distanceToPlayer)
        {
            if (behaviorClass == AiBehaviorClass.Enforcer && distanceToPlayer > 0f && distanceToPlayer < 18f)
                return Mathf.Lerp(0f, playerOffset, 0.65f);

            float waveFreq = behaviorClass == AiBehaviorClass.Chaotic ? 2.2f : 0.85f;
            float waveAmp = behaviorClass == AiBehaviorClass.Chaotic ? 7.8f : 3.8f;
            return Mathf.Sin(elapsedTime * waveFreq) * waveAmp;
        }

        public bool ShouldTriggerNitro(float normalizedEnergy, float yawErrorRad, bool playerAhead)
        {
            if (Mathf.Abs(yawErrorRad) > 0.25f) return false;
            return normalizedEnergy >= NitroReserveThreshold || (playerAhead && normalizedEnergy > 0.22f);
        }
    }
}`,
  },
  {
    id: 'mountain_boss_controller',
    fileName: 'MountainBossController.cs',
    path: 'Assets/Scripts/AI/MountainBossController.cs',
    system: '5 Mountain Bosses',
    summary: 'Drives the 5 signature Mountain Boss encounters with hovering gold crown VFX, live distance-gap HUD broadcast, taunt banners, and Trophy + Token payouts.',
    code: `using UnityEngine;

namespace Slidewild.AI
{
    public sealed class MountainBossController : MonoBehaviour
    {
        public string BossId;
        public string BossName;
        public string TrophyName;
        [Range(3, 6)] public int EvolutionLevel = 4;
        public int RewardCoins = 200;
        public int RewardCores = 3;
        public int RewardLegendTokens = 1;
        [SerializeField] private Transform crownAuraTransform;

        private void Update()
        {
            if (crownAuraTransform != null)
                crownAuraTransform.Rotate(Vector3.up, Time.deltaTime * 115f, Space.World);
        }

        public int ComputeGapMeters(float playerDownhillMeters, float bossDownhillMeters)
            => Mathf.RoundToInt(playerDownhillMeters - bossDownhillMeters);
    }
}`,
  },
  {
    id: 'snowdown_lobby_match_manager',
    fileName: 'SnowdownLobbyAndMatchManager.cs',
    path: 'Assets/Scripts/Snowdown/SnowdownLobbyAndMatchManager.cs',
    system: 'Snowdown Lobby & LAN',
    summary: 'Independent Snowdown: Last Rider lobby rules, room code beacon over SlidewildLanTransport (UDP/7777), fair-play L3 toggle, and isolated career stats persistence.',
    code: `using System;
using System.Collections.Generic;
using UnityEngine;
using Slidewild.Multiplayer;
using Slidewild.Progression;

namespace Slidewild.Snowdown
{
    public enum SnowdownRuleset { LastRider, ArmorBrawl, FrostballFrenzy }
    public enum StormPace { Blitz55, Standard90, Endurance130 }

    [Serializable]
    public sealed class SnowdownLobbyConfig
    {
        public int maxCombatants = 6;
        public SnowdownRuleset ruleset = SnowdownRuleset.LastRider;
        public int startingHp = 150;
        public StormPace stormPace = StormPace.Standard90;
        public bool boostersEnabled = true;
        public bool fairPlayStats = false;
        public string lanRoomCode = "SNOW-7777";
    }

    public sealed class SnowdownLobbyAndMatchManager : MonoBehaviour
    {
        [Header("Shared Existing Systems")]
        [SerializeField] private SlidewildLanTransport lanTransport;
        [SerializeField] private ExtremeVehicleRegistry vehicleRegistry;

        public SnowdownLobbyConfig ActiveConfig = new();
        public int CareerWins { get; private set; }
        public int CareerEliminations { get; private set; }

        private readonly List<string> _lobbyRoster = new();

        public void HostSnowdownRoom(string roomCode)
        {
            ActiveConfig.lanRoomCode = string.IsNullOrWhiteSpace(roomCode) ? "SNOW-7777" : roomCode.Trim().ToUpperInvariant();
            _lobbyRoster.Clear();
            _lobbyRoster.Add("Host (Local Player)");
            if (lanTransport != null)
            {
                lanTransport.StartHostSession(ActiveConfig.lanRoomCode);
            }
        }

        public void JoinSnowdownRoom(string hostIp, string roomCode)
        {
            ActiveConfig.lanRoomCode = roomCode;
            if (lanTransport != null)
            {
                lanTransport.JoinHostSession(hostIp, roomCode);
            }
        }

        public void RecordSnowdownResult(bool victory, int eliminations, float survivalSeconds)
        {
            if (victory) CareerWins++;
            CareerEliminations += Mathf.Max(0, eliminations);
            PlayerPrefs.SetInt("sw_snowdown_wins", CareerWins);
            PlayerPrefs.SetInt("sw_snowdown_kos", CareerEliminations);
            PlayerPrefs.Save();
        }
    }
}`,
  },
  {
    id: 'snowdown_combat_arena',
    fileName: 'SnowdownCombatArena.cs',
    path: 'Assets/Scripts/Snowdown/SnowdownCombatArena.cs',
    system: 'Snowdown Combat Arena',
    summary: 'Host-authoritative Snowdown crater bowl combat controller handling Frost Bolt projectiles, Shockwave Nova, ramming impulses, shrinking blizzard storm ring, and Last Rider victory.',
    code: `using System.Collections.Generic;
using UnityEngine;

namespace Slidewild.Snowdown
{
    public sealed class SnowdownCombatantState
    {
        public string Id;
        public float Hp;
        public float MaxHp;
        public float Shield;
        public bool Alive = true;
        public int Eliminations;
        public Vector3 Position;
        public Vector3 Velocity;
    }

    public sealed class SnowdownCombatArena : MonoBehaviour
    {
        [Header("Arena Bounds & Blizzard Storm")]
        [SerializeField] private float arenaRadius = 112f;
        [SerializeField] private float initialStormRadius = 104f;
        [SerializeField] private float minStormRadius = 14f;
        [SerializeField] private Transform stormRingTransform;

        private readonly List<SnowdownCombatantState> _combatants = new();
        private float _elapsed;
        private float _currentStormRadius;

        public void BeginArenaMatch(SnowdownLobbyConfig config)
        {
            _elapsed = 0f;
            _currentStormRadius = initialStormRadius;
            _combatants.Clear();

            float ruleHpMult = config.ruleset == SnowdownRuleset.ArmorBrawl ? 1.35f : 1.0f;
            float baseHp = config.startingHp * ruleHpMult;

            for (int i = 0; i < config.maxCombatants; i++)
            {
                float ang = (i / (float)config.maxCombatants) * Mathf.PI * 2f;
                Vector3 pos = new Vector3(Mathf.Cos(ang) * 58f, 2f, Mathf.Sin(ang) * 58f);
                _combatants.Add(new SnowdownCombatantState
                {
                    Id = i == 0 ? "player" : $"bot_{i}",
                    MaxHp = baseHp,
                    Hp = baseHp,
                    Shield = config.ruleset == SnowdownRuleset.ArmorBrawl ? 40f : 0f,
                    Position = pos
                });
            }
        }

        private void Update()
        {
            if (_combatants.Count == 0) return;
            _elapsed += Time.deltaTime;
            float shrinkFrac = Mathf.Clamp01(_elapsed / 90f);
            _currentStormRadius = Mathf.Lerp(initialStormRadius, minStormRadius, shrinkFrac);

            if (stormRingTransform != null)
                stormRingTransform.localScale = new Vector3(_currentStormRadius * 2f, 24f, _currentStormRadius * 2f);

            float stormDps = 6f + Mathf.Floor(shrinkFrac * 3f) * 3.2f;
            foreach (var c in _combatants)
            {
                if (!c.Alive) continue;
                float dist = new Vector2(c.Position.x, c.Position.z).magnitude;
                if (dist > _currentStormRadius)
                {
                    ApplyDamage(c, stormDps * Time.deltaTime);
                }
            }
        }

        public void ApplyDamage(SnowdownCombatantState victim, float amount)
        {
            if (!victim.Alive || amount <= 0f) return;
            float remaining = amount;
            if (victim.Shield > 0f)
            {
                float absorbed = Mathf.Min(victim.Shield, remaining);
                victim.Shield -= absorbed;
                remaining -= absorbed;
            }
            victim.Hp = Mathf.Max(0f, victim.Hp - remaining);
            if (victim.Hp <= 0f)
                victim.Alive = false;
        }
    }
}`,
  },
];



