using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using TMPro;

namespace SimplePendulumLab
{
    /// <summary>
    /// Interactive Question & Answer / Quiz Board mounted on the Right Wall of the laboratory.
    /// Provides a functional, visually stunning assessment system:
    /// - 6 Curated Physics Questions with Multiple Choice Options (A, B, C, D)
    /// - Interactive clickable answer buttons for VR Controllers (Ray/Poke) & Desktop Mouse
    /// - Instant glowing Emerald Green (Correct) / Crimson Red (Incorrect) feedback
    /// - Live physics explanation card for every question
    /// - Real-time score tracker, progress indicator, and quiz completion celebration
    /// </summary>
    public class LabQuizWallBoard : MonoBehaviour
    {
        [Header("Connected Lab Systems")]
        public ExperimentManager experimentManager;

        [Header("UI Text Displays")]
        public TextMeshProUGUI headerTitleText;
        public TextMeshProUGUI questionTrackerText;
        public TextMeshProUGUI scoreTrackerText;
        public TextMeshProUGUI questionTitleText;
        public TextMeshProUGUI questionBodyText;
        public TextMeshProUGUI feedbackStatusText;
        public TextMeshProUGUI feedbackExplanationText;
        public GameObject feedbackContainer;

        [Header("Answer Option Buttons")]
        public Button[] optionButtons = new Button[4];
        public TextMeshProUGUI[] optionTexts = new TextMeshProUGUI[4];
        public Image[] optionBackgrounds = new Image[4];

        [Header("Navigation Buttons")]
        public Button prevButton;
        public Button nextButton;
        public Button retakeButton;

        private int currentIndex = 0;
        private int currentScore = 0;
        private readonly Dictionary<int, int> selectedAnswers = new Dictionary<int, int>();

        private readonly Color normalBtnColor = new Color(0.08f, 0.15f, 0.22f, 0.95f);
        private readonly Color normalBorderColor = new Color(0.18f, 0.30f, 0.42f, 1.0f);
        private readonly Color correctColor = new Color(0.05f, 0.65f, 0.35f, 0.95f);
        private readonly Color incorrectColor = new Color(0.85f, 0.15f, 0.15f, 0.95f);

        private void Awake()
        {
            if (experimentManager == null) experimentManager = FindAnyObjectByType<ExperimentManager>();
        }

        private void Start()
        {
            BindButtons();
            RefreshDisplay();
        }

        private void BindButtons()
        {
            for (int i = 0; i < optionButtons.Length; i++)
            {
                int optIdx = i;
                if (optionButtons[i] != null)
                {
                    optionButtons[i].onClick.RemoveAllListeners();
                    optionButtons[i].onClick.AddListener(() => OnOptionClicked(optIdx));
                }
            }

            if (prevButton != null)
            {
                prevButton.onClick.RemoveAllListeners();
                prevButton.onClick.AddListener(OnPrevClicked);
            }

            if (nextButton != null)
            {
                nextButton.onClick.RemoveAllListeners();
                nextButton.onClick.AddListener(OnNextClicked);
            }

            if (retakeButton != null)
            {
                retakeButton.onClick.RemoveAllListeners();
                retakeButton.onClick.AddListener(OnRetakeClicked);
            }
        }

        public void RefreshDisplay()
        {
            var questions = GetQuestionList();
            if (questions == null || questions.Count == 0) return;

            currentIndex = Mathf.Clamp(currentIndex, 0, questions.Count - 1);
            var q = questions[currentIndex];

            // Tracker
            if (questionTrackerText != null)
            {
                questionTrackerText.text = $"<color=#00D9FF>QUESTION {currentIndex + 1} OF {questions.Count}</color>";
            }

            if (scoreTrackerText != null)
            {
                scoreTrackerText.text = $"<color=#10B981>SCORE: {currentScore} / {questions.Count}</color>";
            }

            // Question Header & Body
            if (questionTitleText != null)
            {
                questionTitleText.text = q.title;
            }

            if (questionBodyText != null)
            {
                questionBodyText.text = q.question;
            }

            bool hasAnswered = selectedAnswers.ContainsKey(currentIndex);
            int selectedOpt = hasAnswered ? selectedAnswers[currentIndex] : -1;

            // Configure option buttons
            for (int i = 0; i < optionButtons.Length; i++)
            {
                if (i < q.options.Length && optionButtons[i] != null)
                {
                    optionButtons[i].gameObject.SetActive(true);
                    char letter = (char)('A' + i);
                    if (optionTexts[i] != null)
                    {
                        optionTexts[i].text = $"<b>[{letter}]</b>  {q.options[i]}";
                    }

                    if (optionBackgrounds[i] != null)
                    {
                        if (!hasAnswered)
                        {
                            optionBackgrounds[i].color = normalBtnColor;
                        }
                        else
                        {
                            if (i == q.correctIndex)
                            {
                                optionBackgrounds[i].color = correctColor;
                            }
                            else if (i == selectedOpt)
                            {
                                optionBackgrounds[i].color = incorrectColor;
                            }
                            else
                            {
                                optionBackgrounds[i].color = new Color(0.05f, 0.08f, 0.12f, 0.6f);
                            }
                        }
                    }
                }
                else if (optionButtons[i] != null)
                {
                    optionButtons[i].gameObject.SetActive(false);
                }
            }

            // Feedback Card
            if (feedbackContainer != null)
            {
                feedbackContainer.SetActive(hasAnswered);
                if (hasAnswered)
                {
                    bool isCorrect = (selectedOpt == q.correctIndex);
                    if (feedbackStatusText != null)
                    {
                        feedbackStatusText.text = isCorrect
                            ? "<color=#22C55E><b>✓ CORRECT ANSWER!</b></color>"
                            : "<color=#EF4444><b>✗ INCORRECT ANSWER</b></color>";
                    }

                    if (feedbackExplanationText != null)
                    {
                        feedbackExplanationText.text = $"<b>Explanation:</b> {q.explanation}";
                    }
                }
            }

            // Navigation State
            if (prevButton != null) prevButton.interactable = (currentIndex > 0);
            if (nextButton != null) nextButton.interactable = (currentIndex < questions.Count - 1);
        }

        private void OnOptionClicked(int optionIndex)
        {
            var questions = GetQuestionList();
            if (questions == null || currentIndex >= questions.Count) return;

            if (selectedAnswers.ContainsKey(currentIndex)) return; // Already answered

            selectedAnswers[currentIndex] = optionIndex;
            var q = questions[currentIndex];

            if (optionIndex == q.correctIndex)
            {
                currentScore++;
                if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlaySuccess();
            }
            else
            {
                if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
            }

            RefreshDisplay();
        }

        private void OnPrevClicked()
        {
            if (currentIndex > 0)
            {
                currentIndex--;
                if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                RefreshDisplay();
            }
        }

        private void OnNextClicked()
        {
            var questions = GetQuestionList();
            if (questions != null && currentIndex < questions.Count - 1)
            {
                currentIndex++;
                if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
                RefreshDisplay();
            }
        }

        private void OnRetakeClicked()
        {
            selectedAnswers.Clear();
            currentScore = 0;
            currentIndex = 0;
            if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayClick();
            RefreshDisplay();
        }

        private IReadOnlyList<QuizQuestion> GetQuestionList()
        {
            if (experimentManager != null && experimentManager.QuizQuestions != null && experimentManager.QuizQuestions.Count > 0)
            {
                return experimentManager.QuizQuestions;
            }

            // Fallback default list
            return new List<QuizQuestion>
            {
                new QuizQuestion
                {
                    id = "q1",
                    title = "Harmonic Period vs Length",
                    question = "How does quadrupling the pendulum length L (from 0.5m to 2.0m) affect its period T?",
                    options = new[] { "Period quadruples (4x)", "Period doubles (2x)", "Period halves (0.5x)", "Period is unchanged" },
                    correctIndex = 1,
                    explanation = "Because T = 2π√(L/g), period scales with √L. Quadrupling length multiplies T by √4 = 2."
                },
                new QuizQuestion
                {
                    id = "q2",
                    title = "Invariance of Bob Mass",
                    question = "If you replace a 0.50 kg bob with a 2.00 kg bob with length kept constant, the ideal period will:",
                    options = new[] { "Increase with mass", "Remain exactly the same", "Decrease with mass", "Double" },
                    correctIndex = 1,
                    explanation = "Gravitational mass equals inertial mass, so mass cancels out completely in the equation of motion."
                },
                new QuizQuestion
                {
                    id = "q3",
                    title = "Planetary Gravity (Moon vs Earth)",
                    question = "On the Moon (g ≈ 1.62 m/s²), how does the period compare to Earth (g ≈ 9.81 m/s²)?",
                    options = new[] { "Swings approximately 2.46x slower", "Swings 2.46x faster", "Oscillates at identical speed", "Cannot oscillate" },
                    correctIndex = 0,
                    explanation = "T ∝ 1/√g. Since Moon's gravity is ~1/6 of Earth's, period is √(9.81/1.62) ≈ 2.46x longer."
                },
                new QuizQuestion
                {
                    id = "q4",
                    title = "Restoring Force",
                    question = "What provides the net restoring force towards equilibrium in a simple pendulum?",
                    options = new[] { "Full gravity mg", "Tangential component -mg sin(θ)", "Centripetal acceleration", "String tension" },
                    correctIndex = 1,
                    explanation = "The unbalanced force tangent to the circular path is F_t = -mg sin(θ), pulling the bob back to center."
                },
                new QuizQuestion
                {
                    id = "q5",
                    title = "Small-Angle Approximation",
                    question = "Why is a pendulum harmonic (isochronous) only for small angles (θ < 15°)?",
                    options = new[] { "sin(θ) ≈ θ (in radians)", "Friction disappears", "String stops stretching", "Air drag flips sign" },
                    correctIndex = 0,
                    explanation = "When sin(θ) ≈ θ, the restoring force is linear (-mgθ), producing ideal Simple Harmonic Motion."
                },
                new QuizQuestion
                {
                    id = "q6",
                    title = "Kinetic & Potential Energy",
                    question = "At the lowest point of the swing (θ = 0°), what is true of mechanical energy?",
                    options = new[] { "Potential is max, kinetic is 0", "Kinetic is maximum, potential is minimum", "Total energy drops to 0", "Kinetic equals 0" },
                    correctIndex = 1,
                    explanation = "As the bob swings through the bottom, all gravitational potential energy converts into maximum kinetic energy."
                }
            };
        }
    }
}
