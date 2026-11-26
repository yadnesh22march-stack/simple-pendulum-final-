using UnityEngine;

namespace SimplePendulumLab
{
    /// <summary>
    /// Master Coordinator for the Simple Pendulum Physics Laboratory.
    /// Wires together physics, visuals, stopwatch, audio, experiment stages, and UI.
    /// Provides keyboard shortcuts for rapid developer iteration in the Editor.
    /// </summary>
    public class SimplePendulumLabManager : MonoBehaviour
    {
        [Header("Core Subsystems")]
        [SerializeField] private PendulumPhysics physics;
        [SerializeField] private PendulumVisualController visualController;
        [SerializeField] private StopwatchTimer stopwatch;
        [SerializeField] private ExperimentManager experimentManager;
        [SerializeField] private WorldSpaceLabUI labUI;
        [SerializeField] private LabAudioManager audioManager;

        private void Awake()
        {
            if (physics == null) physics = FindAnyObjectByType<PendulumPhysics>();
            if (visualController == null) visualController = FindAnyObjectByType<PendulumVisualController>();
            if (stopwatch == null) stopwatch = FindAnyObjectByType<StopwatchTimer>();
            if (experimentManager == null) experimentManager = FindAnyObjectByType<ExperimentManager>();
            if (labUI == null) labUI = FindAnyObjectByType<WorldSpaceLabUI>();
            if (audioManager == null) audioManager = FindAnyObjectByType<LabAudioManager>();

            AutoAssignAudioClips();
        }

        private void Start()
        {
            Debug.Log("[SimplePendulumLab] Initialized successfully. Press Space to Start/Stop, R to Reset, 1-6 for Stages.");
            if (audioManager != null)
            {
                audioManager.PlayNarration("intro");
            }
        }

        private void Update()
        {
            HandleDeveloperShortcuts();
        }

        private void AutoAssignAudioClips()
        {
            if (audioManager == null) return;

            // Load from Resources or Assets/Audio if missing
            if (audioManager.introClip == null) audioManager.introClip = Resources.Load<AudioClip>("Audio/intro");
            if (audioManager.grabBobClip == null) audioManager.grabBobClip = Resources.Load<AudioClip>("Audio/grab_bob");
            if (audioManager.releaseBobClip == null) audioManager.releaseBobClip = Resources.Load<AudioClip>("Audio/release_bob");
            if (audioManager.lengthChangeClip == null) audioManager.lengthChangeClip = Resources.Load<AudioClip>("Audio/length_change");
            if (audioManager.massExperimentClip == null) audioManager.massExperimentClip = Resources.Load<AudioClip>("Audio/mass_experiment");
            if (audioManager.gravityExperimentClip == null) audioManager.gravityExperimentClip = Resources.Load<AudioClip>("Audio/gravity_experiment");
            if (audioManager.tenOscillationsClip == null) audioManager.tenOscillationsClip = Resources.Load<AudioClip>("Audio/ten_oscillations");
            if (audioManager.challengeCompleteClip == null) audioManager.challengeCompleteClip = Resources.Load<AudioClip>("Audio/challenge_complete");
        }

        private void HandleDeveloperShortcuts()
        {
            if (Input.GetKeyDown(KeyCode.Space))
            {
                if (physics != null)
                {
                    if (!physics.isRunning)
                    {
                        physics.StartOscillation();
                        if (stopwatch != null) stopwatch.StartTiming();
                    }
                    else
                    {
                        physics.TogglePause();
                    }
                }
            }

            if (Input.GetKeyDown(KeyCode.R))
            {
                if (physics != null) physics.ResetSimulation();
                if (stopwatch != null) stopwatch.ResetStopwatch();
            }

            if (Input.GetKeyDown(KeyCode.Return) || Input.GetKeyDown(KeyCode.KeypadEnter))
            {
                if (experimentManager != null) experimentManager.RecordCurrentTrial();
            }

            // Number keys 1-6 for quick stage hopping
            for (int i = 1; i <= 6; i++)
            {
                if (Input.GetKeyDown(KeyCode.Alpha0 + i) || Input.GetKeyDown(KeyCode.Keypad0 + i))
                {
                    if (experimentManager != null) experimentManager.SetStage(i);
                }
            }
        }
    }
}
