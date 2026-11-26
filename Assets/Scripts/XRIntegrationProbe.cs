using UnityEngine;

namespace XRPhysicsLab
{
    /// <summary>
    /// Probe script to verify Antigravity IDE and Unity Editor script integration.
    /// </summary>
    public class XRIntegrationProbe : MonoBehaviour
    {
        [Header("Probe Settings")]
        [SerializeField] private string status = "Antigravity Bridge Configured";
        [SerializeField] private Vector3 gravityConfig;

        private void Start()
        {
            gravityConfig = Physics.gravity;
            Debug.Log($"[Antigravity XR Probe] Status: {status}. Current Gravity: {gravityConfig}");
        }
    }
}
