using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using TMPro;

namespace SimplePendulumLab
{
    /// <summary>
    /// Interactive World-Space UI controller for the Simple Pendulum Laboratory.
    /// Manages the Table Stand Controls, Stopwatch Readout, Live Physics Telemetry Board,
    /// and Guided Stage / Quiz Displays.
    /// </summary>
    public class WorldSpaceLabUI : MonoBehaviour
    {
        [Header("Connected Lab Systems")]
        [SerializeField] private PendulumPhysics physics;
        [SerializeField] private StopwatchTimer stopwatch;
        [SerializeField] private ExperimentManager experimentManager;

        [Header("Table Stand Controls")]
        [SerializeField] private Slider lengthSlider;
        [SerializeField] private TextMeshProUGUI lengthValueText;
        [SerializeField] private Slider massSlider;
        [SerializeField] private TextMeshProUGUI massValueText;
        [SerializeField] private Slider angleSlider;
        [SerializeField] private TextMeshProUGUI angleValueText;
        [SerializeField] private Slider dampingSlider;
        [SerializeField] private TextMeshProUGUI dampingValueText;

        [Header("Buttons")]
        [SerializeField] private Button startButton;
        [SerializeField] private Button pauseButton;
        [SerializeField] private Button resetButton;
        [SerializeField] private Button recordButton;
        [SerializeField] private Button exportCsvButton;
        [SerializeField] private Button nextStageButton;
        [SerializeField] private Button prevStageButton;

        [Header("Gravity Presets")]
        [SerializeField] private Button earthGravityButton;
        [SerializeField] private Button moonGravityButton;
        [SerializeField] private Button marsGravityButton;
        [SerializeField] private Button jupiterGravityButton;

        [Header("Stopwatch Digital Readout")]
        [SerializeField] private TextMeshProUGUI timerElapsedTimeText;
        [SerializeField] private TextMeshProUGUI timerOscillationCountText;
        [SerializeField] private TextMeshProUGUI timerPeriodText;
        [SerializeField] private TextMeshProUGUI timerErrorText;

        [Header("Live Physics Telemetry Panel")]
        [SerializeField] private TextMeshProUGUI liveThetaText;
        [SerializeField] private TextMeshProUGUI liveOmegaText;
        [SerializeField] private TextMeshProUGUI liveKineticEnergyText;
        [SerializeField] private TextMeshProUGUI livePotentialEnergyText;
        [SerializeField] private TextMeshProUGUI liveTotalEnergyText;
        [SerializeField] private TextMeshProUGUI liveTensionText;

        [Header("Guided Stage Panel")]
        [SerializeField] private TextMeshProUGUI stageTitleText;
        [SerializeField] private TextMeshProUGUI stageObjectiveText;
        [SerializeField] private TextMeshProUGUI stageInstructionText;
        [SerializeField] private TextMeshProUGUI overallScoreText;
        [SerializeField] private TextMeshProUGUI derivedGravityText;

        [Header("Notebook Summary Table")]
        [SerializeField] private TextMeshProUGUI notebookSummaryText;

        private void Awake()
        {
            if (physics == null) physics = FindAnyObjectByType<PendulumPhysics>();
            if (stopwatch == null) stopwatch = FindAnyObjectByType<StopwatchTimer>();
            if (experimentManager == null) experimentManager = FindAnyObjectByType<ExperimentManager>();

            BindControls();
        }

        private void Start()
        {
            SyncUIFromPhysics();
            UpdateStageUI();
            UpdateNotebookUI();
        }

        private void Update()
        {
            UpdateLiveTelemetry();
            UpdateStopwatchUI();
        }

        private void BindControls()
        {
            // Sliders
            if (lengthSlider != null)
            {
                lengthSlider.minValue = 0.3f;
                lengthSlider.maxValue = 2.0f;
                lengthSlider.onValueChanged.AddListener(val =>
                {
                    if (physics != null) physics.SetLength(val);
                    if (lengthValueText != null) lengthValueText.text = string.Format("{0:F2} m", val);
                    if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                });
            }

            if (massSlider != null)
            {
                massSlider.minValue = 0.1f;
                massSlider.maxValue = 3.0f;
                massSlider.onValueChanged.AddListener(val =>
                {
                    if (physics != null) physics.SetMass(val);
                    if (massValueText != null) massValueText.text = string.Format("{0:F2} kg", val);
                    if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                });
            }

            if (angleSlider != null)
            {
                angleSlider.minValue = -60f;
                angleSlider.maxValue = 60f;
                angleSlider.onValueChanged.AddListener(val =>
                {
                    if (physics != null) physics.SetReleaseAngleDeg(val);
                    if (angleValueText != null) angleValueText.text = string.Format("{0:F1} deg", val);
                });
            }

            if (dampingSlider != null)
            {
                dampingSlider.minValue = 0.0f;
                dampingSlider.maxValue = 0.2f;
                dampingSlider.onValueChanged.AddListener(val =>
                {
                    if (physics != null) physics.SetDamping(val);
                    if (dampingValueText != null) dampingValueText.text = string.Format("{0:F3}", val);
                });
            }

            // Buttons
            if (startButton != null)
            {
                startButton.onClick.AddListener(() =>
                {
                    if (physics != null) physics.StartOscillation();
                    if (stopwatch != null) stopwatch.StartTiming();
                    if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                });
            }

            if (pauseButton != null)
            {
                pauseButton.onClick.AddListener(() =>
                {
                    if (physics != null) physics.TogglePause();
                    if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                });
            }

            if (resetButton != null)
            {
                resetButton.onClick.AddListener(() =>
                {
                    if (physics != null) physics.ResetSimulation();
                    if (stopwatch != null) stopwatch.ResetStopwatch();
                    if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                });
            }

            if (recordButton != null)
            {
                recordButton.onClick.AddListener(() =>
                {
                    if (experimentManager != null)
                    {
                        experimentManager.RecordCurrentTrial();
                        UpdateNotebookUI();
                    }
                });
            }

            if (exportCsvButton != null)
            {
                exportCsvButton.onClick.AddListener(() =>
                {
                    if (experimentManager != null)
                    {
                        string path = experimentManager.ExportNotebookToCSV();
                        if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlaySuccess();
                    }
                });
            }

            // Gravity presets
            if (earthGravityButton != null)
                earthGravityButton.onClick.AddListener(() => SetGravityPreset(9.81f));

            if (moonGravityButton != null)
                moonGravityButton.onClick.AddListener(() => SetGravityPreset(1.62f));

            if (marsGravityButton != null)
                marsGravityButton.onClick.AddListener(() => SetGravityPreset(3.72f));

            if (jupiterGravityButton != null)
                jupiterGravityButton.onClick.AddListener(() => SetGravityPreset(24.79f));

            // Stage navigation
            if (nextStageButton != null)
                nextStageButton.onClick.AddListener(() =>
                {
                    if (experimentManager != null) experimentManager.NextStage();
                    UpdateStageUI();
                });

            if (prevStageButton != null)
                prevStageButton.onClick.AddListener(() =>
                {
                    if (experimentManager != null) experimentManager.PreviousStage();
                    UpdateStageUI();
                });
        }

        private void SetGravityPreset(float g)
        {
            if (physics != null) physics.SetGravity(g);
            if (LabAudioManager.Instance != null)
            {
                LabAudioManager.Instance.PlayClick();
                LabAudioManager.Instance.PlayNarration("gravity_experiment");
            }
        }

        public void SyncUIFromPhysics()
        {
            if (physics == null) return;

            if (lengthSlider != null) lengthSlider.value = physics.length;
            if (lengthValueText != null) lengthValueText.text = string.Format("{0:F2} m", physics.length);

            if (massSlider != null) massSlider.value = physics.mass;
            if (massValueText != null) massValueText.text = string.Format("{0:F2} kg", physics.mass);

            if (angleSlider != null) angleSlider.value = physics.initialAngleDeg;
            if (angleValueText != null) angleValueText.text = string.Format("{0:F1} deg", physics.initialAngleDeg);

            if (dampingSlider != null) dampingSlider.value = physics.damping;
            if (dampingValueText != null) dampingValueText.text = string.Format("{0:F3}", physics.damping);
        }

        private void UpdateLiveTelemetry()
        {
            if (physics == null) return;

            if (liveThetaText != null) liveThetaText.text = string.Format("{0:F1} deg", physics.ThetaDeg);
            if (liveOmegaText != null) liveOmegaText.text = string.Format("{0:F2} rad/s", physics.Omega);
            if (liveKineticEnergyText != null) liveKineticEnergyText.text = string.Format("{0:F3} J", physics.GetKineticEnergy());
            if (livePotentialEnergyText != null) livePotentialEnergyText.text = string.Format("{0:F3} J", physics.GetPotentialEnergy());
            if (liveTotalEnergyText != null) liveTotalEnergyText.text = string.Format("{0:F3} J", physics.GetTotalEnergy());
            if (liveTensionText != null) liveTensionText.text = string.Format("{0:F2} N", physics.GetStringTension());
        }

        private void UpdateStopwatchUI()
        {
            if (stopwatch == null) return;

            if (timerElapsedTimeText != null) timerElapsedTimeText.text = string.Format("{0:F2} s", stopwatch.ElapsedTime);
            if (timerOscillationCountText != null) timerOscillationCountText.text = string.Format("{0}", stopwatch.OscillationCount);

            if (timerPeriodText != null)
            {
                if (stopwatch.ExperimentalPeriod > 0)
                    timerPeriodText.text = string.Format("{0:F3} s", stopwatch.ExperimentalPeriod);
                else if (physics != null)
                    timerPeriodText.text = string.Format("{0:F3} s (theo)", physics.GetTheoreticalPeriod());
            }

            if (timerErrorText != null)
            {
                if (stopwatch.ExperimentalPeriod > 0)
                    timerErrorText.text = string.Format("{0:F2} %", stopwatch.PercentageError);
                else
                    timerErrorText.text = "--";
            }
        }

        public void UpdateStageUI()
        {
            if (experimentManager == null) return;

            int stage = experimentManager.currentStage;
            if (stageTitleText != null)
            {
                switch (stage)
                {
                    case 1: stageTitleText.text = "Stage 1: Apparatus Orientation and Galileo Discovery"; break;
                    case 2: stageTitleText.text = "Stage 2: Benchmark Trial (L = 1.00 m, 10 Swings)"; break;
                    case 3: stageTitleText.text = "Stage 3: Length Relationship (T proportional to sqrt(L))"; break;
                    case 4: stageTitleText.text = "Stage 4: Invariance of Bob Mass"; break;
                    case 5: stageTitleText.text = "Stage 5: Gravitational Field Variation (Earth/Moon/Mars)"; break;
                    case 6: stageTitleText.text = "Stage 6: Gravitational Constant Derivation and Quiz"; break;
                }
            }

            if (overallScoreText != null)
                overallScoreText.text = string.Format("Score: {0}%", experimentManager.overallScore);

            if (derivedGravityText != null)
                derivedGravityText.text = string.Format("Derived g: {0:F2} m/s^2", experimentManager.derivedGravity);
        }

        public void UpdateNotebookUI()
        {
            if (experimentManager == null || notebookSummaryText == null) return;

            var records = experimentManager.NotebookRecords;
            if (records.Count == 0)
            {
                notebookSummaryText.text = "No recorded trials yet.\nPull and release the bob or click Record Trial to log data.";
                return;
            }

            var sb = new System.Text.StringBuilder();
            sb.AppendLine("<b># | L(m) | m(kg) | g(m/s^2) | Angle | T_exp(s) | Error</b>");
            int startIdx = Mathf.Max(0, records.Count - 6);
            for (int i = startIdx; i < records.Count; i++)
            {
                var r = records[i];
                sb.AppendLine(string.Format("{0} | {1:F2} | {2:F2} | {3:F2} | {4:F0} deg | {5:F3}s | {6:F1}%",
                    r.id, r.length, r.mass, r.gravity, r.releaseAngleDeg, r.experimentalPeriod, r.percentageError));
            }

            notebookSummaryText.text = sb.ToString();
        }
    }
}
