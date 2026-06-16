const menuButton = document.querySelector("#menuButton");
const nav = document.querySelector("#nav");
const year = document.querySelector("#year");

if (year) {
  year.textContent = new Date().getFullYear();
}

if (menuButton && nav) {
  menuButton.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
    });
  });
}

class DotGridBackground {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    this.options = {
      dotSize: options.dotSize ?? 5,
      gap: options.gap ?? 15,
      baseColor: options.baseColor ?? "#2F293A",
      activeColor: options.activeColor ?? "#5227FF",
      proximity: options.proximity ?? 120,
      speedTrigger: options.speedTrigger ?? 100,
      shockRadius: options.shockRadius ?? 250,
      shockStrength: options.shockStrength ?? 5,
      resistance: options.resistance ?? 750,
      returnDuration: options.returnDuration ?? 1.5,
      maxSpeed: options.maxSpeed ?? 5000
    };

    this.dots = [];
    this.pointer = {
      x: -9999,
      y: -9999,
      lastX: 0,
      lastY: 0,
      lastTime: 0,
      speed: 0,
      vx: 0,
      vy: 0
    };

    this.baseRgb = this.hexToRgb(this.options.baseColor);
    this.activeRgb = this.hexToRgb(this.options.activeColor);
    this.rafId = null;
    this.lastDrawTime = performance.now();

    this.handleResize = this.handleResize.bind(this);
    this.handleMouseMove = this.throttle(this.handleMouseMove.bind(this), 50);
    this.handleClick = this.handleClick.bind(this);
    this.draw = this.draw.bind(this);

    this.handleResize();
    this.bindEvents();
    this.draw();
  }

  hexToRgb(hex) {
    const match = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
    if (!match) return { r: 0, g: 0, b: 0 };

    return {
      r: parseInt(match[1], 16),
      g: parseInt(match[2], 16),
      b: parseInt(match[3], 16)
    };
  }

  throttle(fn, limit) {
    let lastCall = 0;

    return (...args) => {
      const now = performance.now();
      if (now - lastCall >= limit) {
        lastCall = now;
        fn(...args);
      }
    };
  }

  bindEvents() {
    window.addEventListener("resize", this.handleResize, { passive: true });
    window.addEventListener("mousemove", this.handleMouseMove, { passive: true });
    window.addEventListener("click", this.handleClick);
  }

  handleResize() {
    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.buildGrid(width, height);
  }

  buildGrid(width, height) {
    const { dotSize, gap } = this.options;
    const cell = dotSize + gap;
    const cols = Math.floor((width + gap) / cell);
    const rows = Math.floor((height + gap) / cell);
    const gridW = cell * cols - gap;
    const gridH = cell * rows - gap;
    const startX = (width - gridW) / 2 + dotSize / 2;
    const startY = (height - gridH) / 2 + dotSize / 2;

    this.dots = [];

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        this.dots.push({
          cx: startX + x * cell,
          cy: startY + y * cell,
          xOffset: 0,
          yOffset: 0,
          vx: 0,
          vy: 0
        });
      }
    }
  }

  handleMouseMove(event) {
    const now = performance.now();
    const pointer = this.pointer;
    const dt = pointer.lastTime ? now - pointer.lastTime : 16;

    const dx = event.clientX - pointer.lastX;
    const dy = event.clientY - pointer.lastY;

    let vx = (dx / dt) * 1000;
    let vy = (dy / dt) * 1000;
    let speed = Math.hypot(vx, vy);

    if (speed > this.options.maxSpeed) {
      const scale = this.options.maxSpeed / speed;
      vx *= scale;
      vy *= scale;
      speed = this.options.maxSpeed;
    }

    pointer.lastTime = now;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.vx = vx;
    pointer.vy = vy;
    pointer.speed = speed;

    if (speed > this.options.speedTrigger) {
      this.pushNearbyDots(pointer.x, pointer.y, vx * 0.005, vy * 0.005, this.options.proximity, 0.75);
    }
  }

  handleClick(event) {
    this.pushNearbyDots(
      event.clientX,
      event.clientY,
      0,
      0,
      this.options.shockRadius,
      this.options.shockStrength
    );
  }

  pushNearbyDots(x, y, extraX, extraY, radius, strength) {
    for (const dot of this.dots) {
      const dx = dot.cx - x;
      const dy = dot.cy - y;
      const dist = Math.hypot(dx, dy);

      if (dist < radius) {
        const falloff = Math.max(0, 1 - dist / radius);
        dot.vx += (dx * strength * falloff + extraX) / 12;
        dot.vy += (dy * strength * falloff + extraY) / 12;
      }
    }
  }

  draw(now = performance.now()) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dt = Math.min(32, now - this.lastDrawTime) / 16.67;
    this.lastDrawTime = now;

    this.ctx.clearRect(0, 0, width, height);

    const { dotSize, proximity, baseColor } = this.options;
    const proxSq = proximity * proximity;
    const pointer = this.pointer;

    for (const dot of this.dots) {
      const spring = 0.075;
      const damping = 0.82;

      dot.vx += -dot.xOffset * spring * dt;
      dot.vy += -dot.yOffset * spring * dt;
      dot.vx *= damping;
      dot.vy *= damping;
      dot.xOffset += dot.vx * dt;
      dot.yOffset += dot.vy * dt;

      const ox = dot.cx + dot.xOffset;
      const oy = dot.cy + dot.yOffset;

      const dx = dot.cx - pointer.x;
      const dy = dot.cy - pointer.y;
      const dsq = dx * dx + dy * dy;

      let fill = baseColor;

      if (dsq <= proxSq) {
        const dist = Math.sqrt(dsq);
        const t = 1 - dist / proximity;
        const r = Math.round(this.baseRgb.r + (this.activeRgb.r - this.baseRgb.r) * t);
        const g = Math.round(this.baseRgb.g + (this.activeRgb.g - this.baseRgb.g) * t);
        const b = Math.round(this.baseRgb.b + (this.activeRgb.b - this.baseRgb.b) * t);
        fill = `rgb(${r}, ${g}, ${b})`;
      }

      this.ctx.beginPath();
      this.ctx.arc(ox, oy, dotSize / 2, 0, Math.PI * 2);
      this.ctx.fillStyle = fill;
      this.ctx.fill();
    }

    this.rafId = requestAnimationFrame(this.draw);
  }
}

const dotGridCanvas = document.querySelector("#dotGridBg");

if (dotGridCanvas) {
  new DotGridBackground(dotGridCanvas, {
    dotSize: 5,
    gap: 15,
    baseColor: "#2F293A",
    activeColor: "#5227FF",
    proximity: 120,
    shockRadius: 250,
    shockStrength: 5,
    resistance: 750,
    returnDuration: 1.5
  });
}
