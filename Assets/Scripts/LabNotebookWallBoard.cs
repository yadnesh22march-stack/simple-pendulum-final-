using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using TMPro;

namespace SimplePendulumLab
{
    /// <summary>
    /// Interactive Recorded Trials Notebook & Physics Insights Board mounted on the Left Wall.
    /// Provides the exact same verified trial records table as the WebXR physics laboratory:
    /// - Live Mechanical Energy conservation & Kinematics readouts (Kinetic, Potential, Total, Tension)
    /// - Comprehensive Data Table with columns: Trial #, Length, Mass, 10 Osc Time, T_exp, T_theo, Error %
    /// - Action buttons: [RECORD TRIAL], [EXPORT CSV], [CLEAR ALL]
    /// - Real-time trial logging whenever 10 oscillations complete or record button is clicked
    /// - Interactive with VR Controller Rays/Poke and Desktop Mouse clicks
    /// </summary>
    public class LabNotebookWallBoard : MonoBehaviour
    {
        [Header("Connected Lab Systems")]
        public PendulumPhysics physics;
        public StopwatchTimer stopwatch;
        public ExperimentManager experimentManager;

        [Header("Status & Energy Displays")]
        public TextMeshProUGUI statusBadgeText;
        public TextMeshProUGUI totalEnergyText;
        public TextMeshProUGUI kineticEnergyText;
        public TextMeshProUGUI potentialEnergyText;
        public Slider kineticEnergyBar;
        public Slider potentialEnergyBar;

        [Header("Kinematics & Dynamics")]
        public TextMeshProUGUI velocityText;
        public TextMeshProUGUI tensionText;
        public TextMeshProUGUI restoringForceText;

        [Header("Trials Table Rows (Up to 10 Rows)")]
        public Transform tableRowsContainer;
        public TextMeshProUGUI emptyTableNoticeText;
        public TextMeshProUGUI summaryStatsText;

        [Header("Interactive Action Buttons")]
        public Button recordTrialButton;
        public Button exportCsvButton;
        public Button clearAllButton;

        private readonly List<GameObject> instantiatedRowObjects = new List<GameObject>();

        private void Awake()
        {
            if (physics == null) physics = FindAnyObjectByType<PendulumPhysics>();
            if (stopwatch == null) stopwatch = FindAnyObjectByType<StopwatchTimer>();
            if (experimentManager == null) experimentManager = FindAnyObjectByType<ExperimentManager>();
        }

        private void Start()
        {
            BindButtons();
            RefreshTable();
        }

        private void Update()
        {
            UpdateLiveTelemetry();
        }

        private void BindButtons()
        {
            if (recordTrialButton != null)
            {
                recordTrialButton.onClick.RemoveAllListeners();
                recordTrialButton.onClick.AddListener(OnRecordTrialClicked);
            }

            if (exportCsvButton != null)
            {
                exportCsvButton.onClick.RemoveAllListeners();
                exportCsvButton.onClick.AddListener(OnExportCsvClicked);
            }

            if (clearAllButton != null)
            {
                clearAllButton.onClick.RemoveAllListeners();
                clearAllButton.onClick.AddListener(OnClearAllClicked);
            }

            if (experimentManager != null)
            {
                experimentManager.OnTrialRecorded += OnTrialRecordedCallback;
            }
        }

        private void OnDestroy()
        {
            if (experimentManager != null)
            {
                experimentManager.OnTrialRecorded -= OnTrialRecordedCallback;
            }
        }

        private void OnTrialRecordedCallback(ExperimentTrialRecord record)
        {
            RefreshTable();
        }

        public void OnRecordTrialClicked()
        {
            if (experimentManager != null)
            {
                experimentManager.RecordCurrentTrial();
                if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlaySuccess();
            }
            RefreshTable();
        }

        public void OnExportCsvClicked()
        {
            if (experimentManager != null)
            {
                string path = experimentManager.ExportNotebookToCSV();
                Debug.Log($"[LabNotebookWallBoard] Exported CSV to: {path}");
                if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlaySuccess();
            }
        }

        public void OnClearAllClicked()
        {
            if (experimentManager != null)
            {
                // Clear records list
                var list = experimentManager.NotebookRecords as List<ExperimentTrialRecord>;
                if (list != null) list.Clear();
                if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
            }
            RefreshTable();
        }

        private void UpdateLiveTelemetry()
        {
            if (physics == null) return;

            // Status Badge
            if (statusBadgeText != null)
            {
                if (physics.isRunning && !physics.isPaused)
                    statusBadgeText.text = "<color=#22C55E>● LIVE TELEMETRY ACTIVE</color>";
                else if (physics.isPaused)
                    statusBadgeText.text = "<color=#FBBF24>⏸ SIMULATION PAUSED</color>";
                else
                    statusBadgeText.text = "<color=#00D9FF>○ READY AT REST</color>";
            }

            // Energy calculations
            float m = physics.mass;
            float g = physics.gravity;
            float L = physics.length;
            float theta = physics.Theta;
            float omega = physics.Omega;

            float v = L * omega;
            float ke = 0.5f * m * v * v;
            float h = L * (1.0f - Mathf.Cos(theta));
            float pe = m * g * h;
            float totalE = ke + pe;

            if (totalEnergyText != null) totalEnergyText.text = $"{totalE:F3} J";
            if (kineticEnergyText != null) kineticEnergyText.text = $"■ Kinetic: {ke:F3} J";
            if (potentialEnergyText != null) potentialEnergyText.text = $"■ Potential: {pe:F3} J";

            if (kineticEnergyBar != null) kineticEnergyBar.value = (totalE > 0.001f) ? (ke / totalE) : 0f;
            if (potentialEnergyBar != null) potentialEnergyBar.value = (totalE > 0.001f) ? (pe / totalE) : 1f;

            // Kinematics & Forces
            float tension = m * (g * Mathf.Cos(theta) + (v * v) / L);
            float restoringForce = -m * g * Mathf.Sin(theta);

            if (velocityText != null) velocityText.text = $"{Mathf.Abs(v):F2} m/s";
            if (tensionText != null) tensionText.text = $"{tension:F2} N";
            if (restoringForceText != null) restoringForceText.text = $"{Mathf.Abs(restoringForce):F2} N";
        }

        public void RefreshTable()
        {
            IReadOnlyList<ExperimentTrialRecord> records = null;
            if (experimentManager != null) records = experimentManager.NotebookRecords;

            int count = (records != null) ? records.Count : 0;

            if (emptyTableNoticeText != null)
            {
                emptyTableNoticeText.gameObject.SetActive(count == 0);
            }

            if (summaryStatsText != null)
            {
                if (count == 0)
                {
                    summaryStatsText.text = "No trials logged yet. Pull bob or click <b>[RECORD TRIAL]</b> to log data.";
                }
                else
                {
                    summaryStatsText.text = $"Total Trials Logged: <b>{count}</b> | Latest Theoretical: <b>{(2f * Mathf.PI * Mathf.Sqrt(physics.length / physics.gravity)):F3} s</b>";
                }
            }

            // Rebuild rows
            if (tableRowsContainer == null) return;

            // Clear old row GameObjects
            for (int i = tableRowsContainer.childCount - 1; i >= 0; i--)
            {
                var child = tableRowsContainer.GetChild(i).gameObject;
                if (child.name.StartsWith("TrialRow_"))
                {
                    Destroy(child);
                }
            }
            instantiatedRowObjects.Clear();

            if (count == 0) return;

            // Show up to the latest 8 trials
            int startIndex = Mathf.Max(0, count - 8);
            for (int i = startIndex; i < count; i++)
            {
                var rec = records[i];
                var rowObj = CreateRowGameObject(tableRowsContainer, i + 1, rec, (i % 2 == 0));
                instantiatedRowObjects.Add(rowObj);
            }
        }

        private GameObject CreateRowGameObject(Transform parent, int displayIndex, ExperimentTrialRecord rec, bool isEven)
        {
            var rowObj = new GameObject($"TrialRow_{displayIndex}");
            rowObj.transform.SetParent(parent, false);

            var rt = rowObj.AddComponent<RectTransform>();
            rt.sizeDelta = new Vector2(740f, 36f);

            var bgImg = rowObj.AddComponent<Image>();
            bgImg.color = isEven ? new Color(1f, 1f, 1f, 0.03f) : new Color(0f, 0.85f, 1f, 0.05f);

            var txtObj = new GameObject("RowText");
            txtObj.transform.SetParent(rowObj.transform, false);

            var txtRt = txtObj.AddComponent<RectTransform>();
            txtRt.anchorMin = Vector2.zero;
            txtRt.anchorMax = Vector2.one;
            txtRt.offsetMin = new Vector2(10f, 0f);
            txtRt.offsetMax = new Vector2(-10f, 0f);

            var tmp = txtObj.AddComponent<TextMeshProUGUI>();
            tmp.fontSize = 14;
            tmp.alignment = TextAlignmentOptions.MidlineLeft;

            string errColor = rec.percentageError < 1.0f ? "#22C55E" : "#FBBF24";

            // Monospace tabular alignment
            tmp.text = $"<b>#{displayIndex,-3}</b>   L: {rec.length:F2}m   m: {rec.mass:F2}kg   t10: {rec.timeFor10:F2}s   T_exp: <color=#38BDF8>{rec.experimentalPeriod:F3}s</color>   T_theo: {rec.theoreticalPeriod:F3}s   Err: <color={errColor}>{rec.percentageError:F2}%</color>";

            return rowObj;
        }
    }
}
