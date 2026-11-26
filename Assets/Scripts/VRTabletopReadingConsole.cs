using System;
using System.Text;
using UnityEngine;
using UnityEngine.UI;
using TMPro;

namespace SimplePendulumLab
{
    /// <summary>
    /// Interactive Tabletop VR Live Reading Screen and Control Console.
    /// Provides live oscillation telemetry, digital stopwatch readings, parameter controls,
    /// and instant trial recording with full VR ray laser, direct touch, and desktop support.
    /// </summary>
    public class VRTabletopReadingConsole : MonoBehaviour
    {
        [Header("Connected Lab Systems")]
        [SerializeField] private PendulumPhysics physics;
        [SerializeField] private StopwatchTimer stopwatch;
        [SerializeField] private ExperimentManager experimentManager;

        [Header("Live Reading Displays")]
        [SerializeField] private TextMeshProUGUI titleText;
        [SerializeField] private TextMeshProUGUI statusBadgeText;
        [SerializeField] private TextMeshProUGUI angleDisplay;
        [SerializeField] private TextMeshProUGUI timeDisplay;
        [SerializeField] private TextMeshProUGUI periodExpDisplay;
        [SerializeField] private TextMeshProUGUI periodTheoDisplay;
        [SerializeField] private TextMeshProUGUI errorDisplay;
        [SerializeField] private TextMeshProUGUI configSummaryDisplay;
        [SerializeField] private TextMeshProUGUI recentTrialsSummary;

        [Header("Action Buttons")]
        [SerializeField] private Button startButton;
        [SerializeField] private Button pauseButton;
        [SerializeField] private Button resetButton;
        [SerializeField] private Button recordButton;
        [SerializeField] private Button gravityButton;
        [SerializeField] private Button lengthMinusButton;
        [SerializeField] private Button lengthPlusButton;
        [SerializeField] private Button angleMinusButton;
        [SerializeField] private Button anglePlusButton;

        // Button label references
        [SerializeField] private TextMeshProUGUI gravityButtonLabel;
        [SerializeField] private TextMeshProUGUI lengthValueLabel;
        [SerializeField] private TextMeshProUGUI angleValueLabel;

        // Audio and haptics
        private AudioSource audioSource;
        private readonly float[] gravityPresets = new float[] { 9.81f, 1.62f, 3.72f, 24.79f };
        private readonly string[] gravityNames = new string[] { "Earth (9.81)", "Moon (1.62)", "Mars (3.72)", "Jupiter (24.79)" };
        private int currentGravityIndex = 0;

        private void Awake()
        {
            if (physics == null) physics = FindAnyObjectByType<PendulumPhysics>();
            if (stopwatch == null) stopwatch = FindAnyObjectByType<StopwatchTimer>();
            if (experimentManager == null) experimentManager = FindAnyObjectByType<ExperimentManager>();

            audioSource = GetComponent<AudioSource>();
            if (audioSource == null) audioSource = gameObject.AddComponent<AudioSource>();
            audioSource.spatialBlend = 1.0f;
            audioSource.playOnAwake = false;

            WireButtons();
        }

        private void OnEnable()
        {
            if (experimentManager != null)
                experimentManager.OnTrialRecorded += HandleTrialRecorded;
        }

        private void OnDisable()
        {
            if (experimentManager != null)
                experimentManager.OnTrialRecorded -= HandleTrialRecorded;
        }

        private void Start()
        {
            RefreshConfigLabels();
            UpdateRecentTrialsDisplay();
        }

        private void Update()
        {
            UpdateLiveTelemetry();
        }

        private void WireButtons()
        {
            if (startButton != null)
                startButton.onClick.AddListener(OnStartClicked);

            if (pauseButton != null)
                pauseButton.onClick.AddListener(OnPauseClicked);

            if (resetButton != null)
                resetButton.onClick.AddListener(OnResetClicked);

            if (recordButton != null)
                recordButton.onClick.AddListener(OnRecordClicked);

            if (gravityButton != null)
                gravityButton.onClick.AddListener(OnGravityClicked);

            if (lengthMinusButton != null)
                lengthMinusButton.onClick.AddListener(() => AdjustLength(-0.10f));

            if (lengthPlusButton != null)
                lengthPlusButton.onClick.AddListener(() => AdjustLength(+0.10f));

            if (angleMinusButton != null)
                angleMinusButton.onClick.AddListener(() => AdjustAngle(-5.0f));

            if (anglePlusButton != null)
                anglePlusButton.onClick.AddListener(() => AdjustAngle(+5.0f));
        }

        private void UpdateLiveTelemetry()
        {
            if (physics == null) return;

            // 1. Angle
            if (angleDisplay != null)
            {
                angleDisplay.text = string.Format("{0:0.0}°", physics.ThetaDeg);
            }

            // 2. Stopwatch & Oscillation
            if (stopwatch != null)
            {
                if (timeDisplay != null)
                {
                    timeDisplay.text = string.Format("{0:0.00}s ({1}/10)", stopwatch.ElapsedTime, stopwatch.OscillationCount);
                }

                if (periodExpDisplay != null)
                {
                    periodExpDisplay.text = (stopwatch.ExperimentalPeriod > 0.001f)
                        ? string.Format("{0:0.000}s", stopwatch.ExperimentalPeriod)
                        : "-- s";
                }

                if (periodTheoDisplay != null)
                {
                    periodTheoDisplay.text = string.Format("{0:0.000}s", physics.GetTheoreticalPeriod());
                }

                if (errorDisplay != null)
                {
                    if (stopwatch.OscillationCount > 0 && stopwatch.ExperimentalPeriod > 0.001f)
                    {
                        float err = stopwatch.PercentageError;
                        errorDisplay.text = string.Format("{0:0.00}%", err);
                        errorDisplay.color = (err < 2.0f) ? new Color(0.2f, 0.95f, 0.4f) : new Color(1.0f, 0.65f, 0.2f);
                    }
                    else
                    {
                        errorDisplay.text = "-- %";
                        errorDisplay.color = new Color(0.7f, 0.8f, 0.9f);
                    }
                }
            }

            // 3. Status Badge
            if (statusBadgeText != null)
            {
                if (physics.isDragging)
                {
                    statusBadgeText.text = "● DRAGGING BOB";
                    statusBadgeText.color = new Color(1.0f, 0.85f, 0.2f);
                }
                else if (physics.isRunning && !physics.isPaused)
                {
                    statusBadgeText.text = "● OSCILLATING";
                    statusBadgeText.color = new Color(0.2f, 0.95f, 0.4f);
                }
                else if (physics.isPaused)
                {
                    statusBadgeText.text = "❚❚ PAUSED";
                    statusBadgeText.color = new Color(1.0f, 0.6f, 0.1f);
                }
                else
                {
                    statusBadgeText.text = "■ READY TO RELEASE";
                    statusBadgeText.color = new Color(0.4f, 0.8f, 1.0f);
                }
            }
        }

        private void RefreshConfigLabels()
        {
            if (physics == null) return;

            if (lengthValueLabel != null)
                lengthValueLabel.text = string.Format("{0:0.00}m", physics.length);

            if (angleValueLabel != null)
                angleValueLabel.text = string.Format("{0:0}°", physics.initialAngleDeg);

            if (gravityButtonLabel != null)
                gravityButtonLabel.text = gravityNames[currentGravityIndex];

            if (configSummaryDisplay != null)
            {
                configSummaryDisplay.text = string.Format("L: {0:0.00}m | m: {1:0.00}kg | g: {2:0.00} m/s² ({3})",
                    physics.length, physics.mass, physics.gravity, gravityNames[currentGravityIndex]);
            }
        }

        public void OnStartClicked()
        {
            PlayClickTone(523.25f); // High C
            if (physics != null)
            {
                physics.StartOscillation();
            }
            if (stopwatch != null)
            {
                stopwatch.StartTiming();
            }
        }

        public void OnPauseClicked()
        {
            PlayClickTone(440.0f); // A4
            if (physics != null)
            {
                physics.TogglePause();
            }
        }

        public void OnResetClicked()
        {
            PlayClickTone(349.23f); // F4
            if (physics != null)
            {
                physics.ResetSimulation();
            }
            if (stopwatch != null)
            {
                stopwatch.ResetStopwatch();
            }
        }

        public void OnRecordClicked()
        {
            PlayClickTone(659.25f); // E5
            if (experimentManager != null)
            {
                var record = experimentManager.RecordCurrentTrial();
                if (record != null)
                {
                    Debug.Log($"[VRTabletopReadingConsole] Trial #{record.id} recorded successfully: T_exp={record.experimentalPeriod:F3}s");
                }
            }
        }

        public void OnGravityClicked()
        {
            currentGravityIndex = (currentGravityIndex + 1) % gravityPresets.Length;
            float newG = gravityPresets[currentGravityIndex];
            if (physics != null)
            {
                physics.SetGravity(newG);
            }
            RefreshConfigLabels();
            PlayClickTone(587.33f); // D5
        }

        public void AdjustLength(float delta)
        {
            if (physics == null) return;
            float newL = Mathf.Clamp(physics.length + delta, 0.30f, 2.00f);
            physics.SetLength(newL);
            RefreshConfigLabels();
            PlayClickTone(493.88f); // B4
        }

        public void AdjustAngle(float delta)
        {
            if (physics == null) return;
            float newA = Mathf.Clamp(physics.initialAngleDeg + delta, 5.0f, 60.0f);
            physics.SetReleaseAngleDeg(newA);
            RefreshConfigLabels();
            PlayClickTone(493.88f); // B4
        }

        private void HandleTrialRecorded(ExperimentTrialRecord rec)
        {
            UpdateRecentTrialsDisplay();
        }

        private void UpdateRecentTrialsDisplay()
        {
            if (recentTrialsSummary == null || experimentManager == null) return;

            var sb = new StringBuilder();
            sb.AppendLine("<b>RECENT TRIAL LOG:</b>");
            
            // Show last 3 trials
            var records = experimentManager.NotebookRecords;
            if (records == null || records.Count == 0)
            {
                sb.AppendLine("<color=#888888><i>No trials recorded yet. Release bob and press [RECORD TRIAL]</i></color>");
            }
            else
            {
                int startIdx = Mathf.Max(0, records.Count - 3);
                for (int i = records.Count - 1; i >= startIdx; i--)
                {
                    var r = records[i];
                    sb.AppendLine(string.Format("<color=#00e5ff>#{0}</color> L:{1:0.00}m | 10T:{2:0.00}s | T:{3:0.000}s | err:<color=#{4}>{5:0.0}%</color>",
                        r.id, r.length, r.timeFor10, r.experimentalPeriod,
                        r.percentageError < 2.0f ? "00ff88" : "ffaa00",
                        r.percentageError));
                }
            }

            recentTrialsSummary.text = sb.ToString();
        }

        private void PlayClickTone(float frequency)
        {
            if (audioSource == null) return;
            int sampleRate = 44100;
            int samples = (int)(sampleRate * 0.06f);
            float[] data = new float[samples];
            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / sampleRate;
                float env = 1.0f - ((float)i / samples);
                data[i] = Mathf.Sin(2.0f * Mathf.PI * frequency * t) * env * 0.25f;
            }
            var clip = AudioClip.Create("BtnClick", samples, 1, sampleRate, false);
            clip.SetData(data, 0);
            audioSource.PlayOneShot(clip);
        }
    }
}
