using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using TMPro;

namespace SimplePendulumLab
{
    /// <summary>
    /// Complete Desktop, Laptop & VR Locomotion and Interaction Controller.
    /// Dual Compatibility:
    /// 1. VR Headset:
    ///    - Left Controller Thumbstick: Smooth continuous walking in head direction
    ///    - Right Controller Thumbstick: 45° Snap Turning
    ///    - Direct Hand Grab & Far Ray Laser for Pendulum & Interactive Wall Boards
    /// 2. Desktop / Laptop Game Window:
    ///    - WASD / Arrow Keys walking & Left Shift sprint
    ///    - Hold Right Mouse Button or Tab for 360° mouse look
    ///    - Left-Click and Drag Pendulum Bob along swing plane
    ///    - Left-Click 3D Table Buttons & Interactive Wall Boards
    ///    - Beautiful, Professional High-Tech Cyber-Lab Telemetry Banner
    ///    - Hotkeys: [1] Start, [2] Pause, [3] Reset, [R] Record Trial, [G] Gravity, [L] Length, [M] Mass, [V] Views, [H] Toggle HUD
    /// </summary>
    public class DesktopLabController : MonoBehaviour
    {
        [Header("Movement Settings")]
        public float walkSpeed = 2.4f;
        public float sprintSpeed = 4.5f;
        public float mouseSensitivity = 2.5f;

        [Header("View Presets")]
        public Transform playerOrigin;
        public Camera playerCamera;

        [Header("Connected Lab Systems")]
        public PendulumPhysics physics;
        public StopwatchTimer stopwatch;
        public XRPendulumInteractable pendulumInteractable;
        public ExperimentManager experimentManager;

        [Header("HUD Display")]
        public bool showDesktopHUD = true;

        private CharacterController characterController;
        private float pitch = 5f;
        private float yaw = 180f;
        private bool isCursorLocked = false;
        private int currentViewIndex = 0;

        // VR Controllers Polling
        private UnityEngine.XR.InputDevice leftController;
        private UnityEngine.XR.InputDevice rightController;
        private bool hasSnapTurned = false;

        private readonly Vector3[] viewPositions = new Vector3[]
        {
            new Vector3(0.0f, 0.0f, 1.85f),    // 0: Front Demonstration Table Overview
            new Vector3(-0.85f, 0.0f, 1.70f),  // 1: Close Table Stand Controls
            new Vector3(-2.20f, 0.0f, 0.50f),  // 2: Left Wall: Recorded Trials Data Table
            new Vector3(2.20f, 0.0f, 0.50f),   // 3: Right Wall: Interactive Quiz & Learning Board
            new Vector3(0.0f, 0.0f, 3.20f)     // 4: Full Laboratory Overview
        };
        private readonly float[] viewYaws = new float[] { 180f, 180f, 270f, 90f, 180f };
        private readonly float[] viewPitches = new float[] { 5f, 0f, 0f, 0f, 12f };

        private void Start()
        {
            if (playerOrigin == null)
            {
                var xrOrigin = GameObject.Find("XR Origin (VR)");
                if (xrOrigin != null) playerOrigin = xrOrigin.transform;
                else playerOrigin = transform;
            }

            if (playerCamera == null)
            {
                playerCamera = Camera.main;
            }

            if (characterController == null && playerOrigin != null)
            {
                characterController = playerOrigin.GetComponent<CharacterController>();
            }

            if (physics == null) physics = FindAnyObjectByType<PendulumPhysics>();
            if (stopwatch == null) stopwatch = FindAnyObjectByType<StopwatchTimer>();
            if (pendulumInteractable == null) pendulumInteractable = FindAnyObjectByType<XRPendulumInteractable>();
            if (experimentManager == null) experimentManager = FindAnyObjectByType<ExperimentManager>();

            if (playerOrigin != null) yaw = playerOrigin.eulerAngles.y;
            if (playerCamera != null)
            {
                Transform camParent = playerCamera.transform.parent;
                if (camParent != null && camParent.localPosition.y < 0.5f)
                {
                    camParent.localPosition = new Vector3(camParent.localPosition.x, 1.55f, camParent.localPosition.z);
                }
                else if (playerCamera.transform.localPosition.y < 0.5f && (camParent == null || camParent == playerOrigin))
                {
                    playerCamera.transform.localPosition = new Vector3(playerCamera.transform.localPosition.x, 1.55f, playerCamera.transform.localPosition.z);
                }

                pitch = playerCamera.transform.localEulerAngles.x;
                if (pitch > 180f) pitch -= 360f;
            }
        }

        private void Update()
        {
            HandleLocomotion();
            HandleMouseLook();
            HandleMouseInteraction();
            HandleKeyboardShortcuts();
        }

        private void UpdateXRControllers()
        {
            if (!leftController.isValid)
            {
                var lefts = new List<UnityEngine.XR.InputDevice>();
                UnityEngine.XR.InputDevices.GetDevicesWithCharacteristics(
                    UnityEngine.XR.InputDeviceCharacteristics.Left | UnityEngine.XR.InputDeviceCharacteristics.Controller, lefts);
                if (lefts.Count > 0)
                {
                    leftController = lefts[0];
                }
                else
                {
                    var all = new List<UnityEngine.XR.InputDevice>();
                    UnityEngine.XR.InputDevices.GetDevices(all);
                    foreach (var d in all)
                    {
                        if ((d.characteristics & UnityEngine.XR.InputDeviceCharacteristics.Left) != 0)
                        {
                            leftController = d;
                            break;
                        }
                    }
                }
            }

            if (!rightController.isValid)
            {
                var rights = new List<UnityEngine.XR.InputDevice>();
                UnityEngine.XR.InputDevices.GetDevicesWithCharacteristics(
                    UnityEngine.XR.InputDeviceCharacteristics.Right | UnityEngine.XR.InputDeviceCharacteristics.Controller, rights);
                if (rights.Count > 0)
                {
                    rightController = rights[0];
                }
                else
                {
                    var all = new List<UnityEngine.XR.InputDevice>();
                    UnityEngine.XR.InputDevices.GetDevices(all);
                    foreach (var d in all)
                    {
                        if ((d.characteristics & UnityEngine.XR.InputDeviceCharacteristics.Right) != 0)
                        {
                            rightController = d;
                            break;
                        }
                    }
                }
            }
        }

        private void HandleLocomotion()
        {
            if (playerOrigin == null || playerCamera == null) return;

            UpdateXRControllers();

            // 1. Keyboard WASD Input
            float horizontal = Input.GetAxis("Horizontal");
            float vertical = Input.GetAxis("Vertical");

            // 2. VR Left Controller Thumbstick Locomotion
            if (leftController.isValid)
            {
                if (leftController.TryGetFeatureValue(UnityEngine.XR.CommonUsages.primary2DAxis, out Vector2 vrLeftAxis) ||
                    leftController.TryGetFeatureValue(UnityEngine.XR.CommonUsages.secondary2DAxis, out vrLeftAxis))
                {
                    if (vrLeftAxis.sqrMagnitude > 0.04f)
                    {
                        horizontal = vrLeftAxis.x;
                        vertical = vrLeftAxis.y;
                    }
                }
            }

            // 3. VR Right Controller Thumbstick Snap Turning (45 deg)
            if (rightController.isValid)
            {
                if (rightController.TryGetFeatureValue(UnityEngine.XR.CommonUsages.primary2DAxis, out Vector2 vrRightAxis) ||
                    rightController.TryGetFeatureValue(UnityEngine.XR.CommonUsages.secondary2DAxis, out vrRightAxis))
                {
                    if (!hasSnapTurned && Mathf.Abs(vrRightAxis.x) > 0.65f)
                    {
                        float deltaYaw = vrRightAxis.x > 0 ? 45f : -45f;
                        yaw += deltaYaw;
                        playerOrigin.rotation = Quaternion.Euler(0f, yaw, 0f);
                        hasSnapTurned = true;
                    }
                    else if (Mathf.Abs(vrRightAxis.x) < 0.2f)
                    {
                        hasSnapTurned = false;
                    }
                }
            }

            // Keyboard snap turn shortcuts [Q] and [E]
            if (Input.GetKeyDown(KeyCode.Q))
            {
                yaw -= 45f;
                playerOrigin.rotation = Quaternion.Euler(0f, yaw, 0f);
            }
            else if (Input.GetKeyDown(KeyCode.E))
            {
                yaw += 45f;
                playerOrigin.rotation = Quaternion.Euler(0f, yaw, 0f);
            }

            // Apply movement in camera forward direction
            if (Mathf.Abs(horizontal) > 0.01f || Mathf.Abs(vertical) > 0.01f)
            {
                Vector3 camForward = playerCamera.transform.forward;
                camForward.y = 0f;
                camForward.Normalize();

                Vector3 camRight = playerCamera.transform.right;
                camRight.y = 0f;
                camRight.Normalize();

                Vector3 moveDir = (camForward * vertical + camRight * horizontal).normalized;
                float currentSpeed = Input.GetKey(KeyCode.LeftShift) ? sprintSpeed : walkSpeed;

                if (characterController != null && characterController.enabled)
                {
                    characterController.Move(moveDir * currentSpeed * Time.deltaTime + Vector3.down * 9.81f * Time.deltaTime);
                }
                else
                {
                    playerOrigin.position += moveDir * currentSpeed * Time.deltaTime;
                    playerOrigin.position = new Vector3(playerOrigin.position.x, 0f, playerOrigin.position.z);
                }
            }
        }

        private void HandleMouseLook()
        {
            if (playerOrigin == null || playerCamera == null) return;

            // Toggle cursor lock with Tab
            if (Input.GetKeyDown(KeyCode.Tab))
            {
                isCursorLocked = !isCursorLocked;
                Cursor.lockState = isCursorLocked ? CursorLockMode.Locked : CursorLockMode.None;
                Cursor.visible = !isCursorLocked;
            }

            // Look around either when cursor is locked or when holding Right Mouse Button
            if (isCursorLocked || Input.GetMouseButton(1))
            {
                float mouseX = Input.GetAxis("Mouse X") * mouseSensitivity;
                float mouseY = Input.GetAxis("Mouse Y") * mouseSensitivity;

                yaw += mouseX;
                pitch = Mathf.Clamp(pitch - mouseY, -80f, 80f);

                playerOrigin.rotation = Quaternion.Euler(0f, yaw, 0f);
                playerCamera.transform.localRotation = Quaternion.Euler(pitch, 0f, 0f);
            }
        }

        private void HandleMouseInteraction()
        {
            if (playerCamera == null) playerCamera = Camera.main;
            if (playerCamera == null) return;

            // If mouse is over standard UI elements, let UI receive it
            if (EventSystem.current != null && EventSystem.current.IsPointerOverGameObject())
                return;

            Ray ray = playerCamera.ScreenPointToRay(Input.mousePosition);

            // Left Click Down in 3D scene
            if (Input.GetMouseButtonDown(0))
            {
                if (Physics.Raycast(ray, out RaycastHit hit, 25f))
                {
                    // 1. Check if clicked pendulum bob or string
                    var interactable = hit.collider.GetComponentInParent<XRPendulumInteractable>();
                    if (interactable != null)
                    {
                        interactable.BeginMouseDrag();
                        return;
                    }

                    // 2. Check if clicked a physical push button
                    var pushBtn = hit.collider.GetComponentInParent<XRPhysicalPushButton>();
                    if (pushBtn != null)
                    {
                        pushBtn.PressButtonDesktop();
                        return;
                    }

                    // 3. Check if clicked UI button on WorldSpace Canvas
                    var uiBtn = hit.collider.GetComponentInParent<UnityEngine.UI.Button>();
                    if (uiBtn != null && uiBtn.interactable)
                    {
                        uiBtn.onClick.Invoke();
                        return;
                    }
                }
            }
            // Release Bob
            else if (Input.GetMouseButtonUp(0))
            {
                if (pendulumInteractable != null)
                {
                    pendulumInteractable.EndMouseDrag();
                }
            }
        }

        private void HandleKeyboardShortcuts()
        {
            // [H]: Toggle HUD
            if (Input.GetKeyDown(KeyCode.H))
            {
                showDesktopHUD = !showDesktopHUD;
            }

            // [1]: Start
            if (Input.GetKeyDown(KeyCode.Alpha1) || Input.GetKeyDown(KeyCode.Keypad1))
            {
                if (physics != null) physics.StartOscillation();
                if (stopwatch != null) stopwatch.StartTiming();
                if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
            }

            // [2]: Pause / Resume
            if (Input.GetKeyDown(KeyCode.Alpha2) || Input.GetKeyDown(KeyCode.Keypad2))
            {
                if (physics != null)
                {
                    physics.TogglePause();
                    if (stopwatch != null)
                    {
                        if (physics.isPaused) stopwatch.StopTiming();
                        else stopwatch.StartTiming();
                    }
                    if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                }
            }

            // [3]: Reset
            if (Input.GetKeyDown(KeyCode.Alpha3) || Input.GetKeyDown(KeyCode.Keypad3))
            {
                if (physics != null)
                {
                    physics.ResetSimulation();
                    if (stopwatch != null) stopwatch.ResetStopwatch();
                    if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                }
            }

            // [R]: Record Trial into Notebook Table
            if (Input.GetKeyDown(KeyCode.R))
            {
                RecordCurrentTrial();
            }

            // [G]: Cycle Gravity Preset
            if (Input.GetKeyDown(KeyCode.G))
            {
                CycleGravity();
            }

            // [L]: Cycle Length
            if (Input.GetKeyDown(KeyCode.L))
            {
                CycleLength();
            }

            // [M]: Cycle Mass
            if (Input.GetKeyDown(KeyCode.M))
            {
                CycleMass();
            }

            // [V]: Cycle Camera Viewpoints
            if (Input.GetKeyDown(KeyCode.V))
            {
                CycleCameraView();
            }
        }

        public void CycleCameraView()
        {
            currentViewIndex = (currentViewIndex + 1) % viewPositions.Length;
            SetCameraView(currentViewIndex);
        }

        public void RecordCurrentTrial()
        {
            if (experimentManager == null) experimentManager = FindAnyObjectByType<ExperimentManager>();
            if (experimentManager != null)
            {
                experimentManager.RecordCurrentTrial();
                if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlaySuccess();
            }
        }

        public void SetCameraView(int index)
        {
            if (playerOrigin == null) return;
            index = Mathf.Clamp(index, 0, viewPositions.Length - 1);
            currentViewIndex = index;
            playerOrigin.position = viewPositions[index];
            yaw = viewYaws[index];
            pitch = viewPitches[index];
            playerOrigin.rotation = Quaternion.Euler(0f, yaw, 0f);
            if (playerCamera != null)
            {
                playerCamera.transform.localRotation = Quaternion.Euler(pitch, 0f, 0f);
            }
        }

        public void CycleGravity()
        {
            if (physics == null) return;
            float[] gVals = new float[] { 9.81f, 1.62f, 3.71f, 24.79f };
            int next = 0;
            for (int i = 0; i < gVals.Length; i++)
            {
                if (Mathf.Abs(physics.gravity - gVals[i]) < 0.1f) { next = (i + 1) % gVals.Length; break; }
            }
            physics.SetGravity(gVals[next]);
            if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayNarration("gravity_changed");
        }

        public void CycleLength()
        {
            if (physics == null) return;
            float[] lVals = new float[] { 0.40f, 0.60f, 0.80f, 1.00f, 1.20f };
            int next = 0;
            for (int i = 0; i < lVals.Length; i++)
            {
                if (Mathf.Abs(physics.length - lVals[i]) < 0.05f) { next = (i + 1) % lVals.Length; break; }
            }
            physics.SetLength(lVals[next]);
            if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayNarration("length_experiment");
        }

        public void CycleMass()
        {
            if (physics == null) return;
            float[] mVals = new float[] { 0.20f, 0.50f, 1.00f, 1.50f };
            int next = 0;
            for (int i = 0; i < mVals.Length; i++)
            {
                if (Mathf.Abs(physics.mass - mVals[i]) < 0.05f) { next = (i + 1) % mVals.Length; break; }
            }
            physics.SetMass(mVals[next]);
            if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayNarration("mass_experiment");
        }

        #region Professional OnGUI Scientific HUD Banner
        private void OnGUI()
        {
            if (!showDesktopHUD)
            {
                GUI.color = new Color(1f, 1f, 1f, 0.65f);
                GUI.Label(new Rect(12, 10, 260, 25), "Press [H] for Professional Controls HUD");
                return;
            }

            int sw = Screen.width;
            int sh = Screen.height;

            // 1. Sleek Glassmorphism Top Banner
            int hudH = 82;
            Rect hudRect = new Rect(10, 8, sw - 20, hudH);

            // Dark frosted glass background
            GUI.color = new Color(0.04f, 0.08f, 0.13f, 0.94f);
            GUI.Box(hudRect, GUIContent.none);

            // Glowing cyan accent line at bottom of HUD
            GUI.color = new Color(0.0f, 0.85f, 1.0f, 0.9f);
            GUI.DrawTexture(new Rect(10, 8 + hudH - 2, sw - 20, 2), Texture2D.whiteTexture);
            GUI.color = Color.white;

            // Live physics calculations
            string gName = physics != null ? (physics.gravity < 2f ? "Moon" : physics.gravity < 5f ? "Mars" : physics.gravity > 20f ? "Jupiter" : "Earth") : "Earth";
            float curAngle = physics != null ? physics.ThetaDeg : 15.0f;
            float curLen = physics != null ? physics.length : 0.80f;
            float curMass = physics != null ? physics.mass : 0.50f;
            float curGrav = physics != null ? physics.gravity : 9.81f;
            float curTime = stopwatch != null ? stopwatch.ElapsedTime : 0f;
            int oscCount = stopwatch != null ? stopwatch.OscillationCount : 0;
            float expT = (stopwatch != null && stopwatch.ExperimentalPeriod > 0) ? stopwatch.ExperimentalPeriod : 0f;
            float theoT = (physics != null && physics.gravity > 0) ? (2f * Mathf.PI * Mathf.Sqrt(physics.length / physics.gravity)) : 1.794f;
            float errPercent = (expT > 0) ? Mathf.Abs(expT - theoT) / theoT * 100f : 0f;

            // Responsive Metric Cards Layout
            float startX = 20;
            float startY = 14;

            float card1W = Mathf.Clamp(sw * 0.09f, 95f, 115f);
            float card2W = Mathf.Clamp(sw * 0.12f, 130f, 155f);
            float card3W = Mathf.Clamp(sw * 0.15f, 160f, 195f);
            float card4W = Mathf.Clamp(sw * 0.16f, 170f, 210f);

            // Card 1: Live Angle
            Rect card1 = new Rect(startX, startY, card1W, 64);
            DrawMetricCard(card1, "ANGLE (θ)", $"{curAngle:F1}°", "#00F0FF", (physics != null && physics.isRunning) ? "<color=#22C55E>● Oscillating</color>" : "<color=#FBBF24>○ At Rest</color>");

            // Card 2: Chronometer
            Rect card2 = new Rect(startX + card1W + 6, startY, card2W, 64);
            DrawMetricCard(card2, "CHRONOMETER", $"{curTime:F2} s", "#FBBF24", $"Oscillations: {oscCount}/10");

            // Card 3: Period Comparison
            Rect card3 = new Rect(startX + card1W + card2W + 12, startY, card3W, 64);
            string expStr = expT > 0 ? $"{expT:F3}s" : "-- s";
            string errStr = expT > 0 ? $"<color=#22C55E>Err: {errPercent:F2}%</color>" : "Target: 10 Osc";
            DrawMetricCard(card3, "PERIOD (T)", $"{expStr} / {theoT:F3}s", "#38BDF8", errStr);

            // Card 4: Config Parameters
            Rect card4 = new Rect(startX + card1W + card2W + card3W + 18, startY, card4W, 64);
            DrawMetricCard(card4, "PARAMETERS", $"L:{curLen:F2}m | m:{curMass:F2}kg", "#E2E8F0", $"g: {curGrav:F2} ({gName})");

            // Layout Right: 6 Action Buttons
            float totalCardsW = startX + card1W + card2W + card3W + card4W + 24;
            float btnAreaStart = Mathf.Max(totalCardsW, sw - 510);
            float btnW = Mathf.Clamp((sw - btnAreaStart - 24) / 6f, 65f, 82f);
            float btnY = startY + 12;
            float btnH = 40;

            if (DrawStyledButton(new Rect(btnAreaStart + 0 * (btnW + 4), btnY, btnW, btnH), "▶ START", "[1]", new Color(0.06f, 0.55f, 0.28f)))
            {
                if (physics != null) physics.StartOscillation();
                if (stopwatch != null) stopwatch.StartTiming();
                if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
            }

            if (DrawStyledButton(new Rect(btnAreaStart + 1 * (btnW + 4), btnY, btnW, btnH), "⏸ PAUSE", "[2]", new Color(0.85f, 0.55f, 0.05f)))
            {
                if (physics != null)
                {
                    physics.TogglePause();
                    if (stopwatch != null)
                    {
                        if (physics.isPaused) stopwatch.StopTiming();
                        else stopwatch.StartTiming();
                    }
                    if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                }
            }

            if (DrawStyledButton(new Rect(btnAreaStart + 2 * (btnW + 4), btnY, btnW, btnH), "↺ RESET", "[3]", new Color(0.80f, 0.15f, 0.15f)))
            {
                if (physics != null)
                {
                    physics.ResetSimulation();
                    if (stopwatch != null) stopwatch.ResetStopwatch();
                    if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                }
            }

            if (DrawStyledButton(new Rect(btnAreaStart + 3 * (btnW + 4), btnY, btnW, btnH), "📝 RECORD", "[R]", new Color(0.0f, 0.60f, 0.85f)))
            {
                RecordCurrentTrial();
            }

            if (DrawStyledButton(new Rect(btnAreaStart + 4 * (btnW + 4), btnY, btnW, btnH), "🌍 GRAV", "[G]", new Color(0.15f, 0.40f, 0.85f)))
            {
                CycleGravity();
            }

            if (DrawStyledButton(new Rect(btnAreaStart + 5 * (btnW + 4), btnY, btnW, btnH), "🎥 VIEW", "[V]", new Color(0.45f, 0.25f, 0.80f)))
            {
                CycleCameraView();
            }

            // Bottom Navigation Pill
            int pillW = Mathf.Min(820, sw - 40);
            int pillH = 36;
            Rect pillRect = new Rect((sw - pillW) / 2, sh - pillH - 12, pillW, pillH);

            GUI.color = new Color(0.04f, 0.08f, 0.13f, 0.90f);
            GUI.Box(pillRect, GUIContent.none);
            GUI.color = Color.white;

            GUIStyle pillStyle = new GUIStyle(GUI.skin.label);
            pillStyle.fontSize = 12;
            pillStyle.alignment = TextAnchor.MiddleCenter;
            pillStyle.normal.textColor = new Color(0.85f, 0.92f, 1.0f);

            GUI.Label(pillRect, "<b>[W,A,S,D / Left Stick]</b> Move | <b>[Right-Click / Right Stick / Q,E]</b> Turn | <b>[Left-Click Drag]</b> Pull Bob | <b>[R]</b> Record | <b>[V]</b> Views | <b>[H]</b> Hide HUD", pillStyle);
        }

        private void DrawMetricCard(Rect r, string title, string value, string hexColor, string subtitle)
        {
            GUI.color = new Color(0.08f, 0.14f, 0.20f, 0.85f);
            GUI.Box(r, GUIContent.none);
            GUI.color = Color.white;

            GUIStyle titleStyle = new GUIStyle(GUI.skin.label);
            titleStyle.fontSize = 10;
            titleStyle.fontStyle = FontStyle.Bold;
            titleStyle.normal.textColor = new Color(0.6f, 0.72f, 0.82f);
            titleStyle.alignment = TextAnchor.UpperLeft;
            GUI.Label(new Rect(r.x + 8, r.y + 4, r.width - 16, 16), title, titleStyle);

            GUIStyle valStyle = new GUIStyle(GUI.skin.label);
            valStyle.fontSize = 16;
            valStyle.fontStyle = FontStyle.Bold;
            valStyle.alignment = TextAnchor.MiddleLeft;
            GUI.Label(new Rect(r.x + 8, r.y + 19, r.width - 16, 24), $"<color={hexColor}><b>{value}</b></color>", valStyle);

            GUIStyle subStyle = new GUIStyle(GUI.skin.label);
            subStyle.fontSize = 10;
            subStyle.normal.textColor = new Color(0.7f, 0.8f, 0.9f);
            subStyle.alignment = TextAnchor.LowerLeft;
            GUI.Label(new Rect(r.x + 8, r.y + 44, r.width - 16, 16), subtitle, subStyle);
        }

        private bool DrawStyledButton(Rect r, string label, string keyHint, Color bgColor)
        {
            GUI.color = bgColor;
            bool clicked = GUI.Button(r, GUIContent.none);
            GUI.color = Color.white;

            GUIStyle lblStyle = new GUIStyle(GUI.skin.label);
            lblStyle.fontSize = 12;
            lblStyle.fontStyle = FontStyle.Bold;
            lblStyle.normal.textColor = Color.white;
            lblStyle.alignment = TextAnchor.MiddleCenter;

            GUI.Label(new Rect(r.x, r.y + 2, r.width, r.height - 14), label, lblStyle);

            GUIStyle hintStyle = new GUIStyle(GUI.skin.label);
            hintStyle.fontSize = 9;
            hintStyle.normal.textColor = new Color(0.9f, 0.95f, 1f, 0.85f);
            hintStyle.alignment = TextAnchor.MiddleCenter;
            GUI.Label(new Rect(r.x, r.y + r.height - 16, r.width, 14), keyHint, hintStyle);

            return clicked;
        }
        #endregion
    }
}
