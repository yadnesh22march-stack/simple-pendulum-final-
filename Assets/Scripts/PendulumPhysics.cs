using System;
using UnityEngine;

namespace SimplePendulumLab
{
    /// <summary>
    /// Simple Pendulum Physics Engine.
    /// Implements high-precision 4th-Order Runge-Kutta (RK4) numerical integration with sub-stepping,
    /// exact large-angle theoretical period evaluation using Arithmetic-Geometric Mean (AGM),
    /// and continuous mechanical energy conservation tracking.
    /// </summary>
    public class PendulumPhysics : MonoBehaviour
    {
        [Header("Physical Parameters")]
        [Tooltip("Effective pendulum length from pivot to bob center of mass (meters)")]
        [Range(0.2f, 2.5f)]
        public float length = 1.0f;

        [Tooltip("Gravitational acceleration field (m/s^2)")]
        [Range(0.5f, 30.0f)]
        public float gravity = 9.81f;

        [Tooltip("Mass of the pendulum bob (kg)")]
        [Range(0.05f, 5.0f)]
        public float mass = 0.5f;

        [Tooltip("Angular damping coefficient for air drag (s^-1)")]
        [Range(0.0f, 1.0f)]
        public float damping = 0.0f;

        [Header("Initial / Release State")]
        [Tooltip("Initial release angle in degrees")]
        [Range(-80f, 80f)]
        public float initialAngleDeg = 15.0f;

        [Header("Dynamic State (Read Only)")]
        [SerializeField] private float theta = 0.261799f; // in radians
        [SerializeField] private float omega = 0.0f;      // in rad/s
        [SerializeField] private float alpha = 0.0f;      // in rad/s^2
        [SerializeField] private float simulationTime = 0.0f;

        [Header("Simulation Status")]
        public bool isRunning = false;
        public bool isPaused = false;
        public bool isDragging = false;
        [Range(0.1f, 4.0f)]
        public float speedMultiplier = 1.0f;

        // Sub-stepping parameters
        private const float FixedDt = 1.0f / 240.0f; // 240 Hz sub-stepping for ultra-stable RK4
        private float timeAccumulator = 0.0f;

        // Public properties
        public float Theta => theta;
        public float Omega => omega;
        public float Alpha => alpha;
        public float ThetaDeg => theta * Mathf.Rad2Deg;
        public float SimulationTime => simulationTime;
        public float InitialAngleRad => initialAngleDeg * Mathf.Deg2Rad;

        // Events
        public event Action<PendulumPhysics> OnStateChanged;
        public delegate void SubStepDelegate(float prevTheta, float currTheta, float prevOmega, float currOmega, float prevTime, float currTime, float dt);
        public event SubStepDelegate OnSubStep;

        private void Awake()
        {
            theta = InitialAngleRad;
            omega = 0.0f;
            alpha = ComputeAlpha(theta, omega);
        }

        private void Update()
        {
            if (!isRunning || isPaused || isDragging)
                return;

            float dtReal = Mathf.Min(Time.deltaTime, 0.1f) * speedMultiplier;
            timeAccumulator += dtReal;

            while (timeAccumulator >= FixedDt)
            {
                float prevTheta = theta;
                float prevOmega = omega;
                float prevTime = simulationTime;

                StepRK4(FixedDt);
                simulationTime += FixedDt;
                timeAccumulator -= FixedDt;

                OnSubStep?.Invoke(prevTheta, theta, prevOmega, omega, prevTime, simulationTime, FixedDt);
            }

            OnStateChanged?.Invoke(this);
        }

        /// <summary>
        /// Single RK4 integration step.
        /// Equations of motion:
        /// d(theta)/dt = omega
        /// d(omega)/dt = -(g/L)*sin(theta) - damping*omega
        /// </summary>
        private void StepRK4(float dt)
        {
            float th0 = theta;
            float w0 = omega;

            // k1
            float k1_th = w0;
            float k1_w = ComputeAlpha(th0, w0);

            // k2
            float th_k2 = th0 + 0.5f * dt * k1_th;
            float w_k2 = w0 + 0.5f * dt * k1_w;
            float k2_th = w_k2;
            float k2_w = ComputeAlpha(th_k2, w_k2);

            // k3
            float th_k3 = th0 + 0.5f * dt * k2_th;
            float w_k3 = w0 + 0.5f * dt * k2_w;
            float k3_th = w_k3;
            float k3_w = ComputeAlpha(th_k3, w_k3);

            // k4
            float th_k4 = th0 + dt * k3_th;
            float w_k4 = w0 + dt * k3_w;
            float k4_th = w_k4;
            float k4_w = ComputeAlpha(th_k4, w_k4);

            // Update state
            theta += (dt / 6.0f) * (k1_th + 2.0f * k2_th + 2.0f * k3_th + k4_th);
            omega += (dt / 6.0f) * (k1_w + 2.0f * k2_w + 2.0f * k3_w + k4_w);
            alpha = ComputeAlpha(theta, omega);
        }

        public float ComputeAlpha(float currentTheta, float currentOmega)
        {
            if (length <= 0.001f) return 0f;
            return -(gravity / length) * Mathf.Sin(currentTheta) - (damping * currentOmega);
        }

        public void StartOscillation()
        {
            if (isDragging) return;
            isRunning = true;
            isPaused = false;
            OnStateChanged?.Invoke(this);
        }

        public void PauseSimulation()
        {
            isPaused = true;
            OnStateChanged?.Invoke(this);
        }

        public void ResumeSimulation()
        {
            isPaused = false;
            OnStateChanged?.Invoke(this);
        }

        public void TogglePause()
        {
            if (isPaused) ResumeSimulation();
            else PauseSimulation();
        }

        public void ResetSimulation()
        {
            theta = InitialAngleRad;
            omega = 0.0f;
            alpha = ComputeAlpha(theta, omega);
            simulationTime = 0.0f;
            isRunning = false;
            isPaused = false;
            isDragging = false;
            timeAccumulator = 0.0f;
            OnStateChanged?.Invoke(this);
        }

        public void SetLength(float newLength)
        {
            length = Mathf.Clamp(newLength, 0.2f, 2.5f);
            OnStateChanged?.Invoke(this);
        }

        public void SetGravity(float newGravity)
        {
            gravity = Mathf.Clamp(newGravity, 0.5f, 35.0f);
            OnStateChanged?.Invoke(this);
        }

        public void SetMass(float newMass)
        {
            mass = Mathf.Clamp(newMass, 0.05f, 5.0f);
            OnStateChanged?.Invoke(this);
        }

        public void SetDamping(float newDamping)
        {
            damping = Mathf.Clamp(newDamping, 0.0f, 1.0f);
            OnStateChanged?.Invoke(this);
        }

        public void SetReleaseAngleDeg(float deg)
        {
            initialAngleDeg = Mathf.Clamp(deg, -80.0f, 80.0f);
            if (!isRunning || isDragging)
            {
                theta = InitialAngleRad;
                omega = 0.0f;
                alpha = ComputeAlpha(theta, omega);
                OnStateChanged?.Invoke(this);
            }
        }

        public void BeginDrag()
        {
            isDragging = true;
            omega = 0.0f;
            alpha = 0.0f;
        }

        public void UpdateDrag(float angleRad)
        {
            float maxAngle = 80.0f * Mathf.Deg2Rad;
            theta = Mathf.Clamp(angleRad, -maxAngle, maxAngle);
            initialAngleDeg = theta * Mathf.Rad2Deg;
            omega = 0.0f;
            alpha = ComputeAlpha(theta, omega);
            OnStateChanged?.Invoke(this);
        }

        public void ReleaseDrag()
        {
            isDragging = false;
            omega = 0.0f;
            isRunning = true;
            isPaused = false;
            OnStateChanged?.Invoke(this);
        }

        /// <summary>
        /// Small-angle theoretical period: T0 = 2 * pi * sqrt(L / g)
        /// </summary>
        public float GetSmallAnglePeriod()
        {
            if (gravity <= 0f || length <= 0f) return 0f;
            return 2.0f * Mathf.PI * Mathf.Sqrt(length / gravity);
        }

        /// <summary>
        /// Exact theoretical period for arbitrary release angle using Arithmetic-Geometric Mean (AGM).
        /// T = 4 * sqrt(L / g) * K(sin(theta0 / 2))
        /// </summary>
        public float GetTheoreticalPeriod(float? angleRadOverride = null)
        {
            float angle = Mathf.Abs(angleRadOverride ?? InitialAngleRad);
            float T0 = GetSmallAnglePeriod();
            if (angle < 0.001f) return T0;

            float k = Mathf.Sin(angle * 0.5f);
            float K = EllipticK(k);
            return 4.0f * Mathf.Sqrt(length / gravity) * K;
        }

        /// <summary>
        /// Complete elliptic integral of the first kind K(k) using AGM.
        /// Converges in 3-4 iterations to machine precision.
        /// </summary>
        private float EllipticK(float k)
        {
            if (k >= 1.0f) return float.PositiveInfinity;
            float a = 1.0f;
            float b = Mathf.Sqrt(1.0f - (k * k));
            float c = k;

            for (int i = 0; i < 10; i++)
            {
                float aNext = 0.5f * (a + b);
                float bNext = Mathf.Sqrt(a * b);
                c = 0.5f * (a - b);
                a = aNext;
                b = bNext;
                if (Mathf.Abs(c) < 1e-7f) break;
            }
            return Mathf.PI / (2.0f * a);
        }

        public float GetKineticEnergy()
        {
            float v = length * omega;
            return 0.5f * mass * v * v;
        }

        public float GetPotentialEnergy()
        {
            float h = length * (1.0f - Mathf.Cos(theta));
            return mass * gravity * h;
        }

        public float GetTotalEnergy()
        {
            return GetKineticEnergy() + GetPotentialEnergy();
        }

        public float GetStringTension()
        {
            float tension = mass * (gravity * Mathf.Cos(theta) + length * omega * omega);
            return Mathf.Max(0.0f, tension);
        }

        public float GetRestoringForce()
        {
            return -mass * gravity * Mathf.Sin(theta);
        }
    }
}
