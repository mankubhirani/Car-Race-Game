/* ========================================
   RACE GAME BUDDY - Main Game Logic with Sound & Assets
   ======================================== */

// ========================================
// SOUND MANAGEMENT SYSTEM
// ========================================

class SoundManager {
    constructor() {
        this.soundsEnabled = true;
        this.sounds = {};
        this.currentlyPlaying = {};
        this.initializeSounds();
    }

    // Initialize all sounds
    initializeSounds() {
        const soundFiles = {
            engine: 'assets/SOUND/engine-431665.mp3',
            crash: 'assets/SOUND/car.mp3',
            nitro: 'assets/SOUND/nitro.mp3',
            stageChange: 'assets/SOUND/animy sound.mp3',
            animySound: 'assets/SOUND/animy sound.mp3'
        };

        for (const [key, path] of Object.entries(soundFiles)) {
            const audio = new Audio(path);
            audio.preload = 'auto';
            this.sounds[key] = audio;
            this.currentlyPlaying[key] = false;
        }
    }

    // Play sound
    play(soundKey, loop = false) {
        if (!this.soundsEnabled || !this.sounds[soundKey]) return;

        try {
            const audio = this.sounds[soundKey];
            audio.loop = loop;
            audio.currentTime = 0;
            audio.play().catch(err => console.log('Sound play prevented:', err));
            this.currentlyPlaying[soundKey] = true;
        } catch (error) {
            console.error('Sound error:', error);
        }
    }

    // Stop sound
    stop(soundKey) {
        if (!this.sounds[soundKey]) return;
        const audio = this.sounds[soundKey];
        audio.pause();
        audio.currentTime = 0;
        this.currentlyPlaying[soundKey] = false;
    }

    // Stop all sounds
    stopAll() {
        for (const key of Object.keys(this.sounds)) {
            this.stop(key);
        }
    }

    // Toggle sound on/off
    toggleSound() {
        this.soundsEnabled = !this.soundsEnabled;
        if (!this.soundsEnabled) {
            this.stopAll();
        }
        return this.soundsEnabled;
    }
}

// ========================================
// GAME STATE MANAGEMENT
// ========================================

const soundManager = new SoundManager();

const gameState = {
    isRunning: false,
    isPaused: false,
    stage: 1,
    score: 0,
    health: 3,
    enemyCount: 2,
    gameLoopId: null,
    nitroActive: false,
    nitroTimer: 0,
    nitroDuration: 300, // 5 seconds at 60fps
    engineSoundPlaying: false,
};

// Game settings
const GAME_CONFIG = {
    worldWidth: 400,
    worldHeight: 580,
    laneCount: 3,
    laneWidth: 133.33,
    playerWidth: 50,
    playerHeight: 70,
    enemyWidth: 50,
    enemyHeight: 70,
};

// Enemy car images (different colors)
const ENEMY_CAR_IMAGES = [
    'assets/PIC/PNG/Cars/car_red_1.png',
    'assets/PIC/PNG/Cars/car_yellow_1.png',
    'assets/PIC/PNG/Cars/car_green_1.png',
    'assets/PIC/PNG/Cars/car_black_1.png',
];

// ========================================
// PLAYER CAR MANAGEMENT
// ========================================

const player = {
    x: (GAME_CONFIG.worldWidth - GAME_CONFIG.playerWidth) / 2,
    y: GAME_CONFIG.worldHeight - GAME_CONFIG.playerHeight - 20,
    width: GAME_CONFIG.playerWidth,
    height: GAME_CONFIG.playerHeight,
    speed: 15,
    speedBoost: 25, // Speed with nitro
    element: null,
    velocityY: 0,
    gravity: 0.3,

    // Initialize player element
    init() {
        this.element = document.getElementById('playerCar');
        this.updatePosition();
    },

    // Move left
    moveLeft() {
        if (this.x > 0) {
            this.x -= this.speed;
            this.updatePosition();
        }
    },

    // Move right
    moveRight() {
        if (this.x + this.width < GAME_CONFIG.worldWidth) {
            this.x += this.speed;
            this.updatePosition();
        }
    },

    // Accelerate (move up)
    accelerate() {
        if (this.y > 50) {
            this.y -= (gameState.nitroActive ? this.speedBoost : this.speed);
            this.updatePosition();
            
            // Play engine sound if moving
            if (!gameState.engineSoundPlaying && gameState.isRunning) {
                soundManager.play('engine', true);
                gameState.engineSoundPlaying = true;
            }
        }
    },

    // Brake (move down)
    brake() {
        if (this.y < GAME_CONFIG.worldHeight - GAME_CONFIG.playerHeight - 20) {
            this.y += this.speed * 0.5;
            this.updatePosition();
        }
    },

    // Update visual position
    updatePosition() {
        if (this.element) {
            this.element.style.left = this.x + 'px';
            this.element.style.top = this.y + 'px';
        }
    },

    // Get current lane (0, 1, or 2)
    getLane() {
        return Math.floor(this.x / GAME_CONFIG.laneWidth);
    },

    // Apply nitro boost
    activateNitro() {
        if (gameState.nitroActive) return;
        
        gameState.nitroActive = true;
        gameState.nitroTimer = gameState.nitroDuration;
        soundManager.play('nitro');
    },

    // Update nitro timer
    updateNitro() {
        if (gameState.nitroActive) {
            gameState.nitroTimer--;
            if (gameState.nitroTimer <= 0) {
                gameState.nitroActive = false;
                soundManager.stop('engine');
                gameState.engineSoundPlaying = false;
            }
        }
    },
};

// ========================================
// ENEMY CAR MANAGEMENT - CORE AI LOGIC
// ========================================

class EnemyCar {
    constructor(index) {
        this.index = index;
        this.carImage = ENEMY_CAR_IMAGES[index % ENEMY_CAR_IMAGES.length];
        this.reset();
    }

    // Reset enemy to top with random lane
    reset() {
        const randomLane = Math.floor(Math.random() * GAME_CONFIG.laneCount);
        this.x = randomLane * GAME_CONFIG.laneWidth + 
                 (GAME_CONFIG.laneWidth - GAME_CONFIG.enemyWidth) / 2;
        this.y = -GAME_CONFIG.enemyHeight;
        this.lane = randomLane;
        this.baseSpeed = this.calculateBaseSpeed();
        this.currentSpeed = this.baseSpeed;
        this.element = null;
        this.laneChangeCounter = 0;
        this.laneChangeInterval = Math.floor(Math.random() * 30) + 20;
        this.targetX = this.x;
        this.isBlocking = false;
    }

    // Calculate base speed based on current stage
    calculateBaseSpeed() {
        if (gameState.stage <= 3) {
            // Stage 1-3: Slow speed (2-3 px/frame)
            return 2 + Math.random();
        } else if (gameState.stage <= 6) {
            // Stage 4-6: Medium speed (3-4.5 px/frame)
            return 3 + Math.random() * 1.5;
        } else if (gameState.stage <= 9) {
            // Stage 7-9: High speed (4.5-6 px/frame)
            return 4.5 + Math.random() * 1.5;
        } else {
            // Stage 10+: Infinite mode - Increasing speed
            return 5 + (gameState.stage - 9) * 0.5 + Math.random() * 2;
        }
    }

    // Main update function - called every frame
    update() {
        // Increase speed slightly as stage progresses (infinite mode)
        if (gameState.stage >= 10) {
            this.currentSpeed = this.baseSpeed + (Math.sin(gameState.score / 100) * 0.5);
        }

        // ========================================
        // AI LOGIC - STAGE BASED BEHAVIOR
        // ========================================

        if (gameState.stage <= 3) {
            // Stage 1-3: Simple straight movement
            this.updateSimpleMovement();
        } else if (gameState.stage <= 6) {
            // Stage 4-6: Random lane switching
            this.updateRandomLaneSwitching();
        } else {
            // Stage 7+: Aggressive blocking behavior
            this.updateAggressiveBlocking();
        }

        // Move downward
        this.y += this.currentSpeed;

        // Check if off-screen
        if (this.y > GAME_CONFIG.worldHeight) {
            this.respawn();
        }

        // Update visual position
        this.updatePosition();
    }

    // ========================================
    // AI BEHAVIOR - SIMPLE MOVEMENT (Stage 1-3)
    // ========================================
    updateSimpleMovement() {
        // Minimal left-right movement
        if (Math.random() < 0.02) {
            // 2% chance to slightly adjust position
            const drift = (Math.random() - 0.5) * 2;
            this.x += drift;
        }

        // Keep within bounds
        this.clampPosition();
    }

    // ========================================
    // AI BEHAVIOR - RANDOM LANE SWITCHING (Stage 4-6)
    // ========================================
    updateRandomLaneSwitching() {
        this.laneChangeCounter++;

        // Randomly decide to change lanes
        if (this.laneChangeCounter >= this.laneChangeInterval) {
            this.changeRandomLane();
            this.laneChangeCounter = 0;
            this.laneChangeInterval = Math.floor(Math.random() * 30) + 20;
        }

        // Smoothly move toward target lane
        if (this.targetX !== this.x) {
            const difference = this.targetX - this.x;
            const moveAmount = difference * 0.05; // Smooth interpolation
            this.x += moveAmount;
        }

        this.clampPosition();
    }

    // ========================================
    // AI BEHAVIOR - AGGRESSIVE BLOCKING (Stage 7+)
    // ========================================
    updateAggressiveBlocking() {
        const playerLane = player.getLane();
        const currentLane = Math.floor(this.x / GAME_CONFIG.laneWidth);

        // Check if player is in close proximity
        const distanceToPlayer = Math.abs(this.y - (player.y - 100));
        const isPlayerNear = distanceToPlayer < 150; // Detection range

        if (isPlayerNear) {
            // BLOCKING BEHAVIOR: Try to intercept player
            if (playerLane !== currentLane) {
                this.moveTowardLane(playerLane);
                this.isBlocking = true;
            } else {
                // Same lane - maintain position to block
                this.isBlocking = true;
            }
        } else {
            // Player not nearby - perform zig-zag pattern for challenging gameplay
            this.performZigZag();
            this.isBlocking = false;
        }

        this.clampPosition();
    }

    // Helper: Move toward a specific lane
    moveTowardLane(targetLane) {
        const centerX = targetLane * GAME_CONFIG.laneWidth + 
                        (GAME_CONFIG.laneWidth - GAME_CONFIG.enemyWidth) / 2;
        const difference = centerX - this.x;
        const moveAmount = difference * 0.08; // Aggressive movement
        this.x += moveAmount;
    }

    // Helper: Zig-zag pattern for natural-looking movement
    performZigZag() {
        const zigzagAmount = Math.sin(this.y / 30) * 3;
        this.x += zigzagAmount;
    }

    // Helper: Change to random lane
    changeRandomLane() {
        const randomLane = Math.floor(Math.random() * GAME_CONFIG.laneCount);
        this.targetX = randomLane * GAME_CONFIG.laneWidth + 
                       (GAME_CONFIG.laneWidth - GAME_CONFIG.enemyWidth) / 2;
        this.lane = randomLane;
    }

    // Helper: Keep car within road bounds
    clampPosition() {
        if (this.x < 0) this.x = 0;
        if (this.x + GAME_CONFIG.enemyWidth > GAME_CONFIG.worldWidth) {
            this.x = GAME_CONFIG.worldWidth - GAME_CONFIG.enemyWidth;
        }
    }

    // Respawn at top when off-screen
    respawn() {
        gameState.score += 10; // Award points for surviving enemy
        this.reset();
        this.createElement();
        // Play animy sound when new enemy appears
        soundManager.play('animySound');
    }

    // Create or get DOM element
    createElement() {
        if (!this.element) {
            this.element = document.createElement('div');
            this.element.className = 'enemy-car';
            const img = document.createElement('img');
            img.src = this.carImage;
            img.alt = 'Enemy Car';
            img.className = 'car-image';
            this.element.appendChild(img);
            document.getElementById('enemyContainer').appendChild(this.element);
        }
    }

    // Update visual position on screen
    updatePosition() {
        if (!this.element) {
            this.createElement();
        }
        this.element.style.left = this.x + 'px';
        this.element.style.top = this.y + 'px';
    }

    // Check collision with player
    checkCollision(playerObj) {
        return !(
            this.x + GAME_CONFIG.enemyWidth < playerObj.x ||
            this.x > playerObj.x + playerObj.width ||
            this.y + GAME_CONFIG.enemyHeight < playerObj.y ||
            this.y > playerObj.y + playerObj.height
        );
    }

    // Handle collision
    onCollision() {
        // Play collision sound
        soundManager.play('crash');
        
        // Play collision effect
        triggerScreenShake();
        
        // Reduce health
        gameState.health--;
        updateHealthDisplay();

        // Check game over
        if (gameState.health <= 0) {
            endGame();
        } else {
            // Respawn enemy
            this.reset();
        }
    }
}

// ========================================
// ENEMY MANAGEMENT
// ========================================

let enemies = [];

function initializeEnemies() {
    enemies = [];
    const enemyCountByStage = Math.min(2 + Math.floor(gameState.stage / 2), 5);
    for (let i = 0; i < enemyCountByStage; i++) {
        const enemy = new EnemyCar(i);
        enemy.createElement();
        enemies.push(enemy);
    }
}

// ========================================
// COLLISION DETECTION
// ========================================

function checkCollisions() {
    for (let enemy of enemies) {
        if (enemy.checkCollision(player)) {
            enemy.onCollision();
        }
    }
}

// ========================================
// INPUT HANDLING
// ========================================

const keys = {};

document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    
    if (e.key === 'ArrowLeft') {
        player.moveLeft();
    } else if (e.key === 'ArrowRight') {
        player.moveRight();
    } else if (e.key === 'ArrowUp') {
        player.accelerate();
    } else if (e.key === 'ArrowDown') {
        player.brake();
    } else if (e.key === ' ') {
        e.preventDefault();
        player.activateNitro();
    } else if (e.key.toLowerCase() === 'p') {
        togglePause();
    } else if (e.key.toLowerCase() === 'r') {
        startGame();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
    if (e.key === 'ArrowUp') {
        soundManager.stop('engine');
        gameState.engineSoundPlaying = false;
    }
});

// Touch controls (for mobile)
let touchStartX = 0;
let touchStartY = 0;
const gameWorld = document.querySelector('.game-world');

gameWorld?.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
});

gameWorld?.addEventListener('touchmove', (e) => {
    if (gameState.isPaused) return;
    
    const touchX = e.touches[0].clientX;
    const touchY = e.touches[0].clientY;
    const diffX = touchX - touchStartX;
    const diffY = touchY - touchStartY;

    if (Math.abs(diffX) > Math.abs(diffY)) {
        if (diffX < -20) {
            player.moveLeft();
        } else if (diffX > 20) {
            player.moveRight();
        }
    } else {
        if (diffY < -20) {
            player.accelerate();
        } else if (diffY > 20) {
            player.brake();
        }
    }
});

// ========================================
// GAME LOOP
// ========================================

function gameLoop() {
    if (!gameState.isRunning || gameState.isPaused) return;

    // Process mobile button input
    processMobileInput();

    // Update player nitro
    player.updateNitro();

    // Update enemies
    for (let enemy of enemies) {
        enemy.update();
    }

    // Check collisions
    checkCollisions();

    // Update score display
    updateScoreDisplay();

    // Check if stage is complete (every 100 points)
    if (gameState.score > 0 && gameState.score % 100 === 0 && gameState.score !== currentStageScore) {
        currentStageScore = gameState.score;
        advanceStage();
    }

    gameState.gameLoopId = requestAnimationFrame(gameLoop);
}

let currentStageScore = 0;

// ========================================
// STAGE MANAGEMENT
// ========================================

function advanceStage() {
    gameState.stage++;
    soundManager.play('stageChange');
    
    // Increase enemy count for new stage
    if (gameState.stage <= 10) {
        initializeEnemies();
    } else {
        // Infinite mode - gradually add enemies
        if (Math.random() < 0.1) {
            const enemy = new EnemyCar(enemies.length);
            enemy.createElement();
            enemies.push(enemy);
        }
    }
}

// ========================================
// UI UPDATES
// ========================================

function updateScoreDisplay() {
    document.getElementById('score').textContent = gameState.score;
    document.getElementById('stage').textContent = gameState.stage;
}

function updateHealthDisplay() {
    const hearts = '❤️'.repeat(Math.max(0, gameState.health));
    document.getElementById('health').textContent = hearts || 'DEAD';
}

// ========================================
// EFFECTS
// ========================================

function triggerScreenShake() {
    const effect = document.getElementById('collisionEffect');
    effect.classList.remove('active');
    void effect.offsetWidth; // Trigger reflow
    effect.classList.add('active');

    // Remove class after animation
    setTimeout(() => {
        effect.classList.remove('active');
    }, 300);
}

// ========================================
// GAME CONTROL
// ========================================

function startGame() {
    gameState.isRunning = true;
    gameState.isPaused = false;
    gameState.stage = 1;
    gameState.score = 0;
    gameState.health = 3;
    currentStageScore = 0;
    
    document.getElementById('gameMenu').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    
    updateHealthDisplay();
    updateScoreDisplay();
    
    // Clear existing enemies
    const enemyContainer = document.getElementById('enemyContainer');
    enemyContainer.innerHTML = '';
    
    initializeEnemies();
    soundManager.play('stageChange');
    gameLoop();
}

function togglePause() {
    if (!gameState.isRunning) return;
    
    gameState.isPaused = !gameState.isPaused;
    
    if (gameState.isPaused) {
        soundManager.stop('engine');
    } else {
        if (gameState.engineSoundPlaying) {
            soundManager.play('engine', true);
        }
    }
}

function endGame() {
    gameState.isRunning = false;
    cancelAnimationFrame(gameState.gameLoopId);
    soundManager.stopAll();
    
    document.getElementById('finalStage').textContent = gameState.stage;
    document.getElementById('finalScore').textContent = gameState.score;
    document.getElementById('gameOverScreen').classList.remove('hidden');
}

// ========================================
// UI EVENT LISTENERS
// ========================================

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);
document.getElementById('instructionsBtn').addEventListener('click', () => {
    document.getElementById('instructionsScreen').classList.remove('hidden');
});
document.getElementById('closeInstructionsBtn').addEventListener('click', () => {
    document.getElementById('instructionsScreen').classList.add('hidden');
});

// Sound toggle button
document.getElementById('soundToggle').addEventListener('click', () => {
    const btn = document.getElementById('soundToggle');
    const isEnabled = soundManager.toggleSound();
    btn.textContent = isEnabled ? '🔊' : '🔇';
    btn.classList.toggle('muted', !isEnabled);
});

// ========================================
// MOBILE BUTTON CONTROLS
// ========================================

const mobileControls = document.getElementById('mobileControls');
const btnLeft = document.getElementById('btnLeft');
const btnUp = document.getElementById('btnUp');
const btnRight = document.getElementById('btnRight');
const btnDown = document.getElementById('btnDown');
const btnNitro = document.getElementById('btnNitro');

// Track pressed buttons for simultaneous multi-touch support
let pressedButtons = {
    left: false,
    right: false,
    up: false,
    down: false,
    nitro: false
};

// Helper function to process mobile input
function processMobileInput() {
    if (!gameState.isRunning || gameState.isPaused) return;
    
    if (pressedButtons.left) player.moveLeft();
    if (pressedButtons.right) player.moveRight();
    if (pressedButtons.up) player.accelerate();
    if (pressedButtons.down) player.brake();
}

// Left button
if (btnLeft) {
    btnLeft.addEventListener('touchstart', (e) => {
        e.preventDefault();
        pressedButtons.left = true;
        btnLeft.classList.add('active');
    });
    btnLeft.addEventListener('touchend', (e) => {
        e.preventDefault();
        pressedButtons.left = false;
        btnLeft.classList.remove('active');
    });
    btnLeft.addEventListener('mousedown', () => {
        pressedButtons.left = true;
        btnLeft.classList.add('active');
    });
    btnLeft.addEventListener('mouseup', () => {
        pressedButtons.left = false;
        btnLeft.classList.remove('active');
    });
}

// Right button
if (btnRight) {
    btnRight.addEventListener('touchstart', (e) => {
        e.preventDefault();
        pressedButtons.right = true;
        btnRight.classList.add('active');
    });
    btnRight.addEventListener('touchend', (e) => {
        e.preventDefault();
        pressedButtons.right = false;
        btnRight.classList.remove('active');
    });
    btnRight.addEventListener('mousedown', () => {
        pressedButtons.right = true;
        btnRight.classList.add('active');
    });
    btnRight.addEventListener('mouseup', () => {
        pressedButtons.right = false;
        btnRight.classList.remove('active');
    });
}

// Up button (Accelerate)
if (btnUp) {
    btnUp.addEventListener('touchstart', (e) => {
        e.preventDefault();
        pressedButtons.up = true;
        btnUp.classList.add('active');
        if (!gameState.engineSoundPlaying) {
            soundManager.play('engine', true);
            gameState.engineSoundPlaying = true;
        }
    });
    btnUp.addEventListener('touchend', (e) => {
        e.preventDefault();
        pressedButtons.up = false;
        btnUp.classList.remove('active');
        soundManager.stop('engine');
        gameState.engineSoundPlaying = false;
    });
    btnUp.addEventListener('mousedown', () => {
        pressedButtons.up = true;
        btnUp.classList.add('active');
        if (!gameState.engineSoundPlaying) {
            soundManager.play('engine', true);
            gameState.engineSoundPlaying = true;
        }
    });
    btnUp.addEventListener('mouseup', () => {
        pressedButtons.up = false;
        btnUp.classList.remove('active');
        soundManager.stop('engine');
        gameState.engineSoundPlaying = false;
    });
}

// Down button (Brake)
if (btnDown) {
    btnDown.addEventListener('touchstart', (e) => {
        e.preventDefault();
        pressedButtons.down = true;
        btnDown.classList.add('active');
    });
    btnDown.addEventListener('touchend', (e) => {
        e.preventDefault();
        pressedButtons.down = false;
        btnDown.classList.remove('active');
    });
    btnDown.addEventListener('mousedown', () => {
        pressedButtons.down = true;
        btnDown.classList.add('active');
    });
    btnDown.addEventListener('mouseup', () => {
        pressedButtons.down = false;
        btnDown.classList.remove('active');
    });
}

// Nitro button
if (btnNitro) {
    btnNitro.addEventListener('touchstart', (e) => {
        e.preventDefault();
        pressedButtons.nitro = true;
        btnNitro.classList.add('active');
        player.activateNitro();
    });
    btnNitro.addEventListener('touchend', (e) => {
        e.preventDefault();
        pressedButtons.nitro = false;
        btnNitro.classList.remove('active');
    });
    btnNitro.addEventListener('mousedown', () => {
        pressedButtons.nitro = true;
        btnNitro.classList.add('active');
        player.activateNitro();
    });
    btnNitro.addEventListener('mouseup', () => {
        pressedButtons.nitro = false;
        btnNitro.classList.remove('active');
    });
}

// Integrate mobile input into game loop
const originalGameLoop = gameLoop;
function gameLoopWithMobileInput() {
    if (gameState.isRunning && !gameState.isPaused) {
        processMobileInput();
    }
    originalGameLoop();
}

// ========================================
// INITIALIZE MOBILE CONTROLS VISIBILITY
// ========================================

function showMobileControls() {
    // Show on mobile/tablet (screen width < 768px)
    if (window.innerWidth < 768) {
        if (mobileControls) mobileControls.classList.add('show');
    } else {
        if (mobileControls) mobileControls.classList.remove('show');
    }
}

// Check on load and resize
window.addEventListener('load', showMobileControls);
window.addEventListener('resize', showMobileControls);

// ========================================
// INITIALIZATION
// ========================================

window.addEventListener('DOMContentLoaded', () => {
    player.init();
    updateHealthDisplay();
    showMobileControls();
});
