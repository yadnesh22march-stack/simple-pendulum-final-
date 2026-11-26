using System;
using System.Collections.Generic;
using UnityEngine;

namespace SimplePendulumLab
{
    /// <summary>
    /// Digital Laboratory Stopwatch and Oscillation Counter.
    /// Employs sub-step linear interpolation on positive zero-crossings (theta: - to + with omega > 0)
    /// to obtain laboratory-grade period measurements.
    /// </summary>
    public class StopwatchTimer : MonoBehaviour
    {
        [Header("Connected Physics")]
        [SerializeField] private PendulumPhysics physics;

        [Header("Measurement Metrics (Read Only)")]
        [SerializeField] private int oscillationCount = 0;
        [SerializeField] private float elapsedTime = 0.0f;
        [SerializeField] private float timeFor10Oscillations = 0.0f;
        [SerializeField] private float experimentalPeriod = 0.0f;
        [SerializeField] private float theoreticalPeriod = 0.0f;
        [SerializeField] private float percentageError = 0.0f;

        [Header("Configuration")]
        public int targetOscillations = 10;
        public bool isTimingActive = false;

        private bool firstCrossingDetected = false;
        private readonly List<float> crossingTimeHistory = new List<float>();
        private readonly List<float> cyclePeriodHistory = new List<float>();

        public int OscillationCount => oscillationCount;
        public float ElapsedTime => elapsedTime;
        public float TimeFor10Oscillations => timeFor10Oscillations;
        public float ExperimentalPeriod => experimentalPeriod;
        public float TheoreticalPeriod => theoreticalPeriod;
        public float PercentageError => percentageError;

        // Events
        public event Action<int, float> OnOscillationCompleted; // (count, cyclePeriod)
        public event Action<int, float> OnTargetReached;        // (count, totalTime)
        public event Action OnTimerReset;

        private void Awake()
        {
            if (physics == null)
            {
                physics = GetComponent<PendulumPhysics>();
                if (physics == null)
                    physics = FindAnyObjectByType<PendulumPhysics>();
            }
        }

        private void OnEnable()
        {
            if (physics != null)
                physics.OnSubStep += HandlePhysicsSubStep;
        }

        private void OnDisable()
        {
            if (physics != null)
                physics.OnSubStep -= HandlePhysicsSubStep;
        }

        public void StartTiming()
        {
            ResetStopwatch();
            isTimingActive = true;
            if (physics != null)
                theoreticalPeriod = physics.GetTheoreticalPeriod();
        }

        public void StopTiming()
        {
            isTimingActive = false;
        }

        public void ResetStopwatch()
        {
            oscillationCount = 0;
            elapsedTime = 0.0f;
            timeFor10Oscillations = 0.0f;
            experimentalPeriod = 0.0f;
            percentageError = 0.0f;
            if (physics != null)
                theoreticalPeriod = physics.GetTheoreticalPeriod();

            isTimingActive = false;
            firstCrossingDetected = false;
            crossingTimeHistory.Clear();
            cyclePeriodHistory.Clear();

            OnTimerReset?.Invoke();
        }

        private void HandlePhysicsSubStep(float prevTheta, float currTheta, float prevOmega, float currOmega, float prevTime, float currTime, float dt)
        {
            if (!isTimingActive) return;

            elapsedTime = currTime;

            // Detect positive-going zero crossing: from negative/zero theta to positive theta with forward velocity omega > 0
            bool isPositiveCrossing = (prevTheta <= 0f && currTheta > 0f) && (currOmega > 0f);

            if (isPositiveCrossing)
            {
                // Sub-step linear interpolation for precise crossing time
                float fraction = (Mathf.Abs(currTheta - prevTheta) > 1e-6f)
                    ? (-prevTheta / (currTheta - prevTheta))
                    : 0.5f;
                float exactCrossingTime = prevTime + fraction * dt;

                if (!firstCrossingDetected)
                {
                    firstCrossingDetected = true;
                    crossingTimeHistory.Add(exactCrossingTime);
                }
                else
                {
                    float lastCrossing = crossingTimeHistory[crossingTimeHistory.Count - 1];
                    float cyclePeriod = exactCrossingTime - lastCrossing;

                    // Debounce micro-crossings
                    if (cyclePeriod > 0.15f)
                    {
                        crossingTimeHistory.Add(exactCrossingTime);
                        cyclePeriodHistory.Add(cyclePeriod);
                        oscillationCount++;

                        float totalTime = exactCrossingTime - crossingTimeHistory[0];
                        experimentalPeriod = totalTime / oscillationCount;

                        if (physics != null)
                            theoreticalPeriod = physics.GetTheoreticalPeriod();

                        if (theoreticalPeriod > 0.001f)
                        {
                            percentageError = Mathf.Abs((experimentalPeriod - theoreticalPeriod) / theoreticalPeriod) * 100.0f;
                        }

                        OnOscillationCompleted?.Invoke(oscillationCount, cyclePeriod);

                        if (oscillationCount == targetOscillations)
                        {
                            timeFor10Oscillations = totalTime;
                            OnTargetReached?.Invoke(oscillationCount, totalTime);
                        }
                    }
                }
            }
        }
    }
}
