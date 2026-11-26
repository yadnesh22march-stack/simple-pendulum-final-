using UnityEngine;

namespace SimplePendulumLab
{
    /// <summary>
    /// Visual Controller for the Pendulum.
    /// Synchronizes the 3D transforms of the suspension pivot, string, and bob with the RK4 physics state.
    /// Also renders procedural string lines, angle arcs, and equilibrium markers.
    /// </summary>
    public class PendulumVisualController : MonoBehaviour
    {
        [Header("References")]
        [SerializeField] private PendulumPhysics physics;
        [SerializeField] private Transform pivotTransform;
        [SerializeField] private Transform bobTransform;
        [SerializeField] private Transform stringTransform;

        [Header("Visual Components")]
        [SerializeField] private LineRenderer proceduralString;
        [SerializeField] private LineRenderer angleArcLine;
        [SerializeField] private LineRenderer equilibriumLine;
        [SerializeField] private MeshRenderer[] bobRenderers;

        [Header("Visual Settings")]
        public float defaultLength = 1.0f;
        public Color normalStringColor = new Color(0.9f, 0.92f, 0.95f, 1.0f);
        public Color arcColor = new Color(0.0f, 0.85f, 1.0f, 0.8f);
        public Color highlightBobColor = new Color(0.0f, 0.85f, 1.0f, 1.0f);

        private Material[] originalBobMaterials;
        private Material highlightMaterial;
        private bool isHighlighted = false;
        private Vector3 defaultBobLocalPos;
        private Vector3 defaultStringLocalScale;

        public Transform BobTransform => bobTransform;
        public Transform PivotTransform => pivotTransform;

        private void Awake()
        {
            if (physics == null)
                physics = GetComponent<PendulumPhysics>();

            if (pivotTransform == null)
                pivotTransform = transform;

            SetupTransforms();
            SetupProceduralRenderers();
            SetupHighlighting();
        }

        private void Start()
        {
            SyncLength();
            SyncRotation();
        }

        private void LateUpdate()
        {
            if (physics == null) return;
            SyncRotation();
        }

        private void OnEnable()
        {
            if (physics != null)
                physics.OnStateChanged += HandlePhysicsStateChanged;
        }

        private void OnDisable()
        {
            if (physics != null)
                physics.OnStateChanged -= HandlePhysicsStateChanged;
        }

        private void HandlePhysicsStateChanged(PendulumPhysics phys)
        {
            SyncLength();
            SyncRotation();
        }

        private void SetupTransforms()
        {
            if (bobTransform != null)
                defaultBobLocalPos = bobTransform.localPosition;
            else
                defaultBobLocalPos = new Vector3(0, -defaultLength, 0);

            if (stringTransform != null)
                defaultStringLocalScale = stringTransform.localScale;
            else
                defaultStringLocalScale = Vector3.one;
        }

        private void SetupProceduralRenderers()
        {
            // Procedural String Line
            if (proceduralString == null)
            {
                GameObject strObj = new GameObject("ProceduralStringRenderer");
                strObj.transform.SetParent(pivotTransform, false);
                proceduralString = strObj.AddComponent<LineRenderer>();
                proceduralString.positionCount = 2;
                proceduralString.startWidth = 0.004f;
                proceduralString.endWidth = 0.004f;
                proceduralString.useWorldSpace = true;
                proceduralString.material = new Material(Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Sprites/Default"));
                proceduralString.startColor = normalStringColor;
                proceduralString.endColor = normalStringColor;
            }

            // Equilibrium Vertical Reference Line
            if (equilibriumLine == null)
            {
                GameObject eqObj = new GameObject("EquilibriumLine");
                eqObj.transform.SetParent(pivotTransform, false);
                equilibriumLine = eqObj.AddComponent<LineRenderer>();
                equilibriumLine.positionCount = 2;
                equilibriumLine.startWidth = 0.002f;
                equilibriumLine.endWidth = 0.002f;
                equilibriumLine.useWorldSpace = false;
                equilibriumLine.material = new Material(Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Sprites/Default"));
                equilibriumLine.startColor = new Color(0.4f, 0.8f, 1.0f, 0.4f);
                equilibriumLine.endColor = new Color(0.4f, 0.8f, 1.0f, 0.4f);
                equilibriumLine.SetPosition(0, Vector3.zero);
                equilibriumLine.SetPosition(1, new Vector3(0, -1.8f, 0));
            }

            // Angle Arc Line
            if (angleArcLine == null)
            {
                GameObject arcObj = new GameObject("AngleArcLine");
                arcObj.transform.SetParent(pivotTransform, false);
                angleArcLine = arcObj.AddComponent<LineRenderer>();
                angleArcLine.positionCount = 33;
                angleArcLine.startWidth = 0.006f;
                angleArcLine.endWidth = 0.006f;
                angleArcLine.useWorldSpace = false;
                angleArcLine.material = new Material(Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Sprites/Default"));
                angleArcLine.startColor = arcColor;
                angleArcLine.endColor = arcColor;
            }
        }

        private void SetupHighlighting()
        {
            if (bobRenderers == null || bobRenderers.Length == 0)
            {
                if (bobTransform != null)
                    bobRenderers = bobTransform.GetComponentsInChildren<MeshRenderer>();
            }

            if (bobRenderers != null && bobRenderers.Length > 0)
            {
                originalBobMaterials = new Material[bobRenderers.Length];
                for (int i = 0; i < bobRenderers.Length; i++)
                {
                    originalBobMaterials[i] = bobRenderers[i].sharedMaterial;
                }
            }

            highlightMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard"));
            highlightMaterial.color = highlightBobColor;
            highlightMaterial.EnableKeyword("_EMISSION");
            highlightMaterial.SetColor("_EmissionColor", new Color(0.0f, 0.35f, 0.5f));
        }

        public void SetHighlight(bool active)
        {
            if (isHighlighted == active || bobRenderers == null) return;
            isHighlighted = active;

            for (int i = 0; i < bobRenderers.Length; i++)
            {
                if (bobRenderers[i] != null)
                {
                    bobRenderers[i].material = active ? highlightMaterial : originalBobMaterials[i];
                }
            }
        }

        public void SyncLength()
        {
            if (physics == null) return;
            float L = physics.length;

            // Reposition Bob along local -Y axis
            if (bobTransform != null)
            {
                bobTransform.localPosition = new Vector3(0, -L, 0);
            }

            // Scale original string mesh if attached
            if (stringTransform != null)
            {
                float scaleRatio = (defaultLength > 0.01f) ? (L / defaultLength) : 1.0f;
                stringTransform.localScale = new Vector3(defaultStringLocalScale.x, defaultStringLocalScale.y * scaleRatio, defaultStringLocalScale.z);
                stringTransform.localPosition = new Vector3(0, -L * 0.5f, 0);
            }
        }

        public void SyncRotation()
        {
            if (physics == null || pivotTransform == null) return;

            float thetaDeg = physics.ThetaDeg;
            // Swings in local XY plane around Z axis: positive theta swings toward +X
            pivotTransform.localRotation = Quaternion.Euler(0, 0, thetaDeg);

            // Update procedural string in world space
            if (proceduralString != null && bobTransform != null)
            {
                proceduralString.SetPosition(0, pivotTransform.position);
                proceduralString.SetPosition(1, bobTransform.position);
            }

            // Update angle arc
            UpdateAngleArc(physics.Theta);
        }

        private void UpdateAngleArc(float thetaRad)
        {
            if (angleArcLine == null) return;

            if (Mathf.Abs(thetaRad) < 0.01f)
            {
                angleArcLine.enabled = false;
                return;
            }

            angleArcLine.enabled = true;
            float radius = 0.35f;
            int segments = 32;
            angleArcLine.positionCount = segments + 1;

            float startAngle = -Mathf.PI * 0.5f; // Straight down
            float endAngle = startAngle + thetaRad;
            float step = (endAngle - startAngle) / segments;

            for (int i = 0; i <= segments; i++)
            {
                float a = startAngle + i * step;
                Vector3 pt = new Vector3(radius * Mathf.Cos(a), radius * Mathf.Sin(a), 0.005f);
                angleArcLine.SetPosition(i, pt);
            }
        }

        public Vector3 GetBobWorldPosition()
        {
            if (bobTransform != null)
                return bobTransform.position;

            float th = physics != null ? physics.Theta : 0.0f;
            float L = physics != null ? physics.length : 1.0f;
            Vector3 pivot = pivotTransform != null ? pivotTransform.position : transform.position;
            return pivot + new Vector3(L * Mathf.Sin(th), -L * Mathf.Cos(th), 0);
        }

        public float CalculateAngleFromWorldPoint(Vector3 worldPoint)
        {
            Vector3 pivotPos = pivotTransform != null ? pivotTransform.position : transform.position;
            Vector3 dir = worldPoint - pivotPos;
            // Angle measured from -Y in XY plane
            return Mathf.Atan2(dir.x, -dir.y);
        }
    }
}
