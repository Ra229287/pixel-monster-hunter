import { Game } from './game/Game';

// Wait for DOM to load
document.addEventListener('DOMContentLoaded', () => {
  const game = new Game();

  // Handle start button
  const startBtn = document.getElementById('start-btn');
  const startScreen = document.getElementById('start-screen');

  if (startBtn && startScreen) {
    startBtn.addEventListener('click', async () => {
      startScreen.classList.add('hidden');
      await game.start();
    });
  }
});
