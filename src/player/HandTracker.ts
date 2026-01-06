import { Hands, Results, NormalizedLandmarkList } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';

export interface HandData {
  landmarks: NormalizedLandmarkList | null;
  worldLandmarks: NormalizedLandmarkList | null;
  handedness: 'Left' | 'Right';
}

export class HandTracker {
  private hands: Hands | null = null;
  private camera: Camera | null = null;
  private currentResults: Results | null = null;
  private onResultsCallback: ((results: Results) => void) | null = null;

  async init(videoElement: HTMLVideoElement): Promise<void> {
    this.hands = new Hands({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
      }
    });

    this.hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.5
    });

    this.hands.onResults((results) => {
      this.currentResults = results;
      if (this.onResultsCallback) {
        this.onResultsCallback(results);
      }
    });

    // Set up camera
    this.camera = new Camera(videoElement, {
      onFrame: async () => {
        if (this.hands) {
          await this.hands.send({ image: videoElement });
        }
      },
      width: 1280,
      height: 720
    });

    await this.camera.start();
  }

  onResults(callback: (results: Results) => void): void {
    this.onResultsCallback = callback;
  }

  getResults(): Results | null {
    return this.currentResults;
  }

  getHandData(handIndex: number = 0): HandData | null {
    if (!this.currentResults || !this.currentResults.multiHandLandmarks) {
      return null;
    }

    const landmarks = this.currentResults.multiHandLandmarks[handIndex];
    const worldLandmarks = this.currentResults.multiHandWorldLandmarks?.[handIndex] || null;
    const handedness = this.currentResults.multiHandedness?.[handIndex]?.label as 'Left' | 'Right' || 'Right';

    if (!landmarks) return null;

    return {
      landmarks,
      worldLandmarks,
      handedness
    };
  }

  // Get finger tip positions (normalized 0-1)
  getFingerTips(handIndex: number = 0): { x: number; y: number; z: number }[] | null {
    const handData = this.getHandData(handIndex);
    if (!handData || !handData.landmarks) return null;

    // Finger tip indices: thumb(4), index(8), middle(12), ring(16), pinky(20)
    const tipIndices = [4, 8, 12, 16, 20];
    return tipIndices.map(i => ({
      x: handData.landmarks![i].x,
      y: handData.landmarks![i].y,
      z: handData.landmarks![i].z || 0
    }));
  }

  // Get index finger position for aiming
  getIndexFingerTip(handIndex: number = 0): { x: number; y: number } | null {
    const handData = this.getHandData(handIndex);
    if (!handData || !handData.landmarks) return null;

    const tip = handData.landmarks[8];
    return { x: tip.x, y: tip.y };
  }

  // Get palm center position
  getPalmCenter(handIndex: number = 0): { x: number; y: number } | null {
    const handData = this.getHandData(handIndex);
    if (!handData || !handData.landmarks) return null;

    // Palm center is roughly at landmark 9 (middle finger base)
    const palm = handData.landmarks[9];
    return { x: palm.x, y: palm.y };
  }

  stop(): void {
    if (this.camera) {
      this.camera.stop();
    }
  }
}
