using System.Collections.Generic;
using UnityEngine;

namespace SimplePendulumLab
{
    /// <summary>
    /// Audio Manager for the Simple Pendulum Laboratory.
    /// Handles narrated instructions, UI click feedback, bob grabbing, release sound effects,
    /// and milestone audio cues.
    /// </summary>
    [RequireComponent(typeof(AudioSource))]
    public class LabAudioManager : MonoBehaviour
    {
        public static LabAudioManager Instance { get; private set; }

        [Header("Audio Sources")]
        [SerializeField] private AudioSource narrationSource;
        [SerializeField] private AudioSource sfxSource;

        [Header("Audio Clips")]
        public AudioClip introClip;
        public AudioClip grabBobClip;
        public AudioClip releaseBobClip;
        public AudioClip lengthChangeClip;
        public AudioClip massExperimentClip;
        public AudioClip gravityExperimentClip;
        public AudioClip tenOscillationsClip;
        public AudioClip challengeCompleteClip;
        public AudioClip clickSfxClip;
        public AudioClip successSfxClip;

        private readonly Dictionary<string, AudioClip> clipDict = new Dictionary<string, AudioClip>();

        private void Awake()
        {
            if (Instance == null) Instance = this;
            else if (Instance != this) { Destroy(gameObject); return; }

            if (narrationSource == null) narrationSource = GetComponent<AudioSource>();
            if (sfxSource == null)
            {
                sfxSource = gameObject.AddComponent<AudioSource>();
                sfxSource.playOnAwake = false;
            }

            BuildClipDictionary();
        }

        private void BuildClipDictionary()
        {
            if (introClip != null) clipDict["intro"] = introClip;
            if (grabBobClip != null) clipDict["grab_bob"] = grabBobClip;
            if (releaseBobClip != null) clipDict["release_bob"] = releaseBobClip;
            if (lengthChangeClip != null) clipDict["length_change"] = lengthChangeClip;
            if (massExperimentClip != null) clipDict["mass_experiment"] = massExperimentClip;
            if (gravityExperimentClip != null) clipDict["gravity_experiment"] = gravityExperimentClip;
            if (tenOscillationsClip != null) clipDict["ten_oscillations"] = tenOscillationsClip;
            if (challengeCompleteClip != null) clipDict["challenge_complete"] = challengeCompleteClip;
        }

        public void PlayNarration(string key)
        {
            if (clipDict.TryGetValue(key, out AudioClip clip) && clip != null)
            {
                narrationSource.Stop();
                narrationSource.clip = clip;
                narrationSource.Play();
            }
        }

        public void PlayGrab()
        {
            if (grabBobClip != null)
                sfxSource.PlayOneShot(grabBobClip, 0.7f);
        }

        public void PlayRelease()
        {
            if (releaseBobClip != null)
                sfxSource.PlayOneShot(releaseBobClip, 0.85f);
        }

        public void PlayClick()
        {
            if (clickSfxClip != null)
                sfxSource.PlayOneShot(clickSfxClip, 0.5f);
        }

        public void PlaySuccess()
        {
            if (successSfxClip != null)
                sfxSource.PlayOneShot(successSfxClip, 0.8f);
            else if (challengeCompleteClip != null)
                sfxSource.PlayOneShot(challengeCompleteClip, 0.8f);
        }

        public void StopNarration()
        {
            if (narrationSource != null && narrationSource.isPlaying)
                narrationSource.Stop();
        }
    }
}
