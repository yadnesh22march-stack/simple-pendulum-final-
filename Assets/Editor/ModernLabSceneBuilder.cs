#if UNITY_EDITOR
using System.IO;
using System.Text;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine.InputSystem;
using UnityEngine.EventSystems;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;
using UnityEngine.XR.Interaction.Toolkit.Interactors;
using UnityEngine.XR.Interaction.Toolkit.Locomotion.Movement;
using UnityEngine.XR.Interaction.Toolkit.Locomotion.Turning;
using UnityEngine.XR.Interaction.Toolkit.Locomotion.Teleportation;
using UnityEngine.XR.Interaction.Toolkit.Inputs;
using UnityEngine.XR.Interaction.Toolkit.UI;
using TMPro;
using SimplePendulumLab;

public static class ModernLabSceneBuilder
{
    private const string ScenePath = "Assets/Scenes/simple pendulum.unity";
    private const string ModelPath = "Assets/Models/Simple_Pendulum_Modern_Lab.glb";
    private const string InputActionsPath = "Assets/Samples/XR Interaction Toolkit/3.4.1/Starter Assets/XRI Default Input Actions.inputactions";

    [MenuItem("Simple Pendulum Lab/Inspect Current Scene")]
    public static void InspectCurrentScene()
    {
        var scene = EditorSceneManager.OpenScene(ScenePath);
        StringBuilder sb = new StringBuilder();
        sb.AppendLine("=== VERIFIED SCENE OBJECTS ===");
        foreach (var root in scene.GetRootGameObjects())
        {
            sb.AppendLine($"- Root: {root.name} (pos:{root.transform.position})");
            for (int i = 0; i < root.transform.childCount; i++)
            {
                var c = root.transform.GetChild(i);
                sb.AppendLine($"  -- Child: {c.name} (pos:{c.position})");
            }
        }
        File.WriteAllText("Assets/../Logs/verified_scene_objects.txt", sb.ToString());
        Debug.Log("[ModernLabSceneBuilder] Scene verified: " + sb.ToString());
    }

    public static void BuildSceneFromCommandLine()
    {
        BuildCompleteModernLabScene();
    }

    [MenuItem("Simple Pendulum Lab/Build Complete Modern Lab Scene")]
    public static void BuildCompleteModernLabScene()
    {
        Debug.Log("[ModernLabSceneBuilder] Starting Complete Modern Lab Scene Construction with Controllers & Locomotion...");
        var scene = EditorSceneManager.OpenScene(ScenePath);

        // 1. Remove Obsolete Objects from previous iterations
        string[] obsoleteNames = new string[]
        {
            "Game_Floor", "Wall_01", "Wall_02", "Wall_03", "Wall_04",
            "TurnWall_01", "TurnWall_02", "TurnWall_03", "TurnWall_04",
            "START_PLATFORM", "Text (TMP)",
            "Teleport_Platform_01", "Teleport_Platform_02", "Teleport_Platform_03", "Teleport_Platform_04",
            "LabBench_Table", "Pendulum_Pivot",
            "Modern_Laboratory_Facility", "Pendulum_Pivot_Rig",
            "Lab_Floor_Collider", "Demonstration_Table_Collider", "Demonstration_Spotlight",
            "Wall_Display_Canvas", "Table_Timer_Canvas", "WorldSpaceUI_Canvas",
            "Right_Wall_Quiz_Board", "Left_Wall_Notebook_Board",
            "VR_Tabletop_Reading_Console", "Overhead_Telemetry_Display",
            "XR Origin (VR)", "XR Origin (XR Rig)", "Complete XR Origin Set Up Variant",
            "Complete XR Origin Set Up Hands Variant", "XR Origin Hands (XR Rig)",
            "EventSystem", "XR Interaction Manager", "Physical_Control_Console"
        };

        var roots = scene.GetRootGameObjects();
        for (int i = 0; i < roots.Length; i++)
        {
            var root = roots[i];
            if (root == null) continue;

            bool shouldDestroy = false;
            foreach (var obs in obsoleteNames)
            {
                if (root.name == obs)
                {
                    shouldDestroy = true;
                    break;
                }
            }
            if (root.name == "Main Camera") shouldDestroy = true;

            if (shouldDestroy)
            {
                Debug.Log($"[ModernLabSceneBuilder] Destroying obsolete object: {root.name}");
                Object.DestroyImmediate(root);
            }
        }

        // 2. Load and Instantiate Simple_Pendulum_Modern_Lab.glb
        var labPrefab = AssetDatabase.LoadAssetAtPath<GameObject>(ModelPath);
        if (labPrefab == null)
        {
            Debug.LogError($"[ModernLabSceneBuilder] GLB Model not found at {ModelPath}!");
            return;
        }

        var labInstance = (GameObject)PrefabUtility.InstantiatePrefab(labPrefab);
        labInstance.name = "Modern_Laboratory_Facility";
        labInstance.transform.position = Vector3.zero;
        labInstance.transform.rotation = Quaternion.identity;
        labInstance.transform.localScale = Vector3.one;
        PrefabUtility.UnpackPrefabInstance(labInstance, PrefabUnpackMode.Completely, InteractionMode.AutomatedAction);
        Debug.Log("[ModernLabSceneBuilder] Instantiated Modern_Laboratory_Facility");

        // 3. XR Interaction Manager
        var xrMgrObj = new GameObject("XR Interaction Manager");
        var xrMgr = xrMgrObj.AddComponent<XRInteractionManager>();

        // 4. Solid Floor & Table Colliders
        var floorColliderObj = new GameObject("Lab_Floor_Collider");
        floorColliderObj.transform.position = new Vector3(0f, -0.05f, 0f);
        var floorBox = floorColliderObj.AddComponent<BoxCollider>();
        floorBox.size = new Vector3(25f, 0.1f, 25f);
        floorColliderObj.layer = LayerMask.NameToLayer("Default");

        var tableColliderObj = new GameObject("Demonstration_Table_Collider");
        tableColliderObj.transform.position = new Vector3(0.0f, 0.48f, 0.55f);
        var tableBox = tableColliderObj.AddComponent<BoxCollider>();
        tableBox.size = new Vector3(2.4f, 0.96f, 1.2f);
        tableColliderObj.layer = LayerMask.NameToLayer("Default");

        // 5. Pendulum Pivot Rig & Bob Setup
        Vector3 axleWorldPos = new Vector3(0.01f, 2.00f, 0.69f);

        Transform origString = null;
        Transform origBob = null;
        Transform origNeck = null;
        Transform origEyelet = null;
        Transform origScrew = null;

        foreach (var t in labInstance.GetComponentsInChildren<Transform>(true))
        {
            if (t.name.Contains("Pendulum_String_280")) origString = t;
            else if (t.name.Contains("Pendulum_Bob_283")) origBob = t;
            else if (t.name.Contains("Bob threaded neck_282")) origNeck = t;
            else if (t.name.Contains("Bob eyelet_281")) origEyelet = t;
            else if (t.name.Contains("Bob bottom screw_284")) origScrew = t;
        }

        var pivotRig = new GameObject("Pendulum_Pivot_Rig");
        pivotRig.transform.position = axleWorldPos;
        pivotRig.transform.rotation = Quaternion.identity;

        var bobRoot = new GameObject("Bob_Root");
        bobRoot.transform.SetParent(pivotRig.transform, false);
        bobRoot.transform.localPosition = new Vector3(0f, -0.80f, 0f);
        bobRoot.transform.localRotation = Quaternion.identity;

        if (origBob != null) origBob.SetParent(bobRoot.transform, true);
        if (origEyelet != null) origEyelet.SetParent(bobRoot.transform, true);
        if (origNeck != null) origNeck.SetParent(bobRoot.transform, true);
        if (origScrew != null) origScrew.SetParent(bobRoot.transform, true);

        GameObject stringObj = null;
        if (origString != null)
        {
            origString.SetParent(pivotRig.transform, true);
            stringObj = origString.gameObject;
        }

        var bobCol = bobRoot.AddComponent<SphereCollider>();
        bobCol.radius = 0.08f;
        bobCol.center = Vector3.zero;

        var bobRb = bobRoot.AddComponent<Rigidbody>();
        bobRb.isKinematic = true;
        bobRb.useGravity = false;

        var xrInteractable = bobRoot.AddComponent<XRPendulumInteractable>();
        xrInteractable.interactionManager = xrMgr;

        // 6. Lab Manager Systems
        GameObject labManagerObj = GameObject.Find("[LabManager]");
        if (labManagerObj == null) labManagerObj = new GameObject("[LabManager]");

        var physics = labManagerObj.GetComponent<PendulumPhysics>();
        if (physics == null) physics = labManagerObj.AddComponent<PendulumPhysics>();
        physics.length = 0.80f;
        physics.gravity = 9.81f;
        physics.mass = 0.5f;
        physics.damping = 0.005f;
        physics.initialAngleDeg = 15.0f;
        physics.isRunning = false;

        var visualController = labManagerObj.GetComponent<PendulumVisualController>();
        if (visualController == null) visualController = labManagerObj.AddComponent<PendulumVisualController>();
        var visualSo = new SerializedObject(visualController);
        visualSo.FindProperty("physics").objectReferenceValue = physics;
        visualSo.FindProperty("pivotTransform").objectReferenceValue = pivotRig.transform;
        visualSo.FindProperty("bobTransform").objectReferenceValue = bobRoot.transform;
        if (stringObj != null)
        {
            visualSo.FindProperty("stringTransform").objectReferenceValue = stringObj.transform;
        }
        visualSo.FindProperty("defaultLength").floatValue = 0.80f;
        visualSo.ApplyModifiedProperties();

        var stopwatch = labManagerObj.GetComponent<StopwatchTimer>();
        if (stopwatch == null) stopwatch = labManagerObj.AddComponent<StopwatchTimer>();
        var stopwatchSo = new SerializedObject(stopwatch);
        stopwatchSo.FindProperty("physics").objectReferenceValue = physics;
        stopwatchSo.ApplyModifiedProperties();

        var experimentMgr = labManagerObj.GetComponent<ExperimentManager>();
        if (experimentMgr == null) experimentMgr = labManagerObj.AddComponent<ExperimentManager>();
        var expSo = new SerializedObject(experimentMgr);
        expSo.FindProperty("physics").objectReferenceValue = physics;
        expSo.FindProperty("stopwatch").objectReferenceValue = stopwatch;
        expSo.ApplyModifiedProperties();

        var audioMgr = labManagerObj.GetComponent<LabAudioManager>();
        if (audioMgr == null) audioMgr = labManagerObj.AddComponent<LabAudioManager>();

        var masterMgr = labManagerObj.GetComponent<SimplePendulumLabManager>();
        if (masterMgr == null) masterMgr = labManagerObj.AddComponent<SimplePendulumLabManager>();

        var xrSo = new SerializedObject(xrInteractable);
        xrSo.FindProperty("physics").objectReferenceValue = physics;
        xrSo.FindProperty("visualController").objectReferenceValue = visualController;
        xrSo.FindProperty("stopwatch").objectReferenceValue = stopwatch;
        xrSo.ApplyModifiedProperties();

        // 7. Full XR Origin (VR) Player Rig Setup (Controllers + Locomotion)
        string rigPrefabPath = "Assets/VRTemplateAssets/Prefabs/Setup/Complete XR Origin Set Up Variant.prefab";
        if (!File.Exists(rigPrefabPath))
        {
            rigPrefabPath = "Assets/Samples/XR Interaction Toolkit/3.4.1/Starter Assets/Prefabs/XR Origin (XR Rig).prefab";
        }
        var rigPrefab = AssetDatabase.LoadAssetAtPath<GameObject>(rigPrefabPath);
        GameObject xrOriginObj = null;
        if (rigPrefab != null)
        {
            xrOriginObj = (GameObject)PrefabUtility.InstantiatePrefab(rigPrefab);
            xrOriginObj.name = "XR Origin (VR)";
            xrOriginObj.transform.position = new Vector3(0.0f, 0.0f, 1.85f);
            xrOriginObj.transform.rotation = Quaternion.Euler(0.0f, 180.0f, 0.0f);
            Debug.Log($"[ModernLabSceneBuilder] Instantiated XR Origin from {rigPrefabPath}");
        }
        else
        {
            Debug.LogError($"[ModernLabSceneBuilder] Could not find XR Origin prefab at {rigPrefabPath}!");
        }

        // Attach CharacterController for continuous smooth movement
        if (xrOriginObj != null)
        {
            var cc = xrOriginObj.GetComponent<CharacterController>();
            if (cc == null) cc = xrOriginObj.AddComponent<CharacterController>();
            cc.height = 1.60f;
            cc.radius = 0.25f;
            cc.center = new Vector3(0f, 0.80f, 0f);
            cc.stepOffset = 0.30f;
            cc.skinWidth = 0.05f;
        }

        // Configure Input Actions on InputActionManager
        var inputActionsAsset = AssetDatabase.LoadAssetAtPath<InputActionAsset>(InputActionsPath);
        if (xrOriginObj != null && inputActionsAsset != null)
        {
            var inputManager = xrOriginObj.GetComponentInChildren<InputActionManager>(true);
            if (inputManager != null)
            {
                var so = new SerializedObject(inputManager);
                var prop = so.FindProperty("m_ActionAssets");
                prop.ClearArray();
                prop.InsertArrayElementAtIndex(0);
                prop.GetArrayElementAtIndex(0).objectReferenceValue = inputActionsAsset;
                so.ApplyModifiedProperties();
                Debug.Log("[ModernLabSceneBuilder] Bound XRI Default Input Actions to InputActionManager");
            }

            // Continuous Move Provider
            var move = xrOriginObj.GetComponentInChildren<ContinuousMoveProvider>(true);
            if (move != null)
            {
                move.moveSpeed = 2.4f;
                move.enableStrafe = true;
            }

            // Snap Turn Provider
            var snapTurn = xrOriginObj.GetComponentInChildren<SnapTurnProvider>(true);
            if (snapTurn != null)
            {
                snapTurn.turnAmount = 45.0f;
                snapTurn.enableTurnLeftRight = true;
                snapTurn.enableTurnAround = true;
            }
        }

        // Camera Raycaster & Desktop Controller Setup
        Camera playerCamera = null;
        if (xrOriginObj != null)
        {
            playerCamera = xrOriginObj.GetComponentInChildren<Camera>(true);
            if (playerCamera != null)
            {
                var raycaster = playerCamera.GetComponent<PhysicsRaycaster>();
                if (raycaster == null) raycaster = playerCamera.gameObject.AddComponent<PhysicsRaycaster>();
            }

            var desktopCtrl = xrOriginObj.GetComponent<DesktopLabController>();
            if (desktopCtrl == null) desktopCtrl = xrOriginObj.AddComponent<DesktopLabController>();
            var desktopSo = new SerializedObject(desktopCtrl);
            desktopSo.FindProperty("playerOrigin").objectReferenceValue = xrOriginObj.transform;
            desktopSo.FindProperty("playerCamera").objectReferenceValue = playerCamera;
            desktopSo.FindProperty("physics").objectReferenceValue = physics;
            desktopSo.FindProperty("stopwatch").objectReferenceValue = stopwatch;
            desktopSo.FindProperty("pendulumInteractable").objectReferenceValue = xrInteractable;
            desktopSo.FindProperty("experimentManager").objectReferenceValue = experimentMgr;
            desktopSo.ApplyModifiedProperties();
            Debug.Log("[ModernLabSceneBuilder] Attached and configured DesktopLabController on XR Origin");
        }

        // 8. Configure Teleportation on Floor
        TeleportationProvider teleProvider = null;
        if (xrOriginObj != null)
        {
            teleProvider = xrOriginObj.GetComponentInChildren<TeleportationProvider>(true);
        }

        var teleArea = floorColliderObj.GetComponent<TeleportationArea>();
        if (teleArea == null) teleArea = floorColliderObj.AddComponent<TeleportationArea>();
        teleArea.interactionManager = xrMgr;
        teleArea.teleportationProvider = teleProvider;
        teleArea.interactionLayers = InteractionLayerMask.GetMask("Teleport", "Default");

        // 9. EventSystem with XRUIInputModule
        var eventSystemObj = new GameObject("EventSystem");
        var es = eventSystemObj.AddComponent<EventSystem>();
        var xrUi = eventSystemObj.AddComponent<XRUIInputModule>();

        if (inputActionsAsset != null)
        {
            var allSubAssets = AssetDatabase.LoadAllAssetsAtPath(InputActionsPath);
            foreach (var sub in allSubAssets)
            {
                if (sub is InputActionReference iar && iar.action != null)
                {
                    if (iar.action.name == "Point") xrUi.pointAction = iar;
                    else if (iar.action.name == "Click") xrUi.leftClickAction = iar;
                    else if (iar.action.name == "ScrollWheel") xrUi.scrollWheelAction = iar;
                    else if (iar.action.name == "MiddleClick") xrUi.middleClickAction = iar;
                    else if (iar.action.name == "RightClick") xrUi.rightClickAction = iar;
                }
            }
            Debug.Log("[ModernLabSceneBuilder] Configured XRUIInputModule with UI Input Actions");
        }

        // 10. Interactive 3D Physical Table Control Console
        BuildPhysicalControlConsole(xrMgr, physics, stopwatch);

        // 11. Right Wall: Guided Learning & Interactive Quiz Board
        BuildRightWallQuizBoard(xrMgr, experimentMgr);

        // 12. Left Wall: Physics Insights & Verified Recorded Notebook Report
        BuildLeftWallNotebookBoard(xrMgr, physics, stopwatch, experimentMgr);

        // 13. VR Tabletop Live Reading & Control Console (directly in front of user on table)
        BuildTabletopReadingConsole(xrMgr, physics, stopwatch, experimentMgr);

        // 14. Overhead Telemetry Display (directly above pendulum pivot in user line of sight)
        BuildOverheadTelemetryDisplay(physics, stopwatch);

        // 15. Lighting Setup
        var dirLightObj = GameObject.Find("Directional Light");
        if (dirLightObj != null)
        {
            dirLightObj.transform.rotation = Quaternion.Euler(48.0f, -35.0f, 0.0f);
            var l = dirLightObj.GetComponent<Light>();
            if (l != null)
            {
                l.intensity = 1.2f;
                l.color = new Color(0.95f, 0.98f, 1.0f);
                l.shadows = LightShadows.Soft;
            }
        }

        var spotObj = GameObject.Find("Demonstration_Spotlight");
        if (spotObj == null) spotObj = new GameObject("Demonstration_Spotlight");
        spotObj.transform.position = new Vector3(0.01f, 2.70f, 0.69f);
        spotObj.transform.rotation = Quaternion.Euler(85.0f, 0.0f, 0.0f);
        var spot = spotObj.GetComponent<Light>();
        if (spot == null) spot = spotObj.AddComponent<Light>();
        spot.type = LightType.Spot;
        spot.range = 3.5f;
        spot.spotAngle = 75f;
        spot.intensity = 2.2f;
        spot.color = new Color(1.0f, 0.98f, 0.92f);
        spot.shadows = LightShadows.Soft;

        // 14. Save Scene
        EditorSceneManager.MarkSceneDirty(scene);
        bool saved = EditorSceneManager.SaveScene(scene);
        Debug.Log($"[ModernLabSceneBuilder] Complete scene built and saved successfully: {saved}");
    }

    private static void BuildRightWallQuizBoard(XRInteractionManager xrMgr, ExperimentManager expMgr)
    {
        var root = new GameObject("Right_Wall_Quiz_Board");
        // Right wall at X = 3.75, eye level Y = 1.80, aligned with table at Z = 0.50, facing -X into room (Canvas front is -Z, so Y=+90 points -Z to -X)
        root.transform.position = new Vector3(3.75f, 1.80f, 0.50f);
        root.transform.rotation = Quaternion.Euler(0f, 90f, 0f);

        // 1. Chassis Backplate
        var backplate = GameObject.CreatePrimitive(PrimitiveType.Cube);
        backplate.name = "Chassis_Backplate";
        backplate.transform.SetParent(root.transform, false);
        backplate.transform.localPosition = new Vector3(0f, 0f, 0.02f);
        backplate.transform.localRotation = Quaternion.identity;
        backplate.transform.localScale = new Vector3(2.65f, 1.50f, 0.04f);
        var bpRenderer = backplate.GetComponent<Renderer>();
        if (bpRenderer != null) bpRenderer.material.color = new Color(0.06f, 0.10f, 0.15f);

        CreateTrimBar(root.transform, new Vector3(0f, 0.74f, 0f));
        CreateTrimBar(root.transform, new Vector3(0f, -0.74f, 0f));

        // 2. WorldSpace Canvas
        var canvasObj = new GameObject("Quiz_Canvas");
        canvasObj.transform.SetParent(root.transform, false);
        canvasObj.transform.localPosition = new Vector3(0f, 0f, -0.005f);
        canvasObj.transform.localRotation = Quaternion.identity;
        canvasObj.transform.localScale = new Vector3(0.0016f, 0.0016f, 0.0016f);

        var canvas = canvasObj.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.WorldSpace;
        var scaler = canvasObj.AddComponent<CanvasScaler>();
        scaler.dynamicPixelsPerUnit = 10f;
        canvasObj.AddComponent<GraphicRaycaster>();
        canvasObj.AddComponent<TrackedDeviceGraphicRaycaster>();

        var canvasRt = canvasObj.GetComponent<RectTransform>();
        canvasRt.sizeDelta = new Vector2(1600f, 900f);

        // BoxCollider behind canvas so raycasters hit UI buttons cleanly
        var col = root.AddComponent<BoxCollider>();
        col.size = new Vector3(2.65f, 1.50f, 0.04f);
        col.center = new Vector3(0f, 0f, 0.02f);

        // Background Panel
        var bgObj = new GameObject("Background");
        bgObj.transform.SetParent(canvasObj.transform, false);
        var bgRt = bgObj.AddComponent<RectTransform>();
        bgRt.anchorMin = Vector2.zero;
        bgRt.anchorMax = Vector2.one;
        bgRt.offsetMin = Vector2.zero;
        bgRt.offsetMax = Vector2.zero;
        var bgImg = bgObj.AddComponent<Image>();
        bgImg.color = new Color(0.04f, 0.07f, 0.11f, 0.96f);

        // Header Bar
        var headerObj = new GameObject("Header_Bar");
        headerObj.transform.SetParent(bgObj.transform, false);
        var headerRt = headerObj.AddComponent<RectTransform>();
        headerRt.anchorMin = new Vector2(0f, 1f);
        headerRt.anchorMax = new Vector2(1f, 1f);
        headerRt.pivot = new Vector2(0.5f, 1f);
        headerRt.anchoredPosition = new Vector2(0f, -20f);
        headerRt.sizeDelta = new Vector2(-80f, 55f);
        var headerImg = headerObj.AddComponent<Image>();
        headerImg.color = new Color(0.08f, 0.14f, 0.20f, 0.95f);

        var titleTmp = CreateTMP(headerObj.transform, "Title", "🧪 GUIDED LEARNING & INTERACTIVE QUIZ BANK", 22, TextAlignmentOptions.MidlineLeft, new Color(0f, 0.85f, 1f), new Vector2(22f, 0f), new Vector2(680f, 50f), 0f, new Vector2(0f, 0.5f), new Vector2(0f, 0.5f));
        var trackerTmp = CreateTMP(headerObj.transform, "Tracker", "QUESTION 1 OF 6", 18, TextAlignmentOptions.Center, new Color(0.49f, 0.92f, 1f), new Vector2(0f, 0f), new Vector2(280f, 50f), 0f, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f));
        var scoreTmp = CreateTMP(headerObj.transform, "Score", "SCORE: 0 / 6", 20, TextAlignmentOptions.MidlineRight, new Color(0.06f, 0.73f, 0.51f), new Vector2(-22f, 0f), new Vector2(260f, 50f), 0f, new Vector2(1f, 0.5f), new Vector2(1f, 0.5f));

        // Left Column: Guided Learning / Theory Card
        var theoryCard = new GameObject("Theory_Card");
        theoryCard.transform.SetParent(bgObj.transform, false);
        var tcRt = theoryCard.AddComponent<RectTransform>();
        tcRt.anchorMin = new Vector2(0f, 0f);
        tcRt.anchorMax = new Vector2(0.48f, 1f);
        tcRt.offsetMin = new Vector2(40f, 35f);
        tcRt.offsetMax = new Vector2(-15f, -95f);
        var tcImg = theoryCard.AddComponent<Image>();
        tcImg.color = new Color(0.07f, 0.12f, 0.18f, 0.92f);

        CreateTMP(theoryCard.transform, "TheoryTitle", "Harmonic Oscillation Theory", 22, TextAlignmentOptions.TopLeft, new Color(0f, 0.85f, 1f), new Vector2(25f, -20f), new Vector2(660f, 40f));
        string theoryBody = "<b>1. Theoretical Period Formula:</b>\n" +
                            "    <color=#00F0FF>T = 2π √(L / g)</color>\n\n" +
                            "<b>2. Core Physical Principles:</b>\n" +
                            "• <b>Length Dependence:</b> T is proportional to √L. Quadrupling length doubles period.\n" +
                            "• <b>Mass Independence:</b> Gravitational mass equals inertial mass. Changing bob mass does NOT affect the period.\n" +
                            "• <b>Gravity Dependence:</b> T is inversely proportional to √g. On Moon (1.62 m/s²), the pendulum swings ~2.46x slower!\n" +
                            "• <b>Restoring Force:</b> F_restoring = -m·g·sin(θ). For small angles (θ < 15°), sin(θ) ≈ θ.\n\n" +
                            "<b>3. Live Verification:</b>\n" +
                            "Pull bob, adjust length/mass/gravity, observe telemetry, and answer questions on the right!";
        CreateTMP(theoryCard.transform, "TheoryBody", theoryBody, 17, TextAlignmentOptions.TopLeft, new Color(0.85f, 0.92f, 1f), new Vector2(25f, -65f), new Vector2(660f, 660f), 10);

        // Right Column: Interactive Quiz Card
        var quizCard = new GameObject("Quiz_Card");
        quizCard.transform.SetParent(bgObj.transform, false);
        var qcRt = quizCard.AddComponent<RectTransform>();
        qcRt.anchorMin = new Vector2(0.50f, 0f);
        qcRt.anchorMax = new Vector2(1f, 1f);
        qcRt.offsetMin = new Vector2(15f, 35f);
        qcRt.offsetMax = new Vector2(-40f, -95f);
        var qcImg = quizCard.AddComponent<Image>();
        qcImg.color = new Color(0.07f, 0.12f, 0.18f, 0.92f);

        var qTitleTmp = CreateTMP(quizCard.transform, "QTitle", "Loading Question...", 22, TextAlignmentOptions.TopLeft, Color.white, new Vector2(25f, -20f), new Vector2(695f, 35f));
        var qBodyTmp = CreateTMP(quizCard.transform, "QBody", "Loading...", 18, TextAlignmentOptions.TopLeft, new Color(0.80f, 0.88f, 0.96f), new Vector2(25f, -60f), new Vector2(695f, 85f));

        // 4 Answer Option Buttons
        Button[] optBtns = new Button[4];
        TextMeshProUGUI[] optTmps = new TextMeshProUGUI[4];
        Image[] optImgs = new Image[4];

        float startOptY = -155f;
        float optH = 64f;
        float optGap = 12f;

        for (int i = 0; i < 4; i++)
        {
            var optObj = new GameObject($"OptionBtn_{i}");
            optObj.transform.SetParent(quizCard.transform, false);
            var oRt = optObj.AddComponent<RectTransform>();
            oRt.anchorMin = new Vector2(0f, 1f);
            oRt.anchorMax = new Vector2(1f, 1f);
            oRt.pivot = new Vector2(0.5f, 1f);
            oRt.anchoredPosition = new Vector2(0f, startOptY - i * (optH + optGap));
            oRt.sizeDelta = new Vector2(-50f, optH);

            var oImg = optObj.AddComponent<Image>();
            oImg.color = new Color(0.08f, 0.15f, 0.22f, 0.95f);

            var oBtn = optObj.AddComponent<Button>();
            var colors = oBtn.colors;
            colors.normalColor = Color.white;
            colors.highlightedColor = new Color(0.18f, 0.35f, 0.50f, 1.0f);
            colors.pressedColor = new Color(0.0f, 0.85f, 1.0f, 1.0f);
            oBtn.colors = colors;

            char letter = (char)('A' + i);
            var oTxtObj = new GameObject("Text");
            oTxtObj.transform.SetParent(optObj.transform, false);
            var oTxtRt = oTxtObj.AddComponent<RectTransform>();
            oTxtRt.anchorMin = Vector2.zero;
            oTxtRt.anchorMax = Vector2.one;
            oTxtRt.offsetMin = new Vector2(20f, 4f);
            oTxtRt.offsetMax = new Vector2(-20f, -4f);
            var oTmp = oTxtObj.AddComponent<TextMeshProUGUI>();
            oTmp.text = $"[{letter}] Option {i + 1}";
            oTmp.fontSize = 16;
            oTmp.alignment = TextAlignmentOptions.MidlineLeft;
            oTmp.color = Color.white;

            optBtns[i] = oBtn;
            optImgs[i] = oImg;
            optTmps[i] = oTmp;
        }

        // Feedback Container
        var feedbackObj = new GameObject("Feedback_Container");
        feedbackObj.transform.SetParent(quizCard.transform, false);
        var fbRt = feedbackObj.AddComponent<RectTransform>();
        fbRt.anchorMin = new Vector2(0f, 1f);
        fbRt.anchorMax = new Vector2(1f, 1f);
        fbRt.pivot = new Vector2(0.5f, 1f);
        fbRt.anchoredPosition = new Vector2(0f, -465f);
        fbRt.sizeDelta = new Vector2(-50f, 150f);

        var fbImg = feedbackObj.AddComponent<Image>();
        fbImg.color = new Color(0.05f, 0.10f, 0.15f, 0.95f);

        var fbStatusTmp = CreateTMP(feedbackObj.transform, "Status", "✓ CORRECT ANSWER!", 17, TextAlignmentOptions.TopLeft, new Color(0.13f, 0.77f, 0.37f), new Vector2(18f, -12f), new Vector2(655f, 30f));
        var fbExplTmp = CreateTMP(feedbackObj.transform, "Explanation", "Explanation details...", 15, TextAlignmentOptions.TopLeft, new Color(0.88f, 0.93f, 0.98f), new Vector2(18f, -42f), new Vector2(655f, 98f));
        feedbackObj.SetActive(false);

        // Navigation Buttons (Prev, Next, Retake)
        float navY = -645f;
        var prevBtn = CreateStyledBtn(quizCard.transform, "PrevBtn", "◀ PREV", new Vector2(-230f, navY), new Vector2(205f, 54f), new Color(0.12f, 0.20f, 0.28f));
        var nextBtn = CreateStyledBtn(quizCard.transform, "NextBtn", "NEXT ▶", new Vector2(0f, navY), new Vector2(205f, 54f), new Color(0.01f, 0.52f, 0.78f));
        var retakeBtn = CreateStyledBtn(quizCard.transform, "RetakeBtn", "↺ RETAKE", new Vector2(230f, navY), new Vector2(205f, 54f), new Color(0.06f, 0.46f, 0.43f));

        // Attach LabQuizWallBoard
        var quizComp = root.AddComponent<LabQuizWallBoard>();
        var so = new SerializedObject(quizComp);
        so.FindProperty("experimentManager").objectReferenceValue = expMgr;
        so.FindProperty("headerTitleText").objectReferenceValue = titleTmp;
        so.FindProperty("questionTrackerText").objectReferenceValue = trackerTmp;
        so.FindProperty("scoreTrackerText").objectReferenceValue = scoreTmp;
        so.FindProperty("questionTitleText").objectReferenceValue = qTitleTmp;
        so.FindProperty("questionBodyText").objectReferenceValue = qBodyTmp;
        so.FindProperty("feedbackContainer").objectReferenceValue = feedbackObj;
        so.FindProperty("feedbackStatusText").objectReferenceValue = fbStatusTmp;
        so.FindProperty("feedbackExplanationText").objectReferenceValue = fbExplTmp;

        for (int i = 0; i < 4; i++)
        {
            so.FindProperty("optionButtons").GetArrayElementAtIndex(i).objectReferenceValue = optBtns[i];
            so.FindProperty("optionTexts").GetArrayElementAtIndex(i).objectReferenceValue = optTmps[i];
            so.FindProperty("optionBackgrounds").GetArrayElementAtIndex(i).objectReferenceValue = optImgs[i];
        }

        so.FindProperty("prevButton").objectReferenceValue = prevBtn;
        so.FindProperty("nextButton").objectReferenceValue = nextBtn;
        so.FindProperty("retakeButton").objectReferenceValue = retakeBtn;
        so.ApplyModifiedProperties();

        Debug.Log("[ModernLabSceneBuilder] Right_Wall_Quiz_Board created successfully.");
    }

    private static void BuildLeftWallNotebookBoard(XRInteractionManager xrMgr, PendulumPhysics physics, StopwatchTimer stopwatch, ExperimentManager expMgr)
    {
        var root = new GameObject("Left_Wall_Notebook_Board");
        // Left wall at X = -3.75, eye level Y = 1.80, aligned with table at Z = 0.50, facing +X into room (Canvas front is -Z, so Y=-90 points -Z to +X)
        root.transform.position = new Vector3(-3.75f, 1.80f, 0.50f);
        root.transform.rotation = Quaternion.Euler(0f, -90f, 0f);

        // Chassis Backplate
        var backplate = GameObject.CreatePrimitive(PrimitiveType.Cube);
        backplate.name = "Chassis_Backplate";
        backplate.transform.SetParent(root.transform, false);
        backplate.transform.localPosition = new Vector3(0f, 0f, 0.02f);
        backplate.transform.localRotation = Quaternion.identity;
        backplate.transform.localScale = new Vector3(2.65f, 1.50f, 0.04f);
        var bpRenderer = backplate.GetComponent<Renderer>();
        if (bpRenderer != null) bpRenderer.material.color = new Color(0.06f, 0.10f, 0.15f);

        CreateTrimBar(root.transform, new Vector3(0f, 0.74f, 0f));
        CreateTrimBar(root.transform, new Vector3(0f, -0.74f, 0f));

        // WorldSpace Canvas
        var canvasObj = new GameObject("Notebook_Canvas");
        canvasObj.transform.SetParent(root.transform, false);
        canvasObj.transform.localPosition = new Vector3(0f, 0f, -0.005f);
        canvasObj.transform.localRotation = Quaternion.identity;
        canvasObj.transform.localScale = new Vector3(0.0016f, 0.0016f, 0.0016f);

        var canvas = canvasObj.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.WorldSpace;
        var scaler = canvasObj.AddComponent<CanvasScaler>();
        scaler.dynamicPixelsPerUnit = 10f;
        canvasObj.AddComponent<GraphicRaycaster>();
        canvasObj.AddComponent<TrackedDeviceGraphicRaycaster>();

        var canvasRt = canvasObj.GetComponent<RectTransform>();
        canvasRt.sizeDelta = new Vector2(1600f, 900f);

        // BoxCollider behind canvas so raycasters hit UI buttons cleanly
        var col = root.AddComponent<BoxCollider>();
        col.size = new Vector3(2.65f, 1.50f, 0.04f);
        col.center = new Vector3(0f, 0f, 0.02f);

        // Background Panel
        var bgObj = new GameObject("Background");
        bgObj.transform.SetParent(canvasObj.transform, false);
        var bgRt = bgObj.AddComponent<RectTransform>();
        bgRt.anchorMin = Vector2.zero;
        bgRt.anchorMax = Vector2.one;
        bgRt.offsetMin = Vector2.zero;
        bgRt.offsetMax = Vector2.zero;
        var bgImg = bgObj.AddComponent<Image>();
        bgImg.color = new Color(0.04f, 0.07f, 0.11f, 0.96f);

        // Header Bar
        var headerObj = new GameObject("Header_Bar");
        headerObj.transform.SetParent(bgObj.transform, false);
        var headerRt = headerObj.AddComponent<RectTransform>();
        headerRt.anchorMin = new Vector2(0f, 1f);
        headerRt.anchorMax = new Vector2(1f, 1f);
        headerRt.pivot = new Vector2(0.5f, 1f);
        headerRt.anchoredPosition = new Vector2(0f, -20f);
        headerRt.sizeDelta = new Vector2(-80f, 55f);
        var headerImg = headerObj.AddComponent<Image>();
        headerImg.color = new Color(0.08f, 0.14f, 0.20f, 0.95f);

        CreateTMP(headerObj.transform, "Title", "🔬 PHYSICS INSIGHTS & RECORDED NOTEBOOK REPORT", 22, TextAlignmentOptions.MidlineLeft, new Color(0f, 0.85f, 1f), new Vector2(22f, 0f), new Vector2(900f, 50f), 0f, new Vector2(0f, 0.5f), new Vector2(0f, 0.5f));
        var statusBadgeTmp = CreateTMP(headerObj.transform, "StatusBadge", "● LIVE TELEMETRY ACTIVE", 18, TextAlignmentOptions.MidlineRight, new Color(0.13f, 0.77f, 0.37f), new Vector2(-22f, 0f), new Vector2(400f, 50f), 0f, new Vector2(1f, 0.5f), new Vector2(1f, 0.5f));

        // Left Column: Energy, Kinematics & Formulas
        var leftColObj = new GameObject("Left_Column");
        leftColObj.transform.SetParent(bgObj.transform, false);
        var lcRt = leftColObj.AddComponent<RectTransform>();
        lcRt.anchorMin = new Vector2(0f, 0f);
        lcRt.anchorMax = new Vector2(0.48f, 1f);
        lcRt.offsetMin = new Vector2(40f, 35f);
        lcRt.offsetMax = new Vector2(-15f, -95f);

        // Card 1: Mechanical Energy Conservation
        var energyCard = new GameObject("Energy_Card");
        energyCard.transform.SetParent(leftColObj.transform, false);
        var ecRt = energyCard.AddComponent<RectTransform>();
        ecRt.anchorMin = new Vector2(0f, 1f);
        ecRt.anchorMax = new Vector2(1f, 1f);
        ecRt.pivot = new Vector2(0.5f, 1f);
        ecRt.anchoredPosition = new Vector2(0f, 0f);
        ecRt.sizeDelta = new Vector2(0f, 185f);
        var ecImg = energyCard.AddComponent<Image>();
        ecImg.color = new Color(0.07f, 0.12f, 0.18f, 0.92f);

        CreateTMP(energyCard.transform, "Title", "Mechanical Energy Conservation", 20, TextAlignmentOptions.TopLeft, new Color(0f, 0.85f, 1f), new Vector2(25f, -15f), new Vector2(400f, 30f));
        var totalETmp = CreateTMP(energyCard.transform, "TotalEnergy", "0.167 J", 24, TextAlignmentOptions.TopRight, new Color(0f, 0.94f, 1f), new Vector2(-25f, -15f), new Vector2(250f, 30f), 0f, new Vector2(1f, 1f), new Vector2(1f, 1f));

        // Energy Bar
        var barRoot = new GameObject("Energy_Bar_Root");
        barRoot.transform.SetParent(energyCard.transform, false);
        var barRt = barRoot.AddComponent<RectTransform>();
        barRt.anchorMin = new Vector2(0f, 1f);
        barRt.anchorMax = new Vector2(1f, 1f);
        barRt.pivot = new Vector2(0.5f, 1f);
        barRt.anchoredPosition = new Vector2(0f, -60f);
        barRt.sizeDelta = new Vector2(-50f, 26f);
        var barImg = barRoot.AddComponent<Image>();
        barImg.color = new Color(0.09f, 0.15f, 0.21f, 1.0f);

        var keBarSlider = CreateEnergySlider(barRoot.transform, "KE_Slider", new Color(0.13f, 0.77f, 0.37f), true);
        var peBarSlider = CreateEnergySlider(barRoot.transform, "PE_Slider", new Color(0.0f, 0.85f, 1.0f), false);

        var keTmp = CreateTMP(energyCard.transform, "KineticText", "■ Kinetic: 0.000 J", 16, TextAlignmentOptions.TopLeft, new Color(0.13f, 0.77f, 0.37f), new Vector2(25f, -100f), new Vector2(300f, 30f));
        var peTmp = CreateTMP(energyCard.transform, "PotentialText", "■ Potential: 0.167 J", 16, TextAlignmentOptions.TopRight, new Color(0f, 0.85f, 1f), new Vector2(-25f, -100f), new Vector2(300f, 30f), 0f, new Vector2(1f, 1f), new Vector2(1f, 1f));

        // Card 2: Dynamic Force & Kinematics
        var kinCard = new GameObject("Kinematics_Card");
        kinCard.transform.SetParent(leftColObj.transform, false);
        var kcRt = kinCard.AddComponent<RectTransform>();
        kcRt.anchorMin = new Vector2(0f, 1f);
        kcRt.anchorMax = new Vector2(1f, 1f);
        kcRt.pivot = new Vector2(0.5f, 1f);
        kcRt.anchoredPosition = new Vector2(0f, -200f);
        kcRt.sizeDelta = new Vector2(0f, 280f);
        var kcImg = kinCard.AddComponent<Image>();
        kcImg.color = new Color(0.07f, 0.12f, 0.18f, 0.92f);

        CreateTMP(kinCard.transform, "Title", "Dynamic Force & Kinematics", 20, TextAlignmentOptions.TopLeft, new Color(0f, 0.85f, 1f), new Vector2(25f, -15f), new Vector2(500f, 30f));

        CreateTMP(kinCard.transform, "VLabel", "Linear Tangential Speed (v = L·|ω|):", 17, TextAlignmentOptions.MidlineLeft, new Color(0.58f, 0.64f, 0.72f), new Vector2(25f, -65f), new Vector2(450f, 30f));
        var vTmp = CreateTMP(kinCard.transform, "VVal", "0.00 m/s", 18, TextAlignmentOptions.MidlineRight, Color.white, new Vector2(-25f, -65f), new Vector2(200f, 30f), 0f, new Vector2(1f, 1f), new Vector2(1f, 1f));

        CreateTMP(kinCard.transform, "TensionLabel", "String Tension Force (F_T):", 17, TextAlignmentOptions.MidlineLeft, new Color(0.58f, 0.64f, 0.72f), new Vector2(25f, -115f), new Vector2(450f, 30f));
        var tensionTmp = CreateTMP(kinCard.transform, "TensionVal", "4.74 N", 18, TextAlignmentOptions.MidlineRight, Color.white, new Vector2(-25f, -115f), new Vector2(200f, 30f), 0f, new Vector2(1f, 1f), new Vector2(1f, 1f));

        CreateTMP(kinCard.transform, "RestoringLabel", "Gravitational Restoring Force:", 17, TextAlignmentOptions.MidlineLeft, new Color(0.58f, 0.64f, 0.72f), new Vector2(25f, -165f), new Vector2(450f, 30f));
        var restoringTmp = CreateTMP(kinCard.transform, "RestoringVal", "1.27 N", 18, TextAlignmentOptions.MidlineRight, Color.white, new Vector2(-25f, -165f), new Vector2(200f, 30f), 0f, new Vector2(1f, 1f), new Vector2(1f, 1f));

        CreateTMP(kinCard.transform, "CentripetalLabel", "Centripetal Acceleration (a_c = v²/L):", 17, TextAlignmentOptions.MidlineLeft, new Color(0.58f, 0.64f, 0.72f), new Vector2(25f, -215f), new Vector2(450f, 30f));
        CreateTMP(kinCard.transform, "CentripetalVal", "Live v²/L m/s²", 18, TextAlignmentOptions.MidlineRight, new Color(0.49f, 0.92f, 1f), new Vector2(-25f, -215f), new Vector2(200f, 30f), 0f, new Vector2(1f, 1f), new Vector2(1f, 1f));

        // Card 3: Harmonic Period Formulas
        var formCard = new GameObject("Formulas_Card");
        formCard.transform.SetParent(leftColObj.transform, false);
        var fcRt = formCard.AddComponent<RectTransform>();
        fcRt.anchorMin = new Vector2(0f, 1f);
        fcRt.anchorMax = new Vector2(1f, 1f);
        fcRt.pivot = new Vector2(0.5f, 1f);
        fcRt.anchoredPosition = new Vector2(0f, -495f);
        fcRt.sizeDelta = new Vector2(0f, 255f);
        var fcImg = formCard.AddComponent<Image>();
        fcImg.color = new Color(0.07f, 0.12f, 0.18f, 0.92f);

        CreateTMP(formCard.transform, "Title", "Harmonic Period Formulas", 20, TextAlignmentOptions.TopLeft, new Color(0f, 0.85f, 1f), new Vector2(25f, -15f), new Vector2(500f, 30f));
        string formBody = "<color=#00F0FF><b>T₀ = 2π √(L / g)</b></color>\n" +
                          "<color=#94A3B8>Small-angle linear harmonic approximation (θ < 15°)</color>\n\n" +
                          "<color=#7DEBFF><b>T = 4 √(L / g) · K(sin(θ₀ / 2))</b></color>\n" +
                          "<color=#94A3B8>Exact complete elliptic integral of the first kind (AGM method)</color>\n\n" +
                          "<color=#64748B>Restoring torque decreases relative to θ at higher amplitudes, lengthening the period.</color>";
        CreateTMP(formCard.transform, "FormulasBody", formBody, 16, TextAlignmentOptions.TopLeft, Color.white, new Vector2(25f, -50f), new Vector2(660f, 190f), 8);

        // Right Column: Recorded Notebook Trials Table
        var rightColObj = new GameObject("Right_Column");
        rightColObj.transform.SetParent(bgObj.transform, false);
        var rcRt = rightColObj.AddComponent<RectTransform>();
        rcRt.anchorMin = new Vector2(0.50f, 0f);
        rcRt.anchorMax = new Vector2(1f, 1f);
        rcRt.offsetMin = new Vector2(15f, 35f);
        rcRt.offsetMax = new Vector2(-40f, -95f);
        var rcImg = rightColObj.AddComponent<Image>();
        rcImg.color = new Color(0.07f, 0.12f, 0.18f, 0.92f);

        CreateTMP(rightColObj.transform, "Title", "📖 RECORDED NOTEBOOK TRIALS", 22, TextAlignmentOptions.TopLeft, new Color(0f, 0.85f, 1f), new Vector2(25f, -20f), new Vector2(500f, 35f));

        // Table Header Row
        var thObj = new GameObject("Table_Header");
        thObj.transform.SetParent(rightColObj.transform, false);
        var thRt = thObj.AddComponent<RectTransform>();
        thRt.anchorMin = new Vector2(0f, 1f);
        thRt.anchorMax = new Vector2(1f, 1f);
        thRt.pivot = new Vector2(0.5f, 1f);
        thRt.anchoredPosition = new Vector2(0f, -65f);
        thRt.sizeDelta = new Vector2(-50f, 40f);
        var thImg = thObj.AddComponent<Image>();
        thImg.color = new Color(0.09f, 0.15f, 0.21f, 1.0f);

        CreateTMP(thObj.transform, "THText", "<b>Trial #   Length(m)   Mass(kg)   10 Osc(s)   T_exp(s)   T_theo(s)   Error</b>", 14, TextAlignmentOptions.MidlineLeft, new Color(0f, 0.85f, 1f), new Vector2(12f, 0f), new Vector2(670f, 40f), 0f, new Vector2(0f, 0.5f), new Vector2(0f, 0.5f));

        // Rows Container
        var rowsContainerObj = new GameObject("Rows_Container");
        rowsContainerObj.transform.SetParent(rightColObj.transform, false);
        var rscRt = rowsContainerObj.AddComponent<RectTransform>();
        rscRt.anchorMin = new Vector2(0f, 1f);
        rscRt.anchorMax = new Vector2(1f, 1f);
        rscRt.pivot = new Vector2(0.5f, 1f);
        rscRt.anchoredPosition = new Vector2(0f, -110f);
        rscRt.sizeDelta = new Vector2(-50f, 470f);

        var vlg = rowsContainerObj.AddComponent<VerticalLayoutGroup>();
        vlg.childAlignment = TextAnchor.UpperCenter;
        vlg.childControlWidth = true;
        vlg.childControlHeight = false;
        vlg.childForceExpandWidth = true;
        vlg.childForceExpandHeight = false;
        vlg.spacing = 6f;

        // Notice & Summary
        var noticeTmp = CreateTMP(rightColObj.transform, "EmptyNotice", "No trials logged yet. Pull bob or click <b>[RECORD TRIAL]</b> to log verified laboratory data.", 16, TextAlignmentOptions.Center, new Color(0.58f, 0.64f, 0.72f), new Vector2(0f, -280f), new Vector2(660f, 60f), 0f, new Vector2(0.5f, 1f), new Vector2(0.5f, 0.5f));
        var summaryTmp = CreateTMP(rightColObj.transform, "SummaryStats", "Total Trials Logged: 0 | Latest Theoretical: 1.794 s", 15, TextAlignmentOptions.MidlineLeft, new Color(0.70f, 0.80f, 0.90f), new Vector2(25f, -595f), new Vector2(660f, 30f));

        // Action Buttons
        float actY = -645f;
        var recBtn = CreateStyledBtn(rightColObj.transform, "RecordBtn", "📝 RECORD TRIAL", new Vector2(-230f, actY), new Vector2(205f, 54f), new Color(0.01f, 0.52f, 0.78f));
        var exportBtn = CreateStyledBtn(rightColObj.transform, "ExportBtn", "📊 EXPORT CSV", new Vector2(0f, actY), new Vector2(205f, 54f), new Color(0.02f, 0.59f, 0.41f));
        var clearBtn = CreateStyledBtn(rightColObj.transform, "ClearBtn", "↺ CLEAR ALL", new Vector2(230f, actY), new Vector2(205f, 54f), new Color(0.78f, 0.15f, 0.15f));

        // Attach LabNotebookWallBoard
        var nbComp = root.AddComponent<LabNotebookWallBoard>();
        var so = new SerializedObject(nbComp);
        so.FindProperty("physics").objectReferenceValue = physics;
        so.FindProperty("stopwatch").objectReferenceValue = stopwatch;
        so.FindProperty("experimentManager").objectReferenceValue = expMgr;
        so.FindProperty("statusBadgeText").objectReferenceValue = statusBadgeTmp;
        so.FindProperty("totalEnergyText").objectReferenceValue = totalETmp;
        so.FindProperty("kineticEnergyText").objectReferenceValue = keTmp;
        so.FindProperty("potentialEnergyText").objectReferenceValue = peTmp;
        so.FindProperty("kineticEnergyBar").objectReferenceValue = keBarSlider;
        so.FindProperty("potentialEnergyBar").objectReferenceValue = peBarSlider;
        so.FindProperty("velocityText").objectReferenceValue = vTmp;
        so.FindProperty("tensionText").objectReferenceValue = tensionTmp;
        so.FindProperty("restoringForceText").objectReferenceValue = restoringTmp;
        so.FindProperty("tableRowsContainer").objectReferenceValue = rowsContainerObj.transform;
        so.FindProperty("emptyTableNoticeText").objectReferenceValue = noticeTmp;
        so.FindProperty("summaryStatsText").objectReferenceValue = summaryTmp;
        so.FindProperty("recordTrialButton").objectReferenceValue = recBtn;
        so.FindProperty("exportCsvButton").objectReferenceValue = exportBtn;
        so.FindProperty("clearAllButton").objectReferenceValue = clearBtn;
        so.ApplyModifiedProperties();

        Debug.Log("[ModernLabSceneBuilder] Left_Wall_Notebook_Board created successfully.");
    }

    private static void CreateTrimBar(Transform parent, Vector3 localPos)
    {
        var trim = GameObject.CreatePrimitive(PrimitiveType.Cube);
        trim.name = "Cyan_Trim_Bar";
        trim.transform.SetParent(parent, false);
        trim.transform.localPosition = localPos;
        trim.transform.localRotation = Quaternion.identity;
        trim.transform.localScale = new Vector3(2.70f, 0.035f, 0.05f);
        var r = trim.GetComponent<Renderer>();
        if (r != null) r.material.color = new Color(0.0f, 0.85f, 1.0f);
    }

    private static TextMeshProUGUI CreateTMP(Transform parent, string name, string text, float fontSize, TextAlignmentOptions align, Color color, Vector2 anchoredPos, Vector2 sizeDelta, float lineSpacing = 0f, Vector2? anchor = null, Vector2? pivot = null)
    {
        var obj = new GameObject(name);
        obj.transform.SetParent(parent, false);
        var rt = obj.AddComponent<RectTransform>();
        Vector2 a = anchor ?? new Vector2(0f, 1f);
        Vector2 p = pivot ?? new Vector2(0f, 1f);
        rt.anchorMin = a;
        rt.anchorMax = a;
        rt.pivot = p;
        rt.anchoredPosition = anchoredPos;
        rt.sizeDelta = sizeDelta;

        var tmp = obj.AddComponent<TextMeshProUGUI>();
        tmp.text = text;
        tmp.fontSize = fontSize;
        tmp.alignment = align;
        tmp.color = color;
        if (lineSpacing != 0f) tmp.lineSpacing = lineSpacing;
        return tmp;
    }

    private static Button CreateStyledBtn(Transform parent, string name, string label, Vector2 pos, Vector2 size, Color bgColor)
    {
        var btnObj = new GameObject(name);
        btnObj.transform.SetParent(parent, false);
        var rt = btnObj.AddComponent<RectTransform>();
        rt.anchorMin = new Vector2(0.5f, 1f);
        rt.anchorMax = new Vector2(0.5f, 1f);
        rt.pivot = new Vector2(0.5f, 1f);
        rt.anchoredPosition = pos;
        rt.sizeDelta = size;

        var img = btnObj.AddComponent<Image>();
        img.color = bgColor;

        var btn = btnObj.AddComponent<Button>();
        var colors = btn.colors;
        colors.normalColor = Color.white;
        colors.highlightedColor = Color.Lerp(bgColor, Color.white, 0.35f);
        colors.pressedColor = Color.white;
        btn.colors = colors;

        var txtObj = new GameObject("Label");
        txtObj.transform.SetParent(btnObj.transform, false);
        var txtRt = txtObj.AddComponent<RectTransform>();
        txtRt.anchorMin = Vector2.zero;
        txtRt.anchorMax = Vector2.one;
        txtRt.offsetMin = Vector2.zero;
        txtRt.offsetMax = Vector2.zero;

        var tmp = txtObj.AddComponent<TextMeshProUGUI>();
        tmp.text = label;
        tmp.fontSize = 17;
        tmp.fontStyle = FontStyles.Bold;
        tmp.alignment = TextAlignmentOptions.Center;
        tmp.color = Color.white;

        return btn;
    }

    private static Slider CreateEnergySlider(Transform parent, string name, Color fillColor, bool isKinetic)
    {
        var sliderObj = new GameObject(name);
        sliderObj.transform.SetParent(parent, false);
        var rt = sliderObj.AddComponent<RectTransform>();
        rt.anchorMin = Vector2.zero;
        rt.anchorMax = Vector2.one;
        rt.offsetMin = Vector2.zero;
        rt.offsetMax = Vector2.zero;

        var slider = sliderObj.AddComponent<Slider>();
        slider.minValue = 0f;
        slider.maxValue = 1f;
        slider.value = isKinetic ? 0f : 1f;
        slider.interactable = false;

        var fillArea = new GameObject("Fill Area");
        fillArea.transform.SetParent(sliderObj.transform, false);
        var faRt = fillArea.AddComponent<RectTransform>();
        faRt.anchorMin = Vector2.zero;
        faRt.anchorMax = Vector2.one;
        faRt.offsetMin = Vector2.zero;
        faRt.offsetMax = Vector2.zero;

        var fill = new GameObject("Fill");
        fill.transform.SetParent(fillArea.transform, false);
        var fRt = fill.AddComponent<RectTransform>();
        fRt.anchorMin = Vector2.zero;
        fRt.anchorMax = Vector2.one;
        fRt.offsetMin = Vector2.zero;
        fRt.offsetMax = Vector2.zero;

        var fillImg = fill.AddComponent<Image>();
        fillImg.color = fillColor;

        slider.fillRect = fRt;
        return slider;
    }

    private static void BuildPhysicalControlConsole(XRInteractionManager xrMgr, PendulumPhysics physics, StopwatchTimer stopwatch)
    {
        var consoleRoot = new GameObject("Physical_Control_Console");
        consoleRoot.transform.position = new Vector3(0.52f, 0.96f, 0.88f);
        consoleRoot.transform.rotation = Quaternion.Euler(15f, 180f, 0f);

        // Base plate
        var baseObj = GameObject.CreatePrimitive(PrimitiveType.Cube);
        baseObj.name = "Console_Base_Plate";
        baseObj.transform.SetParent(consoleRoot.transform, false);
        baseObj.transform.localPosition = Vector3.zero;
        baseObj.transform.localRotation = Quaternion.identity;
        baseObj.transform.localScale = new Vector3(0.40f, 0.03f, 0.18f);

        var baseRenderer = baseObj.GetComponent<Renderer>();
        if (baseRenderer != null)
        {
            baseRenderer.material.color = new Color(0.12f, 0.15f, 0.18f);
        }

        // Create 4 Push Buttons: START, PAUSE, RESET, GRAVITY
        CreateConsoleButton(consoleRoot.transform, xrMgr, "Btn_Start", "START", new Vector3(-0.13f, 0.02f, 0.03f), new Color(0.0f, 0.85f, 0.3f), LabButtonAction.StartOscillation);
        CreateConsoleButton(consoleRoot.transform, xrMgr, "Btn_Pause", "PAUSE", new Vector3(-0.04f, 0.02f, 0.03f), new Color(1.0f, 0.75f, 0.0f), LabButtonAction.PauseOscillation);
        CreateConsoleButton(consoleRoot.transform, xrMgr, "Btn_Reset", "RESET", new Vector3(0.05f, 0.02f, 0.03f), new Color(0.95f, 0.15f, 0.15f), LabButtonAction.ResetExperiment);
        CreateConsoleButton(consoleRoot.transform, xrMgr, "Btn_Gravity", "GRAVITY\nEarth (9.81)", new Vector3(0.14f, 0.02f, -0.01f), new Color(0.0f, 0.75f, 1.0f), LabButtonAction.CycleGravity, new Vector3(0.07f, 0.025f, 0.06f));
    }

    private static void CreateConsoleButton(Transform parent, XRInteractionManager xrMgr, string name, string label, Vector3 localPos, Color color, LabButtonAction action, Vector3? sizeOverride = null)
    {
        var btnObj = new GameObject(name);
        btnObj.transform.SetParent(parent, false);
        btnObj.transform.localPosition = localPos;
        btnObj.transform.localRotation = Quaternion.identity;

        Vector3 scale = sizeOverride ?? new Vector3(0.055f, 0.03f, 0.055f);

        // Button plunger
        var plungerObj = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        plungerObj.name = "Plunger";
        plungerObj.transform.SetParent(btnObj.transform, false);
        plungerObj.transform.localPosition = Vector3.zero;
        plungerObj.transform.localRotation = Quaternion.identity;
        plungerObj.transform.localScale = scale;

        var cylCol = plungerObj.GetComponent<Collider>();
        if (cylCol != null) Object.DestroyImmediate(cylCol);

        var plungerRenderer = plungerObj.GetComponent<Renderer>();
        if (plungerRenderer != null)
        {
            plungerRenderer.material.color = color;
        }

        var boxCol = btnObj.AddComponent<BoxCollider>();
        boxCol.size = new Vector3(scale.x * 1.2f, scale.y * 1.5f, scale.z * 1.2f);
        boxCol.center = Vector3.zero;

        var canvasObj = new GameObject("Button_Canvas");
        canvasObj.transform.SetParent(plungerObj.transform, false);
        canvasObj.transform.localPosition = new Vector3(0f, 1.05f, 0f);
        canvasObj.transform.localRotation = Quaternion.Euler(90f, 180f, 0f);
        canvasObj.transform.localScale = new Vector3(0.008f, 0.008f, 0.008f);

        var canvas = canvasObj.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.WorldSpace;

        var textObj = new GameObject("Label");
        textObj.transform.SetParent(canvasObj.transform, false);
        var rt = textObj.AddComponent<RectTransform>();
        rt.anchorMin = Vector2.zero;
        rt.anchorMax = Vector2.one;
        rt.offsetMin = Vector2.zero;
        rt.offsetMax = Vector2.zero;
        rt.sizeDelta = new Vector2(90f, 90f);

        var tmp = textObj.AddComponent<TextMeshProUGUI>();
        tmp.text = label;
        tmp.fontSize = label.Contains("\n") ? 13 : 16;
        tmp.fontStyle = FontStyles.Bold;
        tmp.alignment = TextAlignmentOptions.Center;
        tmp.color = Color.white;
#pragma warning disable CS0618
        tmp.enableWordWrapping = true;
#pragma warning restore CS0618

        var pushBtn = btnObj.AddComponent<XRPhysicalPushButton>();
        pushBtn.interactionManager = xrMgr;
        pushBtn.actionType = action;
        pushBtn.buttonPlunger = plungerObj.transform;
        pushBtn.buttonRenderer = plungerRenderer;
        pushBtn.labelText = tmp;
        pushBtn.normalColor = color;
        pushBtn.hoverColor = Color.Lerp(color, Color.white, 0.4f);
        pushBtn.pressedColor = Color.white;
        pushBtn.pressDepth = 0.012f;
    }

    [InitializeOnLoadMethod]
    private static void OnDomainReloadAutoBuild()
    {
        EditorApplication.delayCall += () =>
        {
            if (EditorApplication.isPlayingOrWillChangePlaymode) return;
            if (!SessionState.GetBool("ModernLabSceneBuilt_VRConsole_V5", false))
            {
                SessionState.SetBool("ModernLabSceneBuilt_VRConsole_V5", true);
                Debug.Log("[ModernLabSceneBuilder] Auto-building scene with VR Floor-Stand Console & Overhead Display...");
                BuildCompleteModernLabScene();
            }
        };
    }

    private static void BuildTabletopReadingConsole(XRInteractionManager xrMgr, PendulumPhysics physics, StopwatchTimer stopwatch, ExperimentManager expMgr)
    {
        // Floor-mounted side kiosk beside the demonstration table, facing straight forward toward player at (0, 0, 1.85)
        var root = new GameObject("VR_Tabletop_Reading_Console");
        root.transform.position = new Vector3(-1.45f, 1.35f, 0.90f);
        root.transform.rotation = Quaternion.Euler(12f, 205f, 0f);

        // 1. Upright Floor Pedestal Stand (positioned behind monitor chassis, flat on floor Y=0)
        var pedestalRoot = new GameObject("Pedestal_Stand_Base");
        pedestalRoot.transform.SetParent(root.transform, false);
        // Cancel the 12 deg tilt so the floor pole stays vertical and base sits flat on floor
        pedestalRoot.transform.localRotation = Quaternion.Euler(-12f, 0f, 0f);
        pedestalRoot.transform.localPosition = new Vector3(0f, 0f, 0.10f);

        var standFoot = GameObject.CreatePrimitive(PrimitiveType.Cube);
        standFoot.name = "Floor_Base_Plate";
        standFoot.transform.SetParent(pedestalRoot.transform, false);
        standFoot.transform.localPosition = new Vector3(0f, -1.33f, 0f);
        standFoot.transform.localRotation = Quaternion.identity;
        standFoot.transform.localScale = new Vector3(0.46f, 0.03f, 0.42f);
        var footR = standFoot.GetComponent<Renderer>();
        if (footR != null) footR.material.color = new Color(0.10f, 0.14f, 0.20f);

        var standColumn = GameObject.CreatePrimitive(PrimitiveType.Cube);
        standColumn.name = "Pedestal_Column";
        standColumn.transform.SetParent(pedestalRoot.transform, false);
        standColumn.transform.localPosition = new Vector3(0f, -0.66f, 0.04f);
        standColumn.transform.localRotation = Quaternion.identity;
        standColumn.transform.localScale = new Vector3(0.08f, 1.35f, 0.06f);
        var neckR = standColumn.GetComponent<Renderer>();
        if (neckR != null) neckR.material.color = new Color(0.18f, 0.24f, 0.32f);

        var vesaBracket = GameObject.CreatePrimitive(PrimitiveType.Cube);
        vesaBracket.name = "VESA_Mount_Arm";
        vesaBracket.transform.SetParent(root.transform, false);
        vesaBracket.transform.localPosition = new Vector3(0f, 0f, 0.06f);
        vesaBracket.transform.localRotation = Quaternion.identity;
        vesaBracket.transform.localScale = new Vector3(0.18f, 0.18f, 0.07f);
        var vR = vesaBracket.GetComponent<Renderer>();
        if (vR != null) vR.material.color = new Color(0.14f, 0.19f, 0.26f);

        // Monitor Chassis Backplate
        var backplate = GameObject.CreatePrimitive(PrimitiveType.Cube);
        backplate.name = "Monitor_Chassis";
        backplate.transform.SetParent(root.transform, false);
        backplate.transform.localPosition = new Vector3(0f, 0f, 0.015f);
        backplate.transform.localRotation = Quaternion.identity;
        backplate.transform.localScale = new Vector3(0.88f, 0.58f, 0.03f);
        var bpR = backplate.GetComponent<Renderer>();
        if (bpR != null) bpR.material.color = new Color(0.06f, 0.10f, 0.16f);

        // Cyan Glowing Top Trim
        var topTrim = GameObject.CreatePrimitive(PrimitiveType.Cube);
        topTrim.name = "Cyan_Top_Trim";
        topTrim.transform.SetParent(root.transform, false);
        topTrim.transform.localPosition = new Vector3(0f, 0.292f, 0.005f);
        topTrim.transform.localRotation = Quaternion.identity;
        topTrim.transform.localScale = new Vector3(0.89f, 0.015f, 0.035f);
        var ttCol = topTrim.GetComponent<Collider>();
        if (ttCol != null) Object.DestroyImmediate(ttCol);
        var ttR = topTrim.GetComponent<Renderer>();
        if (ttR != null) ttR.material.color = new Color(0.0f, 0.85f, 1.0f);

        // BoxCollider positioned BEHIND the UI Canvas so raycasters hit UI buttons cleanly
        var col = root.AddComponent<BoxCollider>();
        col.size = new Vector3(0.88f, 0.58f, 0.03f);
        col.center = new Vector3(0f, 0f, 0.015f);

        // 2. WorldSpace Canvas
        var canvasObj = new GameObject("Reading_Canvas");
        canvasObj.transform.SetParent(root.transform, false);
        canvasObj.transform.localPosition = new Vector3(0f, 0f, -0.005f);
        canvasObj.transform.localRotation = Quaternion.identity;
        canvasObj.transform.localScale = new Vector3(0.001f, 0.001f, 0.001f);

        var canvas = canvasObj.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.WorldSpace;
        var scaler = canvasObj.AddComponent<CanvasScaler>();
        scaler.dynamicPixelsPerUnit = 10f;
        canvasObj.AddComponent<GraphicRaycaster>();
        canvasObj.AddComponent<TrackedDeviceGraphicRaycaster>();

        var canvasRt = canvasObj.GetComponent<RectTransform>();
        canvasRt.sizeDelta = new Vector2(850f, 550f);

        // Background Panel
        var bgObj = new GameObject("Background");
        bgObj.transform.SetParent(canvasObj.transform, false);
        var bgRt = bgObj.AddComponent<RectTransform>();
        bgRt.anchorMin = Vector2.zero;
        bgRt.anchorMax = Vector2.one;
        bgRt.offsetMin = Vector2.zero;
        bgRt.offsetMax = Vector2.zero;
        var bgImg = bgObj.AddComponent<Image>();
        bgImg.color = new Color(0.04f, 0.08f, 0.13f, 0.96f);

        // A. Header Bar (anchorMin.x=0, anchorMax.x=1 -> sizeDelta.x = -40 margin!)
        var headerObj = new GameObject("Header");
        headerObj.transform.SetParent(bgObj.transform, false);
        var hRt = headerObj.AddComponent<RectTransform>();
        hRt.anchorMin = new Vector2(0f, 1f);
        hRt.anchorMax = new Vector2(1f, 1f);
        hRt.pivot = new Vector2(0.5f, 1f);
        hRt.anchoredPosition = new Vector2(0f, -12f);
        hRt.sizeDelta = new Vector2(-40f, 40f);
        var hImg = headerObj.AddComponent<Image>();
        hImg.color = new Color(0.08f, 0.15f, 0.22f, 0.95f);

        var titleTmp = CreateTMP(headerObj.transform, "Title", "🔬 LIVE TELEMETRY & CONTROLS", 20, TextAlignmentOptions.MidlineLeft, new Color(0f, 0.9f, 1f), new Vector2(18f, 0f), new Vector2(460f, 36f), 0f, new Vector2(0f, 0.5f), new Vector2(0f, 0.5f));
        titleTmp.fontStyle = FontStyles.Bold;

        var statusBadgeTmp = CreateTMP(headerObj.transform, "StatusBadge", "■ READY TO RELEASE", 16, TextAlignmentOptions.MidlineRight, new Color(0.4f, 0.8f, 1f), new Vector2(-18f, 0f), new Vector2(280f, 36f), 0f, new Vector2(1f, 0.5f), new Vector2(1f, 0.5f));
        statusBadgeTmp.fontStyle = FontStyles.Bold;

        // B. Telemetry Cards Row
        // Card 1: Angle
        var card1 = CreateCard(bgObj.transform, "Card_Angle", new Vector2(-270f, 150f), new Vector2(250f, 105f));
        CreateTMP(card1.transform, "CardTitle", "CURRENT ANGLE", 13, TextAlignmentOptions.Center, new Color(0.6f, 0.8f, 1f), new Vector2(0f, -18f), new Vector2(240f, 22f), 0f, new Vector2(0.5f, 1f), new Vector2(0.5f, 0.5f));
        var angleTmp = CreateTMP(card1.transform, "AngleValue", "15.0°", 42, TextAlignmentOptions.Center, new Color(0f, 0.95f, 1f), new Vector2(0f, -60f), new Vector2(240f, 50f), 0f, new Vector2(0.5f, 1f), new Vector2(0.5f, 0.5f));
        angleTmp.fontStyle = FontStyles.Bold;

        // Card 2: Stopwatch / 10 Osc
        var card2 = CreateCard(bgObj.transform, "Card_Time", new Vector2(0f, 150f), new Vector2(260f, 105f));
        CreateTMP(card2.transform, "CardTitle", "ELAPSED TIME (10 OSC)", 13, TextAlignmentOptions.Center, new Color(0.6f, 0.8f, 1f), new Vector2(0f, -18f), new Vector2(250f, 22f), 0f, new Vector2(0.5f, 1f), new Vector2(0.5f, 0.5f));
        var timeTmp = CreateTMP(card2.transform, "TimeValue", "0.00s (0/10)", 34, TextAlignmentOptions.Center, new Color(1f, 0.92f, 0.2f), new Vector2(0f, -60f), new Vector2(250f, 50f), 0f, new Vector2(0.5f, 1f), new Vector2(0.5f, 0.5f));
        timeTmp.fontStyle = FontStyles.Bold;

        // Card 3: Period Analysis
        var card3 = CreateCard(bgObj.transform, "Card_Period", new Vector2(270f, 150f), new Vector2(250f, 105f));
        CreateTMP(card3.transform, "CardTitle", "PERIOD & ERROR", 13, TextAlignmentOptions.Center, new Color(0.6f, 0.8f, 1f), new Vector2(0f, -16f), new Vector2(240f, 20f), 0f, new Vector2(0.5f, 1f), new Vector2(0.5f, 0.5f));
        var expTTmp = CreateTMP(card3.transform, "ExpT", "T_exp: -- s", 16, TextAlignmentOptions.MidlineLeft, new Color(0.2f, 0.95f, 0.4f), new Vector2(15f, -42f), new Vector2(220f, 22f), 0f, new Vector2(0f, 1f), new Vector2(0f, 0.5f));
        var theoTTmp = CreateTMP(card3.transform, "TheoT", "T_theo: 1.798s", 16, TextAlignmentOptions.MidlineLeft, new Color(0.6f, 0.85f, 1f), new Vector2(15f, -64f), new Vector2(220f, 22f), 0f, new Vector2(0f, 1f), new Vector2(0f, 0.5f));
        var errTmp = CreateTMP(card3.transform, "Error", "Error: -- %", 16, TextAlignmentOptions.MidlineLeft, new Color(1f, 0.7f, 0.2f), new Vector2(15f, -86f), new Vector2(220f, 22f), 0f, new Vector2(0f, 1f), new Vector2(0f, 0.5f));
        errTmp.fontStyle = FontStyles.Bold;

        // C. Config Summary Banner
        var configSummaryTmp = CreateTMP(bgObj.transform, "ConfigSummary", "L: 0.80m | m: 0.50kg | g: 9.81 m/s² (Earth)", 15, TextAlignmentOptions.Center, new Color(0.7f, 0.85f, 0.95f), new Vector2(0f, 75f), new Vector2(810f, 24f), 0f, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f));

        // D. Action Buttons Row 1 (Start, Pause, Reset, Record)
        var startBtn = CreateConsoleBtn(bgObj.transform, "Btn_Start", "▶ START", new Vector2(-280f, 25f), new Vector2(150f, 46f), new Color(0.0f, 0.75f, 0.35f));
        var pauseBtn = CreateConsoleBtn(bgObj.transform, "Btn_Pause", "⏸ PAUSE", new Vector2(-115f, 25f), new Vector2(150f, 46f), new Color(0.95f, 0.65f, 0.05f));
        var resetBtn = CreateConsoleBtn(bgObj.transform, "Btn_Reset", "⏹ RESET", new Vector2(50f, 25f), new Vector2(150f, 46f), new Color(0.85f, 0.15f, 0.15f));
        var recordBtn = CreateConsoleBtn(bgObj.transform, "Btn_Record", "📸 RECORD TRIAL", new Vector2(245f, 25f), new Vector2(210f, 46f), new Color(0.0f, 0.65f, 0.95f));

        // E. Parameter Adjustments Row 2
        // Length - / +
        var lenMinusBtn = CreateConsoleBtn(bgObj.transform, "Btn_LenMinus", "◀ L -", new Vector2(-330f, -32f), new Vector2(75f, 38f), new Color(0.15f, 0.22f, 0.32f));
        var lenValTmp = CreateTMP(bgObj.transform, "LenVal", "0.80m", 16, TextAlignmentOptions.Center, Color.white, new Vector2(-255f, -32f), new Vector2(70f, 38f), 0f, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f));
        lenValTmp.fontStyle = FontStyles.Bold;
        var lenPlusBtn = CreateConsoleBtn(bgObj.transform, "Btn_LenPlus", "L + ▶", new Vector2(-180f, -32f), new Vector2(75f, 38f), new Color(0.15f, 0.22f, 0.32f));

        // Angle - / +
        var angMinusBtn = CreateConsoleBtn(bgObj.transform, "Btn_AngMinus", "◀ θ -", new Vector2(-75f, -32f), new Vector2(75f, 38f), new Color(0.15f, 0.22f, 0.32f));
        var angValTmp = CreateTMP(bgObj.transform, "AngVal", "15°", 16, TextAlignmentOptions.Center, Color.white, new Vector2(0f, -32f), new Vector2(65f, 38f), 0f, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f));
        angValTmp.fontStyle = FontStyles.Bold;
        var angPlusBtn = CreateConsoleBtn(bgObj.transform, "Btn_AngPlus", "θ + ▶", new Vector2(75f, -32f), new Vector2(75f, 38f), new Color(0.15f, 0.22f, 0.32f));

        // Gravity Cycle Button
        var gravBtn = CreateConsoleBtn(bgObj.transform, "Btn_Gravity", "🌍 Earth (9.81)", new Vector2(245f, -32f), new Vector2(210f, 38f), new Color(0.18f, 0.28f, 0.45f));
        var gravLabelTmp = gravBtn.GetComponentInChildren<TextMeshProUGUI>();

        // F. Recent Trial Log Box
        var logBox = CreateCard(bgObj.transform, "Recent_Trials_Box", new Vector2(0f, -145f), new Vector2(810f, 135f));
        var logTmp = CreateTMP(logBox.transform, "LogText", "<b>RECENT TRIAL LOG:</b>\n<i>No trials recorded yet. Release bob and press [RECORD TRIAL]</i>", 15, TextAlignmentOptions.TopLeft, new Color(0.85f, 0.92f, 1f), new Vector2(16f, -14f), new Vector2(778f, 105f), 5f, new Vector2(0f, 1f), new Vector2(0f, 1f));

        // Wire VRTabletopReadingConsole component
        var consoleComp = root.AddComponent<VRTabletopReadingConsole>();
        var so = new SerializedObject(consoleComp);
        so.FindProperty("physics").objectReferenceValue = physics;
        so.FindProperty("stopwatch").objectReferenceValue = stopwatch;
        so.FindProperty("experimentManager").objectReferenceValue = expMgr;

        so.FindProperty("titleText").objectReferenceValue = titleTmp;
        so.FindProperty("statusBadgeText").objectReferenceValue = statusBadgeTmp;
        so.FindProperty("angleDisplay").objectReferenceValue = angleTmp;
        so.FindProperty("timeDisplay").objectReferenceValue = timeTmp;
        so.FindProperty("periodExpDisplay").objectReferenceValue = expTTmp;
        so.FindProperty("periodTheoDisplay").objectReferenceValue = theoTTmp;
        so.FindProperty("errorDisplay").objectReferenceValue = errTmp;
        so.FindProperty("configSummaryDisplay").objectReferenceValue = configSummaryTmp;
        so.FindProperty("recentTrialsSummary").objectReferenceValue = logTmp;

        so.FindProperty("startButton").objectReferenceValue = startBtn;
        so.FindProperty("pauseButton").objectReferenceValue = pauseBtn;
        so.FindProperty("resetButton").objectReferenceValue = resetBtn;
        so.FindProperty("recordButton").objectReferenceValue = recordBtn;
        so.FindProperty("gravityButton").objectReferenceValue = gravBtn;
        so.FindProperty("lengthMinusButton").objectReferenceValue = lenMinusBtn;
        so.FindProperty("lengthPlusButton").objectReferenceValue = lenPlusBtn;
        so.FindProperty("angleMinusButton").objectReferenceValue = angMinusBtn;
        so.FindProperty("anglePlusButton").objectReferenceValue = angPlusBtn;

        so.FindProperty("gravityButtonLabel").objectReferenceValue = gravLabelTmp;
        so.FindProperty("lengthValueLabel").objectReferenceValue = lenValTmp;
        so.FindProperty("angleValueLabel").objectReferenceValue = angValTmp;

        so.ApplyModifiedProperties();
        Debug.Log("[ModernLabSceneBuilder] VR_Tabletop_Reading_Console created successfully.");
    }

    private static void BuildOverheadTelemetryDisplay(PendulumPhysics physics, StopwatchTimer stopwatch)
    {
        var root = new GameObject("Overhead_Telemetry_Display");
        // Mounted right above the pendulum axle (axle is at Y=2.00, Z=0.69), facing player at Z=1.85
        root.transform.position = new Vector3(0.01f, 2.22f, 0.69f);
        root.transform.rotation = Quaternion.Euler(0f, 180f, 0f);

        // Backplate
        var backplate = GameObject.CreatePrimitive(PrimitiveType.Cube);
        backplate.name = "HUD_Backplate";
        backplate.transform.SetParent(root.transform, false);
        backplate.transform.localPosition = new Vector3(0f, 0f, 0.01f);
        backplate.transform.localScale = new Vector3(1.15f, 0.22f, 0.02f);
        var r = backplate.GetComponent<Renderer>();
        if (r != null) r.material.color = new Color(0.05f, 0.08f, 0.14f);

        // Top cyan trim
        var trim = GameObject.CreatePrimitive(PrimitiveType.Cube);
        trim.name = "HUD_Trim";
        trim.transform.SetParent(root.transform, false);
        trim.transform.localPosition = new Vector3(0f, 0.11f, 0.005f);
        trim.transform.localScale = new Vector3(1.16f, 0.01f, 0.025f);
        var trR = trim.GetComponent<Renderer>();
        if (trR != null) trR.material.color = new Color(0.0f, 0.85f, 1.0f);

        // Canvas
        var canvasObj = new GameObject("HUD_Canvas");
        canvasObj.transform.SetParent(root.transform, false);
        canvasObj.transform.localPosition = new Vector3(0f, 0f, -0.005f);
        canvasObj.transform.localScale = new Vector3(0.001f, 0.001f, 0.001f);

        var canvas = canvasObj.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.WorldSpace;
        var canvasRt = canvasObj.GetComponent<RectTransform>();
        canvasRt.sizeDelta = new Vector2(1100f, 200f);

        var textTmp = CreateTMP(canvasObj.transform, "TelemetryText", "θ: 15.0°   |   t: 0.00s (0/10)   |   T_exp: -- s   |   T_theo: 1.798s", 26, TextAlignmentOptions.Center, Color.white, Vector2.zero, new Vector2(1080f, 180f), 0f, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f));
        textTmp.fontStyle = FontStyles.Bold;

        var hudComp = root.AddComponent<OverheadTelemetryDisplay>();
        var so = new SerializedObject(hudComp);
        so.FindProperty("physics").objectReferenceValue = physics;
        so.FindProperty("stopwatch").objectReferenceValue = stopwatch;
        so.FindProperty("telemetryText").objectReferenceValue = textTmp;
        so.ApplyModifiedProperties();
        Debug.Log("[ModernLabSceneBuilder] Overhead_Telemetry_Display created successfully.");
    }

    private static GameObject CreateCard(Transform parent, string name, Vector2 pos, Vector2 size)
    {
        var card = new GameObject(name);
        card.transform.SetParent(parent, false);
        var rt = card.AddComponent<RectTransform>();
        rt.anchorMin = new Vector2(0.5f, 0.5f);
        rt.anchorMax = new Vector2(0.5f, 0.5f);
        rt.pivot = new Vector2(0.5f, 0.5f);
        rt.anchoredPosition = pos;
        rt.sizeDelta = size;
        var img = card.AddComponent<Image>();
        img.color = new Color(0.07f, 0.12f, 0.19f, 0.92f);
        return card;
    }

    private static Button CreateConsoleBtn(Transform parent, string name, string label, Vector2 pos, Vector2 size, Color bgColor)
    {
        var btnObj = new GameObject(name);
        btnObj.transform.SetParent(parent, false);
        var rt = btnObj.AddComponent<RectTransform>();
        rt.anchorMin = new Vector2(0.5f, 0.5f);
        rt.anchorMax = new Vector2(0.5f, 0.5f);
        rt.pivot = new Vector2(0.5f, 0.5f);
        rt.anchoredPosition = pos;
        rt.sizeDelta = size;

        var img = btnObj.AddComponent<Image>();
        img.color = bgColor;

        var btn = btnObj.AddComponent<Button>();
        var colors = btn.colors;
        colors.normalColor = Color.white;
        colors.highlightedColor = Color.Lerp(bgColor, Color.white, 0.4f);
        colors.pressedColor = Color.white;
        btn.colors = colors;

        var txtObj = new GameObject("Label");
        txtObj.transform.SetParent(btnObj.transform, false);
        var txtRt = txtObj.AddComponent<RectTransform>();
        txtRt.anchorMin = Vector2.zero;
        txtRt.anchorMax = Vector2.one;
        txtRt.offsetMin = Vector2.zero;
        txtRt.offsetMax = Vector2.zero;

        var tmp = txtObj.AddComponent<TextMeshProUGUI>();
        tmp.text = label;
        tmp.fontSize = 17;
        tmp.fontStyle = FontStyles.Bold;
        tmp.alignment = TextAlignmentOptions.Center;
        tmp.color = Color.white;

        return btn;
    }
}
#endif
