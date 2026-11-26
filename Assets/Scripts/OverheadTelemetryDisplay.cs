using System;
using UnityEngine;
using TMPro;

namespace SimplePendulumLab
{
    /// <summary>
    /// Displays large overhead telemetry directly above the pendulum pivot in VR.
    /// Provides an instant line-of-sight readout while watching the oscillating bob.
    /// </summary>
    public class OverheadTelemetryDisplay : MonoBehaviour
    {
        [Header("Connected Systems")]
        [SerializeField] private PendulumPhysics physics;
        [SerializeField] private StopwatchTimer stopwatch;

        [Header("Display Text")]
        [SerializeField] private TextMeshProUGUI telemetryText;

        private void Awake()
        {
            if (physics == null) physics = FindAnyObjectByType<PendulumPhysics>();
            if (stopwatch == null) stopwatch = FindAnyObjectByType<StopwatchTimer>();
            if (telemetryText == null) telemetryText = GetComponentInChildren<TextMeshProUGUI>();
        }

        private void Update()
        {
            if (telemetryText == null || physics == null) return;

            string angleStr = string.Format("θ: <color=#00E5FF>{0:0.0}°</color>", physics.ThetaDeg);
            
            string timeStr = (stopwatch != null)
                ? string.Format("t: <color=#FFEA00>{0:0.00}s ({1}/10)</color>", stopwatch.ElapsedTime, stopwatch.OscillationCount)
                : "t: 0.00s";

            string expTStr = (stopwatch != null && stopwatch.ExperimentalPeriod > 0.001f)
                ? string.Format("T_exp: <color=#00FF88>{0:0.000}s</color>", stopwatch.ExperimentalPeriod)
                : "T_exp: -- s";

            string theoTStr = string.Format("T_theo: <color=#80D8FF>{0:0.000}s</color>", physics.GetTheoreticalPeriod());

            string errStr = "";
            if (stopwatch != null && stopwatch.OscillationCount > 0 && stopwatch.ExperimentalPeriod > 0.001f)
            {
                errStr = string.Format("Err: <color=#{0}>{1:0.00}%</color>",
                    stopwatch.PercentageError < 2.0f ? "00FF88" : "FFAA00",
                    stopwatch.PercentageError);
            }

            telemetryText.text = $"{angleStr}   |   {timeStr}   |   {expTStr}   |   {theoTStr}   {(string.IsNullOrEmpty(errStr) ? "" : "|   " + errStr)}";
        }
    }
}
