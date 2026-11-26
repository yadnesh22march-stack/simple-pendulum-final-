# Simple Pendulum — Immersive VR & WebXR Physics Laboratory

An interactive 3D Virtual Reality (VR) and WebXR physics laboratory for experimenting with **Simple Harmonic Motion** and **Non-Linear Pendulum Dynamics**. Built across **Unity 6 (OpenXR)** for VR headsets and desktop testing, alongside a companion **Three.js + Vite WebXR** application.

---

## Key Features & Laboratory Stations

### 1. Interactive 3D Laboratory & Pendulum Rig
- **Direct Grab & Pull (`XRPendulumInteractable`):** Grab the pendulum bob directly with VR hand/controller grip, aim via Far Ray lasers, or click-and-drag with a mouse on desktop to set any release angle with angular haptic tension feedback.
- **Tactile Tabletop Console (`XRPhysicalPushButton`):** Spring-damped 3D push buttons on the lab table for **Start**, **Pause**, **Reset**, and **Gravity Presets** with spatial click audio and visual press states.
- **Side Floor-Stand Live Telemetry & Control Kiosk (`VRTabletopReadingConsole`):** Eye-level interactive console standing beside the table featuring real-time angle ($\theta$), elapsed time & oscillation counter (`0/10`), $T_{\text{exp}}$, $T_{\text{theo}}$, percentage error, quick parameter steppers (`L ±`, `θ ±`, `Gravity`), **`RECORD TRIAL`**, and a live recent trial log.
- **Overhead Telemetry HUD (`OverheadTelemetryDisplay`):** Floating digital banner mounted above the pendulum pivot so live readings remain in your line of sight while watching the bob swing.

### 2. Dual Wall Displays
- **Right Wall — Guided Learning & Interactive Quiz Board (`LabQuizWallBoard`):** Combines harmonic motion theory formulas with a 6-question interactive multiple-choice assessment featuring instant color-coded feedback, conceptual explanations, and score tracking.
- **Left Wall — Physics Insights & Lab Notebook Board (`LabNotebookWallBoard`):**
  - **Live Mechanical Energy Conservation:** Real-time Kinetic ($KE$), Potential ($PE$), and Total Energy readout with dynamic comparison sliders.
  - **Kinematics & Dynamic Forces:** Continuous tangential speed ($v = L|\omega|$), string tension ($F_T$), and gravitational restoring force.
  - **Trial Data Table & CSV Export:** Stores verified trials (`Trial #`, `L`, `m`, `10 Osc Time`, `T_exp`, `T_theo`, `% Error`) and exports results to CSV (`ExperimentManager.ExportNotebookToCSV()`).

### 3. Guided Progression & Achievements (`ExperimentManager`)
- 6 structured experimental stages guiding students from basic timing through amplitude, mass invariance, length scaling, and planetary gravity experiments.
- Linear regression derivation of gravitational acceleration ($g$) from $L$ vs. $T^2$ across recorded trials.
- Unlockable achievement badges (`galileo`, `precision_timer`, `harmonic_explorer`, `mass_invariance`, `space_pioneer`, `master_physicist`).

---

## Physics & Timing Engine

### Numerical Integration (`PendulumPhysics`)
Integrates the full non-linear damped pendulum equation using a **4th-Order Runge-Kutta (`RK4`)** solver sub-stepped at **`240 Hz`** (`FixedDt = 1/240 s`):

$$\frac{d^2\theta}{dt^2} + \frac{b}{m}\frac{d\theta}{dt} + \frac{g}{L}\sin\theta = 0$$

- **Small-Angle Approximation:** $T_0 = 2\pi\sqrt{\frac{L}{g}}$
- **Exact Large-Angle Period:** Evaluated using the Arithmetic-Geometric Mean (`AGM`) complete elliptic integral of the first kind $K(\sin(\theta_0/2))$.

### Optical Photogate Stopwatch (`StopwatchTimer`)
Detects positive zero-crossings ($\theta: - \rightarrow +$ with $\omega > 0$) using **sub-step linear interpolation** to measure **10 complete oscillations** ($t_{10}$), computing:
- Experimental Period: $T_{\text{exp}} = t_{10} / 10$
- Percentage Error: $\left|\frac{T_{\text{exp}} - T_{\text{theo}}}{T_{\text{theo}}}\right| \times 100\%$

---

## Adjustable Experiment Parameters

| Parameter | Range / Presets | Default | Educational Purpose |
| :--- | :--- | :--- | :--- |
| **Pendulum Length ($L$)** | `0.2 m` – `2.5 m` (kiosk steps `±0.10 m`) | `0.80 m` | Verify $T \propto \sqrt{L}$ relationship |
| **Gravity ($g$)** | `0.5` – `35.0 m/s²` (**Earth** `9.81`, **Moon** `1.62`, **Mars** `3.72`, **Jupiter** `24.79`) | `9.81 m/s²` | Compare oscillation speed across planets |
| **Bob Mass ($m$)** | `0.05 kg` – `5.0 kg` | `0.50 kg` | Demonstrate mass independence of period |
| **Initial Angle ($\theta_0$)** | `-80°` to `+80°` (kiosk steps `±5°`) | `15.0°` | Explore small-angle vs. non-linear regimes |
| **Air Damping ($b$)** | `0.0` – `1.0 s⁻¹` | `0.005 s⁻¹` | Observe ideal vs. damped harmonic decay |

---

## Controls (VR Headset & Desktop Dual Mode)

### VR Controllers (OpenXR)
- **Left Thumbstick:** Smooth continuous walking in camera gaze direction (`ContinuousMoveProvider` + `CharacterController`).
- **Right Thumbstick:** `45°` comfort snap turning (`SnapTurnProvider`).
- **Grip / Ray Laser + Trigger:** Physically grab/drag the pendulum bob, press 3D table buttons, and interact with kiosk and wall UI canvases (`TrackedDeviceGraphicRaycaster`).

### Desktop / Laptop Fallback (`DesktopLabController`)
Playable directly in the Unity Editor without wearing a headset:
- **`W / A / S / D` (Hold `Shift` to sprint):** Walk around the lab.
- **Hold Right-Click + Mouse:** Look around freely (`Tab` toggles cursor lock).
- **Left-Click & Drag:** Pull and release the pendulum bob, or click table/wall buttons.
- **Keyboard Shortcuts:** `[1]` Start · `[2]` Pause · `[3]` Reset · `[R]` Record Trial · `[G]` Cycle Gravity · `[V]` Switch Camera Views · `[H]` Toggle HUD.

---

## Tech Stack

### Unity VR Application
- **Engine:** Unity `6000.5.7f1` (Unity 6) with **Universal Render Pipeline (`URP 17.5.0`)**
- **XR & Input:** `OpenXR (1.17.1)`, `XR Interaction Toolkit (3.5.1)`, `Meta OpenXR (2.5.1)`, `XR Hands (1.8.1)`, `Input System (1.20.0)`
- **3D & UI:** `glTFast (6.4.0)` (for `.glb` lab asset pipeline) & `TextMeshPro`

### WebXR Companion App
- **Frontend & 3D:** `Three.js (^0.170.0)`, WebXR API, `Vite (^5.4.11)`, `@vitejs/plugin-basic-ssl`

---

## Repository Structure

```text
├── Assets/
│   ├── Editor/ModernLabSceneBuilder.cs   # One-click automated VR/Desktop lab scene builder
│   ├── Scenes/simple pendulum.unity      # Main Unity VR laboratory scene
│   ├── Scripts/                          # Physics, stopwatch, XR interactions, UI wall boards & kiosk
│   ├── Models/                           # Modern lab & pendulum .glb 3D assets
│   └── Audio/                            # Spatial narration and interaction SFX
├── Packages/                             # Unity Package Manager manifest & lockfile
├── ProjectSettings/                      # OpenXR, URP, Input, Physics, and Player settings
├── src/                                  # WebXR Three.js laboratory modules (physics, 3D UI, XR controls)
├── public/ & 3D Models/                  # WebXR static assets and GLB models
├── test/                                 # Physics verification & WebXR inspection scripts
├── index.html                            # WebXR entry page
└── package.json                          # WebXR npm scripts & dependencies
```

---

## Getting Started

### Running the Unity VR Project
1. Open the root folder in **Unity Hub** using **Unity `6000.5.7f1`** (or newer Unity 6).
2. Open [`Assets/Scenes/simple pendulum.unity`](Assets/Scenes/simple%20pendulum.unity).
3. *(Optional)* To regenerate or reset all lab objects cleanly, click **`Simple Pendulum Lab > Build Complete Modern Lab Scene`** in the top Unity menu bar.
4. Click **Play** (`▶`) to test on desktop or via PC VR (Link/AirLink), or use **`File > Build and Run`** targeting **Android (ARM64)** for standalone Meta Quest deployment.

### Running the WebXR Companion Project
```bash
npm install
npm run dev
```
Then open the local HTTPS Vite URL shown in your terminal in a desktop browser or Meta Quest Browser.
