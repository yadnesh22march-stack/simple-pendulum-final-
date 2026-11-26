using System.Collections;
using UnityEngine;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;
using UnityEngine.XR.Interaction.Toolkit.Interactors;
using TMPro;

namespace SimplePendulumLab
{
    public enum LabButtonAction
    {
        StartOscillation,
        PauseOscillation,
        ResetExperiment,
        CycleGravity,
        CycleLength,
        CycleMass
    }

    /// <summary>
    /// Interactive 3D Tactile Push Button for VR Controllers, Poke Interaction,
    /// AND Desktop / Laptop Mouse Clicks.
    /// Features physical depression animation, dynamic emission highlights, audio click,
    /// controller haptic pulse, and direct integration with PendulumPhysics and StopwatchTimer.
    /// </summary>
    [RequireComponent(typeof(Collider))]
    public class XRPhysicalPushButton : XRSimpleInteractable
    {
        [Header("Button Identity & Action")]
        public LabButtonAction actionType = LabButtonAction.StartOscillation;
        public Transform buttonPlunger;
        public Renderer buttonRenderer;
        public TMP_Text labelText;

        [Header("Visual Colors & Emission")]
        public Color normalColor = new Color(0.1f, 0.8f, 0.2f);
        public Color hoverColor = new Color(0.3f, 1.0f, 0.4f);
        public Color pressedColor = new Color(1.0f, 1.0f, 1.0f);
        public float pressDepth = 0.012f;

        private Vector3 restingLocalPos;
        private Material buttonMat;
        private PendulumPhysics physics;
        private StopwatchTimer stopwatch;
        private int gravityIndex = 0;
        private readonly float[] gravityPresets = new float[] { 9.81f, 1.62f, 3.71f, 24.79f };
        private readonly string[] gravityNames = new string[] { "Earth (9.81)", "Moon (1.62)", "Mars (3.71)", "Jupiter (24.79)" };

        protected override void Awake()
        {
            base.Awake();

            if (buttonPlunger != null)
                restingLocalPos = buttonPlunger.localPosition;
            else
                restingLocalPos = transform.localPosition;

            if (buttonRenderer != null)
            {
                buttonMat = buttonRenderer.material;
            }

            physics = FindAnyObjectByType<PendulumPhysics>();
            stopwatch = FindAnyObjectByType<StopwatchTimer>();

            ApplyVisualColor(normalColor, false);
        }

        protected override void OnHoverEntered(HoverEnterEventArgs args)
        {
            base.OnHoverEntered(args);
            ApplyVisualColor(hoverColor, true);
            SendHaptics(args.interactorObject, 0.25f, 0.04f);
        }

        protected override void OnHoverExited(HoverExitEventArgs args)
        {
            base.OnHoverExited(args);
            ApplyVisualColor(normalColor, false);
        }

        protected override void OnSelectEntered(SelectEnterEventArgs args)
        {
            base.OnSelectEntered(args);
            ApplyVisualColor(pressedColor, true);

            // Depress plunger
            if (buttonPlunger != null)
            {
                buttonPlunger.localPosition = restingLocalPos - new Vector3(0f, pressDepth, 0f);
            }

            ExecuteAction();
            SendHaptics(args.interactorObject, 0.85f, 0.08f);

            if (LabAudioManager.Instance != null)
            {
                LabAudioManager.Instance.PlayClick();
            }
        }

        protected override void OnSelectExited(SelectExitEventArgs args)
        {
            base.OnSelectExited(args);

            // Return plunger smoothly
            if (buttonPlunger != null)
            {
                StopAllCoroutines();
                StartCoroutine(SpringPlungerBack());
            }

            ApplyVisualColor(isHovered ? hoverColor : normalColor, isHovered);
        }

        #region Desktop / Laptop Mouse Interaction
        public void PressButtonDesktop()
        {
            ApplyVisualColor(pressedColor, true);
            if (buttonPlunger != null)
            {
                buttonPlunger.localPosition = restingLocalPos - new Vector3(0f, pressDepth, 0f);
                StopAllCoroutines();
                StartCoroutine(SpringPlungerBackDelayed(0.12f));
            }
            ExecuteAction();
            if (LabAudioManager.Instance != null)
            {
                LabAudioManager.Instance.PlayClick();
            }
        }

        private IEnumerator SpringPlungerBackDelayed(float delay)
        {
            yield return new WaitForSeconds(delay);
            yield return SpringPlungerBack();
            ApplyVisualColor(normalColor, false);
        }

        private void OnMouseDown()
        {
            PressButtonDesktop();
        }

        private void OnMouseEnter()
        {
            ApplyVisualColor(hoverColor, true);
        }

        private void OnMouseExit()
        {
            ApplyVisualColor(normalColor, false);
        }
        #endregion

        private IEnumerator SpringPlungerBack()
        {
            if (buttonPlunger == null) yield break;
            Vector3 startPos = buttonPlunger.localPosition;
            float elapsed = 0f;
            float duration = 0.08f;
            while (elapsed < duration)
            {
                elapsed += Time.deltaTime;
                buttonPlunger.localPosition = Vector3.Lerp(startPos, restingLocalPos, elapsed / duration);
                yield return null;
            }
            buttonPlunger.localPosition = restingLocalPos;
        }

        public void ExecuteAction()
        {
            if (physics == null) physics = FindAnyObjectByType<PendulumPhysics>();
            if (stopwatch == null) stopwatch = FindAnyObjectByType<StopwatchTimer>();

            switch (actionType)
            {
                case LabButtonAction.StartOscillation:
                    if (physics != null) physics.StartOscillation();
                    if (stopwatch != null) stopwatch.StartTiming();
                    break;

                case LabButtonAction.PauseOscillation:
                    if (physics != null) physics.TogglePause();
                    if (stopwatch != null) stopwatch.StopTiming();
                    break;

                case LabButtonAction.ResetExperiment:
                    if (physics != null) physics.ResetSimulation();
                    if (stopwatch != null) stopwatch.ResetStopwatch();
                    break;

                case LabButtonAction.CycleGravity:
                    if (physics != null)
                    {
                        gravityIndex = (gravityIndex + 1) % gravityPresets.Length;
                        physics.SetGravity(gravityPresets[gravityIndex]);
                        if (labelText != null)
                        {
                            labelText.text = $"GRAVITY\n{gravityNames[gravityIndex]}";
                        }
                        if (LabAudioManager.Instance != null)
                        {
                            LabAudioManager.Instance.PlayNarration("gravity_experiment");
                        }
                    }
                    break;

                case LabButtonAction.CycleLength:
                    if (physics != null)
                    {
                        float[] lengths = new float[] { 0.40f, 0.60f, 0.80f, 1.00f, 1.25f, 1.50f };
                        int idx = 0;
                        for (int i = 0; i < lengths.Length; i++)
                        {
                            if (Mathf.Abs(physics.length - lengths[i]) < 0.05f) { idx = (i + 1) % lengths.Length; break; }
                        }
                        physics.SetLength(lengths[idx]);
                        if (labelText != null) labelText.text = $"LENGTH\n{lengths[idx]:F2} m";
                        if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayNarration("length_change");
                    }
                    break;

                case LabButtonAction.CycleMass:
                    if (physics != null)
                    {
                        float[] masses = new float[] { 0.20f, 0.50f, 1.00f, 2.00f };
                        int idx = 0;
                        for (int i = 0; i < masses.Length; i++)
                        {
                            if (Mathf.Abs(physics.mass - masses[i]) < 0.05f) { idx = (i + 1) % masses.Length; break; }
                        }
                        physics.SetMass(masses[idx]);
                        if (labelText != null) labelText.text = $"MASS\n{masses[idx]:F2} kg";
                        if (LabAudioManager.Instance != null) LabAudioManager.Instance.PlayNarration("mass_experiment");
                    }
                    break;
            }
        }

        private void ApplyVisualColor(Color color, bool isEmissive)
        {
            if (buttonMat != null)
            {
                buttonMat.color = color;
                if (buttonMat.HasProperty("_EmissionColor"))
                {
                    buttonMat.SetColor("_EmissionColor", isEmissive ? color * 1.5f : color * 0.3f);
                    buttonMat.EnableKeyword("_EMISSION");
                }
            }
        }

        private void SendHaptics(IXRInteractor interactor, float amplitude, float duration)
        {
            if (interactor is XRBaseInputInteractor inputInteractor)
            {
                inputInteractor.SendHapticImpulse(amplitude, duration);
            }
        }
    }
}
