using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;

namespace SimplePendulumLab
{
    [Serializable]
    public class ExperimentTrialRecord
    {
        public int id;
        public float length;
        public float mass;
        public float gravity;
        public float releaseAngleDeg;
        public float timeFor10;
        public float experimentalPeriod;
        public float theoreticalPeriod;
        public float percentageError;
        public string timestamp;
    }

    [Serializable]
    public class QuizQuestion
    {
        public string id;
        public string title;
        public string question;
        public string[] options;
        public int correctIndex;
        public string explanation;
    }

    [Serializable]
    public class AchievementBadge
    {
        public string id;
        public string name;
        public string description;
        public bool isUnlocked;
        public string icon;
    }

    /// <summary>
    /// Experiment Manager, Guided Learning Stages and Laboratory Notebook.
    /// Manages progressive stages 1 to 6, notebook trial records, linear regression for g derivation,
    /// quiz assessments, and scientific badges.
    /// </summary>
    public class ExperimentManager : MonoBehaviour
    {
        public static ExperimentManager Instance { get; private set; }

        [Header("Connected Lab Systems")]
        [SerializeField] private PendulumPhysics physics;
        [SerializeField] private StopwatchTimer stopwatch;

        [Header("Current Progress")]
        [Range(1, 6)]
        public int currentStage = 1;
        public int overallScore = 0;
        public float derivedGravity = 9.81f;

        [Header("Laboratory Notebook")]
        [SerializeField] private List<ExperimentTrialRecord> notebookRecords = new List<ExperimentTrialRecord>();

        [Header("Achievement Badges")]
        [SerializeField] private List<AchievementBadge> badges = new List<AchievementBadge>();

        // Quiz System
        private readonly List<QuizQuestion> quizQuestions = new List<QuizQuestion>();
        private readonly Dictionary<string, int> userAnswers = new Dictionary<string, int>();

        public IReadOnlyList<ExperimentTrialRecord> NotebookRecords => notebookRecords;
        public IReadOnlyList<AchievementBadge> Badges => badges;
        public IReadOnlyList<QuizQuestion> QuizQuestions => quizQuestions;

        // Events
        public event Action<int> OnStageChanged;
        public event Action<ExperimentTrialRecord> OnTrialRecorded;
        public event Action<AchievementBadge> OnBadgeUnlocked;

        private void Awake()
        {
            if (Instance == null) Instance = this;
            else if (Instance != this) { Destroy(gameObject); return; }

            if (physics == null) physics = FindAnyObjectByType<PendulumPhysics>();
            if (stopwatch == null) stopwatch = FindAnyObjectByType<StopwatchTimer>();

            InitializeBadges();
            InitializeQuiz();
        }

        private void Start()
        {
            if (stopwatch != null)
            {
                stopwatch.OnTargetReached += HandleStopwatchTargetReached;
            }
        }

        private void OnDestroy()
        {
            if (stopwatch != null)
            {
                stopwatch.OnTargetReached -= HandleStopwatchTargetReached;
            }
        }

        private void InitializeBadges()
        {
            badges = new List<AchievementBadge>
            {
                new AchievementBadge { id = "galileo", name = "Galileo Observer", description = "Completed Stage 1 component orientation", isUnlocked = false, icon = "[Obs]" },
                new AchievementBadge { id = "precision_timer", name = "Precision Timer", description = "Recorded 10 oscillations with error under 1 percent", isUnlocked = false, icon = "[Timer]" },
                new AchievementBadge { id = "harmonic_explorer", name = "Harmonic Explorer", description = "Compared periods across 3 distinct lengths", isUnlocked = false, icon = "[Length]" },
                new AchievementBadge { id = "mass_invariance", name = "Mass Invariance Proof", description = "Verified period invariance across different masses", isUnlocked = false, icon = "[Mass]" },
                new AchievementBadge { id = "space_pioneer", name = "Gravitational Pioneer", description = "Tested pendulum under Moon and Mars gravity", isUnlocked = false, icon = "[Space]" },
                new AchievementBadge { id = "master_physicist", name = "Master Physicist", description = "Verified g with over 90 percent accuracy and completed quiz", isUnlocked = false, icon = "[Master]" }
            };
        }

        private void InitializeQuiz()
        {
            quizQuestions.Add(new QuizQuestion
            {
                id = "q1",
                title = "Question 1: Period vs Length Relationship",
                question = "How does quadrupling the pendulum length (from 0.5m to 2.0m) affect its oscillation period T?",
                options = new[] { "T is quadrupled (4x)", "T is doubled (2x)", "T increases by 16x", "T remains unchanged" },
                correctIndex = 1,
                explanation = "Because T = 2 * pi * sqrt(L/g), period scales with the square root of length: sqrt(4L) = 2 * sqrt(L)."
            });

            quizQuestions.Add(new QuizQuestion
            {
                id = "q2",
                title = "Question 2: Invariance of Bob Mass",
                question = "If you replace a 0.50 kg brass bob with a 2.00 kg lead bob while keeping length constant, the ideal period will:",
                options = new[] { "Increase proportionally with mass", "Remain exactly the same", "Decrease because inertia resists acceleration", "Vary with release angle only" },
                correctIndex = 1,
                explanation = "In alpha = -(g/L)*sin(theta), inertial mass cancels gravitational mass completely."
            });

            quizQuestions.Add(new QuizQuestion
            {
                id = "q3",
                title = "Question 3: Planetary Gravity Comparison",
                question = "On the Moon (g approx 1.62 m/s^2), how does the period compare to Earth (g approx 9.81 m/s^2)?",
                options = new[] { "It is approximately 2.46x longer", "It is approximately 2.46x shorter", "It oscillates at identical speed", "It cannot oscillate without atmosphere" },
                correctIndex = 0,
                explanation = "Because T is proportional to 1/sqrt(g), sqrt(9.81 / 1.62) approx 2.46. The Moon pendulum swings 2.46 times slower!"
            });

            quizQuestions.Add(new QuizQuestion
            {
                id = "q4",
                title = "Question 4: Mechanical Energy Conservation",
                question = "At which point in the swing cycle does the pendulum achieve its MAXIMUM kinetic energy?",
                options = new[] { "At turning points (theta = +/- theta0)", "At lowest equilibrium position (theta = 0 deg)", "Midway between turning point and bottom", "Constant throughout swing" },
                correctIndex = 1,
                explanation = "All potential energy (mgh) converts to kinetic energy (0.5 * m * v^2) at the lowest equilibrium point."
            });

            quizQuestions.Add(new QuizQuestion
            {
                id = "q5",
                title = "Question 5: Small-Angle Approximation Limit",
                question = "Why does releasing a pendulum at 60 degrees produce a measurably LONGER period than T0 = 2 * pi * sqrt(L/g)?",
                options = new[] { "Because sin(theta) < theta for large angles, providing less restoring torque", "Because string friction increases with angle", "Because air drag increases at higher positions", "Because gravity decreases with altitude" },
                correctIndex = 0,
                explanation = "The small-angle formula assumes sin(theta) approx theta. At 60 degrees, sin(60 deg) = 0.866 while 60 deg = 1.047 rad, yielding weaker restoring torque."
            });

            quizQuestions.Add(new QuizQuestion
            {
                id = "q6",
                title = "Question 6: Determining Gravity from Graph Slope",
                question = "In a plot of T^2 versus L, the linear slope m = 4.024 s^2/m. What is the derived value of g?",
                options = new[] { "g = 4.024 m/s^2", "g = 4 * pi^2 / 4.024 approx 9.81 m/s^2", "g = 4.024 / (4 * pi^2) approx 0.10 m/s^2", "g = 2 * pi * 4.024 approx 25.28 m/s^2" },
                correctIndex = 1,
                explanation = "Since T^2 = (4 * pi^2 / g) * L, slope = 4 * pi^2 / g, therefore g = 4 * pi^2 / slope = 39.4784 / 4.0243 = 9.81 m/s^2."
            });
        }

        public void SetStage(int stage)
        {
            currentStage = Mathf.Clamp(stage, 1, 6);
            OnStageChanged?.Invoke(currentStage);

            if (LabAudioManager.Instance != null)
            {
                switch (currentStage)
                {
                    case 1: LabAudioManager.Instance.PlayNarration("intro"); break;
                    case 2: LabAudioManager.Instance.PlayNarration("release_bob"); break;
                    case 3: LabAudioManager.Instance.PlayNarration("length_change"); break;
                    case 4: LabAudioManager.Instance.PlayNarration("mass_experiment"); break;
                    case 5: LabAudioManager.Instance.PlayNarration("gravity_experiment"); break;
                    case 6: LabAudioManager.Instance.PlayNarration("challenge_complete"); break;
                }
            }

            if (currentStage == 1)
                UnlockBadge("galileo");
        }

        public void NextStage() => SetStage(currentStage + 1);
        public void PreviousStage() => SetStage(currentStage - 1);

        private void HandleStopwatchTargetReached(int count, float totalTime)
        {
            if (stopwatch != null && stopwatch.PercentageError < 1.0f)
                UnlockBadge("precision_timer");

            if (LabAudioManager.Instance != null)
            {
                LabAudioManager.Instance.PlayNarration("ten_oscillations");
                LabAudioManager.Instance.PlaySuccess();
            }

            RecordCurrentTrial();
        }

        public ExperimentTrialRecord RecordCurrentTrial()
        {
            if (physics == null) return null;

            float expT = (stopwatch != null && stopwatch.ExperimentalPeriod > 0)
                ? stopwatch.ExperimentalPeriod
                : physics.GetTheoreticalPeriod();
            float theoT = physics.GetTheoreticalPeriod();
            float err = (theoT > 0.001f) ? Mathf.Abs((expT - theoT) / theoT) * 100.0f : 0f;

            var record = new ExperimentTrialRecord
            {
                id = notebookRecords.Count + 1,
                length = physics.length,
                mass = physics.mass,
                gravity = physics.gravity,
                releaseAngleDeg = physics.initialAngleDeg,
                timeFor10 = (stopwatch != null && stopwatch.TimeFor10Oscillations > 0) ? stopwatch.TimeFor10Oscillations : expT * 10f,
                experimentalPeriod = expT,
                theoreticalPeriod = theoT,
                percentageError = err,
                timestamp = DateTime.Now.ToString("HH:mm:ss")
            };

            notebookRecords.Add(record);
            CalculateDerivedGravity();
            CheckBadges();
            UpdateOverallScore();

            OnTrialRecorded?.Invoke(record);
            return record;
        }

        private void CalculateDerivedGravity()
        {
            if (notebookRecords.Count < 2)
            {
                derivedGravity = 9.81f;
                return;
            }

            // Linear regression of T^2 vs L: y = m*x (T^2 = (4*pi^2 / g) * L)
            float sumL = 0f, sumT2 = 0f, sumL_T2 = 0f, sumL2 = 0f;
            int n = notebookRecords.Count;

            foreach (var r in notebookRecords)
            {
                float x = r.length;
                float y = r.experimentalPeriod * r.experimentalPeriod;
                sumL += x;
                sumT2 += y;
                sumL_T2 += x * y;
                sumL2 += x * x;
            }

            float denominator = (n * sumL2) - (sumL * sumL);
            if (Mathf.Abs(denominator) > 1e-5f)
            {
                float slope = ((n * sumL_T2) - (sumL * sumL2)) / denominator;
                if (slope > 0.1f)
                {
                    derivedGravity = (4.0f * Mathf.PI * Mathf.PI) / slope;
                }
            }
        }

        private void CheckBadges()
        {
            UnlockBadge("galileo");

            var lengths = new HashSet<float>();
            var masses = new HashSet<float>();
            bool hasMoon = false;
            bool hasEarth = false;

            foreach (var r in notebookRecords)
            {
                lengths.Add(Mathf.Round(r.length * 10f) / 10f);
                masses.Add(Mathf.Round(r.mass * 10f) / 10f);
                if (r.gravity < 4.0f) hasMoon = true;
                if (r.gravity > 9.0f && r.gravity < 10.5f) hasEarth = true;
            }

            if (lengths.Count >= 3) UnlockBadge("harmonic_explorer");
            if (masses.Count >= 2) UnlockBadge("mass_invariance");
            if (hasMoon && hasEarth) UnlockBadge("space_pioneer");

            if (notebookRecords.Count >= 3 && userAnswers.Count >= 4 && overallScore >= 85)
                UnlockBadge("master_physicist");
        }

        public void UnlockBadge(string badgeId)
        {
            var badge = badges.Find(b => b.id == badgeId);
            if (badge != null && !badge.isUnlocked)
            {
                badge.isUnlocked = true;
                if (LabAudioManager.Instance != null)
                    LabAudioManager.Instance.PlaySuccess();
                OnBadgeUnlocked?.Invoke(badge);
            }
        }

        public bool SubmitQuizAnswer(string questionId, int selectedOptionIndex)
        {
            userAnswers[questionId] = selectedOptionIndex;
            var q = quizQuestions.Find(item => item.id == questionId);
            bool isCorrect = (q != null && q.correctIndex == selectedOptionIndex);

            if (LabAudioManager.Instance != null)
            {
                if (isCorrect) LabAudioManager.Instance.PlaySuccess();
                else LabAudioManager.Instance.PlayClick();
            }

            UpdateOverallScore();
            CheckBadges();
            return isCorrect;
        }

        private void UpdateOverallScore()
        {
            if (notebookRecords.Count == 0 && userAnswers.Count == 0)
            {
                overallScore = 0;
                return;
            }

            float avgError = 0f;
            if (notebookRecords.Count > 0)
            {
                foreach (var r in notebookRecords) avgError += Mathf.Min(100f, r.percentageError);
                avgError /= notebookRecords.Count;
            }

            float experimentAccuracy = Mathf.Max(0f, 100f - (avgError * 2.0f));

            int correctCount = 0;
            foreach (var q in quizQuestions)
            {
                if (userAnswers.TryGetValue(q.id, out int ans) && ans == q.correctIndex)
                    correctCount++;
            }

            float quizAccuracy = ((float)correctCount / quizQuestions.Count) * 100f;
            overallScore = Mathf.Clamp(Mathf.RoundToInt((experimentAccuracy * 0.5f) + (quizAccuracy * 0.5f)), 0, 100);
        }

        public string ExportNotebookToCSV()
        {
            var sb = new StringBuilder();
            sb.AppendLine("Trial,Length (m),Mass (kg),Gravity (m/s2),Release Angle (deg),Time for 10 Oscillations (s),Experimental Period T (s),Theoretical Period T0 (s),Percentage Error (%),Timestamp");

            foreach (var r in notebookRecords)
            {
                sb.AppendLine(string.Format("{0},{1:F3},{2:F3},{3:F2},{4:F1},{5:F3},{6:F3},{7:F3},{8:F2},\"{9}\"",
                    r.id, r.length, r.mass, r.gravity, r.releaseAngleDeg, r.timeFor10, r.experimentalPeriod, r.theoreticalPeriod, r.percentageError, r.timestamp));
            }

            string exportFolder = Application.persistentDataPath;
            string filePath = Path.Combine(exportFolder, string.Format("Simple_Pendulum_Lab_Results_{0:yyyyMMdd_HHmmss}.csv", DateTime.Now));
            File.WriteAllText(filePath, sb.ToString());
            Debug.Log("[ExperimentManager] Notebook CSV exported to: " + filePath);
            return filePath;
        }
    }
}
