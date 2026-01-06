export interface GameStats {
  score: number;
  level: number;
  combo: number;
  maxCombo: number;
  monstersKilled: number;
  health: number;
  maxHealth: number;
}

export class GameState {
  public stats: GameStats;
  private comboTimer: number = 0;
  private COMBO_TIMEOUT = 2000; // ms to maintain combo
  private levelThresholds = [0, 100, 300, 600, 1000, 1500, 2500, 4000, 6000, 10000];

  constructor() {
    this.stats = this.createInitialStats();
  }

  private createInitialStats(): GameStats {
    return {
      score: 0,
      level: 1,
      combo: 0,
      maxCombo: 0,
      monstersKilled: 0,
      health: 100,
      maxHealth: 100
    };
  }

  reset(): void {
    this.stats = this.createInitialStats();
    this.comboTimer = 0;
  }

  addScore(points: number): number {
    // Apply combo multiplier
    const multiplier = 1 + (this.stats.combo * 0.5);
    const finalPoints = Math.floor(points * multiplier);

    this.stats.score += finalPoints;
    this.stats.combo++;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo);
    this.comboTimer = this.COMBO_TIMEOUT;

    // Check for level up
    this.checkLevelUp();

    return finalPoints;
  }

  addKill(): void {
    this.stats.monstersKilled++;
  }

  update(deltaTime: number): void {
    // Decay combo
    if (this.stats.combo > 0) {
      this.comboTimer -= deltaTime;
      if (this.comboTimer <= 0) {
        this.stats.combo = 0;
      }
    }
  }

  takeDamage(amount: number): boolean {
    this.stats.health -= amount;
    this.stats.combo = 0; // Reset combo on hit

    if (this.stats.health <= 0) {
      this.stats.health = 0;
      return true; // Game over
    }

    return false;
  }

  heal(amount: number): void {
    this.stats.health = Math.min(this.stats.maxHealth, this.stats.health + amount);
  }

  private checkLevelUp(): void {
    const newLevel = this.levelThresholds.findIndex(t => this.stats.score < t);
    const actualLevel = newLevel === -1 ? this.levelThresholds.length : newLevel;

    if (actualLevel > this.stats.level) {
      this.stats.level = actualLevel;
      // Heal on level up
      this.heal(20);
    }
  }

  getLevel(): number {
    return this.stats.level;
  }

  getScore(): number {
    return this.stats.score;
  }

  getCombo(): number {
    return this.stats.combo;
  }

  getComboTimeRemaining(): number {
    return Math.max(0, this.comboTimer / this.COMBO_TIMEOUT);
  }

  getHealthPercent(): number {
    return (this.stats.health / this.stats.maxHealth) * 100;
  }

  isGameOver(): boolean {
    return this.stats.health <= 0;
  }

  getShareText(): string {
    return `I scored ${this.stats.score} points and reached level ${this.stats.level} in Pixel Monster Hunter! My max combo was ${this.stats.maxCombo}x!`;
  }
}
