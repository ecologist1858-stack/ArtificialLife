// ====================================
// Particle Life - 人工生命シミュレーション
// ====================================

class ParticleLife {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');

        // シミュレーションパラメータ
        this.speciesCount = 6;
        this.particleCount = 500;
        this.forceFactor = 1.0;
        this.friction = 0.05;
        this.interactionRadius = 80;

        // 粒子と相互作用ルール
        this.particles = [];
        this.attractionMatrix = [];

        // 種族の色
        this.colors = [
            '#ff6b6b', // 赤
            '#4ecdc4', // シアン
            '#ffe66d', // 黄
            '#95e1d3', // ミント
            '#f38181', // コーラル
            '#aa96da', // ラベンダー
            '#fcbad3', // ピンク
            '#a8d8ea', // 水色
        ];

        // FPS計測
        this.lastTime = performance.now();
        this.frameCount = 0;
        this.fps = 0;

        // 初期化
        this.setupCanvas();
        this.setupControls();
        this.init();
        this.animate();
    }

    setupCanvas() {
        const resize = () => {
            const container = this.canvas.parentElement;
            this.canvas.width = this.canvas.offsetWidth;
            this.canvas.height = this.canvas.offsetHeight;
        };

        resize();
        window.addEventListener('resize', resize);
    }

    setupControls() {
        // スライダーのセットアップ
        const controls = {
            speciesCount: { element: 'speciesCount', value: 'speciesValue', prop: 'speciesCount' },
            particleCount: { element: 'particleCount', value: 'particleValue', prop: 'particleCount' },
            forceFactor: { element: 'forceFactor', value: 'forceValue', prop: 'forceFactor' },
            friction: { element: 'friction', value: 'frictionValue', prop: 'friction' },
            interactionRadius: { element: 'interactionRadius', value: 'radiusValue', prop: 'interactionRadius' },
        };

        for (const [key, config] of Object.entries(controls)) {
            const element = document.getElementById(config.element);
            const valueDisplay = document.getElementById(config.value);

            element.addEventListener('input', (e) => {
                const value = parseFloat(e.target.value);
                this[config.prop] = value;
                valueDisplay.textContent = value;

                // 種類数や粒子数が変わった場合は再初期化
                if (key === 'speciesCount' || key === 'particleCount') {
                    this.init();
                }
            });
        }

        // リセットボタン
        document.getElementById('resetBtn').addEventListener('click', () => {
            this.init();
        });

        // ランダム化ボタン
        document.getElementById('randomizeBtn').addEventListener('click', () => {
            this.randomizeRules();
            this.updateMatrixDisplay();
        });
    }

    init() {
        this.createAttractionMatrix();
        this.createParticles();
        this.updateMatrixDisplay();
    }

    createAttractionMatrix() {
        // 各種族間の引力/斥力を定義するマトリックス
        this.attractionMatrix = [];

        for (let i = 0; i < this.speciesCount; i++) {
            this.attractionMatrix[i] = [];
            for (let j = 0; j < this.speciesCount; j++) {
                // -1（斥力）から 1（引力）のランダムな値
                this.attractionMatrix[i][j] = Math.random() * 2 - 1;
            }
        }
    }

    randomizeRules() {
        this.createAttractionMatrix();
    }

    createParticles() {
        this.particles = [];

        for (let i = 0; i < this.particleCount; i++) {
            this.particles.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                vx: 0,
                vy: 0,
                species: Math.floor(Math.random() * this.speciesCount),
            });
        }
    }

    updateMatrixDisplay() {
        const matrixDiv = document.getElementById('matrix');
        matrixDiv.innerHTML = '';
        matrixDiv.style.gridTemplateColumns = `repeat(${this.speciesCount}, 32px)`;

        for (let i = 0; i < this.speciesCount; i++) {
            for (let j = 0; j < this.speciesCount; j++) {
                const cell = document.createElement('div');
                cell.className = 'matrix-cell';

                const value = this.attractionMatrix[i][j];
                const displayValue = value.toFixed(1);

                // 色を値に基づいて設定
                if (value > 0) {
                    const intensity = Math.floor(value * 255);
                    cell.style.background = `rgba(0, 200, 100, ${value * 0.8 + 0.2})`;
                    cell.style.color = value > 0.5 ? '#000' : '#fff';
                } else {
                    const intensity = Math.floor(-value * 255);
                    cell.style.background = `rgba(255, 80, 80, ${-value * 0.8 + 0.2})`;
                    cell.style.color = value < -0.5 ? '#000' : '#fff';
                }

                cell.textContent = displayValue;
                cell.title = `${this.getSpeciesName(i)} → ${this.getSpeciesName(j)}: ${displayValue}`;

                // クリックで値を反転
                cell.addEventListener('click', () => {
                    this.attractionMatrix[i][j] = -this.attractionMatrix[i][j];
                    this.updateMatrixDisplay();
                });

                matrixDiv.appendChild(cell);
            }
        }
    }

    getSpeciesName(index) {
        const names = ['赤', 'シアン', '黄', 'ミント', 'コーラル', 'ラベンダー', 'ピンク', '水色'];
        return names[index] || `種${index + 1}`;
    }

    update() {
        const width = this.canvas.width;
        const height = this.canvas.height;

        // 全粒子に対して力を計算
        for (let i = 0; i < this.particles.length; i++) {
            const p1 = this.particles[i];
            let fx = 0;
            let fy = 0;

            for (let j = 0; j < this.particles.length; j++) {
                if (i === j) continue;

                const p2 = this.particles[j];

                // 距離を計算（トーラス空間）
                let dx = p2.x - p1.x;
                let dy = p2.y - p1.y;

                // 画面端をラップ（トーラス空間での最短距離）
                if (dx > width / 2) dx -= width;
                if (dx < -width / 2) dx += width;
                if (dy > height / 2) dy -= height;
                if (dy < -height / 2) dy += height;

                const distance = Math.sqrt(dx * dx + dy * dy);

                if (distance > 0 && distance < this.interactionRadius) {
                    // 相互作用の強さを計算
                    const attraction = this.attractionMatrix[p1.species][p2.species];

                    // 力の計算（距離に応じた減衰 + 近すぎる場合の反発）
                    let force = 0;

                    const minDist = 20; // 最小距離（これより近いと反発）

                    if (distance < minDist) {
                        // 近すぎる場合は反発力
                        force = (distance / minDist - 1) * this.forceFactor * 5;
                    } else {
                        // 通常の引力/斥力
                        const normalizedDist = (distance - minDist) / (this.interactionRadius - minDist);
                        force = attraction * (1 - normalizedDist) * this.forceFactor;
                    }

                    // 力を正規化して加算
                    fx += (dx / distance) * force;
                    fy += (dy / distance) * force;
                }
            }

            // 速度を更新
            p1.vx += fx;
            p1.vy += fy;

            // 摩擦を適用
            p1.vx *= (1 - this.friction);
            p1.vy *= (1 - this.friction);

            // 位置を更新
            p1.x += p1.vx;
            p1.y += p1.vy;

            // 画面端でラップ
            if (p1.x < 0) p1.x += width;
            if (p1.x >= width) p1.x -= width;
            if (p1.y < 0) p1.y += height;
            if (p1.y >= height) p1.y -= height;
        }
    }

    render() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        // 背景をクリア（残像効果付き）
        ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
        ctx.fillRect(0, 0, width, height);

        // 粒子を描画
        for (const particle of this.particles) {
            const color = this.colors[particle.species];

            // グロー効果
            const gradient = ctx.createRadialGradient(
                particle.x, particle.y, 0,
                particle.x, particle.y, 8
            );
            gradient.addColorStop(0, color);
            gradient.addColorStop(0.5, color + '88');
            gradient.addColorStop(1, 'transparent');

            ctx.beginPath();
            ctx.arc(particle.x, particle.y, 8, 0, Math.PI * 2);
            ctx.fillStyle = gradient;
            ctx.fill();

            // 中心の点
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
        }

        // FPS計算
        this.frameCount++;
        const currentTime = performance.now();
        if (currentTime - this.lastTime >= 1000) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.lastTime = currentTime;
            document.getElementById('fps').textContent = this.fps;
        }
    }

    animate() {
        this.update();
        this.render();
        requestAnimationFrame(() => this.animate());
    }
}

// アプリケーション起動
document.addEventListener('DOMContentLoaded', () => {
    new ParticleLife();
});
