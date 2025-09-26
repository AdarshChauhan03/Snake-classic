// 3D Snake Game with Three.js
class Snake3DGame {
    constructor() {
        this.gameSettings = {
            gridSize: 2,
            boardSize: 32,
            initialSnakeLength: 3,
            baseSpeed: 300,
            speedIncrease: 20,
            maxSpeed: 100
        };

        this.colors = {
            snake: 0x00ff88,
            food: 0xff6b00,
            board: 0x1a1a2e,
            grid: 0x16213e,
            background: 0x0f0f23
        };

        this.gameState = {
            isPlaying: false,
            isPaused: false,
            score: 0,
            speed: this.gameSettings.baseSpeed,
            gameOver: false
        };

        this.snake = [];
        this.direction = { x: 1, y: 0, z: 0 };
        this.nextDirection = { x: 1, y: 0, z: 0 };
        this.food = null;
        this.lastMoveTime = 0;
        this.gridBounds = Math.floor(this.gameSettings.boardSize / this.gameSettings.gridSize / 2);

        // Three.js objects
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        
        // Game objects
        this.snakeGroup = null;
        this.foodMesh = null;
        this.boardMesh = null;
        this.animationId = null;
        
        this.init();
        this.setupEventListeners();
    }

    init() {
        try {
            this.setupScene();
            this.setupLighting();
            this.createGameBoard();
            this.resetGame();
            this.animate();
            console.log('3D Snake Game initialized successfully');
        } catch (error) {
            console.error('Failed to initialize game:', error);
        }
    }

    setupScene() {
        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(this.colors.background);
        this.scene.fog = new THREE.Fog(this.colors.background, 50, 200);

        // Camera
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(0, 20, 20);
        this.camera.lookAt(0, 0, 0);

        // Renderer
        const canvas = document.getElementById('game-canvas');
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: canvas,
            antialias: true,
            alpha: false 
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
    }

    setupLighting() {
        // Ambient light
        const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
        this.scene.add(ambientLight);

        // Directional light (main light)
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(20, 40, 20);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        directionalLight.shadow.camera.near = 0.5;
        directionalLight.shadow.camera.far = 100;
        directionalLight.shadow.camera.left = -30;
        directionalLight.shadow.camera.right = 30;
        directionalLight.shadow.camera.top = 30;
        directionalLight.shadow.camera.bottom = -30;
        this.scene.add(directionalLight);

        // Point light for dramatic effect
        const pointLight = new THREE.PointLight(this.colors.snake, 0.6, 50);
        pointLight.position.set(0, 20, 0);
        this.scene.add(pointLight);

        // Additional rim light
        const rimLight = new THREE.DirectionalLight(0x00ffff, 0.3);
        rimLight.position.set(-20, 10, -20);
        this.scene.add(rimLight);
    }

    createGameBoard() {
        // Board geometry - slightly larger visual board than gameplay area
        const visualBoardSize = this.gameSettings.boardSize + 6;
        const boardGeometry = new THREE.PlaneGeometry(
            visualBoardSize,
            visualBoardSize,
            visualBoardSize / 2,
            visualBoardSize / 2
        );

        // Board material with PBR properties
        const boardMaterial = new THREE.MeshStandardMaterial({
            color: this.colors.board,
            metalness: 0.1,
            roughness: 0.8,
            transparent: true,
            opacity: 0.9
        });

        this.boardMesh = new THREE.Mesh(boardGeometry, boardMaterial);
        this.boardMesh.rotation.x = -Math.PI / 2;
        this.boardMesh.receiveShadow = true;
        this.scene.add(this.boardMesh);

        // Grid lines
        this.createGrid();
        
        // Create wall indicators
        this.createWalls();
    }

    createGrid() {
        const gridGroup = new THREE.Group();
        const gridMaterial = new THREE.LineBasicMaterial({ 
            color: this.colors.grid,
            transparent: true,
            opacity: 0.3
        });

        const gridSize = this.gameSettings.boardSize;
        const divisions = gridSize / this.gameSettings.gridSize;

        // Vertical lines
        for (let i = 0; i <= divisions; i++) {
            const x = (i * this.gameSettings.gridSize) - gridSize / 2;
            const geometry = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(x, 0.1, -gridSize / 2),
                new THREE.Vector3(x, 0.1, gridSize / 2)
            ]);
            const line = new THREE.Line(geometry, gridMaterial);
            gridGroup.add(line);
        }

        // Horizontal lines
        for (let i = 0; i <= divisions; i++) {
            const z = (i * this.gameSettings.gridSize) - gridSize / 2;
            const geometry = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(-gridSize / 2, 0.1, z),
                new THREE.Vector3(gridSize / 2, 0.1, z)
            ]);
            const line = new THREE.Line(geometry, gridMaterial);
            gridGroup.add(line);
        }

        this.scene.add(gridGroup);
    }

    createWalls() {
        const wallGroup = new THREE.Group();
        const wallMaterial = new THREE.MeshStandardMaterial({
            color: 0xff4444,
            transparent: true,
            opacity: 0.2,
            emissive: 0x441111,
            emissiveIntensity: 0.05
        });

        const boardSize = this.gameSettings.boardSize;
        const wallHeight = 2;
        const wallThickness = 1;

        // Create 4 walls at the actual boundaries
        const walls = [
            // North wall
            { 
                pos: [0, wallHeight/2, -boardSize/2 - wallThickness], 
                size: [boardSize + wallThickness*2, wallHeight, wallThickness] 
            },
            // South wall
            { 
                pos: [0, wallHeight/2, boardSize/2 + wallThickness], 
                size: [boardSize + wallThickness*2, wallHeight, wallThickness] 
            },
            // East wall
            { 
                pos: [boardSize/2 + wallThickness, wallHeight/2, 0], 
                size: [wallThickness, wallHeight, boardSize] 
            },
            // West wall
            { 
                pos: [-boardSize/2 - wallThickness, wallHeight/2, 0], 
                size: [wallThickness, wallHeight, boardSize] 
            }
        ];

        walls.forEach(wall => {
            const geometry = new THREE.BoxGeometry(...wall.size);
            const mesh = new THREE.Mesh(geometry, wallMaterial);
            mesh.position.set(...wall.pos);
            mesh.castShadow = true;
            wallGroup.add(mesh);
        });

        this.scene.add(wallGroup);
    }

    createSnake() {
        this.snakeGroup = new THREE.Group();
        this.snake = [];

        // Start snake at center with safe distance from walls
        for (let i = 0; i < this.gameSettings.initialSnakeLength; i++) {
            const segment = this.createSnakeSegment(i === 0);
            const position = {
                x: -i,
                y: 0,
                z: 0
            };
            
            this.positionSegment(segment, position);
            this.snake.push({ mesh: segment, position: { ...position } });
            this.snakeGroup.add(segment);
        }

        this.scene.add(this.snakeGroup);
    }

    createSnakeSegment(isHead = false) {
        const size = this.gameSettings.gridSize * 0.8;
        const geometry = new THREE.BoxGeometry(size, size, size);

        const material = new THREE.MeshStandardMaterial({
            color: isHead ? 0x00ffaa : this.colors.snake,
            metalness: 0.1,
            roughness: 0.2,
            emissive: isHead ? 0x004422 : 0x002211,
            emissiveIntensity: 0.1
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        return mesh;
    }

    createFood() {
        const geometry = new THREE.SphereGeometry(this.gameSettings.gridSize * 0.6, 16, 12);
        
        const material = new THREE.MeshStandardMaterial({
            color: this.colors.food,
            metalness: 0.0,
            roughness: 0.1,
            emissive: this.colors.food,
            emissiveIntensity: 0.3,
            transparent: true,
            opacity: 0.9
        });

        this.foodMesh = new THREE.Mesh(geometry, material);
        this.foodMesh.castShadow = true;

        // Add point light to food
        const foodLight = new THREE.PointLight(this.colors.food, 0.5, 30);
        foodLight.position.set(0, 2, 0);
        this.foodMesh.add(foodLight);

        this.placeFood();
        this.scene.add(this.foodMesh);
    }

    placeFood() {
        let position;
        let validPosition = false;
        const maxTries = 100;
        let tries = 0;

        // Use safe boundaries for food placement
        const safeRange = this.gridBounds - 3;

        while (!validPosition && tries < maxTries) {
            position = {
                x: Math.floor(Math.random() * (safeRange * 2 + 1)) - safeRange,
                y: 0,
                z: Math.floor(Math.random() * (safeRange * 2 + 1)) - safeRange
            };

            validPosition = !this.snake.some(segment => 
                segment.position.x === position.x && 
                segment.position.z === position.z
            );
            tries++;
        }

        if (!validPosition) {
            // Fallback position if we can't find a valid spot
            position = { x: 5, y: 0, z: 5 };
        }

        this.food = position;
        this.positionSegment(this.foodMesh, position);
    }

    positionSegment(segment, position) {
        segment.position.set(
            position.x * this.gameSettings.gridSize,
            position.y * this.gameSettings.gridSize + this.gameSettings.gridSize / 2,
            position.z * this.gameSettings.gridSize
        );
    }

    moveSnake() {
        if (!this.gameState.isPlaying || this.gameState.isPaused || this.gameState.gameOver) return;

        const currentTime = Date.now();
        if (currentTime - this.lastMoveTime < this.gameState.speed) return;

        this.lastMoveTime = currentTime;
        this.direction = { ...this.nextDirection };

        const head = this.snake[0];
        const newHead = {
            x: head.position.x + this.direction.x,
            y: head.position.y + this.direction.y,
            z: head.position.z + this.direction.z
        };

        // Check wall collision - use proper bounds
        const maxBound = this.gridBounds - 1;
        const minBound = -maxBound;
        
        if (newHead.x < minBound || newHead.x > maxBound ||
            newHead.z < minBound || newHead.z > maxBound) {
            this.gameOver('Hit the wall!');
            return;
        }

        // Check self collision
        if (this.snake.some(segment => 
            segment.position.x === newHead.x && 
            segment.position.z === newHead.z)) {
            this.gameOver('Snake hit itself!');
            return;
        }

        // Check food collision
        const ateFood = newHead.x === this.food.x && newHead.z === this.food.z;

        if (ateFood) {
            this.eatFood();
        } else {
            // Remove tail
            const tail = this.snake.pop();
            this.snakeGroup.remove(tail.mesh);
        }

        // Add new head
        const newSegment = this.createSnakeSegment(true);
        this.positionSegment(newSegment, newHead);
        this.snake.unshift({ mesh: newSegment, position: newHead });
        this.snakeGroup.add(newSegment);

        // Update previous head appearance
        if (this.snake.length > 1) {
            const prevHead = this.snake[1];
            prevHead.mesh.material.color.setHex(this.colors.snake);
            prevHead.mesh.material.emissive.setHex(0x002211);
        }

        this.updateCamera();
    }

    eatFood() {
        this.gameState.score++;
        this.updateScore();
        this.createFoodParticles();
        
        // Increase speed gradually
        if (this.gameState.speed > this.gameSettings.maxSpeed) {
            this.gameState.speed -= this.gameSettings.speedIncrease;
        }
        
        this.updateSpeed();
        this.placeFood();
    }

    createFoodParticles() {
        const particleCount = 20;

        for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle food-collect';
            particle.style.left = (window.innerWidth / 2) + 'px';
            particle.style.top = (window.innerHeight / 2) + 'px';

            const angle = (i / particleCount) * Math.PI * 2;
            const distance = Math.random() * 100 + 50;
            const x = Math.cos(angle) * distance;
            const y = Math.sin(angle) * distance;

            particle.animate([
                { transform: 'translate(0, 0) scale(1)', opacity: 1 },
                { transform: `translate(${x}px, ${y}px) scale(0)`, opacity: 0 }
            ], {
                duration: 800,
                easing: 'ease-out'
            }).onfinish = () => particle.remove();

            document.getElementById('particle-container').appendChild(particle);
        }
    }

    updateCamera() {
        if (!this.snake.length) return;
        
        const head = this.snake[0];
        const targetPosition = new THREE.Vector3(
            head.position.x * this.gameSettings.gridSize,
            15,
            head.position.z * this.gameSettings.gridSize + 15
        );

        this.camera.position.lerp(targetPosition, 0.05);
        this.camera.lookAt(
            head.position.x * this.gameSettings.gridSize,
            0,
            head.position.z * this.gameSettings.gridSize
        );
    }

    gameOver(reason) {
        this.gameState.gameOver = true;
        this.gameState.isPlaying = false;
        
        this.createExplosionParticles();
        this.showGameOverScreen(reason);
    }

    createExplosionParticles() {
        const particleCount = 50;
        
        for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle explosion';
            particle.style.left = (window.innerWidth / 2) + 'px';
            particle.style.top = (window.innerHeight / 2) + 'px';

            const angle = Math.random() * Math.PI * 2;
            const distance = Math.random() * 200 + 100;
            const x = Math.cos(angle) * distance;
            const y = Math.sin(angle) * distance;

            particle.animate([
                { transform: 'translate(0, 0) scale(1)', opacity: 1 },
                { transform: `translate(${x}px, ${y}px) scale(0)`, opacity: 0 }
            ], {
                duration: 1200,
                easing: 'ease-out'
            }).onfinish = () => particle.remove();

            document.getElementById('particle-container').appendChild(particle);
        }
    }

    updateScore() {
        document.getElementById('score-value').textContent = this.gameState.score;
    }

    updateSpeed() {
        const speedLevel = Math.floor((this.gameSettings.baseSpeed - this.gameState.speed) / this.gameSettings.speedIncrease) + 1;
        document.getElementById('speed-value').textContent = speedLevel;
    }

    resetGame() {
        // Clear existing snake
        if (this.snakeGroup) {
            this.scene.remove(this.snakeGroup);
        }
        
        // Clear existing food
        if (this.foodMesh) {
            this.scene.remove(this.foodMesh);
        }

        // Reset game state
        this.gameState.score = 0;
        this.gameState.speed = this.gameSettings.baseSpeed;
        this.gameState.gameOver = false;
        this.gameState.isPlaying = false;
        this.gameState.isPaused = false;

        // Reset direction
        this.direction = { x: 1, y: 0, z: 0 };
        this.nextDirection = { x: 1, y: 0, z: 0 };

        // Create new game objects
        this.createSnake();
        this.createFood();

        // Update UI
        this.updateScore();
        this.updateSpeed();
    }

    startGame() {
        this.gameState.isPlaying = true;
        this.gameState.isPaused = false;
        this.hideAllScreens();
        this.showScreen('game-hud');
        this.lastMoveTime = Date.now();
        console.log('Game started');
    }

    pauseGame() {
        if (!this.gameState.isPlaying || this.gameState.gameOver) return;
        
        this.gameState.isPaused = !this.gameState.isPaused;
        
        if (this.gameState.isPaused) {
            this.showScreen('pause-screen');
        } else {
            this.hideAllScreens();
            this.showScreen('game-hud');
            this.lastMoveTime = Date.now();
        }
    }

    restartGame() {
        this.resetGame();
        this.startGame();
    }

    showGameOverScreen(reason) {
        document.getElementById('final-score-value').textContent = this.gameState.score;
        document.getElementById('game-over-reason').textContent = reason;
        this.hideAllScreens();
        this.showScreen('game-over-screen');
    }

    showScreen(screenId) {
        document.getElementById(screenId).classList.add('active');
    }

    hideScreen(screenId) {
        document.getElementById(screenId).classList.remove('active');
    }

    hideAllScreens() {
        const screens = ['start-screen', 'game-hud', 'game-over-screen', 'pause-screen'];
        screens.forEach(screenId => this.hideScreen(screenId));
    }

    setupEventListeners() {
        // Keyboard controls
        document.addEventListener('keydown', (event) => {
            if (event.code === 'Space') {
                event.preventDefault();
                if (!this.gameState.isPlaying && !this.gameState.gameOver) {
                    this.startGame();
                } else if (this.gameState.gameOver) {
                    this.restartGame();
                } else {
                    this.pauseGame();
                }
                return;
            }

            if (!this.gameState.isPlaying || this.gameState.isPaused || this.gameState.gameOver) return;

            // Prevent default for arrow keys to avoid page scrolling
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
                event.preventDefault();
            }

            switch (event.code) {
                case 'ArrowUp':
                case 'KeyW':
                    if (this.direction.z !== 1) {
                        this.nextDirection = { x: 0, y: 0, z: -1 };
                    }
                    break;
                case 'ArrowDown':
                case 'KeyS':
                    if (this.direction.z !== -1) {
                        this.nextDirection = { x: 0, y: 0, z: 1 };
                    }
                    break;
                case 'ArrowLeft':
                case 'KeyA':
                    if (this.direction.x !== 1) {
                        this.nextDirection = { x: -1, y: 0, z: 0 };
                    }
                    break;
                case 'ArrowRight':
                case 'KeyD':
                    if (this.direction.x !== -1) {
                        this.nextDirection = { x: 1, y: 0, z: 0 };
                    }
                    break;
            }
        });

        // Window resize
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    animate() {
        this.animationId = requestAnimationFrame(() => this.animate());

        // Animate food rotation and bobbing
        if (this.foodMesh) {
            this.foodMesh.rotation.y += 0.02;
            this.foodMesh.rotation.x += 0.01;
            this.foodMesh.position.y = Math.sin(Date.now() * 0.003) * 0.5 + this.gameSettings.gridSize / 2;
        }

        // Move snake
        this.moveSnake();

        // Render scene
        this.renderer.render(this.scene, this.camera);
    }

    destroy() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        if (this.renderer) {
            this.renderer.dispose();
        }
    }
}

// Global functions for HTML buttons
function startGame() {
    if (window.game) {
        window.game.startGame();
    }
}

function restartGame() {
    if (window.game) {
        window.game.restartGame();
    }
}

// Initialize game when page loads
window.addEventListener('load', () => {
    console.log('Page loaded, initializing game...');
    try {
        window.game = new Snake3DGame();
        console.log('Game instance created successfully');
    } catch (error) {
        console.error('Failed to create game instance:', error);
    }
});