using UnityEngine;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;
using UnityEngine.XR.Interaction.Toolkit.Interactors;

namespace SimplePendulumLab
{
    /// <summary>
    /// Immersive XR Interactable for the Simple Pendulum Bob.
    /// Supports both:
    /// 1. XR Direct Interactor (near physical grab with VR hand/controller grip)
    /// 2. XR Ray Interactor & NearFarInteractor (far ray laser aiming & dragging)
    /// 3. Dynamic angular haptic tension feedback on the controller
    /// 4. Desktop & Laptop Mouse Dragging with full swing plane projection.
    /// </summary>
    [RequireComponent(typeof(Collider))]
    public class XRPendulumInteractable : XRBaseInteractable
    {
        [Header("Connected Lab Systems")]
        [SerializeField] private PendulumPhysics physics;
        [SerializeField] private PendulumVisualController visualController;
        [SerializeField] private StopwatchTimer stopwatch;

        [Header("XR Drag Settings")]
        [Tooltip("Swing plane normal (Z axis in lab coordinates)")]
        [SerializeField] private Vector3 swingPlaneNormal = Vector3.forward;

        private IXRSelectInteractor activeInteractor;
        private Plane swingPlane;
        private Camera mainCamera;
        private bool isMouseDragging = false;
        private float lastHapticTime = 0f;

        protected override void Awake()
        {
            base.Awake();

            if (physics == null)
                physics = FindAnyObjectByType<PendulumPhysics>();

            if (visualController == null)
                visualController = FindAnyObjectByType<PendulumVisualController>();

            if (stopwatch == null)
                stopwatch = FindAnyObjectByType<StopwatchTimer>();

            mainCamera = Camera.main;
        }

        private void Update()
        {
            if (activeInteractor != null && physics != null && visualController != null)
            {
                UpdateVRDrag();
            }
            else if (isMouseDragging && physics != null && visualController != null)
            {
                if (!Input.GetMouseButton(0))
                {
                    EndMouseDrag();
                }
                else
                {
                    UpdateMouseDrag();
                }
            }
        }

        protected override void OnSelectEntered(SelectEnterEventArgs args)
        {
            base.OnSelectEntered(args);
            activeInteractor = args.interactorObject;

            if (physics != null)
            {
                physics.BeginDrag();
            }

            if (visualController != null)
            {
                visualController.SetHighlight(true);
            }

            if (LabAudioManager.Instance != null)
            {
                LabAudioManager.Instance.PlayGrab();
                LabAudioManager.Instance.PlayNarration("grab_bob");
            }

            SendHapticImpulse(activeInteractor, 0.75f, 0.08f);
        }

        protected override void OnSelectExited(SelectExitEventArgs args)
        {
            base.OnSelectExited(args);

            if (args.interactorObject == activeInteractor)
            {
                SendHapticImpulse(activeInteractor, 0.90f, 0.12f);
                activeInteractor = null;

                if (physics != null)
                {
                    physics.ReleaseDrag();
                }

                if (stopwatch != null)
                {
                    stopwatch.StartTiming();
                }

                if (visualController != null)
                {
                    visualController.SetHighlight(false);
                }

                if (LabAudioManager.Instance != null)
                {
                    LabAudioManager.Instance.PlayRelease();
                    LabAudioManager.Instance.PlayNarration("release_bob");
                }
            }
        }

        protected override void OnHoverEntered(HoverEnterEventArgs args)
        {
            base.OnHoverEntered(args);
            if (visualController != null && activeInteractor == null && !isMouseDragging)
            {
                visualController.SetHighlight(true);
                SendHapticImpulse(args.interactorObject, 0.25f, 0.04f);
            }
        }

        protected override void OnHoverExited(HoverExitEventArgs args)
        {
            base.OnHoverExited(args);
            if (visualController != null && activeInteractor == null && !isMouseDragging)
            {
                visualController.SetHighlight(false);
            }
        }

        private void UpdateVRDrag()
        {
            Transform pivot = (visualController != null && visualController.PivotTransform != null)
                ? visualController.PivotTransform
                : transform.parent;

            Vector3 pivotPos = pivot.position;
            swingPlane = new Plane(pivot.TransformDirection(swingPlaneNormal), pivotPos);

            Vector3 projectedPoint;

            // Check if active interactor provides an XR Ray (Far Ray laser interaction)
            if (activeInteractor is IXRRayProvider rayProvider)
            {
                Transform rayOrigin = rayProvider.GetOrCreateRayOrigin();
                if (rayOrigin != null)
                {
                    Ray ray = new Ray(rayOrigin.position, rayOrigin.forward);
                    if (swingPlane.Raycast(ray, out float enterDist))
                    {
                        projectedPoint = ray.GetPoint(enterDist);
                    }
                    else
                    {
                        projectedPoint = swingPlane.ClosestPointOnPlane(rayOrigin.position);
                    }
                }
                else
                {
                    Vector3 handPos = activeInteractor.transform.position;
                    projectedPoint = swingPlane.ClosestPointOnPlane(handPos);
                }
            }
            else
            {
                // Direct Interactor (near physical hand grab)
                Vector3 handPos = activeInteractor.transform.position;
                projectedPoint = swingPlane.ClosestPointOnPlane(handPos);
            }

            // Calculate angle theta relative to vertical hanging line
            Vector3 localDir = pivot.InverseTransformPoint(projectedPoint);
            float angleRad = Mathf.Atan2(localDir.x, -localDir.y);

            physics.UpdateDrag(angleRad);

            // Send subtle continuous tension vibration (pulses every 60ms) proportional to displacement
            if (Time.time - lastHapticTime > 0.06f)
            {
                lastHapticTime = Time.time;
                float tensionFactor = Mathf.Clamp01(Mathf.Abs(angleRad) / 1.0f);
                if (tensionFactor > 0.05f)
                {
                    SendHapticImpulse(activeInteractor, 0.10f + tensionFactor * 0.35f, 0.04f);
                }
            }
        }

        #region Desktop / Mouse Drag for Game Window & Laptop Testing
        public void BeginMouseDrag()
        {
            if (activeInteractor != null) return;
            isMouseDragging = true;

            if (physics != null)
                physics.BeginDrag();

            if (visualController != null)
                visualController.SetHighlight(true);

            if (LabAudioManager.Instance != null)
                LabAudioManager.Instance.PlayGrab();
        }

        public void EndMouseDrag()
        {
            if (!isMouseDragging) return;
            isMouseDragging = false;

            if (physics != null)
                physics.ReleaseDrag();

            if (stopwatch != null)
                stopwatch.StartTiming();

            if (visualController != null)
                visualController.SetHighlight(false);

            if (LabAudioManager.Instance != null)
            {
                LabAudioManager.Instance.PlayRelease();
                LabAudioManager.Instance.PlayNarration("release_bob");
            }
        }

        private void OnMouseDown()
        {
            BeginMouseDrag();
        }

        private void OnMouseUp()
        {
            EndMouseDrag();
        }

        private void UpdateMouseDrag()
        {
            if (mainCamera == null) mainCamera = Camera.main;
            if (mainCamera == null || visualController == null) return;

            Transform pivot = visualController.PivotTransform != null ? visualController.PivotTransform : transform;
            Vector3 pivotPos = pivot.position;

            swingPlane = new Plane(pivot.TransformDirection(swingPlaneNormal), pivotPos);
            Ray ray = mainCamera.ScreenPointToRay(Input.mousePosition);

            if (swingPlane.Raycast(ray, out float enter))
            {
                Vector3 hitPoint = ray.GetPoint(enter);
                Vector3 localDir = pivot.InverseTransformPoint(hitPoint);
                float angleRad = Mathf.Atan2(localDir.x, -localDir.y);
                physics.UpdateDrag(angleRad);
            }
        }
        #endregion

        private void SendHapticImpulse(IXRInteractor interactor, float amplitude, float duration)
        {
            if (interactor is XRBaseInputInteractor inputInteractor)
            {
                inputInteractor.SendHapticImpulse(amplitude, duration);
            }
        }
    }
}
