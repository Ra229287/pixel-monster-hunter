import { NormalizedLandmarkList } from '@mediapipe/hands';

export type Gesture = 'point' | 'pinch' | 'fist' | 'palm' | 'none';

interface FingerState {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
}

export class GestureDetector {
  private lastGesture: Gesture = 'none';
  private gestureStartTime: number = 0;
  private readonly GESTURE_HOLD_TIME = 100; // ms to confirm gesture

  detect(landmarks: NormalizedLandmarkList | null): Gesture {
    if (!landmarks || landmarks.length < 21) {
      return 'none';
    }

    const fingers = this.getFingerStates(landmarks);
    const thumbIndexDist = this.getDistance(landmarks[4], landmarks[8]);

    // Priority order: pinch > point > fist > palm

    // PINCH: Thumb and index very close together
    if (thumbIndexDist < 0.06) {
      return this.confirmGesture('pinch');
    }

    // POINT: Only index extended
    if (fingers.index && !fingers.middle && !fingers.ring && !fingers.pinky) {
      return this.confirmGesture('point');
    }

    // FIST: All fingers curled
    if (!fingers.index && !fingers.middle && !fingers.ring && !fingers.pinky) {
      return this.confirmGesture('fist');
    }

    // PALM: All fingers extended
    if (fingers.index && fingers.middle && fingers.ring && fingers.pinky) {
      return this.confirmGesture('palm');
    }

    return 'none';
  }

  private confirmGesture(gesture: Gesture): Gesture {
    const now = Date.now();

    if (gesture !== this.lastGesture) {
      this.lastGesture = gesture;
      this.gestureStartTime = now;
      return 'none'; // Don't confirm immediately
    }

    if (now - this.gestureStartTime >= this.GESTURE_HOLD_TIME) {
      return gesture;
    }

    return 'none';
  }

  private getFingerStates(landmarks: NormalizedLandmarkList): FingerState {
    // Check if each finger is extended by comparing tip to MCP joint
    return {
      thumb: this.isThumbExtended(landmarks),
      index: this.isFingerExtended(landmarks, 5, 6, 7, 8),
      middle: this.isFingerExtended(landmarks, 9, 10, 11, 12),
      ring: this.isFingerExtended(landmarks, 13, 14, 15, 16),
      pinky: this.isFingerExtended(landmarks, 17, 18, 19, 20)
    };
  }

  private isFingerExtended(
    landmarks: NormalizedLandmarkList,
    mcp: number,
    pip: number,
    dip: number,
    tip: number
  ): boolean {
    // A finger is extended if tip is further from palm than PIP joint
    const tipY = landmarks[tip].y;
    const pipY = landmarks[pip].y;
    const mcpY = landmarks[mcp].y;

    // In screen coordinates, y increases downward
    // Extended finger: tip is above (lower y) than pip and mcp
    return tipY < pipY && tipY < mcpY;
  }

  private isThumbExtended(landmarks: NormalizedLandmarkList): boolean {
    // Thumb is extended if tip is far from index finger base
    const thumbTip = landmarks[4];
    const indexBase = landmarks[5];
    const dist = this.getDistance(thumbTip, indexBase);
    return dist > 0.1;
  }

  private getDistance(
    a: { x: number; y: number },
    b: { x: number; y: number }
  ): number {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // Get confidence level of current gesture (0-1)
  getGestureConfidence(landmarks: NormalizedLandmarkList | null): number {
    if (!landmarks) return 0;

    const gesture = this.detect(landmarks);
    if (gesture === 'none') return 0;

    // Simple confidence based on how well the gesture matches
    const fingers = this.getFingerStates(landmarks);
    let matchScore = 0;

    switch (gesture) {
      case 'point':
        matchScore = fingers.index ? 1 : 0;
        matchScore -= fingers.middle ? 0.25 : 0;
        matchScore -= fingers.ring ? 0.25 : 0;
        matchScore -= fingers.pinky ? 0.25 : 0;
        break;
      case 'fist':
        matchScore = 1;
        matchScore -= fingers.index ? 0.25 : 0;
        matchScore -= fingers.middle ? 0.25 : 0;
        matchScore -= fingers.ring ? 0.25 : 0;
        matchScore -= fingers.pinky ? 0.25 : 0;
        break;
      case 'palm':
        matchScore = 0;
        matchScore += fingers.index ? 0.25 : 0;
        matchScore += fingers.middle ? 0.25 : 0;
        matchScore += fingers.ring ? 0.25 : 0;
        matchScore += fingers.pinky ? 0.25 : 0;
        break;
      case 'pinch':
        const thumbIndexDist = this.getDistance(landmarks[4], landmarks[8]);
        matchScore = Math.max(0, 1 - thumbIndexDist * 10);
        break;
    }

    return Math.max(0, Math.min(1, matchScore));
  }
}
